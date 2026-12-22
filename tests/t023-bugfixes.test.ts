import { describe, expect, it } from 'vitest';
import * as editRules from '@/modules/orders/pos-edit-rules';
import * as posState from '@/modules/orders/pos-state';
import {
  savePosDraft,
  type PendingSubmission,
  type PosPersistedDraft,
  type StorageLike,
} from '@/modules/orders/pos-utils';
import type { OrderDto } from '@/modules/orders/schemas';

const sampleDiscountPending: PendingSubmission = {
  kind: 'discount',
  orderId: 'ord-1',
  idempotencyKey: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
  hasVietQr: false,
  orderCode: 'ORD-20261222-0010',
  status: 'submitting',
  approverId: 'u-mgr',
  approverName: 'Quản lý',
  requireOwner: false,
  payload: {
    idempotencyKey: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
    version: 1,
    discount: {
      type: 'PERCENT',
      value: 10,
      reason: 'Khách quen',
      approval: { approverId: 'u-mgr' },
    },
  },
};

function makeDraft(): PosPersistedDraft {
  return {
    version: 1,
    userId: 'u-cashier',
    orderId: 'ord-1',
    serviceType: 'DINE_IN',
    paymentMode: 'PAY_LATER',
    tableId: null,
    items: [],
    draftStartedAt: null,
    orderCode: null,
    reserveCodeKey: null,
    pendingSubmission: sampleDiscountPending,
  };
}

function makeOrder(overrides?: Partial<OrderDto>): OrderDto {
  return {
    id: 'ord-1',
    code: 'ORD-20261222-0010',
    status: 'SUBMITTED',
    serviceType: 'DINE_IN',
    paymentMode: 'PAY_LATER',
    tableId: 't-1',
    tableName: 'B01',
    version: 1,
    subtotal: 40000,
    discountType: 'PERCENT',
    discountValue: 1,
    discountAmount: 0,
    discountReason: 'Giảm 1% làm tròn 0đ',
    total: 40000,
    createdByName: 'Thu ngân',
    paidByName: null,
    submittedAt: '2026-12-22T10:00:00.000Z',
    paidAt: null,
    voidReason: null,
    mergedIntoOrderId: null,
    items: [],
    payments: [],
    ...overrides,
  };
}

