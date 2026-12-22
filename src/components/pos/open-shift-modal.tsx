'use client';

import Link from 'next/link';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  FloorFetchTimeoutError,
  fetchFloorJsonWithTimeout,
} from '@/components/floor/floor-utils';
import {
  QUICK_SHIFT_AMOUNTS,
  formatDateTimeVn,
  formatVnd,
  parseVndDigits,
  type PosApiErrorBody,
} from '@/modules/orders/pos-utils';
import type { CurrentShiftDto } from '@/modules/shifts/schemas';
import {
  clearPendingShiftCommand,
  describeShiftVariance,
  evaluateShiftActionGate,
  formatShiftSaveFailureMessage,
  loadPendingShiftCommand,
  mapShiftError,
  savePendingShiftCommandIfAllowed,
  type PendingShiftCommand,
  type SavePendingShiftResult,
} from '@/modules/shifts/shift-client-rules';
import { useModalFocus } from './use-modal-focus';

const WRITE_TIMEOUT_MS = 15000;

export function OpenShiftModal({
  userId,
  variant = 'modal',
  pendingExplanation,
  pendingCommand,
  onClose,
  onOpened,
  onPendingSaved,
  onPendingCleared,
  onFocusRecoveryCard,
  onShiftReloadRequired,
  onUnauthorized,
  onForbidden,
}: {
  userId?: string;
  variant?: 'modal' | 'inline';
  pendingExplanation: CurrentShiftDto['pendingExplanation'];
  pendingCommand?: PendingShiftCommand | null;
  onClose?: () => void;
  onOpened: (nextShift: CurrentShiftDto) => void;
  onPendingSaved?: (cmd: PendingShiftCommand) => void;
  onPendingCleared?: () => void;
  onFocusRecoveryCard?: () => void;
  onShiftReloadRequired: () => Promise<void>;
  onUnauthorized: () => void;
  onForbidden: () => void;
}) {
  const isModal = variant === 'modal';

  const [localPending, setLocalPending] = useState<PendingShiftCommand | null>(() => {
    if (typeof window !== 'undefined' && userId) {
      return loadPendingShiftCommand(window.sessionStorage, userId);
    }
    return null;
  });

  const effectivePending = pendingCommand !== undefined ? pendingCommand : localPending;
  const gate = evaluateShiftActionGate(effectivePending, { kind: 'open' });
  const replayOpenPending =
    gate.mode === 'replay_existing' && gate.pending.kind === 'open' ? gate.pending : null;
  const blockedGate = gate.mode === 'blocked_by_pending' ? gate : null;

  const [cashRaw, setCashRaw] = useState(() =>
    replayOpenPending ? String(replayOpenPending.openingCash) : '0',
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submittingRef = useRef(false);
  const dialogRef = useRef<HTMLFormElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const displayedCashRaw = replayOpenPending ? String(replayOpenPending.openingCash) : cashRaw;
  const displayedError =
    error ?? (replayOpenPending ? gate.mode === 'replay_existing' ? gate.message : null : null);

  useModalFocus(dialogRef, { initialFocusRef: inputRef, active: isModal });

  useEffect(() => {
    if (isModal && !replayOpenPending && !blockedGate) {
      inputRef.current?.select();
    }
  }, [isModal, replayOpenPending, blockedGate]);

  useEffect(() => {
    if (!isModal || !onClose) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !submitting) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isModal, onClose, submitting]);

  const parsedCash = parseVndDigits(displayedCashRaw);
  const pendingVarianceInfo = pendingExplanation
    ? describeShiftVariance(pendingExplanation.variance)
    : null;

  const persistPendingOpen = (
    openingCash: number,
    idempotencyKey: string,
    status: 'submitting' | 'uncertain',
  ): SavePendingShiftResult => {
    if (typeof window === 'undefined' || !userId) return { ok: true };
    const cmd: PendingShiftCommand = {
      version: 1,
      userId,
      kind: 'open',
      idempotencyKey,
      openingCash,
      status,
      createdAt: new Date().toISOString(),
    };
    const saveResult = savePendingShiftCommandIfAllowed(window.sessionStorage, cmd);
    if (!saveResult.ok) {
      if (saveResult.reason === 'blocked_by_pending') {
        setLocalPending(saveResult.blockedBy);
        onPendingSaved?.(saveResult.blockedBy);
      }
      return saveResult;
    }
    setLocalPending(cmd);
    onPendingSaved?.(cmd);
    return { ok: true };
  };

  const clearPendingNow = () => {
    if (typeof window !== 'undefined' && userId) {
      clearPendingShiftCommand(window.sessionStorage, userId);
    }
    setLocalPending(null);
    onPendingCleared?.();
  };

  const submitOpenShift = async (
    openingCash: number,
    idempotencyKey: string,
    wasPreviouslyPending: boolean,
  ) => {
    if (submittingRef.current) return;
    submittingRef.current = true;
    setSubmitting(true);
    setError(null);

    try {
      const saved = persistPendingOpen(openingCash, idempotencyKey, 'submitting');
      if (!saved.ok) {
        // BUG-060: Block new command on storage failure with exact cause; allow replaying an
        // already-in-memory pending command if only storage failed.
        if (saved.reason === 'blocked_by_pending' || !wasPreviouslyPending) {
          setError(formatShiftSaveFailureMessage(saved, { kind: 'open' }));
          return;
        }
      }

      const res = await fetchFloorJsonWithTimeout<CurrentShiftDto & PosApiErrorBody>(
        '/api/v1/shifts/open',
        {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ idempotencyKey, openingCash }),
        },
        WRITE_TIMEOUT_MS,
      );

      if (!res.ok) {
        if (res.status === 401) {
          persistPendingOpen(openingCash, idempotencyKey, 'uncertain');
          onUnauthorized();
          return;
        }
        if (res.status === 403) {
          persistPendingOpen(openingCash, idempotencyKey, 'uncertain');
          onForbidden();
          return;
        }
        const mapped = mapShiftError(res.status, res.data, 'Không thể mở ca làm việc.');
        if (mapped.keepPendingKey) {
          persistPendingOpen(openingCash, idempotencyKey, 'uncertain');
          setError(
            'Máy chủ gặp lỗi khi mở ca — dữ liệu và khóa gửi đã được giữ nguyên, bấm Thử mở ca lại (cùng khóa).',
          );
          return;
        }
        // Definite 4xx business rejection (DEC-030): discard old idempotencyKey
        clearPendingNow();
        setError(mapped.message);
        if (mapped.shouldReload) {
          await onShiftReloadRequired();
        }
        return;
      }

      if (!res.data || !res.data.shift) {
        persistPendingOpen(openingCash, idempotencyKey, 'uncertain');
        setError('Phản hồi mở ca không đầy đủ. Vui lòng bấm Thử mở ca lại (cùng khóa) hoặc kiểm tra trạng thái ca.');
        return;
      }

      clearPendingNow();
      onOpened(res.data);
    } catch (err) {
      persistPendingOpen(openingCash, idempotencyKey, 'uncertain');
      if (err instanceof FloorFetchTimeoutError) {
        setError(
          'Quá thời gian chờ phản hồi mở ca. Dữ liệu và khóa gửi đã được giữ nguyên — bấm Thử mở ca lại (cùng khóa) để xác nhận.',
        );
      } else {
        setError(
          'Mất kết nối máy chủ khi mở ca. Dữ liệu và khóa gửi đã được giữ nguyên — kiểm tra mạng rồi bấm Thử mở ca lại (cùng khóa).',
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

    // Re-read storage at submit time to guarantee no overwrite of another pending command (BUG-057)
    const latestPending =
      typeof window !== 'undefined' && userId
        ? loadPendingShiftCommand(window.sessionStorage, userId)
        : effectivePending;
    const latestGate = evaluateShiftActionGate(latestPending, { kind: 'open' });

    if (latestGate.mode === 'blocked_by_pending') {
      setLocalPending(latestGate.pending);
      onPendingSaved?.(latestGate.pending);
      setError(latestGate.reason);
      return;
    }

    if (latestGate.mode === 'replay_existing' && latestGate.pending.kind === 'open') {
      await submitOpenShift(
        latestGate.pending.openingCash,
        latestGate.pending.idempotencyKey,
        true,
      );
      return;
    }

    if (parsedCash === null) {
      setError('Vui lòng nhập tiền đầu két hợp lệ (số nguyên VND ≥ 0).');
      return;
    }

    const key = crypto.randomUUID();
    await submitOpenShift(parsedCash, key, false);
  };

  const handleDiscardPending = () => {
    if (submitting) return;
    clearPendingNow();
    setError(null);
  };

  const inputsDisabled = submitting || Boolean(replayOpenPending) || Boolean(blockedGate);

  const formContent = (
    <form
      ref={dialogRef}
      onSubmit={(e) => void handleSubmit(e)}
      className={
        isModal
          ? 'w-full sm:max-w-md max-h-[90vh] flex flex-col rounded-t-2xl sm:rounded-2xl border overflow-hidden'
          : 'w-full flex flex-col rounded-2xl border overflow-hidden'
      }
      style={{
        backgroundColor: 'var(--color-surface-card)',
        borderColor: isModal ? 'var(--color-border-strong)' : 'var(--color-border-subtle)',
        boxShadow: isModal ? 'var(--shadow-modal)' : undefined,
      }}
    >
      <div
        className="px-5 py-4 border-b flex items-center justify-between gap-3 shrink-0"
        style={{ borderColor: 'var(--color-border-subtle)' }}
      >
        <div>
          <h2 className="text-[18px] font-bold">Mở ca làm việc mới</h2>
          {!isModal && (
            <p className="text-[13px] mt-0.5" style={{ color: 'var(--color-text-secondary)' }}>
              Nhập số tiền mặt đầu két hiện có trong ngăn kéo trước khi bắt đầu bán hàng.
            </p>
          )}
        </div>
        {isModal && onClose && (
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            aria-label="Đóng hộp thoại mở ca"
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl border text-[18px] font-bold cursor-pointer disabled:opacity-40"
            style={{ borderColor: 'var(--color-border-strong)' }}
          >
            ×
          </button>
        )}
      </div>

      <div className="p-5 space-y-4 overflow-y-auto flex-1">
        {pendingExplanation && pendingVarianceInfo && (
          <div
            role="alert"
            className="rounded-xl border p-3.5 text-[13px] space-y-2"
            style={{
              backgroundColor: 'var(--color-status-warning-subtle)',
              borderColor: 'var(--color-status-warning)',
              color: 'var(--color-status-warning-text)',
            }}
          >
            <p className="font-bold">
              Ca trước (đóng lúc {formatDateTimeVn(pendingExplanation.closedAt)}) đang lệch{' '}
              <span className="tabular-nums">{pendingVarianceInfo.fullText}</span> chưa có giải
              trình.
            </p>
            <p>
              Hệ thống sẽ chặn mở ca mới cho tới khi hoàn tất giải trình chênh lệch trên 10.000 đ.
            </p>
            {isModal && (
              <div>
                <Link
                  href="/shift"
                  onClick={() => onClose?.()}
                  className="inline-flex items-center justify-center min-h-[44px] px-4 rounded-xl text-[13px] font-bold"
                  style={{
                    backgroundColor: 'var(--color-brand-primary)',
                    color: 'var(--color-brand-primary-fg)',
                  }}
                >
                  Đi tới màn hình Ca để giải trình
                </Link>
              </div>
            )}
          </div>
        )}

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
              {isModal ? (
                <Link
                  href="/shift"
                  onClick={() => onClose?.()}
                  className="inline-flex items-center justify-center min-h-[44px] px-4 rounded-xl text-[13px] font-bold"
                  style={{
                    backgroundColor: 'var(--color-brand-primary)',
                    color: 'var(--color-brand-primary-fg)',
                  }}
                >
                  Đi tới màn hình Ca để gửi lại
                </Link>
              ) : (
                onFocusRecoveryCard && (
                  <button
                    type="button"
                    onClick={onFocusRecoveryCard}
                    className="min-h-[44px] px-4 rounded-xl text-[13px] font-bold cursor-pointer"
                    style={{
                      backgroundColor: 'var(--color-brand-primary)',
                      color: 'var(--color-brand-primary-fg)',
                    }}
                  >
                    Đi tới thẻ gửi lại phía trên
                  </button>
                )
              )}
              <button
                type="button"
                disabled={submitting}
                onClick={handleDiscardPending}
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
            className="rounded-xl border p-3.5 text-[13px] font-semibold space-y-2"
            style={{
              backgroundColor: 'var(--color-status-danger-subtle)',
              borderColor: 'var(--color-status-danger)',
              color: 'var(--color-status-danger-text)',
            }}
          >
            <p>{displayedError}</p>
          </div>
        )}

        <div className="space-y-2">
          <label htmlFor="pos-opening-cash" className="block text-[13px] font-bold">
            Tiền mặt đầu két (VND)
          </label>
          <input
            ref={inputRef}
            id="pos-opening-cash"
            type="text"
            inputMode="numeric"
            disabled={inputsDisabled}
            value={displayedCashRaw}
            onChange={(e) => {
              const digitsOnly = e.target.value.replace(/[^\d]/g, '');
              setCashRaw(digitsOnly);
              setError(null);
            }}
            placeholder="0"
            className="w-full min-h-[46px] px-3.5 rounded-xl border text-[16px] font-bold tabular-nums disabled:opacity-60"
            style={{
              backgroundColor: 'var(--color-bg-canvas)',
              borderColor: 'var(--color-border-strong)',
            }}
          />
          <p
            className="text-[13px] font-semibold tabular-nums"
            style={{ color: 'var(--color-text-secondary)' }}
          >
            {parsedCash !== null ? `= ${formatVnd(parsedCash)}` : 'Vui lòng nhập số nguyên ≥ 0'}
          </p>
        </div>

        <div className="space-y-1.5">
          <span
            className="block text-[12px] font-semibold"
            style={{ color: 'var(--color-text-secondary)' }}
          >
            Chọn nhanh tiền đầu két
          </span>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={inputsDisabled}
              onClick={() => {
                setCashRaw('0');
                setError(null);
              }}
              className="min-h-[44px] min-w-[44px] px-3 rounded-xl border text-[13px] font-semibold tabular-nums cursor-pointer disabled:opacity-50"
              style={{
                backgroundColor: 'var(--color-surface-subtle)',
                borderColor: 'var(--color-border-strong)',
              }}
            >
              0 đ
            </button>
            {QUICK_SHIFT_AMOUNTS.map((amount) => (
              <button
                key={amount}
                type="button"
                disabled={inputsDisabled}
                onClick={() => {
                  setCashRaw(String(amount));
                  setError(null);
                }}
                className="min-h-[44px] min-w-[44px] px-3 rounded-xl border text-[13px] font-semibold tabular-nums cursor-pointer disabled:opacity-50"
                style={{
                  backgroundColor: 'var(--color-surface-subtle)',
                  borderColor: 'var(--color-border-strong)',
                }}
              >
                {formatVnd(amount)}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div
        className="px-5 py-3.5 border-t flex flex-wrap items-center justify-end gap-2 shrink-0"
        style={{
          backgroundColor: 'var(--color-surface-subtle)',
          borderColor: 'var(--color-border-subtle)',
        }}
      >
        {replayOpenPending && (
          <button
            type="button"
            disabled={submitting}
            onClick={handleDiscardPending}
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
        {isModal && onClose && (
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
            Đóng
          </button>
        )}
        <button
          type="submit"
          disabled={submitting || Boolean(blockedGate) || (!replayOpenPending && parsedCash === null)}
          className="min-h-[48px] px-5 rounded-xl text-[14px] font-bold cursor-pointer disabled:opacity-50"
          style={{
            backgroundColor: 'var(--color-brand-primary)',
            color: 'var(--color-brand-primary-fg)',
          }}
        >
          {submitting
            ? 'Đang mở ca...'
            : replayOpenPending
              ? 'Thử mở ca lại (cùng khóa)'
              : 'Mở ca làm việc'}
        </button>
      </div>
    </form>
  );

  if (!isModal) {
    return formContent;
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4"
      style={{ backgroundColor: 'var(--color-overlay)' }}
      role="dialog"
      aria-modal="true"
      aria-label="Mở ca làm việc"
    >
      {formContent}
    </div>
  );
}
