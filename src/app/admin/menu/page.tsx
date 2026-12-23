'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AdminShell } from '@/components/admin/admin-shell';
import { RoleGuard } from '@/components/auth/role-guard';
import {
  CategoryModal,
  ItemModal,
  ModifierModal,
} from '@/components/catalog/catalog-modals';
import { ItemImageModal } from '@/components/catalog/item-image-modal';
import { ProductImage } from '@/components/catalog/product-image';
import {
  CATEGORY_STATUS_LABELS,
  ITEM_STATUS_LABELS,
  MODIFIER_STATUS_LABELS,
  flattenCatalogItems,
  formatVnd,
  mapCatalogError,
  type ApiErrorBody,
  type CategoryDto,
  type FlattenedItem,
  type ItemStatus,
  type ModifierStatus,
} from '@/components/catalog/catalog-utils';
import type { UserPublicDto, UserRoleType } from '@/modules/auth/schemas';
import type { CatalogDto, ModifierDto } from '@/modules/catalog/schemas';

const ADMIN_ROLES: readonly UserRoleType[] = ['OWNER', 'MANAGER'];
type MenuTab = 'items' | 'categories' | 'modifiers';

export default function AdminMenuPage() {
  return (
    <RoleGuard allowedRoles={ADMIN_ROLES} surface="light">
      {(currentUser) => <AdminMenuContent currentUser={currentUser} />}
    </RoleGuard>
  );
}

