// Pure POS client utilities: provisional cart calculations, payment validation,
// user-scoped sessionStorage draft persistence, and SCR-03 error mapping.
// Does NOT import src/server or any service.ts.

import type { CatalogDto, ItemDto, ModifierDto, SizeDto } from '@/modules/catalog/schemas';
import type { FloorDto, FloorTable } from '@/modules/floor/schemas';
import type {
  AddItemsInput,
  CreateOrderInput,
  ItemInput,
  MergeInput,
  OrderDto,
  PayInput,
  PaymentInput,
  SplitInput,
  TransferInput,
} from '@/modules/orders/schemas';

export const MAX_VND = 2147483647;
export const MAX_CART_LINES = 30;
export const MAX_LINE_QUANTITY = 50;
export const MAX_NOTE_LENGTH = 150;
export const MAX_CARD_REF_LENGTH = 100;
export const MAX_MODIFIERS_PER_LINE = 20;

export const QUICK_CASH_DENOMINATIONS: readonly number[] = [50000, 100000, 200000, 500000];
export const QUICK_SHIFT_AMOUNTS: readonly number[] = [500000, 1000000, 2000000];
export const QUICK_NOTES: readonly string[] = ['Ít đá', 'Ít ngọt', 'Không đường', 'Đá riêng'];

export type PaymentMethod = PaymentInput['method'];

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  CASH: 'Tiền mặt',
  VIETQR: 'VietQR',
  CARD: 'Thẻ',
};

export const ORDER_ITEM_STATUS_LABELS: Record<OrderDto['items'][number]['status'], string> = {
  QUEUED: 'Chờ pha',
  IN_PROGRESS: 'Đang làm',
  DONE: 'Xong',
  VOIDED: 'Đã hủy',
};

export const ORDER_STATUS_LABELS: Record<OrderDto['status'], string> = {
  SUBMITTED: 'Đang phục vụ',
  PAID: 'Đã thanh toán',
  VOIDED: 'Đã hủy',
  MERGED: 'Đã gộp',
};

export function formatOrderStatusVn(status: OrderDto['status']): string {
  return ORDER_STATUS_LABELS[status];
}

export interface SanitizedApproval {
  approverId: string;
}

export interface PosDraftDiscount {
  type: 'PERCENT' | 'AMOUNT';
  value: number;
  reason: string;
}

export interface SanitizedDiscountPayload {
  type: 'PERCENT' | 'AMOUNT';
  value: number;
  reason: string;
  approval?: SanitizedApproval;
}

export type SanitizedCreateOrderPayload = Omit<CreateOrderInput, 'discount'> & {
  discount?: SanitizedDiscountPayload;
};

export interface SanitizedDiscountInputPayload {
  idempotencyKey: string;
  version: number;
  discount: SanitizedDiscountPayload | null;
}

export interface SanitizedVoidInputPayload {
  idempotencyKey: string;
  version: number;
  reason: string;
  approval?: SanitizedApproval;
}

export interface PosDraftModifier {
  id: string;
  name: string;
  price: number;
}

export interface PosDraftItem {
  draftLineId: string;
  menuItemId: string;
  code: string;
  name: string;
  basePrice: number;
  sizeOptionId: string | null;
  sizeName: string | null;
  sizeExtraPrice: number;
  modifiers: PosDraftModifier[];
  quantity: number;
  note: string;
}

export interface PaymentDraftRow {
  method: PaymentMethod;
  amount: number;
  receivedAmount?: number;
  reference?: string;
}

interface PendingSubmissionBase {
  idempotencyKey: string;
  hasVietQr: boolean;
  orderCode: string | null;
  status: 'submitting' | 'uncertain';
  requiresPinReentry?: boolean;
  approverId?: string | null;
  approverName?: string | null;
  requireOwner?: boolean;
  summaryLabel?: string;
}

export type PendingSubmission =
  | (PendingSubmissionBase & {
      kind: 'create';
      payload: SanitizedCreateOrderPayload;
      expectedTotal: number;
    })
  | (PendingSubmissionBase & {
      kind: 'add_items';
      orderId: string;
      payload: AddItemsInput;
      expectedAddedSubtotal: number;
      hasVietQr: false;
    })
  | (PendingSubmissionBase & {
      kind: 'pay';
      orderId: string;
      payload: PayInput;
      expectedTotal: number;
    })
  | (PendingSubmissionBase & {
      kind: 'discount';
      orderId: string;
      payload: SanitizedDiscountInputPayload;
      hasVietQr: false;
    })
  | (PendingSubmissionBase & {
      kind: 'void_item';
      orderId: string;
      itemId: string;
      itemName: string;
      payload: SanitizedVoidInputPayload;
      hasVietQr: false;
    })
  | (PendingSubmissionBase & {
      kind: 'void_order';
      orderId: string;
      payload: SanitizedVoidInputPayload;
      hasVietQr: false;
    })
  | (PendingSubmissionBase & {
      kind: 'transfer';
      orderId: string;
      targetTableName: string;
      payload: TransferInput;
      hasVietQr: false;
    })
  | (PendingSubmissionBase & {
      kind: 'split';
      orderId: string;
      targetTableName: string;
      payload: SplitInput;
      hasVietQr: false;
    })
  | (PendingSubmissionBase & {
      kind: 'merge';
      orderId: string;
      sourceTableName: string;
      targetTableName: string;
      payload: MergeInput;
      hasVietQr: false;
    });

