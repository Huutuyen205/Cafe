// Pure client-safe business rules for POS discount, void, PIN approval,
// table split/merge previews, and PIN sanitization (T-023 + BUG-036).
// Does NOT import src/server or Prisma. Math matches src/modules/orders/discount.ts
// and src/modules/orders/seating.ts exactly via BigInt.

import type { UserRoleType } from '@/modules/auth/schemas';
import type { FloorDto, FloorTable } from '@/modules/floor/schemas';
import {
  MAX_VND,
  formatOrderStatusVn,
  type PendingSubmission,
  type PosApiErrorBody,
  type PosDraftDiscount,
  type PosDraftItem,
  type SanitizedApproval,
} from '@/modules/orders/pos-utils';
import type { OrderDto } from '@/modules/orders/schemas';

export const DISCOUNT_PERCENT_QUICK_OPTIONS: readonly number[] = [5, 10, 15, 20];
export const VOID_REASON_QUICK_OPTIONS: readonly string[] = [
  'Khách đổi ý',
  'Nhập nhầm món',
  'Khách hủy bàn',
];
export const REASON_MIN_CHARS = 3;
export const REASON_MAX_CHARS = 200;

export const APPROVAL_ERROR_CODES = new Set([
  'PIN_INVALID',
  'PIN_LOCKED',
  'APPROVAL_REQUIRED',
  'APPROVER_ROLE_INSUFFICIENT',
  'APPROVER_LOCKED_OR_NO_PIN',
  'APPROVER_NOT_FOUND',
]);

export interface ApproverDto {
  id: string;
  fullName: string;
  role: 'OWNER' | 'MANAGER';
}

export interface DiscountCalculationResult {
  valid: boolean;
  error: string | null;
  subtotal: number;
  discountAmount: number;
  total: number;
  ownerRequired: boolean;
  hasRoundingRemainderOn100Percent: boolean;
}

/**
 * Exact client-safe equivalent of `ownerRequired` in `src/modules/orders/discount.ts`.
 */
export function isOwnerRequiredForDiscount(
  discount: { type: 'PERCENT' | 'AMOUNT'; value: number },
  subtotal: number,
): boolean {
  if (discount.type === 'PERCENT') {
    return discount.value > 20;
  }
  return BigInt(Math.trunc(discount.value)) * 100n > BigInt(Math.trunc(subtotal)) * 20n;
}

/**
 * Exact client-safe equivalent of `calculate` in `src/modules/orders/discount.ts`.
 * Uses BigInt rounding half-up to 1.000 VND:
 *   rounded = (BigInt(subtotal) * BigInt(value) + 50000n) / 100000n * 1000n
 * Clamped to subtotal. Keeps DEC-035 behavior for 100% on subtotals with <500 remainder.
 */
export function calculateProvisionalDiscount(
  discount: { type: 'PERCENT' | 'AMOUNT'; value: number },
  subtotal: number,
): DiscountCalculationResult {
  if (!Number.isSafeInteger(subtotal) || subtotal <= 0 || subtotal > MAX_VND) {
    return {
      valid: false,
      error: 'Tạm tính đơn hàng phải lớn hơn 0 đ để áp dụng giảm giá.',
      subtotal: Math.max(0, Math.trunc(subtotal || 0)),
      discountAmount: 0,
      total: Math.max(0, Math.trunc(subtotal || 0)),
      ownerRequired: false,
      hasRoundingRemainderOn100Percent: false,
    };
  }

  if (!Number.isSafeInteger(discount.value) || discount.value <= 0 || discount.value > MAX_VND) {
    return {
      valid: false,
      error:
        discount.type === 'PERCENT'
          ? 'Phần trăm giảm phải là số nguyên từ 1 đến 100.'
          : 'Số tiền giảm phải là số nguyên lớn hơn 0 đ.',
      subtotal,
      discountAmount: 0,
      total: subtotal,
      ownerRequired: false,
      hasRoundingRemainderOn100Percent: false,
    };
  }

  if (discount.type === 'PERCENT' && discount.value > 100) {
    return {
      valid: false,
      error: 'Phần trăm giảm không được vượt quá 100%.',
      subtotal,
      discountAmount: 0,
      total: subtotal,
      ownerRequired: true,
      hasRoundingRemainderOn100Percent: false,
    };
  }

  if (discount.type === 'AMOUNT' && discount.value > subtotal) {
    return {
      valid: false,
      error: 'Số tiền giảm không được lớn hơn tạm tính đơn hàng.',
      subtotal,
      discountAmount: 0,
      total: subtotal,
      ownerRequired: true,
      hasRoundingRemainderOn100Percent: false,
    };
  }

  const ownerRequired = isOwnerRequiredForDiscount(discount, subtotal);
  let discountAmount: number;
  if (discount.type === 'AMOUNT') {
    discountAmount = discount.value;
  } else {
    const subBig = BigInt(subtotal);
    const valBig = BigInt(discount.value);
    const rounded = ((subBig * valBig + 50000n) / 100000n) * 1000n;
    const clamped = rounded > subBig ? subBig : rounded;
    discountAmount = Number(clamped);
  }

  const total = subtotal - discountAmount;
  const hasRoundingRemainderOn100Percent =
    discount.type === 'PERCENT' && discount.value === 100 && total > 0;

  return {
    valid: true,
    error: null,
    subtotal,
    discountAmount,
    total,
    ownerRequired,
    hasRoundingRemainderOn100Percent,
  };
}

