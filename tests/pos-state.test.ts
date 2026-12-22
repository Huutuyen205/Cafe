import { describe, expect, it } from 'vitest';
import type { FloorDto } from '@/modules/floor/schemas';
import {
  buildPosUrlForContext,
  canOpenPaymentInMode,
  canRunNewDraftAction,
  checkOrderSwitch,
  type OrderSwitchSnapshot,
  computeAutoSecondRowAmount,
  derivePosOrderMode,
  detectSelectedTableOccupiedByOther,
  evaluateContextSwitch,
  evaluateMenuItemSelection,
  planPosHydration,
  resolveSubmissionHttpError,
  shouldAcceptReservedCode,
  shouldAutoOpenTableOrder,
  shouldClearPosDraftAfterForbidden,
  shouldClosePaymentModalForMode,
  shouldWarnBeforeLogout,
} from '@/modules/orders/pos-state';
import type { OrderDto } from '@/modules/orders/schemas';
import {
  loadPosDraft,
  savePosDraft,
  type PendingSubmission,
  type PosDraftItem,
  type PosPersistedDraft,
  type StorageLike,
} from '@/modules/orders/pos-utils';

function makeMemoryStorage(): StorageLike {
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

const sampleItem: PosDraftItem = {
  draftLineId: 'l1',
  menuItemId: 'm1',
  code: 'BN01',
  name: 'Bánh ngọt',
  basePrice: 20000,
  sizeOptionId: null,
  sizeName: null,
  sizeExtraPrice: 0,
  modifiers: [],
  quantity: 1,
  note: '',
};

const samplePending: PendingSubmission = {
  kind: 'create',
  idempotencyKey: '11111111-1111-4111-8111-111111111111',
  payload: {
    idempotencyKey: '11111111-1111-4111-8111-111111111111',
    serviceType: 'TAKEAWAY',
    paymentMode: 'PAY_FIRST',
    orderCode: 'ORD-20261222-0001',
    draftStartedAt: '2026-12-22T10:00:00.000Z',
    items: [{ menuItemId: 'm1', modifierIds: [], quantity: 1 }],
    payments: [{ method: 'CASH', amount: 20000, receivedAmount: 20000 }],
  },
  expectedTotal: 20000,
  hasVietQr: false,
  orderCode: 'ORD-20261222-0001',
  status: 'uncertain',
};

const floorWithOccupiedB01: FloorDto = {
  areas: [
    {
      id: 'a1',
      name: 'Tầng 1',
      sortOrder: 0,
      active: true,
      tables: [
        {
          id: 't-b01',
          name: 'B01',
          sortOrder: 1,
          active: true,
          status: 'OCCUPIED',
          order: {
            id: 'ord-b01',
            code: 'ORD-20261222-0011',
            total: 45000,
            submittedAt: '2026-12-22T10:00:00.000Z',
            itemCount: 2,
            doneCount: 0,
          },
        },
        {
          id: 't-b02',
          name: 'B02',
          sortOrder: 2,
          active: true,
          status: 'EMPTY',
          order: null,
        },
      ],
    },
  ],
};

describe('BUG-024: giữ khóa khi 401 lúc gửi lại uncertain và rà 403', () => {
  it('giữ nguyên pendingSubmission khi gửi lại trạng thái uncertain gặp 401', () => {
    const retry401 = resolveSubmissionHttpError({
      status: 401,
      wasPreviouslyUncertain: true,
      submission: { ...samplePending, status: 'submitting' },
    });
    expect(retry401.action).toBe('unauthorized');
    expect(retry401.nextPendingSubmission?.status).toBe('uncertain');
    expect(retry401.nextPendingSubmission?.idempotencyKey).toBe(samplePending.idempotencyKey);
    expect(retry401.nextPendingSubmission?.orderCode).toBe('ORD-20261222-0001');
  });

  it('bỏ khóa khi 401 xảy ra ở lần gửi đầu tiên (chưa từng uncertain)', () => {
    const first401 = resolveSubmissionHttpError({
      status: 401,
      wasPreviouslyUncertain: false,
      submission: { ...samplePending, status: 'submitting' },
    });
    expect(first401.action).toBe('unauthorized');
    expect(first401.nextPendingSubmission).toBeNull();
  });

  it('giữ khóa khi 403 trên yêu cầu uncertain và chỉ xóa nháp khi /auth/me xác nhận thật sự mất vai', () => {
    const retry403 = resolveSubmissionHttpError({
      status: 403,
      wasPreviouslyUncertain: true,
      submission: { ...samplePending, status: 'submitting' },
    });
    expect(retry403.action).toBe('forbidden');
    expect(retry403.nextPendingSubmission?.status).toBe('uncertain');

    expect(shouldClearPosDraftAfterForbidden({ kind: 'redirect', to: '/kds' })).toBe(true);
    expect(shouldClearPosDraftAfterForbidden({ kind: 'redirect', to: '/login' })).toBe(false);
    expect(shouldClearPosDraftAfterForbidden({ kind: 'denied', message: 'denied' })).toBe(false);
    expect(shouldClearPosDraftAfterForbidden({ kind: 'error', message: 'net err' })).toBe(false);
  });

  it('bỏ khóa khi lỗi nghiệp vụ 409/400 (DEC-030), giữ uncertain khi 500', () => {
    expect(
      resolveSubmissionHttpError({
        status: 409,
        wasPreviouslyUncertain: true,
        submission: samplePending,
      }).nextPendingSubmission,
    ).toBeNull();

    expect(
      resolveSubmissionHttpError({
        status: 500,
        wasPreviouslyUncertain: false,
        submission: { ...samplePending, status: 'submitting' },
      }).nextPendingSubmission?.status,
    ).toBe('uncertain');
  });
});

describe('BUG-025: polling không tự đổi đơn/bàn, giữ giỏ khi bàn bị máy khác mở', () => {
  it('chỉ tự mở đơn theo tableId ở lần tải đầu khi giỏ trống và khớp bàn hiện tại', () => {
    expect(
      shouldAutoOpenTableOrder({
        loadMode: 'initial',
        requestedTableId: 't-b01',
        currentTableId: 't-b01',
        linkedOrderId: null,
        draftItemCount: 0,
        orderCode: null,
        hasPendingSubmission: false,
        floor: floorWithOccupiedB01,
      }),
    ).toEqual({ shouldOpen: true, orderId: 'ord-b01' });

    // Polling hoặc manual không bao giờ tự mở
    expect(
      shouldAutoOpenTableOrder({
        loadMode: 'poll',
        requestedTableId: 't-b01',
        currentTableId: 't-b01',
        linkedOrderId: null,
        draftItemCount: 0,
        orderCode: null,
        hasPendingSubmission: false,
        floor: floorWithOccupiedB01,
      }),
    ).toEqual({ shouldOpen: false });

    // Đã có món trong giỏ hoặc đã đổi sang bàn khác thì không tự mở
    expect(
      shouldAutoOpenTableOrder({
        loadMode: 'initial',
        requestedTableId: 't-b01',
        currentTableId: 't-b01',
        linkedOrderId: null,
        draftItemCount: 1,
        orderCode: null,
        hasPendingSubmission: false,
        floor: floorWithOccupiedB01,
      }),
    ).toEqual({ shouldOpen: false });

    expect(
      shouldAutoOpenTableOrder({
        loadMode: 'initial',
        requestedTableId: 't-b01',
        currentTableId: 't-b02',
        linkedOrderId: null,
        draftItemCount: 0,
        orderCode: null,
        hasPendingSubmission: false,
        floor: floorWithOccupiedB01,
      }),
    ).toEqual({ shouldOpen: false });
  });

  it('phát hiện bàn đang soạn bị máy khác mở và dựng URL khớp ngữ cảnh', () => {
    expect(
      detectSelectedTableOccupiedByOther({
        serviceType: 'DINE_IN',
        tableId: 't-b01',
        linkedOrderId: null,
        floor: floorWithOccupiedB01,
      }),
    ).toEqual({
      tableId: 't-b01',
      tableName: 'B01',
      orderId: 'ord-b01',
      orderCode: 'ORD-20261222-0011',
    });

    expect(
      detectSelectedTableOccupiedByOther({
        serviceType: 'TAKEAWAY',
        tableId: null,
        linkedOrderId: null,
        floor: floorWithOccupiedB01,
      }),
    ).toBeNull();

    expect(buildPosUrlForContext({ linkedOrderId: 'ord-1', serviceType: 'DINE_IN', tableId: 't-b01' })).toBe(
      '/pos?orderId=ord-1',
    );
    expect(buildPosUrlForContext({ linkedOrderId: null, serviceType: 'DINE_IN', tableId: 't-b02' })).toBe(
      '/pos?tableId=t-b02&mode=dine-in',
    );
    expect(buildPosUrlForContext({ linkedOrderId: null, serviceType: 'TAKEAWAY', tableId: null })).toBe(
      '/pos?mode=takeaway',
    );
  });
});

describe('BUG-026: cảnh báo đăng xuất khi còn yêu cầu chưa rõ kết quả', () => {
  it('bật cảnh báo khi có pendingSubmission, cho phép đăng xuất ngay khi rỗng', () => {
    expect(shouldWarnBeforeLogout(samplePending)).toBe(true);
    expect(shouldWarnBeforeLogout(null)).toBe(false);
  });
});

describe('BUG-027: xác nhận trước khi bỏ giỏ hoặc mã VietQR khi đổi bàn/đơn/URL', () => {
  it('hỏi xác nhận khi giỏ có món hoặc có mã VietQR, chặn khi uncertain', () => {
    expect(
      evaluateContextSwitch(
        {
          linkedOrderId: null,
          serviceType: 'TAKEAWAY',
          paymentMode: 'PAY_FIRST',
          tableId: null,
          itemCount: 1,
          orderCode: null,
          pendingSubmission: null,
        },
        { kind: 'order', orderId: 'ord-b01' },
      ),
    ).toEqual({ decision: 'confirm_discard', itemCount: 1, orderCode: null });

    expect(
      evaluateContextSwitch(
        {
          linkedOrderId: null,
          serviceType: 'TAKEAWAY',
          paymentMode: 'PAY_FIRST',
          tableId: null,
          itemCount: 0,
          orderCode: 'ORD-20261222-0001',
          pendingSubmission: null,
        },
        { kind: 'table', tableId: 't-b02' },
      ),
    ).toEqual({ decision: 'confirm_discard', itemCount: 0, orderCode: 'ORD-20261222-0001' });

    expect(
      evaluateContextSwitch(
        {
          linkedOrderId: null,
          serviceType: 'TAKEAWAY',
          paymentMode: 'PAY_FIRST',
          tableId: null,
          itemCount: 1,
          orderCode: null,
          pendingSubmission: samplePending,
        },
        { kind: 'table', tableId: 't-b02' },
      ),
    ).toEqual({ decision: 'block_uncertain' });
  });

  it('khi vào từ URL khác lúc giỏ cũ còn món thì giữ giỏ cũ và mở hộp xác nhận', () => {
    const oldDraft: PosPersistedDraft = {
      version: 1,
      userId: 'u1',
      orderId: null,
      serviceType: 'TAKEAWAY',
      paymentMode: 'PAY_FIRST',
      tableId: null,
      items: [sampleItem],
      draftStartedAt: '2026-12-22T10:00:00.000Z',
      orderCode: null,
      reserveCodeKey: null,
      pendingSubmission: null,
    };
    const plan = planPosHydration({
      restored: oldDraft,
      paramOrderId: null,
      paramTableId: 't-b02',
      paramMode: 'dine-in',
    });
    expect(plan.kind).toBe('restore_draft');
    if (plan.kind === 'restore_draft') {
      expect(plan.confirmSwitchTo).toEqual({ kind: 'table', tableId: 't-b02' });
      expect(plan.draft.items).toHaveLength(1);
    }
  });
});

describe('BUG-028: tải lại nhiều lần liên tiếp giữ món gọi thêm và liên kết đơn', () => {
  it('giữ nguyên orderId và món gọi thêm qua 2 lần tải lại khi GET chưa xong hoặc lỗi', () => {
    const storage = makeMemoryStorage();
    const initialDraft: PosPersistedDraft = {
      version: 1,
      userId: 'u1',
      orderId: 'ord-x',
      serviceType: 'DINE_IN',
      paymentMode: 'PAY_LATER',
      tableId: 't-b01',
      items: [sampleItem],
      draftStartedAt: '2026-12-22T10:00:00.000Z',
      orderCode: null,
      reserveCodeKey: null,
      pendingSubmission: null,
    };
    savePosDraft(storage, initialDraft);

    // Reload #1 while GET /orders/ord-x has not completed yet
    const r1 = loadPosDraft(storage, 'u1');
    const plan1 = planPosHydration({
      restored: r1,
      paramOrderId: 'ord-x',
      paramTableId: null,
      paramMode: null,
    });
    expect(plan1.kind).toBe('restore_draft');
    if (plan1.kind !== 'restore_draft') return;
    expect(plan1.loadOrderId).toBe('ord-x');
    expect(plan1.draft.items).toHaveLength(1);

    // Persist immediately before GET finishes (using linkedOrderId = plan1.loadOrderId)
    savePosDraft(storage, { ...plan1.draft, orderId: plan1.loadOrderId });

    // Reload #2 immediately after (GET never resolved or failed)
    const r2 = loadPosDraft(storage, 'u1');
    const plan2 = planPosHydration({
      restored: r2,
      paramOrderId: 'ord-x',
      paramTableId: null,
      paramMode: null,
    });
    expect(plan2.kind).toBe('restore_draft');
    if (plan2.kind !== 'restore_draft') return;
    expect(plan2.loadOrderId).toBe('ord-x');
    expect(plan2.draft.items).toHaveLength(1);
    expect(plan2.confirmSwitchTo).toBeNull();
  });
});

describe('BUG-030: phản hồi giữ mã VietQR phải khớp reserveCodeKey hiện tại', () => {
  it('chỉ nhận mã khi khớp key, epoch, chế độ PAY_FIRST và không phải đơn đã mở', () => {
    expect(
      shouldAcceptReservedCode({
        requestKey: 'k1',
        currentReserveKey: 'k1',
        requestEpoch: 3,
        currentEpoch: 3,
        paymentMode: 'PAY_FIRST',
        linkedOrderId: null,
      }),
    ).toBe(true);

    // Đã xóa giỏ / đổi key
    expect(
      shouldAcceptReservedCode({
        requestKey: 'k1',
        currentReserveKey: null,
        requestEpoch: 3,
        currentEpoch: 4,
        paymentMode: 'PAY_FIRST',
        linkedOrderId: null,
      }),
    ).toBe(false);

    // Key mới đã thay key cũ
    expect(
      shouldAcceptReservedCode({
        requestKey: 'k1',
        currentReserveKey: 'k2',
        requestEpoch: 3,
        currentEpoch: 4,
        paymentMode: 'PAY_FIRST',
        linkedOrderId: null,
      }),
    ).toBe(false);

    // Đã chuyển sang PAY_LATER
    expect(
      shouldAcceptReservedCode({
        requestKey: 'k1',
        currentReserveKey: 'k1',
        requestEpoch: 3,
        currentEpoch: 3,
        paymentMode: 'PAY_LATER',
        linkedOrderId: null,
      }),
    ).toBe(false);
  });
});

describe('BUG-032: tự động cập nhật phần còn thiếu ở dòng thanh toán thứ hai', () => {
  it('cập nhật dòng 2 khi sửa dòng 1 và người dùng chưa tự sửa dòng 2', () => {
    expect(
      computeAutoSecondRowAmount({
        total: 100000,
        rowCount: 2,
        editedIndex: 0,
        newFirstRowAmountRaw: '40000',
        secondRowManuallyEdited: false,
      }),
    ).toBe('60000');

    expect(
      computeAutoSecondRowAmount({
        total: 100000,
        rowCount: 2,
        editedIndex: 0,
        newFirstRowAmountRaw: '120000',
        secondRowManuallyEdited: false,
      }),
    ).toBe('0');

    // Khi đã tự sửa dòng 2 thì không ghi đè
    expect(
      computeAutoSecondRowAmount({
        total: 100000,
        rowCount: 2,
        editedIndex: 0,
        newFirstRowAmountRaw: '40000',
        secondRowManuallyEdited: true,
      }),
    ).toBeNull();

    // Khi có 3 dòng thì không tự sửa
    expect(
      computeAutoSecondRowAmount({
        total: 100000,
        rowCount: 3,
        editedIndex: 0,
        newFirstRowAmountRaw: '40000',
        secondRowManuallyEdited: false,
      }),
    ).toBeNull();
  });
});

const sampleOpenOrder: OrderDto = {
  id: 'ord-open-1',
  code: 'ORD-20261222-0050',
  status: 'SUBMITTED',
  serviceType: 'DINE_IN',
  paymentMode: 'PAY_LATER',
  tableId: 't-b01',
  tableName: 'B01',
  version: 1,
  subtotal: 25000,
  discountType: null,
  discountValue: null,
  discountAmount: 0,
  discountReason: null,
  total: 25000,
  createdByName: 'Thu ngân',
  paidByName: null,
  submittedAt: '2026-12-22T10:00:00.000Z',
  paidAt: null,
  voidReason: null,
  mergedIntoOrderId: null,
  items: [],
  payments: [],
};

describe('BUG-034: đơn liên kết chưa tải được hoặc đã đóng không bao giờ biến thành giỏ đơn mới', () => {
  it('khóa mọi thao tác đơn mới và thu tiền khi linkedOrderId có nhưng activeOrder còn null (đang tải / lỗi / 404), rồi mở lại khi tải thành công', () => {
    const loadingMode = derivePosOrderMode({
      linkedOrderId: 'ord-open-1',
      activeOrder: null,
      linkedOrderLoadStatus: 'loading',
      linkedOrderError: null,
    });
    expect(loadingMode).toEqual({ kind: 'linked_loading', orderId: 'ord-open-1' });
    expect(canRunNewDraftAction(loadingMode)).toBe(false);
    expect(canOpenPaymentInMode({ mode: loadingMode, draftItemCount: 2 })).toBe(false);
    expect(evaluateMenuItemSelection({ mode: loadingMode, draftItemCount: 2 })).toBe(
      'block_linked_unavailable',
    );

    const errorMode = derivePosOrderMode({
      linkedOrderId: 'ord-open-1',
      activeOrder: null,
      linkedOrderLoadStatus: 'error',
      linkedOrderError: 'Không tìm thấy đơn hàng.',
    });
    expect(errorMode).toEqual({
      kind: 'linked_error',
      orderId: 'ord-open-1',
      message: 'Không tìm thấy đơn hàng.',
    });
    expect(canRunNewDraftAction(errorMode)).toBe(false);
    expect(canOpenPaymentInMode({ mode: errorMode, draftItemCount: 2 })).toBe(false);
    expect(
      shouldClosePaymentModalForMode({
        paymentModalMode: 'PAY_LATER',
        paymentModalOrderId: 'ord-open-1',
        mode: errorMode,
      }),
    ).toBe(true);

    // Sau khi tải lại thành công (GET phục hồi) -> chuyển đúng sang linked_open
    const recoveredMode = derivePosOrderMode({
      linkedOrderId: 'ord-open-1',
      activeOrder: sampleOpenOrder,
      linkedOrderLoadStatus: 'loaded',
      linkedOrderError: null,
    });
    expect(recoveredMode.kind).toBe('linked_open');
    expect(canRunNewDraftAction(recoveredMode)).toBe(false);
    expect(canOpenPaymentInMode({ mode: recoveredMode, draftItemCount: 0 })).toBe(true);
    expect(canOpenPaymentInMode({ mode: recoveredMode, draftItemCount: 1 })).toBe(false);
    expect(evaluateMenuItemSelection({ mode: recoveredMode, draftItemCount: 1 })).toBe('allow');
  });

  it('đóng hộp thu tiền ngay nếu đơn liên kết mất dữ liệu hoặc chuyển sang PAID/VOIDED/MERGED', () => {
    for (const status of ['PAID', 'VOIDED', 'MERGED'] as const) {
      const closedMode = derivePosOrderMode({
        linkedOrderId: 'ord-open-1',
        activeOrder: { ...sampleOpenOrder, status },
        linkedOrderLoadStatus: 'loaded',
        linkedOrderError: null,
      });
      expect(closedMode.kind).toBe('linked_closed');
      expect(
        shouldClosePaymentModalForMode({
          paymentModalMode: 'PAY_LATER',
          paymentModalOrderId: 'ord-open-1',
          mode: closedMode,
        }),
      ).toBe(true);
      // Còn món gọi thêm chưa gửi -> bắt buộc hỏi xác nhận trước khi tạo đơn mới
      expect(evaluateMenuItemSelection({ mode: closedMode, draftItemCount: 1 })).toBe(
        'confirm_discard_closed_add_items',
      );
      // Không còn món nháp -> giữ hành vi cũ (tạo đơn mới ngay)
      expect(evaluateMenuItemSelection({ mode: closedMode, draftItemCount: 0 })).toBe(
        'start_new_from_closed',
      );
    }
  });
});

describe('BUG-027: phản hồi mở đơn đến muộn', () => {
  const start: OrderSwitchSnapshot = {
    epoch: 1, sequence: 1, orderId: null, tableId: null, serviceType: 'DINE_IN',
    paymentMode: 'PAY_FIRST', items: [], orderCode: null, reserveCodeKey: null,
    pendingSubmission: null,
  };

  it('hủy chuyển nếu thêm món khi GET đang chạy hoặc sửa ghi chú sau xác nhận', () => {
    const added = { ...start, items: [sampleItem] };
    expect(checkOrderSwitch(start, added)).toBe('changed');
    expect(checkOrderSwitch(added, { ...added, items: [{ ...sampleItem, note: 'Ít đá' }] })).toBe('changed');
    expect(checkOrderSwitch(added, { ...added })).toBe('apply');
  });

  it('giữ nháp khi có giao dịch, mã QR hoặc ngữ cảnh mới', () => {
    const changes: Partial<OrderSwitchSnapshot>[] = [
      { pendingSubmission: { ...samplePending, status: 'submitting' } },
      { pendingSubmission: samplePending },
      { reserveCodeKey: 'key-2' }, { orderCode: 'ORD-20261222-0002' },
      { paymentMode: 'PAY_LATER' }, { serviceType: 'TAKEAWAY' },
      { tableId: 't-b02' }, { orderId: 'ord-b02' }, { epoch: 2 },
    ];
    for (const change of changes) {
      expect(checkOrderSwitch(start, { ...start, ...change })).toBe('changed');
    }
  });

  it('hai lượt mở đơn cùng giỏ chỉ chấp nhận lượt cuối', () => {
    const last = { ...start, sequence: 2 };
    expect(checkOrderSwitch(start, last)).toBe('superseded');
    expect(checkOrderSwitch(last, last)).toBe('apply');
  });
});

describe('BUG-035: tại bàn chưa chọn số bàn', () => {
  const url = { paramOrderId: null, paramTableId: null, paramMode: 'dine-in' };

  it('mở được chế độ tại bàn từ URL khi chưa lưu nháp', () => {
    expect(buildPosUrlForContext({ linkedOrderId: null, serviceType: 'DINE_IN', tableId: null }))
      .toBe('/pos?mode=dine-in');
    expect(planPosHydration({ ...url, restored: null })).toEqual({
      kind: 'apply_target', target: { kind: 'table', tableId: null },
    });
  });

  it('khôi phục món và cách trả không hỏi lại, vẫn hỏi khi sang bàn cụ thể', () => {
    const restored: PosPersistedDraft = {
      userId: 'u1', version: 1, orderId: null, tableId: null, serviceType: 'DINE_IN',
      paymentMode: 'PAY_FIRST', items: [sampleItem], draftStartedAt: '2026-12-22T10:00:00.000Z',
      orderCode: null, reserveCodeKey: null, pendingSubmission: null,
    };
    expect(planPosHydration({ ...url, restored })).toEqual({
      kind: 'restore_draft', draft: restored, confirmSwitchTo: null, loadOrderId: null,
    });
    expect(planPosHydration({ ...url, restored, paramTableId: 't-b01' })).toMatchObject({
      kind: 'restore_draft', confirmSwitchTo: { kind: 'table', tableId: 't-b01' },
    });
  });
});