describe('BUG-037: PIN gắn chặt nội dung duyệt và xóa thật khỏi state khi đổi/ẩn/che', () => {
  it('xóa thật PIN khỏi state khi ẩn rồi hiện lại cùng scope hoặc đổi bất kỳ thuộc tính nào', () => {
    const { buildApprovalScopeKey, reconcileScopedPinState } = editRules as unknown as {
      buildApprovalScopeKey: (input: Record<string, unknown>) => string | null;
      reconcileScopedPinState: (
        prev: { value: string; boundKey: string | null; boundSeq: number },
        nextScopeKey: string | null,
        nextResetSeq: number,
      ) => { value: string; boundKey: string | null; boundSeq: number; changed: boolean };
    };
    expect(typeof buildApprovalScopeKey).toBe('function');
    expect(typeof reconcileScopedPinState).toBe('function');

    const k21 = buildApprovalScopeKey({
      kind: 'open_discount',
      orderId: 'ord-1',
      orderVersion: 1,
      subtotal: 40000,
      discountType: 'PERCENT',
      discountValue: 21,
      reason: 'VIP',
      requireOwner: true,
      approverId: 'u-owner',
      visible: true,
      paused: false,
    });
    const kHidden = buildApprovalScopeKey({
      kind: 'open_discount',
      orderId: 'ord-1',
      orderVersion: 1,
      subtotal: 40000,
      discountType: 'PERCENT',
      discountValue: 20,
      reason: 'VIP',
      requireOwner: false,
      approverId: 'u-owner',
      visible: false,
      paused: false,
    });
    const k100 = buildApprovalScopeKey({
      kind: 'open_discount',
      orderId: 'ord-1',
      orderVersion: 1,
      subtotal: 40000,
      discountType: 'PERCENT',
      discountValue: 100,
      reason: 'VIP',
      requireOwner: true,
      approverId: 'u-owner',
      visible: true,
      paused: false,
    });
    expect(k21).not.toBeNull();
    expect(kHidden).toBeNull();
    expect(k100).not.toBe(k21);

    // Gõ PIN ở 21%, ẩn khi về 20%, rồi quay lại đúng 21% -> PIN PHẢI bị xóa thật khỏi state (rỗng)
    const typed = { value: '123456', boundKey: k21, boundSeq: 0 };
    const afterHide = reconcileScopedPinState(typed, kHidden, 0);
    expect(afterHide.value).toBe('');
    expect(afterHide.changed).toBe(true);
    const backTo21 = reconcileScopedPinState(afterHide, k21, 0);
    expect(backTo21.value).toBe('');

    // Hộp bị che (paused=true) khi mở DiscountModal đè lên PaymentModal -> xóa thật PIN
    const payScope = buildApprovalScopeKey({
      kind: 'pay_first_discount',
      itemsFingerprint: 'm1:1:20000',
      subtotal: 20000,
      total: 18000,
      discountType: 'PERCENT',
      discountValue: 10,
      reason: 'Test',
      requireOwner: false,
      approverId: 'u-owner',
      visible: true,
      paused: false,
    });
    const payPaused = buildApprovalScopeKey({
      kind: 'pay_first_discount',
      itemsFingerprint: 'm1:1:20000',
      subtotal: 20000,
      total: 18000,
      discountType: 'PERCENT',
      discountValue: 10,
      reason: 'Test',
      requireOwner: false,
      approverId: 'u-owner',
      visible: true,
      paused: true,
    });
    expect(payPaused).toBeNull();
    const afterPause = reconcileScopedPinState({ value: '654321', boundKey: payScope, boundSeq: 0 }, payPaused, 0);
    expect(afterPause.value).toBe('');
    expect(reconcileScopedPinState(afterPause, payScope, 0).value).toBe('');

    // Đổi lý do, người duyệt, version đơn, món bị hủy đều sinh scope khác -> xóa PIN
    const voidA = buildApprovalScopeKey({
      kind: 'void',
      orderId: 'ord-1',
      orderVersion: 1,
      voidKind: 'item',
      itemId: 'it-1',
      reason: 'Đổi ý',
      approverId: 'u-mgr',
      visible: true,
      paused: false,
    });
    const voidDiffVersion = buildApprovalScopeKey({
      kind: 'void',
      orderId: 'ord-1',
      orderVersion: 2,
      voidKind: 'item',
      itemId: 'it-1',
      reason: 'Đổi ý',
      approverId: 'u-mgr',
      visible: true,
      paused: false,
    });
    const voidDiffApprover = buildApprovalScopeKey({
      kind: 'void',
      orderId: 'ord-1',
      orderVersion: 1,
      voidKind: 'item',
      itemId: 'it-1',
      reason: 'Đổi ý',
      approverId: 'u-owner',
      visible: true,
      paused: false,
    });
    expect(voidA).not.toBe(voidDiffVersion);
    expect(voidA).not.toBe(voidDiffApprover);
  });
});

describe('BUG-038: 403 người duyệt khi không còn hộp mở phải hiện rõ ở bảng đơn', () => {
  it('trả thông báo actionError giữ giỏ và báo yêu cầu chưa ghi khi không còn hộp nào mở', () => {
    const { resolveApprovalErrorDisplay } = editRules as unknown as {
      resolveApprovalErrorDisplay: (params: {
        action: 'pin_error' | 'approval_error' | 'pin_locked' | 'pin_reentry_required';
        message: string;
        hasOpenApprovalModal: boolean;
        hasRemainingUncertainBox: boolean;
      }) => { panelActionError: string | null };
    };
    expect(typeof resolveApprovalErrorDisplay).toBe('function');

    const noModal = resolveApprovalErrorDisplay({
      action: 'approval_error',
      message: 'Người duyệt không hợp lệ, đã bị khóa hoặc chưa được cài mã PIN 6 số.',
      hasOpenApprovalModal: false,
      hasRemainingUncertainBox: false,
    });
    expect(noModal.panelActionError).toContain('chưa được ghi');
    expect(noModal.panelActionError).toContain('người duyệt khác');

    const withModal = resolveApprovalErrorDisplay({
      action: 'approval_error',
      message: 'Cần chủ quán duyệt.',
      hasOpenApprovalModal: true,
      hasRemainingUncertainBox: false,
    });
    expect(withModal.panelActionError).toBeNull();
  });
});

