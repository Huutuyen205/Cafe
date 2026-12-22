import { describe, expect, it, vi } from 'vitest';
import {
  chunkItemIds,
  collectUnackedItemIds,
  collectVoidedItemIds,
  computeClockOffsetMs,
  countKdsQueueStats,
  createCoalescedReloader,
  createKdsAdvanceGuard,
  detectNewlyVoidedItems,
  findNewActiveTicketKeys,
  formatElapsedMmSs,
  formatKdsVoidAnnouncement,
  formatShortOrderCode,
  getElapsedSeconds,
  getKdsConnectionAnnouncement,
  getLatestVoidedAtIso,
  getNextItemAction,
  getNextVoidExpiryDelayMs,
  getServerNowMs,
  getSseReconnectDelayMs,
  getTicketBatchAction,
  getTicketUrgency,
  getVisibleKdsTickets,
  getVoidRemainingSeconds,
  isVoidedItemExpired,
  KDS_ACTION_COOLDOWN_MS,
  KDS_VOID_VISIBLE_MS,
  readKdsSoundPreference,
  reconcileOffscreenNewTickets,
  resolveKdsSoundStatus,
  shouldPollOutOfStockDrawer,
  snapshotItemStatuses,
  ticketKey,
  writeKdsSoundPreference,
} from '@/modules/kds/client-policy';
import type { KdsItem, KdsTicket } from '@/modules/kds/schemas';

function makeItem(overrides: Partial<KdsItem> = {}): KdsItem {
  return {
    id: 'item-1',
    name: 'Cà phê sữa',
    sizeName: 'L',
    modifiers: [],
    quantity: 1,
    note: null,
    status: 'QUEUED',
    voidedAt: null,
    acked: false,
    ...overrides,
  };
}

function makeTicket(overrides: Partial<KdsTicket> = {}): KdsTicket {
  return {
    orderId: 'ord-1',
    orderCode: 'ORD-20261223-0001',
    batchNo: 1,
    serviceType: 'DINE_IN',
    tableName: 'B01',
    sentAt: '2026-12-23T08:00:00.000Z',
    items: [makeItem()],
    ...overrides,
  };
}

describe('KDS clock & urgency thresholds (TC-031)', () => {
  it('computes server clock offset independent of local clock skew', () => {
    const serverIso = '2026-12-23T08:05:00.000Z';
    const skewedLocal = Date.parse('2026-12-23T07:50:00.000Z'); // local clock 15m behind
    const offset = computeClockOffsetMs(serverIso, skewedLocal);
    expect(offset).toBe(15 * 60 * 1000);

    // 10 seconds later locally -> server time advanced 10s
    const serverNow = getServerNowMs(skewedLocal + 10_000, offset);
    expect(serverNow).toBe(Date.parse('2026-12-23T08:05:10.000Z'));
  });

  it('hits exact color urgency boundaries at 4:59, 5:00, 9:59, 10:00', () => {
    const sentAt = '2026-12-23T08:00:00.000Z';
    const base = Date.parse(sentAt);

    const s459 = getElapsedSeconds(sentAt, base + 299_000);
    expect(s459).toBe(299);
    expect(formatElapsedMmSs(s459)).toBe('04:59');
    expect(getTicketUrgency(s459)).toBe('normal');

    const s500 = getElapsedSeconds(sentAt, base + 300_000);
    expect(s500).toBe(300);
    expect(formatElapsedMmSs(s500)).toBe('05:00');
    expect(getTicketUrgency(s500)).toBe('warning');

    const s959 = getElapsedSeconds(sentAt, base + 599_000);
    expect(s959).toBe(599);
    expect(formatElapsedMmSs(s959)).toBe('09:59');
    expect(getTicketUrgency(s959)).toBe('warning');

    const s1000 = getElapsedSeconds(sentAt, base + 600_000);
    expect(s1000).toBe(600);
    expect(formatElapsedMmSs(s1000)).toBe('10:00');
    expect(getTicketUrgency(s1000)).toBe('danger');
  });

  it('clamps negative elapsed seconds to 0 and formats >= 1 hour', () => {
    const sentAt = '2026-12-23T08:00:00.000Z';
    expect(getElapsedSeconds(sentAt, Date.parse(sentAt) - 5000)).toBe(0);
    expect(formatElapsedMmSs(3665)).toBe('1:01:05');
  });
});

