'use client';

import { useEffect, useRef } from 'react';
import { formatVnd, type PendingSubmission } from '@/modules/orders/pos-utils';
import type { OrderDto } from '@/modules/orders/schemas';
import { useModalFocus } from './use-modal-focus';

/**
 * Confirmation modal for removing an active discount from an open order (API-24 with discount: null).
 * Does NOT require PIN per HOP-DONG-API API-24 & DAC-TA-MAN-HINH §3.6.
 * Does NOT close on backdrop click.
 */
export function RemoveDiscountModal({
  order,
  submitting,
  uncertainSubmission,
  storageWarning = null,
  errorMessage,
  onConfirmRemove,
  onRetryUncertain,
  onClose,
}: {
  order: OrderDto;
  submitting: boolean;
  uncertainSubmission: PendingSubmission | null;
  storageWarning?: string | null;
  errorMessage: string | null;
  onConfirmRemove: () => void;
  onRetryUncertain: () => void;
  onClose: () => void;
}) {
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const confirmBtnRef = useRef<HTMLButtonElement | null>(null);
  const locked = submitting || uncertainSubmission !== null;

  useModalFocus(dialogRef, { initialFocusRef: confirmBtnRef });

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !locked) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [locked, onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4"
      style={{ backgroundColor: 'var(--color-overlay)' }}
      role="dialog"
      aria-modal="true"
      aria-label="Xác nhận gỡ giảm giá"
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
          <h2 className="text-[17px] font-bold">Gỡ giảm giá khỏi đơn?</h2>
          <button
            type="button"
            disabled={locked}
            onClick={onClose}
            aria-label="Đóng hộp thoại gỡ giảm giá"
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl border text-[18px] font-bold cursor-pointer disabled:opacity-40"
            style={{ borderColor: 'var(--color-border-strong)' }}
          >
            ×
          </button>
        </div>

        <div className="p-5 space-y-3 text-[14px] overflow-y-auto flex-1">
          <p>
            Gỡ mức giảm{' '}
            <strong className="tabular-nums">-{formatVnd(order.discountAmount)}</strong>
            {order.discountType === 'PERCENT' && order.discountValue !== null
              ? ` (${order.discountValue}%)`
              : ''}{' '}
            khỏi đơn <span className="font-mono font-bold">{order.code}</span>?
          </p>
          <div
            className="rounded-xl border p-3 text-[13px] space-y-1 tabular-nums"
            style={{
              backgroundColor: 'var(--color-surface-subtle)',
              borderColor: 'var(--color-border-subtle)',
            }}
          >
            <div className="flex justify-between">
              <span style={{ color: 'var(--color-text-secondary)' }}>Tổng hiện tại</span>
              <span className="font-semibold">{formatVnd(order.total)}</span>
            </div>
            <div className="flex justify-between font-bold">
              <span>Tổng sau khi gỡ giảm giá</span>
              <span>{formatVnd(order.subtotal)}</span>
            </div>
          </div>
          <p className="text-[12px]" style={{ color: 'var(--color-text-secondary)' }}>
            Gỡ giảm giá không cần nhập mã PIN duyệt.
          </p>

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
              className="rounded-xl border p-3 text-[13px] font-semibold"
              style={{
                backgroundColor: 'var(--color-status-danger-subtle)',
                borderColor: 'var(--color-status-danger)',
                color: 'var(--color-status-danger-text)',
              }}
            >
              Chưa rõ kết quả lần gỡ giảm giá trước — bấm <strong>Gửi lại cùng khóa</strong> để hoàn tất an toàn.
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
        </div>

        <div
          className="px-5 py-3.5 border-t flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-2 shrink-0"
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
            <button
              type="button"
              disabled={submitting}
              onClick={onRetryUncertain}
              className="min-h-[48px] px-5 rounded-xl text-[14px] font-bold cursor-pointer disabled:opacity-60"
              style={{
                backgroundColor: 'var(--color-status-danger)',
                color: '#FFFFFF',
              }}
            >
              {submitting ? 'Đang gửi lại...' : 'Gửi lại cùng khóa'}
            </button>
          ) : (
            <button
              ref={confirmBtnRef}
              type="button"
              disabled={submitting}
              onClick={onConfirmRemove}
              className="min-h-[48px] px-5 rounded-xl text-[14px] font-bold cursor-pointer disabled:opacity-60"
              style={{
                backgroundColor: 'var(--color-brand-primary)',
                color: 'var(--color-brand-primary-fg)',
              }}
            >
              {submitting ? 'Đang gỡ...' : 'Xác nhận gỡ giảm giá'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