export interface ApprovalRequirement {
  needsPin: boolean;
  requireOwner: boolean;
  summary: string;
}

/**
 * Matches DEC-033 and `approve()` in `src/modules/orders/discount.ts`:
 * - OWNER: self-approves all discounts & voids.
 * - MANAGER: self-approves voids & discounts <= 20%; needs OWNER PIN for > 20%.
 * - CASHIER: always needs PIN (MANAGER/OWNER for <= 20% or void; OWNER only for > 20%).
 */
export function getDiscountApprovalRequirement(
  role: UserRoleType,
  ownerRequired: boolean,
): ApprovalRequirement {
  if (role === 'OWNER') {
    return {
      needsPin: false,
      requireOwner: false,
      summary: 'Chủ quán tự duyệt mọi mức giảm giá (không cần nhập PIN).',
    };
  }
  if (role === 'MANAGER') {
    if (!ownerRequired) {
      return {
        needsPin: false,
        requireOwner: false,
        summary: 'Quản lý tự duyệt mức giảm từ 20% trở xuống (không cần nhập PIN).',
      };
    }
    return {
      needsPin: true,
      requireOwner: true,
      summary: 'Mức giảm trên 20% bắt buộc có mã PIN duyệt của Chủ quán.',
    };
  }
  if (ownerRequired) {
    return {
      needsPin: true,
      requireOwner: true,
      summary: 'Mức giảm trên 20% bắt buộc có mã PIN duyệt của Chủ quán.',
    };
  }
  return {
    needsPin: true,
    requireOwner: false,
    summary: 'Thu ngân cần mã PIN duyệt của Quản lý hoặc Chủ quán.',
  };
}

export function getVoidApprovalRequirement(role: UserRoleType): ApprovalRequirement {
  if (role === 'OWNER') {
    return {
      needsPin: false,
      requireOwner: false,
      summary: 'Chủ quán tự duyệt thao tác hủy (không cần nhập PIN).',
    };
  }
  if (role === 'MANAGER') {
    return {
      needsPin: false,
      requireOwner: false,
      summary: 'Quản lý tự duyệt thao tác hủy (không cần nhập PIN).',
    };
  }
  return {
    needsPin: true,
    requireOwner: false,
    summary: 'Thu ngân cần mã PIN duyệt của Quản lý hoặc Chủ quán để hủy món/đơn.',
  };
}

export function filterEligibleApprovers(
  approvers: readonly ApproverDto[],
  requireOwner: boolean,
): ApproverDto[] {
  if (!requireOwner) return [...approvers];
  return approvers.filter((a) => a.role === 'OWNER');
}

export function validateReasonText(raw: string): {
  valid: boolean;
  trimmed: string;
  charCount: number;
  error: string | null;
} {
  if (raw.includes('\0')) {
    return {
      valid: false,
      trimmed: '',
      charCount: 0,
      error: 'Lý do chứa ký tự không hợp lệ.',
    };
  }
  const trimmed = raw.trim();
  const charCount = [...trimmed].length;
  if (charCount < REASON_MIN_CHARS) {
    return {
      valid: false,
      trimmed,
      charCount,
      error: `Lý do cần tối thiểu ${REASON_MIN_CHARS} ký tự.`,
    };
  }
  if (charCount > REASON_MAX_CHARS) {
    return {
      valid: false,
      trimmed,
      charCount,
      error: `Lý do tối đa ${REASON_MAX_CHARS} ký tự.`,
    };
  }
  return { valid: true, trimmed, charCount, error: null };
}