describe('BUG-039: nhận diện pin_reentry_required theo cấu trúc (400 VALIDATION_ERROR + sentWithoutPin), không theo chữ PIN', () => {
  it('giữ khóa và yêu cầu nhập lại PIN ngay cả khi thông báo lỗi 400 không có chữ PIN', () => {
    const res = posState.resolveSubmissionHttpError({
      status: 400,
      errorCode: 'VALIDATION_ERROR',
      errorMessage: 'Mã duyệt phải gồm 6 số',
      wasPreviouslyUncertain: true,
      sentWithoutPin: true,
      submission: sampleDiscountPending,
    });
    expect(res.action).toBe('pin_reentry_required');
    expect(res.nextPendingSubmission?.status).toBe('uncertain');
    expect(res.nextPendingSubmission?.requiresPinReentry).toBe(true);
    expect(res.nextPendingSubmission?.idempotencyKey).toBe(sampleDiscountPending.idempotencyKey);
  });

  it('khi đã gửi kèm PIN (sentWithoutPin=false) mà vẫn 400 VALIDATION_ERROR thì từ chối và bỏ khóa', () => {
    const res = posState.resolveSubmissionHttpError({
      status: 400,
      errorCode: 'VALIDATION_ERROR',
      errorMessage: 'Kiểm tra số tiền giảm và tạm tính.',
      wasPreviouslyUncertain: true,
      sentWithoutPin: false,
      submission: sampleDiscountPending,
    });
    expect(res.action).toBe('rejected');
    expect(res.nextPendingSubmission).toBeNull();
  });
});

describe('BUG-040: savePosDraft đọc lại xác minh và chặn lệnh mới nếu không lưu được khóa', () => {
  it('savePosDraft trả true khi ghi và đọc lại khớp, trả false khi ném lỗi hoặc lưu không đọc lại được', () => {
    const goodMap = new Map<string, string>();
    const goodStorage: StorageLike = {
      get length() { return goodMap.size; },
      key: (i) => [...goodMap.keys()][i] ?? null,
      getItem: (k) => goodMap.get(k) ?? null,
      setItem: (k, v) => { goodMap.set(k, v); },
      removeItem: (k) => { goodMap.delete(k); },
    };
    expect(savePosDraft(goodStorage, makeDraft())).toBe(true);

    const quotaStorage: StorageLike = {
      length: 0,
      key: () => null,
      getItem: () => null,
      setItem: () => { throw new Error('QuotaExceededError'); },
      removeItem: () => {},
    };
    expect(savePosDraft(quotaStorage, makeDraft())).toBe(false);

    // Silent drop storage (setItem không ném lỗi nhưng getItem trả null)
    const silentDropStorage: StorageLike = {
      length: 0,
      key: () => null,
      getItem: () => null,
      setItem: () => {},
      removeItem: () => {},
    };
    expect(savePosDraft(silentDropStorage, makeDraft())).toBe(false);
  });

  it('chặn lệnh mới khi persisted=false, cho phép gửi lại uncertain kèm cảnh báo đừng đóng/tải lại trang', () => {
    const { decideSubmissionPersistence } = posState as unknown as {
      decideSubmissionPersistence: (params: {
        wasPreviouslyUncertain: boolean;
        persisted: boolean;
      }) => { allowSend: boolean; blockMessage: string | null; retryWarning: string | null };
    };
    expect(typeof decideSubmissionPersistence).toBe('function');

    const newFailed = decideSubmissionPersistence({ wasPreviouslyUncertain: false, persisted: false });
    expect(newFailed.allowSend).toBe(false);
    expect(newFailed.blockMessage).toContain('bộ nhớ');

    const retryFailed = decideSubmissionPersistence({ wasPreviouslyUncertain: true, persisted: false });
    expect(retryFailed.allowSend).toBe(true);
    expect(retryFailed.retryWarning).toContain('tải lại');

    const ok = decideSubmissionPersistence({ wasPreviouslyUncertain: false, persisted: true });
    expect(ok).toEqual({ allowSend: true, blockMessage: null, retryWarning: null });
  });
});

