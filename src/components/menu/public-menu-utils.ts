import type { PublicMenuDto } from '@/modules/catalog/public-menu';

export type PublicMenuCategory = PublicMenuDto['categories'][number];
export type PublicMenuItem = PublicMenuCategory['items'][number];
export type PublicMenuSize = PublicMenuItem['sizes'][number];
export type PublicMenuTopping = PublicMenuDto['toppings'][number];

export interface FilteredPublicMenu {
  categories: PublicMenuCategory[];
  toppings: PublicMenuTopping[];
  totalMatchedItems: number;
  totalMatchedToppings: number;
  hasAnyMatch: boolean;
}

export const PUBLIC_MENU_FALLBACK_TITLE = 'Thực đơn';
export const PUBLIC_MENU_POLL_INTERVAL_MS = 30_000;
export const PUBLIC_MENU_TIMEOUT_MS = 10_000;
export const TOPPINGS_SECTION_ID = 'menu-section-toppings';

/**
 * Normalize Vietnamese text for accent-insensitive search:
 * decomposes diacritics, converts đ/Đ -> d, lowercases, and collapses spaces.
 */
export function normalizeMenuSearchText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Format integer VND amount per DAC-TA-MAN-HINH §1.7 (e.g. 25000 -> "25.000 đ").
 */
