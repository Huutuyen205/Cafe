'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { RoleGuard } from '@/components/auth/role-guard';
import {
  countFloorStats,
  formatElapsedMinutes,
  formatTimeVn,
  formatVnd,
  mapFloorError,
  type FloorApiErrorBody,
} from '@/components/floor/floor-utils';
import { ROLE_LABELS, type UserPublicDto, type UserRoleType } from '@/modules/auth/schemas';
import type { FloorDto, FloorTable } from '@/modules/floor/schemas';

const FLOOR_ROLES: readonly UserRoleType[] = ['OWNER', 'MANAGER', 'CASHIER'];
const POLL_INTERVAL_MS = 2000;
type StatusFilter = 'ALL' | 'EMPTY' | 'OCCUPIED';

export default function TablesPage() {
  return (
    <RoleGuard allowedRoles={FLOOR_ROLES} surface="light">
      {(currentUser) => <TablesContent currentUser={currentUser} />}
    </RoleGuard>
  );
}

function TablesContent({ currentUser }: { currentUser: UserPublicDto }) {
  const router = useRouter();
  const isAdmin = currentUser.role === 'OWNER' || currentUser.role === 'MANAGER';

  const [floor, setFloor] = useState<FloorDto>({ areas: [] });
  const [hasLoaded, setHasLoaded] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [networkError, setNetworkError] = useState<string | null>(null);
  const [lastUpdatedAt, setLastUpdatedAt] = useState<Date | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const [areaFilter, setAreaFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');

  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState<string | null>(null);

  const loadSeqRef = useRef(0);
  const loadAbortRef = useRef<AbortController | null>(null);
  const pollingBusyRef = useRef(false);

  const fetchFloor = useCallback(
    async (mode: 'initial' | 'manual' | 'poll') => {
      if (mode === 'poll' && pollingBusyRef.current) return;
      if (mode === 'poll' && typeof navigator !== 'undefined' && !navigator.onLine) {
        setNetworkError('Mất kết nối mạng — thông tin bàn có thể chưa phải mới nhất.');
        return;
      }

      const seq = ++loadSeqRef.current;
      if (mode !== 'poll') {
        loadAbortRef.current?.abort();
      }
      const controller = new AbortController();
      loadAbortRef.current = controller;
      pollingBusyRef.current = true;
      if (mode === 'manual') setRefreshing(true);

      try {
        const res = await fetch('/api/v1/floor', {
          credentials: 'include',
          cache: 'no-store',
          signal: controller.signal,
        });
        if (seq !== loadSeqRef.current) return;
        if (!res.ok) {
          const body = (await res.json().catch(() => null)) as FloorApiErrorBody | null;
          if (seq !== loadSeqRef.current) return;
          if (res.status === 401) {
            router.replace('/login');
            return;
          }
          setNetworkError(mapFloorError(res.status, body, 'Không tải được sơ đồ bàn.').message);
          return;
        }
        const data = (await res.json()) as FloorDto;
        if (seq !== loadSeqRef.current) return;
        setFloor(data);
        setHasLoaded(true);
        setNetworkError(null);
        const now = new Date();
        setLastUpdatedAt(now);
        setNowMs(now.getTime());
      } catch (err) {
        if (seq !== loadSeqRef.current) return;
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setNetworkError('Mất kết nối máy chủ — thông tin bàn có thể chưa phải mới nhất.');
      } finally {
        if (seq === loadSeqRef.current) {
          pollingBusyRef.current = false;
          setHasLoaded(true);
          setRefreshing(false);
        }
      }
    },
    [router],
  );

  useEffect(() => {
    const start = window.setTimeout(() => {
      void fetchFloor('initial');
    }, 0);
    // Per HOP-DONG-API §6.3.10: poll every 2 seconds for floor map (SSE API-43 joins in T-030).
    const interval = window.setInterval(() => {
      void fetchFloor('poll');
    }, POLL_INTERVAL_MS);

    const onOffline = () => {
      setNetworkError('Mất kết nối mạng — thông tin bàn có thể chưa phải mới nhất.');
    };
    const onOnline = () => {
      void fetchFloor('manual');
    };
    window.addEventListener('offline', onOffline);
    window.addEventListener('online', onOnline);

    return () => {
      window.clearTimeout(start);
      window.clearInterval(interval);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('online', onOnline);
      loadAbortRef.current?.abort();
    };
  }, [fetchFloor]);

  const handleLogout = async () => {
    setLogoutError(null);
    setLoggingOut(true);
    try {
      const res = await fetch('/api/v1/auth/logout', {
        method: 'POST',
        credentials: 'include',
      });
      if (!res.ok) {
        setLogoutError(
          'Đăng xuất thất bại — phiên đăng nhập có thể vẫn còn hiệu lực. Vui lòng thử lại.',
        );
        setLoggingOut(false);
        return;
      }
      router.replace('/login');
    } catch {
      setLogoutError(
        'Không thể kết nối máy chủ để đăng xuất — phiên đăng nhập có thể vẫn còn hiệu lực. Vui lòng thử lại.',
      );
      setLoggingOut(false);
    }
  };

  const activeAreaId = useMemo(() => {
    if (areaFilter === 'ALL') return 'ALL';
    return floor.areas.some((a) => a.id === areaFilter) ? areaFilter : 'ALL';
  }, [areaFilter, floor.areas]);

  const stats = useMemo(() => countFloorStats(floor), [floor]);

  const visibleAreas = useMemo(() => {
    const base =
      activeAreaId === 'ALL'
        ? floor.areas
        : floor.areas.filter((area) => area.id === activeAreaId);
    return base
      .map((area) => ({
        ...area,
        tables: area.tables.filter((table) => {
          if (statusFilter === 'ALL') return true;
          return table.status === statusFilter;
        }),
      }))
      .filter((area) => area.tables.length > 0);
  }, [activeAreaId, floor.areas, statusFilter]);

  const totalVisibleTables = useMemo(
    () => visibleAreas.reduce((sum, area) => sum + area.tables.length, 0),
    [visibleAreas],
  );

  return (
    <div className="min-h-screen flex flex-col">
      <header
        className="border-b px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-2.5"
        style={{
          backgroundColor: 'var(--color-brand-primary)',
          borderColor: 'var(--color-brand-primary-hover)',
          color: 'var(--color-brand-primary-fg)',
        }}
      >
        <div className="flex flex-wrap items-center gap-2.5 min-w-0">
          <span className="text-[17px] sm:text-[18px] font-bold tracking-tight">Sơ đồ bàn</span>
          <span
            className="rounded-full px-2.5 py-0.5 text-[12px] font-semibold truncate max-w-[220px]"
            style={{ backgroundColor: 'var(--color-brand-accent)', color: '#FFFFFF' }}
          >
            {currentUser.fullName} · {ROLE_LABELS[currentUser.role]}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/pos"
            className="inline-flex items-center justify-center min-h-[44px] px-3 rounded-xl border text-[13px] font-semibold"
            style={{ borderColor: 'rgba(255,253,249,0.35)' }}
          >
            Quầy POS
          </Link>
          {isAdmin && (
            <>
              <Link
                href="/admin/tables"
                className="inline-flex items-center justify-center min-h-[44px] px-3 rounded-xl border text-[13px] font-semibold"
                style={{ borderColor: 'rgba(255,253,249,0.35)' }}
              >
                Quản trị bàn
              </Link>
              <Link
                href="/admin/menu"
                className="inline-flex items-center justify-center min-h-[44px] px-3 rounded-xl border text-[13px] font-semibold"
                style={{ borderColor: 'rgba(255,253,249,0.35)' }}
              >
                Quản trị
              </Link>
              <Link
                href="/kds"
                className="inline-flex items-center justify-center min-h-[44px] px-3 rounded-xl border text-[13px] font-semibold"
                style={{ borderColor: 'rgba(255,253,249,0.35)' }}
              >
                KDS
              </Link>
            </>
          )}
          <button
            type="button"
            disabled={loggingOut}
            onClick={() => void handleLogout()}
            className="inline-flex items-center justify-center min-h-[44px] px-3 rounded-xl border text-[13px] font-semibold cursor-pointer disabled:opacity-60"
            style={{ borderColor: 'rgba(255,253,249,0.35)' }}
          >
            {loggingOut ? 'Đang thoát...' : 'Đăng xuất'}
          </button>
        </div>
      </header>

      <main className="flex-1 w-full px-4 sm:px-6 py-4 sm:py-5 space-y-4">
        {logoutError && (
          <div
            role="alert"
            className="rounded-xl border px-4 py-3 text-[13px] font-semibold flex flex-wrap items-center justify-between gap-3"
            style={{
              backgroundColor: 'var(--color-status-danger-subtle)',
              borderColor: 'var(--color-status-danger)',
              color: 'var(--color-status-danger-text)',
            }}
          >
            <span>{logoutError}</span>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={loggingOut}
                onClick={() => void handleLogout()}
                className="min-h-[44px] px-3.5 rounded-xl border text-[13px] font-bold cursor-pointer"
                style={{
                  backgroundColor: 'var(--color-surface-card)',
                  borderColor: 'var(--color-status-danger)',
                }}
              >
                Thử đăng xuất lại
              </button>
              <button
                type="button"
                onClick={() => setLogoutError(null)}
                className="min-h-[44px] px-2 underline cursor-pointer"
              >
                Đóng
              </button>
            </div>
          </div>
        )}

        {/* Top control strip */}
        <section className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-[22px] font-bold">Sơ đồ bàn phục vụ</h1>
            <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[13px]">
              <span className="font-bold tabular-nums">
                Đang phục vụ: {stats.occupied}/{stats.total} bàn
              </span>
              <span style={{ color: 'var(--color-border-strong)' }}>·</span>
              <span
                role="status"
                className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[12px] font-semibold"
                style={
                  networkError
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
                <span
                  aria-hidden="true"
                  className="inline-block w-2 h-2 rounded-full"
                  style={{
                    backgroundColor: networkError
                      ? 'var(--color-status-danger)'
                      : 'var(--color-status-warning)',
                  }}
                />
                {networkError
                  ? 'Mất kết nối'
                  : lastUpdatedAt
                    ? `Tự cập nhật 2s · ${formatTimeVn(lastUpdatedAt)}`
                    : 'Tự cập nhật 2s'}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/pos?mode=takeaway"
              className="inline-flex items-center justify-center min-h-[44px] px-4 rounded-xl text-[14px] font-bold"
              style={{
                backgroundColor: 'var(--color-brand-primary)',
                color: 'var(--color-brand-primary-fg)',
              }}
            >
              + Đơn mang đi
            </Link>
            <button
              type="button"
              disabled={refreshing}
              onClick={() => void fetchFloor('manual')}
              className="min-h-[44px] px-4 rounded-xl border text-[13px] font-semibold cursor-pointer disabled:opacity-50"
              style={{
                backgroundColor: 'var(--color-surface-card)',
                borderColor: 'var(--color-border-strong)',
              }}
            >
              {refreshing ? 'Đang tải...' : 'Tải lại'}
            </button>
          </div>
        </section>

        {networkError && (
          <div
            role="alert"
            className="rounded-xl border px-4 py-3 text-[13px] font-semibold flex flex-wrap items-center justify-between gap-3"
            style={{
              backgroundColor: 'var(--color-status-danger-subtle)',
              borderColor: 'var(--color-status-danger)',
              color: 'var(--color-status-danger-text)',
            }}
          >
            <span>{networkError}</span>
            <button
              type="button"
              disabled={refreshing}
              onClick={() => void fetchFloor('manual')}
              className="min-h-[44px] px-4 rounded-xl border text-[13px] font-bold cursor-pointer disabled:opacity-50"
              style={{
                backgroundColor: 'var(--color-surface-card)',
                borderColor: 'var(--color-status-danger)',
              }}
            >
              Kết nối lại
            </button>
          </div>
        )}

        {/* Filter bar: Area tabs + Status chips */}
        <section
          className="rounded-2xl border p-3 sm:p-4 space-y-3"
          style={{
            backgroundColor: 'var(--color-surface-card)',
            borderColor: 'var(--color-border-subtle)',
          }}
        >
          <div className="flex items-center gap-2 overflow-x-auto pb-0.5" role="tablist" aria-label="Lọc theo khu vực">
            <button
              type="button"
              role="tab"
              aria-selected={activeAreaId === 'ALL'}
              onClick={() => setAreaFilter('ALL')}
              className="whitespace-nowrap min-h-[44px] px-4 rounded-xl text-[13px] font-bold cursor-pointer transition-colors"
              style={
                activeAreaId === 'ALL'
                  ? {
                      backgroundColor: 'var(--color-brand-primary)',
                      color: 'var(--color-brand-primary-fg)',
                    }
                  : {
                      backgroundColor: 'var(--color-surface-subtle)',
                      color: 'var(--color-text-secondary)',
                    }
              }
            >
              Tất cả ({stats.total})
            </button>
            {floor.areas.map((area) => {
              const selected = activeAreaId === area.id;
              return (
                <button
                  key={area.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setAreaFilter(area.id)}
                  className="whitespace-nowrap min-h-[44px] px-4 rounded-xl text-[13px] font-bold cursor-pointer transition-colors"
                  style={
                    selected
                      ? {
                          backgroundColor: 'var(--color-brand-primary)',
                          color: 'var(--color-brand-primary-fg)',
                        }
                      : {
                          backgroundColor: 'var(--color-surface-subtle)',
                          color: 'var(--color-text-secondary)',
                        }
                  }
                >
                  {area.name} ({area.tables.length})
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2" aria-label="Lọc theo trạng thái bàn">
            {(
              [
                { value: 'ALL', label: `Tất cả (${stats.total})` },
                { value: 'EMPTY', label: `Trống (${stats.total - stats.occupied})` },
                { value: 'OCCUPIED', label: `Có khách (${stats.occupied})` },
              ] as const
            ).map((chip) => {
              const active = statusFilter === chip.value;
              return (
                <button
                  key={chip.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setStatusFilter(chip.value)}
                  className="min-h-[44px] px-3.5 rounded-full border text-[13px] font-bold cursor-pointer transition-colors"
                  style={
                    active
                      ? {
                          backgroundColor: 'var(--color-brand-accent-subtle)',
                          borderColor: 'var(--color-brand-accent)',
                          color: 'var(--color-brand-accent-text)',
                        }
                      : {
                          backgroundColor: 'var(--color-surface-card)',
                          borderColor: 'var(--color-border-strong)',
                          color: 'var(--color-text-secondary)',
                        }
                  }
                >
                  {chip.label}
                </button>
              );
            })}
          </div>
        </section>

        {/* Floor Grid */}
        {!hasLoaded ? (
          <div
            className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-4"
            aria-busy="true"
            aria-label="Đang tải sơ đồ bàn"
          >
            {Array.from({ length: 12 }, (_, idx) => (
              <div
                key={idx}
                className="h-[132px] rounded-2xl border animate-pulse"
                style={{
                  backgroundColor: 'var(--color-surface-subtle)',
                  borderColor: 'var(--color-border-subtle)',
                }}
              />
            ))}
          </div>
        ) : stats.total === 0 ? (
          <div
            className="rounded-2xl border p-8 text-center space-y-3"
            style={{
              backgroundColor: 'var(--color-surface-card)',
              borderColor: 'var(--color-border-subtle)',
            }}
          >
            <p className="text-[14px]" style={{ color: 'var(--color-text-secondary)' }}>
              Quán chưa có bàn nào đang hoạt động.
            </p>
            {isAdmin && (
              <Link
                href="/admin/tables"
                className="inline-flex items-center justify-center min-h-[44px] px-4 rounded-xl text-[14px] font-bold"
                style={{
                  backgroundColor: 'var(--color-brand-primary)',
                  color: 'var(--color-brand-primary-fg)',
                }}
              >
                Thiết lập khu vực & bàn
              </Link>
            )}
          </div>
        ) : totalVisibleTables === 0 ? (
          <div
            className="rounded-2xl border p-8 text-center space-y-3"
            style={{
              backgroundColor: 'var(--color-surface-card)',
              borderColor: 'var(--color-border-subtle)',
            }}
          >
            <p className="text-[14px]" style={{ color: 'var(--color-text-secondary)' }}>
              {statusFilter === 'OCCUPIED'
                ? 'Hiện chưa có bàn nào đang phục vụ.'
                : 'Không có bàn phù hợp bộ lọc đang chọn.'}
            </p>
            <button
              type="button"
              onClick={() => {
                setAreaFilter('ALL');
                setStatusFilter('ALL');
              }}
              className="min-h-[44px] px-4 rounded-xl border text-[13px] font-bold cursor-pointer"
              style={{
                backgroundColor: 'var(--color-surface-subtle)',
                borderColor: 'var(--color-border-strong)',
              }}
            >
              Xem tất cả bàn
            </button>
          </div>
        ) : (
          <div className={networkError ? 'space-y-6 opacity-75' : 'space-y-6'}>
            {visibleAreas.map((area) => {
              const occupiedInArea = area.tables.filter((t) => t.status === 'OCCUPIED').length;
              return (
                <section key={area.id} className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-[18px] font-bold">{area.name}</h2>
                    <span
                      className="text-[13px] font-semibold tabular-nums"
                      style={{ color: 'var(--color-text-secondary)' }}
                    >
                      {occupiedInArea}/{area.tables.length} bàn đang có khách
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-4">
                    {area.tables.map((table) => (
                      <TableCard key={table.id} table={table} nowMs={nowMs} />
                    ))}
                  </div>
                </section>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}

function TableCard({ table, nowMs }: { table: FloorTable; nowMs: number }) {
  if (table.status === 'OCCUPIED') {
    const { order } = table;
    const allDone = order.itemCount > 0 && order.doneCount === order.itemCount;
    return (
      <Link
        href={`/pos?orderId=${encodeURIComponent(order.id)}`}
        className="rounded-2xl border-2 p-3.5 sm:p-4 min-h-[132px] flex flex-col justify-between gap-2 transition-shadow hover:shadow-md"
        style={{
          backgroundColor: 'var(--color-brand-accent-subtle)',
          borderColor: 'var(--color-status-warning)',
        }}
      >
        <div className="flex items-start justify-between gap-2">
          <span className="text-[18px] font-bold">{table.name}</span>
          <span
            className="rounded-full px-2.5 py-0.5 text-[11px] font-bold whitespace-nowrap"
            style={{
              backgroundColor: 'var(--color-status-warning-subtle)',
              color: 'var(--color-status-warning-text)',
            }}
          >
            Có khách
          </span>
        </div>

        <div className="space-y-1">
          <div className="text-[16px] font-bold tabular-nums">{formatVnd(order.total)}</div>
          <div
            className="text-[12px] font-semibold tabular-nums"
            style={{ color: 'var(--color-text-secondary)' }}
          >
            {formatElapsedMinutes(order.submittedAt, nowMs)} · {order.code}
          </div>
          <div
            className="text-[12px] font-bold tabular-nums"
            style={{
              color: allDone
                ? 'var(--color-status-success-text)'
                : 'var(--color-brand-accent-text)',
            }}
          >
            Pha xong {order.doneCount}/{order.itemCount} món
          </div>
        </div>
      </Link>
    );
  }

  return (
    <Link
      href={`/pos?tableId=${encodeURIComponent(table.id)}&mode=dine-in`}
      className="rounded-2xl border p-3.5 sm:p-4 min-h-[132px] flex flex-col justify-between gap-2 transition-shadow hover:shadow-md"
      style={{
        backgroundColor: 'var(--color-surface-card)',
        borderColor: 'var(--color-border-subtle)',
      }}
    >
      <div className="flex items-start justify-between gap-2">
        <span className="text-[18px] font-bold">{table.name}</span>
        <span
          className="rounded-full px-2.5 py-0.5 text-[11px] font-bold whitespace-nowrap"
          style={{
            backgroundColor: 'var(--color-status-success-subtle)',
            color: 'var(--color-status-success-text)',
          }}
        >
          Trống
        </span>
      </div>

      <span className="text-[12px]" style={{ color: 'var(--color-text-muted)' }}>
        Chạm để mở bàn tại POS
      </span>
    </Link>
  );
}
