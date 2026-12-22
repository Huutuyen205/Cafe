'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  FLOOR_FETCH_TIMEOUT_MS,
  FloorFetchTimeoutError,
  fetchFloorJsonWithTimeout,
} from '@/components/floor/floor-utils';
import { useModalFocus } from '@/components/pos/use-modal-focus';
import { formatDateTimeVn, formatVnd } from '@/modules/orders/pos-utils';
import type { ShiftDetailDto } from '@/modules/shifts/schemas';
import {
  formatReconciliationMoney,
  mapShiftError,
  type ShiftApiErrorBody,
} from '@/modules/shifts/shift-client-rules';
import { ShiftVarianceBadge } from './shift-variance-badge';

export function ShiftDetailModal({
  shiftId,
  onClose,
  onUnauthorized,
  onForbidden,
}: {
  shiftId: string;
  onClose: () => void;
  onUnauthorized: () => void;
  onForbidden: () => void;
}) {
  const [detail, setDetail] = useState<ShiftDetailDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const dialogRef = useRef<HTMLDivElement | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const seqRef = useRef(0);
  const abortRef = useRef<AbortController | null>(null);

  useModalFocus(dialogRef, { initialFocusRef: closeBtnRef });

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const loadDetail = useCallback(async () => {
    const seq = ++seqRef.current;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setLoading(true);
    setError(null);

    try {
      const res = await fetchFloorJsonWithTimeout<{ shift?: ShiftDetailDto } & ShiftApiErrorBody>(
        `/api/v1/shifts/${encodeURIComponent(shiftId)}`,
        {
          credentials: 'include',
          cache: 'no-store',
          signal: controller.signal,
        },
        FLOOR_FETCH_TIMEOUT_MS,
      );
      if (seq !== seqRef.current) return;
      if (!res.ok) {
        if (res.status === 401) {
          onUnauthorized();
          return;
        }
        if (res.status === 403) {
          onForbidden();
          return;
        }
        setError(mapShiftError(res.status, res.data, 'Không tải được chi tiết ca.').message);
        return;
      }
      if (!res.data?.shift) {
        setError('Dữ liệu chi tiết ca trả về không hợp lệ.');
        return;
      }
      setDetail(res.data.shift);
    } catch (err) {
      if (seq !== seqRef.current) return;
      if (err instanceof DOMException && err.name === 'AbortError') return;
      if (err instanceof FloorFetchTimeoutError) {
        setError('Quá thời gian chờ tải chi tiết ca. Vui lòng thử lại.');
        return;
      }
      setError('Mất kết nối máy chủ khi tải chi tiết ca.');
    } finally {
      if (seq === seqRef.current) {
        setLoading(false);
      }
    }
  }, [onForbidden, onUnauthorized, shiftId]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadDetail();
    }, 0);
    return () => {
      window.clearTimeout(timer);
      seqRef.current += 1;
      abortRef.current?.abort();
    };
  }, [loadDetail]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4"
      style={{ backgroundColor: 'var(--color-overlay)' }}
      role="dialog"
      aria-modal="true"
      aria-label="Chi tiết ca làm việc"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        className="w-full sm:max-w-xl max-h-[90vh] flex flex-col rounded-t-2xl sm:rounded-2xl border overflow-hidden"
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
          <div className="min-w-0">
            <h2 className="text-[18px] font-bold">Chi tiết ca làm việc</h2>
            <p
              className="text-[12px] truncate"
              style={{ color: 'var(--color-text-secondary)' }}
            >
              {detail ? `Mở lúc ${formatDateTimeVn(detail.openedAt)}` : loading ? 'Đang tải…' : 'Chưa tải được thông tin ca'}
            </p>
          </div>
          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            aria-label="Đóng chi tiết ca"
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl border text-[18px] font-bold cursor-pointer"
            style={{ borderColor: 'var(--color-border-strong)' }}
          >
            ×
          </button>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto flex-1">
          {loading ? (
            <div className="space-y-3" aria-busy="true">
              <div
                className="h-12 rounded-xl animate-pulse"
                style={{ backgroundColor: 'var(--color-surface-subtle)' }}
              />
              <div
                className="h-28 rounded-xl animate-pulse"
                style={{ backgroundColor: 'var(--color-surface-subtle)' }}
              />
            </div>
          ) : error ? (
            <div
              role="alert"
              className="rounded-xl border p-4 text-[13px] font-semibold space-y-3"
              style={{
                backgroundColor: 'var(--color-status-danger-subtle)',
                borderColor: 'var(--color-status-danger)',
                color: 'var(--color-status-danger-text)',
              }}
            >
              <p>{error}</p>
              <button
                type="button"
                onClick={() => void loadDetail()}
                className="min-h-[44px] px-4 rounded-xl border text-[13px] font-bold cursor-pointer"
                style={{
                  backgroundColor: 'var(--color-surface-card)',
                  borderColor: 'var(--color-status-danger)',
                }}
              >
                Tải lại
              </button>
            </div>
          ) : detail ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span
                  className="inline-flex items-center rounded-full px-3 py-1 text-[12px] font-bold"
                  style={
                    detail.status === 'OPEN'
                      ? {
                          backgroundColor: 'var(--color-status-success-subtle)',
                          color: 'var(--color-status-success-text)',
                        }
                      : {
                          backgroundColor: 'var(--color-surface-subtle)',
                          color: 'var(--color-text-primary)',
                        }
                  }
                >
                  {detail.status === 'OPEN' ? 'Ca đang mở' : 'Ca đã đóng'}
                </span>
                <ShiftVarianceBadge variance={detail.variance} size="md" />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[13px]">
                <div
                  className="rounded-xl border p-3"
                  style={{
                    backgroundColor: 'var(--color-bg-canvas)',
                    borderColor: 'var(--color-border-subtle)',
                  }}
                >
                  <div style={{ color: 'var(--color-text-secondary)' }}>Người mở ca</div>
                  <div className="font-bold mt-0.5">{detail.openedByName}</div>
                  <div
                    className="tabular-nums text-[12px]"
                    style={{ color: 'var(--color-text-secondary)' }}
                  >
                    {formatDateTimeVn(detail.openedAt)}
                  </div>
                </div>
                <div
                  className="rounded-xl border p-3"
                  style={{
                    backgroundColor: 'var(--color-bg-canvas)',
                    borderColor: 'var(--color-border-subtle)',
                  }}
                >
                  <div style={{ color: 'var(--color-text-secondary)' }}>Người chốt ca</div>
                  <div className="font-bold mt-0.5">
                    {detail.status === 'OPEN' ? 'Chờ chốt ca' : (detail.closedByName ?? '—')}
                  </div>
                  <div
                    className="tabular-nums text-[12px]"
                    style={{ color: 'var(--color-text-secondary)' }}
                  >
                    {detail.status === 'OPEN' ? '—' : formatDateTimeVn(detail.closedAt)}
                  </div>
                </div>
              </div>

              <div
                className="rounded-xl border divide-y text-[14px]"
                style={{ borderColor: 'var(--color-border-subtle)' }}
              >
                <div className="px-4 py-2.5 flex items-center justify-between gap-2">
                  <span style={{ color: 'var(--color-text-secondary)' }}>Tiền đầu két</span>
                  <span className="font-bold tabular-nums">{formatVnd(detail.openingCash)}</span>
                </div>
                <div className="px-4 py-2.5 flex items-center justify-between gap-2">
                  <span style={{ color: 'var(--color-text-secondary)' }}>Tiền mặt sổ sách</span>
                  <span className="font-bold tabular-nums">
                    {formatReconciliationMoney(detail.expectedCash)}
                  </span>
                </div>
                <div className="px-4 py-2.5 flex items-center justify-between gap-2">
                  <span style={{ color: 'var(--color-text-secondary)' }}>Tiền mặt thực đếm</span>
                  <span className="font-bold tabular-nums">
                    {formatReconciliationMoney(detail.countedCash)}
                  </span>
                </div>
              </div>

              {detail.status === 'CLOSED' && (
                <div className="space-y-1.5">
                  <div className="text-[13px] font-bold">Giải trình chênh lệch</div>
                  {detail.explanation ? (
                    <div
                      className="rounded-xl border p-3 text-[13px] whitespace-pre-wrap break-words"
                      style={{
                        backgroundColor: 'var(--color-bg-canvas)',
                        borderColor: 'var(--color-border-subtle)',
                      }}
                    >
                      {detail.explanation}
                    </div>
                  ) : detail.explanationRequired ? (
                    <div
                      className="rounded-xl border p-3 text-[13px] font-semibold"
                      style={{
                        backgroundColor: 'var(--color-status-warning-subtle)',
                        borderColor: 'var(--color-status-warning)',
                        color: 'var(--color-status-warning-text)',
                      }}
                    >
                      Chưa gửi giải trình (bắt buộc vì chênh lệch &gt; 10.000 đ).
                    </div>
                  ) : (
                    <p className="text-[13px]" style={{ color: 'var(--color-text-secondary)' }}>
                      Không yêu cầu giải trình (chênh lệch trong ngưỡng ±10.000 đ).
                    </p>
                  )}
                </div>
              )}

              {detail.status === 'CLOSED' && (
                <div className="space-y-2">
                  <div className="text-[13px] font-bold">
                    Bàn đang mở bàn giao lúc chốt ({detail.handover.length})
                  </div>
                  {detail.handover.length === 0 ? (
                    <p className="text-[13px]" style={{ color: 'var(--color-text-secondary)' }}>
                      Không có bàn đang mở khi chốt ca này.
                    </p>
                  ) : (
                    <div
                      className="rounded-xl border overflow-x-auto"
                      style={{ borderColor: 'var(--color-border-subtle)' }}
                    >
                      <table className="w-full text-left border-collapse text-[13px]">
                        <thead>
                          <tr
                            className="border-b"
                            style={{
                              backgroundColor: 'var(--color-surface-subtle)',
                              borderColor: 'var(--color-border-subtle)',
                            }}
                          >
                            <th className="px-3 py-2 font-bold">Mã đơn</th>
                            <th className="px-3 py-2 font-bold">Bàn</th>
                            <th className="px-3 py-2 font-bold text-right">Tổng tiền</th>
                          </tr>
                        </thead>
                        <tbody
                          className="divide-y"
                          style={{ borderColor: 'var(--color-border-subtle)' }}
                        >
                          {detail.handover.map((row) => (
                            <tr key={`${row.orderCode}-${row.tableName}`}>
                              <td className="px-3 py-2 font-mono text-[12px]">{row.orderCode}</td>
                              <td className="px-3 py-2 font-bold">{row.tableName}</td>
                              <td className="px-3 py-2 text-right font-bold tabular-nums">
                                {formatVnd(row.total)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}
            </>
          ) : null}
        </div>

        <div
          className="px-5 py-3 border-t flex justify-end shrink-0"
          style={{
            backgroundColor: 'var(--color-surface-subtle)',
            borderColor: 'var(--color-border-subtle)',
          }}
        >
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-5 rounded-xl border text-[14px] font-bold cursor-pointer"
            style={{
              backgroundColor: 'var(--color-surface-card)',
              borderColor: 'var(--color-border-strong)',
            }}
          >
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
}
