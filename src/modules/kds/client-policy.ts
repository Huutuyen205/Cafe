import type { KdsItem, KdsTicket } from './schemas';

export const KDS_POLL_INTERVAL_MS = 1500;
export const KDS_WARNING_SECONDS = 5 * 60;
export const KDS_DANGER_SECONDS = 10 * 60;
export const KDS_VOID_VISIBLE_MS = 10 * 60 * 1000;
export const KDS_MAX_BATCH_SIZE = 50;
export const KDS_ACTION_COOLDOWN_MS = 600;
export const SSE_RECONNECT_DELAYS_MS = [4000, 8000, 15000, 30000] as const;

export type KdsUrgencyLevel = 'normal' | 'warning' | 'danger';

export type KdsItemAction = {
  nextStatus: 'IN_PROGRESS' | 'DONE';
  label: string;
};

export type KdsTicketBatchAction = {
  nextStatus: 'IN_PROGRESS' | 'DONE';
  label: string;
  itemIds: string[];
};

export function ticketKey(ticket: Pick<KdsTicket, 'orderId' | 'batchNo'>): string {
  return `${ticket.orderId}:${ticket.batchNo}`;
}

export function computeClockOffsetMs(serverTimeIso: string, localNowMs: number): number {
  const serverMs = Date.parse(serverTimeIso);
  if (!Number.isFinite(serverMs) || !Number.isFinite(localNowMs)) return 0;
  return serverMs - localNowMs;
}

export function getServerNowMs(localNowMs: number, clockOffsetMs: number): number {
  return localNowMs + (Number.isFinite(clockOffsetMs) ? clockOffsetMs : 0);
}

export function getElapsedSeconds(sentAtIso: string, serverNowMs: number): number {
  const sentMs = Date.parse(sentAtIso);
  if (!Number.isFinite(sentMs) || !Number.isFinite(serverNowMs)) return 0;
  return Math.max(0, Math.floor((serverNowMs - sentMs) / 1000));
}

export function formatElapsedMmSs(elapsedSeconds: number): string {
  const safe = Number.isFinite(elapsedSeconds) ? Math.max(0, Math.floor(elapsedSeconds)) : 0;
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;
  const mm = String(minutes).padStart(2, '0');
  const ss = String(seconds).padStart(2, '0');
  return hours > 0 ? `${hours}:${mm}:${ss}` : `${mm}:${ss}`;
}

export function getTicketUrgency(elapsedSeconds: number): KdsUrgencyLevel {
  if (!Number.isFinite(elapsedSeconds) || elapsedSeconds < KDS_WARNING_SECONDS) {
    return 'normal';
  }
  if (elapsedSeconds < KDS_DANGER_SECONDS) {
    return 'warning';
  }
  return 'danger';
}

export function isVoidedItemExpired(voidedAtIso: string | null, serverNowMs: number): boolean {
  if (!voidedAtIso) return false;
  const voidedMs = Date.parse(voidedAtIso);
  if (!Number.isFinite(voidedMs) || !Number.isFinite(serverNowMs)) return false;
  return serverNowMs - voidedMs >= KDS_VOID_VISIBLE_MS;
}

export function getVisibleKdsTickets(
  tickets: readonly KdsTicket[],
  serverNowMs: number,
): KdsTicket[] {
  const visible: KdsTicket[] = [];
  for (const ticket of tickets) {
    const items = ticket.items.filter(
      (item) => item.status !== 'VOIDED' || !isVoidedItemExpired(item.voidedAt, serverNowMs),
    );
    const hasRelevantItem = items.some(
      (item) => item.status === 'QUEUED' || item.status === 'IN_PROGRESS' || item.status === 'VOIDED',
    );
    if (hasRelevantItem) {
      visible.push({ ...ticket, items });
    }
  }
  return visible;
}

/**
 * Returns milliseconds until the earliest non-expired VOIDED item crosses the 10-minute mark,
 * or null if no voided item is currently awaiting expiration.
 */
