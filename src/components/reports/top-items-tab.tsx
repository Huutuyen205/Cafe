'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  FLOOR_FETCH_TIMEOUT_MS,
  FloorFetchTimeoutError,
  fetchFloorJsonWithTimeout,
} from '@/components/floor/floor-utils';
import type { TopItemsDto } from '@/modules/reports/schemas';
import {
  formatReportCount,
  formatReportVnd,
  mapReportError,
  type ReportApiErrorBody,
} from '@/modules/reports/report-client-rules';

export function TopItemsTab({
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
  const [items, setItems] = useState<TopItemsDto['items']>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const seqRef = useRef(0);
  const abortRef = useRef<AbortController | null>(null);

  const loadTopItems = useCallback(async () => {
    const seq = ++seqRef.current;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setLoading(true);
    setError(null);

    try {
      const params = new URLSearchParams({ from, to });
      const res = await fetchFloorJsonWithTimeout<TopItemsDto & ReportApiErrorBody>(
        `/api/v1/reports/top-items?${params.toString()}`,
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
        setError(mapReportError(res.status, res.data, 'Không tải được món bán chạy.').message);
        return;
      }
      if (!res.data || !Array.isArray(res.data.items)) {
        setError('Dữ liệu món bán chạy trả về không hợp lệ.');
        return;
      }
      setItems(res.data.items);
    } catch (err) {
      if (seq !== seqRef.current) return;
      if (err instanceof DOMException && err.name === 'AbortError') return;
      if (err instanceof FloorFetchTimeoutError) {
        setError('Quá thời gian chờ tải món bán chạy. Vui lòng thử lại.');
        return;
      }
      setError('Mất kết nối máy chủ khi tải món bán chạy.');
    } finally {
      if (seq === seqRef.current) {
        setLoading(false);
      }
    }
  }, [from, onForbidden, onUnauthorized, to]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadTopItems();
    }, 0);
    return () => {
      window.clearTimeout(timer);
      seqRef.current += 1;
      abortRef.current?.abort();
    };
  }, [loadTopItems]);

  if (loading) {
    return (
      <div className="space-y-2.5" aria-busy="true" aria-label="Đang tải món bán chạy">
        {Array.from({ length: 6 }, (_, idx) => (
          <div
            key={idx}
            className="h-14 rounded-2xl border animate-pulse"
            style={{
              backgroundColor: 'var(--color-surface-subtle)',
              borderColor: 'var(--color-border-subtle)',
            }}
          />
        ))}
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
          onClick={() => void loadTopItems()}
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

  return (
    <div className="space-y-4">
      <p
        className="rounded-xl border px-4 py-2.5 text-[13px]"
        style={{
          backgroundColor: 'var(--color-surface-subtle)',
          borderColor: 'var(--color-border-subtle)',
          color: 'var(--color-text-secondary)',
        }}
      >
        Xếp hạng theo số lượng bán thực tế (đã loại món hủy). Doanh thu từng món tính{' '}
        <strong>trước giảm giá</strong> (E04-REQ-06).
      </p>

      {items.length === 0 ? (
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
        <div
          className="rounded-2xl border overflow-x-auto"
          style={{
            backgroundColor: 'var(--color-surface-card)',
            borderColor: 'var(--color-border-subtle)',
          }}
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
                <th className="px-4 py-3 font-bold w-16">STT</th>
                <th className="px-4 py-3 font-bold">Tên món</th>
                <th className="px-4 py-3 font-bold text-right">Số lượng</th>
                <th className="px-4 py-3 font-bold text-right">Doanh thu trước giảm giá</th>
              </tr>
            </thead>
            <tbody className="divide-y" style={{ borderColor: 'var(--color-border-subtle)' }}>
              {items.map((item, idx) => (
                <tr key={item.menuItemId}>
                  <td className="px-4 py-3 font-bold tabular-nums">{idx + 1}</td>
                  <td className="px-4 py-3 font-bold">{item.name}</td>
                  <td className="px-4 py-3 text-right font-bold tabular-nums">
                    {formatReportCount(item.quantity)}
                  </td>
                  <td className="px-4 py-3 text-right font-bold tabular-nums">
                    {formatReportVnd(item.revenue)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
