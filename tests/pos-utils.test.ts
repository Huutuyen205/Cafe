import { describe, expect, it } from 'vitest';
import type { CatalogDto } from '@/modules/catalog/schemas';
import {
  addOrMergeDraftItem,
  calculateProvisionalLineTotal,
  calculateProvisionalSubtotal,
  clearAllPosDrafts,
  clearOtherUsersDrafts,
  loadPosDraft,
  mapPosError,
  savePosDraft,
  syncDraftWithCatalog,
  toApiItemInputs,
  updateDraftItemQuantity,
  validatePaymentDrafts,
  type PosDraftItem,
  type PosPersistedDraft,
  type StorageLike,
} from '@/modules/orders/pos-utils';

function createMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    key(index: number) {
      return [...map.keys()][index] ?? null;
    },
    getItem(key: string) {
      return map.get(key) ?? null;
    },
    setItem(key: string, value: string) {
      map.set(key, value);
    },
    removeItem(key: string) {
      map.delete(key);
    },
  };
}

const sampleCatalog: CatalogDto = {
  categories: [
    {
      id: 'cat-1',
      name: 'Cà phê',
      sortOrder: 0,
      status: 'ACTIVE',
      items: [
        {
          id: 'item-cf01',
          code: 'CF01',
          name: 'Cà phê sữa',
          basePrice: 25000,
          status: 'AVAILABLE',
          priceVersion: 'a'.repeat(64),
          sizes: [
            { id: 'sz-m', name: 'M', extraPrice: 0, status: 'ACTIVE' },
            { id: 'sz-l', name: 'L', extraPrice: 5000, status: 'ACTIVE' },
          ],
        },
        {
          id: 'item-bn01',
          code: 'BN01',
          name: 'Bánh ngọt',
          basePrice: 20000,
          status: 'AVAILABLE',
          priceVersion: 'b'.repeat(64),
          sizes: [],
        },
      ],
    },
  ],
  modifiers: [
    { id: 'mod-1', name: 'Trân châu', price: 5000, status: 'AVAILABLE' },
    { id: 'mod-2', name: 'Kem muối', price: 10000, status: 'OUT_OF_STOCK' },
  ],
};

describe('POS cart & provisional money helpers', () => {
  it('tính đúng tạm tính từng dòng và cả giỏ theo BR-01', () => {
    const line: PosDraftItem = {
      draftLineId: 'l1',
      menuItemId: 'item-cf01',
      code: 'CF01',
      name: 'Cà phê sữa',
      basePrice: 25000,
      sizeOptionId: 'sz-l',
      sizeName: 'L',
      sizeExtraPrice: 5000,
      modifiers: [{ id: 'mod-1', name: 'Trân châu', price: 5000 }],
      quantity: 2,
      note: 'Ít đá',
    };
    expect(calculateProvisionalLineTotal(line)).toBe(70000);
    expect(calculateProvisionalSubtotal([line])).toBe(70000);
  });

  it('gộp dòng trùng cấu hình và tách dòng khi khác ghi chú hoặc topping', () => {
    let seq = 0;
    const makeId = () => `line-${++seq}`;
    const base = {
      menuItemId: 'item-cf01',
      code: 'CF01',
      name: 'Cà phê sữa',
      basePrice: 25000,
      sizeOptionId: 'sz-m',
      sizeName: 'M',
      sizeExtraPrice: 0,
      modifiers: [{ id: 'mod-1', name: 'Trân châu', price: 5000 }],
      quantity: 1,
      note: '',
    };

    const r1 = addOrMergeDraftItem([], base, makeId);
    expect(r1.ok).toBe(true);
    if (!r1.ok) return;

    const r2 = addOrMergeDraftItem(r1.items, { ...base, quantity: 2 }, makeId);
    expect(r2.ok).toBe(true);
    if (!r2.ok) return;
    expect(r2.items).toHaveLength(1);
    expect(r2.items[0]!.quantity).toBe(3);

    const r3 = addOrMergeDraftItem(r2.items, { ...base, note: 'Ít ngọt' }, makeId);
    expect(r3.ok).toBe(true);
    if (!r3.ok) return;
    expect(r3.items).toHaveLength(2);

    const apiItems = toApiItemInputs(r3.items);
    expect(apiItems[0]).toEqual({
      menuItemId: 'item-cf01',
      sizeOptionId: 'sz-m',
      modifierIds: ['mod-1'],
      quantity: 3,
    });
    expect(apiItems[1]!.note).toBe('Ít ngọt');

    const afterDec = updateDraftItemQuantity(r3.items, r3.items[1]!.draftLineId, -1);
    expect(afterDec).toHaveLength(1);
  });

  it('đồng bộ giỏ với thực đơn mới: phát hiện đổi giá và món/topping hết hàng', () => {
    const draft: PosDraftItem[] = [
      {
        draftLineId: 'l1',
        menuItemId: 'item-cf01',
        code: 'CF01',
        name: 'Cà phê sữa',
        basePrice: 20000, // giá cũ trước khi thực đơn đổi lên 25.000
        sizeOptionId: 'sz-l',
        sizeName: 'L',
        sizeExtraPrice: 5000,
        modifiers: [{ id: 'mod-2', name: 'Kem muối', price: 10000 }], // mod-2 đang OUT_OF_STOCK
        quantity: 1,
        note: '',
      },
    ];
    const synced = syncDraftWithCatalog(draft, sampleCatalog);
    expect(synced.priceChanged).toBe(true);
    expect(synced.previousSubtotal).toBe(35000);
    expect(synced.newSubtotal).toBe(40000);
    expect(synced.unavailableLineIds).toEqual(['l1']);
    expect(synced.unavailableNames).toContain('Kem muối');
  });
});

