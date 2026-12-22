// Pure POS state transition rules extracted from /pos for deterministic unit testing
// (covers BUG-024, BUG-025, BUG-026, BUG-027, BUG-028, BUG-030, BUG-032).

import type { RoleReverifyResult } from '@/components/floor/floor-utils';
import type { FloorDto } from '@/modules/floor/schemas';
import {
  findTableInFloor,
  parseVndDigits,
  type PendingSubmission,
  type PosPersistedDraft,
} from '@/modules/orders/pos-utils';
import type { CreateOrderInput, OrderDto } from '@/modules/orders/schemas';

export type LinkedOrderLoadStatus = 'idle' | 'loading' | 'loaded' | 'error';

// Các thao tác sửa giỏ luôn tạo mảng mới, kể cả khi số lượng không đổi.
export type OrderSwitchSnapshot = Pick<PosPersistedDraft,
  'orderId' | 'serviceType' | 'paymentMode' | 'tableId' | 'items' |
  'orderCode' | 'reserveCodeKey' | 'pendingSubmission'
> & { sequence: number; epoch: number };

export function checkOrderSwitch(start: OrderSwitchSnapshot, now: OrderSwitchSnapshot) {
  if (start.sequence !== now.sequence) return 'superseded';
  if (
    start.pendingSubmission || now.pendingSubmission ||
    start.epoch !== now.epoch || start.orderId !== now.orderId ||
    start.serviceType !== now.serviceType || start.paymentMode !== now.paymentMode ||
    start.tableId !== now.tableId || start.items !== now.items ||
    start.orderCode !== now.orderCode || start.reserveCodeKey !== now.reserveCodeKey
  ) return 'changed';
  return 'apply';
}

export type PosOrderModeState =
  | { kind: 'new_draft' }
  | { kind: 'linked_loading'; orderId: string }
  | { kind: 'linked_error'; orderId: string; message: string }
  | { kind: 'linked_open'; order: OrderDto }
  | { kind: 'linked_closed'; order: OrderDto };

export type PosTargetContext =
  | { kind: 'order'; orderId: string }
  | { kind: 'table'; tableId: string | null }
  | { kind: 'takeaway' }
  | { kind: 'new_order' };

export interface CurrentPosContextSummary {
  linkedOrderId: string | null;
  serviceType: CreateOrderInput['serviceType'];
  paymentMode: CreateOrderInput['paymentMode'];
  tableId: string | null;
  itemCount: number;
  orderCode: string | null;
  pendingSubmission: PendingSubmission | null;
}

/**
 * BUG-024 & DEC-030:
 * Decides whether to keep or clear pendingSubmission after an HTTP error response.
 * - 401 on retry of an already-uncertain submission MUST keep pendingSubmission as 'uncertain'
 *   so re-login preserves the exact idempotencyKey and payload.
 * - 401 on the very first attempt happened before command execution -> safe to clear lock.
 * - 403 preserves pendingSubmission while re-verifying role (only clears if role truly lost).
 * - 5xx / network / timeout always keeps pendingSubmission as 'uncertain'.
 * - Business 4xx (400, 404, 409) clears pendingSubmission per DEC-030.
 */
export function resolveSubmissionHttpError(params: {
  status: number;
  wasPreviouslyUncertain: boolean;
  submission: PendingSubmission;
}): {
  action: 'unauthorized' | 'forbidden' | 'uncertain' | 'rejected';
  nextPendingSubmission: PendingSubmission | null;
} {
  const { status, wasPreviouslyUncertain, submission } = params;
  const keptUncertain: PendingSubmission = { ...submission, status: 'uncertain' };

  if (status === 401) {
    return {
      action: 'unauthorized',
      nextPendingSubmission: wasPreviouslyUncertain ? keptUncertain : null,
    };
  }

  if (status === 403) {
    return {
      action: 'forbidden',
      nextPendingSubmission: wasPreviouslyUncertain ? keptUncertain : null,
    };
  }

  if (status >= 500 || status === 0) {
    return {
      action: 'uncertain',
      nextPendingSubmission: keptUncertain,
    };
  }

  return {
    action: 'rejected',
    nextPendingSubmission: null,
  };
}

/**
 * BUG-024 (403 handling):
 * Only clear sessionStorage drafts if /auth/me confirmed the user lost POS role
 * (redirecting to a non-login route such as /kds).
 * If /auth/me returned 401 (-> /login), still has POS role ('denied'), or hit network error ('error'),
 * MUST NOT wipe the draft or uncertain submission lock.
 */
