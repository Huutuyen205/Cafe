'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  FLOOR_FETCH_TIMEOUT_MS,
  FloorFetchTimeoutError,
  fetchFloorJsonWithTimeout,
} from '@/components/floor/floor-utils';
import type { ApproverDto } from '@/modules/orders/pos-edit-rules';
import { mapPosError, type PosApiErrorBody } from '@/modules/orders/pos-utils';

export interface ApproversController {
  approvers: ApproverDto[];
  loading: boolean;
  error: string | null;
  loadedOnce: boolean;
  lockedUntilMs: number | null;
  remainingLockSeconds: number;
  setLockedUntilMs: (untilMs: number | null) => void;
  ensureLoaded: () => void;
  reload: () => Promise<void>;
}

/**
 * Shared hook for API-05 (GET /api/v1/auth/approvers) and live PIN lockout countdown (429 PIN_LOCKED).
 * Never caches or stores any PIN values.
 */
export function useApprovers(params: {
  onUnauthorized: () => void;
  onForbidden: () => void;
}): ApproversController {
  const { onUnauthorized, onForbidden } = params;
  const [approvers, setApprovers] = useState<ApproverDto[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loadedOnce, setLoadedOnce] = useState(false);
  const [lockedUntilMs, setLockedUntilMsRaw] = useState<number | null>(null);
  const [nowTickMs, setNowTickMs] = useState<number>(() => Date.now());

  const mountedRef = useRef(true);
  const abortRef = useRef<AbortController | null>(null);
  const loadedOnceRef = useRef(false);
  const loadingRef = useRef(false);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      abortRef.current?.abort();
    };
  }, []);

  const setLockedUntilMs = useCallback((untilMs: number | null) => {
    setNowTickMs(Date.now());
    setLockedUntilMsRaw(untilMs);
  }, []);

  // Live 1-second tick while PIN lockout is active (derives remaining seconds during render)
  useEffect(() => {
    if (!lockedUntilMs) return;
    const timer = window.setInterval(() => {
      const now = Date.now();
      setNowTickMs(now);
      if (now >= lockedUntilMs) {
        setLockedUntilMsRaw(null);
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [lockedUntilMs]);

  const remainingLockSeconds =
    lockedUntilMs !== null ? Math.max(0, Math.ceil((lockedUntilMs - nowTickMs) / 1000)) : 0;

  const reload = useCallback(async () => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    loadingRef.current = true;
    setLoading(true);
    setError(null);
    try {
      const res = await fetchFloorJsonWithTimeout<{ items?: ApproverDto[] } & PosApiErrorBody>(
        '/api/v1/auth/approvers',
        { credentials: 'include', cache: 'no-store', signal: controller.signal },
        FLOOR_FETCH_TIMEOUT_MS,
      );
      if (!mountedRef.current || controller.signal.aborted) return;
      if (!res.ok) {
        if (res.status === 401) {
          onUnauthorized();
          return;
        }
        if (res.status === 403) {
          onForbidden();
          return;
        }
        setError(
          mapPosError(res.status, res.data, 'Không tải được danh sách người duyệt PIN.').message,
        );
        return;
      }
      const items = Array.isArray(res.data?.items) ? res.data.items : [];
      setApprovers(items);
      loadedOnceRef.current = true;
      setLoadedOnce(true);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      if (!mountedRef.current) return;
      if (err instanceof FloorFetchTimeoutError) {
        setError('Quá thời gian tải danh sách người duyệt PIN. Vui lòng thử lại.');
      } else {
        setError('Mất kết nối khi tải danh sách người duyệt PIN.');
      }
    } finally {
      if (mountedRef.current && abortRef.current === controller) {
        abortRef.current = null;
        loadingRef.current = false;
        setLoading(false);
      }
    }
  }, [onForbidden, onUnauthorized]);

  const ensureLoaded = useCallback(() => {
    if (!loadedOnceRef.current && !loadingRef.current) {
      void reload();
    }
  }, [reload]);

  return {
    approvers,
    loading,
    error,
    loadedOnce,
    lockedUntilMs,
    remainingLockSeconds,
    setLockedUntilMs,
    ensureLoaded,
    reload,
  };
}
