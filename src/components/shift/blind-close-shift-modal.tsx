'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  FloorFetchTimeoutError,
  fetchFloorJsonWithTimeout,
} from '@/components/floor/floor-utils';
import { useModalFocus } from '@/components/pos/use-modal-focus';
import { formatDateTimeVn, formatVnd } from '@/modules/orders/pos-utils';
import type { CurrentShiftDto, ShiftDetailDto } from '@/modules/shifts/schemas';
import {
  clearPendingShiftCommand,
  evaluateShiftActionGate,
  formatShiftSaveFailureMessage,
  loadPendingShiftCommand,
  mapShiftError,
  parseBlindCountedCash,
  savePendingShiftCommandIfAllowed,
  type PendingShiftCommand,
  type SavePendingShiftResult,
  type ShiftApiErrorBody,
} from '@/modules/shifts/shift-client-rules';

const WRITE_TIMEOUT_MS = 15000;

type OpenShiftInfo = NonNullable<CurrentShiftDto['shift']>;

export function BlindCloseShiftModal({
  userId,
  shift,
  pendingCommand,
  onClose,
  onClosed,
  onConflict,
  onPendingSaved,
  onPendingCleared,
  onUnauthorized,
  onForbidden,
}: {
  userId: string;
  shift: OpenShiftInfo;
  pendingCommand?: PendingShiftCommand | null;
  onClose: () => void;
  onClosed: (detail: ShiftDetailDto) => void;
  onConflict: (message: string) => Promise<void>;
  onPendingSaved: (cmd: PendingShiftCommand) => void;
  onPendingCleared: () => void;
  onUnauthorized: () => void;
  onForbidden: () => void;
}) {
  const [localPending, setLocalPending] = useState<PendingShiftCommand | null>(() => {
    if (typeof window !== 'undefined') {
      return loadPendingShiftCommand(window.sessionStorage, userId);
    }
    return null;
  });

  const effectivePending = pendingCommand !== undefined ? pendingCommand : localPending;
  const gate = evaluateShiftActionGate(effectivePending, { kind: 'close', shiftId: shift.id });
  const replayClosePending =
    gate.mode === 'replay_existing' && gate.pending.kind === 'close' ? gate.pending : null;
  const blockedGate = gate.mode === 'blocked_by_pending' ? gate : null;

  // Rule 2: Empty input is NOT treated as 0 đ — starts empty so cashier must type explicit amount (including "0").
  const [cashRaw, setCashRaw] = useState(() =>
    replayClosePending ? String(replayClosePending.countedCash) : '',
  );
  const [step, setStep] = useState<'input' | 'confirm'>(() =>
    replayClosePending ? 'confirm' : 'input',
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submittingRef = useRef(false);
  const dialogRef = useRef<HTMLFormElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const confirmBtnRef = useRef<HTMLButtonElement | null>(null);

  const isReplay = Boolean(replayClosePending);
  const displayedError =
    error ?? (replayClosePending && gate.mode === 'replay_existing' ? gate.message : null);

  useModalFocus(dialogRef, {
    initialFocusRef: step === 'input' && !isReplay && !blockedGate ? inputRef : confirmBtnRef,
  });

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !submitting) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, submitting]);

  const parsed = parseBlindCountedCash(cashRaw);

  const persistPending = (
    countedCash: number,
    idempotencyKey: string,
    status: 'submitting' | 'uncertain',
  ): SavePendingShiftResult => {
    const cmd: PendingShiftCommand = {
      version: 1,
      userId,
      kind: 'close',
      idempotencyKey,
      shiftId: shift.id,
      countedCash,
      openTableCountSnapshot: shift.openTableCount,
      status,
      createdAt: new Date().toISOString(),
    };
    if (typeof window !== 'undefined') {
      const saveResult = savePendingShiftCommandIfAllowed(window.sessionStorage, cmd);
      if (!saveResult.ok) {
        if (saveResult.reason === 'blocked_by_pending') {
          setLocalPending(saveResult.blockedBy);
          onPendingSaved(saveResult.blockedBy);
        }
        return saveResult;
      }
    }
    setLocalPending(cmd);
    onPendingSaved(cmd);
    return { ok: true };
  };

  const clearPending = () => {
    if (typeof window !== 'undefined') {
      clearPendingShiftCommand(window.sessionStorage, userId);
    }
    setLocalPending(null);
    onPendingCleared();
  };

  const submitClose = async (
    countedCash: number,
    idempotencyKey: string,
    wasPreviouslyPending: boolean,
  ) => {
    if (submittingRef.current) return;
    submittingRef.current = true;
    setSubmitting(true);
    setError(null);

    try {
      const saved = persistPending(countedCash, idempotencyKey, 'submitting');
      if (!saved.ok) {
        if (saved.reason === 'blocked_by_pending' || !wasPreviouslyPending) {
          setError(formatShiftSaveFailureMessage(saved, { kind: 'close', shiftId: shift.id }));
          return;
        }
      }

      const res = await fetchFloorJsonWithTimeout<{ shift?: ShiftDetailDto } & ShiftApiErrorBody>(
        '/api/v1/shifts/current/close',
        {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            idempotencyKey,
            shiftId: shift.id,
            countedCash,
          }),
        },
        WRITE_TIMEOUT_MS,
      );

      if (!res.ok) {
        if (res.status === 401) {
          persistPending(countedCash, idempotencyKey, 'uncertain');
          onUnauthorized();
          return;
        }
        if (res.status === 403) {
          persistPending(countedCash, idempotencyKey, 'uncertain');
          onForbidden();
          return;
        }
        const mapped = mapShiftError(res.status, res.data, 'Không thể chốt ca làm việc.');
        if (mapped.keepPendingKey) {
          persistPending(countedCash, idempotencyKey, 'uncertain');
          setError(mapped.message);
          return;
        }
        // Definite 4xx rejection (DEC-030): discard key; never trap user in modal on conflict/404.
        clearPending();
        if (mapped.shouldCloseModal) {
          await onConflict(mapped.message);
          return;
        }
        setError(mapped.message);
        setStep('input');
        return;
      }

      if (!res.data?.shift) {
        persistPending(countedCash, idempotencyKey, 'uncertain');
        setError(
          'Phản hồi chốt ca không đầy đủ. Khóa gửi đã được giữ nguyên — vui lòng bấm Gửi lại cùng khóa để nhận biên bản.',
        );
        return;
      }

      clearPending();
      onClosed(res.data.shift);
    } catch (err) {
      persistPending(countedCash, idempotencyKey, 'uncertain');
      if (err instanceof FloorFetchTimeoutError) {
        setError(
          'Quá thời gian chờ phản hồi chốt ca. Số đếm và khóa gửi đã được giữ nguyên — bấm Gửi lại cùng khóa để nhận đúng biên bản.',
        );
      } else {
        setError(
          'Mất kết nối máy chủ khi chốt ca. Số đếm và khóa gửi đã được giữ nguyên — kiểm tra mạng rồi bấm Gửi lại cùng khóa.',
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
        : effectivePending;
    const latestGate = evaluateShiftActionGate(latestPending, { kind: 'close', shiftId: shift.id });

    if (latestGate.mode === 'blocked_by_pending') {
      setLocalPending(latestGate.pending);
      onPendingSaved(latestGate.pending);
      setError(latestGate.reason);
      return;
    }

    if (latestGate.mode === 'replay_existing' && latestGate.pending.kind === 'close') {
      await submitClose(
        latestGate.pending.countedCash,
        latestGate.pending.idempotencyKey,
        true,
      );
      return;
    }

    if (!parsed.ok) {
      setError(parsed.error);
      return;
    }

    if (step === 'input') {
      setError(null);
      setStep('confirm');
      return;
    }

    const key = crypto.randomUUID();
    await submitClose(parsed.amount, key, false);
  };

  const confirmedAmount = replayClosePending
    ? replayClosePending.countedCash
    : parsed.ok
      ? parsed.amount
      : null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4"
      style={{ backgroundColor: 'var(--color-overlay)' }}
      role="dialog"
      aria-modal="true"
      aria-label="Chốt ca mù"
    >
      <form
        ref={dialogRef}
        onSubmit={(e) => void handleSubmit(e)}
        className="w-full sm:max-w-lg max-h-[90vh] flex flex-col rounded-t-2xl sm:rounded-2xl border overflow-hidden"
        style={{
          backgroundColor: 'var(--color-surface-card)',
          borderColor: 'var(--color-border-strong)',
          boxShadow: 'var(--shadow-modal)',
        }}
      >
        <div
          className="px-5 py-4 border-b flex items-center justify-between gap-3 shrink-0"
          style={{ borderColor: 'var(--color-border-subtle)' }}
        >
          <div>
            <h2 className="text-[18px] font-bold">
              {step === 'confirm' || isReplay ? 'Xác nhận chốt ca mù' : 'Chốt ca mù'}
            </h2>
            <p className="text-[12px] mt-0.5" style={{ color: 'var(--color-text-secondary)' }}>
              Người mở: {shift.openedByName} · Mở lúc {formatDateTimeVn(shift.openedAt)}
            </p>
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            aria-label="Đóng hộp thoại chốt ca"
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl border text-[18px] font-bold cursor-pointer disabled:opacity-40"
            style={{ borderColor: 'var(--color-border-strong)' }}
          >
            ×
          </button>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto flex-1">
          {/* Handover notice */}
          <div
            className="rounded-xl border p-3.5 text-[13px] space-y-1"
            style={
              shift.openTableCount > 0
                ? {
                    backgroundColor: 'var(--color-status-warning-subtle)',
                    borderColor: 'var(--color-status-warning)',
                    color: 'var(--color-status-warning-text)',
                  }
                : {
                    backgroundColor: 'var(--color-surface-subtle)',
                    borderColor: 'var(--color-border-subtle)',
                    color: 'var(--color-text-secondary)',
                  }
            }
          >
            {shift.openTableCount > 0 ? (
              <>
                <p className="font-bold">
                  Hiện còn <span className="tabular-nums">{shift.openTableCount}</span> bàn trả sau
                  đang mở.
                </p>
                <p>
                  Các bàn này sẽ được chụp ảnh và bàn giao tự động sang ca sau; tiền thu khi khách
                  trả sẽ tính vào ca thu tiền.
                </p>
              </>
            ) : (
              <p className="font-semibold">
                Hiện có <span className="tabular-nums">0</span> bàn trả sau đang mở cần bàn giao.
              </p>
            )}
          </div>

          {/* Non-editable blind close rule reminder */}
          <div
            className="rounded-xl border p-3.5 text-[13px]"
            style={{
              backgroundColor: 'var(--color-brand-accent-subtle)',
              borderColor: 'var(--color-brand-accent)',
              color: 'var(--color-brand-accent-text)',
            }}
          >
            <p className="font-bold">Lưu ý chốt ca mù (BR-15):</p>
            <p className="mt-0.5">
              Nhập chính xác số tiền mặt thực tế đếm được trong két. Sau khi xác nhận, ca sẽ đóng
              ngay và <strong>không thể sửa lại số đếm</strong>.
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
            </div>
          )}

          {displayedError && !blockedGate && (
            <div
              role="alert"
              className="rounded-xl border p-3.5 text-[13px] font-semibold"
              style={{
                backgroundColor: 'var(--color-status-danger-subtle)',
                borderColor: 'var(--color-status-danger)',
                color: 'var(--color-status-danger-text)',
              }}
            >
              {displayedError}
            </div>
          )}

          {step === 'input' && !isReplay ? (
            <div className="space-y-2">
              <label htmlFor="blind-counted-cash" className="block text-[13px] font-bold">
                Tiền mặt thực đếm trong két (VND) <span aria-hidden="true">*</span>
              </label>
              <input
                ref={inputRef}
                id="blind-counted-cash"
                type="text"
                inputMode="numeric"
                disabled={submitting || Boolean(blockedGate)}
                value={cashRaw}
                onChange={(e) => {
                  const digitsOnly = e.target.value.replace(/[^\d]/g, '');
                  setCashRaw(digitsOnly);
                  setError(null);
                }}
                placeholder="Nhập số tiền mặt thực đếm (gõ 0 nếu két 0 đ)"
                className="w-full min-h-[48px] px-3.5 rounded-xl border text-[18px] font-bold tabular-nums disabled:opacity-60"
                style={{
                  backgroundColor: 'var(--color-bg-canvas)',
                  borderColor: 'var(--color-border-strong)',
                }}
              />
              <p
                className="text-[14px] font-bold tabular-nums"
                style={{
                  color: parsed.ok ? 'var(--color-text-primary)' : 'var(--color-text-secondary)',
                }}
              >
                {parsed.ok
                  ? `Số đã nhập: ${formatVnd(parsed.amount)}`
                  : 'Ô trống không tự hiểu là 0 đ — muốn chốt 0 đ hãy gõ số 0.'}
              </p>
            </div>
          ) : (
            <div
              className="rounded-2xl border-2 p-4 space-y-2.5"
              style={{
                backgroundColor: 'var(--color-bg-canvas)',
                borderColor: 'var(--color-brand-primary)',
              }}
            >
              <p className="text-[13px] font-semibold" style={{ color: 'var(--color-text-secondary)' }}>
                Kiểm tra lại trước khi gửi chốt ca:
              </p>
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-[14px] font-semibold">Tiền mặt thực đếm đã nhập:</span>
                <span className="text-[22px] font-extrabold tabular-nums">
                  {confirmedAmount !== null ? formatVnd(confirmedAmount) : '—'}
                </span>
              </div>
              <div className="flex items-baseline justify-between gap-2 text-[13px]">
                <span style={{ color: 'var(--color-text-secondary)' }}>Số bàn bàn giao ca sau:</span>
                <span className="font-bold tabular-nums">{shift.openTableCount} bàn</span>
              </div>
              <p
                className="text-[12px] font-semibold pt-2 border-t"
                style={{
                  borderColor: 'var(--color-border-subtle)',
                  color: 'var(--color-status-danger-text)',
                }}
              >
                Xác nhận xong ca sẽ đóng ngay và số đếm {confirmedAmount !== null ? formatVnd(confirmedAmount) : ''} không thể chỉnh sửa.
              </p>
            </div>
          )}
        </div>

        <div
          className="px-5 py-3.5 border-t flex flex-wrap items-center justify-end gap-2 shrink-0"
          style={{
            backgroundColor: 'var(--color-surface-subtle)',
            borderColor: 'var(--color-border-subtle)',
          }}
        >
          {(isReplay || blockedGate) && (
            <button
              type="button"
              disabled={submitting}
              onClick={() => {
                clearPending();
                setError(null);
                setStep('input');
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
          {step === 'confirm' && !isReplay && !blockedGate ? (
            <button
              type="button"
              disabled={submitting}
              onClick={() => {
                setStep('input');
                setError(null);
              }}
              className="min-h-[44px] px-4 rounded-xl border text-[14px] font-semibold cursor-pointer disabled:opacity-40"
              style={{
                backgroundColor: 'var(--color-surface-card)',
                borderColor: 'var(--color-border-strong)',
              }}
            >
              Quay lại sửa
            </button>
          ) : (
            <button
              type="button"
              disabled={submitting}
              onClick={onClose}
              className="min-h-[44px] px-4 rounded-xl border text-[14px] font-semibold cursor-pointer disabled:opacity-40"
              style={{
                backgroundColor: 'var(--color-surface-card)',
                borderColor: 'var(--color-border-strong)',
              }}
            >
              {isReplay ? 'Đóng (giữ lệnh chờ)' : 'Hủy'}
            </button>
          )}
          <button
            ref={confirmBtnRef}
            type="submit"
            disabled={submitting || Boolean(blockedGate) || (!isReplay && !parsed.ok)}
            className="min-h-[48px] px-5 rounded-xl text-[14px] font-bold cursor-pointer disabled:opacity-50"
            style={{
              backgroundColor: 'var(--color-brand-primary)',
              color: 'var(--color-brand-primary-fg)',
            }}
          >
            {submitting
              ? 'Đang chốt ca...'
              : isReplay
                ? 'Gửi lại cùng khóa để nhận biên bản'
                : step === 'input'
                  ? 'Tiếp tục xác nhận'
                  : 'Xác nhận chốt ca'}
          </button>
        </div>
      </form>
    </div>
  );
}
