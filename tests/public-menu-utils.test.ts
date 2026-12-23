import { describe, expect, it } from 'vitest';
import type { PublicMenuDto } from '@/modules/catalog/public-menu';
import {
  buildCurrentImageHeader, mapCatalogError, validateImageDimensions, validateSelectedImageFile,
} from '@/components/catalog/catalog-utils';
import {
  buildGuestDocumentTitle,
  calculateFinalSizePrice,
  filterPublicMenu,
  formatMenuVnd,
  formatSizeLabel,
  getDisplayStoreAddress,
  getDisplayStoreName,
  hasAnyMenuContent,
  isLatestRequestSeq,
  normalizeMenuSearchText,
  parsePublicMenuPayload,
} from '@/components/menu/public-menu-utils';

const sampleMenu: PublicMenuDto = {
  store: { name: 'Cafe Bình Minh', address: '12 Nguyễn Huệ, Q.1' },
  categories: [
    {
      id: 'cat-coffee',
      name: 'Cà phê phin',
      items: [
        {
          id: 'item-1',
          name: 'Cà phê sữa',
          basePrice: 25000,
          available: true,
          sizes: [
            { id: 's-m', name: 'M', extraPrice: 0 },
            { id: 's-l', name: 'L', extraPrice: 5000 },
          ],
        },
        {
          id: 'item-2',
          name: 'Bạc xỉu',
          basePrice: 30000,
          available: false,
          sizes: [],
        },
      ],
    },
    {
      id: 'cat-tea',
      name: 'Trà trái cây',
      items: [
        {
          id: 'item-3',
          name: 'Trà đào',
          basePrice: 30000,
          available: true,
          sizes: [
            { id: 's-m2', name: 'M', extraPrice: 0 },
            { id: 's-l2', name: 'L', extraPrice: 7000 },
          ],
        },
      ],
    },
  ],
  toppings: [
    { id: 'top-1', name: 'Trân châu', price: 5000, available: true },
    { id: 'top-2', name: 'Kem muối', price: 10000, available: false },
    { id: 'top-3', name: 'Ít đá', price: 0, available: true },
  ],
};

