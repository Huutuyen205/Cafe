'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AdminShell } from '@/components/admin/admin-shell';
import { RoleGuard } from '@/components/auth/role-guard';
import { AreaModal, TableModal } from '@/components/floor/floor-modals';
import {
  countAreaStats,
  countFloorStats,
  FLOOR_FETCH_TIMEOUT_MS,
  FloorFetchTimeoutError,
  fetchFloorJsonWithTimeout,
  mapFloorError,
  reverifyRoleAfterForbidden,
  type EditableTableContext,
  type FloorApiErrorBody,
} from '@/components/floor/floor-utils';
import type { UserPublicDto, UserRoleType } from '@/modules/auth/schemas';
import type { FloorArea, FloorDto, FloorTable } from '@/modules/floor/schemas';

const ADMIN_ROLES: readonly UserRoleType[] = ['OWNER', 'MANAGER'];
type ActiveFilter = 'ALL' | 'ACTIVE' | 'INACTIVE';
type AccessState =
  | { kind: 'ok' }
  | { kind: 'verifying' }
  | { kind: 'denied'; message: string }
  | { kind: 'error'; message: string };

export default function AdminTablesPage() {
  return (
    <RoleGuard allowedRoles={ADMIN_ROLES} surface="light">
      {(currentUser) => <AdminTablesContent currentUser={currentUser} />}
    </RoleGuard>
  );
}