export function getNextVoidExpiryDelayMs(
  tickets: readonly KdsTicket[],
  serverNowMs: number,
): number | null {
  let minDelay: number | null = null;
  for (const ticket of tickets) {
    for (const item of ticket.items) {
      if (item.status !== 'VOIDED' || !item.voidedAt) continue;
      const voidedMs = Date.parse(item.voidedAt);
      if (!Number.isFinite(voidedMs)) continue;
      const remaining = voidedMs + KDS_VOID_VISIBLE_MS - serverNowMs;
      if (remaining <= 0) return 0;
      if (minDelay === null || remaining < minDelay) {
        minDelay = remaining;
      }
    }
  }
  return minDelay;
}

export function getNextItemAction(status: KdsItem['status']): KdsItemAction | null {
  if (status === 'QUEUED') {
    return { nextStatus: 'IN_PROGRESS', label: 'Bắt đầu' };
  }
  if (status === 'IN_PROGRESS') {
    return { nextStatus: 'DONE', label: 'Xong' };
  }
  return null;
}

/**
 * One-tap ticket button rule:
 * - While any item is QUEUED, "Làm cả phiếu" sends ONLY QUEUED items -> IN_PROGRESS.
 * - Once no item is QUEUED, if any item is IN_PROGRESS, "Xong cả phiếu" sends ONLY IN_PROGRESS -> DONE.
 * - Never executes two steps in one tap.
 */
export function getTicketBatchAction(items: readonly KdsItem[]): KdsTicketBatchAction | null {
  const queuedIds: string[] = [];
  const inProgressIds: string[] = [];
  for (const item of items) {
    if (item.status === 'QUEUED') queuedIds.push(item.id);
    else if (item.status === 'IN_PROGRESS') inProgressIds.push(item.id);
  }
  if (queuedIds.length > 0) {
    return {
      nextStatus: 'IN_PROGRESS',
      label: `Làm cả phiếu (${queuedIds.length})`,
      itemIds: queuedIds,
    };
  }
  if (inProgressIds.length > 0) {
    return {
      nextStatus: 'DONE',
      label: `Xong cả phiếu (${inProgressIds.length})`,
      itemIds: inProgressIds,
    };
  }
  return null;
}

export function chunkItemIds(
  itemIds: readonly string[],
  maxSize = KDS_MAX_BATCH_SIZE,
): string[][] {
  const safeMax = Math.max(1, Math.floor(maxSize));
  const unique: string[] = [];
  const seen = new Set<string>();
  for (const id of itemIds) {
    if (!id || seen.has(id)) continue;
    seen.add(id);
    unique.push(id);
  }
  const chunks: string[][] = [];
  for (let i = 0; i < unique.length; i += safeMax) {
    chunks.push(unique.slice(i, i + safeMax));
  }
  return chunks;
}

export function collectUnackedItemIds(
  tickets: readonly KdsTicket[],
  excludedIds?: ReadonlySet<string>,
): string[] {
  const ids: string[] = [];
  const seen = new Set<string>();
  for (const ticket of tickets) {
    for (const item of ticket.items) {
      if (item.acked || item.status === 'VOIDED') continue;
      if (excludedIds?.has(item.id) || seen.has(item.id)) continue;
      seen.add(item.id);
      ids.push(item.id);
    }
  }
  return ids;
}

export function findNewActiveTicketKeys(
  previousKeys: ReadonlySet<string>,
  nextTickets: readonly KdsTicket[],
  isInitialLoad: boolean,
): string[] {
  if (isInitialLoad) return [];
  const added: string[] = [];
  for (const ticket of nextTickets) {
    const hasActive = ticket.items.some(
      (item) => item.status === 'QUEUED' || item.status === 'IN_PROGRESS',
    );
    if (!hasActive) continue;
    const key = ticketKey(ticket);
    if (!previousKeys.has(key)) {
      added.push(key);
    }
  }
  return added;
}

