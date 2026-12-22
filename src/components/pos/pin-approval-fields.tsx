'use client';

import { useEffect, useId, useMemo } from 'react';
import { ROLE_LABELS } from '@/modules/auth/schemas';
import {
  filterEligibleApprovers,
  formatLockCountdown,
  type ApproverDto,
} from '@/modules/orders/pos-edit-rules';

export interface PinApprovalFieldsProps {
  approvers: readonly ApproverDto[];
  approversLoading: boolean;
  approversError: string | null;
  onReloadApprovers: () => void;
  requireOwner: boolean;
  approverId: string;
  onApproverChange: (nextApproverId: string) => void;
  fixedApprover?: { id: string; label: string } | null;
  pin: string;
  onPinChange: (nextPin: string) => void;
  disabled?: boolean;
  pinError: string | null;
  remainingLockSeconds: number;
  helperText?: string;
  idPrefix?: string;
}

/**
 * Reusable approver selector + 6-digit PIN input with autocomplete disabled and 429 countdown.
 * PIN is strictly controlled by the parent modal's ephemeral state and cleared on close.
 */
export function PinApprovalFields({
  approvers,
  approversLoading,
  approversError,
  onReloadApprovers,
  requireOwner,
  approverId,
  onApproverChange,
  fixedApprover = null,
  pin,
  onPinChange,
  disabled = false,
  pinError,
  remainingLockSeconds,
  helperText,
  idPrefix = 'pos-pin',
}: PinApprovalFieldsProps) {
  const generatedId = useId();
  const approverFieldId = `${idPrefix}-approver-${generatedId}`;
  const pinFieldId = `${idPrefix}-code-${generatedId}`;

  const eligibleApprovers = useMemo(
    () => filterEligibleApprovers(approvers, requireOwner),
    [approvers, requireOwner],
  );

  // Auto-select first eligible approver when list loads or requireOwner switches to OWNER-only
  useEffect(() => {
    if (fixedApprover) return;
    if (eligibleApprovers.length === 0) {
      if (approverId !== '') onApproverChange('');
      return;
    }
    const stillValid = eligibleApprovers.some((a) => a.id === approverId);
    if (!stillValid) {
      onApproverChange(eligibleApprovers[0]!.id);
    }
  }, [approverId, eligibleApprovers, fixedApprover, onApproverChange]);

  const isLockedOut = remainingLockSeconds > 0;
  const fieldDisabled = disabled || isLockedOut;

  return (
    <div
      className="rounded-2xl border p-3.5 space-y-3"
      style={{
        backgroundColor: 'var(--color-bg-canvas)',
        borderColor: pinError || isLockedOut
          ? 'var(--color-status-danger)'
          : 'var(--color-border-strong)',
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-[13px] font-bold">
          {requireOwner ? 'Xác thực PIN Chủ quán (bắt buộc)' : 'Xác thực PIN người duyệt'}
        </div>
        {!fixedApprover && (
          <button
            type="button"
            disabled={approversLoading || disabled}
            onClick={onReloadApprovers}
            className="min-h-[44px] px-3 rounded-xl border text-[12px] font-semibold cursor-pointer disabled:opacity-50"
            style={{
              backgroundColor: 'var(--color-surface-card)',
              borderColor: 'var(--color-border-strong)',
            }}
          >
            {approversLoading ? 'Đang tải...' : 'Tải lại người duyệt'}
          </button>
        )}
      </div>

      {helperText && (
        <p className="text-[12px]" style={{ color: 'var(--color-text-secondary)' }}>
          {helperText}
        </p>
      )}

      {isLockedOut && (
        <div
          role="alert"
          className="rounded-xl border p-3 text-[13px] font-bold tabular-nums"
          style={{
            backgroundColor: 'var(--color-status-danger-subtle)',
            borderColor: 'var(--color-status-danger)',
            color: 'var(--color-status-danger-text)',
          }}
        >
          Xác thực PIN đang bị khóa do nhập sai 5 lần. Vui lòng thử lại sau{' '}
          {formatLockCountdown(remainingLockSeconds)}.
        </div>
      )}

      {pinError && !isLockedOut && (
        <div
          role="alert"
          className="rounded-xl border p-3 text-[13px] font-semibold"
          style={{
            backgroundColor: 'var(--color-status-danger-subtle)',
            borderColor: 'var(--color-status-danger)',
            color: 'var(--color-status-danger-text)',
          }}
        >
          {pinError}
        </div>
      )}

      {approversError && !fixedApprover && (
        <div
          role="alert"
          className="rounded-xl border p-3 text-[13px] font-semibold"
          style={{
            backgroundColor: 'var(--color-status-danger-subtle)',
            borderColor: 'var(--color-status-danger)',
            color: 'var(--color-status-danger-text)',
          }}
        >
          {approversError}
        </div>
      )}

      {/* Approver selector or locked fixed approver */}
      <div className="space-y-1">
        <label
          htmlFor={approverFieldId}
          className="block text-[12px] font-bold"
          style={{ color: 'var(--color-text-secondary)' }}
        >
          Người duyệt
        </label>
        {fixedApprover ? (
          <div
            id={approverFieldId}
            className="min-h-[44px] px-3.5 py-2.5 rounded-xl border text-[14px] font-bold flex items-center"
            style={{
              backgroundColor: 'var(--color-surface-subtle)',
              borderColor: 'var(--color-border-strong)',
            }}
          >
            {fixedApprover.label}
          </div>
        ) : approversLoading && eligibleApprovers.length === 0 ? (
          <div
            className="min-h-[44px] px-3.5 py-2.5 rounded-xl border text-[13px] flex items-center"
            style={{
              backgroundColor: 'var(--color-surface-subtle)',
              borderColor: 'var(--color-border-subtle)',
              color: 'var(--color-text-secondary)',
            }}
          >
            Đang tải danh sách người duyệt...
          </div>
        ) : eligibleApprovers.length === 0 ? (
          <div
            role="alert"
            className="rounded-xl border p-3 text-[13px] font-semibold"
            style={{
              backgroundColor: 'var(--color-status-warning-subtle)',
              borderColor: 'var(--color-status-warning)',
              color: 'var(--color-status-warning-text)',
            }}
          >
            {requireOwner
              ? 'Chưa có tài khoản Chủ quán đang hoạt động được cài mã PIN 6 số.'
              : 'Chưa có tài khoản Quản lý hoặc Chủ quán đang hoạt động được cài mã PIN 6 số.'}
          </div>
        ) : (
          <select
            id={approverFieldId}
            data-pin-approver={idPrefix}
            disabled={fieldDisabled}
            value={approverId}
            onChange={(e) => onApproverChange(e.target.value)}
            className="w-full min-h-[46px] px-3.5 rounded-xl border text-[14px] font-semibold disabled:opacity-60"
            style={{
              backgroundColor: 'var(--color-surface-card)',
              borderColor: 'var(--color-border-strong)',
            }}
          >
            {eligibleApprovers.map((a) => (
              <option key={a.id} value={a.id}>
                {a.fullName} ({ROLE_LABELS[a.role]})
              </option>
            ))}
          </select>
        )}
      </div>

      {/* 6-digit PIN input — autocomplete disabled */}
      <div className="space-y-1">
        <label
          htmlFor={pinFieldId}
          className="block text-[12px] font-bold"
          style={{ color: 'var(--color-text-secondary)' }}
        >
          Mã PIN duyệt (6 chữ số)
        </label>
        <input
          id={pinFieldId}
          data-pin-input={idPrefix}
          name={`${idPrefix}-approval-code`}
          type="password"
          inputMode="numeric"
          pattern="[0-9]*"
          maxLength={6}
          autoComplete="off"
          spellCheck={false}
          data-lpignore="true"
          data-1p-ignore="true"
          disabled={fieldDisabled || (!fixedApprover && eligibleApprovers.length === 0)}
          value={pin}
          onChange={(e) => {
            const digitsOnly = e.target.value.replace(/\D/g, '').slice(0, 6);
            onPinChange(digitsOnly);
          }}
          placeholder="Nhập 6 chữ số PIN"
          className="w-full min-h-[46px] px-3.5 rounded-xl border text-[18px] font-mono tracking-[0.25em] disabled:opacity-60"
          style={{
            backgroundColor: 'var(--color-surface-card)',
            borderColor: pinError ? 'var(--color-status-danger)' : 'var(--color-border-strong)',
          }}
        />
        <div className="text-[11px] tabular-nums" style={{ color: 'var(--color-text-secondary)' }}>
          Đã nhập {pin.length}/6 số · Mã PIN không được lưu lại sau khi đóng hộp thoại.
        </div>
      </div>
    </div>
  );
}
