'use client';

import { useEffect, useRef } from 'react';
import { formatDropVietQrConfirmCopy } from '@/modules/orders/pos-edit-rules';
import { useModalFocus } from './use-modal-focus';

export type ConfirmModalVariant =
  | 'discard_draft'
  | 'drop_vietqr_to_pay_later'
  | 'discard_closed_order_add_items';

export function ConfirmDiscardModal({
  variant = 'discard_draft',
  itemCount,
  orderCode,
  hasDiscount = false,
  targetLabel,
  closedOrderLabel,
  busy,
  errorMessage,
  onKeepCurrent,
  onConfirmDiscard,
}: {
  variant?: ConfirmModalVariant;
  itemCount: number;
  orderCode: string | null;
  hasDiscount?: boolean;
  targetLabel: string;
  closedOrderLabel?: string;
  busy: boolean;
  errorMessage: string | null;
  onKeepCurrent: () => void;
  onConfirmDiscard: () => void;
}) {
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const keepBtnRef = useRef<HTMLButtonElement | null>(null);

  useModalFocus(dialogRef, { initialFocusRef: keepBtnRef });

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !busy) {
        onKeepCurrent();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [busy, onKeepCurrent]);

  const title =
    variant === 'drop_vietqr_to_pay_later'
      ? 'Chuyển sang Trả sau?'
      : variant === 'discard_closed_order_add_items'
        ? 'Đơn liên kết đã kết thúc'
        : 'Bỏ giỏ hàng đang soạn?';

  const keepLabel =
    variant === 'drop_vietqr_to_pay_later'
      ? 'Giữ Trả trước'
      : variant === 'discard_closed_order_add_items'
        ? 'Ở lại xem đơn cũ'
        : 'Giữ giỏ cũ';

  const dropVietQrCopy = formatDropVietQrConfirmCopy({ hasDiscount });

  const confirmLabel =
    variant === 'drop_vietqr_to_pay_later'
      ? dropVietQrCopy.confirmLabel
      : variant === 'discard_closed_order_add_items'
        ? 'Bỏ món nháp và tạo đơn mới'
        : 'Bỏ giỏ cũ và chuyển';

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4"
      style={{ backgroundColor: 'var(--color-overlay)' }}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        ref={dialogRef}
        className="w-full sm:max-w-md max-h-[90vh] flex flex-col rounded-t-2xl sm:rounded-2xl border overflow-hidden"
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
          <h2 className="text-[17px] font-bold">{title}</h2>
          <button
            type="button"
            disabled={busy}
            onClick={onKeepCurrent}
            aria-label="Đóng hộp thoại xác nhận"
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl border text-[18px] font-bold cursor-pointer disabled:opacity-40"
            style={{ borderColor: 'var(--color-border-strong)' }}
          >
            ×
          </button>
        </div>

        <div className="p-5 space-y-3 text-[14px] overflow-y-auto flex-1">
          {variant === 'drop_vietqr_to_pay_later' ? (
            <>
              <p>
                {dropVietQrCopy.summary}
                {orderCode ? (
                  <>
                    {' '}
                    Mã giữ chỗ: <span className="font-mono font-bold">{orderCode}</span>.
                  </>
                ) : null}
              </p>
              <p style={{ color: 'var(--color-text-secondary)' }}>
                Toàn bộ {itemCount > 0 ? <strong>{itemCount} món trong giỏ</strong> : 'các món trong giỏ'}{' '}
                vẫn được giữ nguyên.
              </p>
              {orderCode && (
                <p
                  className="rounded-xl border p-3 text-[13px] font-semibold"
                  style={{
                    backgroundColor: 'var(--color-status-warning-subtle)',
                    borderColor: 'var(--color-status-warning)',
                    color: 'var(--color-status-warning-text)',
                  }}
                >
                  Nếu khách đã chuyển khoản cho mã <span className="font-mono">{orderCode}</span>,
                  hãy chọn <strong>Giữ Trả trước</strong> để hoàn tất thu tiền trước.
                </p>
              )}
            </>
          ) : variant === 'discard_closed_order_add_items' ? (
            <>
              <p>
                Đơn <strong>{closedOrderLabel || 'liên kết'}</strong> đã kết thúc ở máy khác nhưng
                bạn vẫn còn <strong>{itemCount} món gọi thêm chưa gửi</strong>.
              </p>
              <p style={{ color: 'var(--color-text-secondary)' }}>
                Bạn muốn bỏ các món gọi thêm đó để bắt đầu đơn mới với món vừa chọn, hay ở lại xem
                đơn cũ?
              </p>
            </>
          ) : (
            <>
              <p>
                Bạn đang có{' '}
                {itemCount > 0 ? (
                  <strong>{itemCount} món chưa gửi</strong>
                ) : (
                  <strong>nháp đang mở</strong>
                )}
                {orderCode ? (
                  <>
                    {' '}
                    và mã VietQR đã giữ <span className="font-mono font-bold">{orderCode}</span>
                  </>
                ) : null}
                .
              </p>
              <p style={{ color: 'var(--color-text-secondary)' }}>
                Chuyển sang <strong>{targetLabel}</strong> sẽ bỏ giỏ hàng hiện tại
                {orderCode ? ' và mã VietQR đã giữ' : ''}. Nếu tải đơn mới gặp lỗi, giỏ hiện tại vẫn
                được giữ nguyên.
              </p>
              {orderCode && (
                <p
                  className="rounded-xl border p-3 text-[13px] font-semibold"
                  style={{
                    backgroundColor: 'var(--color-status-warning-subtle)',
                    borderColor: 'var(--color-status-warning)',
                    color: 'var(--color-status-warning-text)',
                  }}
                >
                  Nếu khách đã chuyển khoản cho mã <span className="font-mono">{orderCode}</span>,
                  hãy chọn <strong>Giữ giỏ cũ</strong> để hoàn tất đơn trước.
                </p>
              )}
            </>
          )}

          {errorMessage && (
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
        </div>

        <div
          className="px-5 py-3.5 border-t flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-2 shrink-0"
          style={{
            backgroundColor: 'var(--color-surface-subtle)',
            borderColor: 'var(--color-border-subtle)',
          }}
        >
          <button
            ref={keepBtnRef}
            type="button"
            disabled={busy}
            onClick={onKeepCurrent}
            className="min-h-[44px] px-4 rounded-xl border text-[14px] font-semibold cursor-pointer disabled:opacity-50"
            style={{
              backgroundColor: 'var(--color-surface-card)',
              borderColor: 'var(--color-border-strong)',
            }}
          >
            {keepLabel}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={onConfirmDiscard}
            className="min-h-[48px] px-5 rounded-xl text-[14px] font-bold cursor-pointer disabled:opacity-50"
            style={{
              backgroundColor:
                variant === 'drop_vietqr_to_pay_later'
                  ? 'var(--color-brand-primary)'
                  : 'var(--color-status-danger)',
              color: '#FFFFFF',
            }}
          >
            {busy ? 'Đang tải...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
