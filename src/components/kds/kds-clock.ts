'use client';

import { useEffect, useState } from 'react';
import {
  formatElapsedMmSs,
  getElapsedSeconds,
  getServerNowMs,
  getTicketUrgency,
  getVoidRemainingSeconds,
  type KdsUrgencyLevel,
} from '@/modules/kds/client-policy';

type TickListener = (nowMs: number) => void;

const listeners = new Set<TickListener>();
let intervalId: number | null = null;

function subscribeSecondTick(listener: TickListener): () => void {
  listeners.add(listener);
  if (intervalId === null && typeof window !== 'undefined') {
    intervalId = window.setInterval(() => {
      const now = Date.now();
      for (const fn of listeners) {
        fn(now);
      }
    }, 1000);
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0 && intervalId !== null && typeof window !== 'undefined') {
      window.clearInterval(intervalId);
      intervalId = null;
    }
  };
}

/**
 * Leaf hook for the MM:SS text only. Keeps 1-second updates isolated to the clock span
 * so the queue grid and item rows do not re-render every second.
 */
export function useKdsElapsedText(sentAt: string, clockOffsetMs: number): string {
  const [text, setText] = useState(() =>
    formatElapsedMmSs(getElapsedSeconds(sentAt, getServerNowMs(Date.now(), clockOffsetMs))),
  );

  useEffect(() => {
    const compute = (localNowMs: number) => {
      const next = formatElapsedMmSs(
        getElapsedSeconds(sentAt, getServerNowMs(localNowMs, clockOffsetMs)),
      );
      setText((prev) => (prev === next ? prev : next));
    };
    compute(Date.now());
    return subscribeSecondTick(compute);
  }, [clockOffsetMs, sentAt]);

  return text;
}

/**
 * Leaf hook for void-only ticket countdown (BUG-064): shows remaining MM:SS until auto-hide (10:00 -> 00:00).
 */
export function useKdsVoidRemainingText(voidedAt: string, clockOffsetMs: number): string {
  const [text, setText] = useState(() =>
    formatElapsedMmSs(getVoidRemainingSeconds(voidedAt, getServerNowMs(Date.now(), clockOffsetMs))),
  );

  useEffect(() => {
    const compute = (localNowMs: number) => {
      const next = formatElapsedMmSs(
        getVoidRemainingSeconds(voidedAt, getServerNowMs(localNowMs, clockOffsetMs)),
      );
      setText((prev) => (prev === next ? prev : next));
    };
    compute(Date.now());
    return subscribeSecondTick(compute);
  }, [clockOffsetMs, voidedAt]);

  return text;
}

/**
 * Urgency hook for a single ticket card. Only causes a card re-render when crossing
 * 05:00 (normal -> warning) or 10:00 (warning -> danger).
 */
export function useKdsTicketUrgency(sentAt: string, clockOffsetMs: number): KdsUrgencyLevel {
  const [urgency, setUrgency] = useState<KdsUrgencyLevel>(() =>
    getTicketUrgency(getElapsedSeconds(sentAt, getServerNowMs(Date.now(), clockOffsetMs))),
  );

  useEffect(() => {
    const compute = (localNowMs: number) => {
      const next = getTicketUrgency(
        getElapsedSeconds(sentAt, getServerNowMs(localNowMs, clockOffsetMs)),
      );
      setUrgency((prev) => (prev === next ? prev : next));
    };
    compute(Date.now());
    return subscribeSecondTick(compute);
  }, [clockOffsetMs, sentAt]);

  return urgency;
}
