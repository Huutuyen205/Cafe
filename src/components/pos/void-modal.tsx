'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import type { UserRoleType } from '@/modules/auth/schemas';
import {
  REASON_MAX_CHARS,
  REASON_MIN_CHARS,
  VOID_REASON_QUICK_OPTIONS,
  buildApprovalScopeKey,
  filterEligibleApprovers,
  getVoidApprovalRequirement,
  hasOrderDiscount,
  isLastActiveOrderItem,
  validatePinFormat,
  validateReasonText,
  type ApproverDto,
} from '@/modules/orders/pos-edit-rules';
import {
  ORDER_ITEM_STATUS_LABELS,
  formatVnd,
  type PendingSubmission,
} from '@/modules/orders/pos-utils';
import type { OrderDto } from '@/modules/orders/schemas';
import { PinApprovalFields } from './pin-approval-fields';
import { UncertainPinRetryBox } from './uncertain-pin-retry-box';
import { useModalFocus } from './use-modal-focus';
import { useScopedPin } from './use-scoped-pin';

export type VoidModalTarget =
  | { kind: 'item'; order: OrderDto; item: OrderDto['items'][number] }
  | { kind: 'order'; order: OrderDto };

export interface VoidModalSubmitPayload {
  reason: string;
  approval?: {
    approverId: string;
    approverName: string;
    pin: string;
  };
}