describe('KDS voided item 10-minute expiration (TC-032)', () => {
  it('keeps voided item at 9:59 and hides it at exact 10:00', () => {
    const voidedAt = '2026-12-23T08:00:00.000Z';
    const base = Date.parse(voidedAt);
    const ticket = makeTicket({
      items: [makeItem({ id: 'v1', status: 'VOIDED', voidedAt, acked: true })],
    });

    expect(isVoidedItemExpired(voidedAt, base + 599_000)).toBe(false);
    expect(getVisibleKdsTickets([ticket], base + 599_000)).toHaveLength(1);
    expect(getNextVoidExpiryDelayMs([ticket], base + 599_000)).toBe(1000);

    expect(isVoidedItemExpired(voidedAt, base + KDS_VOID_VISIBLE_MS)).toBe(true);
    expect(getVisibleKdsTickets([ticket], base + KDS_VOID_VISIBLE_MS)).toEqual([]);
    expect(getNextVoidExpiryDelayMs([ticket], base + KDS_VOID_VISIBLE_MS)).toBe(0);
  });

  it('keeps active items on a ticket after a voided sibling expires', () => {
    const voidedAt = '2026-12-23T08:00:00.000Z';
    const base = Date.parse(voidedAt);
    const ticket = makeTicket({
      items: [
        makeItem({ id: 'v1', status: 'VOIDED', voidedAt, acked: true }),
        makeItem({ id: 'a1', status: 'IN_PROGRESS', acked: true }),
      ],
    });

    const visible = getVisibleKdsTickets([ticket], base + KDS_VOID_VISIBLE_MS + 1000);
    expect(visible).toHaveLength(1);
    expect(visible[0]!.items.map((i) => i.id)).toEqual(['a1']);
  });
});

describe('KDS one-tap selection & chunking (Rule 7)', () => {
  it('advances single items forward only', () => {
    expect(getNextItemAction('QUEUED')).toEqual({ nextStatus: 'IN_PROGRESS', label: 'Bắt đầu' });
    expect(getNextItemAction('IN_PROGRESS')).toEqual({ nextStatus: 'DONE', label: 'Xong' });
    expect(getNextItemAction('DONE')).toBeNull();
    expect(getNextItemAction('VOIDED')).toBeNull();
  });

  it('chooses only QUEUED items while any QUEUED exists, then only IN_PROGRESS', () => {
    const mixed = [
      makeItem({ id: 'q1', status: 'QUEUED' }),
      makeItem({ id: 'p1', status: 'IN_PROGRESS' }),
      makeItem({ id: 'd1', status: 'DONE' }),
      makeItem({ id: 'v1', status: 'VOIDED', voidedAt: '2026-12-23T08:01:00.000Z', acked: true }),
      makeItem({ id: 'q2', status: 'QUEUED' }),
    ];
    expect(getTicketBatchAction(mixed)).toEqual({
      nextStatus: 'IN_PROGRESS',
      label: 'Làm cả phiếu (2)',
      itemIds: ['q1', 'q2'],
    });

    const inProgressOnly = [
      makeItem({ id: 'p1', status: 'IN_PROGRESS' }),
      makeItem({ id: 'd1', status: 'DONE' }),
      makeItem({ id: 'p2', status: 'IN_PROGRESS' }),
      makeItem({ id: 'v1', status: 'VOIDED', voidedAt: '2026-12-23T08:01:00.000Z', acked: true }),
    ];
    expect(getTicketBatchAction(inProgressOnly)).toEqual({
      nextStatus: 'DONE',
      label: 'Xong cả phiếu (2)',
      itemIds: ['p1', 'p2'],
    });

    const finishedOnly = [
      makeItem({ id: 'd1', status: 'DONE' }),
      makeItem({ id: 'v1', status: 'VOIDED', voidedAt: '2026-12-23T08:01:00.000Z', acked: true }),
    ];
    expect(getTicketBatchAction(finishedOnly)).toBeNull();
  });

  it('deduplicates and chunks item IDs at 50 max per request', () => {
    const ids = Array.from({ length: 105 }, (_, i) => `item-${i}`);
    ids.push('item-0', 'item-50');
    const chunks = chunkItemIds(ids);
    expect(chunks.map((c) => c.length)).toEqual([50, 50, 5]);
    expect(chunks.flat()).toHaveLength(105);
  });
});