export function shouldClearPosDraftAfterForbidden(result: RoleReverifyResult): boolean {
  return result.kind === 'redirect' && result.to !== '/login';
}

/**
 * BUG-025:
 * Background polling and manual refreshes MUST NEVER auto-switch active order/table.
 * Auto-opening an occupied table's order from URL tableId is allowed ONLY on initial load
 * when there is no active order, no draft items, no reserved code, and no pending submission.
 */
export function shouldAutoOpenTableOrder(params: {
  loadMode: 'initial' | 'manual' | 'poll';
  requestedTableId: string | null;
  currentTableId: string | null;
  linkedOrderId: string | null;
  draftItemCount: number;
  orderCode: string | null;
  hasPendingSubmission: boolean;
  floor: FloorDto;
}): { shouldOpen: true; orderId: string } | { shouldOpen: false } {
  if (
    params.loadMode !== 'initial' ||
    !params.requestedTableId ||
    params.requestedTableId !== params.currentTableId ||
    params.linkedOrderId !== null ||
    params.draftItemCount > 0 ||
    params.orderCode !== null ||
    params.hasPendingSubmission
  ) {
    return { shouldOpen: false };
  }
  const found = findTableInFloor(params.floor, params.requestedTableId);
  if (found && found.table.status === 'OCCUPIED') {
    return { shouldOpen: true, orderId: found.table.order.id };
  }
  return { shouldOpen: false };
}

/**
 * BUG-025:
 * Detects when the currently selected empty table for a new DINE_IN draft
 * was opened by another device, so UI can keep the draft and notify the user explicitly.
 */
export function detectSelectedTableOccupiedByOther(params: {
  serviceType: CreateOrderInput['serviceType'];
  tableId: string | null;
  linkedOrderId: string | null;
  floor: FloorDto;
}): {
  tableId: string;
  tableName: string;
  orderId: string;
  orderCode: string;
} | null {
  if (params.linkedOrderId !== null || params.serviceType !== 'DINE_IN' || !params.tableId) {
    return null;
  }
  const found = findTableInFloor(params.floor, params.tableId);
  if (found && found.table.status === 'OCCUPIED') {
    return {
      tableId: found.table.id,
      tableName: found.table.name,
      orderId: found.table.order.id,
      orderCode: found.table.order.code,
    };
  }
  return null;
}

/**
 * BUG-025: Canonical URL matching current POS working context.
 */
export function buildPosUrlForContext(params: {
  linkedOrderId: string | null;
  serviceType: CreateOrderInput['serviceType'];
  tableId: string | null;
}): string {
  if (params.linkedOrderId) {
    return `/pos?orderId=${encodeURIComponent(params.linkedOrderId)}`;
  }
  if (params.serviceType === 'DINE_IN') {
    return params.tableId
      ? `/pos?tableId=${encodeURIComponent(params.tableId)}&mode=dine-in`
      : '/pos?mode=dine-in';
  }
  return '/pos?mode=takeaway';
}

/**
 * BUG-026: Logout guard when an uncertain submission is present.
 */
export function shouldWarnBeforeLogout(pendingSubmission: PendingSubmission | null): boolean {
  return pendingSubmission !== null;
}

/**
 * BUG-027:
 * Evaluates switching away from the current draft to another order/table/mode.
 * Blocks if a submission is in-flight/uncertain; requests confirmation if unsaved items
 * or a reserved VietQR orderCode would be discarded.
 */
export function evaluateContextSwitch(
  current: CurrentPosContextSummary,
  target: PosTargetContext,
):
  | { decision: 'block_uncertain' }
  | { decision: 'noop_same_context' }
  | { decision: 'switch_immediately' }
  | { decision: 'confirm_discard'; itemCount: number; orderCode: string | null } {
  if (current.pendingSubmission !== null) {
    return { decision: 'block_uncertain' };
  }

  const sameOrder =
    target.kind === 'order' && current.linkedOrderId === target.orderId;
  const sameTable =
    target.kind === 'table' &&
    current.linkedOrderId === null &&
    current.serviceType === 'DINE_IN' &&
    current.tableId === target.tableId;
  const sameTakeaway =
    target.kind === 'takeaway' &&
    current.linkedOrderId === null &&
    current.serviceType === 'TAKEAWAY';

  if (sameOrder || sameTable || sameTakeaway) {
    return { decision: 'noop_same_context' };
  }

  if (current.itemCount > 0 || current.orderCode !== null) {
    return {
      decision: 'confirm_discard',
      itemCount: current.itemCount,
      orderCode: current.orderCode,
    };
  }

  return { decision: 'switch_immediately' };
}