export interface PosPersistedDraft {
  version: 1;
  userId: string;
  orderId: string | null;
  serviceType: CreateOrderInput['serviceType'];
  paymentMode: CreateOrderInput['paymentMode'];
  tableId: string | null;
  items: PosDraftItem[];
  draftStartedAt: string | null;
  orderCode: string | null;
  reserveCodeKey: string | null;
  draftDiscount?: PosDraftDiscount | null;
  pendingSubmission: PendingSubmission | null;
}

export interface PosApiErrorBody {
  error?: {
    code?: string;
    message?: string;
    details?: {
      names?: string[];
      remainingSeconds?: number;
      remainingAttempts?: number;
      lockedUntil?: string;
    };
  };
}

export interface MappedPosError {
  code: string;
  message: string;
  unavailableNames: string[];
  shouldReloadCatalog: boolean;
  shouldReloadFloor: boolean;
  shouldReloadOrder: boolean;
  shouldReloadShift: boolean;
  clearReservedCode: boolean;
}

export function checkedProvisionalMoney(amount: bigint): number | null {
  if (amount < 0n || amount > BigInt(MAX_VND)) return null;
  return Number(amount);
}

/**
 * Provisional client-side unit price (basePrice + sizeExtraPrice).
 * Always display as provisional until server confirms.
 */
export function calculateProvisionalUnitPrice(basePrice: number, sizeExtraPrice: number): number {
  const sum = checkedProvisionalMoney(BigInt(Math.trunc(basePrice)) + BigInt(Math.trunc(sizeExtraPrice)));
  return sum ?? MAX_VND;
}

/**
 * Provisional client-side line total matching BR-01:
 * (basePrice + sizeExtraPrice + sum(modifiers)) * quantity
 */
export function calculateProvisionalLineTotal(item: Pick<PosDraftItem, 'basePrice' | 'sizeExtraPrice' | 'modifiers' | 'quantity'>): number {
  const unit = BigInt(Math.trunc(item.basePrice)) + BigInt(Math.trunc(item.sizeExtraPrice));
  const withModifiers = item.modifiers.reduce((s, m) => s + BigInt(Math.trunc(m.price)), unit);
  const total = checkedProvisionalMoney(withModifiers * BigInt(Math.trunc(item.quantity)));
  return total ?? MAX_VND;
}

/**
 * Provisional cart subtotal (BigInt safe). Returns null if exceeds VND int32 limit.
 */
export function calculateProvisionalSubtotal(items: readonly PosDraftItem[]): number | null {
  let sum = 0n;
  for (const item of items) {
    const unit = BigInt(Math.trunc(item.basePrice)) + BigInt(Math.trunc(item.sizeExtraPrice));
    const withModifiers = item.modifiers.reduce((s, m) => s + BigInt(Math.trunc(m.price)), unit);
    sum += withModifiers * BigInt(Math.trunc(item.quantity));
  }
  return checkedProvisionalMoney(sum);
}

export function countDraftItemQuantity(items: readonly PosDraftItem[]): number {
  return items.reduce((sum, line) => sum + line.quantity, 0);
}

function lineSignature(item: Omit<PosDraftItem, 'draftLineId' | 'quantity'>): string {
  const modIds = [...item.modifiers].map((m) => m.id).sort().join(',');
  return `${item.menuItemId}|${item.sizeOptionId ?? ''}|${modIds}|${item.note.trim()}`;
}

