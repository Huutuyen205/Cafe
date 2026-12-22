'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  FLOOR_FETCH_TIMEOUT_MS,
  FloorFetchTimeoutError,
  fetchFloorJsonWithTimeout,
} from '@/components/floor/floor-utils';
import { formatDateTimeVn } from '@/modules/orders/pos-utils';
import type { AuditLogsDto } from '@/modules/reports/schemas';
import {
  AUDIT_ACTION_OPTIONS,
  formatReportCount,
  getAuditActionLabel,
  getAuditTargetTypeLabel,
  mapReportError,
  parseAuditDetail,
  type ReportApiErrorBody,
} from '@/modules/reports/report-client-rules';

const PAGE_SIZE = 20;

function AuditDetailView({ detail }: { detail: string }) {
  // Rule 12: Strictly render via React text nodes — NEVER construct HTML from detail.
  const parsed = parseAuditDetail(detail);
  if (parsed.kind === 'text') {
    return <span className="whitespace-pre-wrap break-words">{parsed.text}</span>;
  }
  return (
    <dl className="space-y-0.5 text-[12px]">
      {parsed.entries.map((entry, idx) => (
        <div key={`${entry.label}-${idx}`} className="flex flex-wrap gap-x-1.5">
          <dt className="font-bold" style={{ color: 'var(--color-text-secondary)' }}>
            {entry.label}:
          </dt>
          <dd className="break-words tabular-nums">{entry.value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function AuditLogsTab({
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
  const rangeKey = `${from}|${to}`;
  const [actionFilter, setActionFilter] = useState('');
  const [pageState, setPageState] = useState<{ rangeKey: string; page: number }>({
    rangeKey,
    page: 1,
  });
  const page = pageState.rangeKey === rangeKey ? pageState.page : 1;
  const [data, setData] = useState<AuditLogsDto>({
    items: [],
    total: 0,
    page: 1,
    pageSize: PAGE_SIZE,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const seqRef = useRef(0);
  const abortRef = useRef<AbortController | null>(null);

  const loadLogs = useCallback(async () => {
    const seq = ++seqRef.current;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setLoading(true);
    setError(null);

    try {
      const params = new URLSearchParams({
        from,
        to,
        page: String(page),
        pageSize: String(PAGE_SIZE),
      });
      if (actionFilter) {
        params.set('action', actionFilter);
      }

      const res = await fetchFloorJsonWithTimeout<AuditLogsDto & ReportApiErrorBody>(
        `/api/v1/audit-logs?${params.toString()}`,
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
        setError(mapReportError(res.status, res.data, 'Không tải được nhật ký kiểm soát.').message);
        return;
      }
      if (!res.data || !Array.isArray(res.data.items)) {
        setError('Dữ liệu nhật ký trả về không hợp lệ.');
        return;
      }
      setData(res.data);
    } catch (err) {
      if (seq !== seqRef.current) return;
      if (err instanceof DOMException && err.name === 'AbortError') return;
      if (err instanceof FloorFetchTimeoutError) {
        setError('Quá thời gian chờ tải nhật ký. Vui lòng thử lại.');
        return;
      }
      setError('Mất kết nối máy chủ khi tải nhật ký.');
    } finally {
      if (seq === seqRef.current) {
        setLoading(false);
      }
    }
  }, [actionFilter, from, onForbidden, onUnauthorized, page, to]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadLogs();
    }, 0);
    return () => {
      window.clearTimeout(timer);
      seqRef.current += 1;
      abortRef.current?.abort();
    };
  }, [loadLogs]);

  const totalPages = Math.max(1, Math.ceil(data.total / PAGE_SIZE));

  return (
    <div className="space-y-4">
      {/* Action filter */}
      <div
        className="rounded-2xl border p-4 flex flex-wrap items-end justify-between gap-3"
        style={{
          backgroundColor: 'var(--color-surface-card)',
          borderColor: 'var(--color-border-subtle)',
        }}
      >
        <div className="space-y-1 flex-1 min-w-[220px] max-w-md">
          <label htmlFor="audit-action-filter" className="block text-[12px] font-bold">
            Lọc theo loại hành động
          </label>
          <select
            id="audit-action-filter"
            value={actionFilter}
            onChange={(e) => {
              setActionFilter(e.target.value);
              setPageState({ rangeKey, page: 1 });
            }}
            className="w-full min-h-[44px] px-3 rounded-xl border text-[14px]"
            style={{
              backgroundColor: 'var(--color-bg-canvas)',
              borderColor: 'var(--color-border-strong)',
            }}
          >
            <option value="">Tất cả hành động</option>
            {AUDIT_ACTION_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
        <div className="text-[12px] font-semibold" style={{ color: 'var(--color-text-secondary)' }}>
          Nhật ký chỉ xem, không sửa được · Tổng{' '}
          <span className="tabular-nums font-bold">{formatReportCount(data.total)}</span> dòng
        </div>
      </div>

      {error && (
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
            onClick={() => void loadLogs()}
            className="min-h-[44px] px-4 rounded-xl border text-[13px] font-bold cursor-pointer"
            style={{
              backgroundColor: 'var(--color-surface-card)',
              borderColor: 'var(--color-status-danger)',
            }}
          >
            Tải lại
          </button>
        </div>
      )}

      {loading ? (
        <div className="space-y-2.5" aria-busy="true" aria-label="Đang tải nhật ký kiểm soát">
          {Array.from({ length: 6 }, (_, idx) => (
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
      ) : data.items.length === 0 ? error ? null : (
        <div
          className="rounded-2xl border p-8 text-center text-[14px]"
          style={{
            backgroundColor: 'var(--color-surface-card)',
            borderColor: 'var(--color-border-subtle)',
            color: 'var(--color-text-secondary)',
          }}
        >
          Không có bản ghi nhật ký nào khớp bộ lọc.
        </div>
      ) : (
        <>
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
                  <th className="px-3.5 py-3 font-bold whitespace-nowrap">Thời gian</th>
                  <th className="px-3.5 py-3 font-bold">Hành động</th>
                  <th className="px-3.5 py-3 font-bold">Người thực hiện</th>
                  <th className="px-3.5 py-3 font-bold">Người duyệt</th>
                  <th className="px-3.5 py-3 font-bold">Đối tượng</th>
                  <th className="px-3.5 py-3 font-bold">Chi tiết</th>
                </tr>
              </thead>
              <tbody className="divide-y" style={{ borderColor: 'var(--color-border-subtle)' }}>
                {data.items.map((log) => (
                  <tr key={log.id} className="align-top">
                    <td className="px-3.5 py-3 tabular-nums whitespace-nowrap text-[12px]">
                      {formatDateTimeVn(log.createdAt)}
                    </td>
                    <td className="px-3.5 py-3 font-bold whitespace-nowrap">
                      {getAuditActionLabel(log.action)}
                    </td>
                    <td className="px-3.5 py-3 whitespace-nowrap">{log.actorName ?? 'Hệ thống'}</td>
                    <td className="px-3.5 py-3 whitespace-nowrap">{log.approverName ?? '—'}</td>
                    <td className="px-3.5 py-3 whitespace-nowrap">
                      {getAuditTargetTypeLabel(log.targetType)}
                    </td>
                    <td className="px-3.5 py-3 max-w-md">
                      <AuditDetailView detail={log.detail} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile cards */}
          <div className="md:hidden space-y-3">
            {data.items.map((log) => (
              <div
                key={log.id}
                className="rounded-2xl border p-4 space-y-2 text-[13px]"
                style={{
                  backgroundColor: 'var(--color-surface-card)',
                  borderColor: 'var(--color-border-subtle)',
                }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold text-[14px]">{getAuditActionLabel(log.action)}</span>
                  <span
                    className="text-[12px] tabular-nums"
                    style={{ color: 'var(--color-text-secondary)' }}
                  >
                    {formatDateTimeVn(log.createdAt)}
                  </span>
                </div>
                <div
                  className="flex flex-wrap gap-x-3 gap-y-1 text-[12px]"
                  style={{ color: 'var(--color-text-secondary)' }}
                >
                  <span>Thực hiện: {log.actorName ?? 'Hệ thống'}</span>
                  {log.approverName && <span>Duyệt: {log.approverName}</span>}
                  <span>Đối tượng: {getAuditTargetTypeLabel(log.targetType)}</span>
                </div>
                <div
                  className="rounded-xl p-2.5"
                  style={{ backgroundColor: 'var(--color-surface-subtle)' }}
                >
                  <AuditDetailView detail={log.detail} />
                </div>
              </div>
            ))}
          </div>

          {/* Pagination */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-[13px]">
            <span className="tabular-nums" style={{ color: 'var(--color-text-secondary)' }}>
              Trang {page} / {totalPages} · Tổng {formatReportCount(data.total)} bản ghi
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={loading || page <= 1}
                onClick={() =>
                  setPageState({ rangeKey, page: Math.max(1, page - 1) })
                }
                className="min-h-[44px] px-4 rounded-xl border font-bold cursor-pointer disabled:opacity-40"
                style={{
                  backgroundColor: 'var(--color-surface-card)',
                  borderColor: 'var(--color-border-strong)',
                }}
              >
                Trước
              </button>
              <button
                type="button"
                disabled={loading || page >= totalPages}
                onClick={() =>
                  setPageState({ rangeKey, page: Math.min(totalPages, page + 1) })
                }
                className="min-h-[44px] px-4 rounded-xl border font-bold cursor-pointer disabled:opacity-40"
                style={{
                  backgroundColor: 'var(--color-surface-card)',
                  borderColor: 'var(--color-border-strong)',
                }}
              >
                Sau
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