function AdminMenuContent({ currentUser }: { currentUser: UserPublicDto }) {
  const router = useRouter();

  const [tab, setTab] = useState<MenuTab>('items');
  const [catalog, setCatalog] = useState<CatalogDto>({ categories: [], modifiers: [] });
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  // Filters for Items tab
  const [itemQuery, setItemQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [itemStatusFilter, setItemStatusFilter] = useState<ItemStatus | ''>('');

  // Filters for Modifiers tab
  const [modifierQuery, setModifierQuery] = useState('');
  const [modifierStatusFilter, setModifierStatusFilter] = useState<ModifierStatus | ''>('');

  // Per-row quick availability toggle lock (state + synchronous ref for BUG-061)
  const [toggling, setToggling] = useState<Record<string, boolean>>({});
  const togglingRef = useRef<Set<string>>(new Set());

  // Modals
  const [categoryModal, setCategoryModal] = useState<{ open: boolean; editing: CategoryDto | null }>({
    open: false,
    editing: null,
  });
  const [itemModal, setItemModal] = useState<{ open: boolean; editing: FlattenedItem | null }>({
    open: false,
    editing: null,
  });
  const [imageModal, setImageModal] = useState<{ open: boolean; item: FlattenedItem | null }>({
    open: false,
    item: null,
  });
  const [modifierModal, setModifierModal] = useState<{ open: boolean; editing: ModifierDto | null }>({
    open: false,
    editing: null,
  });

  const handleUnauthorized = useCallback(() => {
    router.replace('/login');
  }, [router]);

  const showToast = useCallback((kind: 'ok' | 'err', text: string) => {
    setToast({ kind, text });
  }, []);

  useEffect(() => {
    if (!toast || toast.kind !== 'ok') return;
    const timer = window.setTimeout(() => setToast(null), 4000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  // Guard against stale GET responses overwriting newer catalog snapshots
  const loadSeqRef = useRef(0);
  const loadAbortRef = useRef<AbortController | null>(null);

  const loadCatalog = useCallback(async (): Promise<CatalogDto | null> => {
    const seq = ++loadSeqRef.current;
    loadAbortRef.current?.abort();
    const controller = new AbortController();
    loadAbortRef.current = controller;

    try {
      const res = await fetch('/api/v1/catalog?includeArchived=1', {
        credentials: 'include',
        cache: 'no-store',
        signal: controller.signal,
      });
      if (seq !== loadSeqRef.current) return null;
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as ApiErrorBody | null;
        if (seq !== loadSeqRef.current) return null;
        if (res.status === 401) {
          handleUnauthorized();
          return null;
        }
        setLoadError(mapCatalogError(res.status, body, 'Không tải được thực đơn.').message);
        return null;
      }
      const data = (await res.json()) as CatalogDto;
      if (seq !== loadSeqRef.current) return null;
      setLoadError(null);
      setCatalog(data);
      return data;
    } catch (err) {
      if (seq !== loadSeqRef.current) return null;
      if (err instanceof DOMException && err.name === 'AbortError') return null;
      setLoadError('Không thể kết nối máy chủ. Kiểm tra mạng rồi bấm Tải lại.');
      return null;
    } finally {
      if (seq === loadSeqRef.current) {
        setLoading(false);
      }
    }
  }, [handleUnauthorized]);

  const reloadItemById = useCallback(
    async (id: string): Promise<FlattenedItem | null> => {
      const freshCatalog = await loadCatalog();
      if (!freshCatalog) return null;
      const freshItem = flattenCatalogItems(freshCatalog).find((item) => item.id === id) ?? null;
      if (freshItem) {
        setItemModal((prev) => (prev.open ? { open: true, editing: freshItem } : prev));
        setImageModal((prev) => (prev.open ? { open: true, item: freshItem } : prev));
      }
      return freshItem;
    },
    [loadCatalog],
  );

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadCatalog();
    }, 0);
    return () => {
      window.clearTimeout(timer);
      loadAbortRef.current?.abort();
    };
  }, [loadCatalog]);

  const allItems = useMemo(() => flattenCatalogItems(catalog), [catalog]);

  const filteredItems = useMemo(() => {
    const q = itemQuery.trim().toLowerCase();
    return allItems.filter((item) => {
      if (categoryFilter && item.categoryId !== categoryFilter) return false;
      if (itemStatusFilter && item.status !== itemStatusFilter) return false;
      if (q && !item.name.toLowerCase().includes(q) && !item.code.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [allItems, categoryFilter, itemStatusFilter, itemQuery]);

  const filteredModifiers = useMemo(() => {
    const q = modifierQuery.trim().toLowerCase();
    return catalog.modifiers.filter((mod) => {
      if (modifierStatusFilter && mod.status !== modifierStatusFilter) return false;
      if (q && !mod.name.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [catalog.modifiers, modifierQuery, modifierStatusFilter]);

  const toggleItemAvailability = async (item: FlattenedItem) => {
    if (item.status === 'ARCHIVED') return;
    const key = `item:${item.id}`;
    if (togglingRef.current.has(key)) return;
    const nextAvailable = item.status !== 'AVAILABLE';

    togglingRef.current.add(key);
    setToggling((prev) => ({ ...prev, [key]: true }));
    try {
      const res = await fetch(`/api/v1/catalog/items/${item.id}/availability`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ available: nextAvailable }),
      });
      const body = (await res.json().catch(() => null)) as ApiErrorBody | null;
      if (!res.ok) {
        if (res.status === 401) {
          handleUnauthorized();
          return;
        }
        const mapped = mapCatalogError(res.status, body, 'Không đổi được trạng thái còn/hết.');
        showToast('err', mapped.message);
        if (mapped.code === 'ITEM_ARCHIVED' || mapped.code === 'NOT_FOUND') {
          await loadCatalog();
        }
        return;
      }
      await loadCatalog();
      showToast(
        'ok',
        nextAvailable ? `Đã mở bán lại: ${item.name}.` : `Đã báo hết hàng: ${item.name}.`,
      );
    } catch {
      showToast('err', 'Lỗi kết nối máy chủ. Không thể cập nhật trạng thái món.');
    } finally {
      togglingRef.current.delete(key);
      setToggling((prev) => ({ ...prev, [key]: false }));
    }
  };

  const toggleModifierAvailability = async (mod: ModifierDto) => {
    const key = `modifier:${mod.id}`;
    if (togglingRef.current.has(key)) return;
    const nextAvailable = mod.status !== 'AVAILABLE';

    togglingRef.current.add(key);
    setToggling((prev) => ({ ...prev, [key]: true }));
    try {
      const res = await fetch(`/api/v1/catalog/modifiers/${mod.id}/availability`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ available: nextAvailable }),
      });
      const body = (await res.json().catch(() => null)) as ApiErrorBody | null;
      if (!res.ok) {
        if (res.status === 401) {
          handleUnauthorized();
          return;
        }
        const mapped = mapCatalogError(res.status, body, 'Không đổi được trạng thái topping.');
        showToast('err', mapped.message);
        if (mapped.code === 'NOT_FOUND') {
          await loadCatalog();
        }
        return;
      }
      await loadCatalog();
      showToast(
        'ok',
        nextAvailable ? `Đã mở lại topping: ${mod.name}.` : `Đã báo hết topping: ${mod.name}.`,
      );
    } catch {
      showToast('err', 'Lỗi kết nối máy chủ. Không thể cập nhật trạng thái topping.');
    } finally {
      togglingRef.current.delete(key);
      setToggling((prev) => ({ ...prev, [key]: false }));
    }
  };

  return (
    <AdminShell currentUser={currentUser}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[22px] font-bold">Quản trị thực đơn</h1>
          <p className="text-[13px]" style={{ color: 'var(--color-text-secondary)' }}>
            Quản lý danh mục, món VND, kích cỡ, topping và trạng thái còn/hết hàng tức thì.
          </p>
        </div>
        <button
          type="button"
          disabled={loading}
          onClick={() => {
            setLoading(true);
            void loadCatalog();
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
              void loadCatalog();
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

      {/* 3 Sub-tabs */}
      <div
        role="tablist"
        aria-label="Phân mục thực đơn"
        className="grid grid-cols-3 gap-2 p-1.5 rounded-2xl border"
        style={{
          backgroundColor: 'var(--color-surface-subtle)',
          borderColor: 'var(--color-border-subtle)',
        }}
      >
        {(
          [
            { id: 'items', label: `Món uống & Bánh (${allItems.length})` },
            { id: 'categories', label: `Danh mục (${catalog.categories.length})` },
            { id: 'modifiers', label: `Topping (${catalog.modifiers.length})` },
          ] as const
        ).map((item) => {
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(item.id)}
              className="min-h-[44px] px-2 sm:px-4 rounded-xl text-[13px] sm:text-[14px] font-bold cursor-pointer transition-colors"
              style={
                active
                  ? {
                      backgroundColor: 'var(--color-brand-primary)',
                      color: 'var(--color-brand-primary-fg)',
                    }
                  : {
                      backgroundColor: 'transparent',
                      color: 'var(--color-text-secondary)',
                    }
              }
            >
              {item.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: ITEMS */}
      {tab === 'items' && (
        <section className="space-y-4">
          <div
            className="rounded-2xl border p-4 flex flex-col md:flex-row md:items-end gap-3"
            style={{
              backgroundColor: 'var(--color-surface-card)',
              borderColor: 'var(--color-border-subtle)',
            }}
          >
            <div className="flex-1 min-w-0">
              <label htmlFor="menu-search" className="block text-[12px] font-bold mb-1">
                Tìm theo tên hoặc mã món
              </label>
              <input
                id="menu-search"
                type="search"
                value={itemQuery}
                onChange={(e) => setItemQuery(e.target.value)}
                placeholder="vd: CF01, Cà phê, Trà đào..."
                className="w-full min-h-[44px] rounded-xl border px-3 text-[14px]"
                style={{
                  backgroundColor: 'var(--color-bg-canvas)',
                  borderColor: 'var(--color-border-strong)',
                }}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 md:flex md:items-end">
              <div>
                <label htmlFor="menu-cat-filter" className="block text-[12px] font-bold mb-1">
                  Danh mục
                </label>
                <select
                  id="menu-cat-filter"
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                  className="w-full md:min-w-[170px] min-h-[44px] rounded-xl border px-3 text-[13px]"
                  style={{
                    backgroundColor: 'var(--color-bg-canvas)',
                    borderColor: 'var(--color-border-strong)',
                  }}
                >
                  <option value="">Tất cả danh mục</option>
                  {catalog.categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                      {cat.status === 'HIDDEN' ? ' (Ẩn)' : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="menu-status-filter" className="block text-[12px] font-bold mb-1">
                  Trạng thái
                </label>
                <select
                  id="menu-status-filter"
                  value={itemStatusFilter}
                  onChange={(e) => setItemStatusFilter(e.target.value as ItemStatus | '')}
                  className="w-full md:min-w-[160px] min-h-[44px] rounded-xl border px-3 text-[13px]"
                  style={{
                    backgroundColor: 'var(--color-bg-canvas)',
                    borderColor: 'var(--color-border-strong)',
                  }}
                >
                  <option value="">Tất cả trạng thái</option>
                  <option value="AVAILABLE">{ITEM_STATUS_LABELS.AVAILABLE}</option>
                  <option value="OUT_OF_STOCK">{ITEM_STATUS_LABELS.OUT_OF_STOCK}</option>
                  <option value="ARCHIVED">{ITEM_STATUS_LABELS.ARCHIVED}</option>
                </select>
              </div>
            </div>

            <button
              type="button"
              disabled={catalog.categories.length === 0}
              onClick={() => setItemModal({ open: true, editing: null })}
              className="min-h-[44px] px-4 rounded-xl text-[14px] font-bold cursor-pointer shrink-0 disabled:opacity-50"
              style={{
                backgroundColor: 'var(--color-brand-primary)',
                color: 'var(--color-brand-primary-fg)',
              }}
            >
              + Thêm món
            </button>
          </div>

          {loading ? (
            <SkeletonRows />
          ) : filteredItems.length === 0 ? (
            <EmptyBox
              message={
                allItems.length === 0
                  ? 'Chưa có món nào trong thực đơn.'
                  : 'Không tìm thấy món phù hợp bộ lọc.'
              }
              actionLabel={allItems.length === 0 ? '+ Thêm món' : 'Xóa bộ lọc'}
              onAction={() => {
                if (allItems.length === 0) {
                  if (catalog.categories.length > 0) {
                    setItemModal({ open: true, editing: null });
                  } else {
                    setTab('categories');
                    setCategoryModal({ open: true, editing: null });
                  }
                } else {
                  setItemQuery('');
                  setCategoryFilter('');
                  setItemStatusFilter('');
                }
              }}
            />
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
                        <th className="px-4 py-3">Mã món</th>
                        <th className="px-4 py-3">Tên món</th>
                        <th className="px-4 py-3">Danh mục</th>
                        <th className="px-4 py-3">Giá gốc & Kích cỡ</th>
                        <th className="px-4 py-3">Trạng thái</th>
                        <th className="px-4 py-3">Còn / Hết nhanh</th>
                        <th className="px-4 py-3 text-right">Thao tác</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredItems.map((item) => {
                        const busy = Boolean(toggling[`item:${item.id}`]);
                        const activeSizes = item.sizes.filter((s) => s.status === 'ACTIVE');
                        const inactiveCount = item.sizes.length - activeSizes.length;
                        return (
                          <tr
                            key={item.id}
                            className="border-b text-[13px]"
                            style={{ borderColor: 'var(--color-border-subtle)' }}
                          >
                            <td className="px-4 py-3 font-mono font-bold">{item.code}</td>
                            <td className="px-4 py-3">
                              <div className="flex items-center gap-3 min-w-[180px]">
                                <ProductImage
                                  src={item.imageUrl}
                                  alt={item.name}
                                  muted={item.status !== 'AVAILABLE'}
                                  className="w-12 h-12 rounded-xl border border-[var(--color-border-subtle)]"
                                />
                                <div className="min-w-0">
                                  <div className="font-bold break-words">{item.name}</div>
                                  <div
                                    className="text-[11px]"
                                    style={{ color: 'var(--color-text-muted)' }}
                                  >
                                    {item.imageUrl ? 'Đã có ảnh' : 'Hình mặc định'}
                                  </div>
                                </div>
                              </div>
                            </td>
                            <td className="px-4 py-3">
                              <span>{item.categoryName}</span>
                              {item.categoryStatus === 'HIDDEN' && (
                                <span
                                  className="ml-1.5 rounded-full px-2 py-0.5 text-[11px] font-bold"
                                  style={{
                                    backgroundColor: 'var(--color-surface-disabled)',
                                    color: 'var(--color-text-secondary)',
                                  }}
                                >
                                  Ẩn
                                </span>
                              )}
                            </td>
                            <td className="px-4 py-3">
                              <div className="font-bold tabular-nums">{formatVnd(item.basePrice)}</div>
                              {activeSizes.length > 0 && (
                                <div className="mt-1 flex flex-wrap gap-1">
                                  {activeSizes.map((s) => (
                                    <span
                                      key={s.id}
                                      className="rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums"
                                      style={{
                                        backgroundColor: 'var(--color-surface-subtle)',
                                        color: 'var(--color-text-secondary)',
                                      }}
                                    >
                                      {s.name} (+{formatVnd(s.extraPrice)})
                                    </span>
                                  ))}
                                </div>
                              )}
                              {inactiveCount > 0 && (
                                <div
                                  className="mt-1 text-[11px]"
                                  style={{ color: 'var(--color-text-muted)' }}
                                >
                                  +{inactiveCount} size ngừng dùng
                                </div>
                              )}
                            </td>
                            <td className="px-4 py-3">
                              <ItemStatusBadge status={item.status} />
                            </td>
                            <td className="px-4 py-3">
                              {item.status === 'ARCHIVED' ? (
                                <span
                                  className="text-[12px]"
                                  style={{ color: 'var(--color-text-muted)' }}
                                >
                                  Đã ngừng bán
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => void toggleItemAvailability(item)}
                                  className="min-h-[44px] px-3 rounded-xl border text-[12px] font-bold cursor-pointer disabled:opacity-50"
                                  style={
                                    item.status === 'AVAILABLE'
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
                                    : item.status === 'AVAILABLE'
                                      ? 'Báo hết'
                                      : 'Mở còn hàng'}
                                </button>
                              )}
                            </td>
                            <td className="px-4 py-3 text-right">
                              <div className="inline-flex items-center justify-end gap-2">
                                <button
                                  type="button"
                                  aria-label={`Quản lý ảnh món ${item.name}`}
                                  onClick={() => setImageModal({ open: true, item })}
                                  className="min-h-[44px] px-3 rounded-xl border text-[13px] font-semibold cursor-pointer whitespace-nowrap"
                                  style={
                                    item.imageUrl
                                      ? {
                                          backgroundColor: 'var(--color-brand-accent-subtle)',
                                          borderColor: 'var(--color-brand-accent)',
                                          color: 'var(--color-brand-accent-text)',
                                        }
                                      : {
                                          backgroundColor: 'var(--color-surface-card)',
                                          borderColor: 'var(--color-border-strong)',
                                          color: 'var(--color-text-primary)',
                                        }
                                  }
                                >
                                  Ảnh
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setItemModal({ open: true, editing: item })}
                                  className="min-h-[44px] px-3.5 rounded-xl border text-[13px] font-semibold cursor-pointer whitespace-nowrap"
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
                {filteredItems.map((item) => {
                  const busy = Boolean(toggling[`item:${item.id}`]);
                  const activeSizes = item.sizes.filter((s) => s.status === 'ACTIVE');
                  const inactiveCount = item.sizes.length - activeSizes.length;
                  return (
                    <article
                      key={item.id}
                      className="rounded-2xl border p-4 space-y-3"
                      style={{
                        backgroundColor: 'var(--color-surface-card)',
                        borderColor: 'var(--color-border-subtle)',
                      }}
                    >
                      <div className="flex items-start gap-3">
                        <ProductImage
                          src={item.imageUrl}
                          alt={item.name}
                          muted={item.status !== 'AVAILABLE'}
                          className="w-16 h-16 rounded-xl border border-[var(--color-border-subtle)]"
                        />
                        <div className="flex-1 min-w-0 flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-mono text-[12px] font-bold px-2 py-0.5 rounded-md bg-[var(--color-surface-subtle)]">
                                {item.code}
                              </span>
                              <span
                                className="text-[12px] truncate"
                                style={{ color: 'var(--color-text-secondary)' }}
                              >
                                {item.categoryName}
                                {item.categoryStatus === 'HIDDEN' ? ' (Ẩn)' : ''}
                              </span>
                            </div>
                            <h2 className="mt-1 text-[16px] font-bold break-words">{item.name}</h2>
                          </div>
                          <ItemStatusBadge status={item.status} />
                        </div>
                      </div>

                      <div>
                        <div className="text-[15px] font-bold tabular-nums">
                          {formatVnd(item.basePrice)}
                        </div>
                        {activeSizes.length > 0 && (
                          <div className="mt-1.5 flex flex-wrap gap-1.5">
                            {activeSizes.map((s) => (
                              <span
                                key={s.id}
                                className="rounded-full px-2.5 py-0.5 text-[12px] font-semibold tabular-nums"
                                style={{
                                  backgroundColor: 'var(--color-surface-subtle)',
                                  color: 'var(--color-text-secondary)',
                                }}
                              >
                                {s.name} (+{formatVnd(s.extraPrice)})
                              </span>
                            ))}
                          </div>
                        )}
                        {inactiveCount > 0 && (
                          <p
                            className="mt-1 text-[12px]"
                            style={{ color: 'var(--color-text-muted)' }}
                          >
                            +{inactiveCount} size ngừng dùng
                          </p>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        {item.status !== 'ARCHIVED' && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void toggleItemAvailability(item)}
                            className="flex-1 min-w-[120px] min-h-[44px] px-3 rounded-xl border text-[13px] font-bold cursor-pointer disabled:opacity-50"
                            style={
                              item.status === 'AVAILABLE'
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
                              : item.status === 'AVAILABLE'
                                ? 'Báo hết'
                                : 'Mở còn hàng'}
                          </button>
                        )}
                        <button
                          type="button"
                          aria-label={`Quản lý ảnh món ${item.name}`}
                          onClick={() => setImageModal({ open: true, item })}
                          className="min-h-[44px] px-3.5 rounded-xl border text-[13px] font-bold cursor-pointer whitespace-nowrap"
                          style={
                            item.imageUrl
                              ? {
                                  backgroundColor: 'var(--color-brand-accent-subtle)',
                                  borderColor: 'var(--color-brand-accent)',
                                  color: 'var(--color-brand-accent-text)',
                                }
                              : {
                                  backgroundColor: 'var(--color-surface-card)',
                                  borderColor: 'var(--color-border-strong)',
                                  color: 'var(--color-text-primary)',
                                }
                          }
                        >
                          Ảnh
                        </button>
                        <button
                          type="button"
                          onClick={() => setItemModal({ open: true, editing: item })}
                          className="min-h-[44px] px-4 rounded-xl border text-[13px] font-bold cursor-pointer whitespace-nowrap"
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

      {/* TAB 2: CATEGORIES */}
      {tab === 'categories' && (
        <section className="space-y-4">
          <div
            className="rounded-2xl border p-4 flex flex-wrap items-center justify-between gap-3"
            style={{
              backgroundColor: 'var(--color-surface-card)',
              borderColor: 'var(--color-border-subtle)',
            }}
          >
            <div className="text-[13px] font-semibold tabular-nums">
              Tổng: {catalog.categories.length} danh mục
            </div>
            <button
              type="button"
              onClick={() => setCategoryModal({ open: true, editing: null })}
              className="min-h-[44px] px-4 rounded-xl text-[14px] font-bold cursor-pointer"
              style={{
                backgroundColor: 'var(--color-brand-primary)',
                color: 'var(--color-brand-primary-fg)',
              }}
            >
              + Thêm danh mục
            </button>
          </div>

          {loading ? (
            <SkeletonRows />
          ) : catalog.categories.length === 0 ? (
            <EmptyBox
              message="Chưa có danh mục nào."
              actionLabel="+ Thêm danh mục"
              onAction={() => setCategoryModal({ open: true, editing: null })}
            />
          ) : (
            <>
              <div
                className="hidden md:block rounded-2xl border overflow-hidden"
                style={{
                  backgroundColor: 'var(--color-surface-card)',
                  borderColor: 'var(--color-border-subtle)',
                }}
              >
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
                      <th className="px-4 py-3">Tên danh mục</th>
                      <th className="px-4 py-3">Số món</th>
                      <th className="px-4 py-3">Trạng thái</th>
                      <th className="px-4 py-3 text-right">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody>
                    {catalog.categories.map((cat) => (
                      <tr
                        key={cat.id}
                        className="border-b text-[13px]"
                        style={{ borderColor: 'var(--color-border-subtle)' }}
                      >
                        <td className="px-4 py-3 font-semibold tabular-nums">{cat.sortOrder}</td>
                        <td className="px-4 py-3 font-bold">{cat.name}</td>
                        <td className="px-4 py-3 tabular-nums">{cat.items.length} món</td>
                        <td className="px-4 py-3">
                          <span
                            className="rounded-full px-2.5 py-0.5 text-[12px] font-bold"
                            style={
                              cat.status === 'ACTIVE'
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
                            {CATEGORY_STATUS_LABELS[cat.status]}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => setCategoryModal({ open: true, editing: cat })}
                            className="min-h-[44px] px-3.5 rounded-xl border text-[13px] font-semibold cursor-pointer"
                            style={{
                              backgroundColor: 'var(--color-surface-subtle)',
                              borderColor: 'var(--color-border-strong)',
                            }}
                          >
                            Sửa
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="md:hidden space-y-3">
                {catalog.categories.map((cat) => (
                  <article
                    key={cat.id}
                    className="rounded-2xl border p-4 flex items-center justify-between gap-3"
                    style={{
                      backgroundColor: 'var(--color-surface-card)',
                      borderColor: 'var(--color-border-subtle)',
                    }}
                  >
                    <div className="min-w-0 space-y-1">
                      <h2 className="text-[16px] font-bold truncate">{cat.name}</h2>
                      <div className="flex flex-wrap items-center gap-2 text-[12px]">
                        <span
                          className="tabular-nums"
                          style={{ color: 'var(--color-text-secondary)' }}
                        >
                          Thứ tự {cat.sortOrder} · {cat.items.length} món
                        </span>
                        <span
                          className="rounded-full px-2 py-0.5 font-bold"
                          style={
                            cat.status === 'ACTIVE'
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
                          {CATEGORY_STATUS_LABELS[cat.status]}
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setCategoryModal({ open: true, editing: cat })}
                      className="min-h-[44px] px-4 rounded-xl border text-[13px] font-bold cursor-pointer shrink-0"
                      style={{
                        backgroundColor: 'var(--color-surface-subtle)',
                        borderColor: 'var(--color-border-strong)',
                      }}
                    >
                      Sửa
                    </button>
                  </article>
                ))}
              </div>
            </>
          )}
        </section>
      )}

      {/* TAB 3: MODIFIERS */}
      {tab === 'modifiers' && (
        <section className="space-y-4">
          <div
            className="rounded-2xl border p-4 flex flex-col md:flex-row md:items-end gap-3"
            style={{
              backgroundColor: 'var(--color-surface-card)',
              borderColor: 'var(--color-border-subtle)',
            }}
          >
            <div className="flex-1 min-w-0">
              <label htmlFor="mod-search" className="block text-[12px] font-bold mb-1">
                Tìm topping
              </label>
              <input
                id="mod-search"
                type="search"
                value={modifierQuery}
                onChange={(e) => setModifierQuery(e.target.value)}
                placeholder="vd: Trân châu, Kem muối..."
                className="w-full min-h-[44px] rounded-xl border px-3 text-[14px]"
                style={{
                  backgroundColor: 'var(--color-bg-canvas)',
                  borderColor: 'var(--color-border-strong)',
                }}
              />
            </div>

            <div>
              <label htmlFor="mod-status-filter" className="block text-[12px] font-bold mb-1">
                Trạng thái
              </label>
              <select
                id="mod-status-filter"
                value={modifierStatusFilter}
                onChange={(e) => setModifierStatusFilter(e.target.value as ModifierStatus | '')}
                className="w-full md:min-w-[160px] min-h-[44px] rounded-xl border px-3 text-[13px]"
                style={{
                  backgroundColor: 'var(--color-bg-canvas)',
                  borderColor: 'var(--color-border-strong)',
                }}
              >
                <option value="">Tất cả</option>
                <option value="AVAILABLE">{MODIFIER_STATUS_LABELS.AVAILABLE}</option>
                <option value="OUT_OF_STOCK">{MODIFIER_STATUS_LABELS.OUT_OF_STOCK}</option>
              </select>
            </div>

            <button
              type="button"
              onClick={() => setModifierModal({ open: true, editing: null })}
              className="min-h-[44px] px-4 rounded-xl text-[14px] font-bold cursor-pointer shrink-0"
              style={{
                backgroundColor: 'var(--color-brand-primary)',
                color: 'var(--color-brand-primary-fg)',
              }}
            >
              + Thêm topping
            </button>
          </div>

          {loading ? (
            <SkeletonRows />
          ) : filteredModifiers.length === 0 ? (
            <EmptyBox
              message={
                catalog.modifiers.length === 0
                  ? 'Chưa có topping nào.'
                  : 'Không tìm thấy topping phù hợp bộ lọc.'
              }
              actionLabel={catalog.modifiers.length === 0 ? '+ Thêm topping' : 'Xóa bộ lọc'}
              onAction={() => {
                if (catalog.modifiers.length === 0) {
                  setModifierModal({ open: true, editing: null });
                } else {
                  setModifierQuery('');
                  setModifierStatusFilter('');
                }
              }}
            />
          ) : (
            <>
              <div
                className="hidden md:block rounded-2xl border overflow-hidden"
                style={{
                  backgroundColor: 'var(--color-surface-card)',
                  borderColor: 'var(--color-border-subtle)',
                }}
              >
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
                      <th className="px-4 py-3">Tên topping</th>
                      <th className="px-4 py-3">Giá thêm</th>
                      <th className="px-4 py-3">Trạng thái</th>
                      <th className="px-4 py-3">Còn / Hết nhanh</th>
                      <th className="px-4 py-3 text-right">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredModifiers.map((mod) => {
                      const busy = Boolean(toggling[`modifier:${mod.id}`]);
                      return (
                        <tr
                          key={mod.id}
                          className="border-b text-[13px]"
                          style={{ borderColor: 'var(--color-border-subtle)' }}
                        >
                          <td className="px-4 py-3 font-bold">{mod.name}</td>
                          <td className="px-4 py-3 font-semibold tabular-nums">
                            {formatVnd(mod.price)}
                          </td>
                          <td className="px-4 py-3">
                            <ModifierStatusBadge status={mod.status} />
                          </td>
                          <td className="px-4 py-3">
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void toggleModifierAvailability(mod)}
                              className="min-h-[44px] px-3 rounded-xl border text-[12px] font-bold cursor-pointer disabled:opacity-50"
                              style={
                                mod.status === 'AVAILABLE'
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
                                : mod.status === 'AVAILABLE'
                                  ? 'Báo hết'
                                  : 'Mở còn hàng'}
                            </button>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <button
                              type="button"
                              onClick={() => setModifierModal({ open: true, editing: mod })}
                              className="min-h-[44px] px-3.5 rounded-xl border text-[13px] font-semibold cursor-pointer"
                              style={{
                                backgroundColor: 'var(--color-surface-subtle)',
                                borderColor: 'var(--color-border-strong)',
                              }}
                            >
                              Sửa
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="md:hidden space-y-3">
                {filteredModifiers.map((mod) => {
                  const busy = Boolean(toggling[`modifier:${mod.id}`]);
                  return (
                    <article
                      key={mod.id}
                      className="rounded-2xl border p-4 space-y-3"
                      style={{
                        backgroundColor: 'var(--color-surface-card)',
                        borderColor: 'var(--color-border-subtle)',
                      }}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h2 className="text-[16px] font-bold">{mod.name}</h2>
                          <p className="text-[14px] font-semibold tabular-nums">
                            {formatVnd(mod.price)}
                          </p>
                        </div>
                        <ModifierStatusBadge status={mod.status} />
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void toggleModifierAvailability(mod)}
                          className="flex-1 min-h-[44px] px-3 rounded-xl border text-[13px] font-bold cursor-pointer disabled:opacity-50"
                          style={
                            mod.status === 'AVAILABLE'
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
                            : mod.status === 'AVAILABLE'
                              ? 'Báo hết'
                              : 'Mở còn hàng'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setModifierModal({ open: true, editing: mod })}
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

      {categoryModal.open && (
        <CategoryModal
          editing={categoryModal.editing}
          onClose={() => setCategoryModal({ open: false, editing: null })}
          onUnauthorized={handleUnauthorized}
          onSaved={async (msg) => {
            setCategoryModal({ open: false, editing: null });
            await loadCatalog();
            showToast('ok', msg);
          }}
        />
      )}

      {itemModal.open && (
        <ItemModal
          editing={itemModal.editing}
          categories={catalog.categories}
          onClose={() => setItemModal({ open: false, editing: null })}
          onUnauthorized={handleUnauthorized}
          onReloadItem={reloadItemById}
          onSaved={async (msg) => {
            setItemModal({ open: false, editing: null });
            await loadCatalog();
            showToast('ok', msg);
          }}
        />
      )}

      {imageModal.open && imageModal.item && (
        <ItemImageModal
          item={imageModal.item}
          onClose={() => setImageModal({ open: false, item: null })}
          onUnauthorized={handleUnauthorized}
          onReloadItem={reloadItemById}
          onUpdated={async (msg) => {
            setImageModal({ open: false, item: null });
            await loadCatalog();
            showToast('ok', msg);
          }}
        />
      )}

      {modifierModal.open && (
        <ModifierModal
          editing={modifierModal.editing}
          onClose={() => setModifierModal({ open: false, editing: null })}
          onUnauthorized={handleUnauthorized}
          onSaved={async (msg) => {
            setModifierModal({ open: false, editing: null });
            await loadCatalog();
            showToast('ok', msg);
          }}
        />
      )}
    </AdminShell>
  );
}

function ItemStatusBadge({ status }: { status: ItemStatus }) {
  const style =
    status === 'AVAILABLE'
      ? {
          backgroundColor: 'var(--color-status-success-subtle)',
          color: 'var(--color-status-success-text)',
        }
      : status === 'OUT_OF_STOCK'
        ? {
            backgroundColor: 'var(--color-status-danger-subtle)',
            color: 'var(--color-status-danger-text)',
          }
        : {
            backgroundColor: 'var(--color-surface-disabled)',
            color: 'var(--color-text-secondary)',
          };
  return (
    <span className="inline-flex rounded-full px-2.5 py-0.5 text-[12px] font-bold whitespace-nowrap" style={style}>
      {ITEM_STATUS_LABELS[status]}
    </span>
  );
}

function ModifierStatusBadge({ status }: { status: ModifierStatus }) {
  const style =
    status === 'AVAILABLE'
      ? {
          backgroundColor: 'var(--color-status-success-subtle)',
          color: 'var(--color-status-success-text)',
        }
      : {
          backgroundColor: 'var(--color-status-danger-subtle)',
          color: 'var(--color-status-danger-text)',
        };
  return (
    <span className="inline-flex rounded-full px-2.5 py-0.5 text-[12px] font-bold whitespace-nowrap" style={style}>
      {MODIFIER_STATUS_LABELS[status]}
    </span>
  );
}

function SkeletonRows() {
  return (
    <div
      className="rounded-2xl border p-4 space-y-3"
      style={{
        backgroundColor: 'var(--color-surface-card)',
        borderColor: 'var(--color-border-subtle)',
      }}
      aria-busy="true"
      aria-label="Đang tải dữ liệu thực đơn"
    >
      {[1, 2, 3, 4, 5, 6].map((n) => (
        <div
          key={n}
          className="h-12 rounded-xl animate-pulse"
          style={{ backgroundColor: 'var(--color-surface-subtle)' }}
        />
      ))}
    </div>
  );
}

function EmptyBox({
  message,
  actionLabel,
  onAction,
}: {
  message: string;
  actionLabel: string;
  onAction: () => void;
}) {
  return (
    <div
      className="rounded-2xl border p-8 text-center space-y-3"
      style={{
        backgroundColor: 'var(--color-surface-card)',
        borderColor: 'var(--color-border-subtle)',
      }}
    >
      <p className="text-[14px]" style={{ color: 'var(--color-text-secondary)' }}>
        {message}
      </p>
      <button
        type="button"
        onClick={onAction}
        className="min-h-[44px] px-4 rounded-xl text-[14px] font-bold cursor-pointer"
        style={{
          backgroundColor: 'var(--color-brand-primary)',
          color: 'var(--color-brand-primary-fg)',
        }}
      >
        {actionLabel}
      </button>
    </div>
  );
}