export function addOrMergeDraftItem(
  items: readonly PosDraftItem[],
  candidate: Omit<PosDraftItem, 'draftLineId'>,
  makeLineId: () => string,
): { ok: true; items: PosDraftItem[] } | { ok: false; error: string } {
  const cleanNote = candidate.note.trim().slice(0, MAX_NOTE_LENGTH);
  const qty = Math.trunc(candidate.quantity);
  if (qty < 1 || qty > MAX_LINE_QUANTITY) {
    return { ok: false, error: `Số lượng mỗi dòng phải từ 1 đến ${MAX_LINE_QUANTITY}.` };
  }
  if (candidate.modifiers.length > MAX_MODIFIERS_PER_LINE) {
    return { ok: false, error: `Mỗi món chỉ chọn tối đa ${MAX_MODIFIERS_PER_LINE} topping.` };
  }

  const normalized: Omit<PosDraftItem, 'draftLineId'> = {
    ...candidate,
    quantity: qty,
    note: cleanNote,
  };
  const sig = lineSignature(normalized);

  const existingIdx = items.findIndex((line) => lineSignature(line) === sig);
  if (existingIdx !== -1) {
    const existing = items[existingIdx]!;
    const mergedQty = existing.quantity + qty;
    if (mergedQty <= MAX_LINE_QUANTITY) {
      const next = items.map((line, idx) =>
        idx === existingIdx ? { ...line, quantity: mergedQty } : line,
      );
      if (calculateProvisionalSubtotal(next) === null) {
        return { ok: false, error: 'Tổng tạm tính vượt quá giới hạn số tiền cho phép.' };
      }
      return { ok: true, items: next };
    }
  }

  if (items.length >= MAX_CART_LINES) {
    return { ok: false, error: `Mỗi lượt gửi tối đa ${MAX_CART_LINES} dòng món.` };
  }

  const next = [...items, { ...normalized, draftLineId: makeLineId() }];
  if (calculateProvisionalSubtotal(next) === null) {
    return { ok: false, error: 'Tổng tạm tính vượt quá giới hạn số tiền cho phép.' };
  }
  return { ok: true, items: next };
}

export function updateDraftItemQuantity(
  items: readonly PosDraftItem[],
  draftLineId: string,
  delta: number,
): PosDraftItem[] {
  const next: PosDraftItem[] = [];
  for (const line of items) {
    if (line.draftLineId !== draftLineId) {
      next.push(line);
      continue;
    }
    const updatedQty = line.quantity + delta;
    if (updatedQty <= 0) {
      continue;
    }
    const clamped = Math.min(MAX_LINE_QUANTITY, updatedQty);
    next.push({ ...line, quantity: clamped });
  }
  return next;
}

export function replaceDraftItem(
  items: readonly PosDraftItem[],
  draftLineId: string,
  updated: Omit<PosDraftItem, 'draftLineId'>,
): { ok: true; items: PosDraftItem[] } | { ok: false; error: string } {
  const qty = Math.trunc(updated.quantity);
  if (qty < 1 || qty > MAX_LINE_QUANTITY) {
    return { ok: false, error: `Số lượng mỗi dòng phải từ 1 đến ${MAX_LINE_QUANTITY}.` };
  }
  const next = items.map((line) =>
    line.draftLineId === draftLineId
      ? { ...updated, quantity: qty, note: updated.note.trim().slice(0, MAX_NOTE_LENGTH), draftLineId }
      : line,
  );
  if (calculateProvisionalSubtotal(next) === null) {
    return { ok: false, error: 'Tổng tạm tính vượt quá giới hạn số tiền cho phép.' };
  }
  return { ok: true, items: next };
}

export function toApiItemInputs(items: readonly PosDraftItem[]): ItemInput[] {
  return items.map((line) => {
    const modifierIds = [...new Set(line.modifiers.map((m) => m.id))];
    const input: ItemInput = {
      menuItemId: line.menuItemId,
      modifierIds,
      quantity: line.quantity,
    };
    if (line.sizeOptionId) {
      input.sizeOptionId = line.sizeOptionId;
    }
    const trimmedNote = line.note.trim();
    if (trimmedNote.length > 0) {
      input.note = trimmedNote.slice(0, MAX_NOTE_LENGTH);
    }
    return input;
  });
}

export interface CatalogSyncResult {
  items: PosDraftItem[];
  unavailableLineIds: string[];
  unavailableNames: string[];
  priceChanged: boolean;
  previousSubtotal: number | null;
  newSubtotal: number | null;
}

/**
 * Re-checks provisional draft items against a freshly loaded catalog:
 * - Updates provisional prices if menu prices changed
 * - Flags unavailable menu items, inactive sizes, or out-of-stock modifiers
 */