export function validatePinFormat(raw: string): { valid: boolean; error: string | null } {
  if (!/^[0-9]{6}$/.test(raw)) {
    return { valid: false, error: 'Mã PIN duyệt phải gồm đúng 6 chữ số.' };
  }
  return { valid: true, error: null };
}

export function isLastActiveOrderItem(order: OrderDto, itemId: string): boolean {
  const active = order.items.filter((i) => i.status !== 'VOIDED');
  return active.length === 1 && active[0]?.id === itemId;
}

export interface SplitLineSelection {
  orderItemId: string;
  quantity: number;
  lineTotal: number;
}

export interface SplitPreviewResult {
  movingItems: SplitLineSelection[];
  movingQty: number;
  remainingQty: number;
  movingSubtotal: number;
  remainingSubtotal: number;
  allSelected: boolean;
  valid: boolean;
  error: string | null;
}

/**
 * Exact client-safe preview matching `split()` in `src/modules/orders/seating.ts`:
 * - Uses subtotal (not discounted total), preserving subtotal sum.
 * - Requires >= 1 item moved AND >= 1 item left on the source order (BR-11).
 */
export function calculateSplitPreview(
  order: OrderDto,
  quantities: Readonly<Record<string, number>>,
  selectedTargetTableId: string | null,
): SplitPreviewResult {
  const activeLines = order.items.filter((i) => i.status !== 'VOIDED');
  const movingItems: SplitLineSelection[] = [];
  let movingQty = 0;
  let totalActiveQty = 0;
  let movingSubtotalBig = 0n;

  for (const line of activeLines) {
    totalActiveQty += line.quantity;
    const rawQty = quantities[line.id] ?? 0;
    const qty = Math.max(0, Math.min(line.quantity, Math.trunc(rawQty)));
    if (qty > 0) {
      const movedLineTotal = Number(
        (BigInt(line.lineTotal) * BigInt(qty)) / BigInt(line.quantity),
      );
      movingItems.push({
        orderItemId: line.id,
        quantity: qty,
        lineTotal: movedLineTotal,
      });
      movingQty += qty;
      movingSubtotalBig += BigInt(movedLineTotal);
    }
  }

  const remainingQty = totalActiveQty - movingQty;
  const movingSubtotal = Number(movingSubtotalBig);
  const remainingSubtotal = Math.max(0, order.subtotal - movingSubtotal);
  const allSelected = totalActiveQty > 0 && remainingQty === 0;

  let error: string | null = null;
  if (!selectedTargetTableId) {
    error = 'Vui lòng chọn một bàn trống để tách món sang.';
  } else if (movingQty === 0) {
    error = 'Vui lòng chọn ít nhất 1 món cần tách sang bàn mới.';
  } else if (allSelected) {
    error =
      'Cần giữ lại ít nhất 1 món ở bàn cũ khi tách bàn. Muốn chuyển toàn bộ đơn, hãy dùng Chuyển bàn.';
  }

  return {
    movingItems,
    movingQty,
    remainingQty,
    movingSubtotal,
    remainingSubtotal,
    allSelected,
    valid: error === null,
    error,
  };
}

export interface MergePreviewResult {
  sourceSubtotal: number;
  targetSubtotal: number;
  combinedSubtotal: number;
  sourceHasDiscount: boolean;
  targetHasDiscount: boolean;
  willRemoveDiscount: boolean;
}

/**
 * BUG-043: Determines whether an order currently has a discount applied using `discountType !== null`
 * (NOT `discountAmount > 0`, which misses valid rounded-to-0 VND discounts such as 1% on 40.000 đ).
 */
export function hasOrderDiscount(order: Pick<OrderDto, 'discountType'>): boolean {
  return order.discountType !== null;
}

export function calculateMergePreview(
  source: OrderDto,
  target: OrderDto,
): MergePreviewResult {
  const sourceHasDiscount = hasOrderDiscount(source);
  const targetHasDiscount = hasOrderDiscount(target);
  return {
    sourceSubtotal: source.subtotal,
    targetSubtotal: target.subtotal,
    combinedSubtotal: source.subtotal + target.subtotal,
    sourceHasDiscount,
    targetHasDiscount,
    willRemoveDiscount: sourceHasDiscount || targetHasDiscount,
  };
}

