'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  FLOOR_FETCH_TIMEOUT_MS,
  FloorFetchTimeoutError,
  fetchFloorJsonWithTimeout,
} from '@/components/floor/floor-utils';
import { formatDateTimeVn, formatVnd } from '@/modules/orders/pos-utils';
import type { ShiftDto, ShiftListDto } from '@/modules/shifts/schemas';
import {
  formatReconciliationMoney,
  mapShiftError,
  type ShiftApiErrorBody,
} from '@/modules/shifts/shift-client-rules';
import { ShiftDetailModal } from './shift-detail-modal';
import { ShiftVarianceBadge } from './shift-variance-badge';

const PAGE_SIZE = 20;

export function ShiftHistoryPanel({
  refreshSignal,
  onUnauthorized,
  onForbidden,
}: {
  refreshSignal: number;
  onUnauthorized: () => void;
  onForbidden: () => void;
}) {
  const [draftFrom, setDraftFrom] = useState('');
  const [draftTo, setDraftTo] = useState('');
  const [appliedFrom, setAppliedFrom] = useState('');
  const [appliedTo, setAppliedTo] = useState('');
  const [filterError, setFilterError] = useState<string | null>(null);

  const [page, setPage] = useState(1);
  const [data, setData] = useState<ShiftListDto>({
    items: [],
    total: 0,
    page: 1,
    pageSize: PAGE_SIZE,
  });
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selectedShiftId, setSelectedShiftId] = useState<string | null>(null);

  const seqRef = useRef(0);
  const abortRef = useRef<AbortController | null>(null);

  const loadHistory = useCallback(async () => {
    const seq = ++seqRef.current;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setLoading(true);
    setLoadError(null);

    try {
      const params = new URLSearchParams();
      if (appliedFrom) params.set('from', appliedFrom);
      if (appliedTo) params.set('to', appliedTo);
      params.set('page', String(page));
      params.set('pageSize', String(PAGE_SIZE));

      const res = await fetchFloorJsonWithTimeout<ShiftListDto & ShiftApiErrorBody>(
        `/api/v1/shifts?${params.toString()}`,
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
        setLoadError(mapShiftError(res.status, res.data, 'Không tải được lịch sử ca.').message);
        return;
      }
      if (!res.data || !Array.isArray(res.data.items)) {
        setLoadError('Dữ liệu lịch sử ca trả về không hợp lệ.');
        return;
      }
      setData(res.data);
    } catch (err) {
      if (seq !== seqRef.current) return;
      if (err instanceof DOMException && err.name === 'AbortError') return;
      if (err instanceof FloorFetchTimeoutError) {
        setLoadError('Quá thời gian chờ tải lịch sử ca. Vui lòng thử lại.');
        return;
      }
      setLoadError('Mất kết nối máy chủ khi tải lịch sử ca.');
    } finally {
      if (seq === seqRef.current) {
        setLoading(false);
      }
    }
  }, [appliedFrom, appliedTo, onForbidden, onUnauthorized, page]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadHistory();
    }, 0);
    return () => {
      window.clearTimeout(timer);
      seqRef.current += 1;
      abortRef.current?.abort();
    };
  }, [loadHistory, refreshSignal]);

  const totalPages = Math.max(1, Math.ceil(data.total / PAGE_SIZE));

  const handleApplyFilter = () => {
    if (draftFrom && draftTo && draftFrom > draftTo) {
      setFilterError('Ngày bắt đầu không được lớn hơn ngày kết thúc.');
      return;
    }
    setFilterError(null);
    setPage(1);
    setAppliedFrom(draftFrom);
    setAppliedTo(draftTo);
  };

  const handleClearFilter = () => {
    setDraftFrom('');
    setDraftTo('');
    setAppliedFrom('');
    setAppliedTo('');
    setFilterError(null);
    setPage(1);
  };

  const renderStatusBadge = (shift: ShiftDto) => {
    if (shift.status === 'OPEN') {
      return (
        <span
          className="inline-flex items-center rounded-full px-2.5 py-0.5 text-[12px] font-bold whitespace-nowrap"
          style={{
            backgroundColor: 'var(--color-status-success-subtle)',
            color: 'var(--color-status-success-text)',
          }}
        >
          Đang mở
        </span>
      );
    }
    if (shift.explanationRequired) {
      return (
        <span
          className="inline-flex items-center rounded-full px-2.5 py-0.5 text-[12px] font-bold whitespace-nowrap"
          style={{
            backgroundColor: 'var(--color-status-warning-subtle)',
            color: 'var(--color-status-warning-text)',
          }}
        >
          Chờ giải trình
        </span>
      );
    }
    return (
      <span
        className="inline-flex items-center rounded-full px-2.5 py-0.5 text-[12px] font-bold whitespace-nowrap"
        style={{
          backgroundColor: 'var(--color-surface-subtle)',
          color: 'var(--color-text-secondary)',
        }}
      >
        Đã đóng
      </span>
    );
  };

  return (
    <section className="space-y-4" aria-label="Lịch sử ca làm việc">
      {/* Filter bar */}
      <div
        className="rounded-2xl border p-4 space-y-3"
        style={{
          backgroundColor: 'var(--color-surface-card)',
          borderColor: 'var(--color-border-subtle)',
        }}
      >
        <div className="flex flex-wrap items-end gap-3">
          <div className="space-y-1 flex-1 min-w-[140px]">
            <label htmlFor="shift-history-from" className="block text-[12px] font-bold">
              Từ ngày (mở ca)
            </label>
            <input
              id="shift-history-from"
              type="date"
              value={draftFrom}
              onChange={(e) => {
                setDraftFrom(e.target.value);
                setFilterError(null);
              }}
              className="w-full min-h-[44px] px-3 rounded-xl border text-[14px]"
              style={{
                backgroundColor: 'var(--color-bg-canvas)',
                borderColor: 'var(--color-border-strong)',
              }}
            />
          </div>
          <div className="space-y-1 flex-1 min-w-[140px]">
            <label htmlFor="shift-history-to" className="block text-[12px] font-bold">
              Đến ngày (mở ca)
            </label>
            <input
              id="shift-history-to"
              type="date"
              value={draftTo}
              onChange={(e) => {
                setDraftTo(e.target.value);
                setFilterError(null);
              }}
              className="w-full min-h-[44px] px-3 rounded-xl border text-[14px]"
              style={{
                backgroundColor: 'var(--color-bg-canvas)',
                borderColor: 'var(--color-border-strong)',
              }}
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={loading}
              onClick={handleApplyFilter}
              className="min-h-[44px] px-4 rounded-xl text-[13px] font-bold cursor-pointer disabled:opacity-50"
              style={{
                backgroundColor: 'var(--color-brand-primary)',
                color: 'var(--color-brand-primary-fg)',
              }}
            >
              Lọc lịch sử
            </button>
            {(appliedFrom || appliedTo || draftFrom || draftTo) && (
              <button
                type="button"
                disabled={loading}
                onClick={handleClearFilter}
                className="min-h-[44px] px-3.5 rounded-xl border text-[13px] font-semibold cursor-pointer disabled:opacity-50"
                style={{
                  backgroundColor: 'var(--color-surface-subtle)',
                  borderColor: 'var(--color-border-strong)',
                }}
              >
                Xóa lọc
              </button>
            )}
          </div>
        </div>
        {filterError && (
          <p
            role="alert"
            className="text-[13px] font-semibold"
            style={{ color: 'var(--color-status-danger-text)' }}
          >
            {filterError}
          </p>
        )}
      </div>

      {loadError && (
        <div
          role="alert"
          className="rounded-xl border px-4 py-3 text-[13px] font-semibold flex flex-wrap items-center justify-between gap-2"
          style={{
            backgroundColor: 'var(--color-status-danger-subtle)',
            borderColor: 'var(--color-status-danger)',
            color: 'var(--color-status-danger-text)',
          }}
        >
          <span>{loadError}</span>
          <button
            type="button"
            disabled={loading}
            onClick={() => void loadHistory()}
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
        <div className="space-y-2.5" aria-busy="true" aria-label="Đang tải lịch sử ca">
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
      ) : data.items.length === 0 ? loadError ? null : (
        <div
          className="rounded-2xl border p-8 text-center text-[14px]"
          style={{
            backgroundColor: 'var(--color-surface-card)',
            borderColor: 'var(--color-border-subtle)',
            color: 'var(--color-text-secondary)',
          }}
        >
          Chưa có ca làm việc nào được ghi nhận trong khoảng thời gian đã chọn.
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
                  <th className="px-4 py-3 font-bold">Mở ca / Người mở</th>
                  <th className="px-4 py-3 font-bold">Trạng thái</th>
                  <th className="px-4 py-3 font-bold text-right">Đầu két</th>
                  <th className="px-4 py-3 font-bold text-right">Tiền sổ sách</th>
                  <th className="px-4 py-3 font-bold text-right">Thực đếm</th>
                  <th className="px-4 py-3 font-bold">Chênh lệch</th>
                  <th className="px-4 py-3 font-bold text-right">Chi tiết</th>
                </tr>
              </thead>
              <tbody className="divide-y" style={{ borderColor: 'var(--color-border-subtle)' }}>
                {data.items.map((shift) => (
                  <tr key={shift.id}>
                    <td className="px-4 py-3">
                      <div className="font-bold">{shift.openedByName}</div>
                      <div
                        className="text-[12px] tabular-nums"
                        style={{ color: 'var(--color-text-secondary)' }}
                      >
                        {formatDateTimeVn(shift.openedAt)}
                      </div>
                    </td>
                    <td className="px-4 py-3">{renderStatusBadge(shift)}</td>
                    <td className="px-4 py-3 text-right font-semibold tabular-nums">
                      {formatVnd(shift.openingCash)}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold tabular-nums">
                      {formatReconciliationMoney(shift.expectedCash)}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold tabular-nums">
                      {formatReconciliationMoney(shift.countedCash)}
                    </td>
                    <td className="px-4 py-3">
                      <ShiftVarianceBadge variance={shift.variance} size="sm" />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => setSelectedShiftId(shift.id)}
                        className="min-h-[44px] px-3.5 rounded-xl border text-[13px] font-bold cursor-pointer"
                        style={{
                          backgroundColor: 'var(--color-surface-subtle)',
                          borderColor: 'var(--color-border-strong)',
                        }}
                      >
                        Xem
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile cards */}
          <div className="md:hidden space-y-3">
            {data.items.map((shift) => (
              <div
                key={shift.id}
                className="rounded-2xl border p-4 space-y-3"
                style={{
                  backgroundColor: 'var(--color-surface-card)',
                  borderColor: 'var(--color-border-subtle)',
                }}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-bold text-[15px]">{shift.openedByName}</div>
                    <div
                      className="text-[12px] tabular-nums"
                      style={{ color: 'var(--color-text-secondary)' }}
                    >
                      {formatDateTimeVn(shift.openedAt)}
                    </div>
                  </div>
                  {renderStatusBadge(shift)}
                </div>

                <div className="grid grid-cols-2 gap-2 text-[13px]">
                  <div>
                    <span style={{ color: 'var(--color-text-secondary)' }}>Đầu két: </span>
                    <span className="font-bold tabular-nums">{formatVnd(shift.openingCash)}</span>
                  </div>
                  <div>
                    <span style={{ color: 'var(--color-text-secondary)' }}>Sổ sách: </span>
                    <span className="font-bold tabular-nums">
                      {formatReconciliationMoney(shift.expectedCash)}
                    </span>
                  </div>
                  <div>
                    <span style={{ color: 'var(--color-text-secondary)' }}>Thực đếm: </span>
                    <span className="font-bold tabular-nums">
                      {formatReconciliationMoney(shift.countedCash)}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t" style={{ borderColor: 'var(--color-border-subtle)' }}>
                  <ShiftVarianceBadge variance={shift.variance} size="sm" />
                  <button
                    type="button"
                    onClick={() => setSelectedShiftId(shift.id)}
                    className="min-h-[44px] px-4 rounded-xl border text-[13px] font-bold cursor-pointer"
                    style={{
                      backgroundColor: 'var(--color-surface-subtle)',
                      borderColor: 'var(--color-border-strong)',
                    }}
                  >
                    Xem chi tiết
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Pagination */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-[13px]">
            <span style={{ color: 'var(--color-text-secondary)' }} className="tabular-nums">
              Tổng {data.total} ca · Trang {page} / {totalPages}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={loading || page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="min-h-[44px] px-4 rounded-xl border font-bold cursor-pointer disabled:opacity-40"
                style={{
                  backgroundColor: 'var(--color-surface-card)',
                  borderColor: 'var(--color-border-strong)',
                }}
              >
                Trang trước
              </button>
              <button
                type="button"
                disabled={loading || page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="min-h-[44px] px-4 rounded-xl border font-bold cursor-pointer disabled:opacity-40"
                style={{
                  backgroundColor: 'var(--color-surface-card)',
                  borderColor: 'var(--color-border-strong)',
                }}
              >
                Trang sau
              </button>
            </div>
          </div>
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
    </section>
  );
}