export function syncDraftWithCatalog(
  draftItems: readonly PosDraftItem[],
  catalog: CatalogDto,
): CatalogSyncResult {
  const itemMap = new Map<string, { item: ItemDto; categoryActive: boolean }>();
  for (const cat of catalog.categories) {
    const categoryActive = cat.status === 'ACTIVE';
    for (const item of cat.items) {
      itemMap.set(item.id, { item, categoryActive });
    }
  }
  const modMap = new Map<string, ModifierDto>();
  for (const mod of catalog.modifiers) {
    modMap.set(mod.id, mod);
  }

  const previousSubtotal = calculateProvisionalSubtotal(draftItems);
  const unavailableLineIds: string[] = [];
  const unavailableNamesSet = new Set<string>();
  let priceChanged = false;

  const synced = draftItems.map((line) => {
    const found = itemMap.get(line.menuItemId);
    if (!found || !found.categoryActive || found.item.status !== 'AVAILABLE') {
      unavailableLineIds.push(line.draftLineId);
      unavailableNamesSet.add(found?.item.name ?? line.name);
      return line;
    }

    const activeSizes = found.item.sizes.filter((s) => s.status === 'ACTIVE');
    let nextSizeExtra = line.sizeExtraPrice;
    let nextSizeName = line.sizeName;
    let lineUnavailable = false;

    if (line.sizeOptionId) {
      const size = found.item.sizes.find((s) => s.id === line.sizeOptionId);
      if (!size || size.status !== 'ACTIVE') {
        lineUnavailable = true;
        unavailableNamesSet.add(`${found.item.name} ${line.sizeName ?? ''}`.trim());
      } else {
        if (size.extraPrice !== line.sizeExtraPrice) priceChanged = true;
        nextSizeExtra = size.extraPrice;
        nextSizeName = size.name;
      }
    } else if (activeSizes.length > 0) {
      lineUnavailable = true;
      unavailableNamesSet.add(found.item.name);
    }

    if (found.item.basePrice !== line.basePrice) {
      priceChanged = true;
    }

    const nextModifiers = line.modifiers.map((m) => {
      const freshMod = modMap.get(m.id);
      if (!freshMod || freshMod.status !== 'AVAILABLE') {
        lineUnavailable = true;
        unavailableNamesSet.add(freshMod?.name ?? m.name);
        return m;
      }
      if (freshMod.price !== m.price) {
        priceChanged = true;
      }
      return { id: freshMod.id, name: freshMod.name, price: freshMod.price };
    });

    if (lineUnavailable) {
      unavailableLineIds.push(line.draftLineId);
    }

    return {
      ...line,
      name: found.item.name,
      code: found.item.code,
      basePrice: found.item.basePrice,
      sizeName: nextSizeName,
      sizeExtraPrice: nextSizeExtra,
      modifiers: nextModifiers,
    };
  });

  const newSubtotal = calculateProvisionalSubtotal(synced);
  if (previousSubtotal !== newSubtotal) {
    priceChanged = true;
  }

  return {
    items: synced,
    unavailableLineIds,
    unavailableNames: [...unavailableNamesSet],
    priceChanged,
    previousSubtotal,
    newSubtotal,
  };
}

export interface PaymentValidationResult {
  valid: boolean;
  allocated: number;
  remaining: number;
  cashChange: number;
  errors: string[];
  payload: PaymentInput[];
}