describe('Payment validation (đơn lẻ và kết hợp)', () => {
  it('chấp nhận trả kết hợp 3 phương thức khớp tổng và tính tiền thối đúng', () => {
    const res = validatePaymentDrafts(
      120000,
      [
        { method: 'CASH', amount: 50000, receivedAmount: 100000 },
        { method: 'VIETQR', amount: 40000 },
        { method: 'CARD', amount: 30000, reference: 'POS-991' },
      ],
      true,
    );
    expect(res.valid).toBe(true);
    expect(res.allocated).toBe(120000);
    expect(res.remaining).toBe(0);
    expect(res.cashChange).toBe(50000);
    expect(res.payload).toEqual([
      { method: 'CASH', amount: 50000, receivedAmount: 100000 },
      { method: 'VIETQR', amount: 40000 },
      { method: 'CARD', amount: 30000, reference: 'POS-991' },
    ]);
  });

  it('chặn trùng phương thức, thiếu mã thẻ, thiếu cấu hình VietQR, tiền khách đưa nhỏ hơn tiền mặt', () => {
    expect(
      validatePaymentDrafts(
        100000,
        [
          { method: 'CASH', amount: 50000, receivedAmount: 50000 },
          { method: 'CASH', amount: 50000, receivedAmount: 50000 },
        ],
        true,
      ).valid,
    ).toBe(false);

    expect(
      validatePaymentDrafts(50000, [{ method: 'CARD', amount: 50000, reference: '   ' }], true).valid,
    ).toBe(false);

    expect(
      validatePaymentDrafts(50000, [{ method: 'VIETQR', amount: 50000 }], false).valid,
    ).toBe(false);

    expect(
      validatePaymentDrafts(50000, [{ method: 'CASH', amount: 50000, receivedAmount: 40000 }], true).valid,
    ).toBe(false);

    // Tổng 0 đ không cần khoản thu
    expect(validatePaymentDrafts(0, [], true).valid).toBe(true);
  });
});

describe('User-scoped sessionStorage draft persistence & SCR-03 error mapping', () => {
  it('giữ giỏ theo từng user, chuyển submitting sang uncertain khi tải lại, xóa khi đổi user', () => {
    const storage = createMemoryStorage();
    const draft: PosPersistedDraft = {
      version: 1,
      userId: 'user-a',
      orderId: null,
      serviceType: 'TAKEAWAY',
      paymentMode: 'PAY_FIRST',
      tableId: null,
      items: [],
      draftStartedAt: '2026-12-22T09:00:00.000Z',
      orderCode: 'ORD-20261222-0001',
      reserveCodeKey: '11111111-1111-4111-8111-111111111111',
      pendingSubmission: {
        kind: 'create',
        idempotencyKey: '22222222-2222-4222-8222-222222222222',
        payload: {
          idempotencyKey: '22222222-2222-4222-8222-222222222222',
          serviceType: 'TAKEAWAY',
          paymentMode: 'PAY_FIRST',
          orderCode: 'ORD-20261222-0001',
          draftStartedAt: '2026-12-22T09:00:00.000Z',
          items: [{ menuItemId: 'item-bn01', modifierIds: [], quantity: 1 }],
          payments: [{ method: 'VIETQR', amount: 20000 }],
        },
        expectedTotal: 20000,
        hasVietQr: true,
        orderCode: 'ORD-20261222-0001',
        status: 'submitting',
      },
    };
    savePosDraft(storage, draft);

    const restored = loadPosDraft(storage, 'user-a');
    expect(restored?.orderCode).toBe('ORD-20261222-0001');
    expect(restored?.pendingSubmission?.status).toBe('uncertain');
    expect(restored?.pendingSubmission?.idempotencyKey).toBe('22222222-2222-4222-8222-222222222222');

    // User khác không đọc được và sẽ dọn nháp cũ
    expect(loadPosDraft(storage, 'user-b')).toBeNull();
    clearOtherUsersDrafts(storage, 'user-b');
    expect(loadPosDraft(storage, 'user-a')).toBeNull();

    savePosDraft(storage, draft);
    clearAllPosDrafts(storage);
    expect(storage.length).toBe(0);
  });

  it('ánh xạ đầy đủ mã lỗi SCR-03 trong phạm vi', () => {
    const unavail = mapPosError(409, {
      error: { code: 'ITEM_UNAVAILABLE', details: { names: ['Trà đào', 'Kem muối'] } },
    });
    expect(unavail.code).toBe('ITEM_UNAVAILABLE');
    expect(unavail.shouldReloadCatalog).toBe(true);
    expect(unavail.message).toContain('Trà đào, Kem muối');

    expect(mapPosError(409, { error: { code: 'SHIFT_REQUIRED' } }).shouldReloadShift).toBe(true);
    expect(mapPosError(409, { error: { code: 'SHIFT_ALREADY_OPEN' } }).shouldReloadShift).toBe(true);
    expect(mapPosError(409, { error: { code: 'EXPLANATION_REQUIRED' } }).shouldReloadShift).toBe(true);
    expect(mapPosError(409, { error: { code: 'ORDER_VERSION_CONFLICT' } }).shouldReloadOrder).toBe(true);
    expect(mapPosError(409, { error: { code: 'ORDER_CODE_INVALID' } }).clearReservedCode).toBe(true);
    expect(mapPosError(400, { error: { code: 'PAYMENT_MISMATCH' } }).shouldReloadCatalog).toBe(true);
  });
});