export function computeRemainingLockSeconds(
  lockedUntilIso: string | null | undefined,
  fallbackSeconds: number | undefined,
  nowMs: number = Date.now(),
): number {
  if (lockedUntilIso) {
    const targetMs = Date.parse(lockedUntilIso);
    if (Number.isFinite(targetMs)) {
      return Math.max(0, Math.ceil((targetMs - nowMs) / 1000));
    }
  }
  if (typeof fallbackSeconds === 'number' && Number.isFinite(fallbackSeconds)) {
    return Math.max(0, Math.ceil(fallbackSeconds));
  }
  return 0;
}

export function resolveLockedUntilMs(
  lockedUntilIso: string | null | undefined,
  fallbackSeconds: number | undefined,
  nowMs: number = Date.now(),
): number | null {
  if (lockedUntilIso) {
    const parsed = Date.parse(lockedUntilIso);
    if (Number.isFinite(parsed) && parsed > nowMs) {
      return parsed;
    }
  }
  if (typeof fallbackSeconds === 'number' && Number.isFinite(fallbackSeconds) && fallbackSeconds > 0) {
    return nowMs + Math.ceil(fallbackSeconds) * 1000;
  }
  return null;
}

export function isPinValidationPromptError(
  status: number,
  body: PosApiErrorBody | null,
): boolean {
  return status === 400 && (body?.error?.code ?? '') === 'VALIDATION_ERROR';
}

/**
 * Classifies whether an HTTP error is a PIN/approval error that should stay in-dialog
 * rather than triggering session logout (401) or POS role revocation (403).
 */
export function isApprovalHttpError(status: number, errorCode?: string | null): boolean {
  if (!errorCode) return false;
  if (status === 401 && errorCode === 'PIN_INVALID') return true;
  if (
    status === 403 &&
    (errorCode === 'APPROVAL_REQUIRED' ||
      errorCode === 'APPROVER_ROLE_INSUFFICIENT' ||
      errorCode === 'APPROVER_LOCKED_OR_NO_PIN' ||
      errorCode === 'APPROVER_NOT_FOUND')
  ) {
    return true;
  }
  if (status === 429 && errorCode === 'PIN_LOCKED') return true;
  return false;
}