export function validatePaymentDrafts(
  total: number,
  rows: readonly PaymentDraftRow[],
  hasVietQrConfig: boolean,
): PaymentValidationResult {
  const errors: string[] = [];

  if (!Number.isSafeInteger(total) || total < 0 || total > MAX_VND) {
    return {
      valid: false,
      allocated: 0,
      remaining: 0,
      cashChange: 0,
      errors: ['Tổng tiền thanh toán không hợp lệ.'],
      payload: [],
    };
  }

  if (total === 0) {
    if (rows.length > 0) {
      errors.push('Đơn tổng 0 đ không cần thêm khoản thanh toán.');
    }
    return {
      valid: errors.length === 0,
      allocated: 0,
      remaining: 0,
      cashChange: 0,
      errors,
      payload: [],
    };
  }

  if (rows.length === 0) {
    return {
      valid: false,
      allocated: 0,
      remaining: total,
      cashChange: 0,
      errors: ['Vui lòng chọn ít nhất một phương thức thanh toán.'],
      payload: [],
    };
  }

  const seenMethods = new Set<PaymentMethod>();
  let allocatedBig = 0n;
  let cashChange = 0;
  const payload: PaymentInput[] = [];

  for (const row of rows) {
    if (seenMethods.has(row.method)) {
      errors.push(`Mỗi phương thức thanh toán chỉ được dùng tối đa một lần (${PAYMENT_METHOD_LABELS[row.method]}).`);
      continue;
    }
    seenMethods.add(row.method);

    if (!Number.isSafeInteger(row.amount) || row.amount <= 0 || row.amount > MAX_VND) {
      errors.push(`Số tiền ${PAYMENT_METHOD_LABELS[row.method]} phải là số nguyên lớn hơn 0 đ.`);
    } else {
      allocatedBig += BigInt(row.amount);
    }

    if (row.method === 'CASH') {
      const received = row.receivedAmount;
      if (
        received === undefined ||
        !Number.isSafeInteger(received) ||
        received < 0 ||
        received > MAX_VND
      ) {
        errors.push('Vui lòng nhập số tiền khách đưa hợp lệ cho khoản Tiền mặt.');
      } else if (received < row.amount) {
        errors.push('Tiền khách đưa phải lớn hơn hoặc bằng số tiền mặt cần thu.');
      } else {
        cashChange = received - row.amount;
        payload.push({
          method: 'CASH',
          amount: row.amount,
          receivedAmount: received,
        });
      }
    } else if (row.method === 'VIETQR') {
      if (!hasVietQrConfig) {
        errors.push('Chưa cấu hình tài khoản ngân hàng VietQR cho quán. Vui lòng chọn Tiền mặt hoặc Thẻ.');
      } else {
        payload.push({
          method: 'VIETQR',
          amount: row.amount,
        });
      }
    } else if (row.method === 'CARD') {
      const ref = (row.reference ?? '').trim();
      if (!ref) {
        errors.push('Vui lòng nhập mã tham chiếu / số hóa đơn máy POS thẻ.');
      } else if (ref.length > MAX_CARD_REF_LENGTH || ref.includes('\0')) {
        errors.push(`Mã tham chiếu thẻ tối đa ${MAX_CARD_REF_LENGTH} ký tự hợp lệ.`);
      } else {
        payload.push({
          method: 'CARD',
          amount: row.amount,
          reference: ref,
        });
      }
    }
  }

  const allocatedNum = checkedProvisionalMoney(allocatedBig);
  if (allocatedNum === null) {
    errors.push('Tổng các khoản thanh toán vượt quá giới hạn cho phép.');
    return {
      valid: false,
      allocated: MAX_VND,
      remaining: total - MAX_VND,
      cashChange,
      errors,
      payload: [],
    };
  }

  const remaining = total - allocatedNum;
  if (remaining > 0) {
    errors.push(`Còn thiếu ${formatVnd(remaining)} so với tổng đơn.`);
  } else if (remaining < 0) {
    errors.push(`Tổng các khoản vượt quá tổng đơn ${formatVnd(Math.abs(remaining))}.`);
  }

  return {
    valid: errors.length === 0 && payload.length === rows.length,
    allocated: allocatedNum,
    remaining,
    cashChange,
    errors,
    payload: errors.length === 0 ? payload : [],
  };
}

export function getSuggestedAmountForAddedRow(
  total: number,
  existingRows: readonly PaymentDraftRow[],
): number {
  const allocated = existingRows.reduce((s, r) => s + (Number.isSafeInteger(r.amount) && r.amount > 0 ? r.amount : 0), 0);
  const remaining = total - allocated;
  return remaining > 0 ? remaining : 0;
}