export function countKdsQueueStats(tickets: readonly KdsTicket[]): {
  ticketCount: number;
  activeTicketCount: number;
  activeItemQty: number;
  queuedItemQty: number;
  inProgressItemQty: number;
  voidedLineCount: number;
} {
  let activeTicketCount = 0;
  let queuedItemQty = 0;
  let inProgressItemQty = 0;
  let voidedLineCount = 0;

  for (const ticket of tickets) {
    let hasActive = false;
    for (const item of ticket.items) {
      if (item.status === 'QUEUED') {
        hasActive = true;
        queuedItemQty += item.quantity;
      } else if (item.status === 'IN_PROGRESS') {
        hasActive = true;
        inProgressItemQty += item.quantity;
      } else if (item.status === 'VOIDED') {
        voidedLineCount += 1;
      }
    }
    if (hasActive) activeTicketCount += 1;
  }

  return {
    ticketCount: tickets.length,
    activeTicketCount,
    activeItemQty: queuedItemQty + inProgressItemQty,
    queuedItemQty,
    inProgressItemQty,
    voidedLineCount,
  };
}

export function getSseReconnectDelayMs(attempt: number): number {
  const safeIndex = Math.max(
    0,
    Math.min(SSE_RECONNECT_DELAYS_MS.length - 1, Math.floor(attempt)),
  );
  return SSE_RECONNECT_DELAYS_MS[safeIndex]!;
}

export interface CoalescedReloader {
  trigger: () => void;
  triggerImmediate: () => void;
  dispose: () => void;
}

export interface CoalescedReloaderOptions {
  run: () => Promise<void> | void;
  debounceMs?: number;
  setTimer?: (fn: () => void, ms: number) => unknown;
  clearTimer?: (handle: unknown) => void;
}

/**
 * Pure coalescing reloader (Rule 2):
 * - Collapses bursts of rapid events within debounceMs into a single reload call.
 * - If one or more events arrive while a reload is in flight, runs exactly ONE follow-up reload after it finishes.
 */
export function createCoalescedReloader(options: CoalescedReloaderOptions): CoalescedReloader {
  const debounceMs = Math.max(0, options.debounceMs ?? 80);
  const setTimer = options.setTimer ?? ((fn, ms) => globalThis.setTimeout(fn, ms));
  const clearTimer =
    options.clearTimer ?? ((handle) => globalThis.clearTimeout(handle as ReturnType<typeof setTimeout>));

  let disposed = false;
  let running = false;
  let pendingAfterRun = false;
  let timerHandle: unknown = null;

  const cancelTimer = () => {
    if (timerHandle !== null) {
      clearTimer(timerHandle);
      timerHandle = null;
    }
  };

  const execute = async () => {
    if (disposed) return;
    if (running) {
      pendingAfterRun = true;
      return;
    }
    running = true;
    try {
      await options.run();
    } finally {
      running = false;
      if (!disposed && pendingAfterRun) {
        pendingAfterRun = false;
        void execute();
      }
    }
  };

  const trigger = () => {
    if (disposed) return;
    if (running) {
      pendingAfterRun = true;
      return;
    }
    if (timerHandle !== null) return;
    if (debounceMs === 0) {
      void execute();
      return;
    }
    timerHandle = setTimer(() => {
      timerHandle = null;
      void execute();
    }, debounceMs);
  };

  const triggerImmediate = () => {
    if (disposed) return;
    cancelTimer();
    if (running) {
      pendingAfterRun = true;
      return;
    }
    void execute();
  };

  const dispose = () => {
    disposed = true;
    pendingAfterRun = false;
    cancelTimer();
  };

  return { trigger, triggerImmediate, dispose };
}

export function formatShortOrderCode(code: string): string {
  const parts = code.split('-');
  const tail = parts.at(-1);
  return tail && /^\d+$/.test(tail) ? `#${tail}` : code;
}

export type KdsAdvanceKind = 'item' | 'ticket';

export interface KdsAdvanceAcquireInput {
  kind: KdsAdvanceKind;
  ticketKey: string;
  itemIds: readonly string[];
  lockKey: string;
  nowMs: number;
}

export interface KdsAdvanceToken {
  kind: KdsAdvanceKind;
  ticketKey: string;
  itemIds: string[];
  lockKey: string;
}

