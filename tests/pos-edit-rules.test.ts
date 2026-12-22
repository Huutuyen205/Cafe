import { describe, expect, it } from 'vitest';
import { calculate as serverCalculate, ownerRequired as serverOwnerRequired } from '@/modules/orders/discount';
import {
  applyOrderToFloor,
  buildWirePayloadForSubmission,
  calculateMergePreview,
  calculateProvisionalDiscount,
  calculateSplitPreview,
  computeDraftPayableTotal,
  computeRemainingLockSeconds,
  evaluateSubmissionEntry,
  filterEligibleApprovers,
  formatExternalOrderStatusNotice,
  getDiscountApprovalRequirement,
  getVoidApprovalRequirement,
  isLastActiveOrderItem,
  isOwnUncertainOrderOutcome,
  isOwnerRequiredForDiscount,
  validatePinFormat,
  validateReasonText,
  type ApproverDto,
} from '@/modules/orders/pos-edit-rules';
import {
  canRunOpenOrderEdit,
  resolveSubmissionHttpError,
  shouldApplyFetchedOrder,
} from '@/modules/orders/pos-state';
import {
  formatOrderStatusVn,
  loadPosDraft,
  mapPosError,
  savePosDraft,
  validatePaymentDrafts,
  type PendingSubmission,
  type PosPersistedDraft,
  type StorageLike,
} from '@/modules/orders/pos-utils';
import type { OrderDto } from '@/modules/orders/schemas';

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

const ownerApprover = { id: 'u-owner', fullName: 'Chủ quán', role: 'OWNER' as const };
const approverList: ApproverDto[] = [
  ownerApprover,
  { id: 'u-mgr', fullName: 'Quản lý', role: 'MANAGER' },
];

function makeSampleOrder(overrides?: Partial<OrderDto>): OrderDto {
  return {
    id: 'ord-1',
    code: 'ORD-20261222-0010',
    status: 'SUBMITTED',
    serviceType: 'DINE_IN',
    paymentMode: 'PAY_LATER',
    tableId: 't-b01',
    tableName: 'B01',
    version: 2,
    subtotal: 155000,
    discountType: null,
    discountValue: null,
    discountAmount: 0,
    discountReason: null,
    total: 155000,
    createdByName: 'Thu ngân',
    paidByName: null,
    submittedAt: '2026-12-22T10:00:00.000Z',
    paidAt: null,
    voidReason: null,
    mergedIntoOrderId: null,
    items: [
      {
        id: 'it-1',
        batchNo: 1,
        name: 'Cà phê sữa',
        sizeName: 'L',
        unitPrice: 30000,
        modifiers: [{ name: 'Trân châu', price: 5000 }],
        quantity: 3,
        note: null,
        lineTotal: 105000,
        status: 'QUEUED',
        voidReason: null,
      },
      {
        id: 'it-2',
        batchNo: 1,
        name: 'Trà đào',
        sizeName: 'M',
        unitPrice: 25000,
        modifiers: [],
        quantity: 2,
        note: null,
        lineTotal: 50000,
        status: 'IN_PROGRESS',
        voidReason: null,
      },
    ],
    payments: [],
    ...overrides,
  };
}

