'use client';

import { useRef, useState, type FormEvent } from 'react';
import {
  FloorFetchTimeoutError,
  fetchFloorJsonWithTimeout,
} from '@/components/floor/floor-utils';
import type { ShiftDetailDto } from '@/modules/shifts/schemas';
import {
  clearPendingShiftCommand,
  countExplanationChars,
  evaluateShiftActionGate,
  EXPLANATION_MAX_CHARS,
  EXPLANATION_MIN_CHARS,
  formatShiftSaveFailureMessage,
  loadPendingShiftCommand,
  mapShiftError,
  savePendingShiftCommandIfAllowed,
  validateExplanationText,
  type PendingShiftCommand,
  type SavePendingShiftResult,
  type ShiftApiErrorBody,
} from '@/modules/shifts/shift-client-rules';

const WRITE_TIMEOUT_MS = 15000;

export function ShiftExplanationForm({
  userId,
  shiftId,
  pendingCommand,
  onSubmitted,
  onConflict,
  onPendingSaved,
  onPendingCleared,
  onFocusRecoveryCard,
  onUnauthorized,
  onForbidden,
}: {
  userId: string;
  shiftId: string;
  pendingCommand: PendingShiftCommand | null;
  onSubmitted: (detail: ShiftDetailDto) => void;
  onConflict: (message: string) => Promise<void>;
  onPendingSaved: (cmd: PendingShiftCommand) => void;
  onPendingCleared: () => void;
  onFocusRecoveryCard?: () => void;
  onUnauthorized: () => void;
  onForbidden: () => void;
}) {
  const gate = evaluateShiftActionGate(pendingCommand, { kind: 'explain', shiftId });
  const replayExplainPending =
    gate.mode === 'replay_existing' && gate.pending.kind === 'explain' ? gate.pending : null;
  const blockedGate = gate.mode === 'blocked_by_pending' ? gate : null;

  const [text, setText] = useState(() => replayExplainPending?.explanation ?? '');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const submittingRef = useRef(false);

  const displayedText = replayExplainPending ? replayExplainPending.explanation : text;
  const displayedError =
    error ?? (replayExplainPending && gate.mode === 'replay_existing' ? gate.message : null);

  const charCount = countExplanationChars(displayedText);
  const validation = validateExplanationText(displayedText);

  const persistPending = (
    explanation: string,
    idempotencyKey: string,
    status: 'submitting' | 'uncertain',
  ): SavePendingShiftResult => {
    const cmd: PendingShiftCommand = {
      version: 1,
      userId,
      kind: 'explain',
      idempotencyKey,
      shiftId,
      explanation,
      status,
      createdAt: new Date().toISOString(),
    };
    if (typeof window !== 'undefined') {
      const saveResult = savePendingShiftCommandIfAllowed(window.sessionStorage, cmd);
      if (!saveResult.ok) {
        if (saveResult.reason === 'blocked_by_pending') {
          onPendingSaved(saveResult.blockedBy);
        }
        return saveResult;
      }
    }
    onPendingSaved(cmd);
    return { ok: true };
  };

  const clearPending = () => {
    if (typeof window !== 'undefined') {
      clearPendingShiftCommand(window.sessionStorage, userId);
    }
    onPendingCleared();
  };

  const submitExplain = async (
    explanation: string,
    idempotencyKey: string,
    wasPreviouslyPending: boolean,
  ) => {
    if (submittingRef.current) return;
    submittingRef.current = true;
    setSubmitting(true);
    setError(null);

    try {
      const saved = persistPending(explanation, idempotencyKey, 'submitting');
      if (!saved.ok) {
        if (saved.reason === 'blocked_by_pending' || !wasPreviouslyPending) {
          setError(formatShiftSaveFailureMessage(saved, { kind: 'explain', shiftId }));
          return;
        }
      }

      const res = await fetchFloorJsonWithTimeout<{ shift?: ShiftDetailDto } & ShiftApiErrorBody>(
        `/api/v1/shifts/${encodeURIComponent(shiftId)}/explanation`,
        {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ idempotencyKey, explanation }),
        },
        WRITE_TIMEOUT_MS,
      );

      if (!res.ok) {
        if (res.status === 401) {
          persistPending(explanation, idempotencyKey, 'uncertain');
          onUnauthorized();
          return;
        }
        if (res.status === 403) {
          persistPending(explanation, idempotencyKey, 'uncertain');
          onForbidden();
          return;
        }
        const mapped = mapShiftError(res.status, res.data, 'Không thể gửi giải trình chênh lệch.');
        if (mapped.keepPendingKey) {
          persistPending(explanation, idempotencyKey, 'uncertain');
          setError(mapped.message);
          return;
        }
        // Definite 4xx business rejection (DEC-030): discard key
        clearPending();
        if (mapped.shouldReload) {
          await onConflict(mapped.message);
          return;
        }
        setError(mapped.message);
        return;
      }

      if (!res.data?.shift) {
        persistPending(explanation, idempotencyKey, 'uncertain');
        setError(
          'Phản hồi lưu giải trình không đầy đủ. Vui lòng bấm Gửi lại giải trình (cùng khóa) để xác nhận.',
        );
        return;
      }

      clearPending();
      onSubmitted(res.data.shift);
    } catch (err) {
      persistPending(explanation, idempotencyKey, 'uncertain');
      if (err instanceof FloorFetchTimeoutError) {
        setError(
          'Quá thời gian chờ phản hồi khi gửi giải trình. Nội dung và khóa gửi đã được giữ nguyên — bấm Gửi lại giải trình (cùng khóa).',
        );
      } else {
        setError(
          'Mất kết nối máy chủ khi gửi giải trình. Nội dung và khóa gửi đã được giữ nguyên — kiểm tra mạng rồi bấm Gửi lại giải trình (cùng khóa).',
        );
      }
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (submittingRef.current) return;

    // Re-read storage at submit time so a new key can NEVER overwrite an existing pending command (BUG-057)
    const latestPending =
      typeof window !== 'undefined'
        ? loadPendingShiftCommand(window.sessionStorage, userId)
        : pendingCommand;
    const latestGate = evaluateShiftActionGate(latestPending, { kind: 'explain', shiftId });

    if (latestGate.mode === 'blocked_by_pending') {
      onPendingSaved(latestGate.pending);
      setError(latestGate.reason);
      return;
    }

    if (latestGate.mode === 'replay_existing' && latestGate.pending.kind === 'explain') {
      await submitExplain(
        latestGate.pending.explanation,
        latestGate.pending.idempotencyKey,
        true,
      );
      return;
    }

    if (!validation.valid) {
      setError(validation.error);
      return;
    }

    const key = crypto.randomUUID();
    await submitExplain(validation.trimmed, key, false);
  };

  const isReplay = Boolean(replayExplainPending);
  const textareaDisabled = submitting || isReplay || Boolean(blockedGate);

  return (
    <form
      onSubmit={(e) => void handleSubmit(e)}
      className="rounded-xl border p-4 space-y-3"
      style={{
        backgroundColor: 'var(--color-bg-canvas)',
        borderColor: 'var(--color-status-warning)',
      }}
    >
      <div className="space-y-1">
        <label htmlFor={`shift-explanation-${shiftId}`} className="block text-[14px] font-bold">
          Lý do giải trình chênh lệch (&gt; 10.000 đ) <span aria-hidden="true">*</span>
        </label>
        <p className="text-[12px]" style={{ color: 'var(--color-text-secondary)' }}>
          Giải trình chỉ gửi được <strong>một lần duy nhất</strong> và không thể chỉnh sửa sau khi
          lưu. Cần từ {EXPLANATION_MIN_CHARS} đến {EXPLANATION_MAX_CHARS} ký tự.
        </p>
      </div>

      {blockedGate && (
        <div
          role="alert"
          className="rounded-xl border p-3.5 text-[13px] space-y-2"
          style={{
            backgroundColor: 'var(--color-status-warning-subtle)',
            borderColor: 'var(--color-status-warning)',
            color: 'var(--color-status-warning-text)',
          }}
        >
          <p className="font-bold">{blockedGate.reason}</p>
          <p>{blockedGate.hint}</p>
          <div className="flex flex-wrap items-center gap-2 pt-0.5">
            {onFocusRecoveryCard && (
              <button
                type="button"
                onClick={onFocusRecoveryCard}
                className="min-h-[44px] px-3.5 rounded-xl text-[13px] font-bold cursor-pointer"
                style={{
                  backgroundColor: 'var(--color-brand-primary)',
                  color: 'var(--color-brand-primary-fg)',
                }}
              >
                Đi tới thẻ gửi lại phía trên
              </button>
            )}
            <button
              type="button"
              disabled={submitting}
              onClick={() => {
                clearPending();
                setError(null);
              }}
              className="min-h-[44px] px-3.5 rounded-xl border text-[13px] font-semibold cursor-pointer disabled:opacity-40"
              style={{
                backgroundColor: 'var(--color-surface-card)',
                borderColor: 'var(--color-border-strong)',
                color: 'var(--color-text-secondary)',
              }}
            >
              Bỏ lệnh chờ
            </button>
          </div>
        </div>
      )}

      {displayedError && !blockedGate && (
        <div
          role="alert"
          className="rounded-xl border p-3 text-[13px] font-semibold"
          style={{
            backgroundColor: 'var(--color-status-danger-subtle)',
            borderColor: 'var(--color-status-danger)',
            color: 'var(--color-status-danger-text)',
          }}
        >
          {displayedError}
        </div>
      )}

      <div className="space-y-1.5">
        <textarea
          id={`shift-explanation-${shiftId}`}
          rows={3}
          disabled={textareaDisabled}
          value={displayedText}
          onChange={(e) => {
            setText(e.target.value);
            setError(null);
          }}
          placeholder="Ghi rõ nguyên nhân lệch tiền két (vd: trả nhầm tiền thối bàn B03, chi mua đá ngoài...)"
          className="w-full min-h-[96px] p-3 rounded-xl border text-[14px] disabled:opacity-60"
          style={{
            backgroundColor: 'var(--color-surface-card)',
            borderColor: 'var(--color-border-strong)',
          }}
        />
        <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
          <span
            style={{
              color:
                charCount > 0 && !validation.valid
                  ? 'var(--color-status-danger-text)'
                  : 'var(--color-text-secondary)',
            }}
          >
            {charCount === 0
              ? `Tối thiểu ${EXPLANATION_MIN_CHARS} ký tự`
              : validation.valid
                ? 'Độ dài hợp lệ'
                : validation.error}
          </span>
          <span
            className="font-bold tabular-nums"
            style={{
              color:
                charCount > EXPLANATION_MAX_CHARS
                  ? 'var(--color-status-danger-text)'
                  : 'var(--color-text-secondary)',
            }}
          >
            {charCount} / {EXPLANATION_MAX_CHARS} ký tự
          </span>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-end gap-2">
        {isReplay && (
          <button
            type="button"
            disabled={submitting}
            onClick={() => {
              clearPending();
              setError(null);
            }}
            className="min-h-[44px] px-3.5 rounded-xl border text-[13px] font-semibold cursor-pointer disabled:opacity-40 mr-auto"
            style={{
              backgroundColor: 'var(--color-surface-card)',
              borderColor: 'var(--color-border-strong)',
              color: 'var(--color-text-secondary)',
            }}
          >
            Bỏ lệnh chờ
          </button>
        )}
        <button
          type="submit"
          disabled={submitting || Boolean(blockedGate) || (!isReplay && !validation.valid)}
          className="min-h-[48px] px-5 rounded-xl text-[14px] font-bold cursor-pointer disabled:opacity-50"
          style={{
            backgroundColor: 'var(--color-brand-primary)',
            color: 'var(--color-brand-primary-fg)',
          }}
        >
          {submitting
            ? 'Đang gửi giải trình...'
            : isReplay
              ? 'Gửi lại giải trình (cùng khóa)'
              : 'Gửi giải trình'}
        </button>
      </div>
    </form>
  );
}
