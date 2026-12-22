'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  getLogoutPendingWarningsForUser,
  performSharedLogout,
  type LogoutPendingWarnings,
} from '@/components/auth/logout-utils';
import { LogoutWarningModal } from '@/components/auth/logout-warning-modal';
import { useEventStream, type ServerEventName } from '@/components/events/use-event-stream';
import {
  FLOOR_FETCH_TIMEOUT_MS,
  FloorFetchTimeoutError,
  fetchFloorJsonWithTimeout,
  formatTimeVn,
  reverifyRoleAfterForbidden,
} from '@/components/floor/floor-utils';
import { ROLE_LABELS, type UserPublicDto, type UserRoleType } from '@/modules/auth/schemas';
import {
  chunkItemIds,
  collectUnackedItemIds,
  computeClockOffsetMs,
  countKdsQueueStats,
  createKdsAdvanceGuard,
  findNewActiveTicketKeys,
  getKdsConnectionAnnouncement,
  getNextVoidExpiryDelayMs,
  getServerNowMs,
  getVisibleKdsTickets,
  KDS_ACTION_COOLDOWN_MS,
  KDS_POLL_INTERVAL_MS,
  ticketKey,
  type KdsAdvanceKind,
} from '@/modules/kds/client-policy';
import type { KdsQueueDto, KdsTicket } from '@/modules/kds/schemas';
import { playKdsNewTicketChime } from './kds-sound';
import { KdsTicketCard } from './kds-ticket-card';
import { OutOfStockDrawer } from './out-of-stock-drawer';

export const KDS_ROLES: readonly UserRoleType[] = ['OWNER', 'MANAGER', 'BARISTA'];
const KDS_SSE_EVENTS: readonly ServerEventName[] = ['kds.changed', 'catalog.changed'];

interface ApiErrorBody {
  error?: { code?: string; message?: string };
}

type AccessState =
  | { kind: 'ok' }
  | { kind: 'verifying' }
  | { kind: 'denied'; message: string }
  | { kind: 'error'; message: string };