describe('BUG-041: trả kết hợp tự cân lại khoản gợi ý, bỏ VietQR khi còn thiếu 0 đ và ẩn QR khi lệch/sai', () => {
  it('giữ khoản người dùng sửa và cập nhật khoản gợi ý VietQR khi tổng giảm; bỏ VietQR nếu còn thiếu 0 đ', () => {
    const { reconcilePaymentRowsForNewTotal, evaluateVietQrDisplay } = posState as unknown as {
      reconcilePaymentRowsForNewTotal: (params: {
        rows: { method: 'CASH' | 'VIETQR' | 'CARD'; amountRaw: string; receivedRaw: string; reference: string }[];
        nextTotal: number;
        secondRowManuallyEdited: boolean;
      }) => {
        rows: { method: 'CASH' | 'VIETQR' | 'CARD'; amountRaw: string; receivedRaw: string; reference: string }[];
        secondRowManuallyEdited: boolean;
      };
      evaluateVietQrDisplay: (params: {
        total: number;
        rows: { method: 'CASH' | 'VIETQR' | 'CARD'; amount: number; receivedAmount?: number; reference?: string }[];
        hasVietQrConfig: boolean;
      }) => { visible: boolean; reason: string | null };
    };
    expect(typeof reconcilePaymentRowsForNewTotal).toBe('function');
    expect(typeof evaluateVietQrDisplay).toBe('function');

    // Kịch bản Codex: 70k = CASH 25k + VIETQR 45k (auto) -> giảm 10% còn 63k -> CASH giữ 25k, VIETQR thành 38k
    const r63 = reconcilePaymentRowsForNewTotal({
      rows: [
        { method: 'CASH', amountRaw: '25000', receivedRaw: '25000', reference: '' },
        { method: 'VIETQR', amountRaw: '45000', receivedRaw: '', reference: '' },
      ],
      nextTotal: 63000,
      secondRowManuallyEdited: false,
    });
    expect(r63.rows).toEqual([
      { method: 'CASH', amountRaw: '25000', receivedRaw: '25000', reference: '' },
      { method: 'VIETQR', amountRaw: '38000', receivedRaw: '', reference: '' },
    ]);

    // Còn thiếu = 0 đ -> bỏ khoản VietQR
    const r25 = reconcilePaymentRowsForNewTotal({
      rows: [
        { method: 'CASH', amountRaw: '25000', receivedRaw: '25000', reference: '' },
        { method: 'VIETQR', amountRaw: '45000', receivedRaw: '', reference: '' },
      ],
      nextTotal: 25000,
      secondRowManuallyEdited: false,
    });
    expect(r25.rows).toEqual([
      { method: 'CASH', amountRaw: '25000', receivedRaw: '25000', reference: '' },
    ]);

    // Khi tổng lệch hoặc có khoản không hợp lệ (vd: thiếu mã thẻ, tiền khách đưa < tiền mặt) -> ẩn QR + giải thích
    expect(
      evaluateVietQrDisplay({
        total: 63000,
        rows: [
          { method: 'CASH', amount: 25000, receivedAmount: 25000 },
          { method: 'VIETQR', amount: 45000 },
        ],
        hasVietQrConfig: true,
      }).visible,
    ).toBe(false);

    expect(
      evaluateVietQrDisplay({
        total: 63000,
        rows: [
          { method: 'CARD', amount: 25000, reference: '' },
          { method: 'VIETQR', amount: 38000 },
        ],
        hasVietQrConfig: true,
      }).visible,
    ).toBe(false);

    expect(
      evaluateVietQrDisplay({
        total: 63000,
        rows: [
          { method: 'CASH', amount: 25000, receivedAmount: 25000 },
          { method: 'VIETQR', amount: 38000 },
        ],
        hasVietQrConfig: true,
      }),
    ).toEqual({ visible: true, reason: null });
  });
});

