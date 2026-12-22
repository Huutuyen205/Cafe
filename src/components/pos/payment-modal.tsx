'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  buildApprovalScopeKey,
  filterEligibleApprovers,
  validatePinFormat,
  type ApproverDto,
} from '@/modules/orders/pos-edit-rules';
import {
  computeAutoSecondRowAmount,
  evaluateVietQrDisplay,
  reconcilePaymentRowsForNewTotal,
  type EditablePaymentRowState,
} from '@/modules/orders/pos-state';
import {
  PAYMENT_METHOD_LABELS,
  QUICK_CASH_DENOMINATIONS,
  formatVnd,
  getSuggestedAmountForAddedRow,
  parseVndDigits,
  validatePaymentDrafts,
  type PaymentDraftRow,
  type PaymentMethod,
  type PendingSubmission,
  type PosDraftDiscount,
} from '@/modules/orders/pos-utils';
import type { PaymentInput } from '@/modules/orders/schemas';
import type { StoreDto } from '@/modules/store/schemas';
import { isValidVietQrConfig } from '@/modules/store/vietqr';
import { PinApprovalFields } from './pin-approval-fields';
import { UncertainPinRetryBox } from './uncertain-pin-retry-box';
import { useModalFocus } from './use-modal-focus';
import { useScopedPin } from './use-scoped-pin';
import { VietQrCard } from './vietqr-card';

const ALL_METHODS: readonly PaymentMethod[] = ['CASH', 'VIETQR', 'CARD'];

type EditablePaymentRow = EditablePaymentRowState;

function makeInitialRows(total: number): EditablePaymentRow[] {
  if (total <= 0) return [];
  return [
    {
      method: 'CASH',
      amountRaw: String(total),
      receivedRaw: String(total),
      reference: '',
    },
  ];
}

export interface PaymentConfirmApproval {
  approverId: string;
  approverName: string;
  pin: string;
  requireOwner: boolean;
}

