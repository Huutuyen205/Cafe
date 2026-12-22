'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  FLOOR_FETCH_TIMEOUT_MS,
  FloorFetchTimeoutError,
  fetchFloorJsonWithTimeout,
} from '@/components/floor/floor-utils';
import { useModalFocus } from '@/components/pos/use-modal-focus';
import type { CatalogDto } from '@/modules/catalog/schemas';
import { shouldPollOutOfStockDrawer } from '@/modules/kds/client-policy';

const DRAWER_POLL_INTERVAL_MS = 2000;

interface ApiErrorBody {
  error?: { code?: string; message?: string };
}

type DrawerTab = 'items' | 'modifiers';

interface OutOfStockDrawerProps {
  open: boolean;
  sseOpen: boolean;
  catalogEventVersion: number;
  onClose: () => void;
  onUnauthorized: () => void;
  onForbidden: () => void;
  onStatusMessage: (message: string) => void;
}

/**
 * KDS Out-of-Stock drawer (SCR-05, API-10, API-13).
 * Rule 11: Strictly never renders item or modifier prices/money even though API-10 returns them.
 * Rule 12: Reloads on catalog.changed and handles 409 ITEM_ARCHIVED cleanly.
 * BUG-050: Polls every 2s when open & SSE is not running; successful toggle invalidates earlier GETs.
 */