describe('BUG-042: xác nhận chuyển sang Trả sau nêu rõ gỡ giảm giá khi giỏ có giảm', () => {
  it('chỉ nêu gỡ giảm giá và phải duyệt lại khi hasDiscount=true', () => {
    const { formatDropVietQrConfirmCopy } = editRules as unknown as {
      formatDropVietQrConfirmCopy: (params: { hasDiscount: boolean }) => {
        summary: string;
        confirmLabel: string;
      };
    };
    expect(typeof formatDropVietQrConfirmCopy).toBe('function');

    const withDiscount = formatDropVietQrConfirmCopy({ hasDiscount: true });
    expect(withDiscount.summary).toContain('giảm giá');
    expect(withDiscount.summary).toContain('duyệt lại');
    expect(withDiscount.confirmLabel).toContain('gỡ giảm');

    const noDiscount = formatDropVietQrConfirmCopy({ hasDiscount: false });
    expect(noDiscount.summary).not.toContain('giảm giá');
    expect(noDiscount.confirmLabel).toBe('Bỏ mã và chuyển sang Trả sau');
  });
});

describe('BUG-043: xác định đơn có giảm giá dựa trên discountType !== null', () => {
  it('trả true với đơn 40.000 giảm 1% (discountAmount = 0 nhưng discountType = PERCENT)', () => {
    const { hasOrderDiscount } = editRules as unknown as {
      hasOrderDiscount: (order: Pick<OrderDto, 'discountType'>) => boolean;
    };
    expect(typeof hasOrderDiscount).toBe('function');

    expect(hasOrderDiscount(makeOrder({ discountType: 'PERCENT', discountValue: 1, discountAmount: 0 }))).toBe(true);
    expect(hasOrderDiscount(makeOrder({ discountType: null, discountValue: null, discountAmount: 0 }))).toBe(false);
  });
});

describe('BUG-044: chỉ dựng duy nhất một khung nhập lại PIN tại một thời điểm', () => {
  it('chọn đúng 1 nơi hiển thị UncertainPinRetryBox khi hộp thoại đang mở hoặc trên mobile', () => {
    const { selectUncertainPinHost } = posState as unknown as {
      selectUncertainPinHost: (params: {
        uncertainKind: PendingSubmission['kind'] | null;
        requiresPinReentry: boolean;
        paymentModalOpen: boolean;
        discountModalOpen: boolean;
        voidModalOpen: boolean;
        mobileCartOpen: boolean;
      }) => 'payment_modal' | 'discount_modal' | 'void_modal' | 'mobile_panel' | 'desktop_panel' | 'none';
    };
    expect(typeof selectUncertainPinHost).toBe('function');

    // Đang mở DiscountModal -> chỉ DiscountModal dựng khung nhập lại PIN, bảng đơn không dựng
    expect(
      selectUncertainPinHost({
        uncertainKind: 'discount',
        requiresPinReentry: true,
        paymentModalOpen: false,
        discountModalOpen: true,
        voidModalOpen: false,
        mobileCartOpen: false,
      }),
    ).toBe('discount_modal');

    // Đang mở PaymentModal trên mobile sheet -> chỉ PaymentModal dựng
    expect(
      selectUncertainPinHost({
        uncertainKind: 'create',
        requiresPinReentry: true,
        paymentModalOpen: true,
        discountModalOpen: false,
        voidModalOpen: false,
        mobileCartOpen: true,
      }),
    ).toBe('payment_modal');

    // Không có hộp thoại nào mở, đang mở mobile sheet -> chỉ mobile_panel dựng
    expect(
      selectUncertainPinHost({
        uncertainKind: 'void_item',
        requiresPinReentry: true,
        paymentModalOpen: false,
        discountModalOpen: false,
        voidModalOpen: false,
        mobileCartOpen: true,
      }),
    ).toBe('mobile_panel');

    // Không có hộp thoại và không mở mobile sheet -> chỉ desktop_panel dựng
    expect(
      selectUncertainPinHost({
        uncertainKind: 'void_item',
        requiresPinReentry: true,
        paymentModalOpen: false,
        discountModalOpen: false,
        voidModalOpen: false,
        mobileCartOpen: false,
      }),
    ).toBe('desktop_panel');
  });
});
