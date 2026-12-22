'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  FLOOR_FETCH_TIMEOUT_MS,
  FloorFetchTimeoutError,
  fetchFloorJsonWithTimeout,
} from '@/components/floor/floor-utils';
import { ShiftDetailModal } from '@/components/shift/shift-detail-modal';
import { formatDateTimeVn } from '@/modules/orders/pos-utils';
import type { RevenueDto } from '@/modules/reports/schemas';
import {
  formatAverageOrderValue,
  formatIsoDateVn,
  formatPaymentShare,
  formatReportCount,
  formatReportVnd,
  getPaymentMethodLabel,
  mapReportError,
  type ReportApiErrorBody,
} from '@/modules/reports/report-client-rules';

export function RevenueTab({
  from,
  to,
  onUnauthorized,
  onForbidden,
}: {
  from: string;
  to: string;
  onUnauthorized: () => void;
  onForbidden: () => void;
}) {
  const [data, setData] = useState<RevenueDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedShiftId, setSelectedShiftId] = useState<string | null>(null);

  const seqRef = useRef(0);
  const abortRef = useRef<AbortController | null>(null);

  const loadRevenue = useCallback(async () => {
    const seq = ++seqRef.current;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setLoading(true);
    setError(null);

    try {
      const params = new URLSearchParams({ from, to });
      const res = await fetchFloorJsonWithTimeout<RevenueDto & ReportApiErrorBody>(
        `/api/v1/reports/revenue?${params.toString()}`,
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
        setError(mapReportError(res.status, res.data, 'Không tải được báo cáo doanh thu.').message);
        return;
      }
      if (!res.data || typeof res.data.total !== 'number') {
        setError('Dữ liệu báo cáo doanh thu trả về không hợp lệ.');
        return;
      }
      setData(res.data);
    } catch (err) {
      if (seq !== seqRef.current) return;
      if (err instanceof DOMException && err.name === 'AbortError') return;
      if (err instanceof FloorFetchTimeoutError) {
        setError('Quá thời gian chờ tải báo cáo doanh thu. Vui lòng thử lại.');
        return;
      }
      setError('Mất kết nối máy chủ khi tải báo cáo doanh thu.');
    } finally {
      if (seq === seqRef.current) {
        setLoading(false);
      }
    }
  }, [from, onForbidden, onUnauthorized, to]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadRevenue();
    }, 0);
    return () => {
      window.clearTimeout(timer);
      seqRef.current += 1;
      abortRef.current?.abort();
    };
  }, [loadRevenue]);

  const methodTotal = useMemo(() => {
    if (!data) return 0;
    return data.byMethod.reduce((sum, m) => sum + m.amount, 0);
  }, [data]);

  if (loading) {
    return (
      <div className="space-y-4" aria-busy="true" aria-label="Đang tải báo cáo doanh thu">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {Array.from({ length: 4 }, (_, idx) => (
            <div
              key={idx}
              className="h-24 rounded-2xl border animate-pulse"
              style={{
                backgroundColor: 'var(--color-surface-subtle)',
                borderColor: 'var(--color-border-subtle)',
              }}
            />
          ))}
        </div>
        <div
          className="h-48 rounded-2xl border animate-pulse"
          style={{
            backgroundColor: 'var(--color-surface-subtle)',
            borderColor: 'var(--color-border-subtle)',
          }}
        />
      </div>
    );
  }

  if (error) {
    return (
      <div
        role="alert"
        className="rounded-2xl border p-4 text-[13px] font-semibold flex flex-wrap items-center justify-between gap-3"
        style={{
          backgroundColor: 'var(--color-status-danger-subtle)',
          borderColor: 'var(--color-status-danger)',
          color: 'var(--color-status-danger-text)',
        }}
      >
        <span>{error}</span>
        <button
          type="button"
          onClick={() => void loadRevenue()}
          className="min-h-[44px] px-4 rounded-xl border text-[13px] font-bold cursor-pointer"
          style={{
            backgroundColor: 'var(--color-surface-card)',
            borderColor: 'var(--color-status-danger)',
          }}
        >
          Tải lại
        </button>
      </div>
    );
  }

  if (!data) return null;

  return (
    <div className="space-y-5">
      {/* 4 KPI cards */}
      <section aria-label="Tổng quan doanh thu" className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div
          className="rounded-2xl border p-4 space-y-1"
          style={{
            backgroundColor: 'var(--color-surface-card)',
            borderColor: 'var(--color-border-subtle)',
          }}
        >
          <div className="text-[12px] font-semibold" style={{ color: 'var(--color-text-secondary)' }}>
            Tổng doanh thu
          </div>
          <div className="text-[20px] sm:text-[22px] font-extrabold tabular-nums">
            {formatReportVnd(data.total)}
          </div>
        </div>

        <div
          className="rounded-2xl border p-4 space-y-1"
          style={{
            backgroundColor: 'var(--color-surface-card)',
            borderColor: 'var(--color-border-subtle)',
          }}
        >
          <div className="text-[12px] font-semibold" style={{ color: 'var(--color-text-secondary)' }}>
            Số đơn đã thu
          </div>
          <div className="text-[20px] sm:text-[22px] font-extrabold tabular-nums">
            {formatReportCount(data.orderCount)}
          </div>
        </div>

        <div
          className="rounded-2xl border p-4 space-y-1"
          style={{
            backgroundColor: 'var(--color-surface-card)',
            borderColor: 'var(--color-border-subtle)',
          }}
        >
          <div className="text-[12px] font-semibold" style={{ color: 'var(--color-text-secondary)' }}>
            Tổng giảm giá
          </div>
          <div className="text-[20px] sm:text-[22px] font-extrabold tabular-nums">
            {formatReportVnd(data.discountTotal)}
          </div>
        </div>

        <div
          className="rounded-2xl border p-4 space-y-1"
          style={{
            backgroundColor: 'var(--color-surface-card)',
            borderColor: 'var(--color-border-subtle)',
          }}
        >
          <div className="text-[12px] font-semibold" style={{ color: 'var(--color-text-secondary)' }}>
            Trung bình / đơn
          </div>
          <div className="text-[20px] sm:text-[22px] font-extrabold tabular-nums">
            {formatAverageOrderValue(data.total, data.orderCount)}
          </div>
        </div>
      </section>

      {data.orderCount === 0 ? (
        <div
          className="rounded-2xl border p-8 text-center text-[14px]"
          style={{
            backgroundColor: 'var(--color-surface-card)',
            borderColor: 'var(--color-border-subtle)',
            color: 'var(--color-text-secondary)',
          }}
        >
          Chưa có đơn hàng đã thanh toán trong khoảng thời gian đã chọn.
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* By Payment Method */}
            <section
              aria-label="Doanh thu theo phương thức thanh toán"
              className="rounded-2xl border overflow-hidden"
              style={{
                backgroundColor: 'var(--color-surface-card)',
                borderColor: 'var(--color-border-subtle)',
              }}
            >
              <div
                className="px-4 py-3 border-b"
                style={{
                  backgroundColor: 'var(--color-surface-subtle)',
                  borderColor: 'var(--color-border-subtle)',
                }}
              >
                <h2 className="text-[16px] font-bold">Theo phương thức thanh toán</h2>
              </div>
              {data.byMethod.length === 0 ? (
                <p
                  className="p-4 text-[13px]"
                  style={{ color: 'var(--color-text-secondary)' }}
                >
                  Không có khoản thu tiền trong kỳ (các đơn đều 0 đ sau giảm giá).
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-[13px]">
                    <thead>
                      <tr
                        className="border-b"
                        style={{ borderColor: 'var(--color-border-subtle)' }}
                      >
                        <th className="px-4 py-2.5 font-bold">Phương thức</th>
                        <th className="px-4 py-2.5 font-bold text-right">Số lượt</th>
                        <th className="px-4 py-2.5 font-bold text-right">Số tiền</th>
                        <th className="px-4 py-2.5 font-bold text-right">Tỷ trọng</th>
                      </tr>
                    </thead>
                    <tbody
                      className="divide-y"
                      style={{ borderColor: 'var(--color-border-subtle)' }}
                    >
                      {data.byMethod.map((row) => {
                        const pctWidth =
                          methodTotal > 0 ? Math.min(100, (row.amount / methodTotal) * 100) : 0;
                        return (
                          <tr key={row.method}>
                            <td className="px-4 py-3">
                              <div className="font-bold">{getPaymentMethodLabel(row.method)}</div>
                              <div
                                className="mt-1 h-1.5 w-full rounded-full overflow-hidden"
                                style={{ backgroundColor: 'var(--color-surface-subtle)' }}
                                aria-hidden="true"
                              >
                                <div
                                  className="h-full rounded-full"
                                  style={{
                                    width: `${pctWidth}%`,
                                    backgroundColor: 'var(--color-brand-accent)',
                                  }}
                                />
                              </div>
                            </td>
                            <td className="px-4 py-3 text-right tabular-nums">
                              {formatReportCount(row.count)}
                            </td>
                            <td className="px-4 py-3 text-right font-bold tabular-nums">
                              {formatReportVnd(row.amount)}
                            </td>
                            <td className="px-4 py-3 text-right font-semibold tabular-nums">
                              {formatPaymentShare(row.amount, methodTotal)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            {/* By Day */}
            <section
              aria-label="Doanh thu theo ngày"
              className="rounded-2xl border overflow-hidden"
              style={{
                backgroundColor: 'var(--color-surface-card)',
                borderColor: 'var(--color-border-subtle)',
              }}
            >
              <div
                className="px-4 py-3 border-b"
                style={{
                  backgroundColor: 'var(--color-surface-subtle)',
                  borderColor: 'var(--color-border-subtle)',
                }}
              >
                <h2 className="text-[16px] font-bold">Theo ngày</h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-[13px]">
                  <thead>
                    <tr
                      className="border-b"
                      style={{ borderColor: 'var(--color-border-subtle)' }}
                    >
                      <th className="px-4 py-2.5 font-bold">Ngày</th>
                      <th className="px-4 py-2.5 font-bold text-right">Số đơn</th>
                      <th className="px-4 py-2.5 font-bold text-right">Doanh thu</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y" style={{ borderColor: 'var(--color-border-subtle)' }}>
                    {data.byDay.map((row) => (
                      <tr key={row.date}>
                        <td className="px-4 py-3 font-semibold tabular-nums">
                          {formatIsoDateVn(row.date)}
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums">
                          {formatReportCount(row.orderCount)}
                        </td>
                        <td className="px-4 py-3 text-right font-bold tabular-nums">
                          {formatReportVnd(row.total)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </div>

          {/* By Shift */}
          <section
            aria-label="Doanh thu theo ca làm việc"
            className="rounded-2xl border overflow-hidden"
            style={{
              backgroundColor: 'var(--color-surface-card)',
              borderColor: 'var(--color-border-subtle)',
            }}
          >
            <div
              className="px-4 py-3 border-b flex flex-wrap items-center justify-between gap-2"
              style={{
                backgroundColor: 'var(--color-surface-subtle)',
                borderColor: 'var(--color-border-subtle)',
              }}
            >
              <h2 className="text-[16px] font-bold">Theo ca làm việc ({data.byShift.length})</h2>
              <span className="text-[12px]" style={{ color: 'var(--color-text-secondary)' }}>
                Bấm vào một ca để xem đối soát và giải trình
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-[13px]">
                <thead>
                  <tr
                    className="border-b"
                    style={{ borderColor: 'var(--color-border-subtle)' }}
                  >
                    <th className="px-4 py-2.5 font-bold">Người mở ca</th>
                    <th className="px-4 py-2.5 font-bold">Giờ mở ca</th>
                    <th className="px-4 py-2.5 font-bold">Giờ chốt ca</th>
                    <th className="px-4 py-2.5 font-bold text-right">Số đơn</th>
                    <th className="px-4 py-2.5 font-bold text-right">Doanh thu</th>
                    <th className="px-4 py-2.5 font-bold text-right">Chi tiết</th>
                  </tr>
                </thead>
                <tbody className="divide-y" style={{ borderColor: 'var(--color-border-subtle)' }}>
                  {data.byShift.map((shift) => (
                    <tr key={shift.shiftId}>
                      <td className="px-4 py-3 font-bold">{shift.openedByName}</td>
                      <td className="px-4 py-3 tabular-nums">
                        {formatDateTimeVn(shift.openedAt)}
                      </td>
                      <td className="px-4 py-3 tabular-nums">
                        {shift.closedAt ? (
                          formatDateTimeVn(shift.closedAt)
                        ) : (
                          <span
                            className="inline-flex items-center rounded-full px-2.5 py-0.5 text-[12px] font-bold"
                            style={{
                              backgroundColor: 'var(--color-status-success-subtle)',
                              color: 'var(--color-status-success-text)',
                            }}
                          >
                            Ca đang mở
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums">
                        {formatReportCount(shift.orderCount)}
                      </td>
                      <td className="px-4 py-3 text-right font-bold tabular-nums">
                        {formatReportVnd(shift.total)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => setSelectedShiftId(shift.shiftId)}
                          className="min-h-[44px] px-3.5 rounded-xl border text-[13px] font-bold cursor-pointer"
                          style={{
                            backgroundColor: 'var(--color-surface-subtle)',
                            borderColor: 'var(--color-border-strong)',
                          }}
                        >
                          Xem ca
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}

      {selectedShiftId && (
        <ShiftDetailModal
          shiftId={selectedShiftId}
          onClose={() => setSelectedShiftId(null)}
          onUnauthorized={onUnauthorized}
          onForbidden={onForbidden}
        />
      )}
    </div>
  );
}