describe('T-023 Rule 4: tính giảm giá và ngưỡng 20% khớp máy chủ', () => {
  it.each([
    [155000, 'PERCENT', 10, 16000, 139000, false],
    [155000, 'PERCENT', 20, 31000, 124000, false],
    [155000, 'PERCENT', 21, 33000, 122000, true],
    [155000, 'AMOUNT', 31000, 31000, 124000, false],
    [155000, 'AMOUNT', 31001, 31001, 123999, true],
    [1200, 'PERCENT', 100, 1000, 200, true], // DEC-035
    [1200, 'AMOUNT', 1200, 1200, 0, true],
    [1500, 'PERCENT', 100, 1500, 0, true],
    [120000, 'PERCENT', 100, 120000, 0, true],
    [35000, 'PERCENT', 15, 5000, 30000, false],
  ] as const)(
    'subtotal=%i, %s=%i khớp server discount.ts -> giảm %i, còn %i, owner=%s',
    (subtotal, type, value, expectedDiscount, expectedTotal, expectedOwner) => {
      const clientCalc = calculateProvisionalDiscount({ type, value }, subtotal);
      expect(clientCalc.valid).toBe(true);
      expect(clientCalc.discountAmount).toBe(expectedDiscount);
      expect(clientCalc.total).toBe(expectedTotal);
      expect(clientCalc.ownerRequired).toBe(expectedOwner);
      expect(isOwnerRequiredForDiscount({ type, value }, subtotal)).toBe(expectedOwner);

      // Direct parity verification against backend src/modules/orders/discount.ts
      const serverInput = { type, value, reason: 'Kiểm đối chiếu' };
      expect(serverOwnerRequired(serverInput, subtotal)).toBe(clientCalc.ownerRequired);
      const serverResult = serverCalculate(serverInput, subtotal, ownerApprover);
      expect(serverResult.discountAmount).toBe(clientCalc.discountAmount);
      expect(serverResult.total).toBe(clientCalc.total);
    },
  );

  it('báo phần lẻ DEC-035 khi giảm 100% trên 1.200 đ và chặn đầu vào sai', () => {
    expect(calculateProvisionalDiscount({ type: 'PERCENT', value: 100 }, 1200).hasRoundingRemainderOn100Percent).toBe(
      true,
    );
    expect(calculateProvisionalDiscount({ type: 'PERCENT', value: 100 }, 50000).hasRoundingRemainderOn100Percent).toBe(
      false,
    );
    expect(calculateProvisionalDiscount({ type: 'PERCENT', value: 101 }, 50000).valid).toBe(false);
    expect(calculateProvisionalDiscount({ type: 'AMOUNT', value: 50001 }, 50000).valid).toBe(false);
    expect(calculateProvisionalDiscount({ type: 'PERCENT', value: 0 }, 50000).valid).toBe(false);
  });

  it('phân quyền tự duyệt và lọc người duyệt đúng theo DEC-033', () => {
    expect(getDiscountApprovalRequirement('OWNER', false).needsPin).toBe(false);
    expect(getDiscountApprovalRequirement('OWNER', true).needsPin).toBe(false);
    expect(getDiscountApprovalRequirement('MANAGER', false).needsPin).toBe(false);
    expect(getDiscountApprovalRequirement('MANAGER', true)).toMatchObject({
      needsPin: true,
      requireOwner: true,
    });
    expect(getDiscountApprovalRequirement('CASHIER', false)).toMatchObject({
      needsPin: true,
      requireOwner: false,
    });
    expect(getDiscountApprovalRequirement('CASHIER', true)).toMatchObject({
      needsPin: true,
      requireOwner: true,
    });

    expect(getVoidApprovalRequirement('OWNER').needsPin).toBe(false);
    expect(getVoidApprovalRequirement('MANAGER').needsPin).toBe(false);
    expect(getVoidApprovalRequirement('CASHIER').needsPin).toBe(true);

    expect(filterEligibleApprovers(approverList, false)).toHaveLength(2);
    expect(filterEligibleApprovers(approverList, true)).toEqual([ownerApprover]);
  });

  it('kiểm tra lý do (Unicode 3..200) và định dạng PIN 6 số', () => {
    expect(validateReasonText('  ab  ').valid).toBe(false);
    expect(validateReasonText('  abc  ')).toMatchObject({ valid: true, trimmed: 'abc', charCount: 3 });
    expect(validateReasonText('a'.repeat(201)).valid).toBe(false);
    expect(validateReasonText('abc\0def').valid).toBe(false);
    expect(validatePinFormat('123456').valid).toBe(true);
    expect(validatePinFormat('12345').valid).toBe(false);
    expect(validatePinFormat('12a456').valid).toBe(false);
  });
});

