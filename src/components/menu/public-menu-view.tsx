'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ProductImage } from '@/components/catalog/product-image';
import type { PublicMenuDto } from '@/modules/catalog/public-menu';
import {
  PUBLIC_MENU_POLL_INTERVAL_MS,
  PUBLIC_MENU_TIMEOUT_MS,
  TOPPINGS_SECTION_ID,
  buildGuestDocumentTitle,
  calculateFinalSizePrice,
  filterPublicMenu,
  formatMenuVnd,
  formatSizeLabel,
  formatUpdatedTimeVn,
  getCategorySectionId,
  getDisplayStoreAddress,
  getDisplayStoreName,
  hasAnyMenuContent,
  isLatestRequestSeq,
  parsePublicMenuPayload,
} from '@/components/menu/public-menu-utils';

export function PublicMenuView() {
  const [menu, setMenu] = useState<PublicMenuDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [retrying, setRetrying] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [lastUpdatedAt, setLastUpdatedAt] = useState<number | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeSectionId, setActiveSectionId] = useState<string | null>(null);

  const requestSeqRef = useRef(0);
  const abortControllerRef = useRef<AbortController | null>(null);
  const hasMenuRef = useRef(false);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const fetchMenu = useCallback(async () => {
    const seq = ++requestSeqRef.current;
    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;
    // A stalled mobile connection must end in an error with a retry button, not endless loading.
    let timedOut = false;
    const timer = window.setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, PUBLIC_MENU_TIMEOUT_MS);

    try {
      const response = await fetch('/api/v1/public/menu', {
        method: 'GET',
        cache: 'no-store',
        signal: controller.signal,
      });

      let body: unknown = null;
      try {
        body = await response.json();
      } catch (error) {
        if (timedOut) throw error;
        body = null;
      }

      if (controller.signal.aborted || !isLatestRequestSeq(seq, requestSeqRef.current)) {
        return;
      }

      if (!response.ok) {
        const apiError =
          body &&
          typeof body === 'object' &&
          'error' in body &&
          body.error &&
          typeof body.error === 'object' &&
          'message' in body.error &&
          typeof body.error.message === 'string' &&
          body.error.message.trim().length > 0
            ? body.error.message.trim()
            : 'Không thể tải thực đơn lúc này. Vui lòng thử lại.';
        setErrorMessage(
          hasMenuRef.current
            ? `${apiError} Thông tin đang hiển thị có thể chưa mới nhất.`
            : apiError,
        );
        return;
      }

      const parsed = parsePublicMenuPayload(body);
      if (!parsed) {
        setErrorMessage(
          hasMenuRef.current
            ? 'Dữ liệu thực đơn chưa đúng định dạng. Thông tin đang hiển thị có thể chưa mới nhất.'
            : 'Dữ liệu thực đơn chưa đúng định dạng. Vui lòng thử lại.',
        );
        return;
      }

      hasMenuRef.current = true;
      setMenu(parsed);
      setErrorMessage(null);
      setLastUpdatedAt(Date.now());
    } catch {
      if ((controller.signal.aborted && !timedOut) || !isLatestRequestSeq(seq, requestSeqRef.current)) {
        return;
      }
      setErrorMessage(
        hasMenuRef.current
          ? 'Không thể kết nối để cập nhật thực đơn. Thông tin đang hiển thị có thể chưa mới nhất.'
          : 'Không thể kết nối mạng để tải thực đơn. Vui lòng kiểm tra kết nối và thử lại.',
      );
    } finally {
      window.clearTimeout(timer);
      if (isLatestRequestSeq(seq, requestSeqRef.current)) {
        setLoading(false);
        setRetrying(false);
      }
    }
  }, []);

  const handleRetry = useCallback(() => {
    setRetrying(true);
    void fetchMenu();
  }, [fetchMenu]);

  useEffect(() => {
    let active = true;
    void Promise.resolve().then(() => {
      if (active) {
        void fetchMenu();
      }
    });

    const intervalId = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void fetchMenu();
      }
    }, PUBLIC_MENU_POLL_INTERVAL_MS);

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        void fetchMenu();
      }
    };

    const handleOnline = () => {
      void fetchMenu();
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('online', handleOnline);

    return () => {
      active = false;
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('online', handleOnline);
      abortControllerRef.current?.abort();
    };
  }, [fetchMenu]);

  const storeName = getDisplayStoreName(menu?.store.name);
  const storeAddress = getDisplayStoreAddress(menu?.store.address);

  useEffect(() => {
    if (!menu) return;
    document.title = buildGuestDocumentTitle(menu.store.name);
  }, [menu]);

  const filtered = useMemo(
    () => (menu ? filterPublicMenu(menu, searchQuery) : null),
    [menu, searchQuery],
  );

  const menuHasContent = useMemo(() => (menu ? hasAnyMenuContent(menu) : false), [menu]);

  const jumpTargets = useMemo(() => {
    if (!filtered) return [];
    const targets: { id: string; label: string; count: number }[] = filtered.categories.map(
      (cat) => ({
        id: getCategorySectionId(cat.id),
        label: cat.name,
        count: cat.items.length,
      }),
    );
    if (filtered.toppings.length > 0) {
      targets.push({
        id: TOPPINGS_SECTION_ID,
        label: 'Topping',
        count: filtered.toppings.length,
      });
    }
    return targets;
  }, [filtered]);

  const effectiveActiveSectionId = useMemo(() => {
    if (jumpTargets.length === 0) return null;
    if (activeSectionId && jumpTargets.some((t) => t.id === activeSectionId)) {
      return activeSectionId;
    }
    return jumpTargets[0]?.id ?? null;
  }, [activeSectionId, jumpTargets]);

  const handleJumpToSection = useCallback((sectionId: string) => {
    setActiveSectionId(sectionId);
    const target = document.getElementById(sectionId);
    if (!target) return;
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    target.scrollIntoView({
      behavior: prefersReducedMotion ? 'auto' : 'smooth',
      block: 'start',
    });
  }, []);

  const handleClearSearch = useCallback(() => {
    setSearchQuery('');
    searchInputRef.current?.focus();
  }, []);

  const updatedLabel = lastUpdatedAt ? formatUpdatedTimeVn(lastUpdatedAt) : '';

  return (
    <div
      className="min-h-screen flex flex-col overflow-x-clip"
      style={{
        backgroundColor: 'var(--color-bg-canvas)',
        color: 'var(--color-text-primary)',
      }}
    >
      {/* Guest Masthead */}
      <header
        className="w-full border-b"
        style={{
          backgroundColor: 'var(--color-brand-primary)',
          borderColor: 'var(--color-brand-primary-hover)',
          color: 'var(--color-brand-primary-fg)',
        }}
      >
        <div className="max-w-4xl mx-auto px-4 py-5 sm:py-6 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span
              className="inline-flex items-center rounded-full px-3 py-1 text-[12px] font-bold tracking-wide"
              style={{
                backgroundColor: 'rgba(255, 253, 249, 0.16)',
                color: 'var(--color-brand-primary-fg)',
              }}
            >
              Thực đơn tại quán
            </span>
            <span
              className="text-[12px] font-medium tabular-nums min-h-[18px]"
              style={{ color: 'var(--color-surface-subtle)' }}
              aria-live="off"
            >
              {updatedLabel ? `Cập nhật lúc ${updatedLabel}` : ''}
            </span>
          </div>

          <h1 className="text-[22px] sm:text-[26px] font-bold leading-tight tracking-tight break-words">
            {loading && !menu ? 'Thực đơn' : storeName}
          </h1>

          {storeAddress && (
            <p
              className="text-[13px] sm:text-[14px] leading-snug break-words"
              style={{ color: 'var(--color-surface-subtle)' }}
            >
              Địa chỉ: {storeAddress}
            </p>
          )}

          <p className="text-[13px] leading-snug" style={{ color: 'var(--color-surface-disabled)' }}>
            Quý khách xem món tại đây và gọi món trực tiếp với nhân viên quán.
          </p>
        </div>
      </header>

      {/* Sticky Search & Category Jump Bar */}
      {menu && menuHasContent && (
        <div
          className="sticky top-0 z-20 w-full border-b"
          style={{
            backgroundColor: 'var(--color-surface-card)',
            borderColor: 'var(--color-border-subtle)',
          }}
        >
          <div className="max-w-4xl mx-auto px-3 sm:px-4 py-2.5 space-y-2">
            <div className="flex items-center gap-2">
              <div className="relative flex-1 min-w-0">
                <label htmlFor="guest-menu-search" className="sr-only">
                  Tìm món hoặc topping
                </label>
                <input
                  ref={searchInputRef}
                  id="guest-menu-search"
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Tìm món hoặc topping (gõ không dấu được)..."
                  autoComplete="off"
                  className="w-full min-h-[44px] rounded-xl border px-3.5 text-[14px]"
                  style={{
                    backgroundColor: 'var(--color-bg-canvas)',
                    borderColor: 'var(--color-border-strong)',
                    color: 'var(--color-text-primary)',
                  }}
                />
              </div>
              {searchQuery.length > 0 && (
                <button
                  type="button"
                  onClick={handleClearSearch}
                  className="min-h-[44px] min-w-[44px] px-3.5 rounded-xl border text-[13px] font-bold cursor-pointer shrink-0"
                  style={{
                    backgroundColor: 'var(--color-surface-subtle)',
                    borderColor: 'var(--color-border-strong)',
                    color: 'var(--color-text-primary)',
                  }}
                >
                  Xóa
                </button>
              )}
            </div>

            {jumpTargets.length > 0 && (
              <nav aria-label="Danh mục thực đơn" className="min-w-0">
                <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
                  {jumpTargets.map((target) => {
                    const isActive = effectiveActiveSectionId === target.id;
                    return (
                      <button
                        key={target.id}
                        type="button"
                        aria-current={isActive ? 'location' : undefined}
                        onClick={() => handleJumpToSection(target.id)}
                        className="whitespace-nowrap shrink-0 min-h-[44px] px-3.5 rounded-full text-[13px] font-bold cursor-pointer transition-colors"
                        style={
                          isActive
                            ? {
                                backgroundColor: 'var(--color-brand-primary)',
                                color: 'var(--color-brand-primary-fg)',
                              }
                            : {
                                backgroundColor: 'var(--color-surface-subtle)',
                                color: 'var(--color-text-primary)',
                              }
                        }
                      >
                        {target.label}
                      </button>
                    );
                  })}
                </div>
              </nav>
            )}
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 w-full max-w-4xl mx-auto px-3 sm:px-4 py-4 sm:py-6 space-y-6">
        {/* Background refresh error banner when cached menu is already displayed */}
        {menu && errorMessage && (
          <div
            role="alert"
            className="rounded-2xl border p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
            style={{
              backgroundColor: 'var(--color-status-warning-subtle)',
              borderColor: 'var(--color-status-warning)',
              color: 'var(--color-status-warning-text)',
            }}
          >
            <p className="text-[13px] sm:text-[14px] font-semibold leading-snug">
              {errorMessage}
            </p>
            <button
              type="button"
              disabled={retrying}
              onClick={handleRetry}
              className="min-h-[44px] px-4 rounded-xl text-[13px] font-bold cursor-pointer shrink-0 disabled:opacity-60"
              style={{
                backgroundColor: 'var(--color-brand-primary)',
                color: 'var(--color-brand-primary-fg)',
              }}
            >
              {retrying ? 'Đang thử lại...' : 'Thử lại'}
            </button>
          </div>
        )}

        {/* Initial loading skeleton */}
        {loading && !menu && (
          <section aria-busy="true" aria-label="Đang tải thực đơn" className="space-y-5">
            <p className="sr-only" role="status">
              Đang tải thực đơn...
            </p>
            <div
              className="h-[44px] rounded-xl border animate-pulse"
              style={{
                backgroundColor: 'var(--color-surface-subtle)',
                borderColor: 'var(--color-border-subtle)',
              }}
            />
            <div className="flex gap-2 overflow-hidden">
              {Array.from({ length: 4 }, (_, idx) => (
                <div
                  key={idx}
                  className="h-[44px] w-24 rounded-full shrink-0 animate-pulse"
                  style={{ backgroundColor: 'var(--color-surface-subtle)' }}
                />
              ))}
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {Array.from({ length: 6 }, (_, idx) => (
                <div
                  key={idx}
                  className="rounded-2xl border p-3.5 sm:p-4 flex items-start gap-3.5 animate-pulse"
                  style={{
                    backgroundColor: 'var(--color-surface-card)',
                    borderColor: 'var(--color-border-subtle)',
                  }}
                >
                  <div
                    className="w-[88px] h-[88px] sm:w-28 sm:h-28 rounded-xl shrink-0"
                    style={{ backgroundColor: 'var(--color-surface-subtle)' }}
                  />
                  <div className="flex-1 min-w-0 space-y-2.5 py-1">
                    <div
                      className="h-5 w-3/4 rounded-lg"
                      style={{ backgroundColor: 'var(--color-surface-subtle)' }}
                    />
                    <div
                      className="h-4 w-1/2 rounded-lg"
                      style={{ backgroundColor: 'var(--color-surface-subtle)' }}
                    />
                    <div
                      className="h-7 w-28 rounded-xl"
                      style={{ backgroundColor: 'var(--color-surface-subtle)' }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Initial error state (no menu loaded yet) */}
        {!loading && !menu && errorMessage && (
          <section
            role="alert"
            className="rounded-2xl border p-6 sm:p-8 text-center space-y-4"
            style={{
              backgroundColor: 'var(--color-surface-card)',
              borderColor: 'var(--color-status-danger)',
            }}
          >
            <div
              className="inline-flex items-center rounded-full px-3 py-1 text-[12px] font-bold"
              style={{
                backgroundColor: 'var(--color-status-danger-subtle)',
                color: 'var(--color-status-danger-text)',
              }}
            >
              Không tải được thực đơn
            </div>
            <p className="text-[14px] sm:text-[15px] font-medium" style={{ color: 'var(--color-text-primary)' }}>
              {errorMessage}
            </p>
            <div>
              <button
                type="button"
                disabled={retrying}
                onClick={handleRetry}
                className="min-h-[44px] px-6 rounded-xl text-[14px] font-bold cursor-pointer disabled:opacity-60"
                style={{
                  backgroundColor: 'var(--color-brand-primary)',
                  color: 'var(--color-brand-primary-fg)',
                }}
              >
                {retrying ? 'Đang thử lại...' : 'Thử lại'}
              </button>
            </div>
          </section>
        )}

        {/* Empty menu state */}
        {menu && !menuHasContent && (
          <section
            className="rounded-2xl border p-6 sm:p-8 text-center space-y-2"
            style={{
              backgroundColor: 'var(--color-surface-card)',
              borderColor: 'var(--color-border-subtle)',
            }}
          >
            <h2 className="text-[18px] font-bold" style={{ color: 'var(--color-text-primary)' }}>
              Thực đơn hiện chưa có món
            </h2>
            <p className="text-[14px]" style={{ color: 'var(--color-text-secondary)' }}>
              Quán đang cập nhật danh sách món. Quý khách vui lòng hỏi trực tiếp nhân viên.
            </p>
          </section>
        )}

        {/* No search results state */}
        {menu && menuHasContent && filtered && !filtered.hasAnyMatch && (
          <section
            role="status"
            className="rounded-2xl border p-6 sm:p-8 text-center space-y-4"
            style={{
              backgroundColor: 'var(--color-surface-card)',
              borderColor: 'var(--color-border-subtle)',
            }}
          >
            <div className="space-y-1">
              <h2 className="text-[18px] font-bold" style={{ color: 'var(--color-text-primary)' }}>
                Không tìm thấy món phù hợp
              </h2>
              <p className="text-[14px] break-words" style={{ color: 'var(--color-text-secondary)' }}>
                Không có món hay topping nào khớp với từ khóa &ldquo;{searchQuery.trim()}&rdquo;.
              </p>
            </div>
            <div>
              <button
                type="button"
                onClick={handleClearSearch}
                className="min-h-[44px] px-5 rounded-xl border text-[14px] font-bold cursor-pointer"
                style={{
                  backgroundColor: 'var(--color-surface-subtle)',
                  borderColor: 'var(--color-border-strong)',
                  color: 'var(--color-text-primary)',
                }}
              >
                Xóa tìm kiếm
              </button>
            </div>
          </section>
        )}

        {/* Categories & Items */}
        {menu && menuHasContent && filtered && filtered.hasAnyMatch && (
          <div className="space-y-7">
            {filtered.categories.map((category) => {
              const sectionId = getCategorySectionId(category.id);
              const headingId = `${sectionId}-heading`;
              return (
                <section
                  key={category.id}
                  id={sectionId}
                  aria-labelledby={headingId}
                  className="scroll-mt-36 space-y-3"
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <h2
                      id={headingId}
                      className="text-[18px] sm:text-[20px] font-bold tracking-tight break-words"
                      style={{ color: 'var(--color-brand-primary)' }}
                    >
                      {category.name}
                    </h2>
                    <span
                      className="text-[12px] font-semibold tabular-nums shrink-0"
                      style={{ color: 'var(--color-text-secondary)' }}
                    >
                      {category.items.length} món
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-3.5">
                    {category.items.map((item) => {
                      const hasSizes = item.sizes.length > 0;
                      const outOfStock = !item.available;
                      return (
                        <article
                          key={item.id}
                          className="rounded-2xl border p-3.5 sm:p-4 flex items-start gap-3.5"
                          style={
                            outOfStock
                              ? {
                                  backgroundColor: 'var(--color-surface-disabled)',
                                  borderColor: 'var(--color-border-strong)',
                                }
                              : {
                                  backgroundColor: 'var(--color-surface-card)',
                                  borderColor: 'var(--color-border-subtle)',
                                }
                          }
                        >
                          <ProductImage
                            src={item.imageUrl}
                            alt={item.name}
                            muted={outOfStock}
                            className="w-[88px] h-[88px] sm:w-28 sm:h-28 rounded-xl border border-[var(--color-border-subtle)]"
                          />

                          <div className="flex-1 min-w-0 flex flex-col justify-between gap-2.5 min-h-[88px] sm:min-h-[112px]">
                            <div className="flex items-start justify-between gap-2">
                              <h3
                                className="text-[16px] font-bold leading-snug break-words min-w-0"
                                style={{
                                  color: outOfStock
                                    ? 'var(--color-text-secondary)'
                                    : 'var(--color-text-primary)',
                                }}
                              >
                                {item.name}
                              </h3>

                              {outOfStock && (
                                <span
                                  className="inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold shrink-0"
                                  style={{
                                    backgroundColor: 'var(--color-status-danger-subtle)',
                                    borderColor: 'var(--color-status-danger)',
                                    color: 'var(--color-status-danger-text)',
                                  }}
                                >
                                  Tạm hết
                                </span>
                              )}
                            </div>

                            {hasSizes ? (
                              <div className="flex flex-wrap gap-1.5 sm:gap-2">
                                {item.sizes.map((size) => {
                                  const finalPrice = calculateFinalSizePrice(
                                    item.basePrice,
                                    size.extraPrice,
                                  );
                                  return (
                                    <div
                                      key={size.id}
                                      className="inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1 text-[13px]"
                                      style={
                                        outOfStock
                                          ? {
                                              backgroundColor: 'var(--color-surface-subtle)',
                                              borderColor: 'var(--color-border-strong)',
                                              color: 'var(--color-text-secondary)',
                                            }
                                          : {
                                              backgroundColor: 'var(--color-bg-canvas)',
                                              borderColor: 'var(--color-border-subtle)',
                                              color: 'var(--color-text-primary)',
                                            }
                                      }
                                    >
                                      <span
                                        className="font-semibold"
                                        style={{ color: 'var(--color-text-secondary)' }}
                                      >
                                        {formatSizeLabel(size.name)}
                                      </span>
                                      <span className="font-bold tabular-nums">
                                        {formatMenuVnd(finalPrice)}
                                      </span>
                                    </div>
                                  );
                                })}
                              </div>
                            ) : (
                              <div>
                                <span
                                  className="text-[16px] font-bold tabular-nums"
                                  style={{
                                    color: outOfStock
                                      ? 'var(--color-text-secondary)'
                                      : 'var(--color-brand-primary)',
                                  }}
                                >
                                  {formatMenuVnd(item.basePrice)}
                                </span>
                              </div>
                            )}
                          </div>
                        </article>
                      );
                    })}
                  </div>
                </section>
              );
            })}

            {/* Separate Toppings Area */}
            {filtered.toppings.length > 0 && (
              <section
                id={TOPPINGS_SECTION_ID}
                aria-labelledby="menu-toppings-heading"
                className="scroll-mt-36 space-y-3 pt-4 border-t"
                style={{ borderColor: 'var(--color-border-subtle)' }}
              >
                <div className="space-y-0.5">
                  <div className="flex items-baseline justify-between gap-2">
                    <h2
                      id="menu-toppings-heading"
                      className="text-[18px] sm:text-[20px] font-bold tracking-tight"
                      style={{ color: 'var(--color-brand-primary)' }}
                    >
                      Topping thêm
                    </h2>
                    <span
                      className="text-[12px] font-semibold tabular-nums shrink-0"
                      style={{ color: 'var(--color-text-secondary)' }}
                    >
                      {filtered.toppings.length} lựa chọn
                    </span>
                  </div>
                  <p className="text-[13px]" style={{ color: 'var(--color-text-secondary)' }}>
                    Chọn thêm cùng đồ uống khi gọi món với nhân viên.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-3">
                  {filtered.toppings.map((topping) => {
                    const outOfStock = !topping.available;
                    return (
                      <article
                        key={topping.id}
                        className="rounded-2xl border px-4 py-3 flex items-center justify-between gap-3"
                        style={
                          outOfStock
                            ? {
                                backgroundColor: 'var(--color-surface-disabled)',
                                borderColor: 'var(--color-border-strong)',
                              }
                            : {
                                backgroundColor: 'var(--color-surface-card)',
                                borderColor: 'var(--color-border-subtle)',
                              }
                        }
                      >
                        <div className="min-w-0 space-y-1">
                          <h3
                            className="text-[15px] font-bold leading-snug break-words"
                            style={{
                              color: outOfStock
                                ? 'var(--color-text-secondary)'
                                : 'var(--color-text-primary)',
                            }}
                          >
                            {topping.name}
                          </h3>
                          {outOfStock && (
                            <span
                              className="inline-flex items-center rounded-full border px-2.5 py-0.5 text-[12px] font-bold"
                              style={{
                                backgroundColor: 'var(--color-status-danger-subtle)',
                                borderColor: 'var(--color-status-danger)',
                                color: 'var(--color-status-danger-text)',
                              }}
                            >
                              Tạm hết
                            </span>
                          )}
                        </div>
                        <span
                          className="text-[15px] font-bold tabular-nums shrink-0"
                          style={{
                            color: outOfStock
                              ? 'var(--color-text-secondary)'
                              : 'var(--color-brand-accent-text)',
                          }}
                        >
                          {formatMenuVnd(topping.price)}
                        </span>
                      </article>
                    );
                  })}
                </div>
              </section>
            )}
          </div>
        )}
      </main>

      <footer
        className="w-full border-t py-4 px-4 text-center text-[12px]"
        style={{
          borderColor: 'var(--color-border-subtle)',
          color: 'var(--color-text-secondary)',
        }}
      >
        Giá đã hiển thị đầy đủ theo từng cỡ món. Vui lòng gọi món với nhân viên tại quầy.
      </footer>
    </div>
  );
}
