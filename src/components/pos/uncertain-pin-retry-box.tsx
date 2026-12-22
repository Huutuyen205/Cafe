'use client';

import { useId } from 'react';
import {
  buildApprovalScopeKey,
  formatLockCountdown,
  validatePinFormat,
  type ApproverDto,
} from '@/modules/orders/pos-edit-rules';
import type { PendingSubmission } from '@/modules/orders/pos-utils';
import { useScopedPin } from './use-scoped-pin';

/**
 * Inline recovery box shown ONLY after a PIN-less idempotent replay probe confirmed
 * the server had NOT committed the original uncertain command.
 * Keeps the exact same idempotencyKey and approverId, asks only for the 6-digit PIN.
 * BUG-037: Uses shared `useScopedPin` bound to `(idempotencyKey, approverId, orderId)`.
 * BUG-044: Uses React `useId()` so DOM ids never collide.
 */
export function UncertainPinRetryBox({
  submission,
  approvers,
  submitting,
  pinError,
  pinResetSeq = 0,
  paused = false,
  remainingLockSeconds,
  onSubmitWithPin,
  onCancelConfirmedUncommitted,
}: {
  submission: PendingSubmission;
  approvers: readonly ApproverDto[];
  submitting: boolean;
  pinError: string | null;
  pinResetSeq?: number;
  paused?: boolean;
  remainingLockSeconds: number;
  onSubmitWithPin: (pin: string) => void;
  onCancelConfirmedUncommitted: () => void;
}) {
  const inputId = useId();
  const isLockedOut = remainingLockSeconds > 0;
  const scopeKey = buildApprovalScopeKey({
    kind: 'uncertain_retry',
    idempotencyKey: submission.idempotencyKey,
    approverId: submission.approverId ?? '',
    orderId: 'orderId' in submission ? submission.orderId : '',
    visible: !isLockedOut,
    paused,
  });
  const { pin, setPin, clearPin } = useScopedPin({ scopeKey, resetSeq: pinResetSeq });

  const approverMatch = approvers.find((a) => a.id === submission.approverId);
  const approverLabel =
    submission.approverName ||
    approverMatch?.fullName ||
    (submission.approverId ? `Người duyệt (${submission.approverId.slice(0, 8)}…)` : 'Người duyệt ban đầu');

  const pinValid = validatePinFormat(pin).valid;

  const handleSubmit = () => {
    if (!pinValid || submitting || isLockedOut) return;
    const value = pin;
    clearPin();
    onSubmitWithPin(value);
  };

  return (
    <div
      data-uncertain-pin-box="true"
      className="rounded-xl border p-3 space-y-2.5"
      style={{
        backgroundColor: 'var(--color-surface-card)',
        borderColor: 'var(--color-status-danger)',
        color: 'var(--color-text-primary)',
      }}
    >
      <div className="text-[12px] font-bold" style={{ color: 'var(--color-status-danger-text)' }}>
        Máy chủ xác nhận lần gửi trước chưa được ghi. Vui lòng nhập lại mã PIN của{' '}
        <strong>{approverLabel}</strong> để gửi lại cùng khóa.
      </div>

      {isLockedOut && (
        <div
          role="alert"
          className="rounded-lg border p-2.5 text-[12px] font-bold tabular-nums"
          style={{
            backgroundColor: 'var(--color-status-danger-subtle)',
            borderColor: 'var(--color-status-danger)',
            color: 'var(--color-status-danger-text)',
          }}
        >
          PIN đang bị khóa. Thử lại sau {formatLockCountdown(remainingLockSeconds)}.
        </div>
      )}

      {pinError && !isLockedOut && (
        <div
          role="alert"
          className="rounded-lg border p-2.5 text-[12px] font-semibold"
          style={{
            backgroundColor: 'var(--color-status-danger-subtle)',
            borderColor: 'var(--color-status-danger)',
            color: 'var(--color-status-danger-text)',
          }}
        >
          {pinError}
        </div>
      )}

      <div className="space-y-1">
        <label
          htmlFor={inputId}
          className="block text-[12px] font-bold"
          style={{ color: 'var(--color-text-secondary)' }}
        >
          Mã PIN 6 số của {approverLabel}
        </label>
        <input
          id={inputId}
          data-uncertain-pin-input="true"
          name="uncertain-retry-approval-code"
          type="password"
          inputMode="numeric"
          pattern="[0-9]*"
          maxLength={6}
          autoComplete="off"
          spellCheck={false}
          data-lpignore="true"
          data-1p-ignore="true"
          disabled={submitting || isLockedOut}
          value={pin}
          onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && pinValid && !submitting && !isLockedOut) {
              e.preventDefault();
              handleSubmit();
            }
          }}
          placeholder="Nhập 6 chữ số PIN"
          className="w-full min-h-[44px] px-3 rounded-xl border text-[16px] font-mono tracking-[0.25em] disabled:opacity-60"
          style={{
            backgroundColor: 'var(--color-bg-canvas)',
            borderColor: 'var(--color-border-strong)',
          }}
        />
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={!pinValid || submitting || isLockedOut}
          onClick={handleSubmit}
          className="flex-1 min-h-[44px] min-w-[44px] px-3.5 rounded-xl text-[13px] font-bold cursor-pointer disabled:opacity-50"
          style={{
            backgroundColor: 'var(--color-status-danger)',
            color: '#FFFFFF',
          }}
        >
          {submitting ? 'Đang gửi lại...' : 'Nhập PIN & Gửi lại cùng khóa'}
        </button>
        <button
          type="button"
          disabled={submitting}
          onClick={onCancelConfirmedUncommitted}
          className="min-h-[44px] min-w-[44px] px-3.5 rounded-xl border text-[13px] font-semibold cursor-pointer disabled:opacity-50"
          style={{
            backgroundColor: 'var(--color-surface-subtle)',
            borderColor: 'var(--color-border-strong)',
          }}
        >
          Hủy gửi lại
        </button>
      </div>
    </div>
  );
}