export interface KdsAdvanceGuard {
  tryAcquire: (input: KdsAdvanceAcquireInput) => KdsAdvanceToken | null;
  release: (
    token: KdsAdvanceToken,
    nowMs: number,
  ) => void;
  reset: () => void;
}

/**
 * Pure synchronous lock & post-transition cooldown guard (BUG-049):
 * - Prevents same-render double-taps via synchronous ref state.
 * - Mutually blocks item and whole-ticket actions on the same ticket.
 * - Enforces a 600ms cooldown after a successful server reload changes the button action.
 */
export function createKdsAdvanceGuard(cooldownMs = KDS_ACTION_COOLDOWN_MS): KdsAdvanceGuard {
  const activeLockKeys = new Set<string>();
  const activeTicketLocks = new Set<string>();
  const activeItemLocks = new Map<string, string>(); // itemId -> ticketKey
  const cooldownUntilByItem = new Map<string, number>();
  const cooldownUntilByTicket = new Map<string, number>();

  const tryAcquire = (input: KdsAdvanceAcquireInput): KdsAdvanceToken | null => {
    const { kind, ticketKey: tkKey, itemIds, lockKey, nowMs } = input;
    const uniqueIds = Array.from(new Set(itemIds.filter(Boolean)));
    if (uniqueIds.length === 0) return null;

    if (activeLockKeys.has(lockKey)) return null;
    if (activeTicketLocks.has(tkKey)) return null;
    if ((cooldownUntilByTicket.get(tkKey) ?? 0) > nowMs) return null;

    if (kind === 'ticket') {
      for (const [, ownerTicket] of activeItemLocks) {
        if (ownerTicket === tkKey) return null;
      }
      for (const id of uniqueIds) {
        if (activeItemLocks.has(id)) return null;
        if ((cooldownUntilByItem.get(id) ?? 0) > nowMs) return null;
      }
      activeLockKeys.add(lockKey);
      activeTicketLocks.add(tkKey);
      return { kind, ticketKey: tkKey, itemIds: uniqueIds, lockKey };
    }

    for (const id of uniqueIds) {
      if (activeItemLocks.has(id)) return null;
      if ((cooldownUntilByItem.get(id) ?? 0) > nowMs) return null;
    }
    activeLockKeys.add(lockKey);
    for (const id of uniqueIds) {
      activeItemLocks.set(id, tkKey);
    }
    return { kind, ticketKey: tkKey, itemIds: uniqueIds, lockKey };
  };

  const release = (
    token: KdsAdvanceToken,
    nowMs: number,
  ): void => {
    activeLockKeys.delete(token.lockKey);
    if (token.kind === 'ticket') {
      activeTicketLocks.delete(token.ticketKey);
    } else {
      for (const id of token.itemIds) {
        activeItemLocks.delete(id);
      }
    }
    if (cooldownMs > 0) {
      const until = nowMs + cooldownMs;
      if (token.kind === 'ticket') {
        cooldownUntilByTicket.set(token.ticketKey, until);
      }
      for (const id of token.itemIds) {
        cooldownUntilByItem.set(id, until);
      }
    }
  };

  const reset = (): void => {
    activeLockKeys.clear();
    activeTicketLocks.clear();
    activeItemLocks.clear();
    cooldownUntilByItem.clear();
    cooldownUntilByTicket.clear();
  };

  return { tryAcquire, release, reset };
}

export interface OutOfStockPollState {
  open: boolean;
  sseOpen: boolean;
  visible: boolean;
  online: boolean;
  busyCount: number;
  loading: boolean;
}

export function shouldPollOutOfStockDrawer(state: OutOfStockPollState): boolean {
  return (
    state.open &&
    !state.sseOpen &&
    state.visible &&
    state.online &&
    state.busyCount === 0 &&
    !state.loading
  );
}

