'use client';

import { useEffect, useRef } from 'react';
import { useModalFocus } from '@/components/pos/use-modal-focus';
import type { PendingSubmission } from '@/modules/orders/pos-utils';
import {
  describePendingShiftCommand,
  type PendingShiftCommand,
} from '@/modules/shifts/shift-client-rules';

export function LogoutWarningModal({
  pendingSubmission = null,
  pendingShiftCommand = null,
  isOnPos = false,
  isOnShift = false,
  loggingOut,
  onReturnToPos,
  onReturnToShift,
  onConfirmForceLogout,
  onClose,
}: {
  pendingSubmission?: PendingSubmission | null;
  pendingShiftCommand?: PendingShiftCommand | null;
  isOnPos?: boolean;
  isOnShift?: boolean;
  loggingOut: boolean;
  onReturnToPos?: () => void;
  onReturnToShift?: () => void;
  onConfirmForceLogout: () => void;
  onClose: () => void;
}) {
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const safeButtonRef = useRef<HTMLButtonElement | null>(null);

  useModalFocus(dialogRef, { initialFocusRef: safeButtonRef });

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !loggingOut) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [loggingOut, onClose]);

  const hasPos = pendingSubmission !== null;
  const hasShift = pendingShiftCommand !== null;
  const shiftDesc = pendingShiftCommand
    ? describePendingShiftCommand(pendingShiftCommand)
    : null;

  const heading =
    hasPos && hasShift
      ? 'Còn giao dịch POS và lệnh ca chưa rõ kết quả'
      : hasPos
        ? 'Còn giao dịch POS chưa rõ kết quả'
        : 'Còn lệnh ca chưa rõ kết quả';

  const forceLogoutLabel =
    hasPos && hasShift
      ? 'Vẫn đăng xuất và xóa tất cả'
      : hasPos
        ? 'Vẫn đăng xuất và xóa nháp'
        : 'Vẫn đăng xuất và xóa khóa chờ';

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4"
      style={{ backgroundColor: 'var(--color-overlay)' }}
      role="dialog"
      aria-modal="true"
      aria-label="Cảnh báo đăng xuất khi còn thao tác chưa rõ kết quả"
    >
      <div
        ref={dialogRef}
        className="w-full sm:max-w-lg max-h-[90vh] flex flex-col rounded-t-2xl sm:rounded-2xl border overflow-hidden"
        style={{
          backgroundColor: 'var(--color-surface-card)',
          borderColor: 'var(--color-status-danger)',
          boxShadow: 'var(--shadow-modal)',
          color: 'var(--color-text-primary)',
        }}
      >
        <div
          className="px-5 py-4 border-b flex items-center justify-between gap-3 shrink-0"
          style={{
            backgroundColor: 'var(--color-status-danger-subtle)',
            borderColor: 'var(--color-status-danger)',
            color: 'var(--color-status-danger-text)',
          }}
        >
          <h2 className="text-[17px] font-bold">{heading}</h2>
          <button
            type="button"
            disabled={loggingOut}
            onClick={onClose}
            aria-label="Đóng cảnh báo đăng xuất"
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl border text-[18px] font-bold cursor-pointer disabled:opacity-40"
            style={{
              backgroundColor: 'var(--color-surface-card)',
              borderColor: 'var(--color-status-danger)',
            }}
          >
            ×
          </button>
        </div>

        <div className="p-5 space-y-4 text-[14px] overflow-y-auto flex-1">
          {pendingSubmission && (
            <div className="space-y-2.5">
              {hasShift && (
                <p className="text-[12px] font-extrabold uppercase tracking-wide" style={{ color: 'var(--color-status-danger-text)' }}>
                  1. Giao dịch POS chưa rõ kết quả
                </p>
              )}
              <p className="font-semibold">
                Đang có một lần gửi đơn hoặc thu tiền chưa nhận được phản hồi từ máy chủ
                {pendingSubmission.orderCode ? ` (mã ${pendingSubmission.orderCode})` : ''}.
              </p>
              <p style={{ color: 'var(--color-text-secondary)' }}>
                Bạn nên quay lại POS và bấm <strong>Gửi lại cùng khóa</strong> trước để tránh tạo
                trùng đơn hoặc mất dữ liệu giỏ hàng. Nếu đăng xuất ngay lúc này, khóa gửi lại và giỏ
                hàng tạm trên thiết bị này sẽ bị xóa.
              </p>
              {pendingSubmission.hasVietQr && (
                <p
                  className="rounded-xl border p-3 text-[13px] font-bold"
                  style={{
                    backgroundColor: 'var(--color-status-warning-subtle)',
                    borderColor: 'var(--color-status-warning)',
                    color: 'var(--color-status-warning-text)',
                  }}
                >
                  Lưu ý VietQR trả trước: vui lòng kiểm tra tài khoản ngân hàng xem đã nhận chuyển
                  khoản trước khi đăng xuất hoặc thu lại.
                </p>
              )}
            </div>
          )}

          {pendingShiftCommand && shiftDesc && (
            <div
              className={hasPos ? 'space-y-2.5 pt-3 border-t' : 'space-y-2.5'}
              style={hasPos ? { borderColor: 'var(--color-border-subtle)' } : undefined}
            >
              {hasPos && (
                <p className="text-[12px] font-extrabold uppercase tracking-wide" style={{ color: 'var(--color-status-danger-text)' }}>
                  2. Lệnh ca làm việc chưa rõ kết quả
                </p>
              )}
              <p className="font-semibold">
                Đang có <strong>{shiftDesc.summary}</strong> chưa nhận được phản hồi từ máy chủ.
              </p>
              <p style={{ color: 'var(--color-text-secondary)' }}>
                Bạn nên quay lại màn hình <strong>Ca làm việc</strong> và bấm{' '}
                <strong>Gửi lại cùng khóa</strong> trước
                {pendingShiftCommand.kind === 'close'
                  ? ' để nhận đúng biên bản chốt ca mù'
                  : ' để xác nhận kết quả mà không gửi lặp'}
                . Nếu đăng xuất ngay lúc này, khóa gửi lại lệnh ca trên thiết bị này sẽ bị xóa.
              </p>
            </div>
          )}
        </div>

        <div
          className="px-5 py-3.5 border-t flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center justify-end gap-2 shrink-0"
          style={{
            backgroundColor: 'var(--color-surface-subtle)',
            borderColor: 'var(--color-border-subtle)',
          }}
        >
          <button
            type="button"
            disabled={loggingOut}
            onClick={onConfirmForceLogout}
            className="min-h-[44px] px-4 rounded-xl border text-[13px] font-bold cursor-pointer disabled:opacity-50"
            style={{
              backgroundColor: 'var(--color-surface-card)',
              borderColor: 'var(--color-status-danger)',
              color: 'var(--color-status-danger-text)',
            }}
          >
            {loggingOut ? 'Đang đăng xuất...' : forceLogoutLabel}
          </button>

          {hasPos && onReturnToPos && (
            <button
              ref={!hasShift ? safeButtonRef : undefined}
              type="button"
              disabled={loggingOut}
              onClick={onReturnToPos}
              className="min-h-[48px] px-4 rounded-xl text-[14px] font-bold cursor-pointer disabled:opacity-50"
              style={{
                backgroundColor: 'var(--color-brand-primary)',
                color: 'var(--color-brand-primary-fg)',
              }}
            >
              {isOnPos ? 'Ở lại gửi lại đơn' : 'Về POS gửi lại đơn'}
            </button>
          )}

          {hasShift && onReturnToShift && (
            <button
              ref={safeButtonRef}
              type="button"
              disabled={loggingOut}
              onClick={onReturnToShift}
              className="min-h-[48px] px-4 rounded-xl text-[14px] font-bold cursor-pointer disabled:opacity-50"
              style={
                hasPos
                  ? {
                      backgroundColor: 'var(--color-brand-accent)',
                      color: '#FFFFFF',
                    }
                  : {
                      backgroundColor: 'var(--color-brand-primary)',
                      color: 'var(--color-brand-primary-fg)',
                    }
              }
            >
              {isOnShift ? 'Ở lại gửi lại lệnh ca' : 'Về màn hình Ca gửi lại'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