describe('KDS ACK collection, new ticket alert, stats & short code', () => {
  it('collects only unacked non-voided items excluding in-flight IDs', () => {
    const tickets = [
      makeTicket({
        items: [
          makeItem({ id: 'u1', acked: false, status: 'QUEUED' }),
          makeItem({ id: 'u2', acked: false, status: 'IN_PROGRESS' }),
          makeItem({ id: 'a1', acked: true, status: 'QUEUED' }),
          makeItem({ id: 'v1', acked: false, status: 'VOIDED' }),
        ],
      }),
    ];
    expect(collectUnackedItemIds(tickets, new Set(['u2']))).toEqual(['u1']);
  });

  it('does not alert on initial load, alerts only for genuinely new active tickets', () => {
    const t1 = makeTicket({ orderId: 'o1', batchNo: 1 });
    const t2 = makeTicket({ orderId: 'o2', batchNo: 1 });
    const tVoidOnly = makeTicket({
      orderId: 'o3',
      batchNo: 1,
      items: [makeItem({ id: 'v1', status: 'VOIDED', acked: true })],
    });

    expect(findNewActiveTicketKeys(new Set(), [t1], true)).toEqual([]);
    expect(findNewActiveTicketKeys(new Set([ticketKey(t1)]), [t1, t2, tVoidOnly], false)).toEqual([
      'o2:1',
    ]);
  });

  it('counts active ticket and item quantities accurately', () => {
    const stats = countKdsQueueStats([
      makeTicket({
        orderId: 'o1',
        items: [
          makeItem({ id: 'i1', status: 'QUEUED', quantity: 2 }),
          makeItem({ id: 'i2', status: 'IN_PROGRESS', quantity: 3 }),
          makeItem({ id: 'i3', status: 'VOIDED', quantity: 1 }),
        ],
      }),
      makeTicket({
        orderId: 'o2',
        items: [makeItem({ id: 'i4', status: 'VOIDED', quantity: 1 })],
      }),
    ]);
    expect(stats).toEqual({
      ticketCount: 2,
      activeTicketCount: 1,
      activeItemQty: 5,
      queuedItemQty: 2,
      inProgressItemQty: 3,
      voidedLineCount: 2,
    });
    expect(formatShortOrderCode('ORD-20261223-0042')).toBe('#0042');
    expect(getSseReconnectDelayMs(0)).toBe(4000);
    expect(getSseReconnectDelayMs(99)).toBe(30000);
  });
});