export function getKdsConnectionAnnouncement(
  hasNetworkError: boolean,
  sseStatus: 'connecting' | 'open' | 'fallback' | 'closed',
): string {
  if (hasNetworkError) {
    return 'Mất kết nối máy chủ KDS, đang giữ hàng đợi hiện tại và tự thử lại.';
  }
  if (sseStatus === 'open') {
    return 'KDS Trực tuyến, đồng bộ dự phòng mỗi 1,5 giây.';
  }
  return 'KDS đang đồng bộ định kỳ mỗi 1,5 giây.';
}

// === BUG-062: Pure newly-voided item detector ===

export interface KdsVoidAlertItem {
  itemId: string;
  ticketKey: string;
  orderId: string;
  orderCode: string;
  serviceType: KdsTicket['serviceType'];
  tableName: string | null;
  itemName: string;
  sizeName: string | null;
  quantity: number;
  wasInProgress: boolean;
  voidedAt: string | null;
}

export function snapshotItemStatuses(
  tickets: readonly KdsTicket[],
): Map<string, KdsItem['status']> {
  const map = new Map<string, KdsItem['status']>();
  for (const ticket of tickets) {
    for (const item of ticket.items) {
      map.set(item.id, item.status);
    }
  }
  return map;
}

export function collectVoidedItemIds(tickets: readonly KdsTicket[]): Set<string> {
  const ids = new Set<string>();
  for (const ticket of tickets) {
    for (const item of ticket.items) {
      if (item.status === 'VOIDED') {
        ids.add(item.id);
      }
    }
  }
  return ids;
}

/**
 * Pure detector for newly voided KDS items (BUG-062):
 * - Initial load / page reload (`isInitialLoad = true`) NEVER re-alerts existing voided items.
 * - Items already in `notifiedVoidIds` or previously seen as `VOIDED` NEVER alert again
 *   (dedupes SSE + polling overlaps and avoids false alerts on merge/transfer/split).
 * - Already-expired voided items (`>= 10 min`) are ignored.
 * - Marks `wasInProgress = true` when the item was previously in `IN_PROGRESS` state.
 */
export function detectNewlyVoidedItems(params: {
  previousItemStatuses: ReadonlyMap<string, KdsItem['status']>;
  notifiedVoidIds: ReadonlySet<string>;
  nextTickets: readonly KdsTicket[];
  serverNowMs: number;
  isInitialLoad: boolean;
}): KdsVoidAlertItem[] {
  if (params.isInitialLoad) return [];
  const newlyVoided: KdsVoidAlertItem[] = [];
  const seenInBatch = new Set<string>();

  for (const ticket of params.nextTickets) {
    const tkKey = ticketKey(ticket);
    for (const item of ticket.items) {
      if (item.status !== 'VOIDED') continue;
      if (seenInBatch.has(item.id) || params.notifiedVoidIds.has(item.id)) continue;
      if (isVoidedItemExpired(item.voidedAt, params.serverNowMs)) continue;
      if (params.previousItemStatuses.get(item.id) === 'VOIDED') continue;

      seenInBatch.add(item.id);
      newlyVoided.push({
        itemId: item.id,
        ticketKey: tkKey,
        orderId: ticket.orderId,
        orderCode: ticket.orderCode,
        serviceType: ticket.serviceType,
        tableName: ticket.tableName,
        itemName: item.name,
        sizeName: item.sizeName,
        quantity: item.quantity,
        wasInProgress: params.previousItemStatuses.get(item.id) === 'IN_PROGRESS',
        voidedAt: item.voidedAt,
      });
    }
  }
  return newlyVoided;
}

export function formatKdsVoidLocation(
  alert: Pick<KdsVoidAlertItem, 'serviceType' | 'tableName'>,
): string {
  return alert.serviceType === 'TAKEAWAY' ? 'Mang đi' : `Bàn ${alert.tableName ?? '—'}`;
}

export function formatKdsVoidAnnouncement(items: readonly KdsVoidAlertItem[]): string {
  if (items.length === 0) return '';
  return items
    .map((item) => {
      const loc = formatKdsVoidLocation(item);
      const sizeText = item.sizeName ? ` (${item.sizeName})` : '';
      const phaseText = item.wasInProgress ? 'Món đang pha bị hủy, dừng pha ngay' : 'Món bị hủy';
      return `${phaseText}: ${item.quantity} ${item.itemName}${sizeText}, ${loc}, mã đơn ${item.orderCode}.`;
    })
    .join(' ');
}