export function VoidModal({
  target,
  currentOrderVersion,
  userRole,
  approvers,
  approversLoading,
  approversError,
  onReloadApprovers,
  remainingLockSeconds,
  submitting,
  uncertainSubmission,
  showUncertainPinBox = false,
  storageWarning = null,
  errorMessage,
  pinError,
  pinResetSeq,
  onConfirmVoid,
  onRetryUncertain,
  onCancelUncertain,
  onClose,
}: {
  target: VoidModalTarget;
  currentOrderVersion?: number;
  userRole: UserRoleType;
  approvers: readonly ApproverDto[];
  approversLoading: boolean;
  approversError: string | null;
  onReloadApprovers: () => void;
  remainingLockSeconds: number;
  submitting: boolean;
  uncertainSubmission: PendingSubmission | null;
  showUncertainPinBox?: boolean;
  storageWarning?: string | null;
  errorMessage: string | null;
  pinError: string | null;
  pinResetSeq: number;
  onConfirmVoid: (payload: VoidModalSubmitPayload) => void;
  onRetryUncertain: (pin?: string) => void;
  onCancelUncertain: () => void;
  onClose: () => void;
}) {
  const [reason, setReason] = useState('');
  const [approverId, setApproverId] = useState('');

  const dialogRef = useRef<HTMLDivElement | null>(null);
  const reasonInputRef = useRef<HTMLTextAreaElement | null>(null);
  const locked = submitting || uncertainSubmission !== null;

  useModalFocus(dialogRef, { initialFocusRef: reasonInputRef });

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !locked) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [locked, onClose]);

  const approvalReq = useMemo(() => getVoidApprovalRequirement(userRole), [userRole]);
  const pinScopeKey = buildApprovalScopeKey({
    kind: 'void',
    orderId: target.order.id,
    orderVersion: currentOrderVersion ?? target.order.version,
    voidKind: target.kind,
    itemId: target.kind === 'item' ? target.item.id : '',
    reason,
    approverId,
    visible: approvalReq.needsPin && !uncertainSubmission,
    paused: false,
  });
  const { pin, setPin, clearPin } = useScopedPin({ scopeKey: pinScopeKey, resetSeq: pinResetSeq });

  const reasonValidation = useMemo(() => validateReasonText(reason), [reason]);
  const pinValidation = useMemo(() => validatePinFormat(pin), [pin]);

  const eligibleApprovers = useMemo(
    () => filterEligibleApprovers(approvers, false),
    [approvers],
  );
  const selectedApprover = eligibleApprovers.find((a) => a.id === approverId) ?? null;

  const isLastItem =
    target.kind === 'item' && isLastActiveOrderItem(target.order, target.item.id);
  const activeItemCount = target.order.items
    .filter((i) => i.status !== 'VOIDED')
    .reduce((s, i) => s + i.quantity, 0);

  const canSubmit =
    !locked &&
    reasonValidation.valid &&
    (!approvalReq.needsPin ||
      (remainingLockSeconds === 0 && selectedApprover !== null && pinValidation.valid));

  const handleSubmit = () => {
    if (!canSubmit) return;
    const submittedPin = pin;
    if (approvalReq.needsPin) {
      clearPin();
    }
    onConfirmVoid({
      reason: reasonValidation.trimmed,
      ...(approvalReq.needsPin && selectedApprover
        ? {
            approval: {
              approverId: selectedApprover.id,
              approverName: selectedApprover.fullName,
              pin: submittedPin,
            },
          }
        : {}),
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4"
      style={{ backgroundColor: 'var(--color-overlay)' }}
      role="dialog"
      aria-modal="true"
      aria-label={target.kind === 'item' ? 'Hủy dòng món' : 'Hủy toàn bộ đơn'}
    >
      <div
        ref={dialogRef}
        className="w-full sm:max-w-lg max-h-[92vh] flex flex-col rounded-t-2xl sm:rounded-2xl border overflow-hidden"
        style={{
          backgroundColor: 'var(--color-surface-card)',
          borderColor: 'var(--color-status-danger)',
          boxShadow: 'var(--shadow-modal)',
        }}
      >
        {/* Header */}
        <div
          className="px-5 py-4 border-b flex items-center justify-between gap-3 shrink-0"
          style={{
            backgroundColor: 'var(--color-status-danger-subtle)',
            borderColor: 'var(--color-status-danger)',
            color: 'var(--color-status-danger-text)',
          }}
        >
          <div className="min-w-0">
            <h2 className="text-[18px] font-bold">
              {target.kind === 'item' ? 'Hủy món đã gửi pha chế' : 'Hủy toàn bộ đơn hàng'}
            </h2>
            <p className="text-[12px] font-mono truncate">
              {target.order.code}
              {target.order.tableName ? ` · Bàn ${target.order.tableName}` : ''}
            </p>
          </div>
          <button
            type="button"
            disabled={locked}
            onClick={onClose}
            aria-label="Đóng hộp thoại hủy"
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl border text-[18px] font-bold cursor-pointer disabled:opacity-40 shrink-0"
            style={{
              backgroundColor: 'var(--color-surface-card)',
              borderColor: 'var(--color-status-danger)',
            }}
          >
            ×
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4 overflow-y-auto flex-1">
          {storageWarning && (
            <div
              role="alert"
              className="rounded-xl border p-3 text-[13px] font-semibold"
              style={{
                backgroundColor: 'var(--color-status-warning-subtle)',
                borderColor: 'var(--color-status-warning)',
                color: 'var(--color-status-warning-text)',
              }}
            >
              {storageWarning}
            </div>
          )}

          {uncertainSubmission && (
            <div
              role="alert"
              className="rounded-xl border p-3.5 text-[13px] space-y-2.5"
              style={{
                backgroundColor: 'var(--color-status-danger-subtle)',
                borderColor: 'var(--color-status-danger)',
                color: 'var(--color-status-danger-text)',
              }}
            >
              <p className="font-bold">
                Chưa rõ kết quả yêu cầu hủy trước — khóa gửi đã được giữ nguyên để tránh lặp thao tác.
              </p>
              {uncertainSubmission.requiresPinReentry ? (
                showUncertainPinBox ? (
                  <UncertainPinRetryBox
                    submission={uncertainSubmission}
                    approvers={approvers}
                    submitting={submitting}
                    pinError={pinError}
                    pinResetSeq={pinResetSeq}
                    remainingLockSeconds={remainingLockSeconds}
                    onSubmitWithPin={(retryPin) => onRetryUncertain(retryPin)}
                    onCancelConfirmedUncommitted={onCancelUncertain}
                  />
                ) : null
              ) : (
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => onRetryUncertain()}
                  className="w-full min-h-[44px] px-4 rounded-xl text-[13px] font-bold cursor-pointer disabled:opacity-60"
                  style={{
                    backgroundColor: 'var(--color-status-danger)',
                    color: '#FFFFFF',
                  }}
                >
                  {submitting ? 'Đang gửi lại...' : 'Gửi lại cùng khóa'}
                </button>
              )}
            </div>
          )}

          {errorMessage && !uncertainSubmission && (
            <div
              role="alert"
              className="rounded-xl border p-3 text-[13px] font-semibold"
              style={{
                backgroundColor: 'var(--color-status-danger-subtle)',
                borderColor: 'var(--color-status-danger)',
                color: 'var(--color-status-danger-text)',
              }}
            >
              {errorMessage}
            </div>
          )}

          {/* Target summary */}
          {target.kind === 'item' ? (
            <div
              className="rounded-xl border p-3.5 space-y-1.5"
              style={{
                backgroundColor: 'var(--color-surface-subtle)',
                borderColor: 'var(--color-border-subtle)',
              }}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-[15px] font-bold">
                    ×{target.item.quantity} {target.item.name}
                    {target.item.sizeName ? ` (${target.item.sizeName})` : ''}
                  </div>
                  {target.item.modifiers.length > 0 && (
                    <div className="text-[12px]" style={{ color: 'var(--color-text-secondary)' }}>
                      + {target.item.modifiers.map((m) => m.name).join(', ')}
                    </div>
                  )}
                  <div className="text-[12px]" style={{ color: 'var(--color-text-secondary)' }}>
                    Trạng thái pha chế: <strong>{ORDER_ITEM_STATUS_LABELS[target.item.status]}</strong>
                  </div>
                </div>
                <div className="text-[15px] font-bold tabular-nums shrink-0">
                  {formatVnd(target.item.lineTotal)}
                </div>
              </div>
              <p className="text-[12px]" style={{ color: 'var(--color-text-secondary)' }}>
                Thao tác sẽ hủy toàn bộ dòng món này và gửi cảnh báo hủy sang màn hình pha chế KDS.
              </p>
            </div>
          ) : (
            <div
              className="rounded-xl border p-3.5 space-y-1 text-[13px]"
              style={{
                backgroundColor: 'var(--color-surface-subtle)',
                borderColor: 'var(--color-border-subtle)',
              }}
            >
              <div className="flex justify-between gap-2">
                <span style={{ color: 'var(--color-text-secondary)' }}>Số món còn hiệu lực</span>
                <span className="font-bold tabular-nums">{activeItemCount} món</span>
              </div>
              <div className="flex justify-between gap-2">
                <span style={{ color: 'var(--color-text-secondary)' }}>Tạm tính đơn</span>
                <span className="font-bold tabular-nums">{formatVnd(target.order.subtotal)}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span style={{ color: 'var(--color-text-secondary)' }}>Tổng hiện tại</span>
                <span className="font-bold tabular-nums">{formatVnd(target.order.total)}</span>
              </div>
            </div>
          )}

          {/* Last item warning (Rule 7 / BR-06) */}
          {isLastItem && (
            <div
              role="alert"
              className="rounded-xl border p-3.5 text-[13px] font-bold"
              style={{
                backgroundColor: 'var(--color-status-danger-subtle)',
                borderColor: 'var(--color-status-danger)',
                color: 'var(--color-status-danger-text)',
              }}
            >
              Cảnh báo món cuối cùng: Hủy món này sẽ hủy toàn bộ đơn {target.order.code} và trả bàn{' '}
              {target.order.tableName ?? ''} về trạng thái Trống (BR-06).
            </div>
          )}

          {/* Full order void warning */}
          {target.kind === 'order' && (
            <div
              role="alert"
              className="rounded-xl border p-3.5 text-[13px] font-semibold"
              style={{
                backgroundColor: 'var(--color-status-danger-subtle)',
                borderColor: 'var(--color-status-danger)',
                color: 'var(--color-status-danger-text)',
              }}
            >
              Hủy cả đơn sẽ hủy toàn bộ món chưa hủy, cảnh báo sang quầy pha chế KDS và giải phóng
              bàn {target.order.tableName ?? ''} về trạng thái Trống. Không thể hoàn tác.
            </div>
          )}

          {/* Discount removal warning when voiding 1 item on a discounted order (BUG-043 / BR-05) */}
          {target.kind === 'item' && !isLastItem && hasOrderDiscount(target.order) && (
            <div
              role="status"
              className="rounded-xl border p-3 text-[13px] font-semibold"
              style={{
                backgroundColor: 'var(--color-status-warning-subtle)',
                borderColor: 'var(--color-status-warning)',
                color: 'var(--color-status-warning-text)',
              }}
            >
              Đơn đang có giảm giá (
              {target.order.discountType === 'PERCENT' && target.order.discountValue !== null
                ? `${target.order.discountValue}% · `
                : ''}
              -{formatVnd(target.order.discountAmount)}). Sau khi hủy món này, giảm giá cũ sẽ tự
              động bị gỡ và cần duyệt lại nếu muốn áp dụng lại (BR-05).
            </div>
          )}

          {/* Approval policy badge */}
          <div
            className="rounded-xl border p-3 text-[12.5px] font-semibold"
            style={
              approvalReq.needsPin
                ? {
                    backgroundColor: 'var(--color-brand-accent-subtle)',
                    borderColor: 'var(--color-brand-accent)',
                    color: 'var(--color-brand-accent-text)',
                  }
                : {
                    backgroundColor: 'var(--color-status-success-subtle)',
                    borderColor: 'var(--color-status-success)',
                    color: 'var(--color-status-success-text)',
                  }
            }
          >
            {approvalReq.summary}
          </div>

          {/* Reason */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="void-reason-input"
                className="text-[13px] font-bold"
                style={{ color: 'var(--color-text-secondary)' }}
              >
                Lý do hủy (bắt buộc, {REASON_MIN_CHARS}–{REASON_MAX_CHARS} ký tự)
              </label>
              <span
                className="text-[11px] tabular-nums"
                style={{
                  color:
                    reasonValidation.charCount > REASON_MAX_CHARS
                      ? 'var(--color-status-danger-text)'
                      : 'var(--color-text-secondary)',
                }}
              >
                {reasonValidation.charCount}/{REASON_MAX_CHARS}
              </span>
            </div>
            <textarea
              ref={reasonInputRef}
              id="void-reason-input"
              rows={2}
              maxLength={REASON_MAX_CHARS}
              disabled={locked}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Nhập lý do hủy món/đơn..."
              className="w-full min-h-[76px] p-3 rounded-xl border text-[14px] disabled:opacity-60"
              style={{
                backgroundColor: 'var(--color-bg-canvas)',
                borderColor:
                  reason.length > 0 && !reasonValidation.valid
                    ? 'var(--color-status-danger)'
                    : 'var(--color-border-strong)',
              }}
            />
            <div className="flex flex-wrap gap-1.5">
              {VOID_REASON_QUICK_OPTIONS.map((opt) => (
                <button
                  key={opt}
                  type="button"
                  disabled={locked}
                  onClick={() => setReason(opt)}
                  className="min-h-[44px] px-3 rounded-xl border text-[12px] font-semibold cursor-pointer disabled:opacity-50"
                  style={{
                    backgroundColor: 'var(--color-surface-card)',
                    borderColor: 'var(--color-border-strong)',
                  }}
                >
                  {opt}
                </button>
              ))}
            </div>
            {reason.length > 0 && !reasonValidation.valid && reasonValidation.error && (
              <p className="text-[12px] font-semibold" style={{ color: 'var(--color-status-danger-text)' }}>
                {reasonValidation.error}
              </p>
            )}
          </div>

          {/* PIN fields when CASHIER */}
          {approvalReq.needsPin && !uncertainSubmission && (
            <PinApprovalFields
              approvers={approvers}
              approversLoading={approversLoading}
              approversError={approversError}
              onReloadApprovers={onReloadApprovers}
              requireOwner={false}
              approverId={approverId}
              onApproverChange={setApproverId}
              pin={pin}
              onPinChange={setPin}
              disabled={locked}
              pinError={pinError}
              remainingLockSeconds={remainingLockSeconds}
              idPrefix="void-pin"
            />
          )}
        </div>

        {/* Footer */}
        <div
          className="px-5 py-3.5 border-t flex flex-wrap items-center justify-end gap-2 shrink-0"
          style={{
            backgroundColor: 'var(--color-surface-subtle)',
            borderColor: 'var(--color-border-subtle)',
          }}
        >
          <button
            type="button"
            disabled={locked}
            onClick={onClose}
            className="min-h-[44px] px-4 rounded-xl border text-[14px] font-semibold cursor-pointer disabled:opacity-40"
            style={{
              backgroundColor: 'var(--color-surface-card)',
              borderColor: 'var(--color-border-strong)',
            }}
          >
            Đóng
          </button>
          {!uncertainSubmission && (
            <button
              type="button"
              disabled={!canSubmit}
              onClick={handleSubmit}
              className="min-h-[48px] px-5 rounded-xl text-[14px] font-bold cursor-pointer disabled:opacity-50"
              style={{
                backgroundColor: 'var(--color-status-danger)',
                color: '#FFFFFF',
              }}
            >
              {submitting
                ? 'Đang hủy...'
                : target.kind === 'order' || isLastItem
                  ? 'Xác nhận hủy cả đơn'
                  : 'Xác nhận hủy món'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