export function KdsBoard({ currentUser }: { currentUser: UserPublicDto }) {
  const router = useRouter();
  // INV-5: BARISTA strictly never sees navigation to POS, tables, shift, or admin routes.
  const isManagement = currentUser.role === 'OWNER' || currentUser.role === 'MANAGER';

  const [tickets, setTickets] = useState<KdsTicket[]>([]);
  const [clockOffsetMs, setClockOffsetMs] = useState(0);
  const [voidCutoffNowMs, setVoidCutoffNowMs] = useState(() => Date.now());
  const [initialLoading, setInitialLoading] = useState(true);
  const [hasSucceededOnce, setHasSucceededOnce] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [networkError, setNetworkError] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ kind: 'info' | 'warn'; text: string } | null>(null);
  const [lastUpdatedAt, setLastUpdatedAt] = useState<Date | null>(null);
  const [accessState, setAccessState] = useState<AccessState>({ kind: 'ok' });

  const [busyKeys, setBusyKeys] = useState<Set<string>>(() => new Set());
  const [cooldownKeys, setCooldownKeys] = useState<Set<string>>(() => new Set());
  const [newTicketKeys, setNewTicketKeys] = useState<Set<string>>(() => new Set());
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [catalogEventVersion, setCatalogEventVersion] = useState(0);

  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState<string | null>(null);
  const [logoutWarnings, setLogoutWarnings] = useState<LogoutPendingWarnings | null>(null);

  const cursorRef = useRef<string | null>(null);
  const loadSeqRef = useRef(0);
  const mutationEpochRef = useRef(0);
  const loadAbortRef = useRef<AbortController | null>(null);
  const verifyAbortRef = useRef<AbortController | null>(null);
  const pollIntervalRef = useRef<number | null>(null);
  const pollingBusyRef = useRef(false);
  const sseFollowUpPendingRef = useRef(false);
  const accessRevokedRef = useRef(false);
  const mountedRef = useRef(true);
  const hasLoadedInitialRef = useRef(false);
  const hasOffsetRef = useRef(false);
  const seenTicketKeysRef = useRef<Set<string>>(new Set());
  const ackInFlightRef = useRef<Set<string>>(new Set());
  const soundEnabledRef = useRef(soundEnabled);
  const noticeTimerRef = useRef<number | null>(null);
  const highlightTimersRef = useRef<Map<string, number>>(new Map());
  const cooldownTimersRef = useRef<Map<string, number>>(new Map());
  const advanceGuardRef = useRef(createKdsAdvanceGuard(KDS_ACTION_COOLDOWN_MS));
  const notifySseHealthyRef = useRef<() => void>(() => {});
  const closeSseRef = useRef<() => void>(() => {});
  const runFollowUpPollRef = useRef<() => void>(() => {});

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);

  const showNotice = useCallback((kind: 'info' | 'warn', text: string) => {
    setNotice({ kind, text });
    if (noticeTimerRef.current !== null) {
      window.clearTimeout(noticeTimerRef.current);
    }
    noticeTimerRef.current = window.setTimeout(() => {
      noticeTimerRef.current = null;
      setNotice(null);
    }, 4500);
  }, []);

  const cancelActiveLoad = useCallback((clearFollowUp = false) => {
    loadSeqRef.current += 1;
    loadAbortRef.current?.abort();
    loadAbortRef.current = null;
    pollingBusyRef.current = false;
    if (clearFollowUp) {
      sseFollowUpPendingRef.current = false;
    }
    setRefreshing(false);
  }, []);

  const clearSensitiveAndStop = useCallback(() => {
    accessRevokedRef.current = true;
    closeSseRef.current();
    mutationEpochRef.current += 1;
    cancelActiveLoad(true);
    advanceGuardRef.current.reset();
    cursorRef.current = null;
    if (pollIntervalRef.current !== null) {
      window.clearInterval(pollIntervalRef.current);
      pollIntervalRef.current = null;
    }
    setTickets([]);
    setBusyKeys(new Set());
    setCooldownKeys(new Set());
    setHasSucceededOnce(false);
    setInitialLoading(false);
    setDrawerOpen(false);
    setNetworkError(null);
    setNotice(null);
    setLogoutError(null);
  }, [cancelActiveLoad]);

  const verifyAccessAfterForbidden = useCallback(async () => {
    verifyAbortRef.current?.abort();
    const controller = new AbortController();
    verifyAbortRef.current = controller;
    setAccessState({ kind: 'verifying' });
    try {
      const result = await reverifyRoleAfterForbidden(KDS_ROLES, controller.signal);
      if (!mountedRef.current || controller.signal.aborted) return;
      if (result.kind === 'redirect') {
        router.replace(result.to);
        return;
      }
      setAccessState(result);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      if (mountedRef.current) {
        setAccessState({
          kind: 'error',
          message: 'Không thể xác minh lại quyền truy cập. Vui lòng thử lại hoặc đăng nhập lại.',
        });
      }
    }
  }, [router]);

  const handleUnauthorized = useCallback(() => {
    clearSensitiveAndStop();
    setAccessState({ kind: 'verifying' });
    router.replace('/login');
  }, [clearSensitiveAndStop, router]);

  const handleForbidden = useCallback(() => {
    clearSensitiveAndStop();
    void verifyAccessAfterForbidden();
  }, [clearSensitiveAndStop, verifyAccessAfterForbidden]);

  const markTicketsHighlighted = useCallback((keys: string[]) => {
    if (keys.length === 0) return;
    setNewTicketKeys((prev) => {
      const next = new Set(prev);
      for (const k of keys) next.add(k);
      return next;
    });
    for (const k of keys) {
      const prevTimer = highlightTimersRef.current.get(k);
      if (prevTimer !== undefined) window.clearTimeout(prevTimer);
      const timer = window.setTimeout(() => {
        highlightTimersRef.current.delete(k);
        setNewTicketKeys((prev) => {
          if (!prev.has(k)) return prev;
          const next = new Set(prev);
          next.delete(k);
          return next;
        });
      }, 4000);
      highlightTimersRef.current.set(k, timer);
    }
  }, []);

  const fetchQueue = useCallback(
    async (mode: 'initial' | 'manual' | 'poll' | 'after-mutation'): Promise<boolean> => {
      if (accessRevokedRef.current) return false;
      if (mode === 'poll' && typeof document !== 'undefined' && document.visibilityState === 'hidden') {
        return false;
      }
      if (mode === 'poll' && pollingBusyRef.current) {
        return false;
      }
      if (mode === 'poll' && typeof navigator !== 'undefined' && !navigator.onLine) {
        setNetworkError('Mất kết nối mạng — phiếu mới chưa thể tải về. Đang tự thử lại...');
        return false;
      }

      const seq = ++loadSeqRef.current;
      const startEpoch = mutationEpochRef.current;
      if (mode !== 'poll') {
        loadAbortRef.current?.abort();
      }
      const controller = new AbortController();
      loadAbortRef.current = controller;
      pollingBusyRef.current = true;
      if (mode === 'manual') setRefreshing(true);

      const useSince =
        mode === 'poll' && cursorRef.current ? `?since=${encodeURIComponent(cursorRef.current)}` : '';

      try {
        const res = await fetchFloorJsonWithTimeout<KdsQueueDto & ApiErrorBody>(
          `/api/v1/kds/queue${useSince}`,
          {
            credentials: 'include',
            cache: 'no-store',
            signal: controller.signal,
          },
          FLOOR_FETCH_TIMEOUT_MS,
        );
        if (
          !mountedRef.current ||
          accessRevokedRef.current ||
          seq !== loadSeqRef.current ||
          startEpoch !== mutationEpochRef.current
        ) {
          return false;
        }
        if (!res.ok) {
          if (res.status === 401) {
            handleUnauthorized();
            return false;
          }
          if (res.status === 403) {
            handleForbidden();
            return false;
          }
          setNetworkError(
            res.data?.error?.message || 'Không tải được hàng đợi pha chế. Vui lòng thử lại.',
          );
          return false;
        }

        const payload = res.data;
        if (
          !payload ||
          typeof payload.changed !== 'boolean' ||
          typeof payload.cursor !== 'string' ||
          typeof payload.serverTime !== 'string' ||
          !Array.isArray(payload.tickets)
        ) {
          setNetworkError('Dữ liệu hàng đợi KDS trả về không hợp lệ.');
          return false;
        }

        const nowLocal = Date.now();
        const nextOffset = computeClockOffsetMs(payload.serverTime, nowLocal);
        setClockOffsetMs((prev) =>
          hasOffsetRef.current && Math.abs(prev - nextOffset) < 500 ? prev : nextOffset,
        );
        hasOffsetRef.current = true;
        setVoidCutoffNowMs(nowLocal);
        cursorRef.current = payload.cursor;
        setHasSucceededOnce(true);
        setNetworkError(null);
        setLastUpdatedAt(new Date(nowLocal));
        notifySseHealthyRef.current();

        // Rule 4: changed === false means keep current tickets intact (empty array is NOT empty queue).
        if (payload.changed) {
          const isFirst = !hasLoadedInitialRef.current;
          const addedKeys = findNewActiveTicketKeys(
            seenTicketKeysRef.current,
            payload.tickets,
            isFirst,
          );
          seenTicketKeysRef.current = new Set(payload.tickets.map((t) => ticketKey(t)));
          hasLoadedInitialRef.current = true;
          setTickets(payload.tickets);

          if (addedKeys.length > 0) {
            markTicketsHighlighted(addedKeys);
            if (soundEnabledRef.current) {
              playKdsNewTicketChime();
            }
          }
        } else if (!hasLoadedInitialRef.current) {
          hasLoadedInitialRef.current = true;
        }
        return true;
      } catch (err) {
        if (
          !mountedRef.current ||
          accessRevokedRef.current ||
          seq !== loadSeqRef.current ||
          startEpoch !== mutationEpochRef.current
        ) {
          return false;
        }
        if (err instanceof FloorFetchTimeoutError) {
          setNetworkError('Quá thời gian kết nối máy chủ — đang giữ hàng đợi hiện tại và thử lại.');
          return false;
        }
        if (err instanceof DOMException && err.name === 'AbortError') return false;
        setNetworkError('Mất kết nối mạng — phiếu mới chưa thể tải về. Đang tự thử lại...');
        return false;
      } finally {
        if (mountedRef.current && seq === loadSeqRef.current) {
          pollingBusyRef.current = false;
          setInitialLoading(false);
          setRefreshing(false);
          if (sseFollowUpPendingRef.current && !accessRevokedRef.current) {
            sseFollowUpPendingRef.current = false;
            runFollowUpPollRef.current();
          }
        }
      }
    },
    [handleForbidden, handleUnauthorized, markTicketsHighlighted],
  );

  // Shared SSE hook (API-43): subscribes by explicit event names, coalesces bursts, closes on hidden/logout/unmount.
  const handleSseEvents = useCallback(
    async (eventNames: readonly ServerEventName[]) => {
      if (accessRevokedRef.current) return;
      if (eventNames.includes('catalog.changed')) {
        setCatalogEventVersion((v) => v + 1);
      }
      if (eventNames.includes('kds.changed')) {
        if (pollingBusyRef.current) {
          sseFollowUpPendingRef.current = true;
          return;
        }
        await fetchQueue('poll');
      }
    },
    [fetchQueue],
  );

  const handleVisibilityRestore = useCallback(() => {
    if (accessRevokedRef.current) return;
    void fetchQueue('poll');
  }, [fetchQueue]);

  const sse = useEventStream({
    enabled: accessState.kind === 'ok' && !loggingOut,
    events: KDS_SSE_EVENTS,
    onEvent: handleSseEvents,
    onVisibilityRestore: handleVisibilityRestore,
  });

  useEffect(() => {
    notifySseHealthyRef.current = sse.notifyApiHealthy;
    closeSseRef.current = sse.closeNow;
    runFollowUpPollRef.current = () => void fetchQueue('poll');
  }, [fetchQueue, sse.closeNow, sse.notifyApiHealthy]);

  // Rule 1 (DEC-013): 1.5-second fallback polling ALWAYS runs even when SSE is open.
  useEffect(() => {
    mountedRef.current = true;
    const start = window.setTimeout(() => {
      void fetchQueue('initial');
    }, 0);

    pollIntervalRef.current = window.setInterval(() => {
      void fetchQueue('poll');
    }, KDS_POLL_INTERVAL_MS);

    const onOffline = () => {
      if (accessRevokedRef.current) return;
      setNetworkError('Mất kết nối mạng — phiếu mới chưa thể tải về. Đang tự thử lại...');
    };
    const onOnline = () => {
      if (accessRevokedRef.current) return;
      void fetchQueue('manual');
    };
    window.addEventListener('offline', onOffline);
    window.addEventListener('online', onOnline);

    const timersMap = highlightTimersRef.current;
    const cooldownTimersMap = cooldownTimersRef.current;

    return () => {
      mountedRef.current = false;
      window.clearTimeout(start);
      if (pollIntervalRef.current !== null) {
        window.clearInterval(pollIntervalRef.current);
        pollIntervalRef.current = null;
      }
      if (noticeTimerRef.current !== null) {
        window.clearTimeout(noticeTimerRef.current);
        noticeTimerRef.current = null;
      }
      for (const timer of timersMap.values()) {
        window.clearTimeout(timer);
      }
      timersMap.clear();
      for (const timer of cooldownTimersMap.values()) {
        window.clearTimeout(timer);
      }
      cooldownTimersMap.clear();
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('online', onOnline);
      loadAbortRef.current?.abort();
      verifyAbortRef.current?.abort();
    };
  }, [fetchQueue]);

  // Rule 5: Filter expired VOIDED items at exact 10:00 server time without re-rendering every second.
  const visibleTickets = useMemo(
    () => getVisibleKdsTickets(tickets, getServerNowMs(voidCutoffNowMs, clockOffsetMs)),
    [clockOffsetMs, tickets, voidCutoffNowMs],
  );

  useEffect(() => {
    const serverNowMs = getServerNowMs(Date.now(), clockOffsetMs);
    const delayMs = getNextVoidExpiryDelayMs(visibleTickets, serverNowMs);
    if (delayMs === null) return;
    const timer = window.setTimeout(() => {
      setVoidCutoffNowMs(Date.now());
      void fetchQueue('poll');
    }, Math.max(50, delayMs + 50));
    return () => window.clearTimeout(timer);
  }, [clockOffsetMs, fetchQueue, visibleTickets]);

  // Rule 9: Send background ACK ONLY for unacked items already rendered on screen when tab is visible.
  const flushVisibleAcks = useCallback(() => {
    if (accessRevokedRef.current) return;
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
    const unacked = collectUnackedItemIds(visibleTickets, ackInFlightRef.current);
    if (unacked.length === 0) return;

    const chunks = chunkItemIds(unacked);
    for (const chunk of chunks) {
      for (const id of chunk) ackInFlightRef.current.add(id);
      void (async () => {
        try {
          const res = await fetchFloorJsonWithTimeout<{ acked?: number } & ApiErrorBody>(
            '/api/v1/kds/ack',
            {
              method: 'POST',
              credentials: 'include',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ itemIds: chunk }),
            },
            FLOOR_FETCH_TIMEOUT_MS,
          );
          if (!mountedRef.current || accessRevokedRef.current) return;
          if (!res.ok) {
            if (res.status === 401) {
              handleUnauthorized();
              return;
            }
            if (res.status === 403) {
              handleForbidden();
              return;
            }
            // Retry on next queue render/poll
            for (const id of chunk) ackInFlightRef.current.delete(id);
            return;
          }
          // Release in-flight tracking once server confirms; queue poll will also refresh acked=true.
          setTickets((prev) =>
            prev.map((tk) => ({
              ...tk,
              items: tk.items.map((it) => (chunk.includes(it.id) ? { ...it, acked: true } : it)),
            })),
          );
          for (const id of chunk) ackInFlightRef.current.delete(id);
        } catch {
          for (const id of chunk) ackInFlightRef.current.delete(id);
        }
      })();
    }
  }, [handleForbidden, handleUnauthorized, visibleTickets]);

  useEffect(() => {
    flushVisibleAcks();
  }, [flushVisibleAcks]);

  useEffect(() => {
    const onVis = () => {
      if (document.visibilityState === 'visible') {
        flushVisibleAcks();
      }
    };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, [flushVisibleAcks]);

  const applyUiCooldown = useCallback((keys: string[]) => {
    if (keys.length === 0) return;
    setCooldownKeys((prev) => {
      const next = new Set(prev);
      for (const k of keys) next.add(k);
      return next;
    });
    for (const k of keys) {
      const prevTimer = cooldownTimersRef.current.get(k);
      if (prevTimer !== undefined) window.clearTimeout(prevTimer);
      const timer = window.setTimeout(() => {
        cooldownTimersRef.current.delete(k);
        setCooldownKeys((prev) => {
          if (!prev.has(k)) return prev;
          const next = new Set(prev);
          next.delete(k);
          return next;
        });
      }, KDS_ACTION_COOLDOWN_MS);
      cooldownTimersRef.current.set(k, timer);
    }
  }, []);

  // Rule 7 & 8 + BUG-049: Forward-only mutation, synchronous ref lock + mutual item/ticket blocking,
  // hold lock until authoritative reload completes, and apply 600ms cooldown after button action changes.
  const handleAdvanceItems = useCallback(
    async (
      tkKey: string,
      kind: KdsAdvanceKind,
      itemIds: string[],
      nextStatus: 'IN_PROGRESS' | 'DONE',
      lockKey: string,
    ) => {
      if (accessRevokedRef.current) return;
      const chunks = chunkItemIds(itemIds);
      if (chunks.length === 0) return;

      const token = advanceGuardRef.current.tryAcquire({
        kind,
        ticketKey: tkKey,
        itemIds: chunks.flat(),
        lockKey,
        nowMs: Date.now(),
      });
      if (!token) return;

      setBusyKeys((prev) => {
        if (prev.has(lockKey)) return prev;
        const next = new Set(prev);
        next.add(lockKey);
        return next;
      });

      let needsReload = false;
      try {
        for (const chunk of chunks) {
          const res = await fetchFloorJsonWithTimeout<{ items?: { id: string; status: string }[] } & ApiErrorBody>(
            '/api/v1/kds/items',
            {
              method: 'PATCH',
              credentials: 'include',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ itemIds: chunk, status: nextStatus }),
            },
            FLOOR_FETCH_TIMEOUT_MS,
          );
          if (!mountedRef.current || accessRevokedRef.current) return;

          if (!res.ok) {
            if (res.status === 401) {
              handleUnauthorized();
              return;
            }
            if (res.status === 403) {
              handleForbidden();
              return;
            }
            const code = res.data?.error?.code;
            if (res.status === 409 && code === 'INVALID_TRANSITION') {
              showNotice(
                'warn',
                res.data?.error?.message ||
                  'Trạng thái món vừa thay đổi ở thiết bị khác hoặc đã bị hủy. Đã tải lại hàng đợi.',
              );
              needsReload = true;
              break;
            }
            if (res.status === 404) {
              showNotice('warn', 'Không tìm thấy món cần đổi trạng thái. Đã tải lại hàng đợi.');
              needsReload = true;
              break;
            }
            showNotice(
              'warn',
              res.data?.error?.message || 'Không cập nhật được trạng thái món. Đang tải lại hàng đợi.',
            );
            needsReload = true;
            break;
          }
          needsReload = true;
        }
      } catch (err) {
        if (!mountedRef.current || accessRevokedRef.current) return;
        // Rule 8: Never guess result on timeout or network error; reload real state from server.
        if (err instanceof FloorFetchTimeoutError) {
          showNotice(
            'warn',
            'Quá thời gian chờ máy chủ — không đoán kết quả, đang tải lại hàng đợi thật.',
          );
        } else {
          showNotice(
            'warn',
            'Mất kết nối khi gửi trạng thái — đang tải lại hàng đợi để xác nhận trạng thái thật.',
          );
        }
        needsReload = true;
      } finally {
        if (needsReload && mountedRef.current && !accessRevokedRef.current) {
          // Hold lock until authoritative server state finishes reloading (BUG-049).
          mutationEpochRef.current += 1;
          cancelActiveLoad(true);
          await fetchQueue('after-mutation');
        }
        // Always pause: a lost response or a partly sent batch may still have been saved.
        advanceGuardRef.current.release(token, Date.now());
        if (mountedRef.current) {
          setBusyKeys((prev) => {
            if (!prev.has(lockKey)) return prev;
            const next = new Set(prev);
            next.delete(lockKey);
            return next;
          });
          const uiKeys = token.itemIds.map((id) => `item:${id}`);
          if (token.kind === 'ticket') uiKeys.push(`ticket:${token.ticketKey}`);
          applyUiCooldown(uiKeys);
        }
      }
    },
    [applyUiCooldown, cancelActiveLoad, fetchQueue, handleForbidden, handleUnauthorized, showNotice],
  );

  const executeLogoutNow = async () => {
    setLogoutError(null);
    setLoggingOut(true);
    sse.closeNow();
    const result = await performSharedLogout();
    if (!result.ok) {
      setLogoutError(result.message);
      setLoggingOut(false);
      setLogoutWarnings(null);
      return;
    }
    setLogoutWarnings(null);
    router.replace('/login');
  };

  const handleLogout = () => {
    if (loggingOut) return;
    const warnings = getLogoutPendingWarningsForUser(currentUser.id);
    if (warnings) {
      setLogoutWarnings(warnings);
      return;
    }
    void executeLogoutNow();
  };

  const stats = useMemo(() => countKdsQueueStats(visibleTickets), [visibleTickets]);

  if (accessState.kind !== 'ok') {
    return (
      <main
        className="min-h-screen flex items-center justify-center p-6"
        style={{
          backgroundColor: 'var(--color-kds-bg-canvas)',
          color: 'var(--color-kds-text-primary)',
        }}
      >
        <div
          className="w-full max-w-md rounded-2xl border p-6 text-center space-y-4"
          style={{
            backgroundColor: 'var(--color-kds-surface-card)',
            borderColor: 'var(--color-kds-border-subtle)',
          }}
        >
          {accessState.kind === 'verifying' ? (
            <p className="text-[14px]" style={{ color: 'var(--color-kds-text-secondary)' }}>
              Đang kiểm tra lại quyền truy cập...
            </p>
          ) : (
            <>
              <h1 className="text-[18px] font-bold">Không có quyền truy cập</h1>
              <p role="alert" className="text-[13px] font-semibold" style={{ color: '#FCA5A5' }}>
                {accessState.message}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => void verifyAccessAfterForbidden()}
                  className="min-h-[44px] px-4 rounded-xl border text-[13px] font-bold cursor-pointer"
                  style={{
                    backgroundColor: 'var(--color-kds-surface-header)',
                    borderColor: 'var(--color-kds-border-subtle)',
                  }}
                >
                  Kiểm tra lại quyền
                </button>
                <button
                  type="button"
                  onClick={() => router.replace('/login')}
                  className="min-h-[44px] px-4 rounded-xl text-[13px] font-bold cursor-pointer"
                  style={{
                    backgroundColor: 'var(--color-kds-accent-amber)',
                    color: '#161210',
                  }}
                >
                  Đăng nhập lại
                </button>
              </div>
            </>
          )}
        </div>
      </main>
    );
  }

  const syncBadgeLabel = networkError
    ? 'Mất kết nối'
    : sse.status === 'open'
      ? lastUpdatedAt
        ? `Trực tuyến · dự phòng 1,5s · ${formatTimeVn(lastUpdatedAt)}`
        : 'Trực tuyến · dự phòng 1,5s'
      : lastUpdatedAt
        ? `Đồng bộ 1,5s · ${formatTimeVn(lastUpdatedAt)}`
        : 'Đồng bộ 1,5s';

  // BUG-051: Separate polite live region text that only changes on discrete connection state transitions.
  const connectionAnnouncement = getKdsConnectionAnnouncement(Boolean(networkError), sse.status);

  return (
    <div
      className="min-h-screen flex flex-col"
      style={{
        backgroundColor: 'var(--color-kds-bg-canvas)',
        color: 'var(--color-kds-text-primary)',
      }}
    >
      {/* Top KDS Header */}
      <header
        className="border-b px-3 sm:px-5 py-2.5 flex flex-wrap items-center justify-between gap-2.5"
        style={{
          backgroundColor: 'var(--color-kds-surface-header)',
          borderColor: 'var(--color-kds-border-subtle)',
        }}
      >
        <div className="flex flex-wrap items-center gap-2.5 min-w-0">
          <h1 className="text-[19px] sm:text-[21px] font-extrabold tracking-tight">
            KDS Quầy pha chế
          </h1>
          <span
            className="rounded-full px-3 py-1 text-[13px] font-extrabold tabular-nums"
            style={{
              backgroundColor: 'var(--color-kds-bg-canvas)',
              color: 'var(--color-kds-accent-amber)',
            }}
          >
            Đang chờ: {stats.activeTicketCount} phiếu · {stats.activeItemQty} món
          </span>
          <span
            className="rounded-full px-2.5 py-0.5 text-[12px] font-semibold truncate max-w-[200px]"
            style={{
              backgroundColor: 'var(--color-kds-surface-card)',
              color: 'var(--color-kds-text-secondary)',
            }}
          >
            {currentUser.fullName} · {ROLE_LABELS[currentUser.role]}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div role="status" aria-live="polite" aria-atomic="true" className="sr-only">
            {connectionAnnouncement}
          </div>
          <button
            type="button"
            onClick={() => void fetchQueue('manual')}
            disabled={refreshing}
            aria-label={`Trạng thái đồng bộ KDS: ${refreshing ? 'Đang tải' : syncBadgeLabel}. Bấm để tải lại ngay.`}
            className="inline-flex items-center gap-1.5 min-h-[44px] px-3 rounded-xl border text-[12px] font-bold cursor-pointer disabled:opacity-60"
            style={
              networkError
                ? {
                    backgroundColor: 'var(--color-kds-void-bg)',
                    borderColor: 'var(--color-kds-void-border)',
                    color: '#FECACA',
                  }
                : sse.status === 'open'
                  ? {
                      backgroundColor: 'var(--color-kds-success-subtle)',
                      borderColor: 'var(--color-kds-success-bg)',
                      color: '#86EFAC',
                    }
                  : {
                      backgroundColor: 'var(--color-kds-note-bg)',
                      borderColor: 'var(--color-kds-note-border)',
                      color: '#FDE68A',
                    }
            }
          >
            <span
              aria-hidden="true"
              className="inline-block w-2.5 h-2.5 rounded-full shrink-0"
              style={{
                backgroundColor: networkError
                  ? '#EF4444'
                  : sse.status === 'open'
                    ? '#22C55E'
                    : '#F59E0B',
              }}
            />
            <span className="tabular-nums">{refreshing ? 'Đang tải...' : syncBadgeLabel}</span>
          </button>

          <button
            type="button"
            aria-pressed={soundEnabled}
            onClick={() => {
              const next = !soundEnabled;
              setSoundEnabled(next);
              if (next) playKdsNewTicketChime();
            }}
            className="min-h-[44px] px-3 rounded-xl border text-[13px] font-bold cursor-pointer"
            style={
              soundEnabled
                ? {
                    backgroundColor: 'var(--color-kds-success-subtle)',
                    borderColor: 'var(--color-kds-success-bg)',
                    color: '#86EFAC',
                  }
                : {
                    backgroundColor: 'var(--color-kds-surface-card)',
                    borderColor: 'var(--color-kds-border-subtle)',
                    color: 'var(--color-kds-text-secondary)',
                  }
            }
          >
            {soundEnabled ? '🔔 Âm báo: Bật' : '🔕 Âm báo: Tắt'}
          </button>

          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="min-h-[44px] px-3.5 rounded-xl text-[13px] font-extrabold cursor-pointer"
            style={{
              backgroundColor: 'var(--color-kds-danger-bg)',
              color: '#FFFFFF',
            }}
          >
            Báo hết món
          </button>

          {isManagement && (
            <>
              <Link
                href="/pos"
                className="inline-flex items-center justify-center min-h-[44px] px-3 rounded-xl border text-[13px] font-bold"
                style={{ borderColor: 'var(--color-kds-border-subtle)' }}
              >
                POS
              </Link>
              <Link
                href="/tables"
                className="inline-flex items-center justify-center min-h-[44px] px-3 rounded-xl border text-[13px] font-bold"
                style={{ borderColor: 'var(--color-kds-border-subtle)' }}
              >
                Sơ đồ bàn
              </Link>
              <Link
                href="/shift"
                className="inline-flex items-center justify-center min-h-[44px] px-3 rounded-xl border text-[13px] font-bold"
                style={{ borderColor: 'var(--color-kds-border-subtle)' }}
              >
                Ca làm việc
              </Link>
              <Link
                href="/admin/menu"
                className="inline-flex items-center justify-center min-h-[44px] px-3 rounded-xl border text-[13px] font-bold"
                style={{ borderColor: 'var(--color-kds-border-subtle)' }}
              >
                Quản trị
              </Link>
              <Link
                href="/admin/reports"
                className="inline-flex items-center justify-center min-h-[44px] px-3 rounded-xl border text-[13px] font-bold"
                style={{ borderColor: 'var(--color-kds-border-subtle)' }}
              >
                Báo cáo
              </Link>
            </>
          )}

          <button
            type="button"
            disabled={loggingOut}
            onClick={handleLogout}
            className="min-h-[44px] px-3.5 rounded-xl border text-[13px] font-bold cursor-pointer disabled:opacity-60"
            style={{ borderColor: 'var(--color-kds-border-subtle)' }}
          >
            {loggingOut ? 'Đang thoát...' : 'Đăng xuất'}
          </button>
        </div>
      </header>

      {/* Main Queue Area */}
      <main className="flex-1 w-full p-3 sm:p-4 space-y-3">
        {logoutError && (
          <div
            role="alert"
            className="rounded-xl border px-4 py-3 text-[13px] font-semibold flex flex-wrap items-center justify-between gap-2"
            style={{
              backgroundColor: 'var(--color-kds-void-bg)',
              borderColor: 'var(--color-kds-void-border)',
              color: '#FECACA',
            }}
          >
            <span>{logoutError}</span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={loggingOut}
                onClick={handleLogout}
                className="min-h-[44px] px-3 rounded-xl border text-[13px] font-bold cursor-pointer"
                style={{
                  backgroundColor: 'var(--color-kds-surface-card)',
                  borderColor: 'var(--color-kds-void-border)',
                }}
              >
                Thử đăng xuất lại
              </button>
              <button
                type="button"
                onClick={() => setLogoutError(null)}
                className="min-h-[44px] px-2 underline cursor-pointer"
              >
                Đóng
              </button>
            </div>
          </div>
        )}

        {networkError && (
          <div
            role="alert"
            className="rounded-xl border px-4 py-3 text-[14px] font-bold flex flex-wrap items-center justify-between gap-3"
            style={{
              backgroundColor: 'var(--color-kds-void-bg)',
              borderColor: 'var(--color-kds-void-border)',
              color: '#FECACA',
            }}
          >
            <span>⚠ {networkError}</span>
            <button
              type="button"
              disabled={refreshing}
              onClick={() => void fetchQueue('manual')}
              className="min-h-[44px] px-4 rounded-xl border text-[13px] font-extrabold cursor-pointer disabled:opacity-50"
              style={{
                backgroundColor: 'var(--color-kds-surface-card)',
                borderColor: 'var(--color-kds-void-border)',
                color: '#FFFFFF',
              }}
            >
              Tải lại hàng đợi
            </button>
          </div>
        )}

        {notice && (
          <div
            role="status"
            className="rounded-xl border px-4 py-2.5 text-[13px] font-bold flex items-center justify-between gap-3"
            style={
              notice.kind === 'warn'
                ? {
                    backgroundColor: 'var(--color-kds-note-bg)',
                    borderColor: 'var(--color-kds-note-border)',
                    color: '#FDE68A',
                  }
                : {
                    backgroundColor: 'var(--color-kds-success-subtle)',
                    borderColor: 'var(--color-kds-success-bg)',
                    color: '#86EFAC',
                  }
            }
          >
            <span>{notice.text}</span>
            <button
              type="button"
              onClick={() => setNotice(null)}
              className="min-h-[44px] px-2 underline cursor-pointer shrink-0"
            >
              Đóng
            </button>
          </div>
        )}

        {initialLoading ? (
          <div
            className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 lg:gap-4"
            aria-busy="true"
            aria-label="Đang tải hàng đợi pha chế"
          >
            {Array.from({ length: 3 }, (_, idx) => (
              <div
                key={idx}
                className="h-[240px] rounded-2xl border animate-pulse"
                style={{
                  backgroundColor: 'var(--color-kds-surface-card)',
                  borderColor: 'var(--color-kds-border-subtle)',
                }}
              />
            ))}
          </div>
        ) : !hasSucceededOnce ? null : visibleTickets.length === 0 ? (
          <section
            className="mx-auto my-12 w-full max-w-lg rounded-2xl border p-8 text-center space-y-2"
            style={{
              backgroundColor: 'var(--color-kds-surface-card)',
              borderColor: 'var(--color-kds-border-subtle)',
            }}
          >
            <p className="text-[20px] font-extrabold">Hiện chưa có phiếu pha chế nào</p>
            <p className="text-[14px]" style={{ color: 'var(--color-kds-text-secondary)' }}>
              Phiếu mới từ quầy POS sẽ tự động hiện ngay tại đây theo thứ tự gửi trước làm trước.
            </p>
          </section>
        ) : (
          <section
            aria-label="Hàng đợi phiếu pha chế"
            className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 lg:gap-4 items-start"
          >
            {visibleTickets.map((ticket) => {
              const key = ticketKey(ticket);
              return (
                <KdsTicketCard
                  key={key}
                  ticket={ticket}
                  clockOffsetMs={clockOffsetMs}
                  isNew={newTicketKeys.has(key)}
                  busyKeys={busyKeys}
                  cooldownKeys={cooldownKeys}
                  onAdvanceItems={handleAdvanceItems}
                />
              );
            })}
          </section>
        )}
      </main>

      <OutOfStockDrawer
        open={drawerOpen}
        sseOpen={sse.status === 'open'}
        catalogEventVersion={catalogEventVersion}
        onClose={() => setDrawerOpen(false)}
        onUnauthorized={handleUnauthorized}
        onForbidden={handleForbidden}
        onStatusMessage={(msg) => showNotice('info', msg)}
      />

      {logoutWarnings && (
        <LogoutWarningModal
          pendingSubmission={logoutWarnings.posPending}
          pendingShiftCommand={logoutWarnings.shiftPending}
          isOnPos={false}
          isOnShift={false}
          loggingOut={loggingOut}
          onReturnToPos={() => {
            setLogoutWarnings(null);
            router.push('/pos');
          }}
          onReturnToShift={() => {
            setLogoutWarnings(null);
            router.push('/shift');
          }}
          onConfirmForceLogout={() => void executeLogoutNow()}
          onClose={() => setLogoutWarnings(null)}
        />
      )}
    </div>
  );
}