export function formatLockCountdown(seconds: number): string {
  const safe = Math.max(0, Math.ceil(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  if (mins <= 0) return `${secs} giây`;
  return `${mins} phút ${String(secs).padStart(2, '0')} giây`;
}

/**
 * Computes provisional PAY_FIRST net total after optional draft discount.
 */
export function computeDraftPayableTotal(
  subtotal: number | null,
  draftDiscount: PosDraftDiscount | null,
): {
  subtotal: number | null;
  discountAmount: number;
  payableTotal: number | null;
  ownerRequired: boolean;
  hasRoundingRemainderOn100Percent: boolean;
} {
  if (subtotal === null) {
    return {
      subtotal: null,
      discountAmount: 0,
      payableTotal: null,
      ownerRequired: false,
      hasRoundingRemainderOn100Percent: false,
    };
  }
  if (!draftDiscount || subtotal <= 0) {
    return {
      subtotal,
      discountAmount: 0,
      payableTotal: subtotal,
      ownerRequired: false,
      hasRoundingRemainderOn100Percent: false,
    };
  }
  const calc = calculateProvisionalDiscount(draftDiscount, subtotal);
  if (!calc.valid) {
    return {
      subtotal,
      discountAmount: 0,
      payableTotal: subtotal,
      ownerRequired: false,
      hasRoundingRemainderOn100Percent: false,
    };
  }
  return {
    subtotal,
    discountAmount: calc.discountAmount,
    payableTotal: calc.total,
    ownerRequired: calc.ownerRequired,
    hasRoundingRemainderOn100Percent: calc.hasRoundingRemainderOn100Percent,
  };
}

/**
 * Attaches ephemeral PIN ONLY to the outbound fetch payload (never stored in state or sessionStorage).
 * When `overridePin` is omitted for an approval-bearing submission (replay probe), sends `pin: ''`
 * so the server checks idempotency replay FIRST (matching `schemas.ts` & `idempotency.ts`).
 */
export function buildWirePayloadForSubmission(
  submission: PendingSubmission,
  overridePin?: string,
): { url: string; body: Record<string, unknown>; sentWithoutPin: boolean } {
  const attachApproval = (approval?: SanitizedApproval) => {
    if (!approval) return undefined;
    return { approverId: approval.approverId, pin: overridePin ?? '' };
  };

  switch (submission.kind) {
    case 'create': {
      const hasApproval = Boolean(submission.payload.discount?.approval);
      const sentWithoutPin = hasApproval && !overridePin;
      const body = submission.payload.discount
        ? {
            ...submission.payload,
            discount: {
              ...submission.payload.discount,
              ...(submission.payload.discount.approval
                ? { approval: attachApproval(submission.payload.discount.approval) }
                : {}),
            },
          }
        : { ...submission.payload };
      return { url: '/api/v1/orders', body, sentWithoutPin };
    }
    case 'add_items':
      return {
        url: `/api/v1/orders/${encodeURIComponent(submission.orderId)}/items`,
        body: { ...submission.payload },
        sentWithoutPin: false,
      };
    case 'pay':
      return {
        url: `/api/v1/orders/${encodeURIComponent(submission.orderId)}/pay`,
        body: { ...submission.payload },
        sentWithoutPin: false,
      };
    case 'discount': {
      const hasApproval = Boolean(submission.payload.discount?.approval);
      const sentWithoutPin = hasApproval && !overridePin;
      const body = submission.payload.discount
        ? {
            ...submission.payload,
            discount: {
              ...submission.payload.discount,
              ...(submission.payload.discount.approval
                ? { approval: attachApproval(submission.payload.discount.approval) }
                : {}),
            },
          }
        : { ...submission.payload };
      return {
        url: `/api/v1/orders/${encodeURIComponent(submission.orderId)}/discount`,
        body,
        sentWithoutPin,
      };
    }
    case 'void_item': {
      const hasApproval = Boolean(submission.payload.approval);
      const sentWithoutPin = hasApproval && !overridePin;
      const body = {
        ...submission.payload,
        ...(submission.payload.approval
          ? { approval: attachApproval(submission.payload.approval) }
          : {}),
      };
      return {
        url: `/api/v1/orders/${encodeURIComponent(submission.orderId)}/items/${encodeURIComponent(submission.itemId)}/void`,
        body,
        sentWithoutPin,
      };
    }
    case 'void_order': {
      const hasApproval = Boolean(submission.payload.approval);
      const sentWithoutPin = hasApproval && !overridePin;
      const body = {
        ...submission.payload,
        ...(submission.payload.approval
          ? { approval: attachApproval(submission.payload.approval) }
          : {}),
      };
      return {
        url: `/api/v1/orders/${encodeURIComponent(submission.orderId)}/void`,
        body,
        sentWithoutPin,
      };
    }
    case 'transfer':
      return {
        url: `/api/v1/orders/${encodeURIComponent(submission.orderId)}/transfer`,
        body: { ...submission.payload },
        sentWithoutPin: false,
      };
    case 'split':
      return {
        url: `/api/v1/orders/${encodeURIComponent(submission.orderId)}/split`,
        body: { ...submission.payload },
        sentWithoutPin: false,
      };
    case 'merge':
      return {
        url: `/api/v1/orders/${encodeURIComponent(submission.orderId)}/merge`,
        body: { ...submission.payload },
        sentWithoutPin: false,
      };
  }
}

/**
 * BUG-036: Always formats order status change notices in Vietnamese
 * ("Đã thanh toán", "Đã hủy", "Đã gộp").
 */
export function formatExternalOrderStatusNotice(order: Pick<OrderDto, 'code' | 'status' | 'mergedIntoOrderId'>): string {
  const label = formatOrderStatusVn(order.status);
  if (order.status === 'MERGED' && order.mergedIntoOrderId) {
    return `Đơn ${order.code} vừa được gộp sang đơn khác ở thiết bị khác (${label}). Bạn có thể mở đơn đích ngay bên dưới.`;
  }
  return `Đơn ${order.code} vừa đổi trạng thái ở thiết bị khác (${label}).`;
}

// === BUG-037: Scoped PIN binding & real state clearing ===

export function buildDraftItemsFingerprint(items: readonly PosDraftItem[]): string {
  return items
    .map((line) => {
      const mods = [...line.modifiers]
        .map((m) => `${m.id}:${m.price}`)
        .sort()
        .join(',');
      return `${line.menuItemId}|${line.sizeOptionId ?? ''}|${line.basePrice}|${line.sizeExtraPrice}|${mods}|${line.quantity}|${line.note}`;
    })
    .join(';');
}

export type ApprovalScopeInput =
  | {
      kind: 'open_discount';
      orderId: string;
      orderVersion: number;
      subtotal: number;
      discountType: 'PERCENT' | 'AMOUNT';
      discountValue: number | string;
      reason: string;
      requireOwner: boolean;
      approverId: string;
      visible: boolean;
      paused: boolean;
    }
  | {
      kind: 'pay_first_discount';
      itemsFingerprint: string;
      subtotal: number;
      total: number;
      discountType: 'PERCENT' | 'AMOUNT' | null;
      discountValue: number | null;
      reason: string;
      requireOwner: boolean;
      approverId: string;
      visible: boolean;
      paused: boolean;
    }
  | {
      kind: 'void';
      orderId: string;
      orderVersion: number;
      voidKind: 'item' | 'order';
      itemId: string;
      reason: string;
      approverId: string;
      visible: boolean;
      paused: boolean;
    }
  | {
      kind: 'uncertain_retry';
      idempotencyKey: string;
      approverId: string;
      orderId: string;
      visible: boolean;
      paused: boolean;
    };

/**
 * BUG-037: Builds a deterministic approval scope key.
 * Returns `null` whenever the PIN field is hidden (`!visible`) or overlaid (`paused`),
 * guaranteeing any hide/overlay immediately forces clearing the stored PIN from state.
 */
export function buildApprovalScopeKey(input: ApprovalScopeInput): string | null {
  if (!input.visible || input.paused) return null;
  switch (input.kind) {
    case 'open_discount':
      return JSON.stringify([
        'open_discount',
        input.orderId,
        input.orderVersion,
        input.subtotal,
        input.discountType,
        String(input.discountValue),
        input.reason,
        input.requireOwner,
        input.approverId,
      ]);
    case 'pay_first_discount':
      return JSON.stringify([
        'pay_first_discount',
        input.itemsFingerprint,
        input.subtotal,
        input.total,
        input.discountType,
        input.discountValue,
        input.reason,
        input.requireOwner,
        input.approverId,
      ]);
    case 'void':
      return JSON.stringify([
        'void',
        input.orderId,
        input.orderVersion,
        input.voidKind,
        input.itemId,
        input.reason,
        input.approverId,
      ]);
    case 'uncertain_retry':
      return JSON.stringify([
        'uncertain_retry',
        input.idempotencyKey,
        input.approverId,
        input.orderId,
      ]);
  }
}

export interface ScopedPinState {
  value: string;
  boundKey: string | null;
  boundSeq: number;
}

/**
 * BUG-037: Pure transition for `useScopedPin`.
 * Whenever `scopeKey` or `resetSeq` changes (including becoming `null` when hidden/paused),
 * physically clears `value` to `''` so returning to a prior scope can NEVER revive an old PIN.
 */
export function reconcileScopedPinState(
  prev: ScopedPinState,
  nextScopeKey: string | null,
  nextResetSeq: number,
): ScopedPinState & { changed: boolean } {
  if (prev.boundKey === nextScopeKey && prev.boundSeq === nextResetSeq) {
    return { ...prev, changed: false };
  }
  return {
    value: '',
    boundKey: nextScopeKey,
    boundSeq: nextResetSeq,
    changed: true,
  };
}

// === BUG-038: Surface 403 approval error on PosOrderPanel when no modal is open ===

export function resolveApprovalErrorDisplay(params: {
  action: 'pin_error' | 'approval_error' | 'pin_locked' | 'pin_reentry_required';
  message: string;
  hasOpenApprovalModal: boolean;
  hasRemainingUncertainBox: boolean;
}): { panelActionError: string | null } {
  const { action, message, hasOpenApprovalModal, hasRemainingUncertainBox } = params;
  if (action === 'approval_error' && !hasOpenApprovalModal) {
    return {
      panelActionError: `${message} Yêu cầu trước chưa được ghi trên máy chủ — giỏ hàng và dữ liệu vẫn được giữ nguyên, vui lòng thao tác lại với người duyệt khác.`,
    };
  }
  if (
    (action === 'pin_error' || action === 'pin_locked') &&
    !hasOpenApprovalModal &&
    !hasRemainingUncertainBox
  ) {
    return { panelActionError: message };
  }
  return { panelActionError: null };
}

// === BUG-061: Synchronous submission entry guard (pure decision) ===

export type SubmissionEntryDecision =
  | { allow: true }
  | { allow: false; reason: 'already_submitting' | 'uncertain_exists' | 'missing_uncertain' };

/**
 * Pure synchronous gate evaluated at the very start of `executeSubmission` using `pendingSubmissionRef`:
 * - If a submission is currently `'submitting'`, ignore any duplicate call in the same JS turn.
 * - If an `'uncertain'` submission exists, ONLY allow retrying that exact same `kind` + `idempotencyKey`
 *   with `wasPreviouslyUncertain = true`; block any new command with a different key from overwriting it.
 * - If no submission is pending (`null`), allow a fresh command (`!wasPreviouslyUncertain`) and ignore
 *   a stale retry (`wasPreviouslyUncertain`).
 */
export function evaluateSubmissionEntry(
  currentPending: PendingSubmission | null,
  incoming: Pick<PendingSubmission, 'kind' | 'idempotencyKey'>,
  wasPreviouslyUncertain: boolean,
): SubmissionEntryDecision {
  if (currentPending?.status === 'submitting') {
    return { allow: false, reason: 'already_submitting' };
  }
  if (currentPending?.status === 'uncertain') {
    if (
      wasPreviouslyUncertain &&
      currentPending.kind === incoming.kind &&
      currentPending.idempotencyKey === incoming.idempotencyKey
    ) {
      return { allow: true };
    }
    return { allow: false, reason: 'uncertain_exists' };
  }
  if (wasPreviouslyUncertain) {
    return { allow: false, reason: 'missing_uncertain' };
  }
  return { allow: true };
}

// === BUG-071: Keep the local floor in step with a confirmed transfer / split ===

/**
 * Places a server-confirmed order on its table and frees any other table that still shows it,
 * so the next table dialog never offers the old picture while the floor reload is in flight.
 */
export function applyOrderToFloor(floor: FloorDto, order: OrderDto): FloorDto {
  const live = order.items.filter((item) => item.status !== 'VOIDED');
  const summary = {
    id: order.id,
    code: order.code,
    total: order.total,
    submittedAt: order.submittedAt,
    itemCount: live.reduce((sum, item) => sum + item.quantity, 0),
    doneCount: live.reduce((sum, item) => sum + (item.status === 'DONE' ? item.quantity : 0), 0),
  };
  return {
    areas: floor.areas.map((area) => ({
      ...area,
      tables: area.tables.map((table): FloorTable => {
        if (order.status === 'SUBMITTED' && table.id === order.tableId) {
          return { ...table, status: 'OCCUPIED', order: summary };
        }
        return table.status === 'OCCUPIED' && table.order.id === order.id
          ? { ...table, status: 'EMPTY', order: null }
          : table;
      }),
    })),
  };
}

// === BUG-068: Suppress contradictory external-device notice for own uncertain outcome ===

/**
 * Returns true when an order's server status matches the terminal outcome of this device's own
 * unresolved `pay` / `void_order` / `merge` command for the exact same order.
 * Prevents simultaneously showing "Chưa rõ kết quả" and "đã thanh toán ở thiết bị khác".
 */
export function isOwnUncertainOrderOutcome(
  pending: PendingSubmission | null,
  order: Pick<OrderDto, 'id' | 'status'> | null,
): boolean {
  if (!pending || !order || !('orderId' in pending) || pending.orderId !== order.id) {
    return false;
  }
  if (pending.kind === 'pay' && order.status === 'PAID') return true;
  if (pending.kind === 'void_order' && order.status === 'VOIDED') return true;
  if (pending.kind === 'merge' && order.status === 'MERGED') return true;
  return false;
}

// === BUG-042: Drop VietQR -> Pay Later confirmation copy ===

export function formatDropVietQrConfirmCopy(params: { hasDiscount: boolean }): {
  summary: string;
  confirmLabel: string;
} {
  if (params.hasDiscount) {
    return {
      summary:
        'Chuyển sang Trả sau sẽ bỏ mã VietQR đã giữ và gỡ giảm giá đang áp dụng trên giỏ (bạn sẽ cần áp dụng và duyệt lại giảm giá sau khi mở bàn).',
      confirmLabel: 'Bỏ mã, gỡ giảm và chuyển sang Trả sau',
    };
  }
  return {
    summary: 'Chuyển sang Trả sau chỉ bỏ mã VietQR đã giữ.',
    confirmLabel: 'Bỏ mã và chuyển sang Trả sau',
  };
}