describe('T-023 Rules 1-3: phân biệt mã lỗi PIN/duyệt, không lưu PIN, gửi lại cùng khóa', () => {
  const discountPending: PendingSubmission = {
    kind: 'discount',
    orderId: 'ord-1',
    idempotencyKey: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    hasVietQr: false,
    orderCode: 'ORD-20261222-0010',
    status: 'submitting',
    approverId: 'u-mgr',
    approverName: 'Quản lý',
    requireOwner: false,
    payload: {
      idempotencyKey: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      version: 2,
      discount: {
        type: 'PERCENT',
        value: 10,
        reason: 'Khách quen',
        approval: { approverId: 'u-mgr' },
      },
    },
  };

  it('401 PIN_INVALID không phải hết phiên; 403 APPROVAL_* không phải mất quyền POS; 429 đếm ngược theo lockedUntil', () => {
    const firstPinInvalid = resolveSubmissionHttpError({
      status: 401,
      errorCode: 'PIN_INVALID',
      wasPreviouslyUncertain: false,
      submission: discountPending,
    });
    expect(firstPinInvalid.action).toBe('pin_error');
    expect(firstPinInvalid.nextPendingSubmission).toBeNull();

    const retryPinInvalid = resolveSubmissionHttpError({
      status: 401,
      errorCode: 'PIN_INVALID',
      wasPreviouslyUncertain: true,
      submission: discountPending,
    });
    expect(retryPinInvalid.action).toBe('pin_error');
    expect(retryPinInvalid.nextPendingSubmission?.status).toBe('uncertain');
    expect(retryPinInvalid.nextPendingSubmission?.requiresPinReentry).toBe(true);
    expect(retryPinInvalid.nextPendingSubmission?.idempotencyKey).toBe(discountPending.idempotencyKey);

    for (const code of [
      'APPROVAL_REQUIRED',
      'APPROVER_ROLE_INSUFFICIENT',
      'APPROVER_LOCKED_OR_NO_PIN',
      'APPROVER_NOT_FOUND',
    ]) {
      const res = resolveSubmissionHttpError({
        status: 403,
        errorCode: code,
        wasPreviouslyUncertain: false,
        submission: discountPending,
      });
      expect(res.action).toBe('approval_error');
      expect(res.nextPendingSubmission).toBeNull();
    }

    const locked = resolveSubmissionHttpError({
      status: 429,
      errorCode: 'PIN_LOCKED',
      wasPreviouslyUncertain: false,
      submission: discountPending,
    });
    expect(locked.action).toBe('pin_locked');

    const now = Date.parse('2026-12-22T10:00:00.000Z');
    expect(computeRemainingLockSeconds('2026-12-22T10:04:30.000Z', 10, now)).toBe(270);
    expect(computeRemainingLockSeconds(null, 45, now)).toBe(45);

    const mappedInvalid = mapPosError(401, {
      error: { code: 'PIN_INVALID', details: { remainingAttempts: 3 } },
    });
    expect(mappedInvalid.message).toContain('3 lần thử');
    expect(mappedInvalid.message).not.toContain('hết hạn');
  });

  it('gửi lại không PIN thăm dò máy chủ; nếu chưa ghi (400 PIN) thì giữ khóa và yêu cầu nhập lại PIN cùng approverId', () => {
    const probe = buildWirePayloadForSubmission(discountPending);
    expect(probe.sentWithoutPin).toBe(true);
    expect(probe.url).toBe('/api/v1/orders/ord-1/discount');
    expect(probe.body).toMatchObject({
      idempotencyKey: discountPending.idempotencyKey,
      discount: { approval: { approverId: 'u-mgr', pin: '' } },
    });

    const probeResult = resolveSubmissionHttpError({
      status: 400,
      errorCode: 'VALIDATION_ERROR',
      errorMessage: 'Mã PIN duyệt phải gồm đúng 6 chữ số.',
      wasPreviouslyUncertain: true,
      sentWithoutPin: probe.sentWithoutPin,
      submission: discountPending,
    });
    expect(probeResult.action).toBe('pin_reentry_required');
    expect(probeResult.nextPendingSubmission?.status).toBe('uncertain');
    expect(probeResult.nextPendingSubmission?.requiresPinReentry).toBe(true);
    expect(probeResult.nextPendingSubmission?.idempotencyKey).toBe(discountPending.idempotencyKey);
    expect(probeResult.nextPendingSubmission?.approverId).toBe('u-mgr');

    const withPin = buildWirePayloadForSubmission(probeResult.nextPendingSubmission!, '654321');
    expect(withPin.sentWithoutPin).toBe(false);
    expect(withPin.body).toMatchObject({
      idempotencyKey: discountPending.idempotencyKey,
      discount: { approval: { approverId: 'u-mgr', pin: '654321' } },
    });
  });

  it('sessionStorage không bao giờ lưu PIN (kể cả khi đối tượng vô tình chứa trường pin)', () => {
    const storage = makeMemoryStorage();
    const sneakyDraft = {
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
      draftDiscount: { type: 'PERCENT', value: 10, reason: 'Khách quen' },
      pendingSubmission: {
        ...discountPending,
        payload: {
          ...discountPending.payload,
          discount: {
            ...discountPending.payload.discount!,
            approval: { approverId: 'u-mgr', pin: '999888' },
          },
        },
      },
    } as unknown as PosPersistedDraft;

    savePosDraft(storage, sneakyDraft);
    const rawStored = storage.getItem('cafe-pos:draft:v1:u-cashier') ?? '';
    expect(rawStored).not.toContain('999888');
    expect(rawStored).not.toMatch(/"pin"/i);
    expect(rawStored).toContain('u-mgr');

    const loaded = loadPosDraft(storage, 'u-cashier');
    expect(loaded?.pendingSubmission?.status).toBe('uncertain');
    expect(loaded?.draftDiscount).toEqual({ type: 'PERCENT', value: 10, reason: 'Khách quen' });
  });
});