// === BUG-063: Off-screen FIFO new ticket tracking & truthful sound state ===

export const KDS_SOUND_PREF_STORAGE_KEY = 'cafe-pos:kds-sound-pref:v1';

export type KdsAudioContextState = 'running' | 'suspended' | 'interrupted' | 'closed' | 'unavailable';
export type KdsSoundStatus = 'off' | 'needs_unlock' | 'on';

export function readKdsSoundPreference(
  storage: { getItem(key: string): string | null } | null,
): boolean {
  if (!storage) return false;
  try {
    return storage.getItem(KDS_SOUND_PREF_STORAGE_KEY) === 'on';
  } catch {
    return false;
  }
}

export function writeKdsSoundPreference(
  storage: { setItem(key: string, value: string): void } | null,
  enabled: boolean,
): boolean {
  if (!storage) return false;
  try {
    storage.setItem(KDS_SOUND_PREF_STORAGE_KEY, enabled ? 'on' : 'off');
    return true;
  } catch {
    return false;
  }
}

/**
 * Truthfully resolves KDS sound UI status (BUG-063):
 * Never claims `'on'` when browser autoplay policy keeps AudioContext suspended or unavailable.
 */
export function resolveKdsSoundStatus(
  wantsSound: boolean,
  audioState: KdsAudioContextState,
): KdsSoundStatus {
  if (!wantsSound) return 'off';
  if (audioState === 'running') return 'on';
  return 'needs_unlock';
}

/**
 * Reconciles off-screen new ticket keys while strictly preserving FIFO queue order (BUG-063).
 * Index 0 of the returned array is always the earliest off-screen new ticket.
 */
export function reconcileOffscreenNewTickets(params: {
  currentUnseenKeys: readonly string[];
  newlyAddedKeys: readonly string[];
  visibleTickets: readonly KdsTicket[];
  visibleInViewportKeys: ReadonlySet<string>;
}): string[] {
  const candidateSet = new Set<string>(params.currentUnseenKeys);
  for (const key of params.newlyAddedKeys) {
    candidateSet.add(key);
  }
  for (const seenKey of params.visibleInViewportKeys) {
    candidateSet.delete(seenKey);
  }
  if (candidateSet.size === 0) return [];

  const ordered: string[] = [];
  for (const ticket of params.visibleTickets) {
    const key = ticketKey(ticket);
    if (!candidateSet.has(key)) continue;
    const hasActive = ticket.items.some(
      (item) => item.status === 'QUEUED' || item.status === 'IN_PROGRESS',
    );
    if (hasActive) {
      ordered.push(key);
    }
  }
  return ordered;
}

// === BUG-064: Void-only ticket countdown clock helpers ===

/**
 * Returns the latest valid `voidedAt` ISO string among voided items in a ticket,
 * so a void-only ticket's clock counts the exact remaining visibility window (10:00 -> 00:00).
 */
export function getLatestVoidedAtIso(items: readonly KdsItem[]): string | null {
  let latestMs = -Infinity;
  let latestIso: string | null = null;
  for (const item of items) {
    if (item.status !== 'VOIDED' || !item.voidedAt) continue;
    const ms = Date.parse(item.voidedAt);
    if (Number.isFinite(ms) && ms > latestMs) {
      latestMs = ms;
      latestIso = item.voidedAt;
    }
  }
  return latestIso;
}

export function getVoidRemainingSeconds(voidedAtIso: string, serverNowMs: number): number {
  const voidedMs = Date.parse(voidedAtIso);
  if (!Number.isFinite(voidedMs) || !Number.isFinite(serverNowMs)) return 0;
  return Math.max(0, Math.ceil((voidedMs + KDS_VOID_VISIBLE_MS - serverNowMs) / 1000));
}
