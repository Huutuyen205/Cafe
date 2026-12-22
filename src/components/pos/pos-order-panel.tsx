'use client';

import {
  computeDraftPayableTotal,
  hasOrderDiscount,
  isOwnUncertainOrderOutcome,
  type ApproverDto,
} from '@/modules/orders/pos-edit-rules';
import {
  canRunOpenOrderEdit,
  type PosOrderModeState,
} from '@/modules/orders/pos-state';
import {
  ORDER_ITEM_STATUS_LABELS,
  calculateProvisionalLineTotal,
  calculateProvisionalSubtotal,
  formatDateTimeVn,
  formatOrderStatusVn,
  formatVnd,
  type PendingSubmission,
  type PosDraftDiscount,
  type PosDraftItem,
} from '@/modules/orders/pos-utils';
import type { CreateOrderInput, OrderDto } from '@/modules/orders/schemas';
import type { TableOperationTab } from './table-operation-modal';
import { UncertainPinRetryBox } from './uncertain-pin-retry-box';

export function PosOrderPanel({
  orderMode,
  activeOrder,
  serviceType,
  paymentMode,
  selectedTableName,
  draftItems,
  draftDiscount,
  unavailableLineIds,
  hasOpenShift,
  submitting,
  reloadingLinkedOrder,
  uncertainSubmission,
  showUncertainPinBox = false,
  uncertainPinError,
  pinResetSeq = 0,
  storageWarning = null,
  approvers,
  remainingLockSeconds,
  occupiedByOther,
  actionError,
  priceNotice,
  onSwitchServiceType,
  onSwitchPaymentMode,
  onOpenTablePicker,
  onOpenOccupiedByOtherOrder,
  onOpenMergedTargetOrder,
  onReloadLinkedOrder,
  onStartNewOrder,
  onUpdateDraftQty,
  onEditDraftLine,
  onClearDraft,
  onSubmitPayLater,
  onSubmitAddItems,
  onOpenPayment,
  onOpenDiscount,
  onRemoveDiscount,
  onOpenVoidItem,
  onOpenVoidOrder,
  onOpenTableOperation,
  onRetryUncertain,
  onCancelUncertain,
  onOpenReceipt,
}: {
  orderMode: PosOrderModeState;
  activeOrder: OrderDto | null;
  serviceType: CreateOrderInput['serviceType'];
  paymentMode: CreateOrderInput['paymentMode'];
  selectedTableName: string | null;
  draftItems: readonly PosDraftItem[];
  draftDiscount: PosDraftDiscount | null;
  unavailableLineIds: ReadonlySet<string>;
  hasOpenShift: boolean;
  submitting: boolean;
  reloadingLinkedOrder: boolean;
  uncertainSubmission: PendingSubmission | null;
  showUncertainPinBox?: boolean;
  uncertainPinError: string | null;
  pinResetSeq?: number;
  storageWarning?: string | null;
  approvers: readonly ApproverDto[];
  remainingLockSeconds: number;
  occupiedByOther: {
    tableId: string;
    tableName: string;
    orderId: string;
    orderCode: string;
  } | null;
  actionError: string | null;
  priceNotice: string | null;
  onSwitchServiceType: (next: CreateOrderInput['serviceType']) => void;
  onSwitchPaymentMode: (next: CreateOrderInput['paymentMode']) => void;
  onOpenTablePicker: () => void;
  onOpenOccupiedByOtherOrder: (orderId: string) => void;
  onOpenMergedTargetOrder: (targetOrderId: string) => void;
  onReloadLinkedOrder: () => void;
  onStartNewOrder: () => void;
  onUpdateDraftQty: (draftLineId: string, delta: number) => void;
  onEditDraftLine: (line: PosDraftItem) => void;
  onClearDraft: () => void;
  onSubmitPayLater: () => void;
  onSubmitAddItems: () => void;
  onOpenPayment: () => void;
  onOpenDiscount: () => void;
  onRemoveDiscount: () => void;
  onOpenVoidItem: (item: OrderDto['items'][number]) => void;
  onOpenVoidOrder: () => void;
  onOpenTableOperation: (tab: TableOperationTab) => void;
  onRetryUncertain: (pin?: string) => void;
  onCancelUncertain: () => void;
  onOpenReceipt: (order: OrderDto) => void;
}) {
  const locked = submitting || uncertainSubmission !== null;
  const draftSubtotal = calculateProvisionalSubtotal(draftItems);
  const draftPayable = computeDraftPayableTotal(draftSubtotal, paymentMode === 'PAY_FIRST' ? draftDiscount : null);
  const draftCount = draftItems.reduce((s, l) => s + l.quantity, 0);
  const isExistingOpen = orderMode.kind === 'linked_open';
  const isExistingClosed = orderMode.kind === 'linked_closed';
  const isOwnUncertainOutcome = isOwnUncertainOrderOutcome(uncertainSubmission, activeOrder);
  const openEditGuard = canRunOpenOrderEdit({
    mode: orderMode,
    draftItemCount: draftItems.length,
    hasOpenShift,
    locked,
  });
  const canEditOpenOrder = openEditGuard.allowed;
  const isDineInPayLaterOpen =
    isExistingOpen &&
    activeOrder !== null &&
    activeOrder.serviceType === 'DINE_IN' &&
    activeOrder.paymentMode === 'PAY_LATER';

  // BUG-034: Dedicated panel when linkedOrderId exists but activeOrder is not yet loaded / failed.
  // NEVER render as a new draft order or allow PAY_FIRST / PAY_LATER / table switching.
  if (orderMode.kind === 'linked_loading' || orderMode.kind === 'linked_error') {
    const isError = orderMode.kind === 'linked_error';
    return (
      <section
        aria-label="Giỏ hàng và chi tiết đơn"
        className="flex flex-col rounded-2xl border overflow-hidden lg:h-full"
        style={{
          backgroundColor: 'var(--color-surface-card)',
          borderColor: isError ? 'var(--color-status-danger)' : 'var(--color-border-subtle)',
        }}
      >
        <div
          className="p-3.5 border-b flex items-center justify-between gap-2 shrink-0"
          style={{ borderColor: 'var(--color-border-subtle)' }}
        >
          <div className="min-w-0">
            <div className="text-[16px] font-bold">
              {isError ? 'Chưa tải được đơn đang mở' : 'Đang tải đơn đang mở...'}
            </div>
            <div className="text-[12px] font-mono truncate" style={{ color: 'var(--color-text-secondary)' }}>
              ID đơn: {orderMode.orderId}
            </div>
          </div>
          <span
            className="rounded-full px-2.5 py-0.5 text-[11px] font-bold shrink-0"
            style={
              isError
                ? {
                    backgroundColor: 'var(--color-status-danger-subtle)',
                    color: 'var(--color-status-danger-text)',
                  }
                : {
                    backgroundColor: 'var(--color-status-warning-subtle)',
                    color: 'var(--color-status-warning-text)',
                  }
            }
          >
            {isError ? 'Lỗi tải đơn' : 'Đang tải'}
          </span>
        </div>

        <div className="flex-1 overflow-y-auto p-3.5 space-y-3">
          {uncertainSubmission && (
            <div
              role="alert"
              className="rounded-xl border p-3.5 text-[13px] space-y-2"
              style={{
                backgroundColor: 'var(--color-status-danger-subtle)',
                borderColor: 'var(--color-status-danger)',
                color: 'var(--color-status-danger-text)',
              }}
            >
              <p className="font-bold">
                Chưa rõ kết quả lần gửi trước
                {uncertainSubmission.summaryLabel ? ` (${uncertainSubmission.summaryLabel})` : ''} —
                thao tác đang tạm khóa để tránh trùng lặp.
              </p>
              {uncertainSubmission.requiresPinReentry ? (
                showUncertainPinBox ? (
                  <UncertainPinRetryBox
                    submission={uncertainSubmission}
                    approvers={approvers}
                    submitting={submitting}
                    pinError={uncertainPinError}
                    pinResetSeq={pinResetSeq}
                    remainingLockSeconds={remainingLockSeconds}
                    onSubmitWithPin={(pin) => onRetryUncertain(pin)}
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

          {isError ? (
            <div
              role="alert"
              className="rounded-xl border p-3.5 text-[13px] space-y-1.5"
              style={{
                backgroundColor: 'var(--color-status-danger-subtle)',
                borderColor: 'var(--color-status-danger)',
                color: 'var(--color-status-danger-text)',
              }}
            >
              <p className="font-bold">{orderMode.message}</p>
              <p>
                Hệ thống đã khóa gửi pha chế và thu tiền để tránh tạo nhầm đơn mới. Hãy bấm{' '}
                <strong>Tải lại đơn</strong> hoặc chọn <strong>Đơn mới</strong> nếu muốn bỏ nháp
                hiện tại.
              </p>
            </div>
          ) : (
            <div
              className="rounded-xl border p-4 text-[13px] space-y-2"
              style={{
                backgroundColor: 'var(--color-surface-subtle)',
                borderColor: 'var(--color-border-subtle)',
                color: 'var(--color-text-secondary)',
              }}
            >
              <p className="font-semibold">Đang đồng bộ thông tin đơn từ máy chủ...</p>
              <div
                className="h-12 rounded-xl animate-pulse"
                style={{ backgroundColor: 'var(--color-surface-disabled)' }}
              />
            </div>
          )}

          {draftItems.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <h3
                  className="text-[12px] font-bold uppercase tracking-wide"
                  style={{ color: 'var(--color-text-secondary)' }}
                >
                  Món gọi thêm đã soạn ({draftCount}) — đang giữ nguyên
                </h3>
                {draftSubtotal !== null && (
                  <span className="text-[12px] font-bold tabular-nums">
                    {formatVnd(draftSubtotal)}
                  </span>
                )}
              </div>
              <div className="space-y-2">
                {draftItems.map((line) => (
                  <div
                    key={line.draftLineId}
                    className="rounded-xl border p-2.5 flex items-start justify-between gap-2"
                    style={{
                      backgroundColor: 'var(--color-bg-canvas)',
                      borderColor: 'var(--color-border-subtle)',
                    }}
                  >
                    <div className="min-w-0">
                      <div className="text-[14px] font-bold">
                        ×{line.quantity} {line.name}
                        {line.sizeName ? ` (${line.sizeName})` : ''}
                      </div>
                      {line.modifiers.length > 0 && (
                        <div className="text-[12px]" style={{ color: 'var(--color-text-secondary)' }}>
                          + {line.modifiers.map((m) => m.name).join(', ')}
                        </div>
                      )}
                      {line.note && (
                        <div className="text-[12px] italic" style={{ color: 'var(--color-text-secondary)' }}>
                          Ghi chú: {line.note}
                        </div>
                      )}
                    </div>
                    <div className="text-[13px] font-bold tabular-nums shrink-0">
                      {formatVnd(calculateProvisionalLineTotal(line))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div
          className="p-3.5 border-t flex items-center gap-2 shrink-0"
          style={{
            backgroundColor: 'var(--color-surface-subtle)',
            borderColor: 'var(--color-border-subtle)',
          }}
        >
          <button
            type="button"
            disabled={reloadingLinkedOrder || locked}
            onClick={onReloadLinkedOrder}
            className="flex-1 min-h-[48px] px-4 rounded-xl text-[14px] font-bold cursor-pointer disabled:opacity-50"
            style={{
              backgroundColor: 'var(--color-brand-primary)',
              color: 'var(--color-brand-primary-fg)',
            }}
          >
            {reloadingLinkedOrder ? 'Đang tải lại...' : 'Tải lại đơn'}
          </button>
          <button
            type="button"
            disabled={locked}
            onClick={onStartNewOrder}
            className="min-h-[48px] px-4 rounded-xl border text-[14px] font-bold cursor-pointer disabled:opacity-40"
            style={{
              backgroundColor: 'var(--color-surface-card)',
              borderColor: 'var(--color-border-strong)',
            }}
          >
            Đơn mới
          </button>
        </div>
      </section>
    );
  }

  return (
    <section
      aria-label="Giỏ hàng và chi tiết đơn"
      className="flex flex-col rounded-2xl border overflow-hidden lg:h-full"
      style={{
        backgroundColor: 'var(--color-surface-card)',
        borderColor: 'var(--color-border-subtle)',
      }}
    >
      {/* Top context bar */}
      <div
        className="p-3.5 border-b space-y-2.5 shrink-0"
        style={{ borderColor: 'var(--color-border-subtle)' }}
      >
        {activeOrder ? (
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-[16px] font-bold">
                    {activeOrder.serviceType === 'TAKEAWAY'
                      ? 'Đơn mang đi'
                      : `Bàn ${activeOrder.tableName ?? ''}`}
                  </span>
                  <span
                    className="rounded-full px-2.5 py-0.5 text-[11px] font-bold"
                    style={
                      isOwnUncertainOutcome
                        ? {
                            backgroundColor: 'var(--color-status-danger-subtle)',
                            color: 'var(--color-status-danger-text)',
                          }
                        : activeOrder.status === 'SUBMITTED'
                          ? {
                              backgroundColor: 'var(--color-status-warning-subtle)',
                              color: 'var(--color-status-warning-text)',
                            }
                          : activeOrder.status === 'PAID'
                            ? {
                                backgroundColor: 'var(--color-status-success-subtle)',
                                color: 'var(--color-status-success-text)',
                              }
                            : {
                                backgroundColor: 'var(--color-status-danger-subtle)',
                                color: 'var(--color-status-danger-text)',
                              }
                    }
                  >
                    {isOwnUncertainOutcome
                      ? 'Chưa rõ kết quả'
                      : formatOrderStatusVn(activeOrder.status)}
                  </span>
                </div>
                <div className="text-[12px] font-mono" style={{ color: 'var(--color-text-secondary)' }}>
                  {activeOrder.code} · {formatDateTimeVn(activeOrder.submittedAt)}
                </div>
              </div>

              <button
                type="button"
                disabled={locked}
                onClick={onStartNewOrder}
                className="min-h-[44px] px-3 rounded-xl border text-[13px] font-bold cursor-pointer disabled:opacity-40"
                style={{
                  backgroundColor: 'var(--color-surface-subtle)',
                  borderColor: 'var(--color-border-strong)',
                }}
              >
                + Đơn mới
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-2.5">
            {/* Service type toggle */}
            <div className="grid grid-cols-2 gap-2" role="group" aria-label="Hình thức phục vụ">
              <button
                type="button"
                disabled={locked}
                aria-pressed={serviceType === 'TAKEAWAY'}
                onClick={() => onSwitchServiceType('TAKEAWAY')}
                className="min-h-[44px] px-3 rounded-xl border text-[13px] font-bold cursor-pointer disabled:opacity-50"
                style={
                  serviceType === 'TAKEAWAY'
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
                Mang đi (Trả trước)
              </button>
              <button
                type="button"
                disabled={locked}
                aria-pressed={serviceType === 'DINE_IN'}
                onClick={() => onSwitchServiceType('DINE_IN')}
                className="min-h-[44px] px-3 rounded-xl border text-[13px] font-bold cursor-pointer disabled:opacity-50"
                style={
                  serviceType === 'DINE_IN'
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
                Tại bàn
              </button>
            </div>

            {serviceType === 'DINE_IN' && (
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-[13px] font-semibold">
                    {selectedTableName ? (
                      <>
                        Bàn đã chọn:{' '}
                        <span
                          className="px-2 py-0.5 rounded-lg font-bold"
                          style={{
                            backgroundColor: 'var(--color-brand-accent-subtle)',
                            color: 'var(--color-brand-accent-text)',
                          }}
                        >
                          {selectedTableName}
                        </span>
                      </>
                    ) : (
                      <span style={{ color: 'var(--color-status-danger-text)' }}>
                        Chưa chọn bàn trống
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    disabled={locked}
                    onClick={onOpenTablePicker}
                    className="min-h-[44px] px-3 rounded-xl border text-[13px] font-bold cursor-pointer disabled:opacity-50"
                    style={{
                      backgroundColor: 'var(--color-surface-subtle)',
                      borderColor: 'var(--color-border-strong)',
                    }}
                  >
                    {selectedTableName ? 'Đổi bàn' : 'Chọn bàn trống'}
                  </button>
                </div>

                {/* Dine-in payment mode toggle */}
                <div className="grid grid-cols-2 gap-2" role="group" aria-label="Kiểu thanh toán tại bàn">
                  <button
                    type="button"
                    disabled={locked}
                    aria-pressed={paymentMode === 'PAY_LATER'}
                    onClick={() => onSwitchPaymentMode('PAY_LATER')}
                    className="min-h-[44px] px-2.5 rounded-xl border text-[12px] font-bold cursor-pointer disabled:opacity-50"
                    style={
                      paymentMode === 'PAY_LATER'
                        ? {
                            backgroundColor: 'var(--color-brand-accent-subtle)',
                            borderColor: 'var(--color-brand-accent)',
                            color: 'var(--color-brand-accent-text)',
                          }
                        : {
                            backgroundColor: 'var(--color-surface-card)',
                            borderColor: 'var(--color-border-strong)',
                            color: 'var(--color-text-secondary)',
                          }
                    }
                  >
                    Trả sau (Giữ bàn)
                  </button>
                  <button
                    type="button"
                    disabled={locked}
                    aria-pressed={paymentMode === 'PAY_FIRST'}
                    onClick={() => onSwitchPaymentMode('PAY_FIRST')}
                    className="min-h-[44px] px-2.5 rounded-xl border text-[12px] font-bold cursor-pointer disabled:opacity-50"
                    style={
                      paymentMode === 'PAY_FIRST'
                        ? {
                            backgroundColor: 'var(--color-brand-accent-subtle)',
                            borderColor: 'var(--color-brand-accent)',
                            color: 'var(--color-brand-accent-text)',
                          }
                        : {
                            backgroundColor: 'var(--color-surface-card)',
                            borderColor: 'var(--color-border-strong)',
                            color: 'var(--color-text-secondary)',
                          }
                    }
                  >
                    Trả trước tại bàn
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Scrollable middle: alerts + submitted items + draft items */}
      <div className="flex-1 overflow-y-auto p-3.5 space-y-3">
        {uncertainSubmission && (
          <div
            role="alert"
            className="rounded-xl border p-3.5 text-[13px] space-y-2"
            style={{
              backgroundColor: 'var(--color-status-danger-subtle)',
              borderColor: 'var(--color-status-danger)',
              color: 'var(--color-status-danger-text)',
            }}
          >
            <p className="font-bold">
              Chưa rõ kết quả lần gửi trước
              {uncertainSubmission.summaryLabel ? ` (${uncertainSubmission.summaryLabel})` : ''} —
              giỏ hàng và thao tác đang tạm khóa để tránh trùng lặp.
            </p>
            {uncertainSubmission.hasVietQr && (
              <p className="font-bold">
                Đơn trả trước VietQR: hãy kiểm tra tài khoản ngân hàng xem đã nhận chuyển khoản
                {uncertainSubmission.orderCode ? ` (${uncertainSubmission.orderCode})` : ''} trước khi
                thu lại.
              </p>
            )}
            {uncertainSubmission.requiresPinReentry ? (
              showUncertainPinBox ? (
                <UncertainPinRetryBox
                  submission={uncertainSubmission}
                  approvers={approvers}
                  submitting={submitting}
                  pinError={uncertainPinError}
                  pinResetSeq={pinResetSeq}
                  remainingLockSeconds={remainingLockSeconds}
                  onSubmitWithPin={(pin) => onRetryUncertain(pin)}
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

        {occupiedByOther && !uncertainSubmission && (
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
              Bàn {occupiedByOther.tableName} vừa được máy khác mở đơn (
              <span className="font-mono">{occupiedByOther.orderCode}</span>).
            </p>
            <p>
              Giỏ hàng của bạn vẫn được giữ nguyên — hãy chọn bàn trống khác hoặc chuyển sang đơn
              đang mở của bàn {occupiedByOther.tableName}.
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={locked}
                onClick={onOpenTablePicker}
                className="min-h-[44px] px-3.5 rounded-xl border text-[13px] font-bold cursor-pointer disabled:opacity-50"
                style={{
                  backgroundColor: 'var(--color-surface-card)',
                  borderColor: 'var(--color-status-warning)',
                }}
              >
                Chọn bàn trống khác
              </button>
              <button
                type="button"
                disabled={locked}
                onClick={() => onOpenOccupiedByOtherOrder(occupiedByOther.orderId)}
                className="min-h-[44px] px-3.5 rounded-xl text-[13px] font-bold cursor-pointer disabled:opacity-50"
                style={{
                  backgroundColor: 'var(--color-brand-primary)',
                  color: 'var(--color-brand-primary-fg)',
                }}
              >
                Mở đơn bàn {occupiedByOther.tableName}
              </button>
            </div>
          </div>
        )}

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

        {priceNotice && !isOwnUncertainOutcome && (
          <div
            role="status"
            className="rounded-xl border p-3 text-[13px] font-semibold"
            style={{
              backgroundColor: 'var(--color-status-warning-subtle)',
              borderColor: 'var(--color-status-warning)',
              color: 'var(--color-status-warning-text)',
            }}
          >
            {priceNotice}
          </div>
        )}

        {actionError && !uncertainSubmission && (
          <div
            role="alert"
            className="rounded-xl border p-3 text-[13px] font-semibold"
            style={{
              backgroundColor: 'var(--color-status-danger-subtle)',
              borderColor: 'var(--color-status-danger)',
              color: 'var(--color-status-danger-text)',
            }}
          >
            {actionError}
          </div>
        )}

        {/* Merged order invitation banner (Rule 8) */}
        {isExistingClosed &&
          !isOwnUncertainOutcome &&
          activeOrder &&
          activeOrder.status === 'MERGED' &&
          activeOrder.mergedIntoOrderId && (
            <div
              role="status"
              className="rounded-xl border p-3.5 text-[13px] space-y-2"
              style={{
                backgroundColor: 'var(--color-brand-accent-subtle)',
                borderColor: 'var(--color-brand-accent)',
                color: 'var(--color-brand-accent-text)',
              }}
            >
              <p className="font-bold">
                Đơn {activeOrder.code} đã được gộp sang đơn khác (Đã gộp).
              </p>
              <p>
                {draftItems.length > 0
                  ? `Bạn vẫn còn ${draftCount} món gọi thêm chưa gửi — hệ thống không tự chuyển để tránh mất nháp.`
                  : 'Bạn có thể mở đơn đích sau khi gộp để xem toàn bộ món và thu tiền.'}
              </p>
              <button
                type="button"
                disabled={locked}
                onClick={() => onOpenMergedTargetOrder(activeOrder.mergedIntoOrderId!)}
                className="min-h-[44px] px-4 rounded-xl text-[13px] font-bold cursor-pointer disabled:opacity-50"
                style={{
                  backgroundColor: 'var(--color-brand-primary)',
                  color: 'var(--color-brand-primary-fg)',
                }}
              >
                Mở đơn đích sau khi gộp
              </button>
            </div>
          )}

        {/* Voided order reason banner */}
        {isExistingClosed &&
          !isOwnUncertainOutcome &&
          activeOrder &&
          activeOrder.status === 'VOIDED' &&
          activeOrder.voidReason && (
          <div
            role="status"
            className="rounded-xl border p-3 text-[13px]"
            style={{
              backgroundColor: 'var(--color-status-danger-subtle)',
              borderColor: 'var(--color-status-danger)',
              color: 'var(--color-status-danger-text)',
            }}
          >
            <strong>Đã hủy đơn</strong> · Lý do: {activeOrder.voidReason}
          </div>
        )}

        {/* Existing server items */}
        {activeOrder && (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="text-[12px] font-bold uppercase tracking-wide" style={{ color: 'var(--color-text-secondary)' }}>
                Món đã gửi pha chế ({activeOrder.items.filter((i) => i.status !== 'VOIDED').reduce((s, i) => s + i.quantity, 0)})
              </h3>
              <span className="text-[12px] font-bold tabular-nums">
                {formatVnd(activeOrder.subtotal)}
              </span>
            </div>

            <div className="space-y-2">
              {activeOrder.items.map((item) => {
                const isVoided = item.status === 'VOIDED';
                return (
                  <div
                    key={item.id}
                    className="rounded-xl border p-2.5 space-y-1.5"
                    style={{
                      backgroundColor: 'var(--color-bg-canvas)',
                      borderColor: 'var(--color-border-subtle)',
                      opacity: isVoided ? 0.65 : 1,
                    }}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className={`text-[14px] font-bold ${isVoided ? 'line-through' : ''}`}>
                          ×{item.quantity} {item.name}
                          {item.sizeName ? ` (${item.sizeName})` : ''}
                        </div>
                        {item.modifiers.length > 0 && (
                          <div className="text-[12px]" style={{ color: 'var(--color-text-secondary)' }}>
                            + {item.modifiers.map((m) => m.name).join(', ')}
                          </div>
                        )}
                        {item.note && (
                          <div className="text-[12px] italic" style={{ color: 'var(--color-text-secondary)' }}>
                            Ghi chú: {item.note}
                          </div>
                        )}
                        {isVoided && item.voidReason && (
                          <div className="text-[11.5px] font-semibold" style={{ color: 'var(--color-status-danger-text)' }}>
                            Lý do hủy: {item.voidReason}
                          </div>
                        )}
                      </div>

                      <div className="text-right shrink-0 space-y-1">
                        <div className={`text-[13px] font-bold tabular-nums ${isVoided ? 'line-through' : ''}`}>
                          {formatVnd(item.lineTotal)}
                        </div>
                        <span
                          className="inline-block rounded-full px-2 py-0.5 text-[10px] font-bold"
                          style={
                            item.status === 'DONE'
                              ? {
                                  backgroundColor: 'var(--color-status-success-subtle)',
                                  color: 'var(--color-status-success-text)',
                                }
                              : item.status === 'IN_PROGRESS'
                                ? {
                                    backgroundColor: 'var(--color-status-warning-subtle)',
                                    color: 'var(--color-status-warning-text)',
                                  }
                                : item.status === 'VOIDED'
                                  ? {
                                      backgroundColor: 'var(--color-status-danger-subtle)',
                                      color: 'var(--color-status-danger-text)',
                                    }
                                  : {
                                      backgroundColor: 'var(--color-surface-subtle)',
                                      color: 'var(--color-text-secondary)',
                                    }
                          }
                        >
                          Lượt {item.batchNo} · {ORDER_ITEM_STATUS_LABELS[item.status]}
                        </span>
                      </div>
                    </div>

                    {isExistingOpen && !isVoided && (
                      <div className="flex justify-end">
                        <button
                          type="button"
                          disabled={!canEditOpenOrder}
                          onClick={() => onOpenVoidItem(item)}
                          className="min-h-[44px] px-3 rounded-xl border text-[12px] font-bold cursor-pointer disabled:opacity-40"
                          style={{
                            backgroundColor: 'var(--color-surface-card)',
                            borderColor: 'var(--color-status-danger)',
                            color: 'var(--color-status-danger-text)',
                          }}
                        >
                          Hủy món
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Leftover unsent add-items warning when linked order closed on another device (BUG-034) */}
        {isExistingClosed && draftItems.length > 0 && (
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
              Đơn này đã kết thúc nhưng vẫn còn {draftCount} món gọi thêm chưa gửi.
            </p>
            <p>
              Bấm <strong>Tạo đơn mới</strong> hoặc chọn món từ thực đơn để xác nhận bỏ các món gọi
              thêm này trước khi mở đơn mới.
            </p>
          </div>
        )}

        {/* Draft items (new order or add-items batch) */}
        {!isExistingClosed && (
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-[12px] font-bold uppercase tracking-wide" style={{ color: 'var(--color-text-secondary)' }}>
                {isExistingOpen
                  ? `Món gọi thêm chưa gửi (${draftCount})`
                  : `Giỏ hàng tạm tính (${draftCount})`}
              </h3>
              {draftItems.length > 0 && !locked && (
                <button
                  type="button"
                  onClick={onClearDraft}
                  className="min-h-[44px] px-2.5 text-[12px] font-semibold underline cursor-pointer"
                  style={{ color: 'var(--color-status-danger-text)' }}
                >
                  Xóa nháp
                </button>
              )}
            </div>

            {draftItems.length === 0 ? (
              !isExistingOpen && (
                <div
                  className="rounded-xl border border-dashed p-6 text-center text-[13px]"
                  style={{
                    borderColor: 'var(--color-border-strong)',
                    color: 'var(--color-text-muted)',
                  }}
                >
                  Chưa chọn món nào. Chạm vào thực đơn để thêm món.
                </div>
              )
            ) : (
              <div className="space-y-2">
                {draftItems.map((line) => {
                  const isUnavailable = unavailableLineIds.has(line.draftLineId);
                  const lineTotal = calculateProvisionalLineTotal(line);
                  return (
                    <div
                      key={line.draftLineId}
                      className="rounded-xl border p-2.5 space-y-2"
                      style={{
                        backgroundColor: isUnavailable
                          ? 'var(--color-status-danger-subtle)'
                          : 'var(--color-bg-canvas)',
                        borderColor: isUnavailable
                          ? 'var(--color-status-danger)'
                          : 'var(--color-border-subtle)',
                      }}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-[14px] font-bold">
                            {line.name}
                            {line.sizeName ? ` (${line.sizeName})` : ''}
                          </div>
                          {line.modifiers.length > 0 && (
                            <div className="text-[12px]" style={{ color: 'var(--color-text-secondary)' }}>
                              + {line.modifiers.map((m) => m.name).join(', ')}
                            </div>
                          )}
                          {line.note && (
                            <div className="text-[12px] italic" style={{ color: 'var(--color-text-secondary)' }}>
                              Ghi chú: {line.note}
                            </div>
                          )}
                          {isUnavailable && (
                            <div
                              className="text-[12px] font-bold"
                              style={{ color: 'var(--color-status-danger-text)' }}
                            >
                              Món/topping này không còn bán — vui lòng sửa hoặc bỏ
                            </div>
                          )}
                        </div>
                        <div className="text-[14px] font-bold tabular-nums shrink-0">
                          {formatVnd(lineTotal)}
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={locked}
                            onClick={() => onUpdateDraftQty(line.draftLineId, -1)}
                            aria-label={`Giảm số lượng ${line.name}`}
                            className="min-h-[44px] min-w-[44px] rounded-xl border text-[16px] font-bold cursor-pointer disabled:opacity-40"
                            style={{
                              backgroundColor: 'var(--color-surface-card)',
                              borderColor: 'var(--color-border-strong)',
                            }}
                          >
                            −
                          </button>
                          <span className="min-w-[28px] text-center text-[14px] font-bold tabular-nums">
                            {line.quantity}
                          </span>
                          <button
                            type="button"
                            disabled={locked || line.quantity >= 50}
                            onClick={() => onUpdateDraftQty(line.draftLineId, 1)}
                            aria-label={`Tăng số lượng ${line.name}`}
                            className="min-h-[44px] min-w-[44px] rounded-xl border text-[16px] font-bold cursor-pointer disabled:opacity-40"
                            style={{
                              backgroundColor: 'var(--color-surface-card)',
                              borderColor: 'var(--color-border-strong)',
                            }}
                          >
                            +
                          </button>
                        </div>

                        <button
                          type="button"
                          disabled={locked}
                          onClick={() => onEditDraftLine(line)}
                          className="min-h-[44px] px-3 rounded-xl border text-[12px] font-bold cursor-pointer disabled:opacity-40"
                          style={{
                            backgroundColor: 'var(--color-surface-card)',
                            borderColor: 'var(--color-border-strong)',
                          }}
                        >
                          Sửa / Topping
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Sticky footer with totals and primary action */}
      <div
        className="p-3.5 border-t space-y-2.5 shrink-0"
        style={{
          backgroundColor: 'var(--color-surface-subtle)',
          borderColor: 'var(--color-border-subtle)',
        }}
      >
        {activeOrder ? (
          <div className="space-y-1.5 tabular-nums">
            <div className="flex justify-between text-[13px]" style={{ color: 'var(--color-text-secondary)' }}>
              <span>Tạm tính</span>
              <span className="font-semibold">{formatVnd(activeOrder.subtotal)}</span>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-[13px]">
              <div className="min-w-0" style={{ color: 'var(--color-text-secondary)' }}>
                {hasOrderDiscount(activeOrder) ? (
                  <>
                    <span>
                      Giảm giá
                      {activeOrder.discountType === 'PERCENT' && activeOrder.discountValue !== null
                        ? ` (${activeOrder.discountValue}%)`
                        : ''}
                      :{' '}
                    </span>
                    <strong style={{ color: 'var(--color-status-danger-text)' }}>
                      -{formatVnd(activeOrder.discountAmount)}
                    </strong>
                    {activeOrder.discountReason && (
                      <span className="block text-[11px] truncate">
                        Lý do: {activeOrder.discountReason}
                      </span>
                    )}
                  </>
                ) : (
                  <span>Giảm giá: 0 đ</span>
                )}
              </div>
              {isExistingOpen && (
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    disabled={!canEditOpenOrder}
                    onClick={onOpenDiscount}
                    className="min-h-[44px] min-w-[44px] px-3 rounded-xl border text-[12px] font-bold cursor-pointer disabled:opacity-40"
                    style={{
                      backgroundColor: 'var(--color-surface-card)',
                      borderColor: 'var(--color-border-strong)',
                    }}
                  >
                    {hasOrderDiscount(activeOrder) ? 'Đổi giảm' : 'Giảm giá'}
                  </button>
                  {hasOrderDiscount(activeOrder) && (
                    <button
                      type="button"
                      disabled={!canEditOpenOrder}
                      onClick={onRemoveDiscount}
                      className="min-h-[44px] min-w-[44px] px-3 rounded-xl border text-[12px] font-bold cursor-pointer disabled:opacity-40"
                      style={{
                        backgroundColor: 'var(--color-surface-card)',
                        borderColor: 'var(--color-status-danger)',
                        color: 'var(--color-status-danger-text)',
                      }}
                    >
                      Gỡ
                    </button>
                  )}
                </div>
              )}
            </div>
            <div className="flex justify-between items-baseline">
              <span className="text-[13px] font-bold" style={{ color: 'var(--color-text-secondary)' }}>
                Tổng đơn máy chủ
              </span>
              <span className="text-[22px] font-bold">{formatVnd(activeOrder.total)}</span>
            </div>
            {isExistingOpen && draftItems.length > 0 && draftSubtotal !== null && (
              <div className="flex justify-between text-[12px] font-semibold" style={{ color: 'var(--color-brand-accent-text)' }}>
                <span>Gọi thêm (tạm tính)</span>
                <span>+{formatVnd(draftSubtotal)}</span>
              </div>
            )}
            {isExistingOpen && draftItems.length > 0 && hasOrderDiscount(activeOrder) && (
              <p className="text-[11.5px] font-semibold" style={{ color: 'var(--color-status-warning-text)' }}>
                Cảnh báo: khi gọi thêm món, giảm giá cũ trên đơn sẽ tự động bị gỡ để duyệt lại (BR-05).
              </p>
            )}
            {isExistingOpen && draftItems.length > 0 && (
              <p
                role="status"
                className="rounded-lg px-2.5 py-1.5 text-[11.5px] font-semibold"
                style={{
                  backgroundColor: 'var(--color-status-warning-subtle)',
                  color: 'var(--color-status-warning-text)',
                }}
              >
                Đang có {draftCount} món gọi thêm chưa gửi — hãy gửi thêm món hoặc xóa nháp trước
                khi giảm giá, hủy món/đơn hoặc chuyển/tách/gộp bàn.
              </p>
            )}
          </div>
        ) : (
          <div className="space-y-1.5 tabular-nums">
            <div className="flex justify-between text-[13px]" style={{ color: 'var(--color-text-secondary)' }}>
              <span>Tạm tính</span>
              <span className="font-semibold">
                {draftSubtotal !== null ? formatVnd(draftSubtotal) : 'Vượt giới hạn'}
              </span>
            </div>

            {paymentMode === 'PAY_FIRST' && draftItems.length > 0 && draftSubtotal !== null && (
              <div className="flex flex-wrap items-center justify-between gap-2 text-[13px]">
                <div className="min-w-0" style={{ color: 'var(--color-text-secondary)' }}>
                  {draftDiscount ? (
                    <>
                      <span>
                        Giảm giá
                        {draftDiscount.type === 'PERCENT' ? ` (${draftDiscount.value}%)` : ''}:{' '}
                      </span>
                      <strong style={{ color: 'var(--color-status-danger-text)' }}>
                        -{formatVnd(draftPayable.discountAmount)}
                      </strong>
                      <span className="block text-[11px] truncate">
                        Lý do: {draftDiscount.reason}
                      </span>
                    </>
                  ) : (
                    <span>Giảm giá: 0 đ</span>
                  )}
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    disabled={locked || !hasOpenShift}
                    onClick={onOpenDiscount}
                    className="min-h-[44px] min-w-[44px] px-3 rounded-xl border text-[12px] font-bold cursor-pointer disabled:opacity-40"
                    style={{
                      backgroundColor: 'var(--color-surface-card)',
                      borderColor: 'var(--color-border-strong)',
                    }}
                  >
                    {draftDiscount ? 'Đổi giảm' : 'Giảm giá'}
                  </button>
                  {draftDiscount && (
                    <button
                      type="button"
                      disabled={locked}
                      onClick={onRemoveDiscount}
                      className="min-h-[44px] min-w-[44px] px-3 rounded-xl border text-[12px] font-bold cursor-pointer disabled:opacity-40"
                      style={{
                        backgroundColor: 'var(--color-surface-card)',
                        borderColor: 'var(--color-status-danger)',
                        color: 'var(--color-status-danger-text)',
                      }}
                    >
                      Gỡ
                    </button>
                  )}
                </div>
              </div>
            )}

            <div className="flex justify-between items-baseline">
              <span className="text-[13px] font-bold" style={{ color: 'var(--color-text-secondary)' }}>
                {paymentMode === 'PAY_FIRST' && draftDiscount
                  ? 'Phải thu sau giảm (tạm tính)'
                  : 'Tạm tính (chờ máy chủ xác nhận)'}
              </span>
              <span className="text-[22px] font-bold">
                {draftPayable.payableTotal !== null
                  ? formatVnd(draftPayable.payableTotal)
                  : 'Vượt giới hạn'}
              </span>
            </div>
          </div>
        )}

        {/* Secondary actions for open order: Transfer, Split, Merge, Void Order */}
        {isExistingOpen && activeOrder && (
          <div className="grid grid-cols-2 gap-1.5" role="group" aria-label="Thao tác đơn đang mở">
            {isDineInPayLaterOpen && (
              <>
                <button
                  type="button"
                  disabled={!canEditOpenOrder}
                  onClick={() => onOpenTableOperation('transfer')}
                  className="min-h-[44px] px-2.5 rounded-xl border text-[12.5px] font-bold cursor-pointer disabled:opacity-40"
                  style={{
                    backgroundColor: 'var(--color-surface-card)',
                    borderColor: 'var(--color-border-strong)',
                  }}
                >
                  Chuyển bàn
                </button>
                <button
                  type="button"
                  disabled={!canEditOpenOrder}
                  onClick={() => onOpenTableOperation('split')}
                  className="min-h-[44px] px-2.5 rounded-xl border text-[12.5px] font-bold cursor-pointer disabled:opacity-40"
                  style={{
                    backgroundColor: 'var(--color-surface-card)',
                    borderColor: 'var(--color-border-strong)',
                  }}
                >
                  Tách bàn
                </button>
                <button
                  type="button"
                  disabled={!canEditOpenOrder}
                  onClick={() => onOpenTableOperation('merge')}
                  className="min-h-[44px] px-2.5 rounded-xl border text-[12.5px] font-bold cursor-pointer disabled:opacity-40"
                  style={{
                    backgroundColor: 'var(--color-surface-card)',
                    borderColor: 'var(--color-border-strong)',
                  }}
                >
                  Gộp bàn
                </button>
              </>
            )}
            <button
              type="button"
              disabled={!canEditOpenOrder}
              onClick={onOpenVoidOrder}
              className={`min-h-[44px] px-2.5 rounded-xl border text-[12.5px] font-bold cursor-pointer disabled:opacity-40 ${
                isDineInPayLaterOpen ? '' : 'col-span-2'
              }`}
              style={{
                backgroundColor: 'var(--color-surface-card)',
                borderColor: 'var(--color-status-danger)',
                color: 'var(--color-status-danger-text)',
              }}
            >
              Hủy đơn
            </button>
          </div>
        )}

        {/* Primary CTA buttons */}
        {isOwnUncertainOutcome && uncertainSubmission ? (
          <button
            type="button"
            disabled={submitting || Boolean(uncertainSubmission.requiresPinReentry)}
            onClick={() => onRetryUncertain()}
            className="w-full min-h-[52px] px-4 rounded-xl text-[15px] font-bold cursor-pointer disabled:opacity-60"
            style={{
              backgroundColor: 'var(--color-status-danger)',
              color: '#FFFFFF',
            }}
          >
            {submitting
              ? 'Đang gửi lại...'
              : uncertainSubmission.requiresPinReentry
                ? 'Nhập PIN ở khung phía trên để gửi lại cùng khóa'
                : 'Gửi lại cùng khóa'}
          </button>
        ) : isExistingClosed && activeOrder ? (
          <div className="flex flex-wrap gap-2">
            {activeOrder.status === 'PAID' && (
              <button
                type="button"
                disabled={locked}
                onClick={() => onOpenReceipt(activeOrder)}
                className="flex-1 min-h-[48px] px-4 rounded-xl text-[14px] font-bold cursor-pointer disabled:opacity-50"
                style={{
                  backgroundColor: 'var(--color-brand-primary)',
                  color: 'var(--color-brand-primary-fg)',
                }}
              >
                Xem & In hóa đơn 80mm
              </button>
            )}
            {activeOrder.status === 'MERGED' && activeOrder.mergedIntoOrderId && (
              <button
                type="button"
                disabled={locked}
                onClick={() => onOpenMergedTargetOrder(activeOrder.mergedIntoOrderId!)}
                className="flex-1 min-h-[48px] px-4 rounded-xl text-[14px] font-bold cursor-pointer disabled:opacity-50"
                style={{
                  backgroundColor: 'var(--color-brand-primary)',
                  color: 'var(--color-brand-primary-fg)',
                }}
              >
                Mở đơn đích
              </button>
            )}
            <button
              type="button"
              disabled={locked}
              onClick={onStartNewOrder}
              className="flex-1 min-h-[48px] px-4 rounded-xl border text-[14px] font-bold cursor-pointer disabled:opacity-50"
              style={{
                backgroundColor: 'var(--color-surface-card)',
                borderColor: 'var(--color-border-strong)',
              }}
            >
              Tạo đơn mới
            </button>
          </div>
        ) : isExistingOpen && activeOrder ? (
          <div className="space-y-2">
            {draftItems.length > 0 && (
              <button
                type="button"
                disabled={locked || !hasOpenShift || draftSubtotal === null}
                onClick={onSubmitAddItems}
                className="w-full min-h-[48px] px-4 rounded-xl border-2 text-[14px] font-bold cursor-pointer disabled:opacity-50"
                style={{
                  backgroundColor: 'var(--color-brand-accent-subtle)',
                  borderColor: 'var(--color-brand-accent)',
                  color: 'var(--color-brand-accent-text)',
                }}
              >
                {submitting ? 'Đang gửi thêm...' : `Gọi thêm ${draftCount} món`}
              </button>
            )}
            <button
              type="button"
              disabled={locked || !hasOpenShift || draftItems.length > 0}
              onClick={onOpenPayment}
              className="w-full min-h-[52px] px-4 rounded-xl text-[15px] font-bold tabular-nums cursor-pointer disabled:opacity-50"
              style={{
                backgroundColor: 'var(--color-brand-primary)',
                color: 'var(--color-brand-primary-fg)',
              }}
            >
              {draftItems.length > 0
                ? 'Hãy gửi hoặc xóa món gọi thêm trước khi thu'
                : `Thu tiền — ${formatVnd(activeOrder.total)}`}
            </button>
          </div>
        ) : paymentMode === 'PAY_LATER' && serviceType === 'DINE_IN' ? (
          <button
            type="button"
            disabled={
              locked ||
              !hasOpenShift ||
              draftItems.length === 0 ||
              draftSubtotal === null ||
              !selectedTableName
            }
            onClick={onSubmitPayLater}
            className="w-full min-h-[52px] px-4 rounded-xl text-[15px] font-bold cursor-pointer disabled:opacity-50"
            style={{
              backgroundColor: 'var(--color-brand-primary)',
              color: 'var(--color-brand-primary-fg)',
            }}
          >
            {submitting
              ? 'Đang gửi pha chế...'
              : selectedTableName
                ? `Gửi pha chế (Mở bàn ${selectedTableName})`
                : 'Chọn bàn trống để gửi pha chế'}
          </button>
        ) : (
          <button
            type="button"
            disabled={
              locked ||
              !hasOpenShift ||
              draftItems.length === 0 ||
              draftSubtotal === null ||
              (serviceType === 'DINE_IN' && !selectedTableName)
            }
            onClick={onOpenPayment}
            className="w-full min-h-[52px] px-4 rounded-xl text-[15px] font-bold tabular-nums cursor-pointer disabled:opacity-50"
            style={{
              backgroundColor: 'var(--color-brand-primary)',
              color: 'var(--color-brand-primary-fg)',
            }}
          >
            {serviceType === 'DINE_IN' && !selectedTableName
              ? 'Chọn bàn trống để thu tiền'
              : `Thu tiền & Gửi pha chế — ${draftPayable.payableTotal !== null ? formatVnd(draftPayable.payableTotal) : '—'}`}
          </button>
        )}
      </div>
    </section>
  );
}
