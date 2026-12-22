'use client';

import { useMemo } from 'react';
import type { CatalogDto, ItemDto } from '@/modules/catalog/schemas';
import {
  formatVnd,
  getActiveSizes,
  normalizeSearchText,
} from '@/modules/orders/pos-utils';

export function PosMenuPanel({
  catalog,
  loading,
  selectedCategoryId,
  onSelectCategory,
  searchQuery,
  onSearchChange,
  disabled,
  onSelectItem,
}: {
  catalog: CatalogDto;
  loading: boolean;
  selectedCategoryId: string;
  onSelectCategory: (categoryId: string) => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  disabled: boolean;
  onSelectItem: (item: ItemDto) => void;
}) {
  const activeCategories = useMemo(
    () => catalog.categories.filter((c) => c.status === 'ACTIVE'),
    [catalog.categories],
  );

  const effectiveCategoryId = useMemo(() => {
    if (selectedCategoryId === 'ALL') return 'ALL';
    return activeCategories.some((c) => c.id === selectedCategoryId) ? selectedCategoryId : 'ALL';
  }, [activeCategories, selectedCategoryId]);

  const normalizedQuery = normalizeSearchText(searchQuery);

  const visibleItems = useMemo(() => {
    const sourceCats =
      effectiveCategoryId === 'ALL'
        ? activeCategories
        : activeCategories.filter((c) => c.id === effectiveCategoryId);

    const list: { item: ItemDto; categoryName: string }[] = [];
    for (const cat of sourceCats) {
      for (const item of cat.items) {
        if (item.status === 'ARCHIVED') continue;
        if (normalizedQuery) {
          const matchName = normalizeSearchText(item.name).includes(normalizedQuery);
          const matchCode = normalizeSearchText(item.code).includes(normalizedQuery);
          if (!matchName && !matchCode) continue;
        }
        list.push({ item, categoryName: cat.name });
      }
    }
    return list;
  }, [activeCategories, effectiveCategoryId, normalizedQuery]);

  return (
    <section
      aria-label="Thực đơn bán hàng"
      className="flex flex-col min-w-0 lg:h-full lg:overflow-hidden"
    >
      {/* Search + category tabs */}
      <div
        className="rounded-2xl border p-3 space-y-2.5 shrink-0"
        style={{
          backgroundColor: 'var(--color-surface-card)',
          borderColor: 'var(--color-border-subtle)',
        }}
      >
        <div className="flex items-center gap-2">
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Tìm nhanh theo tên hoặc mã món (vd: CF01, trà đào)..."
            aria-label="Tìm kiếm món trong thực đơn"
            className="flex-1 min-w-0 min-h-[44px] px-3.5 rounded-xl border text-[14px]"
            style={{
              backgroundColor: 'var(--color-bg-canvas)',
              borderColor: 'var(--color-border-strong)',
            }}
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              className="min-h-[44px] px-3 rounded-xl border text-[13px] font-semibold cursor-pointer shrink-0"
              style={{
                backgroundColor: 'var(--color-surface-subtle)',
                borderColor: 'var(--color-border-strong)',
              }}
            >
              Xóa
            </button>
          )}
        </div>

        <div
          className="flex items-center gap-2 overflow-x-auto pb-0.5"
          role="tablist"
          aria-label="Nhóm thực đơn"
        >
          <button
            type="button"
            role="tab"
            aria-selected={effectiveCategoryId === 'ALL'}
            onClick={() => onSelectCategory('ALL')}
            className="whitespace-nowrap min-h-[44px] px-3.5 rounded-full text-[13px] font-bold cursor-pointer transition-colors"
            style={
              effectiveCategoryId === 'ALL'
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
            Tất cả
          </button>
          {activeCategories.map((cat) => {
            const active = effectiveCategoryId === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onSelectCategory(cat.id)}
                className="whitespace-nowrap min-h-[44px] px-3.5 rounded-full text-[13px] font-bold cursor-pointer transition-colors"
                style={
                  active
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
                {cat.name}
              </button>
            );
          })}
        </div>
      </div>

      {/* Menu grid */}
      <div className="mt-3 flex-1 lg:overflow-y-auto lg:pr-1">
        {loading ? (
          <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3" aria-busy="true">
            {Array.from({ length: 12 }, (_, idx) => (
              <div
                key={idx}
                className="h-[104px] rounded-2xl border animate-pulse"
                style={{
                  backgroundColor: 'var(--color-surface-subtle)',
                  borderColor: 'var(--color-border-subtle)',
                }}
              />
            ))}
          </div>
        ) : visibleItems.length === 0 ? (
          <div
            className="rounded-2xl border p-8 text-center space-y-3"
            style={{
              backgroundColor: 'var(--color-surface-card)',
              borderColor: 'var(--color-border-subtle)',
            }}
          >
            <p className="text-[14px]" style={{ color: 'var(--color-text-secondary)' }}>
              {searchQuery.trim()
                ? 'Không tìm thấy món phù hợp với từ khóa.'
                : 'Chưa có món nào trong danh mục này.'}
            </p>
            {searchQuery.trim() && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                className="min-h-[44px] px-4 rounded-xl border text-[13px] font-bold cursor-pointer"
                style={{
                  backgroundColor: 'var(--color-surface-subtle)',
                  borderColor: 'var(--color-border-strong)',
                }}
              >
                Xóa tìm kiếm
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3 pb-4">
            {visibleItems.map(({ item }) => {
              const outOfStock = item.status !== 'AVAILABLE';
              const activeSizes = getActiveSizes(item);
              const isDisabled = disabled || outOfStock;
              return (
                <button
                  key={item.id}
                  type="button"
                  disabled={isDisabled}
                  onClick={() => onSelectItem(item)}
                  className="min-h-[102px] rounded-2xl border p-3 text-left flex flex-col justify-between gap-2 transition-shadow hover:shadow-sm cursor-pointer disabled:cursor-not-allowed"
                  style={
                    outOfStock
                      ? {
                          backgroundColor: 'var(--color-surface-disabled)',
                          borderColor: 'var(--color-border-subtle)',
                          color: 'var(--color-text-muted)',
                        }
                      : {
                          backgroundColor: 'var(--color-surface-card)',
                          borderColor: 'var(--color-border-subtle)',
                          opacity: disabled ? 0.65 : 1,
                        }
                  }
                >
                  <div className="space-y-1">
                    <div className="flex items-start justify-between gap-1.5">
                      <span className="text-[15px] font-bold leading-snug line-clamp-2">
                        {item.name}
                      </span>
                      {outOfStock && (
                        <span
                          className="rounded-full px-2 py-0.5 text-[10px] font-bold shrink-0"
                          style={{
                            backgroundColor: 'var(--color-status-danger-subtle)',
                            color: 'var(--color-status-danger-text)',
                          }}
                        >
                          Hết hàng
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] font-mono" style={{ color: 'var(--color-text-muted)' }}>
                      {item.code}
                    </div>
                  </div>

                  <div className="flex items-end justify-between gap-1">
                    <span className="text-[15px] font-bold tabular-nums">
                      {formatVnd(item.basePrice)}
                    </span>
                    {!outOfStock && (
                      <span
                        className="text-[11px] font-semibold truncate"
                        style={{ color: 'var(--color-brand-accent-text)' }}
                      >
                        {activeSizes.length > 0
                          ? `Chọn cỡ (${activeSizes.map((s) => s.name).join('/')})`
                          : '+ 1 chạm'}
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