function AdminTablesContent({ currentUser }: { currentUser: UserPublicDto }) {
  const router = useRouter();

  const [floor, setFloor] = useState<FloorDto>({ areas: [] });
  const [loading, setLoading] = useState(true);
  const [hasSucceededOnce, setHasSucceededOnce] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [accessState, setAccessState] = useState<AccessState>({ kind: 'ok' });

  const [selectedAreaId, setSelectedAreaId] = useState<string>('');
  const [activeFilter, setActiveFilter] = useState<ActiveFilter>('ALL');
  const [toggling, setToggling] = useState<Record<string, boolean>>({});
  const togglingRef = useRef<Set<string>>(new Set());

  const [areaModal, setAreaModal] = useState<{ open: boolean; editing: FloorArea | null }>({
    open: false,
    editing: null,
  });
  const [tableModal, setTableModal] = useState<{
    open: boolean;
    editing: EditableTableContext | null;
  }>({
    open: false,
    editing: null,
  });

  const loadSeqRef = useRef(0);
  const loadAbortRef = useRef<AbortController | null>(null);
  const verifyAbortRef = useRef<AbortController | null>(null);
  const accessRevokedRef = useRef(false);
  const mountedRef = useRef(true);

  const clearSensitiveAndStop = useCallback(() => {
    accessRevokedRef.current = true;
    loadSeqRef.current += 1;
    loadAbortRef.current?.abort();
    setFloor({ areas: [] });
    setHasSucceededOnce(false);
    setLoading(false);
    setSelectedAreaId('');
    setLoadError(null);
    setToast(null);
    togglingRef.current.clear();
    setToggling({});
    setAreaModal({ open: false, editing: null });
    setTableModal({ open: false, editing: null });
  }, []);

  const verifyAccessAfterForbidden = useCallback(async () => {
    verifyAbortRef.current?.abort();
    const controller = new AbortController();
    verifyAbortRef.current = controller;
    setAccessState({ kind: 'verifying' });
    try {
      const result = await reverifyRoleAfterForbidden(ADMIN_ROLES, controller.signal);
      if (!mountedRef.current || controller.signal.aborted) return;
      if (result.kind === 'redirect') {
        router.replace(result.to);
        return;
      }
      setAccessState(result);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      if (mountedRef.current) {
        setAccessState({
          kind: 'error',
          message: 'Không thể xác minh lại quyền truy cập. Vui lòng thử lại hoặc đăng nhập lại.',
        });
      }
    }
  }, [router]);

  const handleUnauthorized = useCallback(() => {
    clearSensitiveAndStop();
    setAccessState({ kind: 'verifying' });
    router.replace('/login');
  }, [clearSensitiveAndStop, router]);

  const handleForbidden = useCallback(() => {
    clearSensitiveAndStop();
    void verifyAccessAfterForbidden();
  }, [clearSensitiveAndStop, verifyAccessAfterForbidden]);

  const showToast = useCallback((kind: 'ok' | 'err', text: string) => {
    setToast({ kind, text });
  }, []);

  useEffect(() => {
    if (!toast || toast.kind !== 'ok') return;
    const timer = window.setTimeout(() => setToast(null), 4000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const loadFloor = useCallback(async (): Promise<FloorDto | null> => {
    if (accessRevokedRef.current) return null;
    const seq = ++loadSeqRef.current;
    loadAbortRef.current?.abort();
    const controller = new AbortController();
    loadAbortRef.current = controller;

    try {
      const res = await fetchFloorJsonWithTimeout<FloorDto & FloorApiErrorBody>(
        '/api/v1/floor?includeInactive=1',
        {
          credentials: 'include',
          cache: 'no-store',
          signal: controller.signal,
        },
        FLOOR_FETCH_TIMEOUT_MS,
      );
      if (!mountedRef.current || accessRevokedRef.current || seq !== loadSeqRef.current) {
        return null;
      }
      if (!res.ok) {
        if (res.status === 401) {
          handleUnauthorized();
          return null;
        }
        if (res.status === 403) {
          handleForbidden();
          return null;
        }
        setLoadError(
          mapFloorError(res.status, res.data, 'Không tải được danh sách khu vực và bàn.').message,
        );
        return null;
      }
      if (!res.data || !Array.isArray(res.data.areas)) {
        setLoadError('Dữ liệu khu vực và bàn trả về không hợp lệ. Vui lòng bấm Tải lại.');
        return null;
      }
      const nextFloor: FloorDto = { areas: res.data.areas };
      setLoadError(null);
      setFloor(nextFloor);
      setHasSucceededOnce(true);
      return nextFloor;
    } catch (err) {
      if (!mountedRef.current || accessRevokedRef.current || seq !== loadSeqRef.current) {
        return null;
      }
      if (err instanceof FloorFetchTimeoutError) {
        setLoadError('Quá thời gian kết nối máy chủ. Kiểm tra mạng rồi bấm Tải lại.');
        return null;
      }
      if (err instanceof DOMException && err.name === 'AbortError') return null;
      setLoadError('Không thể kết nối máy chủ. Kiểm tra mạng rồi bấm Tải lại.');
      return null;
    } finally {
      if (mountedRef.current && seq === loadSeqRef.current) {
        setLoading(false);
      }
    }
  }, [handleForbidden, handleUnauthorized]);

  useEffect(() => {
    mountedRef.current = true;
    const timer = window.setTimeout(() => {
      void loadFloor();
    }, 0);
    return () => {
      mountedRef.current = false;
      window.clearTimeout(timer);
      loadAbortRef.current?.abort();
      verifyAbortRef.current?.abort();
    };
  }, [loadFloor]);

  const currentArea = useMemo(() => {
    if (floor.areas.length === 0) return null;
    return floor.areas.find((a) => a.id === selectedAreaId) ?? floor.areas[0] ?? null;
  }, [floor.areas, selectedAreaId]);

  const floorStats = useMemo(() => countFloorStats(floor), [floor]);

  const filteredTables = useMemo(() => {
    if (!currentArea) return [];
    return currentArea.tables.filter((table) => {
      if (activeFilter === 'ACTIVE') return table.active;
      if (activeFilter === 'INACTIVE') return !table.active;
      return true;
    });
  }, [activeFilter, currentArea]);

  const toggleTableActive = async (table: FloorTable) => {
    const key = `table:${table.id}`;
    if (togglingRef.current.has(key)) return;
    const nextActive = !table.active;

    togglingRef.current.add(key);
    setToggling((prev) => ({ ...prev, [key]: true }));
    try {
      const res = await fetch(`/api/v1/tables/${table.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ active: nextActive }),
      });
      const body = (await res.json().catch(() => null)) as FloorApiErrorBody | null;
      if (!res.ok) {
        if (res.status === 401) {
          handleUnauthorized();
          return;
        }
        if (res.status === 403) {
          handleForbidden();
          return;
        }
        const mapped = mapFloorError(res.status, body, 'Không đổi được trạng thái bàn.');
        showToast('err', mapped.message);
        if (mapped.shouldReload) {
          await loadFloor();
        }
        return;
      }
      await loadFloor();
      showToast(
        'ok',
        nextActive ? `Đã bật lại bàn "${table.name}".` : `Đã tạm ngưng bàn "${table.name}".`,
      );
    } catch {
      showToast('err', 'Lỗi kết nối máy chủ. Không thể cập nhật trạng thái bàn.');
    } finally {
      togglingRef.current.delete(key);
      if (mountedRef.current && !accessRevokedRef.current) {
        setToggling((prev) => ({ ...prev, [key]: false }));
      }
    }
  };

  if (accessState.kind !== 'ok') {
    return (
      <main
        className="min-h-screen flex items-center justify-center p-6"
        style={{ backgroundColor: 'var(--color-bg-canvas)' }}
      >
        <div
          className="w-full max-w-md rounded-2xl border p-6 text-center space-y-4"
          style={{
            backgroundColor: 'var(--color-surface-card)',
            borderColor: 'var(--color-border-subtle)',
          }}
        >
          {accessState.kind === 'verifying' ? (
            <p className="text-[14px] font-medium" style={{ color: 'var(--color-text-secondary)' }}>
              Đang kiểm tra lại quyền truy cập...
            </p>
          ) : (
            <>
              <h1 className="text-[18px] font-bold">Không có quyền truy cập</h1>
              <p
                role="alert"
                className="text-[13px] font-medium"
                style={{ color: 'var(--color-status-danger-text)' }}
              >
                {accessState.message}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => void verifyAccessAfterForbidden()}
                  className="min-h-[44px] px-4 rounded-xl border text-[13px] font-semibold cursor-pointer"
                  style={{
                    backgroundColor: 'var(--color-surface-subtle)',
                    borderColor: 'var(--color-border-strong)',
                  }}
                >
                  Kiểm tra lại quyền
                </button>
                <button
                  type="button"
                  onClick={() => router.replace('/login')}
                  className="min-h-[44px] px-4 rounded-xl text-[13px] font-bold cursor-pointer"
                  style={{
                    backgroundColor: 'var(--color-brand-primary)',
                    color: 'var(--color-brand-primary-fg)',
                  }}
                >
                  Đăng nhập lại
                </button>
              </div>
            </>
          )}
        </div>
      </main>
    );
  }

  return (
    <AdminShell currentUser={currentUser}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[22px] font-bold">Quản trị khu vực và bàn</h1>
          <p className="text-[13px]" style={{ color: 'var(--color-text-secondary)' }}>
            {hasSucceededOnce
              ? `Thiết lập khu vực, sắp xếp thứ tự bàn và bật/tắt bàn trống (${floor.areas.length} khu vực · ${floorStats.total} bàn).`
              : 'Thiết lập khu vực, sắp xếp thứ tự bàn và bật/tắt bàn trống.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/tables"
            className="inline-flex items-center justify-center min-h-[44px] px-4 rounded-xl border text-[13px] font-semibold"
            style={{
              backgroundColor: 'var(--color-surface-card)',
              borderColor: 'var(--color-border-strong)',
            }}
          >
            Xem sơ đồ bán hàng
          </Link>
          <button
            type="button"
            disabled={loading}
            onClick={() => {
              setLoading(true);
              void loadFloor();
            }}
            className="min-h-[44px] px-4 rounded-xl border text-[13px] font-semibold cursor-pointer disabled:opacity-50"
            style={{
              backgroundColor: 'var(--color-surface-card)',
              borderColor: 'var(--color-border-strong)',
            }}
          >
            Tải lại
          </button>
        </div>
      </div>

      {toast && (
        <div
          role={toast.kind === 'ok' ? 'status' : 'alert'}
          className="rounded-xl border px-4 py-3 text-[13px] font-semibold flex items-center justify-between gap-3"
          style={{
            backgroundColor:
              toast.kind === 'ok'
                ? 'var(--color-status-success-subtle)'
                : 'var(--color-status-danger-subtle)',
            borderColor:
              toast.kind === 'ok'
                ? 'var(--color-status-success)'
                : 'var(--color-status-danger)',
            color:
              toast.kind === 'ok'
                ? 'var(--color-status-success-text)'
                : 'var(--color-status-danger-text)',
          }}
        >
          <span>{toast.text}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="min-h-[44px] px-2 underline cursor-pointer shrink-0"
          >
            Đóng
          </button>
        </div>
      )}

      {loadError && (
        <div
          role="alert"
          className="rounded-xl border px-4 py-3 text-[13px] font-semibold flex flex-wrap items-center justify-between gap-3"
          style={{
            backgroundColor: 'var(--color-status-danger-subtle)',
            borderColor: 'var(--color-status-danger)',
            color: 'var(--color-status-danger-text)',
          }}
        >
          <span>{loadError}</span>
          <button
            type="button"
            onClick={() => {
              setLoading(true);
              void loadFloor();
            }}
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
        <div
          className="grid grid-cols-1 lg:grid-cols-[340px_1fr] gap-5"
          aria-busy="true"
          aria-label="Đang tải khu vực và bàn"
        >
          <div
            className="rounded-2xl border p-4 space-y-3"
            style={{
              backgroundColor: 'var(--color-surface-card)',
              borderColor: 'var(--color-border-subtle)',
            }}
          >
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-14 rounded-xl animate-pulse"
                style={{ backgroundColor: 'var(--color-surface-subtle)' }}
              />
            ))}
          </div>
          <div
            className="rounded-2xl border p-4 space-y-3"
            style={{
              backgroundColor: 'var(--color-surface-card)',
              borderColor: 'var(--color-border-subtle)',
            }}
          >
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div
                key={n}
                className="h-12 rounded-xl animate-pulse"
                style={{ backgroundColor: 'var(--color-surface-subtle)' }}
              />
            ))}
          </div>
        </div>
      ) : !hasSucceededOnce ? null : floor.areas.length === 0 ? (
        <div
          className="rounded-2xl border p-8 text-center space-y-3"
          style={{
            backgroundColor: 'var(--color-surface-card)',
            borderColor: 'var(--color-border-subtle)',
          }}
        >
          <p className="text-[14px]" style={{ color: 'var(--color-text-secondary)' }}>
            Chưa có khu vực nào. Hãy tạo khu vực đầu tiên (vd: Tầng 1).
          </p>
          <button
            type="button"
            onClick={() => setAreaModal({ open: true, editing: null })}
            className="min-h-[44px] px-4 rounded-xl text-[14px] font-bold cursor-pointer"
            style={{
              backgroundColor: 'var(--color-brand-primary)',
              color: 'var(--color-brand-primary-fg)',
            }}
          >
            + Thêm khu vực
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-[340px_1fr] gap-5 items-start">
          {/* LEFT COLUMN (Desktop) / TOP STRIP (Mobile): AREAS */}
          <section
            className="rounded-2xl border p-4 space-y-3"
            style={{
              backgroundColor: 'var(--color-surface-card)',
              borderColor: 'var(--color-border-subtle)',
            }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-[16px] font-bold">Khu vực ({floor.areas.length})</h2>
              <button
                type="button"
                onClick={() => setAreaModal({ open: true, editing: null })}
                className="min-h-[44px] px-3.5 rounded-xl text-[13px] font-bold cursor-pointer"
                style={{
                  backgroundColor: 'var(--color-brand-primary)',
                  color: 'var(--color-brand-primary-fg)',
                }}
              >
                + Thêm khu vực
              </button>
            </div>

            {/* Mobile horizontal area chips */}
            <div className="lg:hidden space-y-2.5">
              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                {floor.areas.map((area) => {
                  const selected = currentArea?.id === area.id;
                  return (
                    <button
                      key={area.id}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => setSelectedAreaId(area.id)}
                      className="whitespace-nowrap min-h-[44px] px-3.5 rounded-xl border text-[13px] font-bold cursor-pointer"
                      style={
                        selected
                          ? {
                              backgroundColor: 'var(--color-brand-accent-subtle)',
                              borderColor: 'var(--color-brand-accent)',
                              color: 'var(--color-brand-accent-text)',
                            }
                          : {
                              backgroundColor: 'var(--color-surface-subtle)',
                              borderColor: 'var(--color-border-subtle)',
                              color: 'var(--color-text-secondary)',
                            }
                      }
                    >
                      {area.name} ({area.tables.length})
                      {!area.active ? ' · Ngưng' : ''}
                    </button>
                  );
                })}
              </div>

              {currentArea && (
                <div className="flex items-center justify-between gap-2 pt-1">
                  <div className="text-[12px]" style={{ color: 'var(--color-text-secondary)' }}>
                    Thứ tự {currentArea.sortOrder} ·{' '}
                    {currentArea.active ? 'Đang dùng' : 'Tạm ngưng'}
                  </div>
                  <button
                    type="button"
                    onClick={() => setAreaModal({ open: true, editing: currentArea })}
                    className="min-h-[44px] px-3.5 rounded-xl border text-[13px] font-semibold cursor-pointer"
                    style={{
                      backgroundColor: 'var(--color-surface-subtle)',
                      borderColor: 'var(--color-border-strong)',
                    }}
                  >
                    Sửa khu vực
                  </button>
                </div>
              )}
            </div>

            {/* Desktop vertical area list */}
            <div className="hidden lg:block space-y-2">
              {floor.areas.map((area) => {
                const selected = currentArea?.id === area.id;
                const aStats = countAreaStats(area);
                return (
                  <div
                    key={area.id}
                    className="rounded-xl border p-3 flex items-center justify-between gap-2 transition-colors"
                    style={
                      selected
                        ? {
                            backgroundColor: 'var(--color-brand-accent-subtle)',
                            borderColor: 'var(--color-brand-accent)',
                          }
                        : {
                            backgroundColor: 'var(--color-bg-canvas)',
                            borderColor: 'var(--color-border-subtle)',
                          }
                    }
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedAreaId(area.id)}
                      className="flex-1 min-w-0 text-left min-h-[44px] cursor-pointer space-y-1"
                    >
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-[14px] truncate">{area.name}</span>
                        <span
                          className="rounded-full px-2 py-0.5 text-[11px] font-bold"
                          style={
                            area.active
                              ? {
                                  backgroundColor: 'var(--color-status-success-subtle)',
                                  color: 'var(--color-status-success-text)',
                                }
                              : {
                                  backgroundColor: 'var(--color-surface-disabled)',
                                  color: 'var(--color-text-secondary)',
                                }
                          }
                        >
                          {area.active ? 'Đang dùng' : 'Tạm ngưng'}
                        </span>
                      </div>
                      <div
                        className="text-[12px] tabular-nums"
                        style={{ color: 'var(--color-text-secondary)' }}
                      >
                        Thứ tự {area.sortOrder} · {aStats.total} bàn ({aStats.occupied} có khách)
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => setAreaModal({ open: true, editing: area })}
                      className="min-h-[44px] px-3 rounded-xl border text-[12px] font-semibold cursor-pointer shrink-0"
                      style={{
                        backgroundColor: 'var(--color-surface-card)',
                        borderColor: 'var(--color-border-strong)',
                      }}
                    >
                      Sửa
                    </button>
                  </div>
                );
              })}
            </div>
          </section>

          {/* RIGHT COLUMN: TABLES IN SELECTED AREA */}
          {currentArea && (
            <section className="space-y-4 min-w-0">
              <div
                className="rounded-2xl border p-4 space-y-3"
                style={{
                  backgroundColor: 'var(--color-surface-card)',
                  borderColor: 'var(--color-border-subtle)',
                }}
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 className="text-[18px] font-bold">Bàn — {currentArea.name}</h2>
                      <span
                        className="rounded-full px-2.5 py-0.5 text-[12px] font-bold"
                        style={
                          currentArea.active
                            ? {
                                backgroundColor: 'var(--color-status-success-subtle)',
                                color: 'var(--color-status-success-text)',
                              }
                            : {
                                backgroundColor: 'var(--color-surface-disabled)',
                                color: 'var(--color-text-secondary)',
                              }
                        }
                      >
                        {currentArea.active ? 'Khu đang dùng' : 'Khu tạm ngưng'}
                      </span>
                    </div>
                    <p
                      className="text-[12px] tabular-nums mt-0.5"
                      style={{ color: 'var(--color-text-secondary)' }}
                    >
                      Hiển thị {filteredTables.length}/{currentArea.tables.length} bàn
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      aria-label="Lọc trạng thái hoạt động bàn"
                      value={activeFilter}
                      onChange={(e) => setActiveFilter(e.target.value as ActiveFilter)}
                      className="min-h-[44px] rounded-xl border px-3 text-[13px]"
                      style={{
                        backgroundColor: 'var(--color-bg-canvas)',
                        borderColor: 'var(--color-border-strong)',
                      }}
                    >
                      <option value="ALL">Tất cả bàn</option>
                      <option value="ACTIVE">Đang dùng</option>
                      <option value="INACTIVE">Tạm ngưng</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => setTableModal({ open: true, editing: null })}
                      className="min-h-[44px] px-4 rounded-xl text-[14px] font-bold cursor-pointer"
                      style={{
                        backgroundColor: 'var(--color-brand-primary)',
                        color: 'var(--color-brand-primary-fg)',
                      }}
                    >
                      + Thêm bàn
                    </button>
                  </div>
                </div>

                {!currentArea.active && (
                  <div
                    className="rounded-xl border px-3.5 py-2.5 text-[12px] font-medium"
                    style={{
                      backgroundColor: 'var(--color-status-warning-subtle)',
                      borderColor: 'var(--color-status-warning)',
                      color: 'var(--color-status-warning-text)',
                    }}
                  >
                    Khu vực đang tạm ngưng: toàn bộ bàn thuộc khu này đang ẩn trên sơ đồ bán hàng,
                    cờ bật/tắt riêng của từng bàn vẫn được giữ nguyên (DEC-023).
                  </div>
                )}
              </div>

              {filteredTables.length === 0 ? (
                <div
                  className="rounded-2xl border p-8 text-center space-y-3"
                  style={{
                    backgroundColor: 'var(--color-surface-card)',
                    borderColor: 'var(--color-border-subtle)',
                  }}
                >
                  <p className="text-[14px]" style={{ color: 'var(--color-text-secondary)' }}>
                    {currentArea.tables.length === 0
                      ? 'Khu vực này chưa có bàn nào.'
                      : 'Không có bàn nào khớp bộ lọc đang chọn.'}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      if (currentArea.tables.length === 0) {
                        setTableModal({ open: true, editing: null });
                      } else {
                        setActiveFilter('ALL');
                      }
                    }}
                    className="min-h-[44px] px-4 rounded-xl text-[14px] font-bold cursor-pointer"
                    style={{
                      backgroundColor: 'var(--color-brand-primary)',
                      color: 'var(--color-brand-primary-fg)',
                    }}
                  >
                    {currentArea.tables.length === 0 ? '+ Thêm bàn' : 'Xem tất cả bàn'}
                  </button>
                </div>
              ) : (
                <>
                  {/* Desktop table */}
                  <div
                    className="hidden md:block rounded-2xl border overflow-hidden"
                    style={{
                      backgroundColor: 'var(--color-surface-card)',
                      borderColor: 'var(--color-border-subtle)',
                    }}
                  >
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr
                            className="border-b text-[12px] font-bold uppercase"
                            style={{
                              backgroundColor: 'var(--color-surface-subtle)',
                              borderColor: 'var(--color-border-subtle)',
                              color: 'var(--color-text-secondary)',
                            }}
                          >
                            <th className="px-4 py-3">Thứ tự</th>
                            <th className="px-4 py-3">Tên bàn</th>
                            <th className="px-4 py-3">Hoạt động</th>
                            <th className="px-4 py-3">Phục vụ</th>
                            <th className="px-4 py-3 text-right">Thao tác</th>
                          </tr>
                        </thead>
                        <tbody>
                          {filteredTables.map((table) => {
                            const busy = Boolean(toggling[`table:${table.id}`]);
                            const occupied = table.status === 'OCCUPIED';
                            return (
                              <tr
                                key={table.id}
                                className="border-b text-[13px]"
                                style={{ borderColor: 'var(--color-border-subtle)' }}
                              >
                                <td className="px-4 py-3 font-semibold tabular-nums">
                                  {table.sortOrder}
                                </td>
                                <td className="px-4 py-3 font-bold">{table.name}</td>
                                <td className="px-4 py-3">
                                  <span
                                    className="rounded-full px-2.5 py-0.5 text-[12px] font-bold"
                                    style={
                                      table.active
                                        ? {
                                            backgroundColor: 'var(--color-status-success-subtle)',
                                            color: 'var(--color-status-success-text)',
                                          }
                                        : {
                                            backgroundColor: 'var(--color-surface-disabled)',
                                            color: 'var(--color-text-secondary)',
                                          }
                                    }
                                  >
                                    {table.active ? 'Đang dùng' : 'Tạm ngưng'}
                                  </span>
                                </td>
                                <td className="px-4 py-3">
                                  <span
                                    className="rounded-full px-2.5 py-0.5 text-[12px] font-bold"
                                    style={
                                      occupied
                                        ? {
                                            backgroundColor: 'var(--color-status-warning-subtle)',
                                            color: 'var(--color-status-warning-text)',
                                          }
                                        : {
                                            backgroundColor: 'var(--color-surface-subtle)',
                                            color: 'var(--color-text-secondary)',
                                          }
                                    }
                                  >
                                    {occupied ? 'Có khách' : 'Trống'}
                                  </span>
                                  {occupied && (
                                    <span
                                      className="block text-[11px] mt-0.5"
                                      style={{ color: 'var(--color-status-warning-text)' }}
                                    >
                                      Không thể tắt khi đang có khách
                                    </span>
                                  )}
                                </td>
                                <td className="px-4 py-3">
                                  <div className="flex justify-end gap-2">
                                    <button
                                      type="button"
                                      disabled={busy}
                                      onClick={() => void toggleTableActive(table)}
                                      className="min-h-[44px] px-3 rounded-xl border text-[12px] font-bold cursor-pointer disabled:opacity-50"
                                      style={
                                        table.active
                                          ? {
                                              backgroundColor: 'var(--color-status-danger-subtle)',
                                              borderColor: 'var(--color-status-danger)',
                                              color: 'var(--color-status-danger-text)',
                                            }
                                          : {
                                              backgroundColor: 'var(--color-status-success-subtle)',
                                              borderColor: 'var(--color-status-success)',
                                              color: 'var(--color-status-success-text)',
                                            }
                                      }
                                    >
                                      {busy
                                        ? 'Đang lưu...'
                                        : table.active
                                          ? 'Tạm ngưng'
                                          : 'Bật lại'}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setTableModal({
                                          open: true,
                                          editing: { table, areaId: currentArea.id },
                                        })
                                      }
                                      className="min-h-[44px] px-3.5 rounded-xl border text-[13px] font-semibold cursor-pointer"
                                      style={{
                                        backgroundColor: 'var(--color-surface-subtle)',
                                        borderColor: 'var(--color-border-strong)',
                                      }}
                                    >
                                      Sửa
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* Mobile vertical cards (390px) */}
                  <div className="md:hidden space-y-3">
                    {filteredTables.map((table) => {
                      const busy = Boolean(toggling[`table:${table.id}`]);
                      const occupied = table.status === 'OCCUPIED';
                      return (
                        <article
                          key={table.id}
                          className="rounded-2xl border p-4 space-y-3"
                          style={{
                            backgroundColor: 'var(--color-surface-card)',
                            borderColor: 'var(--color-border-subtle)',
                          }}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <h3 className="text-[16px] font-bold">{table.name}</h3>
                              <p
                                className="text-[12px] tabular-nums"
                                style={{ color: 'var(--color-text-secondary)' }}
                              >
                                Thứ tự {table.sortOrder} · {occupied ? 'Có khách' : 'Trống'}
                              </p>
                            </div>
                            <span
                              className="rounded-full px-2.5 py-0.5 text-[12px] font-bold"
                              style={
                                table.active
                                  ? {
                                      backgroundColor: 'var(--color-status-success-subtle)',
                                      color: 'var(--color-status-success-text)',
                                    }
                                  : {
                                      backgroundColor: 'var(--color-surface-disabled)',
                                      color: 'var(--color-text-secondary)',
                                    }
                              }
                            >
                              {table.active ? 'Đang dùng' : 'Tạm ngưng'}
                            </span>
                          </div>

                          {occupied && (
                            <p
                              className="text-[12px] font-medium"
                              style={{ color: 'var(--color-status-warning-text)' }}
                            >
                              Đang phục vụ khách — không thể tắt hoặc đổi khu.
                            </p>
                          )}

                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void toggleTableActive(table)}
                              className="flex-1 min-h-[44px] px-3 rounded-xl border text-[13px] font-bold cursor-pointer disabled:opacity-50"
                              style={
                                table.active
                                  ? {
                                      backgroundColor: 'var(--color-status-danger-subtle)',
                                      borderColor: 'var(--color-status-danger)',
                                      color: 'var(--color-status-danger-text)',
                                    }
                                  : {
                                      backgroundColor: 'var(--color-status-success-subtle)',
                                      borderColor: 'var(--color-status-success)',
                                      color: 'var(--color-status-success-text)',
                                    }
                              }
                            >
                              {busy ? 'Đang lưu...' : table.active ? 'Tạm ngưng' : 'Bật lại'}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setTableModal({
                                  open: true,
                                  editing: { table, areaId: currentArea.id },
                                })
                              }
                              className="min-h-[44px] px-4 rounded-xl border text-[13px] font-bold cursor-pointer"
                              style={{
                                backgroundColor: 'var(--color-surface-subtle)',
                                borderColor: 'var(--color-border-strong)',
                              }}
                            >
                              Sửa
                            </button>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                </>
              )}
            </section>
          )}
        </div>
      )}

      {areaModal.open && (
        <AreaModal
          editing={areaModal.editing}
          onClose={() => setAreaModal({ open: false, editing: null })}
          onUnauthorized={handleUnauthorized}
          onForbidden={handleForbidden}
          onConflictReload={async () => {
            await loadFloor();
          }}
          onSaved={async (msg, savedAreaId) => {
            setAreaModal({ open: false, editing: null });
            await loadFloor();
            if (savedAreaId) setSelectedAreaId(savedAreaId);
            showToast('ok', msg);
          }}
        />
      )}

      {tableModal.open && (
        <TableModal
          editing={tableModal.editing}
          areas={floor.areas}
          defaultAreaId={currentArea?.id ?? floor.areas[0]?.id ?? ''}
          onClose={() => setTableModal({ open: false, editing: null })}
          onUnauthorized={handleUnauthorized}
          onForbidden={handleForbidden}
          onConflictReload={async () => {
            await loadFloor();
          }}
          onSaved={async (msg, targetAreaId) => {
            setTableModal({ open: false, editing: null });
            await loadFloor();
            if (targetAreaId) setSelectedAreaId(targetAreaId);
            showToast('ok', msg);
          }}
        />
      )}
    </AdminShell>
  );
}