export function formatMenuVnd(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.trunc(amount) : 0;
  const sign = safe < 0 ? '-' : '';
  const digits = String(Math.abs(safe)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${sign}${digits} đ`;
}

/**
 * Compute final displayed price for a menu item size (basePrice + extraPrice).
 */
export function calculateFinalSizePrice(basePrice: number, extraPrice: number): number {
  const safeBase = Number.isFinite(basePrice) ? Math.trunc(basePrice) : 0;
  const safeExtra = Number.isFinite(extraPrice) ? Math.trunc(extraPrice) : 0;
  return Math.max(0, safeBase + safeExtra);
}

/**
 * Format a size name for guest display without duplicating the word "Cỡ".
 */
export function formatSizeLabel(sizeName: string): string {
  const trimmed = sizeName.trim();
  if (!trimmed) return 'Cỡ';
  if (/^cỡ(\s|$)/i.test(trimmed)) return trimmed;
  return `Cỡ ${trimmed}`;
}

export function getDisplayStoreName(name: string | null | undefined): string {
  const trimmed = (name ?? '').trim();
  return trimmed.length > 0 ? trimmed : PUBLIC_MENU_FALLBACK_TITLE;
}

export function getDisplayStoreAddress(address: string | null | undefined): string | null {
  const trimmed = (address ?? '').trim();
  return trimmed.length > 0 ? trimmed : null;
}

export function buildGuestDocumentTitle(storeName: string | null | undefined): string {
  const trimmed = (storeName ?? '').trim();
  return trimmed.length > 0 ? `${trimmed} — Thực đơn` : 'Thực đơn quán';
}

export function getCategorySectionId(categoryId: string): string {
  return `menu-cat-${categoryId}`;
}

export function hasAnyMenuContent(menu: PublicMenuDto): boolean {
  return menu.categories.some((cat) => cat.items.length > 0) || menu.toppings.length > 0;
}

/**
 * Filter categories, items, and toppings by accent-insensitive search query.
 * Empty query returns non-empty categories and all toppings unchanged.
 */
export function filterPublicMenu(menu: PublicMenuDto, rawQuery: string): FilteredPublicMenu {
  const query = normalizeMenuSearchText(rawQuery);

  const nonEmptyCategories = menu.categories.filter((cat) => cat.items.length > 0);
  if (!query) {
    const totalMatchedItems = nonEmptyCategories.reduce((sum, cat) => sum + cat.items.length, 0);
    const totalMatchedToppings = menu.toppings.length;
    return {
      categories: nonEmptyCategories,
      toppings: menu.toppings,
      totalMatchedItems,
      totalMatchedToppings,
      hasAnyMatch: totalMatchedItems > 0 || totalMatchedToppings > 0,
    };
  }

  const matchedCategories: PublicMenuCategory[] = [];
  let totalMatchedItems = 0;

  for (const cat of nonEmptyCategories) {
    const matchedItems = cat.items.filter((item) =>
      normalizeMenuSearchText(item.name).includes(query),
    );
    if (matchedItems.length > 0) {
      matchedCategories.push({ ...cat, items: matchedItems });
      totalMatchedItems += matchedItems.length;
    }
  }

  const matchedToppings = menu.toppings.filter((topping) =>
    normalizeMenuSearchText(topping.name).includes(query),
  );

  return {
    categories: matchedCategories,
    toppings: matchedToppings,
    totalMatchedItems,
    totalMatchedToppings: matchedToppings.length,
    hasAnyMatch: totalMatchedItems > 0 || matchedToppings.length > 0,
  };
}

/**
 * Guard against stale out-of-order responses overwriting fresher data.
 */
export function isLatestRequestSeq(requestSeq: number, latestSeq: number): boolean {
  return requestSeq === latestSeq;
}

/**
 * Format last-updated clock in Asia/Ho_Chi_Minh timezone (HH:mm).
 */
export function formatUpdatedTimeVn(timestampMs: number): string {
  if (!Number.isFinite(timestampMs)) return '';
  return new Intl.DateTimeFormat('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(new Date(timestampMs));
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isSafeImageUrl(url: string): boolean {
  return /^https?:\/\//i.test(url) || url.startsWith('/');
}

/**
 * Validate and normalize payload from GET /api/v1/public/menu so unexpected responses
 * cleanly fall into the error state instead of throwing during render.
 */
export function parsePublicMenuPayload(data: unknown): PublicMenuDto | null {
  if (!isRecord(data)) return null;
  const storeRaw = data.store;
  const categoriesRaw = data.categories;
  const toppingsRaw = data.toppings;

  if (!isRecord(storeRaw) || !Array.isArray(categoriesRaw) || !Array.isArray(toppingsRaw)) {
    return null;
  }
  if (typeof storeRaw.name !== 'string' || typeof storeRaw.address !== 'string') {
    return null;
  }

  const categories: PublicMenuCategory[] = [];
  for (const cat of categoriesRaw) {
    if (!isRecord(cat) || typeof cat.id !== 'string' || typeof cat.name !== 'string' || !Array.isArray(cat.items)) {
      return null;
    }
    const items: PublicMenuItem[] = [];
    for (const item of cat.items) {
      if (
        !isRecord(item) ||
        typeof item.id !== 'string' ||
        typeof item.name !== 'string' ||
        typeof item.basePrice !== 'number' ||
        !Number.isFinite(item.basePrice) ||
        typeof item.available !== 'boolean' ||
        !Array.isArray(item.sizes)
      ) {
        return null;
      }
      if (item.imageUrl !== undefined && typeof item.imageUrl !== 'string') {
        return null;
      }
      const trimmedImageUrl =
        typeof item.imageUrl === 'string' ? item.imageUrl.trim() : '';
      const validImageUrl =
        trimmedImageUrl.length > 0 && isSafeImageUrl(trimmedImageUrl)
          ? trimmedImageUrl
          : undefined;
      const sizes: PublicMenuSize[] = [];
      for (const size of item.sizes) {
        if (
          !isRecord(size) ||
          typeof size.id !== 'string' ||
          typeof size.name !== 'string' ||
          typeof size.extraPrice !== 'number' ||
          !Number.isFinite(size.extraPrice)
        ) {
          return null;
        }
        sizes.push({
          id: size.id,
          name: size.name,
          extraPrice: size.extraPrice,
        });
      }
      items.push({
        id: item.id,
        name: item.name,
        ...(validImageUrl ? { imageUrl: validImageUrl } : {}),
        basePrice: item.basePrice,
        available: item.available,
        sizes,
      });
    }
    categories.push({
      id: cat.id,
      name: cat.name,
      items,
    });
  }

  const toppings: PublicMenuTopping[] = [];
  for (const topping of toppingsRaw) {
    if (
      !isRecord(topping) ||
      typeof topping.id !== 'string' ||
      typeof topping.name !== 'string' ||
      typeof topping.price !== 'number' ||
      !Number.isFinite(topping.price) ||
      typeof topping.available !== 'boolean'
    ) {
      return null;
    }
    toppings.push({
      id: topping.id,
      name: topping.name,
      price: topping.price,
      available: topping.available,
    });
  }

  return {
    store: {
      name: storeRaw.name,
      address: storeRaw.address,
    },
    categories,
    toppings,
  };
}
