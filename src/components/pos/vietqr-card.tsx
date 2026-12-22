'use client';

import { useMemo } from 'react';
import { formatVnd } from '@/modules/orders/pos-utils';
import type { StoreDto } from '@/modules/store/schemas';
import { qrMatrixToSvgPath } from '@/modules/store/qr-encoder';
import { generateVietQr, isValidVietQrConfig } from '@/modules/store/vietqr';

export function VietQrCard({
  store,
  amount,
  orderCode,
  reservingCode,
  reserveError,
  onRetryReserve,
  isPayFirst = false,
}: {
  store: StoreDto | null;
  amount: number;
  orderCode: string | null;
  reservingCode: boolean;
  reserveError: string | null;
  onRetryReserve?: () => void;
  isPayFirst?: boolean;
}) {
  const config = store?.vietQr ?? null;
  const configValid = isValidVietQrConfig(config);

  const qrData = useMemo(() => {
    if (!configValid || !config || !orderCode || !Number.isSafeInteger(amount) || amount <= 0) {
      return null;
    }
    try {
      const { payload, matrix } = generateVietQr({
        bankBin: config.bankBin,
        accountNo: config.accountNo,
        accountName: config.accountName,
        amount,
        orderCode,
      });
      const svg = qrMatrixToSvgPath(matrix, 4);
      return { payload, svg, error: null as string | null };
    } catch (err) {
      return {
        payload: null,
        svg: null,
        error: err instanceof Error ? err.message : 'Không tạo được mã VietQR.',
      };
    }
  }, [amount, config, configValid, orderCode]);

  if (!configValid || !config) {
    return (
      <div
        role="alert"
        className="rounded-xl border p-4 text-[13px] font-semibold space-y-1"
        style={{
          backgroundColor: 'var(--color-status-danger-subtle)',
          borderColor: 'var(--color-status-danger)',
          color: 'var(--color-status-danger-text)',
        }}
      >
        <p className="font-bold">Chưa cấu hình tài khoản ngân hàng VietQR cho quán.</p>
        <p className="font-normal">
          Không thể tạo mã chuyển khoản. Vui lòng thu bằng Tiền mặt hoặc Thẻ, hoặc cấu hình biến môi
          trường VietQR trước khi dùng.
        </p>
      </div>
    );
  }

  if (reservingCode) {
    return (
      <div
        className="rounded-xl border p-4 text-center space-y-2"
        style={{
          backgroundColor: 'var(--color-surface-subtle)',
          borderColor: 'var(--color-border-subtle)',
        }}
      >
        <div
          className="mx-auto w-[180px] h-[180px] rounded-xl animate-pulse"
          style={{ backgroundColor: 'var(--color-surface-disabled)' }}
        />
        <p className="text-[13px] font-semibold" style={{ color: 'var(--color-text-secondary)' }}>
          Đang giữ mã đơn hàng cho VietQR...
        </p>
      </div>
    );
  }

  if (reserveError) {
    return (
      <div
        role="alert"
        className="rounded-xl border p-4 text-[13px] font-semibold space-y-3"
        style={{
          backgroundColor: 'var(--color-status-danger-subtle)',
          borderColor: 'var(--color-status-danger)',
          color: 'var(--color-status-danger-text)',
        }}
      >
        <p>{reserveError}</p>
        {onRetryReserve && (
          <button
            type="button"
            onClick={onRetryReserve}
            className="min-h-[44px] px-4 rounded-xl border text-[13px] font-bold cursor-pointer"
            style={{
              backgroundColor: 'var(--color-surface-card)',
              borderColor: 'var(--color-status-danger)',
            }}
          >
            Lấy mã đơn VietQR lại
          </button>
        )}
      </div>
    );
  }

  if (!orderCode || amount <= 0) {
    return (
      <div
        className="rounded-xl border p-4 text-[13px]"
        style={{
          backgroundColor: 'var(--color-surface-subtle)',
          borderColor: 'var(--color-border-subtle)',
          color: 'var(--color-text-secondary)',
        }}
      >
        Nhập số tiền VietQR lớn hơn 0 đ để tạo mã chuyển khoản.
      </div>
    );
  }

  if (!qrData || qrData.error || !qrData.svg || !qrData.payload) {
    return (
      <div
        role="alert"
        className="rounded-xl border p-4 text-[13px] font-semibold"
        style={{
          backgroundColor: 'var(--color-status-danger-subtle)',
          borderColor: 'var(--color-status-danger)',
          color: 'var(--color-status-danger-text)',
        }}
      >
        {qrData?.error ?? 'Không tạo được mã VietQR hợp lệ.'}
      </div>
    );
  }

  return (
    <div
      className="rounded-xl border p-4 space-y-3"
      style={{
        backgroundColor: 'var(--color-surface-card)',
        borderColor: 'var(--color-border-strong)',
      }}
    >
      <div className="flex flex-col sm:flex-row items-center gap-4">
        <div
          className="p-2 rounded-xl border shrink-0 bg-white"
          style={{ borderColor: 'var(--color-border-subtle)' }}
        >
          <svg
            viewBox={`0 0 ${qrData.svg.viewBoxSize} ${qrData.svg.viewBoxSize}`}
            width={184}
            height={184}
            role="img"
            aria-label={`Mã VietQR cho đơn ${orderCode} số tiền ${formatVnd(amount)}`}
            shapeRendering="crispEdges"
            data-vietqr-payload={qrData.payload}
          >
            <rect width={qrData.svg.viewBoxSize} height={qrData.svg.viewBoxSize} fill="#FFFFFF" />
            <path d={qrData.svg.pathData} fill="#000000" />
          </svg>
        </div>

        <div className="w-full min-w-0 space-y-1.5 text-[13px]">
          <div className="text-[12px] font-bold uppercase tracking-wide" style={{ color: 'var(--color-brand-accent-text)' }}>
            Chuyển khoản VietQR
          </div>
          <div className="text-[18px] font-bold tabular-nums">{formatVnd(amount)}</div>
          <div className="space-y-0.5" style={{ color: 'var(--color-text-secondary)' }}>
            <div>
              Chủ TK: <span className="font-semibold" style={{ color: 'var(--color-text-primary)' }}>{config.accountName}</span>
            </div>
            <div>
              Số TK:{' '}
              <span className="font-mono font-semibold" style={{ color: 'var(--color-text-primary)' }}>
                {config.accountNo}
              </span>{' '}
              (BIN: <span className="font-mono">{config.bankBin}</span>)
            </div>
            <div>
              Nội dung:{' '}
              <span
                className="font-mono font-bold px-1.5 py-0.5 rounded"
                style={{
                  backgroundColor: 'var(--color-brand-accent-subtle)',
                  color: 'var(--color-brand-accent-text)',
                }}
              >
                {orderCode}
              </span>
            </div>
          </div>
        </div>
      </div>

      <p
        className="text-[12px] rounded-lg px-3 py-2"
        style={{
          backgroundColor: 'var(--color-status-warning-subtle)',
          color: 'var(--color-status-warning-text)',
        }}
      >
        {isPayFirst
          ? 'Kiểm tra chắc chắn tài khoản quán đã nhận đủ tiền theo mã đơn trước khi bấm Xác nhận thu tiền.'
          : 'Kiểm tra tiền đã vào tài khoản quán rồi bấm Xác nhận thu tiền.'}
      </p>
    </div>
  );
}