describe('public-menu-utils', () => {
  it('normalizes Vietnamese text with diacritics, đ/Đ, and extra spaces', () => {
    expect(normalizeMenuSearchText('Cà Phê Sữa Đá')).toBe('ca phe sua da');
    expect(normalizeMenuSearchText('  Đường   đen  ')).toBe('duong den');
    expect(normalizeMenuSearchText('Trà đào')).toBe('tra dao');
    expect(normalizeMenuSearchText('Ít đá')).toBe('it da');
  });

  it('formats integer VND and calculates final size prices', () => {
    expect(formatMenuVnd(0)).toBe('0 đ');
    expect(formatMenuVnd(25000)).toBe('25.000 đ');
    expect(formatMenuVnd(1250000)).toBe('1.250.000 đ');

    expect(calculateFinalSizePrice(25000, 0)).toBe(25000);
    expect(calculateFinalSizePrice(25000, 5000)).toBe(30000);
    expect(calculateFinalSizePrice(30000, 7000)).toBe(37000);
  });

  it('formats size labels without duplicating "Cỡ"', () => {
    expect(formatSizeLabel('M')).toBe('Cỡ M');
    expect(formatSizeLabel('Lớn')).toBe('Cỡ Lớn');
    expect(formatSizeLabel('Cỡ L')).toBe('Cỡ L');
    expect(formatSizeLabel('cỡ lớn')).toBe('cỡ lớn');
    expect(formatSizeLabel('  ')).toBe('Cỡ');
  });

  it('handles empty store name and address gracefully', () => {
    expect(getDisplayStoreName('')).toBe('Thực đơn');
    expect(getDisplayStoreName('   ')).toBe('Thực đơn');
    expect(getDisplayStoreName('  Quán Mộc  ')).toBe('Quán Mộc');

    expect(getDisplayStoreAddress('')).toBeNull();
    expect(getDisplayStoreAddress('   ')).toBeNull();
    expect(getDisplayStoreAddress('123 Lê Lợi')).toBe('123 Lê Lợi');

    expect(buildGuestDocumentTitle('')).toBe('Thực đơn quán');
    expect(buildGuestDocumentTitle('Quán Mộc')).toBe('Quán Mộc — Thực đơn');
  });

  it('filters items and toppings with accent-insensitive search', () => {
    const coffeeSearch = filterPublicMenu(sampleMenu, 'ca phe sua');
    expect(coffeeSearch.hasAnyMatch).toBe(true);
    expect(coffeeSearch.categories).toHaveLength(1);
    expect(coffeeSearch.categories[0]!.items.map((i) => i.name)).toEqual(['Cà phê sữa']);
    expect(coffeeSearch.toppings).toHaveLength(0);

    const teaSearch = filterPublicMenu(sampleMenu, 'TRA DAO');
    expect(teaSearch.categories).toHaveLength(1);
    expect(teaSearch.categories[0]!.items[0]!.name).toBe('Trà đào');

    const toppingSearch = filterPublicMenu(sampleMenu, 'kem muoi');
    expect(toppingSearch.hasAnyMatch).toBe(true);
    expect(toppingSearch.categories).toHaveLength(0);
    expect(toppingSearch.toppings.map((t) => t.name)).toEqual(['Kem muối']);

    const dSearch = filterPublicMenu(sampleMenu, 'it da');
    expect(dSearch.toppings.map((t) => t.name)).toEqual(['Ít đá']);

    const noMatch = filterPublicMenu(sampleMenu, 'sinh to bo');
    expect(noMatch.hasAnyMatch).toBe(false);
    expect(noMatch.categories).toHaveLength(0);
    expect(noMatch.toppings).toHaveLength(0);
  });

  it('detects empty menu vs populated menu', () => {
    expect(hasAnyMenuContent(sampleMenu)).toBe(true);
    expect(
      hasAnyMenuContent({
        store: { name: '', address: '' },
        categories: [],
        toppings: [],
      }),
    ).toBe(false);
    expect(
      hasAnyMenuContent({
        store: { name: '', address: '' },
        categories: [{ id: 'c1', name: 'Trống', items: [] }],
        toppings: [],
      }),
    ).toBe(false);
    expect(
      hasAnyMenuContent({
        store: { name: '', address: '' },
        categories: [],
        toppings: [{ id: 't1', name: 'Trân châu', price: 5000, available: true }],
      }),
    ).toBe(true);
  });

  it('checks latest request sequence to prevent stale response overwrite', () => {
    expect(isLatestRequestSeq(2, 2)).toBe(true);
    expect(isLatestRequestSeq(1, 2)).toBe(false);
  });

  it('validates API payload strictly and rejects malformed objects', () => {
    expect(parsePublicMenuPayload(sampleMenu)).toEqual(sampleMenu);
    expect(parsePublicMenuPayload(null)).toBeNull();
    expect(parsePublicMenuPayload({ error: { message: 'Lỗi' } })).toBeNull();
    expect(
      parsePublicMenuPayload({
        store: { name: 'Quán', address: '' },
        categories: [{ id: '1', name: 'Cà phê', items: [{ id: 'i1', name: 'Đen' }] }],
        toppings: [],
      }),
    ).toBeNull();
  });

  it('preserves the product photo through search and falls back for a non-image URL', () => {
    const payload = structuredClone(sampleMenu);
    const item = payload.categories[0]!.items[0]!;
    item.imageUrl = 'https://fixture.supabase.co/storage/v1/object/public/menu-images/a.webp';
    const parsed = parsePublicMenuPayload(payload)!;
    expect(filterPublicMenu(parsed, 'ca phe sua').categories[0]!.items[0]!.imageUrl).toBe(item.imageUrl);
    expect(buildCurrentImageHeader(item.imageUrl)).toBe(item.imageUrl);
    item.imageUrl = 'data:text/html,invalid';
    expect(parsePublicMenuPayload(payload)!.categories[0]!.items[0]!.imageUrl).toBeUndefined();
    expect(buildCurrentImageHeader(undefined)).toBe('none');
  });

  it('validates image limits and keeps unrelated service errors distinct', () => {
    expect(validateImageDimensions(5000, 4000)).toBeNull();
    expect(validateImageDimensions(5001, 4000)).toBeTruthy();
    expect(validateSelectedImageFile(new File(['x'], 'a.svg', { type: 'image/svg+xml' }))).toBeTruthy();
    expect(validateSelectedImageFile(new File(['x'], 'a.png', { type: 'image/png' }))).toBeNull();
    expect(mapCatalogError(503, null).code).not.toBe('IMAGE_STORAGE_UNAVAILABLE');
  });
});
