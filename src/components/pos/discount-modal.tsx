'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import type { UserRoleType } from '@/modules/auth/schemas';
import {
  DISCOUNT_PERCENT_QUICK_OPTIONS,
  REASON_MAX_CHARS,
  REASON_MIN_CHARS,
  buildApprovalScopeKey,
  calculateProvisionalDiscount,
  filterEligibleApprovers,
  getDiscountApprovalRequirement,
  validatePinFormat,
  validateReasonText,
  type ApproverDto,
} from '@/modules/orders/pos-edit-rules';
import {
  formatVnd,
  parseVndDigits,
  type PendingSubmission,
  type PosDraftDiscount,
} from '@/modules/orders/pos-utils';
import { PinApprovalFields } from './pin-approval-fields';
import { UncertainPinRetryBox } from './uncertain-pin-retry-box';
import { useModalFocus } from './use-modal-focus';
import { useScopedPin } from './use-scoped-pin';

export interface DiscountModalSubmitPayload {
  type: 'PERCENT' | 'AMOUNT';
  value: number;
  reason: string;
  requireOwner: boolean;
  approval?: {
    approverId: string;
    approverName: string;
    pin: string;
  };
}

export function DiscountModal({
  mode,
  subtotal,
  orderId,
  orderVersion,
  orderCode,
  currentDiscount,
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
  onApply,
  onRemoveDraftDiscount,
  onRetryUncertain,
  onCancelUncertain,
  onClose,
}: {
  mode: 'open_order' | 'draft_pay_first';
  subtotal: number;
  orderId?: string | null;
  orderVersion?: number | null;
  orderCode?: string | null;
  currentDiscount: PosDraftDiscount | null;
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
  onApply: (data: DiscountModalSubmitPayload) => void;
  onRemoveDraftDiscount?: () => void;
  onRetryUncertain: (pin?: string) => void;
  onCancelUncertain: () => void;
  onClose: () => void;
}) {
  const [discountType, setDiscountType] = useState<'PERCENT' | 'AMOUNT'>(
    currentDiscount?.type ?? 'PERCENT',
  );
  const [valueRaw, setValueRaw] = useState<string>(
    currentDiscount ? String(currentDiscount.value) : '10',
  );
  const [reason, setReason] = useState<string>(currentDiscount?.reason ?? '');
  const [approverId, setApproverId] = useState<string>('');

  const dialogRef = useRef<HTMLDivElement | null>(null);
  const valueInputRef = useRef<HTMLInputElement | null>(null);
  const locked = submitting || uncertainSubmission !== null;

  useModalFocus(dialogRef, { initialFocusRef: valueInputRef });

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !locked) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [locked, onClose]);

  const parsedValue = parseVndDigits(valueRaw) ?? 0;

  const calculation = useMemo(
    () => calculateProvisionalDiscount({ type: discountType, value: parsedValue }, subtotal),
    [discountType, parsedValue, subtotal],
  );

  const approvalReq = useMemo(
    () => getDiscountApprovalRequirement(userRole, calculation.ownerRequired),
    [calculation.ownerRequired, userRole],
  );

  const needsPinNow = mode === 'open_order' && approvalReq.needsPin;
  const pinScopeKey = buildApprovalScopeKey({
    kind: 'open_discount',
    orderId: orderId ?? '',
    orderVersion: orderVersion ?? 0,
    subtotal,
    discountType,
    discountValue: valueRaw,
    reason,
    requireOwner: approvalReq.requireOwner,
    approverId,
    visible: needsPinNow && !uncertainSubmission,
    paused: false,
  });
  const { pin, setPin, clearPin } = useScopedPin({ scopeKey: pinScopeKey, resetSeq: pinResetSeq });

  const reasonValidation = useMemo(() => validateReasonText(reason), [reason]);
  const pinValidation = useMemo(() => validatePinFormat(pin), [pin]);

  const eligibleApprovers = useMemo(
    () => filterEligibleApprovers(approvers, approvalReq.requireOwner),
    [approvalReq.requireOwner, approvers],
  );
  const selectedApprover = eligibleApprovers.find((a) => a.id === approverId) ?? null;

  const canSubmit =
    !locked &&
    calculation.valid &&
    reasonValidation.valid &&
    (!needsPinNow ||
      (remainingLockSeconds === 0 &&
        selectedApprover !== null &&
        pinValidation.valid));

  const handleSubmit = () => {
    if (!canSubmit) return;
    const submittedPin = pin;
    if (needsPinNow) {
      clearPin();
    }
    onApply({
      type: discountType,
      value: parsedValue,
      reason: reasonValidation.trimmed,
      requireOwner: calculation.ownerRequired,
      ...(needsPinNow && selectedApprover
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
      aria-label="Áp dụng giảm giá"
    >
      <div
        ref={dialogRef}
        className="w-full sm:max-w-lg max-h-[92vh] flex flex-col rounded-t-2xl sm:rounded-2xl border overflow-hidden"
        style={{
          backgroundColor: 'var(--color-surface-card)',
          borderColor: 'var(--color-border-strong)',
          boxShadow: 'var(--shadow-modal)',
        }}
      >
        {/* Header */}
        <div
          className="px-5 py-4 border-b flex items-center justify-between gap-3 shrink-0"
          style={{ borderColor: 'var(--color-border-subtle)' }}
        >
          <div className="min-w-0">
            <h2 className="text-[18px] font-bold">
              {mode === 'open_order' ? 'Giảm giá đơn hàng' : 'Giảm giá giỏ trả trước'}
            </h2>
            <p className="text-[12px] truncate" style={{ color: 'var(--color-text-secondary)' }}>
              {orderCode ? (
                <>
                  Đơn <span className="font-mono font-bold">{orderCode}</span> · Tạm tính{' '}
                  <span className="tabular-nums font-bold">{formatVnd(subtotal)}</span>
                </>
              ) : (
                <>
                  Tạm tính giỏ hàng:{' '}
                  <span className="tabular-nums font-bold">{formatVnd(subtotal)}</span>
                </>
              )}
            </p>
          </div>
          <button
            type="button"
            disabled={locked}
            onClick={onClose}
            aria-label="Đóng hộp thoại giảm giá"
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl border text-[18px] font-bold cursor-pointer disabled:opacity-40 shrink-0"
            style={{ borderColor: 'var(--color-border-strong)' }}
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

          {/* Uncertain retry inside modal */}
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
                Chưa rõ kết quả yêu cầu giảm giá trước — khóa gửi đã được giữ nguyên để tránh lặp.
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

          {/* Discount type selector */}
          <div className="grid grid-cols-2 gap-2" role="group" aria-label="Loại giảm giá">
            <button
              type="button"
              disabled={locked}
              aria-pressed={discountType === 'PERCENT'}
              onClick={() => {
                setDiscountType('PERCENT');
                setValueRaw('10');
              }}
              className="min-h-[44px] px-3 rounded-xl border text-[13px] font-bold cursor-pointer disabled:opacity-50"
              style={
                discountType === 'PERCENT'
                  ? {
                      backgroundColor: 'var(--color-brand-primary)',
                      borderColor: 'var(--color-brand-primary)',
                      color: 'var(--color-brand-primary-fg)',
                    }
                  : {
                      backgroundColor: 'var(--color-surface-subtle)',
                      borderColor: 'var(--color-border-strong)',
                    }
              }
            >
              Theo phần trăm (%)
            </button>
            <button
              type="button"
              disabled={locked}
              aria-pressed={discountType === 'AMOUNT'}
              onClick={() => {
                setDiscountType('AMOUNT');
                setValueRaw('');
              }}
              className="min-h-[44px] px-3 rounded-xl border text-[13px] font-bold cursor-pointer disabled:opacity-50"
              style={
                discountType === 'AMOUNT'
                  ? {
                      backgroundColor: 'var(--color-brand-primary)',
                      borderColor: 'var(--color-brand-primary)',
                      color: 'var(--color-brand-primary-fg)',
                    }
                  : {
                      backgroundColor: 'var(--color-surface-subtle)',
                      borderColor: 'var(--color-border-strong)',
                    }
              }
            >
              Theo số tiền (VND)
            </button>
          </div>

          {/* Value input */}
          <div className="space-y-2">
            <label
              htmlFor="discount-value-input"
              className="block text-[13px] font-bold"
              style={{ color: 'var(--color-text-secondary)' }}
            >
              {discountType === 'PERCENT'
                ? 'Mức giảm (1 đến 100%)'
                : `Số tiền giảm (tối đa ${formatVnd(subtotal)})`}
            </label>
            <input
              ref={valueInputRef}
              id="discount-value-input"
              type="text"
              inputMode="numeric"
              disabled={locked}
              value={valueRaw}
              onChange={(e) => {
                const digits = e.target.value.replace(/[^\d]/g, '');
                setValueRaw(digits);
              }}
              placeholder={discountType === 'PERCENT' ? 'VD: 10' : 'VD: 20000'}
              className="w-full min-h-[46px] px-3.5 rounded-xl border text-[17px] font-bold tabular-nums disabled:opacity-60"
              style={{
                backgroundColor: 'var(--color-bg-canvas)',
                borderColor:
                  valueRaw !== '' && !calculation.valid
                    ? 'var(--color-status-danger)'
                    : 'var(--color-border-strong)',
              }}
            />

            {discountType === 'PERCENT' ? (
              <div className="flex flex-wrap gap-2">
                {DISCOUNT_PERCENT_QUICK_OPTIONS.map((pct) => (
                  <button
                    key={pct}
                    type="button"
                    disabled={locked}
                    onClick={() => setValueRaw(String(pct))}
                    className="min-h-[44px] min-w-[44px] px-3.5 rounded-xl border text-[13px] font-bold tabular-nums cursor-pointer disabled:opacity-50"
                    style={
                      parsedValue === pct
                        ? {
                            backgroundColor: 'var(--color-brand-accent-subtle)',
                            borderColor: 'var(--color-brand-accent)',
                            color: 'var(--color-brand-accent-text)',
                          }
                        : {
                            backgroundColor: 'var(--color-surface-card)',
                            borderColor: 'var(--color-border-strong)',
                          }
                    }
                  >
                    {pct}%
                  </button>
                ))}
                <button
                  type="button"
                  disabled={locked}
                  onClick={() => setValueRaw('100')}
                  className="min-h-[44px] px-3.5 rounded-xl border text-[13px] font-bold tabular-nums cursor-pointer disabled:opacity-50"
                  style={
                    parsedValue === 100
                      ? {
                          backgroundColor: 'var(--color-brand-accent-subtle)',
                          borderColor: 'var(--color-brand-accent)',
                          color: 'var(--color-brand-accent-text)',
                        }
                      : {
                          backgroundColor: 'var(--color-surface-card)',
                          borderColor: 'var(--color-border-strong)',
                        }
                  }
                >
                  100%
                </button>
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
                <span className="tabular-nums" style={{ color: 'var(--color-text-secondary)' }}>
                  = {formatVnd(parsedValue)}
                </span>
                <button
                  type="button"
                  disabled={locked || subtotal <= 0}
                  onClick={() => setValueRaw(String(subtotal))}
                  className="min-h-[44px] px-3 rounded-xl border text-[12px] font-bold cursor-pointer disabled:opacity-50"
                  style={{
                    backgroundColor: 'var(--color-surface-subtle)',
                    borderColor: 'var(--color-border-strong)',
                  }}
                >
                  Miễn phí toàn bộ ({formatVnd(subtotal)})
                </button>
              </div>
            )}

            {valueRaw !== '' && !calculation.valid && calculation.error && (
              <p
                role="alert"
                className="text-[12px] font-bold"
                style={{ color: 'var(--color-status-danger-text)' }}
              >
                {calculation.error}
              </p>
            )}
          </div>

          {/* Live calculation preview */}
          <div
            className="rounded-2xl border p-3.5 space-y-1.5 text-[13px] tabular-nums"
            style={{
              backgroundColor: 'var(--color-surface-subtle)',
              borderColor: 'var(--color-border-subtle)',
            }}
          >
            <div className="flex justify-between gap-2">
              <span style={{ color: 'var(--color-text-secondary)' }}>Tạm tính</span>
              <span className="font-semibold">{formatVnd(subtotal)}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span style={{ color: 'var(--color-text-secondary)' }}>
                Giảm giá dự kiến {discountType === 'PERCENT' ? '(làm tròn 1.000 đ)' : ''}
              </span>
              <span
                className="font-bold"
                style={{ color: 'var(--color-status-danger-text)' }}
              >
                -{formatVnd(calculation.valid ? calculation.discountAmount : 0)}
              </span>
            </div>
            <div className="flex justify-between gap-2 pt-1 border-t text-[16px] font-bold" style={{ borderColor: 'var(--color-border-strong)' }}>
              <span>Tổng phải thu sau giảm</span>
              <span>{formatVnd(calculation.valid ? calculation.total : subtotal)}</span>
            </div>

            {calculation.hasRoundingRemainderOn100Percent && (
              <div
                className="mt-2 rounded-xl border p-2.5 text-[12px] space-y-2"
                style={{
                  backgroundColor: 'var(--color-status-warning-subtle)',
                  borderColor: 'var(--color-status-warning)',
                  color: 'var(--color-status-warning-text)',
                }}
              >
                <p>
                  Theo quy tắc làm tròn 1.000 đ (DEC-035), giảm 100% trên tạm tính{' '}
                  <strong>{formatVnd(subtotal)}</strong> còn lại{' '}
                  <strong>{formatVnd(calculation.total)}</strong>. Muốn miễn phí hẳn 0 đ, hãy giảm
                  theo số tiền bằng đúng tạm tính.
                </p>
                <button
                  type="button"
                  disabled={locked}
                  onClick={() => {
                    setDiscountType('AMOUNT');
                    setValueRaw(String(subtotal));
                  }}
                  className="min-h-[44px] px-3 rounded-xl border text-[12px] font-bold cursor-pointer"
                  style={{
                    backgroundColor: 'var(--color-surface-card)',
                    borderColor: 'var(--color-status-warning)',
                  }}
                >
                  Đổi sang giảm {formatVnd(subtotal)} (về 0 đ)
                </button>
              </div>
            )}
          </div>

          {/* Approval policy badge */}
          <div
            className="rounded-xl border p-3 text-[12.5px] font-semibold"
            style={
              calculation.ownerRequired
                ? {
                    backgroundColor: 'var(--color-status-warning-subtle)',
                    borderColor: 'var(--color-status-warning)',
                    color: 'var(--color-status-warning-text)',
                  }
                : approvalReq.needsPin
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
            {mode === 'draft_pay_first' && approvalReq.needsPin && (
              <span className="block font-normal mt-1">
                Mã PIN sẽ được nhập khi bấm <strong>Xác nhận thu tiền</strong> (không lưu PIN trên
                giỏ hàng). Nếu đổi món hoặc giá, giảm giá tạm này sẽ tự gỡ để duyệt lại.
              </span>
            )}
          </div>

          {/* Reason input */}
          <div className="space-y-1">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="discount-reason-input"
                className="text-[13px] font-bold"
                style={{ color: 'var(--color-text-secondary)' }}
              >
                Lý do giảm giá (bắt buộc, {REASON_MIN_CHARS}–{REASON_MAX_CHARS} ký tự)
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
            <input
              id="discount-reason-input"
              type="text"
              maxLength={REASON_MAX_CHARS}
              disabled={locked}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="VD: Khách quen, khuyến mãi khai trương, bù chờ lâu..."
              className="w-full min-h-[46px] px-3.5 rounded-xl border text-[14px] disabled:opacity-60"
              style={{
                backgroundColor: 'var(--color-bg-canvas)',
                borderColor:
                  reason.length > 0 && !reasonValidation.valid
                    ? 'var(--color-status-danger)'
                    : 'var(--color-border-strong)',
              }}
            />
            {reason.length > 0 && !reasonValidation.valid && reasonValidation.error && (
              <p className="text-[12px] font-semibold" style={{ color: 'var(--color-status-danger-text)' }}>
                {reasonValidation.error}
              </p>
            )}
          </div>

          {/* Embedded PIN approval for open orders when required */}
          {needsPinNow && !uncertainSubmission && (
            <PinApprovalFields
              approvers={approvers}
              approversLoading={approversLoading}
              approversError={approversError}
              onReloadApprovers={onReloadApprovers}
              requireOwner={approvalReq.requireOwner}
              approverId={approverId}
              onApproverChange={setApproverId}
              pin={pin}
              onPinChange={setPin}
              disabled={locked}
              pinError={pinError}
              remainingLockSeconds={remainingLockSeconds}
              idPrefix="discount-pin"
            />
          )}
        </div>

        {/* Footer */}
        <div
          className="px-5 py-3.5 border-t flex flex-wrap items-center justify-between gap-2 shrink-0"
          style={{
            backgroundColor: 'var(--color-surface-subtle)',
            borderColor: 'var(--color-border-subtle)',
          }}
        >
          <div>
            {mode === 'draft_pay_first' && currentDiscount && onRemoveDraftDiscount && (
              <button
                type="button"
                disabled={locked}
                onClick={onRemoveDraftDiscount}
                className="min-h-[44px] px-3.5 rounded-xl border text-[13px] font-bold cursor-pointer disabled:opacity-40"
                style={{
                  backgroundColor: 'var(--color-surface-card)',
                  borderColor: 'var(--color-status-danger)',
                  color: 'var(--color-status-danger-text)',
                }}
              >
                Gỡ giảm giá
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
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
              Hủy
            </button>
            {!uncertainSubmission && (
              <button
                type="button"
                disabled={!canSubmit}
                onClick={handleSubmit}
                className="min-h-[48px] px-5 rounded-xl text-[14px] font-bold cursor-pointer disabled:opacity-50"
                style={{
                  backgroundColor: 'var(--color-brand-primary)',
                  color: 'var(--color-brand-primary-fg)',
                }}
              >
                {submitting
                  ? 'Đang xử lý...'
                  : mode === 'open_order'
                    ? 'Xác nhận giảm giá'
                    : 'Áp dụng vào giỏ'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