describe('T-023 Rules 5, 6, 7, 8 & BUG-036', () => {
  it('giỏ trả trước giảm 100% về 0 đ chấp nhận mảng payments rỗng', () => {
    const payable = computeDraftPayableTotal(120000, {
      type: 'PERCENT',
      value: 100,
      reason: 'Miễn phí khách VIP',
    });
    expect(payable.discountAmount).toBe(120000);
    expect(payable.payableTotal).toBe(0);
    expect(payable.ownerRequired).toBe(true);
    expect(validatePaymentDrafts(payable.payableTotal!, [], true)).toMatchObject({
      valid: true,
      payload: [],
    });
  });

  it('Rule 6: chặn thao tác giảm, hủy, chuyển, tách, gộp khi đơn mở còn món gọi thêm chưa gửi', () => {
    const order = makeSampleOrder();
    const blocked = canRunOpenOrderEdit({
      mode: { kind: 'linked_open', order },
      draftItemCount: 1,
      hasOpenShift: true,
      locked: false,
    });
    expect(blocked.allowed).toBe(false);

    const allowed = canRunOpenOrderEdit({
      mode: { kind: 'linked_open', order },
      draftItemCount: 0,
      hasOpenShift: true,
      locked: false,
    });
    expect(allowed).toEqual({ allowed: true });
  });

  it('Rule 7: tách giữ ít nhất 1 món theo tạm tính, gộp cộng tạm tính, hủy dòng cuối cảnh báo hủy cả đơn', () => {
    const order = makeSampleOrder({ discountAmount: 16000, discountType: 'PERCENT', discountValue: 10, total: 139000 });
    // Tách 1/3 Cà phê sữa (35.000 đ) sang bàn B05
    const partial = calculateSplitPreview(order, { 'it-1': 1 }, 't-b05');
    expect(partial.valid).toBe(true);
    expect(partial.movingSubtotal).toBe(35000);
    expect(partial.remainingSubtotal).toBe(120000);
    expect(partial.movingSubtotal + partial.remainingSubtotal).toBe(order.subtotal);

    // Tách hết toàn bộ món -> vi phạm BR-11
    const allMoved = calculateSplitPreview(order, { 'it-1': 3, 'it-2': 2 }, 't-b05');
    expect(allMoved.valid).toBe(false);
    expect(allMoved.allSelected).toBe(true);

    // Gộp 2 đơn -> tính trên subtotal và cảnh báo gỡ giảm giá
    const target = makeSampleOrder({ id: 'ord-2', code: 'ORD-20261222-0011', tableName: 'B02', subtotal: 80000, total: 80000 });
    const mergePrev = calculateMergePreview(order, target);
    expect(mergePrev.combinedSubtotal).toBe(235000);
    expect(mergePrev.willRemoveDiscount).toBe(true);

    // Hủy dòng cuối cùng
    const oneActiveOrder = makeSampleOrder({
      items: [
        { ...order.items[0]!, status: 'VOIDED' },
        { ...order.items[1]!, status: 'QUEUED' },
      ],
    });
    expect(isLastActiveOrderItem(oneActiveOrder, 'it-2')).toBe(true);
    expect(isLastActiveOrderItem(order, 'it-2')).toBe(false);
  });

  it('Rule 8: kết quả GET chậm không ghi đè phiên bản mới hơn hoặc ngữ cảnh đã đổi', () => {
    const newerOrder = makeSampleOrder({ version: 5 });
    const staleOrder = makeSampleOrder({ version: 4 });
    expect(
      shouldApplyFetchedOrder({
        startEpoch: 2,
        currentEpoch: 2,
        targetOrderId: 'ord-1',
        currentLinkedOrderId: 'ord-1',
        currentOrder: newerOrder,
        fetchedOrder: staleOrder,
      }),
    ).toBe(false);

    expect(
      shouldApplyFetchedOrder({
        startEpoch: 2,
        currentEpoch: 3,
        targetOrderId: 'ord-1',
        currentLinkedOrderId: 'ord-1',
        currentOrder: null,
        fetchedOrder: newerOrder,
      }),
    ).toBe(false);

    expect(
      shouldApplyFetchedOrder({
        startEpoch: 3,
        currentEpoch: 3,
        targetOrderId: 'ord-1',
        currentLinkedOrderId: 'ord-1',
        currentOrder: staleOrder,
        fetchedOrder: newerOrder,
      }),
    ).toBe(true);
  });

  it('BUG-036: mọi thông báo trạng thái đơn hiện tiếng Việt (Đã thanh toán, Đã hủy, Đã gộp)', () => {
    expect(formatOrderStatusVn('SUBMITTED')).toBe('Đang phục vụ');
    expect(formatOrderStatusVn('PAID')).toBe('Đã thanh toán');
    expect(formatOrderStatusVn('VOIDED')).toBe('Đã hủy');
    expect(formatOrderStatusVn('MERGED')).toBe('Đã gộp');

    const paidNotice = formatExternalOrderStatusNotice({
      code: 'ORD-1',
      status: 'PAID',
      mergedIntoOrderId: null,
    });
    expect(paidNotice).toContain('Đã thanh toán');
    expect(paidNotice).not.toMatch(/\b(PAID|VOIDED|MERGED)\b/);

    const voidNotice = formatExternalOrderStatusNotice({
      code: 'ORD-1',
      status: 'VOIDED',
      mergedIntoOrderId: null,
    });
    expect(voidNotice).toContain('Đã hủy');
    expect(voidNotice).not.toMatch(/\b(PAID|VOIDED|MERGED)\b/);

    const mergeNotice = formatExternalOrderStatusNotice({
      code: 'ORD-1',
      status: 'MERGED',
      mergedIntoOrderId: 'ord-target',
    });
    expect(mergeNotice).toContain('Đã gộp');
    expect(mergeNotice).toContain('mở đơn đích');
    expect(mergeNotice).not.toMatch(/\b(PAID|VOIDED|MERGED)\b/);
  });

  it('BUG-061: evaluateSubmissionEntry chặn gửi trùng đồng bộ và không cho ghi đè lệnh chưa rõ kết quả', () => {
    const submittingCreate: PendingSubmission = {
      kind: 'create',
      idempotencyKey: 'k-1',
      hasVietQr: false,
      orderCode: null,
      status: 'submitting',
      expectedTotal: 25000,
      payload: {
        idempotencyKey: 'k-1',
        serviceType: 'TAKEAWAY',
        paymentMode: 'PAY_FIRST',
        draftStartedAt: '2026-12-23T01:00:00.000Z',
        items: [{ menuItemId: 'm1', modifierIds: [], quantity: 1 }],
        payments: [{ method: 'CASH', amount: 25000, receivedAmount: 25000 }],
      },
    };
    const uncertainPay: PendingSubmission = {
      kind: 'pay',
      orderId: 'ord-1',
      idempotencyKey: 'k-pay-1',
      hasVietQr: false,
      orderCode: 'ORD-20261223-0684',
      status: 'uncertain',
      expectedTotal: 35000,
      payload: {
        idempotencyKey: 'k-pay-1',
        version: 1,
        payments: [{ method: 'CASH', amount: 35000, receivedAmount: 35000 }],
      },
    };

    // Fresh submission allowed when idle
    expect(evaluateSubmissionEntry(null, { kind: 'create', idempotencyKey: 'k-1' }, false)).toEqual({
      allow: true,
    });
    // Stale retry rejected when idle
    expect(evaluateSubmissionEntry(null, { kind: 'pay', idempotencyKey: 'k-pay-1' }, true)).toEqual({
      allow: false,
      reason: 'missing_uncertain',
    });

    // Same-tick duplicate call while submitting is blocked synchronously
    expect(
      evaluateSubmissionEntry(submittingCreate, { kind: 'create', idempotencyKey: 'k-2' }, false),
    ).toEqual({ allow: false, reason: 'already_submitting' });
    expect(
      evaluateSubmissionEntry(submittingCreate, { kind: 'create', idempotencyKey: 'k-1' }, true),
    ).toEqual({ allow: false, reason: 'already_submitting' });

    // While an uncertain submission exists, any different key or non-retry call is blocked
    expect(
      evaluateSubmissionEntry(uncertainPay, { kind: 'pay', idempotencyKey: 'k-pay-2' }, false),
    ).toEqual({ allow: false, reason: 'uncertain_exists' });
    expect(
      evaluateSubmissionEntry(uncertainPay, { kind: 'pay', idempotencyKey: 'k-pay-2' }, true),
    ).toEqual({ allow: false, reason: 'uncertain_exists' });
    expect(
      evaluateSubmissionEntry(uncertainPay, { kind: 'discount', idempotencyKey: 'k-pay-1' }, true),
    ).toEqual({ allow: false, reason: 'uncertain_exists' });
    expect(
      evaluateSubmissionEntry(uncertainPay, { kind: 'pay', idempotencyKey: 'k-pay-1' }, false),
    ).toEqual({ allow: false, reason: 'uncertain_exists' });

    // Retrying the exact same uncertain command with the exact same key is allowed
    expect(
      evaluateSubmissionEntry(uncertainPay, { kind: 'pay', idempotencyKey: 'k-pay-1' }, true),
    ).toEqual({ allow: true });
  });

  it('BUG-068: isOwnUncertainOrderOutcome nhận diện đúng lệnh thu/hủy/gộp chưa rõ của chính đơn đó', () => {
    const uncertainPay: PendingSubmission = {
      kind: 'pay',
      orderId: 'ord-1',
      idempotencyKey: 'k-pay-1',
      hasVietQr: false,
      orderCode: 'ORD-1',
      status: 'uncertain',
      expectedTotal: 35000,
      payload: {
        idempotencyKey: 'k-pay-1',
        version: 1,
        payments: [{ method: 'CASH', amount: 35000, receivedAmount: 35000 }],
      },
    };
    const uncertainVoidOrder: PendingSubmission = {
      kind: 'void_order',
      orderId: 'ord-1',
      idempotencyKey: 'k-void-1',
      hasVietQr: false,
      orderCode: 'ORD-1',
      status: 'uncertain',
      payload: { idempotencyKey: 'k-void-1', version: 1, reason: 'Khách hủy' },
    };

    expect(isOwnUncertainOrderOutcome(uncertainPay, { id: 'ord-1', status: 'PAID' })).toBe(true);
    expect(isOwnUncertainOrderOutcome(uncertainPay, { id: 'ord-1', status: 'VOIDED' })).toBe(false);
    expect(isOwnUncertainOrderOutcome(uncertainPay, { id: 'ord-1', status: 'SUBMITTED' })).toBe(false);
    expect(isOwnUncertainOrderOutcome(uncertainPay, { id: 'ord-2', status: 'PAID' })).toBe(false);
    expect(isOwnUncertainOrderOutcome(uncertainVoidOrder, { id: 'ord-1', status: 'VOIDED' })).toBe(true);
    expect(isOwnUncertainOrderOutcome(null, { id: 'ord-1', status: 'PAID' })).toBe(false);
  });
});