export function formatVnd(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.trunc(amount) : 0;
  const sign = safe < 0 ? '-' : '';
  const digits = String(Math.abs(safe)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${sign}${digits} đ`;
}

export function formatSignedVnd(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.trunc(amount) : 0;
  if (safe > 0) return `+${formatVnd(safe)}`;
  return formatVnd(safe);
}

export function parseVndDigits(raw: string): number | null {
  const cleaned = raw.replace(/[.\s,]/g, '').trim();
  if (!cleaned) return null;
  if (!/^\d+$/.test(cleaned)) return null;
  const val = Number(cleaned);
  if (!Number.isSafeInteger(val) || val < 0 || val > MAX_VND) return null;
  return val;
}

export function formatDateTimeVn(iso: string | null | undefined): string {
  if (!iso) return '—';
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return '—';
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Ho_Chi_Minh',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(new Date(ms));
  const map = new Map(parts.map((p) => [p.type, p.value]));
  return `${map.get('day') ?? '01'}/${map.get('month') ?? '01'}/${map.get('year') ?? '2026'} ${map.get('hour') ?? '00'}:${map.get('minute') ?? '00'}`;
}

export function formatTimeHmVn(iso: string | null | undefined): string {
  if (!iso) return '—';
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return '—';
  return new Intl.DateTimeFormat('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(new Date(ms));
}

export function getTodayVnIsoDate(now: Date = new Date()): string {
  return new Date(now.getTime() + 7 * 3600000).toISOString().slice(0, 10);
}

export function normalizeSearchText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'd')
    .toLowerCase()
    .trim();
}

export function getActiveSizes(item: ItemDto): SizeDto[] {
  return item.sizes.filter((s) => s.status === 'ACTIVE');
}

export function findTableInFloor(
  floor: FloorDto,
  tableId: string | null | undefined,
): { areaName: string; table: FloorTable } | null {
  if (!tableId) return null;
  for (const area of floor.areas) {
    for (const table of area.tables) {
      if (table.id === tableId) {
        return { areaName: area.name, table };
      }
    }
  }
  return null;
}

export function getEmptyActiveTables(floor: FloorDto): { areaId: string; areaName: string; table: FloorTable }[] {
  const result: { areaId: string; areaName: string; table: FloorTable }[] = [];
  for (const area of floor.areas) {
    if (!area.active) continue;
    for (const table of area.tables) {
      if (table.active && table.status === 'EMPTY') {
        result.push({ areaId: area.id, areaName: area.name, table });
      }
    }
  }
  return result;
}

// === User-scoped sessionStorage draft helpers ===

const DRAFT_STORAGE_PREFIX = 'cafe-pos:draft:v1:';

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
  readonly length: number;
  key(index: number): string | null;
}

export function getDraftStorageKey(userId: string): string {
  return `${DRAFT_STORAGE_PREFIX}${userId}`;
}

export function clearOtherUsersDrafts(storage: StorageLike, currentUserId: string): void {
  const ownKey = getDraftStorageKey(currentUserId);
  const toRemove: string[] = [];
  for (let i = 0; i < storage.length; i++) {
    const k = storage.key(i);
    if (k && k.startsWith(DRAFT_STORAGE_PREFIX) && k !== ownKey) {
      toRemove.push(k);
    }
  }
  for (const k of toRemove) {
    storage.removeItem(k);
  }
}

export function clearAllPosDrafts(storage: StorageLike): void {
  const toRemove: string[] = [];
  for (let i = 0; i < storage.length; i++) {
    const k = storage.key(i);
    if (k && k.startsWith(DRAFT_STORAGE_PREFIX)) {
      toRemove.push(k);
    }
  }
  for (const k of toRemove) {
    storage.removeItem(k);
  }
}

function stripPinKeysDeep<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((entry) => stripPinKeysDeep(entry)) as unknown as T;
  }
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (k.toLowerCase() === 'pin') continue;
      out[k] = stripPinKeysDeep(v);
    }
    return out as T;
  }
  return value;
}

function sanitizeDraftDiscount(raw: unknown): PosDraftDiscount | null {
  if (!raw || typeof raw !== 'object') return null;
  const d = raw as Partial<PosDraftDiscount>;
  if (
    (d.type === 'PERCENT' || d.type === 'AMOUNT') &&
    typeof d.value === 'number' &&
    Number.isSafeInteger(d.value) &&
    d.value > 0 &&
    typeof d.reason === 'string' &&
    d.reason.trim().length > 0
  ) {
    return { type: d.type, value: d.value, reason: d.reason };
  }
  return null;
}

/**
 * BUG-040: Persists the sanitized draft (never containing PIN) and reads it back
 * to verify storage actually succeeded. Returns `true` only when read-back matches.
 */
export function savePosDraft(storage: StorageLike, draft: PosPersistedDraft): boolean {
  try {
    const key = getDraftStorageKey(draft.userId);
    const sanitized = stripPinKeysDeep(draft);
    const serialized = JSON.stringify(sanitized);
    storage.setItem(key, serialized);
    return storage.getItem(key) === serialized;
  } catch {
    return false;
  }
}

export function loadPosDraft(storage: StorageLike, userId: string): PosPersistedDraft | null {
  try {
    const raw = storage.getItem(getDraftStorageKey(userId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PosPersistedDraft> | null;
    if (!parsed || parsed.version !== 1 || parsed.userId !== userId || !Array.isArray(parsed.items)) {
      storage.removeItem(getDraftStorageKey(userId));
      return null;
    }
    // If the page reloaded while a request was in flight, treat outcome as uncertain so user retries with the same key.
    let pending: PendingSubmission | null = parsed.pendingSubmission
      ? stripPinKeysDeep(parsed.pendingSubmission)
      : null;
    if (pending && pending.status === 'submitting') {
      pending = { ...pending, status: 'uncertain' };
    }
    const cleanDiscount = sanitizeDraftDiscount(parsed.draftDiscount);
    return {
      version: 1,
      userId,
      orderId: typeof parsed.orderId === 'string' ? parsed.orderId : null,
      serviceType: parsed.serviceType === 'DINE_IN' ? 'DINE_IN' : 'TAKEAWAY',
      paymentMode: parsed.paymentMode === 'PAY_LATER' ? 'PAY_LATER' : 'PAY_FIRST',
      tableId: typeof parsed.tableId === 'string' ? parsed.tableId : null,
      items: parsed.items,
      draftStartedAt: typeof parsed.draftStartedAt === 'string' ? parsed.draftStartedAt : null,
      orderCode: typeof parsed.orderCode === 'string' ? parsed.orderCode : null,
      reserveCodeKey: typeof parsed.reserveCodeKey === 'string' ? parsed.reserveCodeKey : null,
      ...(cleanDiscount ? { draftDiscount: cleanDiscount } : {}),
      pendingSubmission: pending,
    };
  } catch {
    storage.removeItem(getDraftStorageKey(userId));
    return null;
  }
}

export function removePosDraft(storage: StorageLike, userId: string): void {
  try {
    storage.removeItem(getDraftStorageKey(userId));
  } catch {
    // ignore
  }
}

// === Error mapping for SCR-03 & API-20..31, API-50..51 ===

export function mapPosError(
  status: number,
  body: PosApiErrorBody | null,
  fallback = 'Thao tác không thành công. Vui lòng thử lại.',
): MappedPosError {
  const code = body?.error?.code ?? '';
  const serverMessage = body?.error?.message?.trim();
  const names = Array.isArray(body?.error?.details?.names)
    ? body.error.details.names.filter((n): n is string => typeof n === 'string' && n.trim().length > 0)
    : [];

  const base: MappedPosError = {
    code: code || (status ? `HTTP_${status}` : 'UNKNOWN_ERROR'),
    message: serverMessage || fallback,
    unavailableNames: [],
    shouldReloadCatalog: false,
    shouldReloadFloor: false,
    shouldReloadOrder: false,
    shouldReloadShift: false,
    clearReservedCode: false,
  };

  if (code === 'PIN_INVALID') {
    const remaining = body?.error?.details?.remainingAttempts;
    return {
      ...base,
      code: 'PIN_INVALID',
      message:
        typeof remaining === 'number'
          ? `Mã PIN không đúng. Còn ${remaining} lần thử.`
          : 'Mã PIN không đúng. Vui lòng kiểm tra và nhập lại.',
    };
  }
  if (code === 'PIN_LOCKED' || status === 429) {
    const secs = body?.error?.details?.remainingSeconds;
    return {
      ...base,
      code: code || 'PIN_LOCKED',
      message:
        typeof secs === 'number' && secs > 0
          ? `Xác thực PIN đang bị khóa 5 phút do nhập sai 5 lần. Thử lại sau ${secs} giây.`
          : serverMessage || 'Xác thực PIN đang bị khóa tạm thời. Vui lòng đợi hết thời gian khóa.',
    };
  }
  if (code === 'APPROVAL_REQUIRED') {
    return {
      ...base,
      code: 'APPROVAL_REQUIRED',
      message: 'Thao tác này cần mã PIN duyệt của Quản lý hoặc Chủ quán.',
    };
  }
  if (code === 'APPROVER_ROLE_INSUFFICIENT') {
    return {
      ...base,
      code: 'APPROVER_ROLE_INSUFFICIENT',
      message: 'Mức giảm giá trên 20% bắt buộc dùng mã PIN của Chủ quán.',
    };
  }
  if (code === 'APPROVER_LOCKED_OR_NO_PIN' || code === 'APPROVER_NOT_FOUND') {
    return {
      ...base,
      code,
      message: 'Người duyệt không hợp lệ, đã bị khóa hoặc chưa được cài mã PIN 6 số.',
    };
  }
  if (code === 'SPLIT_INVALID') {
    return {
      ...base,
      code: 'SPLIT_INVALID',
      message:
        'Cần giữ lại ít nhất 1 món ở bàn cũ khi tách bàn. Nếu muốn đổi hết món, hãy dùng Chuyển bàn.',
      shouldReloadOrder: true,
    };
  }
  if (code === 'ITEM_ALREADY_VOIDED') {
    return {
      ...base,
      code: 'ITEM_ALREADY_VOIDED',
      message: 'Món này đã được hủy trước đó. Hệ thống đang tải lại đơn mới nhất.',
      shouldReloadOrder: true,
      shouldReloadFloor: true,
    };
  }
  if (status === 401 || code === 'AUTH_REQUIRED' || code === 'SESSION_INVALID') {
    return {
      ...base,
      code: code || 'AUTH_REQUIRED',
      message: 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.',
    };
  }
  if (status === 403 || code === 'FORBIDDEN') {
    return {
      ...base,
      code: 'FORBIDDEN',
      message: serverMessage || 'Bạn không có quyền thực hiện thao tác này.',
    };
  }
  if (status === 404 || code === 'NOT_FOUND') {
    return {
      ...base,
      code: 'NOT_FOUND',
      message: serverMessage || 'Không tìm thấy đơn hàng hoặc bàn yêu cầu. Dữ liệu sẽ được làm mới.',
      shouldReloadFloor: true,
      shouldReloadOrder: true,
    };
  }
  if (code === 'SHIFT_REQUIRED') {
    return {
      ...base,
      code: 'SHIFT_REQUIRED',
      message: 'Chưa có ca làm việc đang mở. Vui lòng mở ca trước khi tạo đơn hoặc thu tiền.',
      shouldReloadShift: true,
    };
  }
  if (code === 'SHIFT_ALREADY_OPEN') {
    return {
      ...base,
      code: 'SHIFT_ALREADY_OPEN',
      message: 'Hiện đã có ca làm việc đang mở. Hệ thống đã tải lại thông tin ca.',
      shouldReloadShift: true,
    };
  }
  if (code === 'EXPLANATION_REQUIRED') {
    return {
      ...base,
      code: 'EXPLANATION_REQUIRED',
      message:
        'Ca trước có chênh lệch trên 10.000 đ chưa giải trình. Cần hoàn tất giải trình trước khi mở ca mới.',
      shouldReloadShift: true,
    };
  }
  if (code === 'TABLE_OCCUPIED') {
    return {
      ...base,
      code: 'TABLE_OCCUPIED',
      message: 'Bàn vừa chọn đang có khách. Vui lòng chọn bàn trống khác.',
      shouldReloadFloor: true,
    };
  }
  if (code === 'TABLE_INACTIVE') {
    return {
      ...base,
      code: 'TABLE_INACTIVE',
      message: 'Bàn này hiện tạm ngưng phục vụ. Vui lòng chọn bàn khác.',
      shouldReloadFloor: true,
    };
  }
  if (code === 'ITEM_UNAVAILABLE') {
    const suffix = names.length > 0 ? `: ${names.join(', ')}` : '';
    return {
      ...base,
      code: 'ITEM_UNAVAILABLE',
      message: `Món hoặc topping sau vừa hết hàng hoặc ngừng bán${suffix}. Vui lòng bỏ hoặc đổi món.`,
      unavailableNames: names,
      shouldReloadCatalog: true,
    };
  }
  if (code === 'PAYMENT_MISMATCH') {
    return {
      ...base,
      code: 'PAYMENT_MISMATCH',
      message:
        'Số tiền thanh toán chưa khớp tổng đơn máy chủ (hoặc giá thực đơn vừa cập nhật). Hệ thống đang tải lại thực đơn để bạn kiểm tra lại.',
      shouldReloadCatalog: true,
      shouldReloadOrder: true,
    };
  }
  if (code === 'ORDER_NOT_OPEN') {
    return {
      ...base,
      code: 'ORDER_NOT_OPEN',
      message: 'Đơn hàng này đã thanh toán, đã hủy hoặc đã gộp. Không thể thao tác tiếp.',
      shouldReloadOrder: true,
      shouldReloadFloor: true,
    };
  }
  if (code === 'ORDER_VERSION_CONFLICT') {
    return {
      ...base,
      code: 'ORDER_VERSION_CONFLICT',
      message:
        'Đơn hàng vừa được cập nhật ở thiết bị khác. Hệ thống đã tải bản mới nhất — vui lòng kiểm tra lại trước khi thao tác tiếp.',
      shouldReloadOrder: true,
      shouldReloadFloor: true,
    };
  }
  if (code === 'ORDER_CODE_INVALID') {
    return {
      ...base,
      code: 'ORDER_CODE_INVALID',
      message: 'Mã đơn VietQR đã dùng hoặc hết hiệu lực. Vui lòng lấy mã mới và kiểm tra giao dịch trước khi thu.',
      clearReservedCode: true,
    };
  }
  if (code === 'IDEMPOTENCY_CONFLICT') {
    return {
      ...base,
      code: 'IDEMPOTENCY_CONFLICT',
      message: 'Thao tác trước đang xung đột dữ liệu. Hệ thống đã làm mới — vui lòng kiểm tra lại đơn.',
      shouldReloadOrder: true,
      shouldReloadFloor: true,
    };
  }
  if (status === 400 || code === 'VALIDATION_ERROR') {
    return {
      ...base,
      code: 'VALIDATION_ERROR',
      message: serverMessage || 'Thông tin nhập chưa hợp lệ. Vui lòng kiểm tra lại.',
    };
  }
  return base;
}