describe('Coalesced reloader (Rule 2)', () => {
  it('collapses burst triggers into one reload and schedules exactly one follow-up if triggered while running', async () => {
    vi.useFakeTimers();
    try {
      const resolvers: (() => void)[] = [];
      const run = vi.fn(
        () =>
          new Promise<void>((resolve) => {
            resolvers.push(resolve);
          }),
      );
      const reloader = createCoalescedReloader({ run, debounceMs: 80 });

      // Burst of 5 events -> single debounced run
      reloader.trigger();
      reloader.trigger();
      reloader.trigger();
      reloader.trigger();
      reloader.trigger();
      expect(run).toHaveBeenCalledTimes(0);

      vi.advanceTimersByTime(80);
      expect(run).toHaveBeenCalledTimes(1);

      // 3 events arrive while first reload is in flight -> exactly ONE follow-up run after completion
      reloader.trigger();
      reloader.trigger();
      reloader.trigger();
      expect(run).toHaveBeenCalledTimes(1);

      resolvers.shift()!();
      await Promise.resolve();
      await Promise.resolve();
      expect(run).toHaveBeenCalledTimes(2);

      // Finish second run with no further triggers -> stays at 2
      resolvers.shift()!();
      await Promise.resolve();
      await Promise.resolve();
      expect(run).toHaveBeenCalledTimes(2);

      reloader.dispose();
    } finally {
      vi.useRealTimers();
    }
  });

  it('cancels pending debounce on dispose and executes immediately on triggerImmediate', async () => {
    vi.useFakeTimers();
    try {
      const run = vi.fn(() => Promise.resolve());
      const reloader = createCoalescedReloader({ run, debounceMs: 100 });
      reloader.trigger();
      reloader.dispose();
      vi.advanceTimersByTime(500);
      expect(run).toHaveBeenCalledTimes(0);

      const reloader2 = createCoalescedReloader({ run, debounceMs: 100 });
      reloader2.trigger();
      reloader2.triggerImmediate();
      expect(run).toHaveBeenCalledTimes(1);
      await Promise.resolve();
      reloader2.dispose();
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('KDS advance guard (BUG-049)', () => {
  it('blocks same-frame double-taps synchronously and enforces 600ms cooldown after release', () => {
    const guard = createKdsAdvanceGuard();
    const t0 = 10_000;

    const tok1 = guard.tryAcquire({
      kind: 'item',
      ticketKey: 'o1:1',
      itemIds: ['i1'],
      lockKey: 'item:i1',
      nowMs: t0,
    });
    expect(tok1).not.toBeNull();

    // Same-frame duplicate tap is blocked synchronously
    expect(
      guard.tryAcquire({
        kind: 'item',
        ticketKey: 'o1:1',
        itemIds: ['i1'],
        lockKey: 'item:i1',
        nowMs: t0,
      }),
    ).toBeNull();

    // Still locked while reload is running (e.g. +100ms)
    expect(
      guard.tryAcquire({
        kind: 'item',
        ticketKey: 'o1:1',
        itemIds: ['i1'],
        lockKey: 'item:i1',
        nowMs: t0 + 100,
      }),
    ).toBeNull();

    // Release with cooldown after server confirmed new action at t0 + 120ms
    guard.release(tok1!, t0 + 120);

    // Double-taps at +50ms, +150ms, +300ms, +599ms after switch are all blocked
    for (const delta of [50, 150, 300, KDS_ACTION_COOLDOWN_MS - 1]) {
      expect(
        guard.tryAcquire({
          kind: 'item',
          ticketKey: 'o1:1',
          itemIds: ['i1'],
          lockKey: 'item:i1',
          nowMs: t0 + 120 + delta,
        }),
      ).toBeNull();
    }

    // Intentional next tap at >= 600ms succeeds
    const tok2 = guard.tryAcquire({
      kind: 'item',
      ticketKey: 'o1:1',
      itemIds: ['i1'],
      lockKey: 'item:i1',
      nowMs: t0 + 120 + KDS_ACTION_COOLDOWN_MS,
    });
    expect(tok2).not.toBeNull();
    guard.release(tok2!, t0 + 800);
  });

  it('mutually blocks item and whole-ticket actions on the same ticket while allowing other tickets', () => {
    const guard = createKdsAdvanceGuard();
    const t0 = 20_000;

    // Acquire item on ticket o1:1 -> ticket batch on o1:1 is blocked, ticket o2:1 is allowed
    const itemTok = guard.tryAcquire({
      kind: 'item',
      ticketKey: 'o1:1',
      itemIds: ['i1'],
      lockKey: 'item:i1',
      nowMs: t0,
    });
    expect(itemTok).not.toBeNull();
    expect(
      guard.tryAcquire({
        kind: 'ticket',
        ticketKey: 'o1:1',
        itemIds: ['i1', 'i2'],
        lockKey: 'ticket:o1:1',
        nowMs: t0,
      }),
    ).toBeNull();

    const otherTicketTok = guard.tryAcquire({
      kind: 'ticket',
      ticketKey: 'o2:1',
      itemIds: ['i9'],
      lockKey: 'ticket:o2:1',
      nowMs: t0,
    });
    expect(otherTicketTok).not.toBeNull();

    // While ticket o2:1 is locked, any item inside o2:1 is blocked
    expect(
      guard.tryAcquire({
        kind: 'item',
        ticketKey: 'o2:1',
        itemIds: ['i9'],
        lockKey: 'item:i9',
        nowMs: t0,
      }),
    ).toBeNull();

    // The result may be unknown (lost response, partial batch), so every release pauses, then unlocks
    guard.release(itemTok!, t0 + 50);
    guard.release(otherTicketTok!, t0 + 50);
    expect(
      guard.tryAcquire({
        kind: 'ticket',
        ticketKey: 'o1:1',
        itemIds: ['i1', 'i2'],
        lockKey: 'ticket:o1:1',
        nowMs: t0 + 51,
      }),
    ).toBeNull();
    expect(
      guard.tryAcquire({
        kind: 'ticket',
        ticketKey: 'o1:1',
        itemIds: ['i1', 'i2'],
        lockKey: 'ticket:o1:1',
        nowMs: t0 + 50 + KDS_ACTION_COOLDOWN_MS,
      }),
    ).not.toBeNull();
  });

  it('whole-ticket cooldown blocks both ticket re-tap and its items for 600ms', () => {
    const guard = createKdsAdvanceGuard();
    const tok = guard.tryAcquire({
      kind: 'ticket',
      ticketKey: 'o3:1',
      itemIds: ['a', 'b'],
      lockKey: 'ticket:o3:1',
      nowMs: 30_000,
    });
    expect(tok).not.toBeNull();
    guard.release(tok!, 30_100);

    expect(
      guard.tryAcquire({
        kind: 'ticket',
        ticketKey: 'o3:1',
        itemIds: ['a', 'b'],
        lockKey: 'ticket:o3:1',
        nowMs: 30_400,
      }),
    ).toBeNull();
    expect(
      guard.tryAcquire({
        kind: 'item',
        ticketKey: 'o3:1',
        itemIds: ['a'],
        lockKey: 'item:a',
        nowMs: 30_400,
      }),
    ).toBeNull();
    expect(
      guard.tryAcquire({
        kind: 'ticket',
        ticketKey: 'o3:1',
        itemIds: ['a', 'b'],
        lockKey: 'ticket:o3:1',
        nowMs: 30_700,
      }),
    ).not.toBeNull();
  });
});

describe('OutOfStock drawer fallback polling (BUG-050) & KDS live announcement (BUG-051)', () => {
  it('polls drawer only when open, SSE closed, visible, online, idle and no toggle saving', () => {
    const base = { open: true, sseOpen: false, visible: true, online: true, busyCount: 0, loading: false };
    expect(shouldPollOutOfStockDrawer(base)).toBe(true);
    expect(shouldPollOutOfStockDrawer({ ...base, open: false })).toBe(false);
    expect(shouldPollOutOfStockDrawer({ ...base, sseOpen: true })).toBe(false);
    expect(shouldPollOutOfStockDrawer({ ...base, visible: false })).toBe(false);
    expect(shouldPollOutOfStockDrawer({ ...base, online: false })).toBe(false);
    expect(shouldPollOutOfStockDrawer({ ...base, busyCount: 1 })).toBe(false);
    expect(shouldPollOutOfStockDrawer({ ...base, loading: true })).toBe(false);
  });

  it('announces only discrete connection state changes without per-poll timestamps', () => {
    const online = getKdsConnectionAnnouncement(false, 'open');
    const fallback = getKdsConnectionAnnouncement(false, 'fallback');
    const offline = getKdsConnectionAnnouncement(true, 'fallback');
    expect(online).toContain('Trực tuyến');
    expect(fallback).toContain('1,5');
    expect(offline).toContain('Mất kết nối');
    // Stable across repeated calls (no clock/timestamp embedded)
    expect(getKdsConnectionAnnouncement(false, 'open')).toBe(online);
    expect(online).not.toMatch(/\d{2}:\d{2}:\d{2}/);
    expect(fallback).not.toMatch(/\d{2}:\d{2}:\d{2}/);
  });
});

describe('KDS newly-voided item detection (BUG-062)', () => {
  const nowMs = Date.parse('2026-12-23T08:05:00.000Z');
  const recentVoidIso = '2026-12-23T08:04:55.000Z';
  const expiredVoidIso = '2026-12-23T07:50:00.000Z';

  it('never alerts existing voided items on initial load / page reload', () => {
    const existingVoidTicket = makeTicket({
      orderId: 'o1',
      items: [makeItem({ id: 'i-void', status: 'VOIDED', voidedAt: recentVoidIso, acked: true })],
    });
    const alerts = detectNewlyVoidedItems({
      previousItemStatuses: new Map(),
      notifiedVoidIds: new Set(),
      nextTickets: [existingVoidTicket],
      serverNowMs: nowMs,
      isInitialLoad: true,
    });
    expect(alerts).toEqual([]);
    expect(collectVoidedItemIds([existingVoidTicket]).has('i-void')).toBe(true);
  });

  it('distinguishes IN_PROGRESS vs QUEUED voided items and formats announcement', () => {
    const prevTickets = [
      makeTicket({
        orderId: 'o1',
        orderCode: 'ORD-20261223-0676',
        tableName: 'B16',
        items: [
          makeItem({ id: 'i-prog', name: 'Trà vải', sizeName: 'L', status: 'IN_PROGRESS' }),
          makeItem({ id: 'i-wait', name: 'Bánh chuối', sizeName: null, status: 'QUEUED' }),
        ],
      }),
    ];
    const prevStatuses = snapshotItemStatuses(prevTickets);
    const nextTickets = [
      makeTicket({
        orderId: 'o1',
        orderCode: 'ORD-20261223-0676',
        tableName: 'B16',
        items: [
          makeItem({ id: 'i-prog', name: 'Trà vải', sizeName: 'L', status: 'VOIDED', voidedAt: recentVoidIso, acked: true }),
          makeItem({ id: 'i-wait', name: 'Bánh chuối', sizeName: null, status: 'VOIDED', voidedAt: recentVoidIso, acked: true }),
        ],
      }),
    ];

    const alerts = detectNewlyVoidedItems({
      previousItemStatuses: prevStatuses,
      notifiedVoidIds: new Set(),
      nextTickets,
      serverNowMs: nowMs,
      isInitialLoad: false,
    });
    expect(alerts).toHaveLength(2);
    expect(alerts[0]).toMatchObject({
      itemId: 'i-prog',
      tableName: 'B16',
      orderCode: 'ORD-20261223-0676',
      itemName: 'Trà vải',
      wasInProgress: true,
    });
    expect(alerts[1]).toMatchObject({
      itemId: 'i-wait',
      wasInProgress: false,
    });

    const speech = formatKdsVoidAnnouncement(alerts);
    expect(speech).toContain('đang pha');
    expect(speech).toContain('Bàn B16');
    expect(speech).toContain('ORD-20261223-0676');
    expect(speech).toContain('Trà vải (L)');
  });

  it('dedupes SSE + polling overlaps and stays silent on transfer, split, merge, and expired voids', () => {
    const voidedTicket = makeTicket({
      orderId: 'o1',
      tableName: 'B18', // transferred from B16
      items: [
        makeItem({ id: 'i-already', status: 'VOIDED', voidedAt: recentVoidIso, acked: true }),
        makeItem({ id: 'i-expired', status: 'VOIDED', voidedAt: expiredVoidIso, acked: true }),
      ],
    });
    const splitNewTicket = makeTicket({
      orderId: 'o2',
      tableName: 'B19',
      items: [makeItem({ id: 'i-moved', status: 'IN_PROGRESS' })],
    });

    const alerts = detectNewlyVoidedItems({
      previousItemStatuses: new Map([['i-already', 'VOIDED']]),
      notifiedVoidIds: new Set(['i-already']),
      nextTickets: [voidedTicket, splitNewTicket],
      serverNowMs: nowMs,
      isInitialLoad: false,
    });
    expect(alerts).toEqual([]);
  });
});

describe('KDS off-screen FIFO new tickets, sound preference & void clock (BUG-063, BUG-064)', () => {
  it('tracks off-screen new tickets in strict FIFO order and prunes visible/finished ones', () => {
    const t1 = makeTicket({ orderId: 'o1', batchNo: 1 });
    const t2 = makeTicket({ orderId: 'o2', batchNo: 1 });
    const t3 = makeTicket({ orderId: 'o3', batchNo: 1 });
    const tVoid = makeTicket({
      orderId: 'o4',
      batchNo: 1,
      items: [makeItem({ id: 'v1', status: 'VOIDED' })],
    });

    // t3 arrives before t2 in input array, but visibleTickets FIFO order is [t1, t2, t3]
    const offscreen = reconcileOffscreenNewTickets({
      currentUnseenKeys: ['o3:1', 'gone:1'],
      newlyAddedKeys: ['o2:1', 'o4:1'],
      visibleTickets: [t1, t2, t3, tVoid],
      visibleInViewportKeys: new Set(['o1:1']),
    });
    expect(offscreen).toEqual(['o2:1', 'o3:1']); // FIFO earliest first, void/gone excluded

    // Once o2:1 scrolls into viewport, o3:1 becomes the earliest unseen
    const afterScroll = reconcileOffscreenNewTickets({
      currentUnseenKeys: offscreen,
      newlyAddedKeys: [],
      visibleTickets: [t1, t2, t3],
      visibleInViewportKeys: new Set(['o2:1']),
    });
    expect(afterScroll).toEqual(['o3:1']);
  });

  it('persists sound preference safely and never claims "on" when browser blocks autoplay', () => {
    const store = new Map<string, string>();
    const storage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, v);
      },
    };
    expect(readKdsSoundPreference(storage)).toBe(false);
    expect(writeKdsSoundPreference(storage, true)).toBe(true);
    expect(readKdsSoundPreference(storage)).toBe(true);
    expect(writeKdsSoundPreference(storage, false)).toBe(true);
    expect(readKdsSoundPreference(storage)).toBe(false);

    // Throwing storage never breaks
    const throwingStorage = {
      getItem: () => {
        throw new Error('denied');
      },
      setItem: () => {
        throw new Error('quota');
      },
    };
    expect(readKdsSoundPreference(throwingStorage)).toBe(false);
    expect(writeKdsSoundPreference(throwingStorage, true)).toBe(false);

    expect(resolveKdsSoundStatus(false, 'running')).toBe('off');
    expect(resolveKdsSoundStatus(true, 'running')).toBe('on');
    expect(resolveKdsSoundStatus(true, 'suspended')).toBe('needs_unlock');
    expect(resolveKdsSoundStatus(true, 'unavailable')).toBe('needs_unlock');
  });

  it('computes void-only ticket countdown from latest voidedAt (10:00 -> 00:00)', () => {
    const earlier = '2026-12-23T08:00:00.000Z';
    const later = '2026-12-23T08:02:00.000Z';
    const items = [
      makeItem({ id: 'v1', status: 'VOIDED', voidedAt: earlier }),
      makeItem({ id: 'v2', status: 'VOIDED', voidedAt: later }),
    ];
    expect(getLatestVoidedAtIso(items)).toBe(later);
    expect(getVoidRemainingSeconds(later, Date.parse(later) + 30_000)).toBe(570);
    expect(formatElapsedMmSs(getVoidRemainingSeconds(later, Date.parse(later) + 30_000))).toBe('09:30');
    expect(getVoidRemainingSeconds(later, Date.parse(later) + KDS_VOID_VISIBLE_MS + 5000)).toBe(0);
  });
});