describe('applyOrderToFloor (BUG-071)', () => {
  const table = (id: string, order: { id: string } | null) => ({
    id, name: id, areaId: 'A', sortOrder: 0, active: true,
    ...(order
      ? { status: 'OCCUPIED' as const, order: { code: 'X', total: 1, submittedAt: '', itemCount: 1, doneCount: 0, ...order } }
      : { status: 'EMPTY' as const, order: null }),
  });
  const floor = { areas: [{ id: 'A', name: 'A', sortOrder: 0, active: true,
    tables: [table('V01', { id: 'o1' }), table('V04', null), table('V05', { id: 'khac' })] }] };
  const order = (over: object) => ({
    id: 'o1', code: 'ORD-1', status: 'SUBMITTED', tableId: 'V04', total: 40000, submittedAt: 't',
    items: [{ status: 'DONE', quantity: 2 }, { status: 'QUEUED', quantity: 1 }, { status: 'VOIDED', quantity: 9 }],
    ...over,
  }) as unknown as OrderDto;
  const view = (f: typeof floor | ReturnType<typeof applyOrderToFloor>) =>
    f.areas[0]!.tables.map((t) => t.order?.id ?? null);

  it('chuyển bàn: trả bàn cũ, giữ bàn mới, không đụng bàn khác hay dữ liệu gốc', () => {
    const next = applyOrderToFloor(floor, order({}));
    expect(view(next)).toEqual([null, 'o1', 'khac']);
    expect(next.areas[0]!.tables[1]!.order).toMatchObject({ total: 40000, itemCount: 3, doneCount: 2 });
    expect(view(floor)).toEqual(['o1', null, 'khac']);
  });

  it('tách bàn: đơn mới chiếm bàn đích, đơn đã đóng thì trả bàn', () => {
    expect(view(applyOrderToFloor(floor, order({ id: 'o2' })))).toEqual(['o1', 'o2', 'khac']);
    expect(view(applyOrderToFloor(floor, order({ status: 'PAID', tableId: 'V01' })))).toEqual([null, null, 'khac']);
  });
});
