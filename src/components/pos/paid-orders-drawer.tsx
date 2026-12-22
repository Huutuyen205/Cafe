'use client';

import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import {
  FLOOR_FETCH_TIMEOUT_MS,
  FloorFetchTimeoutError,
  fetchFloorJsonWithTimeout,
} from '@/components/floor/floor-utils';
import type { UserRoleType } from '@/modules/auth/schemas';
import {
  formatTimeHmVn,
  formatVnd,
  getTodayVnIsoDate,
  mapPosError,
  type PosApiErrorBody,
} from '@/modules/orders/pos-utils';
import type { OrderDto, OrderListDto } from '@/modules/orders/schemas';
import { useModalFocus } from './use-modal-focus';

export function PaidOrdersDrawer({
  userRole,
  onSelectOrderForReprint,
  onUnauthorized,
  onForbidden,
  onClose,
}: {
  userRole: UserRoleType;
  onSelectOrderForReprint: (order: OrderDto) => void;
  onUnauthorized: () => void;
  onForbidden: () => void;
  onClose: () => void;
}) {
  const isAdmin = userRole === 'OWNER' || userRole === 'MANAGER';
  const [queryInput, setQueryInput] = useState('');
  const [appliedQuery, setAppliedQuery] = useState('');
  const [page, setPage] = useState(1);
  const [list, setList] = useState<OrderListDto>({ items: [], page: 1, pageSize: 20, total: 0 });
  const [loading, setLoading] = useState(true);
  const [loadingDetailId, setLoadingDetailId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  useModalFocus(dialogRef, { initialFocusRef: searchInputRef });

  const todayVn = getTodayVnIsoDate();

  const loadOrders = useCallback(
    async (targetPage: number, q: string) => {
      setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams({
          status: 'PAID',
          date: todayVn,
          page: String(targetPage),
          pageSize: '20',
        });
        const trimmed = q.trim();
        if (trimmed) {
          params.set('q', trimmed);
        }
        const res = await fetchFloorJsonWithTimeout<OrderListDto & PosApiErrorBody>(
          `/api/v1/orders?${params.toString()}`,
          { credentials: 'include', cache: 'no-store' },
          FLOOR_FETCH_TIMEOUT_MS,
        );
        if (!res.ok) {
          if (res.status === 401) {
            onUnauthorized();
            return;
          }
          if (res.status === 403) {
            onForbidden();
            return;
          }
          setError(mapPosError(res.status, res.data, 'Không tải được danh sách đơn đã thu.').message);
          return;
        }
        if (res.data && Array.isArray(res.data.items)) {
          setList(res.data);
        } else {
          setError('Dữ liệu danh sách đơn trả về không hợp lệ.');
        }
      } catch (err) {
        if (err instanceof FloorFetchTimeoutError) {
          setError('Quá thời gian tải danh sách đơn đã thu. Vui lòng thử lại.');
        } else {
          setError('Không thể tải danh sách đơn do mất kết nối mạng.');
        }
      } finally {
        setLoading(false);
      }
    },
    [onForbidden, onUnauthorized, todayVn],
  );

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadOrders(page, appliedQuery);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [appliedQuery, loadOrders, page]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const handleSearch = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setPage(1);
    setAppliedQuery(queryInput);
  };

  const handleOpenReceipt = async (orderId: string) => {
    if (loadingDetailId) return;
    setLoadingDetailId(orderId);
    setError(null);
    try {
      const res = await fetchFloorJsonWithTimeout<{ order?: OrderDto } & PosApiErrorBody>(
        `/api/v1/orders/${encodeURIComponent(orderId)}`,
        { credentials: 'include', cache: 'no-store' },
        FLOOR_FETCH_TIMEOUT_MS,
      );
      if (!res.ok) {
        if (res.status === 401) {
          onUnauthorized();
          return;
        }
        if (res.status === 403) {
          onForbidden();
          return;
        }
        setError(mapPosError(res.status, res.data, 'Không tải được chi tiết hóa đơn.').message);
        return;
      }
      if (!res.data?.order) {
        setError('Không tìm thấy chi tiết hóa đơn.');
        return;
      }
      onSelectOrderForReprint(res.data.order);
    } catch (err) {
      if (err instanceof FloorFetchTimeoutError) {
        setError('Quá thời gian tải hóa đơn. Vui lòng thử lại.');
      } else {
        setError('Không thể tải hóa đơn do mất kết nối.');
      }
    } finally {
      setLoadingDetailId(null);
    }
  };

  const totalPages = Math.max(1, Math.ceil(list.total / list.pageSize));

  return (
    <div
      className="fixed inset-0 z-40 flex justify-end pos-no-print"
      style={{ backgroundColor: 'var(--color-overlay)' }}
      role="dialog"
      aria-modal="true"
      aria-label="Đơn đã thu hôm nay"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        className="w-full max-w-md h-full flex flex-col border-l overflow-hidden"
        style={{
          backgroundColor: 'var(--color-surface-card)',
          borderColor: 'var(--color-border-strong)',
          boxShadow: 'var(--shadow-modal)',
        }}
      >
        <div
          className="px-4 py-3.5 border-b flex items-center justify-between gap-2 shrink-0"
          style={{ borderColor: 'var(--color-border-subtle)' }}
        >
          <div>
            <h2 className="text-[18px] font-bold">Đơn đã thu hôm nay</h2>
            <p className="text-[12px]" style={{ color: 'var(--color-text-secondary)' }}>
              {isAdmin
                ? `Ngày ${todayVn} · Chọn đơn để xem & in lại hóa đơn 80mm`
                : `Ca đang mở (${todayVn}) · Chọn đơn để in lại hóa đơn 80mm`}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng ngăn đơn đã thu"
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl border text-[18px] font-bold cursor-pointer"
            style={{ borderColor: 'var(--color-border-strong)' }}
          >
            ×
          </button>
        </div>

        <form
          onSubmit={handleSearch}
          className="p-4 border-b flex items-center gap-2 shrink-0"
          style={{ borderColor: 'var(--color-border-subtle)' }}
        >
          <input
            ref={searchInputRef}
            type="text"
            maxLength={100}
            value={queryInput}
            onChange={(e) => setQueryInput(e.target.value)}
            placeholder="Tìm mã đơn (ORD-...) hoặc bàn..."
            className="flex-1 min-w-0 min-h-[44px] px-3 rounded-xl border text-[14px]"
            style={{
              backgroundColor: 'var(--color-bg-canvas)',
              borderColor: 'var(--color-border-strong)',
            }}
          />
          <button
            type="submit"
            disabled={loading}
            className="min-h-[44px] px-4 rounded-xl text-[13px] font-bold cursor-pointer disabled:opacity-50"
            style={{
              backgroundColor: 'var(--color-brand-primary)',
              color: 'var(--color-brand-primary-fg)',
            }}
          >
            Tìm
          </button>
        </form>

        <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
          {error && (
            <div
              role="alert"
              className="rounded-xl border p-3 text-[13px] font-semibold space-y-2"
              style={{
                backgroundColor: 'var(--color-status-danger-subtle)',
                borderColor: 'var(--color-status-danger)',
                color: 'var(--color-status-danger-text)',
              }}
            >
              <p>{error}</p>
              <button
                type="button"
                onClick={() => void loadOrders(page, appliedQuery)}
                className="min-h-[44px] px-3.5 rounded-xl border text-[13px] font-bold cursor-pointer"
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
            <div className="space-y-2.5" aria-busy="true">
              {Array.from({ length: 5 }, (_, i) => (
                <div
                  key={i}
                  className="h-[72px] rounded-xl border animate-pulse"
                  style={{
                    backgroundColor: 'var(--color-surface-subtle)',
                    borderColor: 'var(--color-border-subtle)',
                  }}
                />
              ))}
            </div>
          ) : list.items.length === 0 ? (
            <p className="py-10 text-center text-[14px]" style={{ color: 'var(--color-text-muted)' }}>
              {appliedQuery.trim()
                ? 'Không tìm thấy đơn đã thu nào khớp từ khóa.'
                : 'Chưa có đơn hàng đã thanh toán hôm nay.'}
            </p>
          ) : (
            list.items.map((item) => (
              <div
                key={item.id}
                className="rounded-xl border p-3 flex items-center justify-between gap-3"
                style={{
                  backgroundColor: 'var(--color-bg-canvas)',
                  borderColor: 'var(--color-border-subtle)',
                }}
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="font-mono text-[13px] font-bold truncate">{item.code}</div>
                  <div className="text-[12px]" style={{ color: 'var(--color-text-secondary)' }}>
                    {item.serviceType === 'TAKEAWAY' ? 'Mang đi' : `Bàn ${item.tableName ?? ''}`} ·{' '}
                    {formatTimeHmVn(item.paidAt ?? item.submittedAt)} · {item.itemCount} món
                  </div>
                  {isAdmin && (
                    <div className="text-[13px] font-bold tabular-nums">{formatVnd(item.total)}</div>
                  )}
                </div>

                <button
                  type="button"
                  disabled={loadingDetailId !== null}
                  onClick={() => void handleOpenReceipt(item.id)}
                  className="min-h-[44px] px-3.5 rounded-xl border text-[13px] font-bold shrink-0 cursor-pointer disabled:opacity-50"
                  style={{
                    backgroundColor: 'var(--color-surface-card)',
                    borderColor: 'var(--color-border-strong)',
                  }}
                >
                  {loadingDetailId === item.id ? 'Đang tải...' : 'In lại'}
                </button>
              </div>
            ))
          )}
        </div>

        <div
          className="px-4 py-3 border-t flex items-center justify-between gap-2 shrink-0"
          style={{
            backgroundColor: 'var(--color-surface-subtle)',
            borderColor: 'var(--color-border-subtle)',
          }}
        >
          <button
            type="button"
            disabled={loading || page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="min-h-[44px] px-3.5 rounded-xl border text-[13px] font-semibold cursor-pointer disabled:opacity-40"
            style={{
              backgroundColor: 'var(--color-surface-card)',
              borderColor: 'var(--color-border-strong)',
            }}
          >
            Trước
          </button>
          <span className="text-[12px] font-semibold tabular-nums" style={{ color: 'var(--color-text-secondary)' }}>
            Trang {page}/{totalPages} ({list.total} đơn)
          </span>
          <button
            type="button"
            disabled={loading || page >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            className="min-h-[44px] px-3.5 rounded-xl border text-[13px] font-semibold cursor-pointer disabled:opacity-40"
            style={{
              backgroundColor: 'var(--color-surface-card)',
              borderColor: 'var(--color-border-strong)',
            }}
          >
            Sau
          </button>
        </div>
      </div>
    </div>
  );
}
