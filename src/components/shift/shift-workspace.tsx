'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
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
import { OpenShiftModal } from '@/components/pos/open-shift-modal';
import { ROLE_LABELS, type UserPublicDto, type UserRoleType } from '@/modules/auth/schemas';
import {
  formatDateTimeVn,
  formatVnd,
} from '@/modules/orders/pos-utils';
import type { CurrentShiftDto, ShiftDetailDto } from '@/modules/shifts/schemas';
import {
  clearOtherUsersShiftPending,
  clearPendingShiftCommand,
  evaluateShiftActionGate,
  loadPendingShiftCommand,
  mapShiftError,
  savePendingShiftCommandIfAllowed,
  SHIFT_POLL_INTERVAL_MS,
  shouldShowTopPendingBanner,
  type PendingShiftCommand,
  type ShiftApiErrorBody,
} from '@/modules/shifts/shift-client-rules';
import { BlindCloseShiftModal } from './blind-close-shift-modal';
import { ShiftExplanationForm } from './shift-explanation-form';
import { ShiftHistoryPanel } from './shift-history-panel';
import { ShiftReceiptCard } from './shift-receipt-card';
import { ShiftVarianceBadge } from './shift-variance-badge';

export const SHIFT_ROLES: readonly UserRoleType[] = ['OWNER', 'MANAGER', 'CASHIER'];
const SHIFT_SSE_EVENTS: readonly ServerEventName[] = ['shift.changed', 'floor.changed'];
const WRITE_TIMEOUT_MS = 15000;

type ShiftTab = 'current' | 'history';
type AccessState =
  | { kind: 'ok' }
  | { kind: 'verifying' }
  | { kind: 'denied'; message: string }
  | { kind: 'error'; message: string };