export type HydratePlan =
  | {
      kind: 'restore_uncertain';
      draft: PosPersistedDraft;
      loadOrderId: string | null;
    }
  | {
      kind: 'restore_draft';
      draft: PosPersistedDraft;
      loadOrderId: string | null;
      confirmSwitchTo: PosTargetContext | null;
    }
  | {
      kind: 'apply_target';
      target: PosTargetContext;
    }
  | {
      kind: 'fresh_takeaway';
    };

/**
 * BUG-027 & BUG-028:
 * Pure hydration planner when entering/reloading /pos with optional URL query params.
 * - Always restores uncertain submission untouched.
 * - Preserves add-items draft & linkedOrderId across consecutive reloads even if GET hasn't completed.
 * - When arriving via a DIFFERENT URL while a previous draft has items or a reserved VietQR code,
 *   keeps the old draft loaded and triggers a confirmation prompt instead of silently discarding it.
 */
export function planPosHydration(params: {
  restored: PosPersistedDraft | null;
  paramOrderId: string | null;
  paramTableId: string | null;
  paramMode: string | null;
}): HydratePlan {
  const { restored, paramOrderId, paramTableId, paramMode } = params;

  if (restored?.pendingSubmission) {
    return {
      kind: 'restore_uncertain',
      draft: restored,
      loadOrderId: restored.orderId,
    };
  }

  const urlTarget: PosTargetContext | null = paramOrderId
    ? { kind: 'order', orderId: paramOrderId }
    : paramTableId || paramMode === 'dine-in'
      ? { kind: 'table', tableId: paramTableId }
      : paramMode === 'takeaway'
        ? { kind: 'takeaway' }
        : null;

  if (!urlTarget) {
    if (restored) {
      return {
        kind: 'restore_draft',
        draft: restored,
        loadOrderId: restored.orderId,
        confirmSwitchTo: null,
      };
    }
    return { kind: 'fresh_takeaway' };
  }

  if (!restored) {
    return { kind: 'apply_target', target: urlTarget };
  }

  const matchesUrl =
    (urlTarget.kind === 'order' && restored.orderId === urlTarget.orderId) ||
    (urlTarget.kind === 'table' &&
      restored.orderId === null &&
      restored.serviceType === 'DINE_IN' &&
      restored.tableId === urlTarget.tableId) ||
    (urlTarget.kind === 'takeaway' &&
      restored.orderId === null &&
      restored.serviceType === 'TAKEAWAY');

  if (matchesUrl) {
    return {
      kind: 'restore_draft',
      draft: restored,
      loadOrderId: restored.orderId,
      confirmSwitchTo: null,
    };
  }

  const hasUnsavedWork = restored.items.length > 0 || restored.orderCode !== null;
  if (hasUnsavedWork) {
    // Keep old draft safely until user explicitly confirms switching!
    return {
      kind: 'restore_draft',
      draft: restored,
      loadOrderId: restored.orderId,
      confirmSwitchTo: urlTarget,
    };
  }

  return { kind: 'apply_target', target: urlTarget };
}

/**
 * BUG-030:
 * Guard against stale POST /api/v1/orders/reserve-code responses arriving after
 * the user closed/cleared/switched the draft.
 */
export function shouldAcceptReservedCode(params: {
  requestKey: string;
  currentReserveKey: string | null;
  requestEpoch: number;
  currentEpoch: number;
  paymentMode: CreateOrderInput['paymentMode'];
  linkedOrderId: string | null;
}): boolean {
  return (
    params.requestKey.length > 0 &&
    params.requestKey === params.currentReserveKey &&
    params.requestEpoch === params.currentEpoch &&
    params.paymentMode === 'PAY_FIRST' &&
    params.linkedOrderId === null
  );
}

/**
 * BUG-032:
 * When there are exactly 2 payment rows and the user has NOT manually edited row 2,
 * editing row 1's amount automatically updates row 2 to the remaining balance.
 */