export function OutOfStockDrawer({
  open,
  sseOpen,
  catalogEventVersion,
  onClose,
  onUnauthorized,
  onForbidden,
  onStatusMessage,
}: OutOfStockDrawerProps) {
  const drawerRef = useRef<HTMLDivElement | null>(null);
  const searchRef = useRef<HTMLInputElement | null>(null);
  useModalFocus(drawerRef, { initialFocusRef: searchRef, active: open });

  const [tab, setTab] = useState<DrawerTab>('items');
  const [search, setSearch] = useState('');
  const [catalog, setCatalog] = useState<CatalogDto>({ categories: [], modifiers: [] });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busyIds, setBusyIds] = useState<Set<string>>(() => new Set());

  const loadSeqRef = useRef(0);
  const abortRef = useRef<AbortController | null>(null);
  const loadingBusyRef = useRef(false);
  const busyIdsRef = useRef<Set<string>>(new Set());
  const mountedRef = useRef(true);

  const loadCatalog = useCallback(
    async (mode: 'manual' | 'poll' = 'manual') => {
      if (mode === 'poll' && (loadingBusyRef.current || busyIdsRef.current.size > 0)) {
        return;
      }
      const seq = ++loadSeqRef.current;
      if (mode !== 'poll') {
        abortRef.current?.abort();
      }
      const controller = new AbortController();
      abortRef.current = controller;
      loadingBusyRef.current = true;
      if (mode !== 'poll') {
        setLoading(true);
        setError(null);
      }
      try {
        const res = await fetchFloorJsonWithTimeout<CatalogDto & ApiErrorBody>(
          '/api/v1/catalog',
          { credentials: 'include', cache: 'no-store', signal: controller.signal },
          FLOOR_FETCH_TIMEOUT_MS,
        );
        if (!mountedRef.current || seq !== loadSeqRef.current) return;
        if (!res.ok) {
          if (res.status === 401) {
            onUnauthorized();
            return;
          }
          if (res.status === 403) {
            onForbidden();
            return;
          }
          setError(res.data?.error?.message || 'Không tải được danh sách thực đơn.');
          return;
        }
        if (!res.data || !Array.isArray(res.data.categories) || !Array.isArray(res.data.modifiers)) {
          setError('Dữ liệu thực đơn trả về không hợp lệ.');
          return;
        }
        setCatalog({
          categories: res.data.categories,
          modifiers: res.data.modifiers,
        });
        setError(null);
      } catch (err) {
        if (!mountedRef.current || seq !== loadSeqRef.current) return;
        if (err instanceof FloorFetchTimeoutError) {
          setError('Quá thời gian tải thực đơn. Vui lòng thử lại.');
          return;
        }
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setError('Không thể kết nối máy chủ để tải thực đơn.');
      } finally {
        if (mountedRef.current && seq === loadSeqRef.current) {
          loadingBusyRef.current = false;
          setLoading(false);
        }
      }
    },
    [onForbidden, onUnauthorized],
  );

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      abortRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(() => {
      void loadCatalog('manual');
    }, 0);
    return () => window.clearTimeout(timer);
  }, [open, catalogEventVersion, loadCatalog]);

  // BUG-050: Fallback 2s polling when drawer is open and SSE is not connected.
  useEffect(() => {
    if (!open || sseOpen) return;
    const tryPoll = () => {
      const ok = shouldPollOutOfStockDrawer({
        open,
        sseOpen,
        visible: typeof document === 'undefined' || document.visibilityState === 'visible',
        online: typeof navigator === 'undefined' || navigator.onLine,
        busyCount: busyIdsRef.current.size,
        loading: loadingBusyRef.current,
      });
      if (ok) {
        void loadCatalog('poll');
      }
    };
    const interval = window.setInterval(tryPoll, DRAWER_POLL_INTERVAL_MS);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') tryPoll();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [loadCatalog, open, sseOpen]);

  useEffect(() => {
    if (!open) return;
    // BUG-065: Lock document scroll while drawer is open so deep-scrolled pages never shift or expose light edges.
    const prevHtmlOverflow = document.documentElement.style.overflow;
    const prevBodyOverflow = document.body.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    document.body.style.overflow = 'hidden';
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && busyIds.size === 0) {
        onClose();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.documentElement.style.overflow = prevHtmlOverflow;
      document.body.style.overflow = prevBodyOverflow;
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [busyIds.size, onClose, open]);

  const toggleAvailability = async (
    kind: 'item' | 'modifier',
    id: string,
    name: string,
    currentlyAvailable: boolean,
  ) => {
    const lockKey = `${kind}:${id}`;
    if (busyIdsRef.current.has(lockKey)) return;
    busyIdsRef.current.add(lockKey);
    setBusyIds((prev) => {
      const next = new Set(prev);
      next.add(lockKey);
      return next;
    });
    setError(null);

    const nextAvailable = !currentlyAvailable;
    const endpoint =
      kind === 'item'
        ? `/api/v1/catalog/items/${encodeURIComponent(id)}/availability`
        : `/api/v1/catalog/modifiers/${encodeURIComponent(id)}/availability`;

    try {
      const res = await fetchFloorJsonWithTimeout<{ id?: string; status?: string } & ApiErrorBody>(
        endpoint,
        {
          method: 'PATCH',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ available: nextAvailable }),
        },
        FLOOR_FETCH_TIMEOUT_MS,
      );
      if (!mountedRef.current) return;
      if (!res.ok) {
        if (res.status === 401) {
          onUnauthorized();
          return;
        }
        if (res.status === 403) {
          onForbidden();
          return;
        }
        const code = res.data?.error?.code;
        if (res.status === 409 && code === 'ITEM_ARCHIVED') {
          setError(
            res.data?.error?.message ||
              'Món này đã ngừng kinh doanh nên không thể đổi trạng thái còn hàng.',
          );
          void loadCatalog();
          return;
        }
        if (res.status === 404) {
          setError('Không tìm thấy món hoặc topping này. Danh sách đang được tải lại.');
          void loadCatalog();
          return;
        }
        setError(res.data?.error?.message || 'Không cập nhật được trạng thái còn/hết.');
        return;
      }

      // BUG-050: Invalidate any earlier in-flight GET /catalog so stale data cannot overwrite this toggle.
      loadSeqRef.current += 1;
      abortRef.current?.abort();
      abortRef.current = null;
      loadingBusyRef.current = false;
      setLoading(false);

      const nextStatus = nextAvailable ? 'AVAILABLE' : 'OUT_OF_STOCK';
      if (kind === 'item') {
        setCatalog((prev) => ({
          ...prev,
          categories: prev.categories.map((cat) => ({
            ...cat,
            items: cat.items.map((it) => (it.id === id ? { ...it, status: nextStatus } : it)),
          })),
        }));
      } else {
        setCatalog((prev) => ({
          ...prev,
          modifiers: prev.modifiers.map((mod) =>
            mod.id === id ? { ...mod, status: nextStatus } : mod,
          ),
        }));
      }
      onStatusMessage(
        nextAvailable ? `Đã mở bán lại: ${name}` : `Đã báo hết hàng: ${name}`,
      );
    } catch (err) {
      if (!mountedRef.current) return;
      if (err instanceof FloorFetchTimeoutError) {
        setError('Quá thời gian cập nhật trạng thái món. Đang tải lại danh sách...');
      } else {
        setError('Mất kết nối máy chủ. Đang tải lại danh sách để kiểm tra trạng thái thật...');
      }
      void loadCatalog();
    } finally {
      busyIdsRef.current.delete(lockKey);
      if (mountedRef.current) {
        setBusyIds((prev) => {
          const next = new Set(prev);
          next.delete(lockKey);
          return next;
        });
      }
    }
  };

  const normalizedQuery = search.trim().toLowerCase();

  const filteredCategories = useMemo(() => {
    return catalog.categories
      .map((cat) => ({
        id: cat.id,
        name: cat.name,
        items: cat.items.filter((item) => {
          if (item.status === 'ARCHIVED') return false;
          if (!normalizedQuery) return true;
          return (
            item.name.toLowerCase().includes(normalizedQuery) ||
            item.code.toLowerCase().includes(normalizedQuery) ||
            cat.name.toLowerCase().includes(normalizedQuery)
          );
        }),
      }))
      .filter((cat) => cat.items.length > 0);
  }, [catalog.categories, normalizedQuery]);

  const filteredModifiers = useMemo(() => {
    return catalog.modifiers.filter((mod) => {
      if (!normalizedQuery) return true;
      return mod.name.toLowerCase().includes(normalizedQuery);
    });
  }, [catalog.modifiers, normalizedQuery]);

  const outOfStockItemCount = useMemo(
    () =>
      catalog.categories.reduce(
        (sum, cat) => sum + cat.items.filter((i) => i.status === 'OUT_OF_STOCK').length,
        0,
      ),
    [catalog.categories],
  );
  const outOfStockModifierCount = useMemo(
    () => catalog.modifiers.filter((m) => m.status === 'OUT_OF_STOCK').length,
    [catalog.modifiers],
  );

  if (!open) return null;

  return (
    <div
      data-kds-oos-backdrop="true"
      className="fixed inset-0 z-50 w-screen h-[100dvh] flex justify-end"
      style={{ backgroundColor: 'rgba(10, 8, 7, 0.72)' }}
      onClick={(e) => {
        if (e.target === e.currentTarget && busyIds.size === 0) onClose();
      }}
    >
      <div
        ref={drawerRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="kds-oos-drawer-title"
        className="w-full sm:w-[420px] h-full flex flex-col border-l shadow-2xl"
        style={{
          backgroundColor: 'var(--color-kds-surface-card)',
          borderColor: 'var(--color-kds-border-subtle)',
          color: 'var(--color-kds-text-primary)',
        }}
      >
        <div
          className="px-4 py-3.5 border-b flex items-center justify-between gap-3"
          style={{
            backgroundColor: 'var(--color-kds-surface-header)',
            borderColor: 'var(--color-kds-border-subtle)',
          }}
        >
          <div>
            <h2 id="kds-oos-drawer-title" className="text-[18px] font-extrabold">
              Báo hết món / Topping
            </h2>
            <p className="text-[12px]" style={{ color: 'var(--color-kds-text-secondary)' }}>
              Cập nhật ngay sang quầy POS để khóa món hết
            </p>
          </div>
          <button
            type="button"
            disabled={busyIds.size > 0}
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] px-3 rounded-xl border text-[14px] font-bold cursor-pointer disabled:opacity-50"
            style={{
              backgroundColor: 'var(--color-kds-surface-card)',
              borderColor: 'var(--color-kds-border-subtle)',
            }}
          >
            Đóng
          </button>
        </div>

        <div className="p-4 space-y-3 border-b" style={{ borderColor: 'var(--color-kds-border-subtle)' }}>
          <div className="grid grid-cols-2 gap-2" role="tablist" aria-label="Nhóm báo hết">
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'items'}
              onClick={() => setTab('items')}
              className="min-h-[44px] px-3 rounded-xl text-[13px] font-extrabold cursor-pointer"
              style={
                tab === 'items'
                  ? { backgroundColor: 'var(--color-kds-accent-amber)', color: '#161210' }
                  : {
                      backgroundColor: 'var(--color-kds-surface-header)',
                      color: 'var(--color-kds-text-secondary)',
                    }
              }
            >
              Món uống / Bánh{outOfStockItemCount > 0 ? ` (${outOfStockItemCount} hết)` : ''}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'modifiers'}
              onClick={() => setTab('modifiers')}
              className="min-h-[44px] px-3 rounded-xl text-[13px] font-extrabold cursor-pointer"
              style={
                tab === 'modifiers'
                  ? { backgroundColor: 'var(--color-kds-accent-amber)', color: '#161210' }
                  : {
                      backgroundColor: 'var(--color-kds-surface-header)',
                      color: 'var(--color-kds-text-secondary)',
                    }
              }
            >
              Topping{outOfStockModifierCount > 0 ? ` (${outOfStockModifierCount} hết)` : ''}
            </button>
          </div>

          <div className="flex items-center gap-2">
            <input
              ref={searchRef}
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={tab === 'items' ? 'Tìm tên món hoặc mã...' : 'Tìm tên topping...'}
              aria-label="Tìm kiếm món hoặc topping"
              className="flex-1 min-h-[44px] px-3.5 rounded-xl border text-[14px]"
              style={{
                backgroundColor: 'var(--color-kds-bg-canvas)',
                borderColor: 'var(--color-kds-border-subtle)',
                color: 'var(--color-kds-text-primary)',
              }}
            />
            <button
              type="button"
              disabled={loading}
              onClick={() => void loadCatalog()}
              className="min-h-[44px] px-3 rounded-xl border text-[13px] font-bold cursor-pointer disabled:opacity-50"
              style={{
                backgroundColor: 'var(--color-kds-surface-header)',
                borderColor: 'var(--color-kds-border-subtle)',
              }}
            >
              {loading ? '...' : 'Tải lại'}
            </button>
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-xl border px-3 py-2.5 text-[13px] font-semibold"
              style={{
                backgroundColor: 'var(--color-kds-void-bg)',
                borderColor: 'var(--color-kds-void-border)',
                color: '#FECACA',
              }}
            >
              {error}
            </div>
          )}
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {loading && catalog.categories.length === 0 ? (
            <p className="text-[14px] text-center py-8" style={{ color: 'var(--color-kds-text-secondary)' }}>
              Đang tải danh sách thực đơn...
            </p>
          ) : tab === 'items' ? (
            filteredCategories.length === 0 ? (
              <p className="text-[14px] text-center py-8" style={{ color: 'var(--color-kds-text-secondary)' }}>
                Không tìm thấy món phù hợp.
              </p>
            ) : (
              filteredCategories.map((cat) => (
                <section key={cat.id} className="space-y-2">
                  <h3
                    className="text-[12px] font-extrabold uppercase tracking-wider"
                    style={{ color: 'var(--color-kds-text-secondary)' }}
                  >
                    {cat.name}
                  </h3>
                  <ul className="space-y-2">
                    {cat.items.map((item) => {
                      const available = item.status === 'AVAILABLE';
                      const busy = busyIds.has(`item:${item.id}`);
                      return (
                        <li
                          key={item.id}
                          data-catalog-item-code={item.code}
                          className="rounded-xl border p-3 flex items-center justify-between gap-3"
                          style={{
                            backgroundColor: available
                              ? 'var(--color-kds-surface-header)'
                              : 'var(--color-kds-void-bg)',
                            borderColor: available
                              ? 'var(--color-kds-border-subtle)'
                              : 'var(--color-kds-void-border)',
                          }}
                        >
                          <div className="min-w-0">
                            <div className="text-[15px] font-bold truncate">{item.name}</div>
                            <div
                              className="text-[12px] font-semibold flex items-center gap-2"
                              style={{ color: 'var(--color-kds-text-secondary)' }}
                            >
                              <span className="font-mono">{item.code}</span>
                              <span>·</span>
                              <span
                                style={{
                                  color: available ? '#86EFAC' : '#FCA5A5',
                                }}
                              >
                                {available ? 'Còn hàng' : 'Hết hàng'}
                              </span>
                            </div>
                          </div>

                          <button
                            type="button"
                            disabled={busy}
                            aria-pressed={!available}
                            onClick={() =>
                              void toggleAvailability('item', item.id, item.name, available)
                            }
                            className="shrink-0 min-h-[44px] min-w-[104px] px-3 rounded-xl text-[13px] font-extrabold cursor-pointer disabled:opacity-50"
                            style={
                              available
                                ? {
                                    backgroundColor: 'var(--color-kds-danger-bg)',
                                    color: '#FFFFFF',
                                  }
                                : {
                                    backgroundColor: 'var(--color-kds-success-bg)',
                                    color: '#FFFFFF',
                                  }
                            }
                          >
                            {busy ? 'Đang lưu...' : available ? 'Báo hết' : 'Mở lại'}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              ))
            )
          ) : filteredModifiers.length === 0 ? (
            <p className="text-[14px] text-center py-8" style={{ color: 'var(--color-kds-text-secondary)' }}>
              Không tìm thấy topping phù hợp.
            </p>
          ) : (
            <ul className="space-y-2">
              {filteredModifiers.map((mod) => {
                const available = mod.status === 'AVAILABLE';
                const busy = busyIds.has(`modifier:${mod.id}`);
                return (
                  <li
                    key={mod.id}
                    data-catalog-modifier-id={mod.id}
                    className="rounded-xl border p-3 flex items-center justify-between gap-3"
                    style={{
                      backgroundColor: available
                        ? 'var(--color-kds-surface-header)'
                        : 'var(--color-kds-void-bg)',
                      borderColor: available
                        ? 'var(--color-kds-border-subtle)'
                        : 'var(--color-kds-void-border)',
                    }}
                  >
                    <div className="min-w-0">
                      <div className="text-[15px] font-bold truncate">{mod.name}</div>
                      <div
                        className="text-[12px] font-semibold"
                        style={{ color: available ? '#86EFAC' : '#FCA5A5' }}
                      >
                        {available ? 'Còn hàng' : 'Hết hàng'}
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={busy}
                      aria-pressed={!available}
                      onClick={() =>
                        void toggleAvailability('modifier', mod.id, mod.name, available)
                      }
                      className="shrink-0 min-h-[44px] min-w-[104px] px-3 rounded-xl text-[13px] font-extrabold cursor-pointer disabled:opacity-50"
                      style={
                        available
                          ? {
                              backgroundColor: 'var(--color-kds-danger-bg)',
                              color: '#FFFFFF',
                            }
                          : {
                              backgroundColor: 'var(--color-kds-success-bg)',
                              color: '#FFFFFF',
                            }
                      }
                    >
                      {busy ? 'Đang lưu...' : available ? 'Báo hết' : 'Mở lại'}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