export function ShiftWorkspace({ currentUser }: { currentUser: UserPublicDto }) {
  const router = useRouter();
  const isAdmin = currentUser.role === 'OWNER' || currentUser.role === 'MANAGER';

  const [activeTab, setActiveTab] = useState<ShiftTab>('current');
  const [shiftState, setShiftState] = useState<CurrentShiftDto>({
    shift: null,
    pendingExplanation: null,
  });
  const [initialLoading, setInitialLoading] = useState(true);
  const [hasSucceededOnce, setHasSucceededOnce] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [networkError, setNetworkError] = useState<string | null>(null);
  const [lastUpdatedAt, setLastUpdatedAt] = useState<Date | null>(null);
  const [accessState, setAccessState] = useState<AccessState>({ kind: 'ok' });

  // Closing receipt persists across periodic reloads and SSE events (Rule 5).
  const [closedReceipt, setClosedReceipt] = useState<ShiftDetailDto | null>(null);
  const [closingShift, setClosingShift] = useState<CurrentShiftDto['shift']>(null);
  const [historyRefreshSignal, setHistoryRefreshSignal] = useState(0);

  // User-scoped pending shift command recovered from sessionStorage (Rule 3).
  const [pendingCommand, setPendingCommand] = useState<PendingShiftCommand | null>(() => {
    if (typeof window === 'undefined') return null;
    clearOtherUsersShiftPending(window.sessionStorage, currentUser.id);
    return loadPendingShiftCommand(window.sessionStorage, currentUser.id);
  });
  const [retryingPending, setRetryingPending] = useState(false);
  const [pendingError, setPendingError] = useState<string | null>(null);
  const retryingPendingRef = useRef(false);

  const [notice, setNotice] = useState<{ kind: 'ok' | 'warn'; text: string } | null>(null);
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState<string | null>(null);
  const [logoutWarnings, setLogoutWarnings] = useState<LogoutPendingWarnings | null>(null);

  const recoveryCardRef = useRef<HTMLElement | null>(null);
  const loadSeqRef = useRef(0);
  const loadAbortRef = useRef<AbortController | null>(null);
  const verifyAbortRef = useRef<AbortController | null>(null);
  const pollIntervalRef = useRef<number | null>(null);
  const pollingBusyRef = useRef(false);
  const sseFollowUpPendingRef = useRef(false);
  const accessRevokedRef = useRef(false);
  const mountedRef = useRef(true);
  const notifySseHealthyRef = useRef<() => void>(() => {});
  const closeSseRef = useRef<() => void>(() => {});
  const runFollowUpPollRef = useRef<() => void>(() => {});

  const clearSensitiveAndStop = useCallback(() => {
    accessRevokedRef.current = true;
    closeSseRef.current();
    loadSeqRef.current += 1;
    loadAbortRef.current?.abort();
    pollingBusyRef.current = false;
    sseFollowUpPendingRef.current = false;
    if (pollIntervalRef.current !== null) {
      window.clearInterval(pollIntervalRef.current);
      pollIntervalRef.current = null;
    }
    setShiftState({ shift: null, pendingExplanation: null });
    setClosedReceipt(null);
    setClosingShift(null);
    setHasSucceededOnce(false);
    setInitialLoading(false);
    setRefreshing(false);
    setLastUpdatedAt(null);
    setNetworkError(null);
    setLogoutError(null);
  }, []);

  const verifyAccessAfterForbidden = useCallback(async () => {
    verifyAbortRef.current?.abort();
    const controller = new AbortController();
    verifyAbortRef.current = controller;
    setAccessState({ kind: 'verifying' });
    try {
      const result = await reverifyRoleAfterForbidden(SHIFT_ROLES, controller.signal);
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

  const fetchCurrentShift = useCallback(
    async (mode: 'initial' | 'manual' | 'poll') => {
      if (accessRevokedRef.current) return;
      if (
        mode === 'poll' &&
        typeof document !== 'undefined' &&
        document.visibilityState === 'hidden'
      ) {
        return;
      }
      if (mode === 'poll' && pollingBusyRef.current) return;
      if (mode === 'poll' && typeof navigator !== 'undefined' && !navigator.onLine) {
        setNetworkError('Mất kết nối mạng — thông tin ca có thể chưa phải mới nhất.');
        return;
      }

      const seq = ++loadSeqRef.current;
      if (mode !== 'poll') {
        loadAbortRef.current?.abort();
      }
      const controller = new AbortController();
      loadAbortRef.current = controller;
      pollingBusyRef.current = true;
      if (mode === 'manual') setRefreshing(true);

      try {
        const res = await fetchFloorJsonWithTimeout<CurrentShiftDto & ShiftApiErrorBody>(
          '/api/v1/shifts/current',
          {
            credentials: 'include',
            cache: 'no-store',
            signal: controller.signal,
          },
          FLOOR_FETCH_TIMEOUT_MS,
        );
        if (!mountedRef.current || accessRevokedRef.current || seq !== loadSeqRef.current) return;
        if (!res.ok) {
          if (res.status === 401) {
            handleUnauthorized();
            return;
          }
          if (res.status === 403) {
            handleForbidden();
            return;
          }
          setNetworkError(
            mapShiftError(res.status, res.data, 'Không tải được trạng thái ca làm việc.').message,
          );
          return;
        }
        if (!res.data || !('shift' in res.data)) {
          setNetworkError('Dữ liệu ca làm việc trả về không hợp lệ. Vui lòng tải lại.');
          return;
        }
        // Rule 5: Updating current shift state NEVER clears `closedReceipt`.
        setShiftState({
          shift: res.data.shift ?? null,
          pendingExplanation: res.data.pendingExplanation ?? null,
        });
        setHasSucceededOnce(true);
        setNetworkError(null);
        setLastUpdatedAt(new Date());
        notifySseHealthyRef.current();
      } catch (err) {
        if (!mountedRef.current || accessRevokedRef.current || seq !== loadSeqRef.current) return;
        if (err instanceof FloorFetchTimeoutError) {
          setNetworkError(
            'Quá thời gian kết nối máy chủ — thông tin ca có thể chưa phải mới nhất.',
          );
          return;
        }
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setNetworkError('Mất kết nối máy chủ — thông tin ca có thể chưa phải mới nhất.');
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
    [handleForbidden, handleUnauthorized],
  );

  const handleSseEvent = useCallback(
    async (events: readonly ServerEventName[]) => {
      if (accessRevokedRef.current) return;
      if (events.includes('shift.changed')) {
        setHistoryRefreshSignal((n) => n + 1);
      }
      if (pollingBusyRef.current) {
        sseFollowUpPendingRef.current = true;
        return;
      }
      await fetchCurrentShift('poll');
    },
    [fetchCurrentShift],
  );

  const handleVisibilityRestore = useCallback(() => {
    if (accessRevokedRef.current) return;
    void fetchCurrentShift('poll');
  }, [fetchCurrentShift]);

  const sse = useEventStream({
    enabled: accessState.kind === 'ok' && !loggingOut,
    events: SHIFT_SSE_EVENTS,
    onEvent: handleSseEvent,
    onVisibilityRestore: handleVisibilityRestore,
  });

  useEffect(() => {
    notifySseHealthyRef.current = sse.notifyApiHealthy;
    closeSseRef.current = sse.closeNow;
    runFollowUpPollRef.current = () => void fetchCurrentShift('poll');
  }, [fetchCurrentShift, sse.closeNow, sse.notifyApiHealthy]);

  useEffect(() => {
    mountedRef.current = true;
    const start = window.setTimeout(() => {
      void fetchCurrentShift('initial');
    }, 0);
    // Rule 8: SSE + 5-second fallback polling.
    pollIntervalRef.current = window.setInterval(() => {
      void fetchCurrentShift('poll');
    }, SHIFT_POLL_INTERVAL_MS);

    const onOffline = () => {
      if (accessRevokedRef.current) return;
      setNetworkError('Mất kết nối mạng — thông tin ca có thể chưa phải mới nhất.');
    };
    const onOnline = () => {
      if (accessRevokedRef.current) return;
      void fetchCurrentShift('manual');
    };
    window.addEventListener('offline', onOffline);
    window.addEventListener('online', onOnline);

    return () => {
      mountedRef.current = false;
      window.clearTimeout(start);
      if (pollIntervalRef.current !== null) {
        window.clearInterval(pollIntervalRef.current);
        pollIntervalRef.current = null;
      }
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('online', onOnline);
      loadAbortRef.current?.abort();
      verifyAbortRef.current?.abort();
    };
  }, [fetchCurrentShift]);

  const clearPendingNow = useCallback(() => {
    if (typeof window !== 'undefined') {
      clearPendingShiftCommand(window.sessionStorage, currentUser.id);
    }
    setPendingCommand(null);
    setPendingError(null);
  }, [currentUser.id]);

  // BUG-056: Invalidate any in-flight GET /shifts/current before applying an authoritative
  // write result so a slower stale GET can never overwrite the newly opened shift,
  // while cleanly resetting pollingBusyRef, loading flags, and draining queued SSE follow-up.
  const applyAuthoritativeOpenShift = useCallback((nextShift: CurrentShiftDto) => {
    loadSeqRef.current += 1;
    loadAbortRef.current?.abort();
    loadAbortRef.current = null;
    pollingBusyRef.current = false;
    setInitialLoading(false);
    setRefreshing(false);
    setShiftState(nextShift);
    setHasSucceededOnce(true);
    setNetworkError(null);
    setLastUpdatedAt(new Date());
    notifySseHealthyRef.current();
    if (sseFollowUpPendingRef.current && !accessRevokedRef.current) {
      sseFollowUpPendingRef.current = false;
      runFollowUpPollRef.current();
    }
  }, []);

  const focusRecoveryCard = useCallback(() => {
    recoveryCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    recoveryCardRef.current?.focus();
  }, []);

  // Rule 3 & BUG-061: Replay an uncertain close/open/explain command with the EXACT same idempotencyKey
  // even if page reloaded and GET /shifts/current returned "chưa có ca", guarded synchronously by ref.
  const handleReplayPendingCommand = async () => {
    if (!pendingCommand || retryingPendingRef.current) return;
    retryingPendingRef.current = true;
    setRetryingPending(true);
    setPendingError(null);

    const submittingCmd: PendingShiftCommand = { ...pendingCommand, status: 'submitting' };
    if (typeof window !== 'undefined') {
      savePendingShiftCommandIfAllowed(window.sessionStorage, submittingCmd);
    }

    try {
      if (pendingCommand.kind === 'close') {
        const res = await fetchFloorJsonWithTimeout<{ shift?: ShiftDetailDto } & ShiftApiErrorBody>(
          '/api/v1/shifts/current/close',
          {
            method: 'POST',
            credentials: 'include',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              idempotencyKey: pendingCommand.idempotencyKey,
              shiftId: pendingCommand.shiftId,
              countedCash: pendingCommand.countedCash,
            }),
          },
          WRITE_TIMEOUT_MS,
        );

        if (!res.ok) {
          if (res.status === 401) {
            savePendingShiftCommandIfAllowed(window.sessionStorage, { ...pendingCommand, status: 'uncertain' });
            handleUnauthorized();
            return;
          }
          if (res.status === 403) {
            savePendingShiftCommandIfAllowed(window.sessionStorage, { ...pendingCommand, status: 'uncertain' });
            handleForbidden();
            return;
          }
          const mapped = mapShiftError(res.status, res.data, 'Không thể gửi lại lệnh chốt ca.');
          if (mapped.keepPendingKey) {
            savePendingShiftCommandIfAllowed(window.sessionStorage, { ...pendingCommand, status: 'uncertain' });
            setPendingError(mapped.message);
            return;
          }
          clearPendingNow();
          setNotice({ kind: 'warn', text: mapped.message });
          await fetchCurrentShift('manual');
          setHistoryRefreshSignal((n) => n + 1);
          return;
        }

        if (!res.data?.shift) {
          savePendingShiftCommandIfAllowed(window.sessionStorage, { ...pendingCommand, status: 'uncertain' });
          setPendingError('Phản hồi chốt ca không đầy đủ. Vui lòng thử lại.');
          return;
        }

        clearPendingNow();
        setClosedReceipt(res.data.shift);
        setNotice({ kind: 'ok', text: 'Đã nhận lại đúng biên bản chốt ca từ máy chủ.' });
        await fetchCurrentShift('manual');
        setHistoryRefreshSignal((n) => n + 1);
        return;
      }

      if (pendingCommand.kind === 'open') {
        const res = await fetchFloorJsonWithTimeout<CurrentShiftDto & ShiftApiErrorBody>(
          '/api/v1/shifts/open',
          {
            method: 'POST',
            credentials: 'include',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              idempotencyKey: pendingCommand.idempotencyKey,
              openingCash: pendingCommand.openingCash,
            }),
          },
          WRITE_TIMEOUT_MS,
        );

        if (!res.ok) {
          if (res.status === 401) {
            savePendingShiftCommandIfAllowed(window.sessionStorage, { ...pendingCommand, status: 'uncertain' });
            handleUnauthorized();
            return;
          }
          if (res.status === 403) {
            savePendingShiftCommandIfAllowed(window.sessionStorage, { ...pendingCommand, status: 'uncertain' });
            handleForbidden();
            return;
          }
          const mapped = mapShiftError(res.status, res.data, 'Không thể gửi lại lệnh mở ca.');
          if (mapped.keepPendingKey) {
            savePendingShiftCommandIfAllowed(window.sessionStorage, { ...pendingCommand, status: 'uncertain' });
            setPendingError(mapped.message);
            return;
          }
          clearPendingNow();
          setNotice({ kind: 'warn', text: mapped.message });
          await fetchCurrentShift('manual');
          setHistoryRefreshSignal((n) => n + 1);
          return;
        }

        if (!res.data?.shift) {
          savePendingShiftCommandIfAllowed(window.sessionStorage, { ...pendingCommand, status: 'uncertain' });
          setPendingError('Phản hồi mở ca không đầy đủ. Vui lòng thử lại.');
          return;
        }

        clearPendingNow();
        applyAuthoritativeOpenShift(res.data);
        setNotice({ kind: 'ok', text: 'Đã xác nhận mở ca thành công với khóa cũ.' });
        setHistoryRefreshSignal((n) => n + 1);
        return;
      }

      if (pendingCommand.kind === 'explain') {
        const res = await fetchFloorJsonWithTimeout<{ shift?: ShiftDetailDto } & ShiftApiErrorBody>(
          `/api/v1/shifts/${encodeURIComponent(pendingCommand.shiftId)}/explanation`,
          {
            method: 'POST',
            credentials: 'include',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              idempotencyKey: pendingCommand.idempotencyKey,
              explanation: pendingCommand.explanation,
            }),
          },
          WRITE_TIMEOUT_MS,
        );

        if (!res.ok) {
          if (res.status === 401) {
            savePendingShiftCommandIfAllowed(window.sessionStorage, { ...pendingCommand, status: 'uncertain' });
            handleUnauthorized();
            return;
          }
          if (res.status === 403) {
            savePendingShiftCommandIfAllowed(window.sessionStorage, { ...pendingCommand, status: 'uncertain' });
            handleForbidden();
            return;
          }
          const mapped = mapShiftError(res.status, res.data, 'Không thể gửi lại giải trình.');
          if (mapped.keepPendingKey) {
            savePendingShiftCommandIfAllowed(window.sessionStorage, { ...pendingCommand, status: 'uncertain' });
            setPendingError(mapped.message);
            return;
          }
          clearPendingNow();
          setNotice({ kind: 'warn', text: mapped.message });
          await fetchCurrentShift('manual');
          setHistoryRefreshSignal((n) => n + 1);
          return;
        }

        if (!res.data?.shift) {
          savePendingShiftCommandIfAllowed(window.sessionStorage, { ...pendingCommand, status: 'uncertain' });
          setPendingError('Phản hồi giải trình không đầy đủ. Vui lòng thử lại.');
          return;
        }

        clearPendingNow();
        setClosedReceipt(res.data.shift);
        setNotice({ kind: 'ok', text: 'Đã xác nhận lưu giải trình chênh lệch.' });
        await fetchCurrentShift('manual');
        setHistoryRefreshSignal((n) => n + 1);
      }
    } catch (err) {
      if (typeof window !== 'undefined') {
        savePendingShiftCommandIfAllowed(window.sessionStorage, { ...pendingCommand, status: 'uncertain' });
      }
      if (err instanceof FloorFetchTimeoutError) {
        setPendingError('Quá thời gian chờ phản hồi máy chủ. Khóa gửi vẫn được giữ nguyên — thử lại sau.');
      } else {
        setPendingError('Mất kết nối máy chủ. Khóa gửi vẫn được giữ nguyên — kiểm tra mạng rồi thử lại.');
      }
    } finally {
      retryingPendingRef.current = false;
      setRetryingPending(false);
    }
  };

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
    const warnings = getLogoutPendingWarningsForUser(currentUser.id, null, pendingCommand);
    if (warnings) {
      setLogoutWarnings(warnings);
      return;
    }
    void executeLogoutNow();
  };

  if (accessState.kind !== 'ok') {
    return (
      <main
        className="min-h-screen flex items-center justify-center p-6"
        style={{ backgroundColor: 'var(--color-bg-canvas)' }}
      >
        <div
          className="w-full max-w-md rounded-2xl border p-6 text-center space-y-4"
          style={{
            backgroundColor: 'var(--color-surface-card)',
            borderColor: 'var(--color-border-subtle)',
          }}
        >
          {accessState.kind === 'verifying' ? (
            <p className="text-[14px] font-medium" style={{ color: 'var(--color-text-secondary)' }}>
              Đang kiểm tra lại quyền truy cập...
            </p>
          ) : (
            <>
              <h1 className="text-[18px] font-bold">Không có quyền truy cập</h1>
              <p
                role="alert"
                className="text-[13px] font-medium"
                style={{ color: 'var(--color-status-danger-text)' }}
              >
                {accessState.message}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => void verifyAccessAfterForbidden()}
                  className="min-h-[44px] px-4 rounded-xl border text-[13px] font-semibold cursor-pointer"
                  style={{
                    backgroundColor: 'var(--color-surface-subtle)',
                    borderColor: 'var(--color-border-strong)',
                  }}
                >
                  Kiểm tra lại quyền
                </button>
                <button
                  type="button"
                  onClick={() => router.replace('/login')}
                  className="min-h-[44px] px-4 rounded-xl text-[13px] font-bold cursor-pointer"
                  style={{
                    backgroundColor: 'var(--color-brand-primary)',
                    color: 'var(--color-brand-primary-fg)',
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

  const showTopPendingBanner = shouldShowTopPendingBanner({
    pending: pendingCommand,
    activeTab,
    initialLoading,
    hasSucceededOnce,
    hasOpenShift: shiftState.shift !== null,
    pendingExplanationShiftId: shiftState.pendingExplanation?.shiftId ?? null,
    closedReceiptId: closedReceipt?.id ?? null,
    closedReceiptRequiresExplanation: Boolean(closedReceipt?.explanationRequired),
  });

  const closeGate = shiftState.shift
    ? evaluateShiftActionGate(pendingCommand, { kind: 'close', shiftId: shiftState.shift.id })
    : null;
  const closeButtonBlocked = Boolean(closeGate && closeGate.mode !== 'allow_new');

  return (
    <div className="min-h-screen flex flex-col">
      <header
        className="border-b px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-2.5"
        style={{
          backgroundColor: 'var(--color-brand-primary)',
          borderColor: 'var(--color-brand-primary-hover)',
          color: 'var(--color-brand-primary-fg)',
        }}
      >
        <div className="flex flex-wrap items-center gap-2.5 min-w-0">
          <span className="text-[17px] sm:text-[18px] font-bold tracking-tight">
            Quản lý ca làm việc
          </span>
          <span
            className="rounded-full px-2.5 py-0.5 text-[12px] font-semibold truncate max-w-[220px]"
            style={{ backgroundColor: 'var(--color-brand-accent)', color: '#FFFFFF' }}
          >
            {currentUser.fullName} · {ROLE_LABELS[currentUser.role]}
          </span>
        </div>

        <nav aria-label="Điều hướng màn hình ca" className="flex flex-wrap items-center gap-2">
          <Link
            href="/pos"
            className="inline-flex items-center justify-center min-h-[44px] px-3 rounded-xl border text-[13px] font-semibold"
            style={{ borderColor: 'rgba(255,253,249,0.35)' }}
          >
            Quầy POS
          </Link>
          <Link
            href="/tables"
            className="inline-flex items-center justify-center min-h-[44px] px-3 rounded-xl border text-[13px] font-semibold"
            style={{ borderColor: 'rgba(255,253,249,0.35)' }}
          >
            Sơ đồ bàn
          </Link>
          {isAdmin && (
            <>
              <Link
                href="/kds"
                className="inline-flex items-center justify-center min-h-[44px] px-3 rounded-xl border text-[13px] font-semibold"
                style={{ borderColor: 'rgba(255,253,249,0.35)' }}
              >
                KDS
              </Link>
              <Link
                href="/admin/menu"
                className="inline-flex items-center justify-center min-h-[44px] px-3 rounded-xl border text-[13px] font-semibold"
                style={{ borderColor: 'rgba(255,253,249,0.35)' }}
              >
                Quản trị
              </Link>
              <Link
                href="/admin/reports"
                className="inline-flex items-center justify-center min-h-[44px] px-3 rounded-xl border text-[13px] font-semibold"
                style={{ borderColor: 'rgba(255,253,249,0.35)' }}
              >
                Báo cáo
              </Link>
            </>
          )}
          <button
            type="button"
            disabled={loggingOut}
            onClick={handleLogout}
            className="inline-flex items-center justify-center min-h-[44px] px-3 rounded-xl border text-[13px] font-semibold cursor-pointer disabled:opacity-60"
            style={{ borderColor: 'rgba(255,253,249,0.35)' }}
          >
            {loggingOut ? 'Đang thoát...' : 'Đăng xuất'}
          </button>
        </nav>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-5 space-y-5">
        {/* Heading + connection badge */}
        <section className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-[22px] sm:text-[24px] font-bold">
              Ca làm việc & Chốt ca mù
            </h1>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-[12px]">
              <span
                role="status"
                className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-semibold"
                style={
                  networkError
                    ? {
                        backgroundColor: 'var(--color-status-danger-subtle)',
                        color: 'var(--color-status-danger-text)',
                      }
                    : sse.status === 'open'
                      ? {
                          backgroundColor: 'var(--color-status-success-subtle)',
                          color: 'var(--color-status-success-text)',
                        }
                      : {
                          backgroundColor: 'var(--color-status-warning-subtle)',
                          color: 'var(--color-status-warning-text)',
                        }
                }
              >
                <span
                  aria-hidden="true"
                  className="inline-block w-2 h-2 rounded-full"
                  style={{
                    backgroundColor: networkError
                      ? 'var(--color-status-danger)'
                      : sse.status === 'open'
                        ? 'var(--color-status-success)'
                        : 'var(--color-status-warning)',
                  }}
                />
                {networkError
                  ? 'Mất kết nối'
                  : sse.status === 'open'
                    ? lastUpdatedAt
                      ? `Trực tuyến · dự phòng 5s · ${formatTimeVn(lastUpdatedAt)}`
                      : 'Trực tuyến · dự phòng 5s'
                    : lastUpdatedAt
                      ? `Đồng bộ 5s · ${formatTimeVn(lastUpdatedAt)}`
                      : 'Đồng bộ 5s'}
              </span>
            </div>
          </div>

          <button
            type="button"
            disabled={refreshing}
            onClick={() => {
              void fetchCurrentShift('manual');
              if (isAdmin && activeTab === 'history') {
                setHistoryRefreshSignal((n) => n + 1);
              }
            }}
            className="min-h-[44px] px-4 rounded-xl border text-[13px] font-semibold cursor-pointer disabled:opacity-50"
            style={{
              backgroundColor: 'var(--color-surface-card)',
              borderColor: 'var(--color-border-strong)',
            }}
          >
            {refreshing ? 'Đang tải...' : 'Tải lại'}
          </button>
        </section>

        {/* Tabs for OWNER / MANAGER only (Rule 13: CASHIER does NOT see history tab or call API-54) */}
        {isAdmin && (
          <div
            role="tablist"
            aria-label="Chế độ xem ca làm việc"
            className="flex items-center gap-2 border-b pb-2"
            style={{ borderColor: 'var(--color-border-subtle)' }}
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'current'}
              onClick={() => setActiveTab('current')}
              className="min-h-[44px] px-4 rounded-xl text-[14px] font-bold cursor-pointer transition-colors"
              style={
                activeTab === 'current'
                  ? {
                      backgroundColor: 'var(--color-brand-accent-subtle)',
                      color: 'var(--color-brand-accent-text)',
                      border: '1px solid var(--color-brand-accent)',
                    }
                  : {
                      backgroundColor: 'transparent',
                      color: 'var(--color-text-secondary)',
                      border: '1px solid transparent',
                    }
              }
            >
              Ca hiện tại
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'history'}
              onClick={() => setActiveTab('history')}
              className="min-h-[44px] px-4 rounded-xl text-[14px] font-bold cursor-pointer transition-colors"
              style={
                activeTab === 'history'
                  ? {
                      backgroundColor: 'var(--color-brand-accent-subtle)',
                      color: 'var(--color-brand-accent-text)',
                      border: '1px solid var(--color-brand-accent)',
                    }
                  : {
                      backgroundColor: 'transparent',
                      color: 'var(--color-text-secondary)',
                      border: '1px solid transparent',
                    }
              }
            >
              Lịch sử ca
            </button>
          </div>
        )}

        {logoutError && (
          <div
            role="alert"
            className="rounded-xl border px-4 py-3 text-[13px] font-semibold flex flex-wrap items-center justify-between gap-2"
            style={{
              backgroundColor: 'var(--color-status-danger-subtle)',
              borderColor: 'var(--color-status-danger)',
              color: 'var(--color-status-danger-text)',
            }}
          >
            <span>{logoutError}</span>
            <button
              type="button"
              onClick={handleLogout}
              className="min-h-[44px] px-3.5 rounded-xl border text-[13px] font-bold cursor-pointer"
              style={{
                backgroundColor: 'var(--color-surface-card)',
                borderColor: 'var(--color-status-danger)',
              }}
            >
              Thử đăng xuất lại
            </button>
          </div>
        )}

        {networkError && (
          <div
            role="alert"
            className="rounded-xl border px-4 py-3 text-[13px] font-semibold flex flex-wrap items-center justify-between gap-2"
            style={{
              backgroundColor: 'var(--color-status-danger-subtle)',
              borderColor: 'var(--color-status-danger)',
              color: 'var(--color-status-danger-text)',
            }}
          >
            <span>{networkError}</span>
            <button
              type="button"
              disabled={refreshing}
              onClick={() => void fetchCurrentShift('manual')}
              className="min-h-[44px] px-4 rounded-xl border text-[13px] font-bold cursor-pointer"
              style={{
                backgroundColor: 'var(--color-surface-card)',
                borderColor: 'var(--color-status-danger)',
              }}
            >
              Kết nối lại
            </button>
          </div>
        )}

        {notice && (
          <div
            role="status"
            className="rounded-xl border px-4 py-3 text-[13px] font-semibold flex flex-wrap items-center justify-between gap-2"
            style={
              notice.kind === 'ok'
                ? {
                    backgroundColor: 'var(--color-status-success-subtle)',
                    borderColor: 'var(--color-status-success)',
                    color: 'var(--color-status-success-text)',
                  }
                : {
                    backgroundColor: 'var(--color-status-warning-subtle)',
                    borderColor: 'var(--color-status-warning)',
                    color: 'var(--color-status-warning-text)',
                  }
            }
          >
            <span>{notice.text}</span>
            <button
              type="button"
              onClick={() => setNotice(null)}
              className="min-h-[44px] px-2 underline cursor-pointer"
            >
              Đóng
            </button>
          </div>
        )}

        {/* Rule 3 & BUG-057: Recovery card always visible across tabs/loading/offline so user is never trapped */}
        {showTopPendingBanner && pendingCommand && (
          <section
            ref={recoveryCardRef}
            id="shift-pending-recovery-card"
            tabIndex={-1}
            role="alert"
            aria-label="Khôi phục lệnh ca chưa rõ phản hồi"
            className="max-w-2xl mx-auto w-full rounded-2xl border-2 p-5 space-y-3"
            style={{
              backgroundColor: 'var(--color-status-warning-subtle)',
              borderColor: 'var(--color-status-warning)',
              color: 'var(--color-status-warning-text)',
            }}
          >
            <div className="space-y-1">
              <h2 className="text-[16px] font-bold">
                {pendingCommand.kind === 'close'
                  ? 'Lệnh chốt ca trước chưa nhận được biên bản phản hồi'
                  : pendingCommand.kind === 'open'
                    ? 'Lệnh mở ca trước chưa nhận được phản hồi'
                    : 'Lệnh gửi giải trình trước chưa nhận được phản hồi'}
              </h2>
              <p className="text-[13px]">
                {pendingCommand.kind === 'close' ? (
                  <>
                    Số thực đếm đã gửi:{' '}
                    <strong className="tabular-nums">
                      {formatVnd(pendingCommand.countedCash)}
                    </strong>
                    . Dù màn hình đang hiện trạng thái nào, bạn cần bấm gửi lại cùng khóa để nhận
                    đúng biên bản đối soát từ máy chủ (không chốt lặp hay ghi đè khóa cũ).
                  </>
                ) : pendingCommand.kind === 'open' ? (
                  <>
                    Tiền đầu két đã gửi:{' '}
                    <strong className="tabular-nums">
                      {formatVnd(pendingCommand.openingCash)}
                    </strong>
                    . Bấm gửi lại cùng khóa để xác nhận kết quả từ máy chủ.
                  </>
                ) : (
                  <>
                    Nội dung giải trình đã lưu tạm. Bấm gửi lại cùng khóa để xác nhận máy chủ đã
                    ghi nhận.
                  </>
                )}
              </p>
            </div>

            {pendingError && (
              <p
                className="rounded-xl border p-3 text-[13px] font-semibold"
                style={{
                  backgroundColor: 'var(--color-status-danger-subtle)',
                  borderColor: 'var(--color-status-danger)',
                  color: 'var(--color-status-danger-text)',
                }}
              >
                {pendingError}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={retryingPending}
                onClick={() => void handleReplayPendingCommand()}
                className="min-h-[48px] px-5 rounded-xl text-[14px] font-bold cursor-pointer disabled:opacity-50"
                style={{
                  backgroundColor: 'var(--color-brand-primary)',
                  color: 'var(--color-brand-primary-fg)',
                }}
              >
                {retryingPending
                  ? 'Đang gửi lại...'
                  : pendingCommand.kind === 'close'
                    ? 'Gửi lại cùng khóa để nhận biên bản'
                    : 'Gửi lại cùng khóa'}
              </button>
              <button
                type="button"
                disabled={retryingPending}
                onClick={clearPendingNow}
                className="min-h-[44px] px-4 rounded-xl border text-[13px] font-semibold cursor-pointer disabled:opacity-40"
                style={{
                  backgroundColor: 'var(--color-surface-card)',
                  borderColor: 'var(--color-border-strong)',
                  color: 'var(--color-text-secondary)',
                }}
              >
                Bỏ lệnh chờ
              </button>
            </div>
          </section>
        )}

        {activeTab === 'history' && isAdmin ? (
          <ShiftHistoryPanel
            refreshSignal={historyRefreshSignal}
            onUnauthorized={handleUnauthorized}
            onForbidden={handleForbidden}
          />
        ) : (
          <div className="max-w-2xl mx-auto space-y-5">

            {initialLoading ? (
              <div
                className="rounded-2xl border p-6 space-y-3"
                aria-busy="true"
                aria-label="Đang tải trạng thái ca"
                style={{
                  backgroundColor: 'var(--color-surface-card)',
                  borderColor: 'var(--color-border-subtle)',
                }}
              >
                <div
                  className="h-7 w-48 rounded-lg animate-pulse"
                  style={{ backgroundColor: 'var(--color-surface-subtle)' }}
                />
                <div
                  className="h-20 rounded-xl animate-pulse"
                  style={{ backgroundColor: 'var(--color-surface-subtle)' }}
                />
                <div
                  className="h-12 rounded-xl animate-pulse"
                  style={{ backgroundColor: 'var(--color-surface-subtle)' }}
                />
              </div>
            ) : !hasSucceededOnce && !closedReceipt ? (
              <div
                className="rounded-2xl border p-6 text-center space-y-3"
                style={{
                  backgroundColor: 'var(--color-surface-card)',
                  borderColor: 'var(--color-border-subtle)',
                }}
              >
                <p className="text-[14px]" style={{ color: 'var(--color-text-secondary)' }}>
                  Chưa tải được trạng thái ca làm việc.
                </p>
                <button
                  type="button"
                  disabled={refreshing}
                  onClick={() => void fetchCurrentShift('manual')}
                  className="min-h-[44px] px-4 rounded-xl text-[14px] font-bold cursor-pointer"
                  style={{
                    backgroundColor: 'var(--color-brand-primary)',
                    color: 'var(--color-brand-primary-fg)',
                  }}
                >
                  Thử tải lại
                </button>
              </div>
            ) : closedReceipt ? (
              /* State 4: Closing receipt (protected against poll/SSE overwrite) */
              <ShiftReceiptCard
                userId={currentUser.id}
                receipt={closedReceipt}
                pendingCommand={pendingCommand}
                onExplainSubmitted={(updated) => {
                  setClosedReceipt(updated);
                  setNotice({ kind: 'ok', text: 'Đã lưu giải trình chênh lệch. Có thể mở ca mới.' });
                  void fetchCurrentShift('manual');
                  setHistoryRefreshSignal((n) => n + 1);
                }}
                onConflict={async (msg) => {
                  setClosedReceipt(null);
                  setNotice({ kind: 'warn', text: msg });
                  await fetchCurrentShift('manual');
                  setHistoryRefreshSignal((n) => n + 1);
                }}
                onPendingSaved={setPendingCommand}
                onPendingCleared={clearPendingNow}
                onFocusRecoveryCard={focusRecoveryCard}
                onDone={() => {
                  setClosedReceipt(null);
                  void fetchCurrentShift('manual');
                }}
                onUnauthorized={handleUnauthorized}
                onForbidden={handleForbidden}
              />
            ) : shiftState.pendingExplanation ? (
              /* State 1: Pending explanation blocks opening a new shift (BR-15) */
              <section
                aria-label="Giải trình ca trước"
                className="rounded-2xl border-2 overflow-hidden"
                style={{
                  backgroundColor: 'var(--color-surface-card)',
                  borderColor: 'var(--color-status-warning)',
                }}
              >
                <div
                  className="px-5 py-4 border-b flex flex-wrap items-center justify-between gap-3"
                  style={{
                    backgroundColor: 'var(--color-status-warning-subtle)',
                    borderColor: 'var(--color-status-warning)',
                    color: 'var(--color-status-warning-text)',
                  }}
                >
                  <div>
                    <h2 className="text-[18px] font-bold">Ca trước cần giải trình chênh lệch</h2>
                    <p className="text-[13px] mt-0.5">
                      Cần hoàn tất giải trình chênh lệch &gt; 10.000 đ trước khi mở ca tiếp theo
                      (BR-15).
                    </p>
                  </div>
                  <ShiftVarianceBadge variance={shiftState.pendingExplanation.variance} size="lg" />
                </div>

                <div className="p-5 space-y-4">
                  <div
                    className="rounded-xl border divide-y text-[14px]"
                    style={{ borderColor: 'var(--color-border-subtle)' }}
                  >
                    <div className="px-4 py-2.5 flex items-center justify-between gap-2">
                      <span style={{ color: 'var(--color-text-secondary)' }}>Giờ mở — Giờ đóng</span>
                      <span className="font-semibold tabular-nums text-[13px]">
                        {formatDateTimeVn(shiftState.pendingExplanation.openedAt)} →{' '}
                        {formatDateTimeVn(shiftState.pendingExplanation.closedAt)}
                      </span>
                    </div>
                    <div className="px-4 py-2.5 flex items-center justify-between gap-2">
                      <span style={{ color: 'var(--color-text-secondary)' }}>Tiền đầu két</span>
                      <span className="font-bold tabular-nums">
                        {formatVnd(shiftState.pendingExplanation.openingCash)}
                      </span>
                    </div>
                    <div className="px-4 py-2.5 flex items-center justify-between gap-2">
                      <span style={{ color: 'var(--color-text-secondary)' }}>Tiền mặt sổ sách</span>
                      <span className="font-bold tabular-nums">
                        {formatVnd(shiftState.pendingExplanation.expectedCash)}
                      </span>
                    </div>
                    <div className="px-4 py-2.5 flex items-center justify-between gap-2">
                      <span style={{ color: 'var(--color-text-secondary)' }}>Tiền mặt thực đếm</span>
                      <span className="font-bold tabular-nums">
                        {formatVnd(shiftState.pendingExplanation.countedCash)}
                      </span>
                    </div>
                    <div
                      className="px-4 py-3 flex items-center justify-between gap-2"
                      style={{ backgroundColor: 'var(--color-surface-subtle)' }}
                    >
                      <span className="font-bold">Chênh lệch</span>
                      <ShiftVarianceBadge
                        variance={shiftState.pendingExplanation.variance}
                        size="md"
                      />
                    </div>
                  </div>

                  <ShiftExplanationForm
                    userId={currentUser.id}
                    shiftId={shiftState.pendingExplanation.shiftId}
                    pendingCommand={pendingCommand}
                    onSubmitted={(updated) => {
                      setClosedReceipt(updated);
                      setNotice({
                        kind: 'ok',
                        text: 'Đã lưu giải trình chênh lệch. Bạn có thể mở ca mới.',
                      });
                      void fetchCurrentShift('manual');
                      setHistoryRefreshSignal((n) => n + 1);
                    }}
                    onConflict={async (msg) => {
                      setNotice({ kind: 'warn', text: msg });
                      await fetchCurrentShift('manual');
                      setHistoryRefreshSignal((n) => n + 1);
                    }}
                    onPendingSaved={setPendingCommand}
                    onPendingCleared={clearPendingNow}
                    onFocusRecoveryCard={focusRecoveryCard}
                    onUnauthorized={handleUnauthorized}
                    onForbidden={handleForbidden}
                  />
                </div>
              </section>
            ) : shiftState.shift ? (
              /* State 3: Open shift — strictly blind (NO expectedCash, NO revenue, NO variance!) */
              <section
                aria-label="Ca đang mở"
                className="rounded-2xl border overflow-hidden"
                style={{
                  backgroundColor: 'var(--color-surface-card)',
                  borderColor: 'var(--color-border-subtle)',
                }}
              >
                <div
                  className="px-5 py-4 border-b flex flex-wrap items-center justify-between gap-3"
                  style={{
                    backgroundColor: 'var(--color-status-success-subtle)',
                    borderColor: 'var(--color-status-success)',
                    color: 'var(--color-status-success-text)',
                  }}
                >
                  <div>
                    <h2 className="text-[18px] font-bold">Ca làm việc đang mở</h2>
                    <p className="text-[13px] mt-0.5">
                      Số tiền sổ sách được ẩn trong suốt ca để đảm bảo chốt ca mù.
                    </p>
                  </div>
                  <span
                    className="rounded-full px-3 py-1 text-[12px] font-extrabold border"
                    style={{
                      backgroundColor: 'var(--color-surface-card)',
                      borderColor: 'var(--color-status-success)',
                      color: 'var(--color-status-success-text)',
                    }}
                  >
                    Đang hoạt động
                  </span>
                </div>

                <div className="p-5 space-y-5">
                  <div
                    className="rounded-xl border divide-y text-[14px]"
                    style={{ borderColor: 'var(--color-border-subtle)' }}
                  >
                    <div className="px-4 py-3 flex items-center justify-between gap-2">
                      <span style={{ color: 'var(--color-text-secondary)' }}>Người mở ca</span>
                      <span className="font-bold">{shiftState.shift.openedByName}</span>
                    </div>
                    <div className="px-4 py-3 flex items-center justify-between gap-2">
                      <span style={{ color: 'var(--color-text-secondary)' }}>Thời điểm mở ca</span>
                      <span className="font-bold tabular-nums">
                        {formatDateTimeVn(shiftState.shift.openedAt)}
                      </span>
                    </div>
                    <div className="px-4 py-3 flex items-center justify-between gap-2">
                      <span style={{ color: 'var(--color-text-secondary)' }}>Tiền đầu két</span>
                      <span className="text-[16px] font-extrabold tabular-nums">
                        {formatVnd(shiftState.shift.openingCash)}
                      </span>
                    </div>
                    <div className="px-4 py-3 flex items-center justify-between gap-2">
                      <span style={{ color: 'var(--color-text-secondary)' }}>
                        Số bàn trả sau đang phục vụ
                      </span>
                      <span className="font-bold tabular-nums">
                        {shiftState.shift.openTableCount} bàn
                      </span>
                    </div>
                  </div>

                  {closeButtonBlocked && closeGate && closeGate.mode !== 'allow_new' && (
                    <div
                      role="status"
                      className="rounded-xl border p-3.5 text-[13px] space-y-2"
                      style={{
                        backgroundColor: 'var(--color-status-warning-subtle)',
                        borderColor: 'var(--color-status-warning)',
                        color: 'var(--color-status-warning-text)',
                      }}
                    >
                      <p className="font-bold">
                        {closeGate.mode === 'replay_existing'
                          ? 'Nút Chốt ca mù tạm khóa vì đang có lệnh chốt ca chưa rõ kết quả.'
                          : closeGate.reason}
                      </p>
                      <p>
                        {closeGate.mode === 'replay_existing'
                          ? `${closeGate.message} Hãy dùng thẻ khôi phục ở phía trên.`
                          : closeGate.hint}
                      </p>
                      <button
                        type="button"
                        onClick={focusRecoveryCard}
                        className="min-h-[44px] px-3.5 rounded-xl border text-[13px] font-bold cursor-pointer"
                        style={{
                          backgroundColor: 'var(--color-surface-card)',
                          borderColor: 'var(--color-status-warning)',
                          color: 'var(--color-status-warning-text)',
                        }}
                      >
                        Đi tới thẻ gửi lại phía trên
                      </button>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <Link
                      href="/pos"
                      className="inline-flex items-center justify-center min-h-[48px] px-5 rounded-xl border text-[14px] font-bold"
                      style={{
                        backgroundColor: 'var(--color-surface-subtle)',
                        borderColor: 'var(--color-border-strong)',
                      }}
                    >
                      Đi tới Quầy POS
                    </Link>
                    <button
                      type="button"
                      disabled={closeButtonBlocked}
                      onClick={() => {
                        if (closeButtonBlocked) return;
                        setNotice(null);
                        setClosingShift(shiftState.shift);
                      }}
                      className="min-h-[48px] px-6 rounded-xl text-[14px] font-bold cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                      style={{
                        backgroundColor: 'var(--color-brand-primary)',
                        color: 'var(--color-brand-primary-fg)',
                      }}
                    >
                      Chốt ca mù
                    </button>
                  </div>
                </div>
              </section>
            ) : (
              /* State 2: No open shift and no pending explanation — reuse OpenShiftModal inline (Rule 7) */
              <OpenShiftModal
                userId={currentUser.id}
                variant="inline"
                pendingExplanation={null}
                pendingCommand={pendingCommand}
                onOpened={(nextShift) => {
                  applyAuthoritativeOpenShift(nextShift);
                  setPendingCommand(null);
                  setNotice({ kind: 'ok', text: 'Đã mở ca làm việc thành công.' });
                  setHistoryRefreshSignal((n) => n + 1);
                }}
                onPendingSaved={setPendingCommand}
                onPendingCleared={clearPendingNow}
                onFocusRecoveryCard={focusRecoveryCard}
                onShiftReloadRequired={async () => {
                  await fetchCurrentShift('manual');
                  setHistoryRefreshSignal((n) => n + 1);
                }}
                onUnauthorized={handleUnauthorized}
                onForbidden={handleForbidden}
              />
            )}
          </div>
        )}
      </main>

      {closingShift && (
        <BlindCloseShiftModal
          userId={currentUser.id}
          shift={closingShift}
          pendingCommand={pendingCommand}
          onClose={() => setClosingShift(null)}
          onClosed={(detail) => {
            setClosingShift(null);
            setClosedReceipt(detail);
            setNotice({
              kind: detail.explanationRequired ? 'warn' : 'ok',
              text: detail.explanationRequired
                ? 'Ca đã đóng. Chênh lệch vượt 10.000 đ — vui lòng gửi giải trình ngay bên dưới.'
                : 'Đã chốt ca thành công.',
            });
            void fetchCurrentShift('manual');
            setHistoryRefreshSignal((n) => n + 1);
          }}
          onConflict={async (msg) => {
            setClosingShift(null);
            setNotice({ kind: 'warn', text: msg });
            await fetchCurrentShift('manual');
            setHistoryRefreshSignal((n) => n + 1);
          }}
          onPendingSaved={setPendingCommand}
          onPendingCleared={clearPendingNow}
          onUnauthorized={handleUnauthorized}
          onForbidden={handleForbidden}
        />
      )}

      {logoutWarnings && (
        <LogoutWarningModal
          pendingSubmission={logoutWarnings.posPending}
          pendingShiftCommand={logoutWarnings.shiftPending}
          isOnPos={false}
          isOnShift={true}
          loggingOut={loggingOut}
          onReturnToPos={() => {
            setLogoutWarnings(null);
            router.push('/pos');
          }}
          onReturnToShift={() => setLogoutWarnings(null)}
          onConfirmForceLogout={() => void executeLogoutNow()}
          onClose={() => setLogoutWarnings(null)}
        />
      )}
    </div>
  );
}