export function PaymentModal({
  mode,
  itemsFingerprint = '',
  subtotal,
  total,
  totalLabel,
  draftDiscount,
  draftDiscountAmount = 0,
  onOpenDraftDiscount,
  onRemoveDraftDiscount,
  needsDiscountPin = false,
  discountRequireOwner = false,
  approvers = [],
  approversLoading = false,
  approversError = null,
  onReloadApprovers,
  pinError = null,
  pinResetSeq = 0,
  remainingLockSeconds = 0,
  orderCode,
  reservingCode,
  reserveError,
  onRequestReserveCode,
  store,
  submitting,
  uncertainSubmission,
  showUncertainPinBox = false,
  storageWarning = null,
  errorMessage,
  priceChangedNotice,
  paused = false,
  onClose,
  onConfirmPayment,
  onRetryUncertain,
  onCancelUncertain,
}: {
  mode: 'PAY_FIRST' | 'PAY_LATER';
  itemsFingerprint?: string;
  subtotal?: number;
  total: number;
  totalLabel: string;
  draftDiscount?: PosDraftDiscount | null;
  draftDiscountAmount?: number;
  onOpenDraftDiscount?: () => void;
  onRemoveDraftDiscount?: () => void;
  needsDiscountPin?: boolean;
  discountRequireOwner?: boolean;
  approvers?: readonly ApproverDto[];
  approversLoading?: boolean;
  approversError?: string | null;
  onReloadApprovers?: () => void;
  pinError?: string | null;
  pinResetSeq?: number;
  remainingLockSeconds?: number;
  orderCode: string | null;
  reservingCode: boolean;
  reserveError: string | null;
  onRequestReserveCode: () => void;
  store: StoreDto | null;
  submitting: boolean;
  uncertainSubmission: PendingSubmission | null;
  showUncertainPinBox?: boolean;
  storageWarning?: string | null;
  errorMessage: string | null;
  priceChangedNotice: string | null;
  paused?: boolean;
  onClose: () => void;
  onConfirmPayment: (payments: PaymentInput[], approval?: PaymentConfirmApproval) => void;
  onRetryUncertain: (pin?: string) => void;
  onCancelUncertain?: () => void;
}) {
  const [rowsState, setRowsState] = useState<{
    forTotal: number;
    rows: EditablePaymentRow[];
    secondRowManuallyEdited: boolean;
  }>(() => ({
    forTotal: total,
    rows: makeInitialRows(total),
    secondRowManuallyEdited: false,
  }));
  const [approverId, setApproverId] = useState('');

  const dialogRef = useRef<HTMLDivElement | null>(null);
  const hasVietQrConfig = isValidVietQrConfig(store?.vietQr);
  const locked = submitting || uncertainSubmission !== null;

  useModalFocus(dialogRef, { active: !paused });

  // BUG-037: Bind PIN strictly to exact PAY_FIRST cart, prices, discount, approver & visibility/overlay
  const pinScopeKey = buildApprovalScopeKey({
    kind: 'pay_first_discount',
    itemsFingerprint,
    subtotal: subtotal ?? total + draftDiscountAmount,
    total,
    discountType: draftDiscount?.type ?? null,
    discountValue: draftDiscount?.value ?? null,
    reason: draftDiscount?.reason ?? '',
    requireOwner: discountRequireOwner,
    approverId,
    visible: mode === 'PAY_FIRST' && needsDiscountPin && !uncertainSubmission,
    paused,
  });
  const { pin, setPin, clearPin } = useScopedPin({ scopeKey: pinScopeKey, resetSeq: pinResetSeq });

  // BUG-041 & Rule 5: Reconcile rows synchronously when total changes while PaymentModal is open
  // (updates single row OR auto-suggested split row, drops VIETQR when remaining is 0).
  const { rows, secondRowManuallyEdited } = useMemo(() => {
    if (locked || rowsState.forTotal === total) {
      return {
        rows: rowsState.rows,
        secondRowManuallyEdited: rowsState.secondRowManuallyEdited,
      };
    }
    return reconcilePaymentRowsForNewTotal({
      rows: rowsState.rows,
      nextTotal: total,
      secondRowManuallyEdited: rowsState.secondRowManuallyEdited,
    });
  }, [locked, rowsState, total]);

  const setRows = (
    updater:
      | EditablePaymentRow[]
      | ((prev: EditablePaymentRow[]) => EditablePaymentRow[]),
    nextSecondEdited?: boolean,
  ) => {
    setRowsState((prevState) => {
      const reconciled =
        !locked && prevState.forTotal !== total
          ? reconcilePaymentRowsForNewTotal({
              rows: prevState.rows,
              nextTotal: total,
              secondRowManuallyEdited: prevState.secondRowManuallyEdited,
            })
          : { rows: prevState.rows, secondRowManuallyEdited: prevState.secondRowManuallyEdited };
      const nextRows = typeof updater === 'function' ? updater(reconciled.rows) : updater;
      return {
        forTotal: total,
        rows: nextRows,
        secondRowManuallyEdited:
          nextSecondEdited !== undefined ? nextSecondEdited : reconciled.secondRowManuallyEdited,
      };
    });
  };

  const draftRows: PaymentDraftRow[] = useMemo(
    () =>
      rows.map((r) => {
        const parsedAmount = parseVndDigits(r.amountRaw) ?? 0;
        const parsedReceived = parseVndDigits(r.receivedRaw);
        return {
          method: r.method,
          amount: parsedAmount,
          receivedAmount: r.method === 'CASH' ? (parsedReceived ?? -1) : undefined,
          reference: r.method === 'CARD' ? r.reference : undefined,
        };
      }),
    [rows],
  );

  const validation = useMemo(
    () => validatePaymentDrafts(total, draftRows, hasVietQrConfig),
    [draftRows, hasVietQrConfig, total],
  );

  const vietQrDisplay = useMemo(
    () => evaluateVietQrDisplay({ total, rows: draftRows, hasVietQrConfig }),
    [draftRows, hasVietQrConfig, total],
  );

  const vietQrRow = draftRows.find((r) => r.method === 'VIETQR') ?? null;

  // Automatically reserve an ORD code when CASHIER selects valid VietQR for a new PAY_FIRST order
  useEffect(() => {
    if (
      mode === 'PAY_FIRST' &&
      vietQrRow &&
      vietQrDisplay.visible &&
      hasVietQrConfig &&
      !orderCode &&
      !reservingCode &&
      !reserveError &&
      !locked
    ) {
      onRequestReserveCode();
    }
  }, [
    hasVietQrConfig,
    locked,
    mode,
    onRequestReserveCode,
    orderCode,
    reserveError,
    reservingCode,
    vietQrDisplay.visible,
    vietQrRow,
  ]);

  useEffect(() => {
    if (paused) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !locked) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [locked, onClose, paused]);

  const eligibleApprovers = useMemo(
    () => filterEligibleApprovers(approvers, discountRequireOwner),
    [approvers, discountRequireOwner],
  );
  const selectedApprover = eligibleApprovers.find((a) => a.id === approverId) ?? null;
  const pinValidation = useMemo(() => validatePinFormat(pin), [pin]);

  const switchSingleMethod = (method: PaymentMethod) => {
    if (locked || total <= 0) return;
    setRows(
      [
        {
          method,
          amountRaw: String(total),
          receivedRaw: method === 'CASH' ? String(total) : '',
          reference: '',
        },
      ],
      false,
    );
  };

  const usedMethods = new Set(rows.map((r) => r.method));
  const canAddRow = !locked && total > 0 && rows.length < ALL_METHODS.length;

  const handleAddRow = () => {
    if (!canAddRow) return;
    const nextMethod = ALL_METHODS.find((m) => !usedMethods.has(m));
    if (!nextMethod) return;
    const suggested = getSuggestedAmountForAddedRow(total, draftRows);
    setRows(
      (prev) => [
        ...prev,
        {
          method: nextMethod,
          amountRaw: suggested > 0 ? String(suggested) : '',
          receivedRaw: nextMethod === 'CASH' && suggested > 0 ? String(suggested) : '',
          reference: '',
        },
      ],
      rows.length === 1 ? false : undefined,
    );
  };

  const handleRemoveRow = (index: number) => {
    if (locked || rows.length <= 1) return;
    setRows((prev) => prev.filter((_, i) => i !== index), false);
  };

  const updateRow = (index: number, patch: Partial<EditablePaymentRow>) => {
    if (locked) return;
    setRows((prev) => prev.map((row, i) => (i === index ? { ...row, ...patch } : row)));
  };

  const handleRowAmountChange = (index: number, digits: string) => {
    if (locked) return;
    const nextSecondEdited = index === 1 ? true : secondRowManuallyEdited;
    setRows(
      (prev) => {
        const autoSecond = computeAutoSecondRowAmount({
          total,
          rowCount: prev.length,
          editedIndex: index,
          newFirstRowAmountRaw: digits,
          secondRowManuallyEdited: nextSecondEdited,
        });
        return prev.map((row, i) => {
          if (i === index) {
            const shouldSyncReceived = row.method === 'CASH' && row.receivedRaw === row.amountRaw;
            return {
              ...row,
              amountRaw: digits,
              ...(shouldSyncReceived ? { receivedRaw: digits } : {}),
            };
          }
          if (i === 1 && autoSecond !== null) {
            const shouldSyncSecondReceived =
              row.method === 'CASH' && (row.receivedRaw === row.amountRaw || row.receivedRaw === '');
            return {
              ...row,
              amountRaw: autoSecond,
              ...(shouldSyncSecondReceived ? { receivedRaw: autoSecond } : {}),
            };
          }
          return row;
        });
      },
      nextSecondEdited,
    );
  };

  const resetRowsToCurrentTotal = () => {
    if (locked) return;
    setRows(makeInitialRows(total), false);
  };

  const vietQrMissingCode = Boolean(vietQrRow && hasVietQrConfig && !orderCode);
  const pinSatisfied =
    !needsDiscountPin ||
    (remainingLockSeconds === 0 && selectedApprover !== null && pinValidation.valid);

  const canConfirm =
    !locked &&
    validation.valid &&
    !vietQrMissingCode &&
    !reservingCode &&
    pinSatisfied;

  const handleConfirmClick = () => {
    if (!canConfirm) return;
    const submittedPin = pin;
    if (needsDiscountPin) {
      clearPin();
    }
    onConfirmPayment(
      validation.payload,
      needsDiscountPin && selectedApprover
        ? {
            approverId: selectedApprover.id,
            approverName: selectedApprover.fullName,
            pin: submittedPin,
            requireOwner: discountRequireOwner,
          }
        : undefined,
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4"
      style={{ backgroundColor: 'var(--color-overlay)' }}
      role="dialog"
      aria-modal="true"
      aria-label="Thanh toán đơn hàng"
    >
      <div
        ref={dialogRef}
        className="w-full sm:max-w-2xl max-h-[92vh] flex flex-col rounded-t-2xl sm:rounded-2xl border overflow-hidden"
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
              {mode === 'PAY_FIRST' ? 'Thu tiền & Gửi pha chế' : 'Thu tiền đơn hàng'}
            </h2>
            <p className="text-[12px]" style={{ color: 'var(--color-text-secondary)' }}>
              {orderCode ? (
                <>
                  Mã đơn: <span className="font-mono font-bold">{orderCode}</span>
                </>
              ) : (
                'Hỗ trợ tiền mặt, VietQR, thẻ hoặc trả kết hợp'
              )}
            </p>
          </div>
          <button
            type="button"
            disabled={locked}
            onClick={onClose}
            aria-label="Đóng hộp thoại thanh toán"
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl border text-[18px] font-bold cursor-pointer disabled:opacity-40 shrink-0"
            style={{ borderColor: 'var(--color-border-strong)' }}
          >
            ×
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4 overflow-y-auto flex-1">
          {/* Total summary banner */}
          <div
            className="rounded-2xl border p-4 space-y-2.5"
            style={{
              backgroundColor: 'var(--color-surface-subtle)',
              borderColor: 'var(--color-border-subtle)',
            }}
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div
                  className="text-[12px] font-bold uppercase tracking-wide"
                  style={{ color: 'var(--color-text-secondary)' }}
                >
                  {totalLabel}
                </div>
                <div className="text-[24px] font-bold tabular-nums">{formatVnd(total)}</div>
              </div>
              {total > 0 && (
                <div className="text-right text-[13px] tabular-nums">
                  <div>
                    Đã phân bổ: <span className="font-bold">{formatVnd(validation.allocated)}</span>
                  </div>
                  <div
                    className="font-bold"
                    style={{
                      color:
                        validation.remaining === 0
                          ? 'var(--color-status-success-text)'
                          : 'var(--color-status-danger-text)',
                    }}
                  >
                    {validation.remaining === 0
                      ? 'Khớp tổng đơn'
                      : validation.remaining > 0
                        ? `Còn thiếu ${formatVnd(validation.remaining)}`
                        : `Vượt quá ${formatVnd(Math.abs(validation.remaining))}`}
                  </div>
                </div>
              )}
            </div>

            {/* PAY_FIRST draft discount summary & live change/remove controls */}
            {mode === 'PAY_FIRST' && (onOpenDraftDiscount || draftDiscount) && (
              <div
                className="pt-2.5 border-t flex flex-wrap items-center justify-between gap-2 text-[13px]"
                style={{ borderColor: 'var(--color-border-strong)' }}
              >
                {draftDiscount ? (
                  <div className="min-w-0 tabular-nums">
                    <span style={{ color: 'var(--color-text-secondary)' }}>
                      Tạm tính {formatVnd(subtotal ?? total + draftDiscountAmount)} ·{' '}
                    </span>
                    <span className="font-bold" style={{ color: 'var(--color-status-danger-text)' }}>
                      Giảm -{formatVnd(draftDiscountAmount)}
                      {draftDiscount.type === 'PERCENT' ? ` (${draftDiscount.value}%)` : ''}
                    </span>
                    <span className="block text-[11px] truncate" style={{ color: 'var(--color-text-secondary)' }}>
                      Lý do: {draftDiscount.reason}
                    </span>
                  </div>
                ) : (
                  <span className="text-[12px]" style={{ color: 'var(--color-text-secondary)' }}>
                    Chưa áp dụng giảm giá cho đơn trả trước này.
                  </span>
                )}

                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  {onOpenDraftDiscount && (
                    <button
                      type="button"
                      disabled={locked}
                      onClick={onOpenDraftDiscount}
                      className="min-h-[44px] px-3 rounded-xl border text-[12px] font-bold cursor-pointer disabled:opacity-40"
                      style={{
                        backgroundColor: 'var(--color-surface-card)',
                        borderColor: 'var(--color-border-strong)',
                      }}
                    >
                      {draftDiscount ? 'Đổi giảm giá' : '+ Giảm giá'}
                    </button>
                  )}
                  {draftDiscount && onRemoveDraftDiscount && (
                    <button
                      type="button"
                      disabled={locked}
                      onClick={onRemoveDraftDiscount}
                      className="min-h-[44px] px-3 rounded-xl border text-[12px] font-bold cursor-pointer disabled:opacity-40"
                      style={{
                        backgroundColor: 'var(--color-surface-card)',
                        borderColor: 'var(--color-status-danger)',
                        color: 'var(--color-status-danger-text)',
                      }}
                    >
                      Gỡ giảm
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>

          {storageWarning && (
            <div
              role="alert"
              className="rounded-xl border p-3.5 text-[13px] font-semibold"
              style={{
                backgroundColor: 'var(--color-status-warning-subtle)',
                borderColor: 'var(--color-status-warning)',
                color: 'var(--color-status-warning-text)',
              }}
            >
              {storageWarning}
            </div>
          )}

          {priceChangedNotice && (
            <div
              role="alert"
              className="rounded-xl border p-3.5 text-[13px] space-y-2"
              style={{
                backgroundColor: 'var(--color-status-warning-subtle)',
                borderColor: 'var(--color-status-warning)',
                color: 'var(--color-status-warning-text)',
              }}
            >
              <p className="font-bold">{priceChangedNotice}</p>
              {!locked && total > 0 && validation.remaining !== 0 && (
                <button
                  type="button"
                  onClick={resetRowsToCurrentTotal}
                  className="min-h-[44px] px-3.5 rounded-xl border text-[13px] font-bold cursor-pointer"
                  style={{
                    backgroundColor: 'var(--color-surface-card)',
                    borderColor: 'var(--color-status-warning)',
                  }}
                >
                  Cập nhật số tiền theo tổng mới ({formatVnd(total)})
                </button>
              )}
            </div>
          )}

          {uncertainSubmission && (
            <div
              role="alert"
              className="rounded-xl border p-4 text-[13px] space-y-2.5"
              style={{
                backgroundColor: 'var(--color-status-danger-subtle)',
                borderColor: 'var(--color-status-danger)',
                color: 'var(--color-status-danger-text)',
              }}
            >
              <p className="font-bold">
                Chưa rõ kết quả giao dịch do mất kết nối hoặc quá thời gian chờ.
              </p>
              <p>
                Giỏ hàng, mã đơn và khoản thu đã được tạm khóa để tránh tạo trùng. Bấm{' '}
                <strong>Gửi lại cùng khóa</strong> để kiểm tra và hoàn tất an toàn.
              </p>
              {uncertainSubmission.hasVietQr && (
                <p
                  className="rounded-lg p-2.5 font-bold border"
                  style={{
                    backgroundColor: 'var(--color-surface-card)',
                    borderColor: 'var(--color-status-danger)',
                  }}
                >
                  Lưu ý VietQR trả trước: vui lòng kiểm tra tài khoản ngân hàng xem đã nhận chuyển
                  khoản
                  {uncertainSubmission.orderCode ? ` mã ${uncertainSubmission.orderCode}` : ''} hay
                  chưa trước khi thu lại.
                </p>
              )}
              {uncertainSubmission.requiresPinReentry && showUncertainPinBox && onCancelUncertain && (
                <UncertainPinRetryBox
                  submission={uncertainSubmission}
                  approvers={approvers}
                  submitting={submitting}
                  pinError={pinError}
                  pinResetSeq={pinResetSeq}
                  paused={paused}
                  remainingLockSeconds={remainingLockSeconds}
                  onSubmitWithPin={(retryPin) => onRetryUncertain(retryPin)}
                  onCancelConfirmedUncommitted={onCancelUncertain}
                />
              )}
            </div>
          )}

          {errorMessage && !uncertainSubmission && !pinError && (
            <div
              role="alert"
              className="rounded-xl border p-3.5 text-[13px] font-semibold"
              style={{
                backgroundColor: 'var(--color-status-danger-subtle)',
                borderColor: 'var(--color-status-danger)',
                color: 'var(--color-status-danger-text)',
              }}
            >
              {errorMessage}
            </div>
          )}

          {/* Quick 1-method switcher */}
          {total > 0 && (
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[13px] font-bold">Chọn nhanh 1 phương thức</span>
                {canAddRow && (
                  <button
                    type="button"
                    onClick={handleAddRow}
                    className="min-h-[44px] px-3.5 rounded-xl border text-[13px] font-bold cursor-pointer"
                    style={{
                      backgroundColor: 'var(--color-surface-subtle)',
                      borderColor: 'var(--color-border-strong)',
                    }}
                  >
                    + Thêm phương thức (trả kết hợp)
                  </button>
                )}
              </div>
              <div className="grid grid-cols-3 gap-2">
                {ALL_METHODS.map((method) => {
                  const isSingleActive = rows.length === 1 && rows[0]?.method === method;
                  return (
                    <button
                      key={method}
                      type="button"
                      disabled={locked}
                      aria-pressed={isSingleActive}
                      onClick={() => switchSingleMethod(method)}
                      className="min-h-[48px] px-3 rounded-xl border text-[14px] font-bold cursor-pointer disabled:opacity-50"
                      style={
                        isSingleActive
                          ? {
                              backgroundColor: 'var(--color-brand-primary)',
                              borderColor: 'var(--color-brand-primary)',
                              color: 'var(--color-brand-primary-fg)',
                            }
                          : {
                              backgroundColor: 'var(--color-surface-card)',
                              borderColor: 'var(--color-border-strong)',
                            }
                      }
                    >
                      {PAYMENT_METHOD_LABELS[method]}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {total === 0 ? (
            <div
              className="rounded-xl border p-4 text-[14px] font-semibold"
              style={{
                backgroundColor: 'var(--color-status-success-subtle)',
                borderColor: 'var(--color-status-success)',
                color: 'var(--color-status-success-text)',
              }}
            >
              Tổng đơn bằng 0 đ (giảm 100%). Không cần khoản thanh toán (mảng thanh toán rỗng) — bấm
              xác nhận để hoàn tất đơn.
            </div>
          ) : (
            <div className="space-y-3">
              {rows.length > 1 && validation.remaining !== 0 && !locked && (
                <div
                  className="rounded-xl border p-3 text-[12.5px] flex flex-wrap items-center justify-between gap-2"
                  style={{
                    backgroundColor: 'var(--color-status-warning-subtle)',
                    borderColor: 'var(--color-status-warning)',
                    color: 'var(--color-status-warning-text)',
                  }}
                >
                  <span className="font-semibold">
                    Tổng các khoản trả kết hợp chưa khớp tổng cần thu ({formatVnd(total)}).
                  </span>
                  <button
                    type="button"
                    onClick={resetRowsToCurrentTotal}
                    className="min-h-[44px] px-3 rounded-xl border text-[12px] font-bold cursor-pointer"
                    style={{
                      backgroundColor: 'var(--color-surface-card)',
                      borderColor: 'var(--color-status-warning)',
                    }}
                  >
                    Đặt lại theo tổng mới
                  </button>
                </div>
              )}

              {rows.map((row, index) => {
                const parsedAmount = parseVndDigits(row.amountRaw) ?? 0;
                const parsedReceived = parseVndDigits(row.receivedRaw);
                const cashChange =
                  row.method === 'CASH' && parsedReceived !== null && parsedReceived >= parsedAmount
                    ? parsedReceived - parsedAmount
                    : null;
                const cashUnderpaid =
                  row.method === 'CASH' && (parsedReceived === null || parsedReceived < parsedAmount);

                const availableMethodsForRow = ALL_METHODS.filter(
                  (m) => m === row.method || !usedMethods.has(m),
                );

                return (
                  <div
                    key={`${row.method}-${index}`}
                    className="rounded-2xl border p-4 space-y-3"
                    style={{
                      backgroundColor: 'var(--color-bg-canvas)',
                      borderColor: 'var(--color-border-strong)',
                    }}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <label
                          htmlFor={`pay-method-${index}`}
                          className="text-[12px] font-bold"
                          style={{ color: 'var(--color-text-secondary)' }}
                        >
                          Khoản {index + 1}
                        </label>
                        <select
                          id={`pay-method-${index}`}
                          disabled={locked}
                          value={row.method}
                          onChange={(e) => {
                            const nextMethod = e.target.value as PaymentMethod;
                            updateRow(index, {
                              method: nextMethod,
                              receivedRaw: nextMethod === 'CASH' ? row.amountRaw : '',
                              reference: nextMethod === 'CARD' ? row.reference : '',
                            });
                          }}
                          className="min-h-[44px] px-3 rounded-xl border text-[14px] font-bold disabled:opacity-60"
                          style={{
                            backgroundColor: 'var(--color-surface-card)',
                            borderColor: 'var(--color-border-strong)',
                          }}
                        >
                          {availableMethodsForRow.map((m) => (
                            <option key={m} value={m}>
                              {PAYMENT_METHOD_LABELS[m]}
                            </option>
                          ))}
                        </select>
                      </div>

                      {rows.length > 1 && (
                        <button
                          type="button"
                          disabled={locked}
                          onClick={() => handleRemoveRow(index)}
                          className="min-h-[44px] px-3 rounded-xl border text-[13px] font-semibold cursor-pointer disabled:opacity-40"
                          style={{
                            backgroundColor: 'var(--color-surface-card)',
                            borderColor: 'var(--color-border-strong)',
                            color: 'var(--color-status-danger-text)',
                          }}
                        >
                          Bỏ khoản
                        </button>
                      )}
                    </div>

                    {/* Amount field */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label
                          htmlFor={`pay-amount-${index}`}
                          className="block text-[12px] font-bold"
                          style={{ color: 'var(--color-text-secondary)' }}
                        >
                          Số tiền {PAYMENT_METHOD_LABELS[row.method]} (VND)
                        </label>
                        <input
                          id={`pay-amount-${index}`}
                          type="text"
                          inputMode="numeric"
                          disabled={locked}
                          value={row.amountRaw}
                          onChange={(e) => {
                            const digits = e.target.value.replace(/[^\d]/g, '');
                            handleRowAmountChange(index, digits);
                          }}
                          placeholder="0"
                          className="w-full min-h-[46px] px-3.5 rounded-xl border text-[16px] font-bold tabular-nums disabled:opacity-60"
                          style={{
                            backgroundColor: 'var(--color-surface-card)',
                            borderColor: 'var(--color-border-strong)',
                          }}
                        />
                        <div
                          className="text-[12px] tabular-nums"
                          style={{ color: 'var(--color-text-secondary)' }}
                        >
                          = {formatVnd(parsedAmount)}
                        </div>
                      </div>

                      {row.method === 'CASH' && (
                        <div className="space-y-1">
                          <label
                            htmlFor={`pay-received-${index}`}
                            className="block text-[12px] font-bold"
                            style={{ color: 'var(--color-text-secondary)' }}
                          >
                            Khách đưa (VND)
                          </label>
                          <input
                            id={`pay-received-${index}`}
                            type="text"
                            inputMode="numeric"
                            disabled={locked}
                            value={row.receivedRaw}
                            onChange={(e) => {
                              const digits = e.target.value.replace(/[^\d]/g, '');
                              updateRow(index, { receivedRaw: digits });
                            }}
                            placeholder="0"
                            className="w-full min-h-[46px] px-3.5 rounded-xl border text-[16px] font-bold tabular-nums disabled:opacity-60"
                            style={{
                              backgroundColor: 'var(--color-surface-card)',
                              borderColor: cashUnderpaid
                                ? 'var(--color-status-danger)'
                                : 'var(--color-border-strong)',
                            }}
                          />
                          <div
                            className="text-[12px] tabular-nums"
                            style={{ color: 'var(--color-text-secondary)' }}
                          >
                            = {parsedReceived !== null ? formatVnd(parsedReceived) : 'Chưa nhập'}
                          </div>
                        </div>
                      )}

                      {row.method === 'CARD' && (
                        <div className="space-y-1">
                          <label
                            htmlFor={`pay-ref-${index}`}
                            className="block text-[12px] font-bold"
                            style={{ color: 'var(--color-text-secondary)' }}
                          >
                            Mã tham chiếu / số hóa đơn máy POS thẻ (bắt buộc)
                          </label>
                          <input
                            id={`pay-ref-${index}`}
                            type="text"
                            maxLength={100}
                            disabled={locked}
                            value={row.reference}
                            onChange={(e) => updateRow(index, { reference: e.target.value })}
                            placeholder="VD: POS-001245"
                            className="w-full min-h-[46px] px-3.5 rounded-xl border text-[15px] font-mono disabled:opacity-60"
                            style={{
                              backgroundColor: 'var(--color-surface-card)',
                              borderColor: !row.reference.trim()
                                ? 'var(--color-status-danger)'
                                : 'var(--color-border-strong)',
                            }}
                          />
                        </div>
                      )}
                    </div>

                    {/* Quick Cash Denominations & Change */}
                    {row.method === 'CASH' && (
                      <div className="space-y-2.5">
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            disabled={locked || parsedAmount <= 0}
                            onClick={() => updateRow(index, { receivedRaw: String(parsedAmount) })}
                            className="min-h-[44px] px-3 rounded-xl border text-[13px] font-bold cursor-pointer disabled:opacity-50"
                            style={{
                              backgroundColor: 'var(--color-surface-card)',
                              borderColor: 'var(--color-border-strong)',
                            }}
                          >
                            Đủ tiền
                          </button>
                          {QUICK_CASH_DENOMINATIONS.map((denom) => (
                            <button
                              key={denom}
                              type="button"
                              disabled={locked}
                              onClick={() => updateRow(index, { receivedRaw: String(denom) })}
                              className="min-h-[44px] px-3 rounded-xl border text-[13px] font-semibold tabular-nums cursor-pointer disabled:opacity-50"
                              style={{
                                backgroundColor: 'var(--color-surface-card)',
                                borderColor: 'var(--color-border-strong)',
                              }}
                            >
                              {formatVnd(denom)}
                            </button>
                          ))}
                        </div>

                        {cashUnderpaid ? (
                          <p
                            className="text-[13px] font-bold"
                            style={{ color: 'var(--color-status-danger-text)' }}
                          >
                            Tiền khách đưa phải lớn hơn hoặc bằng số tiền mặt cần thu (
                            {formatVnd(parsedAmount)}).
                          </p>
                        ) : (
                          <div
                            className="rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-2"
                            style={{
                              backgroundColor: 'var(--color-status-success-subtle)',
                              color: 'var(--color-status-success-text)',
                            }}
                          >
                            <span className="text-[13px] font-bold">Tiền thối cho khách</span>
                            <span className="text-[20px] font-bold tabular-nums">
                              {formatVnd(cashChange ?? 0)}
                            </span>
                          </div>
                        )}
                      </div>
                    )}

                    {/* VietQR live card — BUG-041: hide QR whenever payments mismatch or any row is invalid */}
                    {row.method === 'VIETQR' &&
                      (vietQrDisplay.visible ? (
                        <VietQrCard
                          store={store}
                          amount={parsedAmount}
                          orderCode={orderCode}
                          reservingCode={reservingCode}
                          reserveError={reserveError}
                          onRetryReserve={mode === 'PAY_FIRST' ? onRequestReserveCode : undefined}
                          isPayFirst={mode === 'PAY_FIRST'}
                        />
                      ) : (
                        <div
                          role="alert"
                          data-vietqr-hidden="true"
                          className="rounded-xl border p-3.5 text-[13px] space-y-1"
                          style={{
                            backgroundColor: 'var(--color-status-warning-subtle)',
                            borderColor: 'var(--color-status-warning)',
                            color: 'var(--color-status-warning-text)',
                          }}
                        >
                          <p className="font-bold">
                            Đã tạm ẩn mã VietQR để tránh khách quét sai số tiền.
                          </p>
                          <p>
                            {vietQrDisplay.reason ||
                              `Vui lòng điều chỉnh các khoản thanh toán khớp đúng tổng phải thu (${formatVnd(total)}) và điền đủ thông tin hợp lệ để hiện mã chuyển khoản.`}
                          </p>
                        </div>
                      ))}
                  </div>
                );
              })}
            </div>
          )}

          {/* Rule 5: PAY_FIRST discount PIN approval right inside PaymentModal */}
          {mode === 'PAY_FIRST' && needsDiscountPin && !uncertainSubmission && onReloadApprovers && (
            <PinApprovalFields
              approvers={approvers}
              approversLoading={approversLoading}
              approversError={approversError}
              onReloadApprovers={onReloadApprovers}
              requireOwner={discountRequireOwner}
              approverId={approverId}
              onApproverChange={setApproverId}
              pin={pin}
              onPinChange={setPin}
              disabled={locked}
              pinError={pinError}
              remainingLockSeconds={remainingLockSeconds}
              helperText="PIN chỉ gửi kèm lúc tạo đơn. Nếu PIN bị từ chối, giỏ hàng, mã VietQR và các khoản thu đã nhập vẫn được giữ nguyên."
              idPrefix="pay-discount-pin"
            />
          )}

          {!validation.valid && validation.errors.length > 0 && !uncertainSubmission && (
            <ul
              role="alert"
              className="rounded-xl border px-4 py-3 text-[13px] font-semibold list-disc list-inside space-y-1"
              style={{
                backgroundColor: 'var(--color-status-danger-subtle)',
                borderColor: 'var(--color-status-danger)',
                color: 'var(--color-status-danger-text)',
              }}
            >
              {validation.errors.map((err, i) => (
                <li key={i}>{err}</li>
              ))}
            </ul>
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
            Hủy
          </button>

          {uncertainSubmission ? (
            !uncertainSubmission.requiresPinReentry && (
              <button
                type="button"
                disabled={submitting}
                onClick={() => onRetryUncertain()}
                className="min-h-[52px] px-6 rounded-xl text-[15px] font-bold cursor-pointer disabled:opacity-60"
                style={{
                  backgroundColor: 'var(--color-status-danger)',
                  color: '#FFFFFF',
                }}
              >
                {submitting ? 'Đang gửi lại...' : 'Gửi lại cùng khóa'}
              </button>
            )
          ) : (
            <button
              type="button"
              disabled={!canConfirm}
              onClick={handleConfirmClick}
              className="min-h-[52px] px-6 rounded-xl text-[15px] font-bold tabular-nums cursor-pointer disabled:opacity-50"
              style={{
                backgroundColor: 'var(--color-brand-primary)',
                color: 'var(--color-brand-primary-fg)',
              }}
            >
              {submitting ? 'Đang xử lý...' : `Xác nhận thu tiền — ${formatVnd(total)}`}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