export function computeAutoSecondRowAmount(params: {
  total: number;
  rowCount: number;
  editedIndex: number;
  newFirstRowAmountRaw: string;
  secondRowManuallyEdited: boolean;
}): string | null {
  if (params.rowCount !== 2 || params.editedIndex !== 0 || params.secondRowManuallyEdited) {
    return null;
  }
  const firstAmount = parseVndDigits(params.newFirstRowAmountRaw) ?? 0;
  const remaining = Math.max(0, params.total - firstAmount);
  return String(remaining);
}

/**
 * BUG-034:
 * Classifies current POS working mode strictly from linkedOrderId + activeOrder + load status.
 * When linkedOrderId !== null and activeOrder is missing (loading, network error, 5xx, timeout, 404),
 * NEVER classifies as 'new_draft'.
 */
export function derivePosOrderMode(params: {
  linkedOrderId: string | null;
  activeOrder: OrderDto | null;
  linkedOrderLoadStatus: LinkedOrderLoadStatus;
  linkedOrderError: string | null;
}): PosOrderModeState {
  const { linkedOrderId, activeOrder, linkedOrderLoadStatus, linkedOrderError } = params;
  if (!linkedOrderId) {
    return { kind: 'new_draft' };
  }
  if (activeOrder && activeOrder.id === linkedOrderId) {
    return activeOrder.status === 'SUBMITTED'
      ? { kind: 'linked_open', order: activeOrder }
      : { kind: 'linked_closed', order: activeOrder };
  }
  if (linkedOrderLoadStatus === 'error') {
    return {
      kind: 'linked_error',
      orderId: linkedOrderId,
      message:
        linkedOrderError ||
        'Chưa tải được đơn đang mở. Món gọi thêm đã soạn vẫn được giữ nguyên.',
    };
  }
  return { kind: 'linked_loading', orderId: linkedOrderId };
}

/**
 * BUG-034: New-draft operations (switch serviceType/paymentMode, pick empty table for new order,
 * submit PAY_LATER, reserve VietQR code, submit PAY_FIRST) are ONLY permitted in 'new_draft'.
 */
export function canRunNewDraftAction(mode: PosOrderModeState): boolean {
  return mode.kind === 'new_draft';
}

/**
 * BUG-034: Payment can ONLY open for a validated 'new_draft' (with items) or a loaded 'linked_open'
 * order (with no unsent add-items). NEVER while linked order is loading, errored, or closed.
 */
export function canOpenPaymentInMode(params: {
  mode: PosOrderModeState;
  draftItemCount: number;
}): boolean {
  if (params.mode.kind === 'new_draft') {
    return params.draftItemCount > 0;
  }
  if (params.mode.kind === 'linked_open') {
    return params.draftItemCount === 0;
  }
  return false;
}

/**
 * BUG-034: Close PaymentModal immediately if the linked order loses data, errors, or closes —
 * NEVER let an open payment modal silently switch into PAY_FIRST.
 */
export function shouldClosePaymentModalForMode(params: {
  paymentModalMode: 'PAY_FIRST' | 'PAY_LATER' | null;
  paymentModalOrderId: string | null;
  mode: PosOrderModeState;
}): boolean {
  if (!params.paymentModalMode) return false;
  if (params.paymentModalMode === 'PAY_LATER') {
    return (
      params.mode.kind !== 'linked_open' ||
      params.mode.order.id !== params.paymentModalOrderId
    );
  }
  return params.mode.kind !== 'new_draft';
}

/**
 * BUG-034: Decides what happens when user taps a menu item in any POS order mode.
 * - While linked order is loading or errored: block adding (keep existing draft intact).
 * - When linked order became PAID/VOIDED/MERGED elsewhere:
 *   - If leftover add-items exist: require explicit confirmation before discarding & starting new order.
 *   - If no leftover add-items: start a new order immediately (preserve prior UX).
 */
export function evaluateMenuItemSelection(params: {
  mode: PosOrderModeState;
  draftItemCount: number;
}): 'allow' | 'block_linked_unavailable' | 'confirm_discard_closed_add_items' | 'start_new_from_closed' {
  if (params.mode.kind === 'linked_loading' || params.mode.kind === 'linked_error') {
    return 'block_linked_unavailable';
  }
  if (params.mode.kind === 'linked_closed') {
    return params.draftItemCount > 0 ? 'confirm_discard_closed_add_items' : 'start_new_from_closed';
  }
  return 'allow';
}
