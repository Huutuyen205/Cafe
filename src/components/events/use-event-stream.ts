'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  createCoalescedReloader,
  getSseReconnectDelayMs,
  type CoalescedReloader,
} from '@/modules/kds/client-policy';

export type ServerEventName =
  | 'order.changed'
  | 'kds.changed'
  | 'catalog.changed'
  | 'floor.changed'
  | 'shift.changed';

export type EventStreamStatus = 'connecting' | 'open' | 'fallback' | 'closed';

export interface UseEventStreamOptions {
  enabled: boolean;
  events: readonly ServerEventName[];
  onEvent: (eventNames: readonly ServerEventName[]) => Promise<void> | void;
  onVisibilityRestore?: () => void;
  coalesceMs?: number;
}

export interface EventStreamHandle {
  status: EventStreamStatus;
  /** Call after a regular API request returns 2xx so a closed EventSource can politely retry. */
  notifyApiHealthy: () => void;
  /** Immediately close the EventSource (e.g. before logout). */
  closeNow: () => void;
}

const EVENT_STREAM_URL = '/api/v1/events/stream';

export function useEventStream(options: UseEventStreamOptions): EventStreamHandle {
  const { enabled, events, onEvent, onVisibilityRestore, coalesceMs = 80 } = options;
  const [streamStatus, setStreamStatus] = useState<EventStreamStatus>('connecting');

  const eventsKey = events.join(',');
  const onEventRef = useRef(onEvent);
  const onVisibilityRestoreRef = useRef(onVisibilityRestore);
  useEffect(() => {
    onEventRef.current = onEvent;
    onVisibilityRestoreRef.current = onVisibilityRestore;
  }, [onEvent, onVisibilityRestore]);

  const enabledRef = useRef(enabled);
  const sourceRef = useRef<EventSource | null>(null);
  const reopenTimerRef = useRef<number | null>(null);
  const reconnectAttemptRef = useRef(0);
  const needsReopenAfterCloseRef = useRef(false);
  const manuallyClosedRef = useRef(false);
  const pendingEventsRef = useRef<Set<ServerEventName>>(new Set());
  const reloaderRef = useRef<CoalescedReloader | null>(null);

  const clearReopenTimer = useCallback(() => {
    if (reopenTimerRef.current !== null) {
      window.clearTimeout(reopenTimerRef.current);
      reopenTimerRef.current = null;
    }
  }, []);

  const closeSourceOnly = useCallback(() => {
    clearReopenTimer();
    const existing = sourceRef.current;
    if (existing) {
      existing.close();
      sourceRef.current = null;
    }
  }, [clearReopenTimer]);

  const connectRef = useRef<() => void>(() => {});

  const closeNow = useCallback(() => {
    manuallyClosedRef.current = true;
    needsReopenAfterCloseRef.current = false;
    closeSourceOnly();
    reloaderRef.current?.dispose();
    setStreamStatus('closed');
  }, [closeSourceOnly]);

  const notifyApiHealthy = useCallback(() => {
    if (!enabledRef.current || manuallyClosedRef.current) return;
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
    if (typeof navigator !== 'undefined' && !navigator.onLine) return;
    if (!needsReopenAfterCloseRef.current) return;
    if (sourceRef.current && sourceRef.current.readyState !== EventSource.CLOSED) return;
    if (reopenTimerRef.current !== null) return;

    const delay = getSseReconnectDelayMs(reconnectAttemptRef.current);
    reconnectAttemptRef.current += 1;
    reopenTimerRef.current = window.setTimeout(() => {
      reopenTimerRef.current = null;
      if (!enabledRef.current || manuallyClosedRef.current) return;
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      if (typeof navigator !== 'undefined' && !navigator.onLine) return;
      connectRef.current();
    }, delay);
  }, []);

  useEffect(() => {
    enabledRef.current = enabled;
    const pendingEvents = pendingEventsRef.current;

    if (!enabled) {
      manuallyClosedRef.current = false;
      needsReopenAfterCloseRef.current = false;
      reconnectAttemptRef.current = 0;
      closeSourceOnly();
      reloaderRef.current?.dispose();
      reloaderRef.current = null;
      pendingEvents.clear();
      return;
    }

    if (typeof window === 'undefined' || typeof EventSource === 'undefined') {
      const t = window.setTimeout(() => setStreamStatus('fallback'), 0);
      return () => window.clearTimeout(t);
    }

    manuallyClosedRef.current = false;
    const subscribedEvents = eventsKey
      .split(',')
      .filter((name): name is ServerEventName => name.length > 0);

    const reloader = createCoalescedReloader({
      debounceMs: coalesceMs,
      run: async () => {
        if (!enabledRef.current || manuallyClosedRef.current) return;
        const batch = Array.from(pendingEvents);
        pendingEvents.clear();
        if (batch.length === 0) return;
        await onEventRef.current(batch);
      },
    });
    reloaderRef.current = reloader;

    const connect = () => {
      if (!enabledRef.current || manuallyClosedRef.current) return;
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        setStreamStatus('fallback');
        return;
      }

      closeSourceOnly();
      needsReopenAfterCloseRef.current = false;
      setStreamStatus('connecting');

      const es = new EventSource(EVENT_STREAM_URL, { withCredentials: true });
      sourceRef.current = es;

      es.addEventListener('open', () => {
        if (sourceRef.current !== es) return;
        reconnectAttemptRef.current = 0;
        needsReopenAfterCloseRef.current = false;
        clearReopenTimer();
        setStreamStatus('open');
      });

      es.addEventListener('error', () => {
        if (sourceRef.current !== es) return;
        setStreamStatus('fallback');
        if (es.readyState === EventSource.CLOSED) {
          // Browser stopped reconnecting (e.g. HTTP 401 or hard refusal).
          // Do not spam reconnects: let regular polling decide auth/logout,
          // and reopen politely via notifyApiHealthy() only if API stays alive.
          es.close();
          sourceRef.current = null;
          needsReopenAfterCloseRef.current = true;
        }
      });

      for (const eventName of subscribedEvents) {
        es.addEventListener(eventName, () => {
          if (sourceRef.current !== es) return;
          pendingEvents.add(eventName);
          reloader.trigger();
        });
      }
    };

    connectRef.current = connect;

    const initTimer = window.setTimeout(() => {
      if (typeof document === 'undefined' || document.visibilityState !== 'hidden') {
        connect();
      } else {
        setStreamStatus('closed');
      }
    }, 0);

    const onVisibilityChange = () => {
      if (!enabledRef.current || manuallyClosedRef.current) return;
      if (document.visibilityState === 'hidden') {
        needsReopenAfterCloseRef.current = false;
        closeSourceOnly();
        setStreamStatus('closed');
      } else {
        reconnectAttemptRef.current = 0;
        connect();
        onVisibilityRestoreRef.current?.();
      }
    };

    const onOffline = () => {
      if (!enabledRef.current || manuallyClosedRef.current) return;
      needsReopenAfterCloseRef.current = false;
      closeSourceOnly();
      setStreamStatus('fallback');
    };

    const onOnline = () => {
      if (!enabledRef.current || manuallyClosedRef.current) return;
      if (document.visibilityState === 'hidden') return;
      reconnectAttemptRef.current = 0;
      connect();
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('offline', onOffline);
    window.addEventListener('online', onOnline);

    return () => {
      enabledRef.current = false;
      window.clearTimeout(initTimer);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('online', onOnline);
      closeSourceOnly();
      reloader.dispose();
      reloaderRef.current = null;
      pendingEvents.clear();
    };
  }, [clearReopenTimer, closeSourceOnly, coalesceMs, enabled, eventsKey]);

  const status: EventStreamStatus = enabled ? streamStatus : 'closed';
  return { status, notifyApiHealthy, closeNow };
}
