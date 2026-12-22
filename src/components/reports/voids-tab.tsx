'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  FLOOR_FETCH_TIMEOUT_MS,
  FloorFetchTimeoutError,
  fetchFloorJsonWithTimeout,
} from '@/components/floor/floor-utils';
import { formatDateTimeVn } from '@/modules/orders/pos-utils';
import type { VoidsDto } from '@/modules/reports/schemas';
import {
  formatReportVnd,
  formatVoidItemDisplay,
  formatVoidKindLabel,
  formatVoidTableDisplay,
  mapReportError,
  type ReportApiErrorBody,
} from '@/modules/reports/report-client-rules';

export function VoidsTab({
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
  const [items, setItems] = useState<VoidsDto['items']>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const seqRef = useRef(0);
  const abortRef = useRef<AbortController | null>(null);

  const loadVoids = useCallback(async () => {
    const seq = ++seqRef.current;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setLoading(true);
    setError(null);

    try {
      const params = new URLSearchParams({ from, to });
      const res = await fetchFloorJsonWithTimeout<VoidsDto & ReportApiErrorBody>(
        `/api/v1/reports/voids?${params.toString()}`,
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
        setError(mapReportError(res.status, res.data, 'Không tải được danh sách hủy.').message);
        return;
      }
      if (!res.data || !Array.isArray(res.data.items)) {
        setError('Dữ liệu danh sách hủy trả về không hợp lệ.');
        return;
      }
      setItems(res.data.items);
    } catch (err) {
      if (seq !== seqRef.current) return;
      if (err instanceof DOMException && err.name === 'AbortError') return;
      if (err instanceof FloorFetchTimeoutError) {
        setError('Quá thời gian chờ tải danh sách hủy. Vui lòng thử lại.');
        return;
      }
      setError('Mất kết nối máy chủ khi tải danh sách hủy.');
    } finally {
      if (seq === seqRef.current) {
        setLoading(false);
      }
    }
  }, [from, onForbidden, onUnauthorized, to]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadVoids();
    }, 0);
    return () => {
      window.clearTimeout(timer);
      seqRef.current += 1;
      abortRef.current?.abort();
    };
  }, [loadVoids]);

  if (loading) {
    return (
      <div className="space-y-2.5" aria-busy="true" aria-label="Đang tải danh sách hủy">
        {Array.from({ length: 5 }, (_, idx) => (
          <div
            key={idx}
            className="h-16 rounded-2xl border animate-pulse"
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
          onClick={() => void loadVoids()}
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

  if (items.length === 0) {
    return (
      <div
        className="rounded-2xl border p-8 text-center text-[14px]"
        style={{
          backgroundColor: 'var(--color-surface-card)',
          borderColor: 'var(--color-border-subtle)',
          color: 'var(--color-text-secondary)',
        }}
      >
        Không có đơn hủy hay món hủy nào trong khoảng thời gian này.
      </div>
    );
  }

  const renderKindBadge = (kind: VoidsDto['items'][number]['kind']) => (
    <span
      className="inline-flex items-center rounded-full px-2.5 py-0.5 text-[12px] font-bold whitespace-nowrap"
      style={
        kind === 'ORDER'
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
      {formatVoidKindLabel(kind)}
    </span>
  );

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
        Tổng <strong>{items.length}</strong> lượt hủy (gồm đơn hủy và món hủy lẻ; giá trị tính trước
        giảm giá lúc hủy).
      </p>

      {/* Desktop table */}
      <div
        className="hidden md:block rounded-2xl border overflow-x-auto"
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
              <th className="px-3.5 py-3 font-bold">Mã đơn</th>
              <th className="px-3.5 py-3 font-bold">Loại</th>
              <th className="px-3.5 py-3 font-bold">Bàn / Mang đi</th>
              <th className="px-3.5 py-3 font-bold">Món / SL</th>
              <th className="px-3.5 py-3 font-bold text-right">Giá trị</th>
              <th className="px-3.5 py-3 font-bold">Lý do</th>
              <th className="px-3.5 py-3 font-bold">Người hủy</th>
              <th className="px-3.5 py-3 font-bold">Người duyệt</th>
              <th className="px-3.5 py-3 font-bold">Thời gian</th>
            </tr>
          </thead>
          <tbody className="divide-y" style={{ borderColor: 'var(--color-border-subtle)' }}>
            {items.map((item, idx) => (
              <tr key={`${item.orderCode}-${item.voidedAt}-${idx}`}>
                <td className="px-3.5 py-3 font-mono text-[12px] font-semibold whitespace-nowrap">
                  {item.orderCode}
                </td>
                <td className="px-3.5 py-3">{renderKindBadge(item.kind)}</td>
                <td className="px-3.5 py-3 font-semibold whitespace-nowrap">
                  {formatVoidTableDisplay(item.tableName)}
                </td>
                <td className="px-3.5 py-3 font-semibold">{formatVoidItemDisplay(item)}</td>
                <td className="px-3.5 py-3 text-right font-bold tabular-nums whitespace-nowrap">
                  {formatReportVnd(item.amount)}
                </td>
                <td className="px-3.5 py-3 max-w-[220px] break-words">{item.reason}</td>
                <td className="px-3.5 py-3 whitespace-nowrap">{item.voidedByName ?? '—'}</td>
                <td className="px-3.5 py-3 whitespace-nowrap">{item.approvedByName ?? '—'}</td>
                <td className="px-3.5 py-3 tabular-nums whitespace-nowrap text-[12px]">
                  {formatDateTimeVn(item.voidedAt)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile cards */}
      <div className="md:hidden space-y-3">
        {items.map((item, idx) => (
          <div
            key={`${item.orderCode}-${item.voidedAt}-${idx}`}
            className="rounded-2xl border p-4 space-y-2.5 text-[13px]"
            style={{
              backgroundColor: 'var(--color-surface-card)',
              borderColor: 'var(--color-border-subtle)',
            }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-[12px] font-bold">{item.orderCode}</span>
              {renderKindBadge(item.kind)}
            </div>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <span className="font-bold text-[15px]">{formatVoidItemDisplay(item)}</span>
              <span className="font-extrabold tabular-nums text-[15px]">
                {formatReportVnd(item.amount)}
              </span>
            </div>
            <div style={{ color: 'var(--color-text-secondary)' }}>
              <span>{formatVoidTableDisplay(item.tableName)}</span>
              <span> · </span>
              <span className="tabular-nums">{formatDateTimeVn(item.voidedAt)}</span>
            </div>
            <div
              className="rounded-xl p-2.5 break-words"
              style={{ backgroundColor: 'var(--color-surface-subtle)' }}
            >
              <span className="font-bold">Lý do: </span>
              {item.reason}
            </div>
            <div
              className="flex flex-wrap justify-between gap-2 text-[12px]"
              style={{ color: 'var(--color-text-secondary)' }}
            >
              <span>Người hủy: {item.voidedByName ?? '—'}</span>
              <span>Duyệt: {item.approvedByName ?? '—'}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
