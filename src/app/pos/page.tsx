'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  getLogoutPendingWarningsForUser,
  performSharedLogout,
  type LogoutPendingWarnings,
} from '@/components/auth/logout-utils';
import { LogoutWarningModal } from '@/components/auth/logout-warning-modal';
import { RoleGuard } from '@/components/auth/role-guard';
import { useEventStream, type ServerEventName } from '@/components/events/use-event-stream';
import {
  FLOOR_FETCH_TIMEOUT_MS,
  FloorFetchTimeoutError,
  fetchFloorJsonWithTimeout,
  formatTimeVn,
  reverifyRoleAfterForbidden,
} from '@/components/floor/floor-utils';
import { ConfirmDiscardModal } from '@/components/pos/confirm-discard-modal';
import { DiscountModal } from '@/components/pos/discount-modal';
import { ItemConfigModal } from '@/components/pos/item-config-modal';
import { OpenShiftModal } from '@/components/pos/open-shift-modal';
import { PaidOrdersDrawer } from '@/components/pos/paid-orders-drawer';
import { PaymentModal, type PaymentConfirmApproval } from '@/components/pos/payment-modal';
import { PosMenuPanel } from '@/components/pos/pos-menu-panel';
import { PosOrderPanel } from '@/components/pos/pos-order-panel';
import { RemoveDiscountModal } from '@/components/pos/remove-discount-modal';
import { TableOperationModal } from '@/components/pos/table-operation-modal';
import { TablePickerModal } from '@/components/pos/table-picker-modal';
import { useModalFocus } from '@/components/pos/use-modal-focus';
import { usePosEditActions, type PosEditActionsController } from '@/components/pos/use-pos-edit-actions';
import { VoidModal } from '@/components/pos/void-modal';
import { Receipt80mmSheet, ReceiptPreviewModal } from '@/components/print/receipt-80mm';
import { ROLE_LABELS, type UserPublicDto, type UserRoleType } from '@/modules/auth/schemas';
import type { CatalogDto, ItemDto } from '@/modules/catalog/schemas';
import type { FloorDto, FloorTable } from '@/modules/floor/schemas';
import {
  applyOrderToFloor,
  buildDraftItemsFingerprint,
  buildWirePayloadForSubmission,
  computeDraftPayableTotal,
  evaluateSubmissionEntry,
  formatExternalOrderStatusNotice,
  getDiscountApprovalRequirement,
  isOwnUncertainOrderOutcome,
  resolveApprovalErrorDisplay,
} from '@/modules/orders/pos-edit-rules';
import {
  buildPosUrlForContext,
  canOpenPaymentInMode,
  canRunNewDraftAction,
  checkOrderSwitch,
  decideSubmissionPersistence,
  derivePosOrderMode,
  detectSelectedTableOccupiedByOther,
  evaluateContextSwitch,
  evaluateMenuItemSelection,
  planPosHydration,
  resolveSubmissionHttpError,
  selectUncertainPinHost,
  shouldAcceptReservedCode,
  shouldApplyFetchedOrder,
  shouldAutoOpenTableOrder,
  shouldClearPosDraftAfterForbidden,
  shouldClosePaymentModalForMode,
  shouldWarnBeforeLogout,
  type LinkedOrderLoadStatus,
  type PosOrderModeState,
  type PosTargetContext,
} from '@/modules/orders/pos-state';
import {
  addOrMergeDraftItem,
  calculateProvisionalSubtotal,
  clearAllPosDrafts,
  clearOtherUsersDrafts,
  countDraftItemQuantity,
  findTableInFloor,
  formatOrderStatusVn,
  formatVnd,
  getActiveSizes,
  loadPosDraft,
  mapPosError,
  removePosDraft,
  replaceDraftItem,
  savePosDraft,
  syncDraftWithCatalog,
  toApiItemInputs,
  updateDraftItemQuantity,
  type PendingSubmission,
  type PosApiErrorBody,
  type PosDraftDiscount,
  type PosDraftItem,
  type SanitizedCreateOrderPayload,
} from '@/modules/orders/pos-utils';
import type {
  AddItemsInput,
  CreateOrderInput,
  OrderDto,
  PayInput,
  PaymentInput,
  ReservationDto,
} from '@/modules/orders/schemas';
import type { CurrentShiftDto } from '@/modules/shifts/schemas';
import { describeShiftVariance } from '@/modules/shifts/shift-client-rules';
import type { StoreDto } from '@/modules/store/schemas';

const POS_ROLES: readonly UserRoleType[] = ['OWNER', 'MANAGER', 'CASHIER'];
const POLL_INTERVAL_MS = 2000;
const POS_SSE_EVENTS: readonly ServerEventName[] = [
  'catalog.changed',
  'floor.changed',
  'order.changed',
  'shift.changed',
];
const WRITE_TIMEOUT_MS = 15000;

type AccessState =
  | { kind: 'ok' }
  | { kind: 'verifying' }
  | { kind: 'denied'; message: string }
  | { kind: 'error'; message: string };

interface ToastState {
  message: string;
  receiptOrder?: OrderDto;
  action?: { label: string; onClick: () => void };
}

type PendingSwitchConfirmState =
  | {
      kind: 'switch_context';
      target: PosTargetContext;
      targetLabel: string;
      itemCount: number;
      orderCode: string | null;
      fromUrl: boolean;
      busy: boolean;
      error: string | null;
    }
  | {
      kind: 'drop_vietqr_to_pay_later';
      orderCode: string;
      itemCount: number;
      hasDiscount: boolean;
    }
  | {
      kind: 'discard_closed_order_add_items';
      closedOrderCode: string;
      closedOrderStatusLabel: string;
      itemCount: number;
      pendingMenuItem: ItemDto;
    };

type PaymentModalContextState =
  | { mode: 'PAY_FIRST' }
  | { mode: 'PAY_LATER'; orderId: string }
  | null;

function paramKeyFromContext(params: {
  linkedOrderId: string | null;
  serviceType: CreateOrderInput['serviceType'];
  tableId: string | null;
}): string {
  if (params.linkedOrderId) {
    return `${params.linkedOrderId}||`;
  }
  if (params.serviceType === 'DINE_IN') {
    return `|${params.tableId ?? ''}|dine-in`;
  }
  return '||takeaway';
}

export default function PosPage() {
  return (
    <RoleGuard allowedRoles={POS_ROLES} surface="light">
      {(currentUser) => (
        <Suspense
          fallback={
            <main
              className="min-h-screen flex items-center justify-center p-6"
              style={{ backgroundColor: 'var(--color-bg-canvas)' }}
            >
              <p className="text-[14px]" style={{ color: 'var(--color-text-secondary)' }}>
                Đang khởi tạo màn hình POS...
              </p>
            </main>
          }
        >
          <PosWorkspace currentUser={currentUser} />
        </Suspense>
      )}
    </RoleGuard>
  );
}

function PosWorkspace({ currentUser }: { currentUser: UserPublicDto }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const isAdmin = currentUser.role === 'OWNER' || currentUser.role === 'MANAGER';

  const paramOrderId = searchParams.get('orderId');
  const paramTableId = searchParams.get('tableId');
  const paramMode = searchParams.get('mode');

  // Core server data
  const [catalog, setCatalog] = useState<CatalogDto>({ categories: [], modifiers: [] });
  const [floor, setFloor] = useState<FloorDto>({ areas: [] });
  const [shiftState, setShiftState] = useState<CurrentShiftDto>({
    shift: null,
    pendingExplanation: null,
  });
  const [store, setStore] = useState<StoreDto | null>(null);
  const [activeOrder, setActiveOrder] = useState<OrderDto | null>(null);

  // Loading & connection status
  const [initialLoading, setInitialLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [networkError, setNetworkError] = useState<string | null>(null);
  const [lastUpdatedAt, setLastUpdatedAt] = useState<Date | null>(null);
  const [accessState, setAccessState] = useState<AccessState>({ kind: 'ok' });

  // Menu UI state
  const [selectedCategoryId, setSelectedCategoryId] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  // Draft & Order Context (linkedOrderId survives reloads even before GET finishes — BUG-028 & BUG-034)
  const [linkedOrderId, setLinkedOrderId] = useState<string | null>(null);
  const [linkedOrderLoadStatus, setLinkedOrderLoadStatus] = useState<LinkedOrderLoadStatus>('idle');
  const [linkedOrderError, setLinkedOrderError] = useState<string | null>(null);
  const [serviceType, setServiceType] = useState<CreateOrderInput['serviceType']>('TAKEAWAY');
  const [paymentMode, setPaymentMode] = useState<CreateOrderInput['paymentMode']>('PAY_FIRST');
  const [tableId, setTableId] = useState<string | null>(null);
  const [draftItems, setDraftItems] = useState<PosDraftItem[]>([]);
  const [draftStartedAt, setDraftStartedAt] = useState<string | null>(null);
  const [orderCode, setOrderCode] = useState<string | null>(null);
  const [reserveCodeKey, setReserveCodeKey] = useState<string | null>(null);
  const [draftDiscount, setDraftDiscount] = useState<PosDraftDiscount | null>(null);
  const [pendingSubmission, setPendingSubmission] = useState<PendingSubmission | null>(null);
  const [draftHydrated, setDraftHydrated] = useState(false);

  // Errors & notices
  const [unavailableLineIds, setUnavailableLineIds] = useState<Set<string>>(() => new Set());
  const [actionError, setActionError] = useState<string | null>(null);
  const [priceNotice, setPriceNotice] = useState<string | null>(null);
  const [storageWarning, setStorageWarning] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);

  // Modals & Drawers
  const [configModal, setConfigModal] = useState<{
    item: ItemDto;
    editingLine: PosDraftItem | null;
  } | null>(null);
  const [tablePickerOpen, setTablePickerOpen] = useState(false);
  const [paymentModalContext, setPaymentModalContext] = useState<PaymentModalContextState>(null);
  const [openShiftModalOpen, setOpenShiftModalOpen] = useState(false);
  const [paidOrdersOpen, setPaidOrdersOpen] = useState(false);
  const [mobileCartOpen, setMobileCartOpen] = useState(false);
  const [receiptModal, setReceiptModal] = useState<{
    order: OrderDto;
    isReprint: boolean;
  } | null>(null);
  const [pendingSwitchConfirm, setPendingSwitchConfirm] =
    useState<PendingSwitchConfirmState | null>(null);
  const [logoutWarnings, setLogoutWarnings] = useState<LogoutPendingWarnings | null>(null);

  // VietQR code reservation
  const [reservingCode, setReservingCode] = useState(false);
  const [reserveError, setReserveError] = useState<string | null>(null);

  // Logout
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState<string | null>(null);

  // Refs for polling, async race protection & focus
  const mountedRef = useRef(true);
  const accessRevokedRef = useRef(false);
  const pollingBusyRef = useRef(false);
  const sseFollowUpPendingRef = useRef(false);
  const notifySseHealthyRef = useRef<() => void>(() => {});
  const closeSseRef = useRef<() => void>(() => {});
  const runFollowUpPollRef = useRef<() => void>(() => {});
  const loadSeqRef = useRef(0);
  const contextEpochRef = useRef(0);
  const loadAbortRef = useRef<AbortController | null>(null);
  const verifyAbortRef = useRef<AbortController | null>(null);
  const reserveAbortRef = useRef<AbortController | null>(null);
  const reservingCodeRef = useRef(false);
  const pollIntervalRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const appliedParamKeyRef = useRef<string | null>(null);
  const storeLoadedRef = useRef(false);
  const mobileSheetRef = useRef<HTMLDivElement | null>(null);

  // Synchronized latest-value refs (updated in effects + eagerly in handlers)
  const paymentModalContextRef = useRef<PaymentModalContextState>(null);

  useEffect(() => {
    paymentModalContextRef.current = paymentModalContext;
  }, [paymentModalContext]);

  const activeOrderRef = useRef<OrderDto | null>(null);
  const linkedOrderIdRef = useRef<string | null>(null);
  const serviceTypeRef = useRef<CreateOrderInput['serviceType']>('TAKEAWAY');
  const paymentModeRef = useRef<CreateOrderInput['paymentMode']>('PAY_FIRST');
  const tableIdRef = useRef<string | null>(null);
  const draftItemsRef = useRef<PosDraftItem[]>([]);
  const draftItemCountRef = useRef(0);
  const draftDiscountRef = useRef<PosDraftDiscount | null>(null);
  const orderCodeRef = useRef<string | null>(null);
  const reserveCodeKeyRef = useRef<string | null>(null);
  const pendingSubmissionRef = useRef<PendingSubmission | null>(null);
  const editActionsRef = useRef<PosEditActionsController | null>(null);
  const switchSequenceRef = useRef(0);
  const readSwitchSnapshot = useCallback(() => ({
    sequence: switchSequenceRef.current,
    epoch: contextEpochRef.current,
    orderId: linkedOrderIdRef.current,
    serviceType: serviceTypeRef.current,
    paymentMode: paymentModeRef.current,
    tableId: tableIdRef.current,
    items: draftItemsRef.current,
    orderCode: orderCodeRef.current,
    reserveCodeKey: reserveCodeKeyRef.current,
    pendingSubmission: pendingSubmissionRef.current,
  }), []);

  useEffect(() => {
    activeOrderRef.current = activeOrder;
  }, [activeOrder]);
  useEffect(() => {
    linkedOrderIdRef.current = linkedOrderId;
  }, [linkedOrderId]);
  useEffect(() => {
    serviceTypeRef.current = serviceType;
  }, [serviceType]);
  useEffect(() => {
    paymentModeRef.current = paymentMode;
  }, [paymentMode]);
  useEffect(() => {
    tableIdRef.current = tableId;
  }, [tableId]);
  useEffect(() => {
    draftItemsRef.current = draftItems;
    draftItemCountRef.current = draftItems.length;
  }, [draftItems]);
  useEffect(() => {
    draftDiscountRef.current = draftDiscount;
  }, [draftDiscount]);
  useEffect(() => {
    orderCodeRef.current = orderCode;
  }, [orderCode]);
  useEffect(() => {
    reserveCodeKeyRef.current = reserveCodeKey;
  }, [reserveCodeKey]);
  useEffect(() => {
    pendingSubmissionRef.current = pendingSubmission;
  }, [pendingSubmission]);

  const orderMode: PosOrderModeState = useMemo(
    () =>
      derivePosOrderMode({
        linkedOrderId,
        activeOrder,
        linkedOrderLoadStatus,
        linkedOrderError,
      }),
    [activeOrder, linkedOrderError, linkedOrderId, linkedOrderLoadStatus],
  );
  const orderModeRef = useRef<PosOrderModeState>(orderMode);

  useEffect(() => {
    orderModeRef.current = orderMode;
  }, [orderMode]);

  // BUG-034: If PaymentModal was open for a linked order that lost data / closed, close modal immediately
  // (NEVER let it fall through into PAY_FIRST).
  useEffect(() => {
    if (
      shouldClosePaymentModalForMode({
        paymentModalMode: paymentModalContext?.mode ?? null,
        paymentModalOrderId:
          paymentModalContext?.mode === 'PAY_LATER' ? paymentModalContext.orderId : null,
        mode: orderMode,
      })
    ) {
      const timer = window.setTimeout(() => {
        setPaymentModalContext(null);
      }, 0);
      return () => window.clearTimeout(timer);
    }
    return undefined;
  }, [orderMode, paymentModalContext]);

  const submitting = pendingSubmission?.status === 'submitting';
  const uncertainSubmission =
    pendingSubmission?.status === 'uncertain' ? pendingSubmission : null;
  const locked = submitting || uncertainSubmission !== null;

  const showToast = useCallback((next: ToastState) => {
    setToast(next);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, next.receiptOrder ? 6500 : 4000);
  }, []);

  const syncUrlToContext = useCallback(
    (next: {
      linkedOrderId: string | null;
      serviceType: CreateOrderInput['serviceType'];
      tableId: string | null;
    }) => {
      appliedParamKeyRef.current = paramKeyFromContext(next);
      router.replace(buildPosUrlForContext(next));
    },
    [router],
  );

  const abortAndResetReserveCode = useCallback(() => {
    reserveAbortRef.current?.abort();
    reserveAbortRef.current = null;
    reservingCodeRef.current = false;
    reserveCodeKeyRef.current = null;
    orderCodeRef.current = null;
    setReserveCodeKey(null);
    setOrderCode(null);
    setReservingCode(false);
    setReserveError(null);
  }, []);

  const persistCurrentDraft = useCallback(
    (
      overrides?: Partial<{
        orderId: string | null;
        serviceType: CreateOrderInput['serviceType'];
        paymentMode: CreateOrderInput['paymentMode'];
        tableId: string | null;
        items: PosDraftItem[];
        draftStartedAt: string | null;
        orderCode: string | null;
        reserveCodeKey: string | null;
        draftDiscount: PosDraftDiscount | null;
        pendingSubmission: PendingSubmission | null;
      }>,
    ): boolean => {
      if (typeof window === 'undefined') return false;
      const nextOrderId =
        overrides && 'orderId' in overrides ? (overrides.orderId ?? null) : linkedOrderIdRef.current;
      const nextItems =
        overrides && 'items' in overrides ? (overrides.items ?? []) : draftItemsRef.current;
      const nextPending =
        overrides && 'pendingSubmission' in overrides
          ? (overrides.pendingSubmission ?? null)
          : pendingSubmissionRef.current;
      const nextOrderCode =
        overrides && 'orderCode' in overrides ? (overrides.orderCode ?? null) : orderCodeRef.current;
      const nextServiceType = overrides?.serviceType ?? serviceTypeRef.current;
      const nextPaymentMode = overrides?.paymentMode ?? paymentModeRef.current;
      const nextTableId =
        overrides && 'tableId' in overrides ? (overrides.tableId ?? null) : tableIdRef.current;
      const nextStartedAt =
        overrides && 'draftStartedAt' in overrides ? (overrides.draftStartedAt ?? null) : draftStartedAt;
      const nextReserveKey =
        overrides && 'reserveCodeKey' in overrides
          ? (overrides.reserveCodeKey ?? null)
          : reserveCodeKeyRef.current;
      const nextDraftDiscount =
        overrides && 'draftDiscount' in overrides
          ? (overrides.draftDiscount ?? null)
          : draftDiscountRef.current;

      const hasAnything =
        nextItems.length > 0 ||
        nextPending !== null ||
        nextOrderCode !== null ||
        nextTableId !== null ||
        nextOrderId !== null ||
        nextDraftDiscount !== null;

      if (!hasAnything) {
        removePosDraft(window.sessionStorage, currentUser.id);
        return true;
      }

      return savePosDraft(window.sessionStorage, {
        version: 1,
        userId: currentUser.id,
        orderId: nextOrderId,
        serviceType: nextServiceType,
        paymentMode: nextPaymentMode,
        tableId: nextTableId,
        items: nextItems,
        draftStartedAt: nextStartedAt,
        orderCode: nextOrderCode,
        reserveCodeKey: nextReserveKey,
        ...(nextDraftDiscount ? { draftDiscount: nextDraftDiscount } : {}),
        pendingSubmission: nextPending,
      });
    },
    [currentUser.id, draftStartedAt],
  );

  // Sync draft to sessionStorage whenever draft fields change (after initial hydration).
  // BUG-040: Gentle non-blocking warning if browser storage is full while composing cart.
  useEffect(() => {
    if (!draftHydrated || accessRevokedRef.current) return;
    const saved = persistCurrentDraft({
      orderId: linkedOrderId,
      serviceType,
      paymentMode,
      tableId,
      items: draftItems,
      draftStartedAt,
      orderCode,
      reserveCodeKey,
      draftDiscount,
      pendingSubmission,
    });
    const timer = window.setTimeout(() => {
      if (!mountedRef.current) return;
      if (!saved) {
        if (pendingSubmissionRef.current) {
          setStorageWarning(
            'Không lưu được trạng thái vào bộ nhớ trình duyệt — hệ thống vẫn giữ khóa trong bộ nhớ. Tuyệt đối không đóng hoặc tải lại trang cho tới khi có kết quả.',
          );
        } else {
          setStorageWarning(
            'Bộ nhớ tạm trình duyệt đang đầy nên chưa lưu được bản nháp giỏ hàng. Bạn vẫn có thể tiếp tục soạn món nhưng hãy giải phóng bộ nhớ trình duyệt trước khi gửi đơn hoặc thu tiền.',
          );
        }
      } else if (!pendingSubmissionRef.current) {
        setStorageWarning(null);
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, [
    draftDiscount,
    draftHydrated,
    draftItems,
    draftStartedAt,
    linkedOrderId,
    orderCode,
    paymentMode,
    pendingSubmission,
    persistCurrentDraft,
    reserveCodeKey,
    serviceType,
    tableId,
  ]);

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

  const stopPollingAndHideInMemoryData = useCallback(() => {
    accessRevokedRef.current = true;
    closeSseRef.current();
    cancelActiveLoad(true);
    reserveAbortRef.current?.abort();
    if (pollIntervalRef.current !== null) {
      window.clearInterval(pollIntervalRef.current);
      pollIntervalRef.current = null;
    }
    setCatalog({ categories: [], modifiers: [] });
    setFloor({ areas: [] });
    setShiftState({ shift: null, pendingExplanation: null });
    setStore(null);
    setActiveOrder(null);
    setPaymentModalContext(null);
    setOpenShiftModalOpen(false);
    setPaidOrdersOpen(false);
    setTablePickerOpen(false);
    setConfigModal(null);
    setReceiptModal(null);
    setPendingSwitchConfirm(null);
    setLogoutWarnings(null);
    editActionsRef.current?.closeAllEditModals();
    setMobileCartOpen(false);
    setInitialLoading(false);
    setNetworkError(null);
  }, [cancelActiveLoad]);

  const verifyAccessAfterForbidden = useCallback(async () => {
    verifyAbortRef.current?.abort();
    const controller = new AbortController();
    verifyAbortRef.current = controller;
    setAccessState({ kind: 'verifying' });
    try {
      const result = await reverifyRoleAfterForbidden(POS_ROLES, controller.signal);
      if (!mountedRef.current || controller.signal.aborted) return;
      // BUG-024: only clear sessionStorage draft once /auth/me confirms the user truly lost POS role.
      if (shouldClearPosDraftAfterForbidden(result) && typeof window !== 'undefined') {
        clearAllPosDrafts(window.sessionStorage);
      }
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
    stopPollingAndHideInMemoryData();
    setAccessState({ kind: 'verifying' });
    router.replace('/login');
  }, [router, stopPollingAndHideInMemoryData]);

  const handleForbidden = useCallback(() => {
    // BUG-024: do NOT wipe sessionStorage draft before verifying actual role via /auth/me!
    stopPollingAndHideInMemoryData();
    void verifyAccessAfterForbidden();
  }, [stopPollingAndHideInMemoryData, verifyAccessAfterForbidden]);

  const fetchOrderDetail = useCallback(
    async (
      id: string,
      signal?: AbortSignal,
    ): Promise<{ order: OrderDto | null; error: string | null }> => {
      try {
        const res = await fetchFloorJsonWithTimeout<{ order?: OrderDto } & PosApiErrorBody>(
          `/api/v1/orders/${encodeURIComponent(id)}`,
          { credentials: 'include', cache: 'no-store', signal },
          FLOOR_FETCH_TIMEOUT_MS,
        );
        if (!res.ok) {
          if (res.status === 401) {
            handleUnauthorized();
            return { order: null, error: null };
          }
          if (res.status === 403) {
            handleForbidden();
            return { order: null, error: null };
          }
          const mapped = mapPosError(res.status, res.data, 'Không tải được chi tiết đơn hàng.');
          return { order: null, error: mapped.message };
        }
        if (!res.data?.order) {
          return { order: null, error: 'Không tìm thấy chi tiết đơn hàng.' };
        }
        return { order: res.data.order, error: null };
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return { order: null, error: null };
        }
        if (err instanceof FloorFetchTimeoutError) {
          return { order: null, error: 'Quá thời gian tải đơn hàng. Giỏ hiện tại vẫn được giữ nguyên.' };
        }
        return {
          order: null,
          error: 'Mất kết nối máy chủ khi tải đơn hàng. Giỏ hiện tại vẫn được giữ nguyên.',
        };
      }
    },
    [handleForbidden, handleUnauthorized],
  );

  const loadPosData = useCallback(
    async (
      mode: 'initial' | 'manual' | 'poll',
      options?: { explicitOrderId?: string | null; initialRequestedTableId?: string | null },
    ) => {
      if (accessRevokedRef.current) return;
      if (mode === 'poll' && typeof document !== 'undefined' && document.visibilityState === 'hidden') {
        return;
      }
      if (mode === 'poll' && pollingBusyRef.current) return;
      if (mode === 'poll' && typeof navigator !== 'undefined' && !navigator.onLine) {
        setNetworkError('Mất kết nối mạng — giỏ hàng vẫn được giữ nguyên.');
        return;
      }

      const seq = ++loadSeqRef.current;
      const startEpoch = contextEpochRef.current;
      const initialSwitch = mode === 'initial' ? readSwitchSnapshot() : null;
      if (mode !== 'poll') {
        loadAbortRef.current?.abort();
      }
      const controller = new AbortController();
      loadAbortRef.current = controller;
      pollingBusyRef.current = true;
      if (mode === 'manual') setRefreshing(true);

      const targetOrderId =
        options && 'explicitOrderId' in options
          ? (options.explicitOrderId ?? null)
          : linkedOrderIdRef.current &&
              (!activeOrderRef.current || activeOrderRef.current.status === 'SUBMITTED')
            ? linkedOrderIdRef.current
            : null;

      if (targetOrderId && mode !== 'poll' && !activeOrderRef.current) {
        setLinkedOrderLoadStatus('loading');
        setLinkedOrderError(null);
      }

      try {
        const requests: [
          Promise<Awaited<ReturnType<typeof fetchFloorJsonWithTimeout<CatalogDto & PosApiErrorBody>>>>,
          Promise<Awaited<ReturnType<typeof fetchFloorJsonWithTimeout<FloorDto & PosApiErrorBody>>>>,
          Promise<Awaited<ReturnType<typeof fetchFloorJsonWithTimeout<CurrentShiftDto & PosApiErrorBody>>>>,
          Promise<Awaited<ReturnType<typeof fetchFloorJsonWithTimeout<StoreDto & PosApiErrorBody>>> | null>,
          Promise<Awaited<ReturnType<typeof fetchFloorJsonWithTimeout<{ order?: OrderDto } & PosApiErrorBody>>> | null>,
        ] = [
          fetchFloorJsonWithTimeout<CatalogDto & PosApiErrorBody>(
            '/api/v1/catalog',
            { credentials: 'include', cache: 'no-store', signal: controller.signal },
            FLOOR_FETCH_TIMEOUT_MS,
          ),
          fetchFloorJsonWithTimeout<FloorDto & PosApiErrorBody>(
            '/api/v1/floor',
            { credentials: 'include', cache: 'no-store', signal: controller.signal },
            FLOOR_FETCH_TIMEOUT_MS,
          ),
          fetchFloorJsonWithTimeout<CurrentShiftDto & PosApiErrorBody>(
            '/api/v1/shifts/current',
            { credentials: 'include', cache: 'no-store', signal: controller.signal },
            FLOOR_FETCH_TIMEOUT_MS,
          ),
          !storeLoadedRef.current || mode !== 'poll'
            ? fetchFloorJsonWithTimeout<StoreDto & PosApiErrorBody>(
                '/api/v1/store',
                { credentials: 'include', cache: 'no-store', signal: controller.signal },
                FLOOR_FETCH_TIMEOUT_MS,
              )
            : Promise.resolve(null),
          targetOrderId
            ? fetchFloorJsonWithTimeout<{ order?: OrderDto } & PosApiErrorBody>(
                `/api/v1/orders/${encodeURIComponent(targetOrderId)}`,
                { credentials: 'include', cache: 'no-store', signal: controller.signal },
                FLOOR_FETCH_TIMEOUT_MS,
              )
            : Promise.resolve(null),
        ];

        const [catRes, floorRes, shiftRes, storeRes, orderRes] = await Promise.all(requests);
        if (!mountedRef.current || accessRevokedRef.current || seq !== loadSeqRef.current) return;

        const allRes = [catRes, floorRes, shiftRes, storeRes, orderRes].filter(Boolean);
        if (allRes.some((r) => r && r.status === 401)) {
          handleUnauthorized();
          return;
        }
        if (allRes.some((r) => r && r.status === 403)) {
          handleForbidden();
          return;
        }

        let anyErr: string | null = null;

        if (catRes.ok && catRes.data && Array.isArray(catRes.data.categories)) {
          const freshCatalog: CatalogDto = {
            categories: catRes.data.categories,
            modifiers: Array.isArray(catRes.data.modifiers) ? catRes.data.modifiers : [],
          };
          setCatalog(freshCatalog);

          if (!pendingSubmissionRef.current) {
            setDraftItems((prevDraft) => {
              if (prevDraft.length === 0) {
                setUnavailableLineIds(new Set());
                return prevDraft;
              }
              const synced = syncDraftWithCatalog(prevDraft, freshCatalog);
              setUnavailableLineIds(new Set(synced.unavailableLineIds));
              if (synced.priceChanged) {
                const hadDiscount = draftDiscountRef.current !== null;
                if (hadDiscount) {
                  draftDiscountRef.current = null;
                  setDraftDiscount(null);
                }
                setPriceNotice(
                  hadDiscount
                    ? 'Giá thực đơn vừa thay đổi — tạm tính đã cập nhật và giảm giá tạm đã tự động gỡ, vui lòng áp dụng và duyệt lại trước khi thu tiền.'
                    : 'Giá thực đơn vừa thay đổi — tạm tính đã được cập nhật theo bảng giá mới nhất. Vui lòng xem lại trước khi thu tiền.',
                );
                return synced.items;
              }
              return prevDraft;
            });
          }
        } else {
          anyErr = mapPosError(catRes.status, catRes.data, 'Không tải được thực đơn.').message;
        }

        let freshFloor: FloorDto | null = null;
        if (floorRes.ok && floorRes.data && Array.isArray(floorRes.data.areas)) {
          freshFloor = { areas: floorRes.data.areas };
          setFloor(freshFloor);
        } else if (!anyErr) {
          anyErr = mapPosError(floorRes.status, floorRes.data, 'Không tải được sơ đồ bàn.').message;
        }

        if (shiftRes.ok && shiftRes.data && 'shift' in shiftRes.data) {
          setShiftState({
            shift: shiftRes.data.shift ?? null,
            pendingExplanation: shiftRes.data.pendingExplanation ?? null,
          });
        } else if (!anyErr) {
          anyErr = mapPosError(shiftRes.status, shiftRes.data, 'Không kiểm tra được ca làm việc.').message;
        }

        if (storeRes && storeRes.ok && storeRes.data && typeof storeRes.data.name === 'string') {
          setStore({
            name: storeRes.data.name,
            address: storeRes.data.address ?? '',
            vietQr: storeRes.data.vietQr ?? null,
          });
          storeLoadedRef.current = true;
        }

        // BUG-025, BUG-034, BUG-036, BUG-068 & T-023 Rule 8:
        // Only apply order response if context epoch unchanged and version did not move backwards.
        if (orderRes && targetOrderId && contextEpochRef.current === startEpoch && linkedOrderIdRef.current === targetOrderId) {
          if (orderRes.ok && orderRes.data?.order) {
            const freshOrder = orderRes.data.order;
            const prevOrder = activeOrderRef.current;
            if (
              shouldApplyFetchedOrder({
                startEpoch,
                currentEpoch: contextEpochRef.current,
                targetOrderId,
                currentLinkedOrderId: linkedOrderIdRef.current,
                currentOrder: prevOrder,
                fetchedOrder: freshOrder,
              })
            ) {
              const ownUncertainOutcome = isOwnUncertainOrderOutcome(
                pendingSubmissionRef.current,
                freshOrder,
              );
              if (ownUncertainOutcome) {
                // BUG-068: Never claim the order changed on another device while this device's own
                // pay/void/merge command is uncertain. Keep PaymentModal open if prevOrder was SUBMITTED;
                // only instruct the cashier to retry with the same key.
                setPriceNotice(null);
                if (!prevOrder || prevOrder.id !== freshOrder.id) {
                  setActiveOrder(freshOrder);
                }
                setLinkedOrderLoadStatus('loaded');
                setLinkedOrderError(null);
              } else {
                if (
                  prevOrder &&
                  prevOrder.id === freshOrder.id &&
                  (prevOrder.version !== freshOrder.version || prevOrder.status !== freshOrder.status)
                ) {
                  if (freshOrder.status !== 'SUBMITTED') {
                    setPriceNotice(formatExternalOrderStatusNotice(freshOrder));
                    setPaymentModalContext(null);
                    if (!pendingSubmissionRef.current) {
                      editActionsRef.current?.closeAllEditModals();
                    }
                  } else if (freshOrder.total !== prevOrder.total) {
                    setPriceNotice(
                      `Đơn ${freshOrder.code} vừa được cập nhật ở thiết bị khác — tổng đơn máy chủ hiện là ${formatVnd(freshOrder.total)}. Vui lòng kiểm tra lại trước khi thu tiền.`,
                    );
                  }
                }
                setActiveOrder(freshOrder);
                setLinkedOrderLoadStatus('loaded');
                setLinkedOrderError(null);
              }
            }
          } else {
            const mappedOrderErr = mapPosError(
              orderRes.status,
              orderRes.data,
              'Chưa tải được thông tin đơn đang mở.',
            );
            if (orderRes.status === 404) {
              setActiveOrder(null);
              setPaymentModalContext(null);
            }
            setLinkedOrderLoadStatus('error');
            setLinkedOrderError(mappedOrderErr.message);
          }
        }

        // BUG-025: Auto-open occupied table order ONLY on initial load when cart is empty & context unchanged
        if (freshFloor && initialSwitch && checkOrderSwitch(initialSwitch, readSwitchSnapshot()) === 'apply') {
          const autoOpen = shouldAutoOpenTableOrder({
            loadMode: mode,
            requestedTableId: options?.initialRequestedTableId ?? null,
            currentTableId: tableIdRef.current,
            linkedOrderId: linkedOrderIdRef.current,
            draftItemCount: draftItemsRef.current.length,
            orderCode: orderCodeRef.current,
            hasPendingSubmission: pendingSubmissionRef.current !== null,
            floor: freshFloor,
          });
          if (autoOpen.shouldOpen) {
            const fetched = await fetchOrderDetail(autoOpen.orderId, controller.signal);
            if (!mountedRef.current || accessRevokedRef.current || seq !== loadSeqRef.current) return;
            const decision = checkOrderSwitch(initialSwitch, readSwitchSnapshot());
            if (decision === 'changed') {
              showToast({ message: 'Đã giữ giỏ hiện tại vì thông tin đơn thay đổi trong lúc tải bàn.' });
            }
            if (decision === 'apply' && fetched.order) {
              linkedOrderIdRef.current = fetched.order.id;
              tableIdRef.current = null;
              setLinkedOrderId(fetched.order.id);
              setActiveOrder(fetched.order);
              setLinkedOrderLoadStatus('loaded');
              setLinkedOrderError(null);
              setTableId(null);
              syncUrlToContext({
                linkedOrderId: fetched.order.id,
                serviceType: fetched.order.serviceType,
                tableId: null,
              });
            }
          }
        }

        setNetworkError(anyErr);
        if (!anyErr) {
          setLastUpdatedAt(new Date());
          notifySseHealthyRef.current();
        }
      } catch (err) {
        if (!mountedRef.current || accessRevokedRef.current || seq !== loadSeqRef.current) return;
        if (err instanceof FloorFetchTimeoutError) {
          setNetworkError('Quá thời gian kết nối máy chủ — giỏ hàng của bạn vẫn được giữ nguyên.');
          if (targetOrderId && !activeOrderRef.current && linkedOrderIdRef.current === targetOrderId) {
            setLinkedOrderLoadStatus('error');
            setLinkedOrderError(
              'Quá thời gian tải đơn đang mở. Món gọi thêm đã soạn vẫn được giữ nguyên.',
            );
          }
          return;
        }
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setNetworkError('Mất kết nối máy chủ — giỏ hàng của bạn vẫn được giữ nguyên.');
        if (targetOrderId && !activeOrderRef.current && linkedOrderIdRef.current === targetOrderId) {
          setLinkedOrderLoadStatus('error');
          setLinkedOrderError(
            'Mất kết nối khi tải đơn đang mở. Món gọi thêm đã soạn vẫn được giữ nguyên.',
          );
        }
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
    [fetchOrderDetail, handleForbidden, handleUnauthorized, readSwitchSnapshot, showToast, syncUrlToContext],
  );

  // Hydrate draft from sessionStorage (user-scoped) and apply URL params from /tables (BUG-027 & BUG-028)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const paramKey = `${paramOrderId ?? ''}|${paramTableId ?? ''}|${paramMode ?? ''}`;
    if (appliedParamKeyRef.current === paramKey && draftHydrated) {
      return;
    }

    const timer = window.setTimeout(() => {
      if (!mountedRef.current) return;
      switchSequenceRef.current += 1;
      setPendingSwitchConfirm(null);
      appliedParamKeyRef.current = paramKey;
      clearOtherUsersDrafts(window.sessionStorage, currentUser.id);
      const restored = loadPosDraft(window.sessionStorage, currentUser.id);
      const plan = planPosHydration({
        restored,
        paramOrderId,
        paramTableId,
        paramMode,
      });

      if (plan.kind === 'restore_uncertain') {
        const d = plan.draft;
        linkedOrderIdRef.current = d.orderId;
        serviceTypeRef.current = d.serviceType;
        paymentModeRef.current = d.paymentMode;
        tableIdRef.current = d.tableId;
        draftItemsRef.current = d.items;
        orderCodeRef.current = d.orderCode;
        reserveCodeKeyRef.current = d.reserveCodeKey;
        draftDiscountRef.current = d.draftDiscount ?? null;
        pendingSubmissionRef.current = d.pendingSubmission;

        setLinkedOrderId(d.orderId);
        setLinkedOrderLoadStatus(d.orderId ? 'loading' : 'idle');
        setLinkedOrderError(null);
        setServiceType(d.serviceType);
        setPaymentMode(d.paymentMode);
        setTableId(d.tableId);
        setDraftItems(d.items);
        setDraftStartedAt(d.draftStartedAt);
        setOrderCode(d.orderCode);
        setReserveCodeKey(d.reserveCodeKey);
        setDraftDiscount(d.draftDiscount ?? null);
        setPendingSubmission(d.pendingSubmission);
        if (d.pendingSubmission?.requiresPinReentry) {
          editActionsRef.current?.approversCtrl.ensureLoaded();
        }
        setDraftHydrated(true);
        void loadPosData('initial', { explicitOrderId: plan.loadOrderId });
        return;
      }

      if (plan.kind === 'restore_draft') {
        const d = plan.draft;
        linkedOrderIdRef.current = d.orderId;
        serviceTypeRef.current = d.serviceType;
        paymentModeRef.current = d.paymentMode;
        tableIdRef.current = d.tableId;
        draftItemsRef.current = d.items;
        orderCodeRef.current = d.orderCode;
        reserveCodeKeyRef.current = d.reserveCodeKey;
        draftDiscountRef.current = d.draftDiscount ?? null;

        setLinkedOrderId(d.orderId);
        setLinkedOrderLoadStatus(d.orderId ? 'loading' : 'idle');
        setLinkedOrderError(null);
        setServiceType(d.serviceType);
        setPaymentMode(d.paymentMode);
        setTableId(d.tableId);
        setDraftItems(d.items);
        setDraftStartedAt(d.draftStartedAt);
        setOrderCode(d.orderCode);
        setReserveCodeKey(d.reserveCodeKey);
        setDraftDiscount(d.draftDiscount ?? null);
        setDraftHydrated(true);

        if (plan.confirmSwitchTo) {
          const t = plan.confirmSwitchTo;
          const label =
            t.kind === 'order'
              ? 'đơn đang mở khác'
              : t.kind === 'table'
                ? 'bàn mới từ sơ đồ bàn'
                : 'đơn mang đi mới';
          setPendingSwitchConfirm({
            kind: 'switch_context',
            target: t,
            targetLabel: label,
            itemCount: countDraftItemQuantity(d.items),
            orderCode: d.orderCode,
            fromUrl: true,
            busy: false,
            error: null,
          });
        }

        void loadPosData('initial', {
          explicitOrderId: plan.loadOrderId,
          initialRequestedTableId:
            !plan.confirmSwitchTo && d.orderId === null && d.serviceType === 'DINE_IN'
              ? d.tableId
              : null,
        });
        return;
      }

      if (plan.kind === 'apply_target') {
        const t = plan.target;
        abortAndResetReserveCode();
        draftItemsRef.current = [];
        draftDiscountRef.current = null;
        setDraftItems(draftItemsRef.current);
        setDraftDiscount(null);
        setDraftStartedAt(null);
        if (t.kind === 'order') {
          linkedOrderIdRef.current = t.orderId;
          tableIdRef.current = null;
          setLinkedOrderId(t.orderId);
          setLinkedOrderLoadStatus('loading');
          setLinkedOrderError(null);
          setActiveOrder(null);
          setTableId(null);
          setDraftHydrated(true);
          void loadPosData('initial', { explicitOrderId: t.orderId });
          return;
        }
        if (t.kind === 'table') {
          linkedOrderIdRef.current = null;
          serviceTypeRef.current = 'DINE_IN';
          paymentModeRef.current = 'PAY_LATER';
          tableIdRef.current = t.tableId;
          setLinkedOrderId(null);
          setLinkedOrderLoadStatus('idle');
          setLinkedOrderError(null);
          setActiveOrder(null);
          setServiceType('DINE_IN');
          setPaymentMode('PAY_LATER');
          setTableId(t.tableId);
          setDraftHydrated(true);
          void loadPosData('initial', {
            explicitOrderId: null,
            initialRequestedTableId: t.tableId,
          });
          return;
        }
        linkedOrderIdRef.current = null;
        serviceTypeRef.current = 'TAKEAWAY';
        paymentModeRef.current = 'PAY_FIRST';
        tableIdRef.current = null;
        setLinkedOrderId(null);
        setLinkedOrderLoadStatus('idle');
        setLinkedOrderError(null);
        setActiveOrder(null);
        setServiceType('TAKEAWAY');
        setPaymentMode('PAY_FIRST');
        setTableId(null);
        setDraftHydrated(true);
        void loadPosData('initial', { explicitOrderId: null });
        return;
      }

      // fresh_takeaway
      linkedOrderIdRef.current = null;
      serviceTypeRef.current = 'TAKEAWAY';
      paymentModeRef.current = 'PAY_FIRST';
      tableIdRef.current = null;
      setLinkedOrderId(null);
      setLinkedOrderLoadStatus('idle');
      setLinkedOrderError(null);
      setActiveOrder(null);
      setServiceType('TAKEAWAY');
      setPaymentMode('PAY_FIRST');
      setTableId(null);
      setDraftHydrated(true);
      void loadPosData('initial', { explicitOrderId: null });
    }, 0);

    return () => window.clearTimeout(timer);
  }, [
    abortAndResetReserveCode,
    currentUser.id,
    draftHydrated,
    loadPosData,
    paramMode,
    paramOrderId,
    paramTableId,
  ]);

  const handlePosSseEvent = useCallback(async () => {
    if (accessRevokedRef.current) return;
    if (pollingBusyRef.current) {
      sseFollowUpPendingRef.current = true;
      return;
    }
    await loadPosData('poll');
  }, [loadPosData]);

  const handlePosVisibilityRestore = useCallback(() => {
    if (accessRevokedRef.current) return;
    void loadPosData('poll');
  }, [loadPosData]);

  const sse = useEventStream({
    enabled: accessState.kind === 'ok' && !loggingOut,
    events: POS_SSE_EVENTS,
    onEvent: handlePosSseEvent,
    onVisibilityRestore: handlePosVisibilityRestore,
  });

  useEffect(() => {
    notifySseHealthyRef.current = sse.notifyApiHealthy;
    closeSseRef.current = sse.closeNow;
    runFollowUpPollRef.current = () => void loadPosData('poll');
  }, [loadPosData, sse.closeNow, sse.notifyApiHealthy]);

  // 2-second polling & online/offline listeners (HOP-DONG-API §6.3.10)
  useEffect(() => {
    mountedRef.current = true;
    pollIntervalRef.current = window.setInterval(() => {
      void loadPosData('poll');
    }, POLL_INTERVAL_MS);

    const onOffline = () => {
      if (accessRevokedRef.current) return;
      setNetworkError('Mất kết nối mạng — giỏ hàng vẫn được giữ nguyên.');
    };
    const onOnline = () => {
      if (accessRevokedRef.current) return;
      void loadPosData('manual');
    };
    window.addEventListener('offline', onOffline);
    window.addEventListener('online', onOnline);

    return () => {
      mountedRef.current = false;
      if (pollIntervalRef.current !== null) {
        window.clearInterval(pollIntervalRef.current);
        pollIntervalRef.current = null;
      }
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('online', onOnline);
      loadAbortRef.current?.abort();
      verifyAbortRef.current?.abort();
      reserveAbortRef.current?.abort();
    };
  }, [loadPosData]);

  // Selected table info & external occupation detection (BUG-025)
  const selectedTableInfo = useMemo(() => findTableInFloor(floor, tableId), [floor, tableId]);
  const selectedTableName =
    selectedTableInfo &&
    selectedTableInfo.table.active &&
    selectedTableInfo.table.status === 'EMPTY'
      ? selectedTableInfo.table.name
      : null;

  const occupiedByOther = useMemo(
    () =>
      detectSelectedTableOccupiedByOther({
        serviceType,
        tableId,
        linkedOrderId,
        floor,
      }),
    [floor, linkedOrderId, serviceType, tableId],
  );

  // Execute a confirmed context switch (BUG-027: fetch new order FIRST before discarding old cart!)
  const applyContextSwitch = useCallback(
    async (target: PosTargetContext): Promise<{ ok: boolean; error: string | null }> => {
      if (pendingSubmissionRef.current) {
        return { ok: false, error: 'Đang có yêu cầu chưa rõ kết quả, không thể đổi đơn.' };
      }

      if (target.kind === 'order') {
        const start = readSwitchSnapshot();
        const fetched = await fetchOrderDetail(target.orderId);
        if (!mountedRef.current || accessRevokedRef.current) {
          return { ok: false, error: null };
        }
        const decision = checkOrderSwitch(start, readSwitchSnapshot());
        if (decision === 'superseded') return { ok: false, error: null };
        if (decision === 'changed') {
          const error = 'Đã hủy chuyển bàn vì thông tin đơn thay đổi trong lúc tải. Giỏ hiện tại được giữ nguyên.';
          showToast({ message: error });
          return { ok: false, error };
        }
        if (!fetched.order) {
          return { ok: false, error: fetched.error ?? 'Không tải được đơn hàng mới.' };
        }
        // Only clear old draft AFTER new order loaded successfully!
        contextEpochRef.current += 1;
        abortAndResetReserveCode();
        linkedOrderIdRef.current = fetched.order.id;
        tableIdRef.current = null;
        draftItemsRef.current = [];
        draftDiscountRef.current = null;
        setLinkedOrderId(fetched.order.id);
        setLinkedOrderLoadStatus('loaded');
        setLinkedOrderError(null);
        setActiveOrder(fetched.order);
        setTableId(null);
        setDraftItems([]);
        setDraftDiscount(null);
        setDraftStartedAt(null);
        setUnavailableLineIds(new Set());
        setActionError(null);
        setPriceNotice(null);
        syncUrlToContext({
          linkedOrderId: fetched.order.id,
          serviceType: fetched.order.serviceType,
          tableId: null,
        });
        return { ok: true, error: null };
      }

      contextEpochRef.current += 1;
      abortAndResetReserveCode();
      draftItemsRef.current = [];
      draftDiscountRef.current = null;
      setDraftItems([]);
      setDraftDiscount(null);
      setDraftStartedAt(null);
      setUnavailableLineIds(new Set());
      setActionError(null);
      setPriceNotice(null);

      if (target.kind === 'table') {
        linkedOrderIdRef.current = null;
        serviceTypeRef.current = 'DINE_IN';
        paymentModeRef.current = 'PAY_LATER';
        tableIdRef.current = target.tableId;
        setLinkedOrderId(null);
        setLinkedOrderLoadStatus('idle');
        setLinkedOrderError(null);
        setActiveOrder(null);
        setServiceType('DINE_IN');
        setPaymentMode('PAY_LATER');
        setTableId(target.tableId);
        syncUrlToContext({
          linkedOrderId: null,
          serviceType: 'DINE_IN',
          tableId: target.tableId,
        });
        return { ok: true, error: null };
      }

      linkedOrderIdRef.current = null;
      serviceTypeRef.current = 'TAKEAWAY';
      paymentModeRef.current = 'PAY_FIRST';
      tableIdRef.current = null;
      setLinkedOrderId(null);
      setLinkedOrderLoadStatus('idle');
      setLinkedOrderError(null);
      setActiveOrder(null);
      setServiceType('TAKEAWAY');
      setPaymentMode('PAY_FIRST');
      setTableId(null);
      syncUrlToContext({
        linkedOrderId: null,
        serviceType: 'TAKEAWAY',
        tableId: null,
      });
      return { ok: true, error: null };
    },
    [abortAndResetReserveCode, fetchOrderDetail, readSwitchSnapshot, showToast, syncUrlToContext],
  );

  const requestContextSwitch = useCallback(
    (target: PosTargetContext, targetLabel: string) => {
      switchSequenceRef.current += 1;
      const check = evaluateContextSwitch(
        {
          linkedOrderId: linkedOrderIdRef.current,
          serviceType: serviceTypeRef.current,
          paymentMode: paymentModeRef.current,
          tableId: tableIdRef.current,
          itemCount: countDraftItemQuantity(draftItemsRef.current),
          orderCode: orderCodeRef.current,
          pendingSubmission: pendingSubmissionRef.current,
        },
        target,
      );

      if (check.decision === 'block_uncertain' || check.decision === 'noop_same_context') {
        return;
      }

      if (check.decision === 'confirm_discard') {
        setPendingSwitchConfirm({
          kind: 'switch_context',
          target,
          targetLabel,
          itemCount: check.itemCount,
          orderCode: check.orderCode,
          fromUrl: false,
          busy: false,
          error: null,
        });
        return;
      }

      void applyContextSwitch(target).then((res) => {
        if (!res.ok && res.error) {
          setActionError(res.error);
        }
      });
    },
    [applyContextSwitch],
  );

  // Helper: clear PAY_FIRST draft discount when items/quantities/prices change (Rule 5)
  const clearDraftDiscountOnCartMutation = useCallback(() => {
    if (draftDiscountRef.current !== null) {
      draftDiscountRef.current = null;
      setDraftDiscount(null);
      setPriceNotice(
        'Đã gỡ giảm giá tạm vì món hoặc số lượng trong giỏ vừa thay đổi. Vui lòng áp dụng và duyệt lại nếu cần.',
      );
    }
  }, []);

  // Helper: immediately add or open config modal for a selected menu item
  const proceedAddMenuItem = (item: ItemDto, currentDraft: readonly PosDraftItem[]) => {
    setActionError(null);
    const activeSizes = getActiveSizes(item);
    if (activeSizes.length > 0) {
      setConfigModal({ item, editingLine: null });
      return;
    }

    const result = addOrMergeDraftItem(
      currentDraft,
      {
        menuItemId: item.id,
        code: item.code,
        name: item.name,
        basePrice: item.basePrice,
        sizeOptionId: null,
        sizeName: null,
        sizeExtraPrice: 0,
        modifiers: [],
        quantity: 1,
        note: '',
      },
      () => crypto.randomUUID(),
    );
    if (!result.ok) {
      setActionError(result.error);
      return;
    }
    if (!draftStartedAt) {
      setDraftStartedAt(new Date().toISOString());
    }
    clearDraftDiscountOnCartMutation();
    draftItemsRef.current = result.items;
    draftItemCountRef.current = result.items.length;
    setDraftItems(result.items);
  };

  // Cart manipulation handlers (guarded by BUG-034 orderMode)
  const handleSelectMenuItem = (item: ItemDto) => {
    if (locked || item.status !== 'AVAILABLE') return;
    const mode = orderModeRef.current;
    const decision = evaluateMenuItemSelection({
      mode,
      draftItemCount: draftItemsRef.current.length,
    });

    if (decision === 'block_linked_unavailable') {
      return;
    }

    if (decision === 'confirm_discard_closed_add_items' && mode.kind === 'linked_closed') {
      setPendingSwitchConfirm({
        kind: 'discard_closed_order_add_items',
        closedOrderCode: mode.order.code,
        closedOrderStatusLabel: formatOrderStatusVn(mode.order.status),
        itemCount: countDraftItemQuantity(draftItemsRef.current),
        pendingMenuItem: item,
      });
      return;
    }

    if (decision === 'start_new_from_closed') {
      contextEpochRef.current += 1;
      abortAndResetReserveCode();
      linkedOrderIdRef.current = null;
      tableIdRef.current = null;
      serviceTypeRef.current = 'TAKEAWAY';
      paymentModeRef.current = 'PAY_FIRST';
      draftDiscountRef.current = null;
      setLinkedOrderId(null);
      setLinkedOrderLoadStatus('idle');
      setLinkedOrderError(null);
      setActiveOrder(null);
      setTableId(null);
      setServiceType('TAKEAWAY');
      setPaymentMode('PAY_FIRST');
      setDraftDiscount(null);
      syncUrlToContext({ linkedOrderId: null, serviceType: 'TAKEAWAY', tableId: null });
      proceedAddMenuItem(item, []);
      return;
    }

    proceedAddMenuItem(item, draftItemsRef.current);
  };

  const handleConfirmItemConfig = (candidate: Omit<PosDraftItem, 'draftLineId'>) => {
    if (!configModal || locked) return;
    setActionError(null);
    const result = configModal.editingLine
      ? replaceDraftItem(draftItems, configModal.editingLine.draftLineId, candidate)
      : addOrMergeDraftItem(draftItems, candidate, () => crypto.randomUUID());

    if (!result.ok) {
      setActionError(result.error);
      return;
    }
    if (!draftStartedAt) {
      setDraftStartedAt(new Date().toISOString());
    }
    clearDraftDiscountOnCartMutation();
    draftItemsRef.current = result.items;
    draftItemCountRef.current = result.items.length;
    setDraftItems(result.items);
    if (configModal.editingLine) {
      setUnavailableLineIds((prev) => {
        const next = new Set(prev);
        next.delete(configModal.editingLine!.draftLineId);
        return next;
      });
    }
    setConfigModal(null);
  };

  const handleUpdateDraftQty = (draftLineId: string, delta: number) => {
    if (locked) return;
    setActionError(null);
    const next = updateDraftItemQuantity(draftItems, draftLineId, delta);
    clearDraftDiscountOnCartMutation();
    draftItemsRef.current = next;
    draftItemCountRef.current = next.length;
    setDraftItems(next);
    if (next.length === 0) {
      setDraftStartedAt(null);
      setUnavailableLineIds(new Set());
    }
  };

  const handleEditDraftLine = (line: PosDraftItem) => {
    if (locked) return;
    for (const cat of catalog.categories) {
      const found = cat.items.find((i) => i.id === line.menuItemId);
      if (found) {
        setConfigModal({ item: found, editingLine: line });
        return;
      }
    }
    setActionError('Món này không còn trong thực đơn hiện tại. Vui lòng xóa khỏi giỏ hàng.');
  };

  const handleClearDraft = () => {
    if (locked) return;
    contextEpochRef.current += 1;
    abortAndResetReserveCode();
    draftItemsRef.current = [];
    draftItemCountRef.current = 0;
    draftDiscountRef.current = null;
    setDraftItems([]);
    setDraftDiscount(null);
    setDraftStartedAt(null);
    setUnavailableLineIds(new Set());
    setActionError(null);
    setPriceNotice(null);
  };

  const handleStartNewOrder = () => {
    requestContextSwitch({ kind: 'new_order' }, 'đơn mới');
  };

  const handleSwitchServiceType = (next: CreateOrderInput['serviceType']) => {
    // BUG-034: strictly block switching service type unless in 'new_draft'
    if (locked || next === serviceType || !canRunNewDraftAction(orderModeRef.current)) return;
    contextEpochRef.current += 1;
    setActionError(null);
    serviceTypeRef.current = next;
    setServiceType(next);
    if (next === 'TAKEAWAY') {
      paymentModeRef.current = 'PAY_FIRST';
      tableIdRef.current = null;
      setPaymentMode('PAY_FIRST');
      setTableId(null);
      syncUrlToContext({ linkedOrderId: null, serviceType: 'TAKEAWAY', tableId: null });
    } else {
      const nextMode: CreateOrderInput['paymentMode'] =
        orderCodeRef.current || draftDiscountRef.current ? 'PAY_FIRST' : 'PAY_LATER';
      paymentModeRef.current = nextMode;
      setPaymentMode(nextMode);
      if (!tableIdRef.current) {
        syncUrlToContext({ linkedOrderId: null, serviceType: 'DINE_IN', tableId: null });
        setTablePickerOpen(true);
      } else {
        syncUrlToContext({
          linkedOrderId: null,
          serviceType: 'DINE_IN',
          tableId: tableIdRef.current,
        });
      }
    }
  };

  const handleSwitchPaymentMode = (next: CreateOrderInput['paymentMode']) => {
    // BUG-034: strictly block switching payment mode unless in 'new_draft'
    if (locked || next === paymentMode || !canRunNewDraftAction(orderModeRef.current)) return;
    setActionError(null);
    if (next === 'PAY_LATER' && orderCodeRef.current) {
      // BUG-033 & BUG-042: explicit kind 'drop_vietqr_to_pay_later' (keeps cart items, states discount removal if present)
      setPendingSwitchConfirm({
        kind: 'drop_vietqr_to_pay_later',
        orderCode: orderCodeRef.current,
        itemCount: countDraftItemQuantity(draftItemsRef.current),
        hasDiscount: draftDiscountRef.current !== null,
      });
      return;
    }
    contextEpochRef.current += 1;
    paymentModeRef.current = next;
    setPaymentMode(next);
    if (next === 'PAY_LATER') {
      abortAndResetReserveCode();
      if (draftDiscountRef.current) {
        draftDiscountRef.current = null;
        setDraftDiscount(null);
        setPriceNotice('Đã gỡ giảm giá tạm vì đơn trả sau sẽ áp dụng giảm giá sau khi mở bàn.');
      }
    }
  };

  const handleSelectEmptyTable = (table: FloorTable) => {
    if (locked) return;
    setTablePickerOpen(false);
    // BUG-034: when linkedOrderId exists (loading/error/open/closed), treat as context switch via confirm
    if (!canRunNewDraftAction(orderModeRef.current)) {
      requestContextSwitch({ kind: 'table', tableId: table.id }, `bàn ${table.name}`);
      return;
    }
    contextEpochRef.current += 1;
    serviceTypeRef.current = 'DINE_IN';
    tableIdRef.current = table.id;
    setServiceType('DINE_IN');
    setTableId(table.id);
    setActionError(null);
    syncUrlToContext({ linkedOrderId: null, serviceType: 'DINE_IN', tableId: table.id });
  };

  const handleOpenOccupiedOrder = (occupiedOrderId: string) => {
    if (locked) return;
    setTablePickerOpen(false);
    const tableMatch = floor.areas
      .flatMap((a) => a.tables)
      .find((t) => t.status === 'OCCUPIED' && t.order.id === occupiedOrderId);
    const label = tableMatch ? `đơn bàn ${tableMatch.name}` : 'đơn đang mở khác';
    requestContextSwitch({ kind: 'order', orderId: occupiedOrderId }, label);
  };

  // Reserve ORD code for PAY_FIRST VietQR (API-20) — guarded synchronously & against stale responses (BUG-030, BUG-034 & BUG-061)
  const handleRequestReserveCode = useCallback(async () => {
    if (
      reservingCodeRef.current ||
      pendingSubmissionRef.current !== null ||
      orderCodeRef.current ||
      !canRunNewDraftAction(orderModeRef.current)
    ) {
      return;
    }
    reservingCodeRef.current = true;
    setReservingCode(true);
    setReserveError(null);
    const key = reserveCodeKeyRef.current ?? crypto.randomUUID();
    if (!reserveCodeKeyRef.current) {
      reserveCodeKeyRef.current = key;
      setReserveCodeKey(key);
    }
    const requestEpoch = ++contextEpochRef.current;
    reserveAbortRef.current?.abort();
    const controller = new AbortController();
    reserveAbortRef.current = controller;

    try {
      const res = await fetchFloorJsonWithTimeout<ReservationDto & PosApiErrorBody>(
        '/api/v1/orders/reserve-code',
        {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ idempotencyKey: key }),
          signal: controller.signal,
        },
        WRITE_TIMEOUT_MS,
      );

      if (!mountedRef.current || accessRevokedRef.current || controller.signal.aborted) return;

      // BUG-030: discard response if reserveCodeKey or draft epoch changed while awaiting!
      const stillValid = shouldAcceptReservedCode({
        requestKey: key,
        currentReserveKey: reserveCodeKeyRef.current,
        requestEpoch,
        currentEpoch: contextEpochRef.current,
        paymentMode: paymentModeRef.current,
        linkedOrderId: linkedOrderIdRef.current,
      });
      if (!stillValid) return;

      if (!res.ok) {
        if (res.status === 401) {
          handleUnauthorized();
          return;
        }
        if (res.status === 403) {
          handleForbidden();
          return;
        }
        const mapped = mapPosError(res.status, res.data, 'Không giữ được mã đơn hàng cho VietQR.');
        if (res.status < 500) {
          reserveCodeKeyRef.current = null;
          setReserveCodeKey(null);
        }
        setReserveError(mapped.message);
        return;
      }
      if (!res.data?.code) {
        setReserveError('Máy chủ không trả về mã đơn hàng hợp lệ.');
        return;
      }
      orderCodeRef.current = res.data.code;
      setOrderCode(res.data.code);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      if (!mountedRef.current || accessRevokedRef.current) return;
      const stillValid = shouldAcceptReservedCode({
        requestKey: key,
        currentReserveKey: reserveCodeKeyRef.current,
        requestEpoch,
        currentEpoch: contextEpochRef.current,
        paymentMode: paymentModeRef.current,
        linkedOrderId: linkedOrderIdRef.current,
      });
      if (!stillValid) return;
      if (err instanceof FloorFetchTimeoutError) {
        setReserveError('Quá thời gian giữ mã VietQR. Bấm lấy mã lại (dùng đúng khóa cũ).');
      } else {
        setReserveError('Mất kết nối mạng khi giữ mã VietQR. Kiểm tra mạng rồi thử lại.');
      }
    } finally {
      if (reserveAbortRef.current === controller) {
        reserveAbortRef.current = null;
        reservingCodeRef.current = false;
        if (mountedRef.current) {
          setReservingCode(false);
        }
      }
    }
  }, [handleForbidden, handleUnauthorized]);

  // Central idempotent write executor (handles all 9 POS commands, BUG-024, BUG-061 & T-023 Rules 1-3, 5, 7, 8)
  const executeSubmission = useCallback(
    async (
      submission: PendingSubmission,
      wasPreviouslyUncertain: boolean,
      ephemeralPin?: string,
    ) => {
      // BUG-061: Synchronous entry guard using pendingSubmissionRef before any state/async work.
      // Prevents same-tick double/triple clicks from creating duplicate orders and blocks overwriting
      // an existing uncertain command with a different idempotencyKey.
      const prevPending = pendingSubmissionRef.current;
      const entry = evaluateSubmissionEntry(prevPending, submission, wasPreviouslyUncertain);
      if (!entry.allow) {
        return;
      }

      const inFlight: PendingSubmission = { ...submission, status: 'submitting' };
      pendingSubmissionRef.current = inFlight;

      // BUG-040: Persist BEFORE fetch (all 9 write commands) and verify read-back.
      // New submission that cannot persist MUST NOT call the server; restore ref & state so button never wedges.
      // Retry of an already-uncertain submission is allowed (key is in memory) with warning not to close/reload.
      const persisted = persistCurrentDraft({ pendingSubmission: inFlight });
      const persistenceDecision = decideSubmissionPersistence({
        wasPreviouslyUncertain,
        persisted,
      });

      if (!persistenceDecision.allowSend) {
        pendingSubmissionRef.current = prevPending;
        setPendingSubmission(prevPending);
        setActionError(persistenceDecision.blockMessage);
        setStorageWarning(persistenceDecision.blockMessage);
        return;
      }

      // Rule 8 + BUG-048: abort any in-flight poll GET, advance epoch/seq, and release pollingBusyRef
      // so failed writes that do not reload cannot permanently wedge polling/SSE.
      contextEpochRef.current += 1;
      cancelActiveLoad(true);

      setPendingSubmission(inFlight);
      setActionError(null);
      setPriceNotice(null);
      setStorageWarning(persistenceDecision.retryWarning);
      editActionsRef.current?.clearPinError();

      const wire = buildWirePayloadForSubmission(submission, ephemeralPin);

      try {
        const res = await fetchFloorJsonWithTimeout<
          { order?: OrderDto; newOrder?: OrderDto } & PosApiErrorBody
        >(
          wire.url,
          {
            method: 'POST',
            credentials: 'include',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(wire.body),
          },
          WRITE_TIMEOUT_MS,
        );

        if (!mountedRef.current || accessRevokedRef.current) return;

        if (!res.ok) {
          const errorCode = res.data?.error?.code ?? null;
          const errorMessage = res.data?.error?.message ?? null;
          const outcome = resolveSubmissionHttpError({
            status: res.status,
            errorCode,
            errorMessage,
            wasPreviouslyUncertain,
            sentWithoutPin: wire.sentWithoutPin,
            submission,
          });

          if (outcome.action === 'unauthorized') {
            // BUG-024 & BUG-061: keep pendingSubmission when retrying an uncertain request; clear on first-try 401
            pendingSubmissionRef.current = outcome.nextPendingSubmission;
            setPendingSubmission(outcome.nextPendingSubmission);
            persistCurrentDraft({ pendingSubmission: outcome.nextPendingSubmission });
            handleUnauthorized();
            return;
          }

          if (outcome.action === 'forbidden') {
            // BUG-024 & BUG-061: keep pendingSubmission until /auth/me confirms role truly lost
            pendingSubmissionRef.current = outcome.nextPendingSubmission;
            setPendingSubmission(outcome.nextPendingSubmission);
            persistCurrentDraft({ pendingSubmission: outcome.nextPendingSubmission });
            handleForbidden();
            return;
          }

          if (outcome.action === 'uncertain') {
            pendingSubmissionRef.current = outcome.nextPendingSubmission;
            setPendingSubmission(outcome.nextPendingSubmission);
            persistCurrentDraft({ pendingSubmission: outcome.nextPendingSubmission });
            setActionError('Máy chủ gặp sự cố — chưa rõ thao tác đã ghi hay chưa. Bấm Gửi lại cùng khóa.');
            return;
          }

          // Rule 1, Rule 2 & BUG-038: PIN / approval errors stay in-dialog (NEVER logout / role-revoke / discard PaymentModal)
          // When no modal is open (e.g. reloaded page retrying from PosOrderPanel), surface 403 reason on PosOrderPanel.
          if (
            outcome.action === 'pin_error' ||
            outcome.action === 'approval_error' ||
            outcome.action === 'pin_locked' ||
            outcome.action === 'pin_reentry_required'
          ) {
            pendingSubmissionRef.current = outcome.nextPendingSubmission;
            setPendingSubmission(outcome.nextPendingSubmission);
            persistCurrentDraft({ pendingSubmission: outcome.nextPendingSubmission });
            const mapped = mapPosError(res.status, res.data);
            const hasOpenApprovalModal = Boolean(
              paymentModalContextRef.current !== null ||
                editActionsRef.current?.discountModalTarget !== null ||
                editActionsRef.current?.voidModalTarget !== null,
            );
            const display = resolveApprovalErrorDisplay({
              action: outcome.action,
              message: mapped.message,
              hasOpenApprovalModal,
              hasRemainingUncertainBox: Boolean(outcome.nextPendingSubmission?.requiresPinReentry),
            });
            if (display.panelActionError) {
              setActionError(display.panelActionError);
            }
            editActionsRef.current?.handleApprovalErrorResponse({
              action: outcome.action,
              code: mapped.code,
              message: mapped.message,
              body: res.data,
            });
            return;
          }

          // Definite 4xx business rejection (DEC-030): clear pendingSubmission & unlock editing
          pendingSubmissionRef.current = null;
          setPendingSubmission(null);
          const mapped = mapPosError(res.status, res.data);

          if (mapped.clearReservedCode) {
            abortAndResetReserveCode();
          }

          setActionError(mapped.message);

          if (mapped.code === 'ITEM_UNAVAILABLE') {
            setPaymentModalContext(null);
            if (mapped.unavailableNames.length > 0) {
              const lowerNames = new Set(mapped.unavailableNames.map((n) => n.toLowerCase()));
              setUnavailableLineIds(
                new Set(
                  draftItemsRef.current
                    .filter((l) => {
                      const sizeLabel = l.sizeName ? `${l.name} ${l.sizeName}` : l.name;
                      return (
                        lowerNames.has(l.name.toLowerCase()) ||
                        lowerNames.has(sizeLabel.toLowerCase()) ||
                        l.modifiers.some((m) => lowerNames.has(m.name.toLowerCase()))
                      );
                    })
                    .map((l) => l.draftLineId),
                ),
              );
            }
          }

          if (mapped.code === 'PAYMENT_MISMATCH') {
            setPriceNotice(
              'Tổng tiền không khớp với bảng giá hoặc trạng thái mới nhất từ máy chủ. Hệ thống đang tải lại thực đơn — vui lòng xem lại trước khi thu tiền, không tự động thu.',
            );
          }

          if (mapped.code === 'ORDER_VERSION_CONFLICT' || mapped.code === 'ORDER_NOT_OPEN') {
            setPriceNotice(mapped.message);
            editActionsRef.current?.closeAllEditModals();
          }

          if (
            mapped.code === 'TABLE_OCCUPIED' ||
            mapped.code === 'TABLE_INACTIVE' ||
            mapped.code === 'SHIFT_REQUIRED'
          ) {
            setPaymentModalContext(null);
          }

          persistCurrentDraft({
            pendingSubmission: null,
            ...(mapped.clearReservedCode ? { orderCode: null, reserveCodeKey: null } : {}),
          });

          if (
            mapped.shouldReloadCatalog ||
            mapped.shouldReloadFloor ||
            mapped.shouldReloadOrder ||
            mapped.shouldReloadShift
          ) {
            void loadPosData('manual', {
              explicitOrderId: submission.kind === 'create' ? null : submission.orderId,
            });
          }
          return;
        }

        const serverOrder = res.data?.order;
        if (!serverOrder) {
          const uncertain: PendingSubmission = { ...submission, status: 'uncertain' };
          pendingSubmissionRef.current = uncertain;
          setPendingSubmission(uncertain);
          persistCurrentDraft({ pendingSubmission: uncertain });
          setActionError('Phản hồi từ máy chủ thiếu thông tin đơn hàng. Bấm Gửi lại cùng khóa.');
          return;
        }

        // SUCCESS — always use server's numbers & clear draft/lock
        contextEpochRef.current += 1;
        cancelActiveLoad(true);
        pendingSubmissionRef.current = null;
        setPendingSubmission(null);
        abortAndResetReserveCode();
        draftItemsRef.current = [];
        draftItemCountRef.current = 0;
        draftDiscountRef.current = null;
        setDraftItems([]);
        setDraftDiscount(null);
        setDraftStartedAt(null);
        setUnavailableLineIds(new Set());
        setActionError(null);
        setStorageWarning(null);
        setPaymentModalContext(null);
        editActionsRef.current?.closeAllEditModals();
        setMobileCartOpen(false);
        if (typeof window !== 'undefined') {
          removePosDraft(window.sessionStorage, currentUser.id);
        }

        if (submission.kind === 'create' && serverOrder.status === 'SUBMITTED') {
          linkedOrderIdRef.current = serverOrder.id;
          tableIdRef.current = null;
          setLinkedOrderId(serverOrder.id);
          setLinkedOrderLoadStatus('loaded');
          setLinkedOrderError(null);
          setActiveOrder(serverOrder);
          setTableId(null);
          syncUrlToContext({
            linkedOrderId: serverOrder.id,
            serviceType: serverOrder.serviceType,
            tableId: null,
          });
          if (serverOrder.total !== submission.expectedTotal) {
            setPriceNotice(
              `Máy chủ xác nhận tổng đơn là ${formatVnd(serverOrder.total)} (khác tạm tính ${formatVnd(submission.expectedTotal)} do thực đơn vừa thay đổi). Hệ thống đã tải lại thực đơn.`,
            );
          }
          showToast({
            message: `Đã gửi đơn ${serverOrder.code} (${serverOrder.tableName ?? 'Tại bàn'}) sang KDS · Tổng ${formatVnd(serverOrder.total)}.`,
          });
        } else if (submission.kind === 'add_items') {
          linkedOrderIdRef.current = serverOrder.id;
          setLinkedOrderId(serverOrder.id);
          setLinkedOrderLoadStatus('loaded');
          setLinkedOrderError(null);
          setActiveOrder(serverOrder);
          showToast({
            message: `Đã gọi thêm món vào đơn ${serverOrder.code} · Tổng mới ${formatVnd(serverOrder.total)}.`,
          });
        } else if (submission.kind === 'discount') {
          linkedOrderIdRef.current = serverOrder.id;
          setLinkedOrderId(serverOrder.id);
          setLinkedOrderLoadStatus('loaded');
          setLinkedOrderError(null);
          setActiveOrder(serverOrder);
          showToast({
            message:
              submission.payload.discount === null
                ? `Đã gỡ giảm giá đơn ${serverOrder.code} · Tổng ${formatVnd(serverOrder.total)}.`
                : `Đã giảm -${formatVnd(serverOrder.discountAmount)} cho đơn ${serverOrder.code} · Tổng mới ${formatVnd(serverOrder.total)}.`,
          });
        } else if (submission.kind === 'void_item' || submission.kind === 'void_order') {
          linkedOrderIdRef.current = serverOrder.id;
          setLinkedOrderId(serverOrder.id);
          setLinkedOrderLoadStatus('loaded');
          setLinkedOrderError(null);
          setActiveOrder(serverOrder);
          if (serverOrder.status === 'VOIDED') {
            showToast({
              message: `Đã hủy toàn bộ đơn ${serverOrder.code}${serverOrder.tableName ? ` (Bàn ${serverOrder.tableName} đã trả trống)` : ''}.`,
            });
          } else {
            showToast({
              message: `Đã hủy món ${submission.kind === 'void_item' ? submission.itemName : ''} · Tổng mới ${formatVnd(serverOrder.total)}.`,
            });
          }
        } else if (submission.kind === 'transfer') {
          setFloor((prev) => applyOrderToFloor(prev, serverOrder));
          linkedOrderIdRef.current = serverOrder.id;
          setLinkedOrderId(serverOrder.id);
          setLinkedOrderLoadStatus('loaded');
          setLinkedOrderError(null);
          setActiveOrder(serverOrder);
          showToast({
            message: `Đã chuyển đơn ${serverOrder.code} sang bàn ${serverOrder.tableName ?? submission.targetTableName}.`,
          });
        } else if (submission.kind === 'split') {
          const splitNewOrder = res.data?.newOrder;
          setFloor((prev) =>
            splitNewOrder
              ? applyOrderToFloor(applyOrderToFloor(prev, serverOrder), splitNewOrder)
              : applyOrderToFloor(prev, serverOrder),
          );
          linkedOrderIdRef.current = serverOrder.id;
          setLinkedOrderId(serverOrder.id);
          setLinkedOrderLoadStatus('loaded');
          setLinkedOrderError(null);
          setActiveOrder(serverOrder);
          showToast({
            message: splitNewOrder
              ? `Đã tách món sang bàn ${splitNewOrder.tableName ?? submission.targetTableName} (${splitNewOrder.code}).`
              : `Đã tách món sang bàn ${submission.targetTableName}.`,
            ...(splitNewOrder
              ? {
                  action: {
                    label: `Mở bàn ${splitNewOrder.tableName ?? submission.targetTableName}`,
                    onClick: () => {
                      requestContextSwitch(
                        { kind: 'order', orderId: splitNewOrder.id },
                        `đơn bàn ${splitNewOrder.tableName ?? submission.targetTableName}`,
                      );
                    },
                  },
                }
              : {}),
          });
        } else if (submission.kind === 'merge') {
          // Server returns target merged order
          setFloor((prev) =>
            applyOrderToFloor(
              applyOrderToFloor(prev, { ...serverOrder, id: submission.orderId, status: 'MERGED' }),
              serverOrder,
            ),
          );
          linkedOrderIdRef.current = serverOrder.id;
          tableIdRef.current = null;
          setLinkedOrderId(serverOrder.id);
          setLinkedOrderLoadStatus('loaded');
          setLinkedOrderError(null);
          setActiveOrder(serverOrder);
          setTableId(null);
          syncUrlToContext({
            linkedOrderId: serverOrder.id,
            serviceType: serverOrder.serviceType,
            tableId: null,
          });
          showToast({
            message: `Đã gộp bàn ${submission.sourceTableName} vào bàn ${serverOrder.tableName ?? submission.targetTableName} (${serverOrder.code}) · Tạm tính ${formatVnd(serverOrder.subtotal)}.`,
          });
        } else {
          // PAID (PAY_FIRST create or PAY_LATER pay)
          const cashPay = serverOrder.payments.find((p) => p.method === 'CASH');
          const changeText =
            cashPay && cashPay.changeAmount > 0
              ? ` · Tiền thối ${formatVnd(cashPay.changeAmount)}`
              : '';
          showToast({
            message: `Đã thu ${formatVnd(serverOrder.total)} (${serverOrder.code})${changeText}`,
            receiptOrder: serverOrder,
          });
          setReceiptModal({ order: serverOrder, isReprint: false });
          linkedOrderIdRef.current = null;
          tableIdRef.current = null;
          serviceTypeRef.current = 'TAKEAWAY';
          paymentModeRef.current = 'PAY_FIRST';
          setLinkedOrderId(null);
          setLinkedOrderLoadStatus('idle');
          setLinkedOrderError(null);
          setActiveOrder(null);
          setTableId(null);
          setServiceType('TAKEAWAY');
          setPaymentMode('PAY_FIRST');
          syncUrlToContext({ linkedOrderId: null, serviceType: 'TAKEAWAY', tableId: null });
        }

        void loadPosData('manual', {
          explicitOrderId: serverOrder.status === 'SUBMITTED' ? serverOrder.id : null,
        });
      } catch (err) {
        if (!mountedRef.current || accessRevokedRef.current) return;
        const uncertain: PendingSubmission = { ...submission, status: 'uncertain' };
        pendingSubmissionRef.current = uncertain;
        setPendingSubmission(uncertain);
        persistCurrentDraft({ pendingSubmission: uncertain });
        if (err instanceof FloorFetchTimeoutError) {
          setActionError(
            'Quá thời gian chờ phản hồi từ máy chủ. Dữ liệu và khóa gửi đã được giữ nguyên — bấm Gửi lại cùng khóa.',
          );
        } else {
          setActionError(
            'Mất kết nối mạng khi gửi yêu cầu. Dữ liệu và khóa gửi đã được giữ nguyên — kiểm tra mạng rồi bấm Gửi lại cùng khóa.',
          );
        }
      }
    },
    [
      abortAndResetReserveCode,
      cancelActiveLoad,
      currentUser.id,
      handleForbidden,
      handleUnauthorized,
      loadPosData,
      persistCurrentDraft,
      requestContextSwitch,
      showToast,
      syncUrlToContext,
    ],
  );

  // T-023 edit modals & approval controller hook
  const editActions = usePosEditActions({
    userRole: currentUser.role,
    orderModeRef,
    draftItemCountRef,
    hasOpenShift: Boolean(shiftState.shift),
    locked,
    onUnauthorized: handleUnauthorized,
    onForbidden: handleForbidden,
    onSetActionError: setActionError,
    onSetDraftDiscount: (next) => {
      draftDiscountRef.current = next;
      setDraftDiscount(next);
    },
    onExecuteSubmission: executeSubmission,
  });

  useEffect(() => {
    editActionsRef.current = editActions;
  }, [editActions]);

  const hasChildModalOverSheet = Boolean(
    configModal ||
      tablePickerOpen ||
      paymentModalContext !== null ||
      openShiftModalOpen ||
      paidOrdersOpen ||
      receiptModal ||
      pendingSwitchConfirm ||
      logoutWarnings ||
      editActions.hasAnyEditModalOpen,
  );

  useModalFocus(mobileSheetRef, {
    active: mobileCartOpen && !hasChildModalOverSheet,
  });

  useEffect(() => {
    if (!mobileCartOpen || hasChildModalOverSheet) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !locked) {
        setMobileCartOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [hasChildModalOverSheet, locked, mobileCartOpen]);

  // Action triggers (strictly guarded by orderMode & synchronous pendingSubmissionRef — BUG-034 & BUG-061)
  const handleSubmitPayLater = () => {
    if (
      locked ||
      pendingSubmissionRef.current !== null ||
      !shiftState.shift ||
      !canRunNewDraftAction(orderModeRef.current)
    ) {
      return;
    }
    if (!tableId || !selectedTableName) {
      setActionError('Vui lòng chọn một bàn đang trống trước khi gửi pha chế.');
      return;
    }
    const subtotal = calculateProvisionalSubtotal(draftItems);
    if (draftItems.length === 0 || subtotal === null) {
      setActionError('Giỏ hàng trống hoặc vượt quá giới hạn số tiền.');
      return;
    }
    const started = draftStartedAt ?? new Date().toISOString();
    const idempotencyKey = crypto.randomUUID();
    const payload: SanitizedCreateOrderPayload = {
      idempotencyKey,
      serviceType: 'DINE_IN',
      paymentMode: 'PAY_LATER',
      tableId,
      draftStartedAt: started,
      items: toApiItemInputs(draftItems),
    };
    void executeSubmission(
      {
        kind: 'create',
        idempotencyKey,
        payload,
        expectedTotal: subtotal,
        hasVietQr: false,
        orderCode: null,
        summaryLabel: `Mở bàn ${selectedTableName}`,
        status: 'submitting',
      },
      false,
    );
  };

  const handleSubmitAddItems = () => {
    const mode = orderModeRef.current;
    if (locked || pendingSubmissionRef.current !== null || !shiftState.shift || mode.kind !== 'linked_open') {
      return;
    }
    const addedSubtotal = calculateProvisionalSubtotal(draftItems);
    if (draftItems.length === 0 || addedSubtotal === null) return;
    const idempotencyKey = crypto.randomUUID();
    const payload: AddItemsInput = {
      idempotencyKey,
      version: mode.order.version,
      items: toApiItemInputs(draftItems),
    };
    void executeSubmission(
      {
        kind: 'add_items',
        orderId: mode.order.id,
        idempotencyKey,
        payload,
        expectedAddedSubtotal: addedSubtotal,
        hasVietQr: false,
        orderCode: mode.order.code,
        summaryLabel: `Gọi thêm món vào đơn ${mode.order.code}`,
        status: 'submitting',
      },
      false,
    );
  };

  const handleOpenPayment = () => {
    if (locked || !shiftState.shift) return;
    const mode = orderModeRef.current;
    setActionError(null);
    setPriceNotice(null);
    setReserveError(null);
    editActions.clearPinError();

    if (mode.kind === 'linked_loading' || mode.kind === 'linked_error' || mode.kind === 'linked_closed') {
      return;
    }

    if (mode.kind === 'linked_open') {
      if (draftItemsRef.current.length > 0) {
        setActionError('Vui lòng gửi hoặc xóa món gọi thêm trước khi thu tiền.');
        return;
      }
      setPaymentModalContext({ mode: 'PAY_LATER', orderId: mode.order.id });
      return;
    }

    // new_draft
    if (!canOpenPaymentInMode({ mode, draftItemCount: draftItemsRef.current.length })) return;
    if (serviceType === 'DINE_IN' && (!tableId || !selectedTableName)) {
      setActionError('Đơn tại bàn trả trước cần chọn một bàn đang trống.');
      return;
    }
    if (draftDiscountRef.current && currentUser.role !== 'OWNER') {
      editActions.approversCtrl.ensureLoaded();
    }
    setPaymentModalContext({ mode: 'PAY_FIRST' });
  };

  const handleConfirmPayment = (payments: PaymentInput[], approval?: PaymentConfirmApproval) => {
    if (locked || pendingSubmissionRef.current !== null || !shiftState.shift) return;
    const mode = orderModeRef.current;
    const hasVietQr = payments.some((p) => p.method === 'VIETQR');

    if (mode.kind === 'linked_open') {
      if (
        paymentModalContext?.mode !== 'PAY_LATER' ||
        paymentModalContext.orderId !== mode.order.id ||
        draftItemsRef.current.length > 0
      ) {
        setPaymentModalContext(null);
        return;
      }
      const idempotencyKey = crypto.randomUUID();
      const payload: PayInput = {
        idempotencyKey,
        version: mode.order.version,
        payments,
      };
      void executeSubmission(
        {
          kind: 'pay',
          orderId: mode.order.id,
          idempotencyKey,
          payload,
          expectedTotal: mode.order.total,
          hasVietQr,
          orderCode: mode.order.code,
          summaryLabel: `Thu tiền đơn ${mode.order.code}`,
          status: 'submitting',
        },
        false,
      );
      return;
    }

    // BUG-034: ONLY create PAY_FIRST order when strictly in 'new_draft' and modal opened as PAY_FIRST
    if (mode.kind !== 'new_draft' || paymentModalContext?.mode !== 'PAY_FIRST') {
      setPaymentModalContext(null);
      return;
    }

    const subtotal = calculateProvisionalSubtotal(draftItems);
    if (draftItems.length === 0 || subtotal === null) return;
    const activeDiscount = draftDiscountRef.current;
    const payable = computeDraftPayableTotal(subtotal, activeDiscount);
    const expectedTotal = payable.payableTotal ?? subtotal;
    const started = draftStartedAt ?? new Date().toISOString();
    const idempotencyKey = crypto.randomUUID();
    const sanitizedApproval = approval ? { approverId: approval.approverId } : undefined;
    const payload: SanitizedCreateOrderPayload = {
      idempotencyKey,
      serviceType,
      paymentMode: 'PAY_FIRST',
      ...(serviceType === 'DINE_IN' && tableId ? { tableId } : {}),
      ...(orderCode ? { orderCode } : {}),
      draftStartedAt: started,
      items: toApiItemInputs(draftItems),
      ...(activeDiscount
        ? {
            discount: {
              type: activeDiscount.type,
              value: activeDiscount.value,
              reason: activeDiscount.reason,
              ...(sanitizedApproval ? { approval: sanitizedApproval } : {}),
            },
          }
        : {}),
      payments,
    };
    void executeSubmission(
      {
        kind: 'create',
        idempotencyKey,
        payload,
        expectedTotal,
        hasVietQr,
        orderCode,
        approverId: sanitizedApproval?.approverId ?? null,
        approverName: approval?.approverName ?? null,
        requireOwner: approval?.requireOwner ?? payable.ownerRequired,
        summaryLabel: 'Tạo đơn trả trước và thu tiền',
        status: 'submitting',
      },
      false,
      approval?.pin,
    );
  };

  const handleRetryUncertain = (pin?: string) => {
    const current = pendingSubmissionRef.current;
    if (!current || current.status !== 'uncertain') return;
    void executeSubmission(current, true, pin);
  };

  const handleCancelUncertain = () => {
    const current = pendingSubmissionRef.current;
    if (!current || current.status !== 'uncertain' || !current.requiresPinReentry) return;
    pendingSubmissionRef.current = null;
    setPendingSubmission(null);
    editActions.clearPinError();
    setActionError(null);
    persistCurrentDraft({ pendingSubmission: null });
  };

  const handleOpenMergedTargetOrder = (targetOrderId: string) => {
    if (locked) return;
    requestContextSwitch({ kind: 'order', orderId: targetOrderId }, 'đơn đích sau khi gộp');
  };

  // BUG-026, BUG-029 & BUG-059: block logout when uncertain POS or shift command exists, use shared logout helper
  const executeLogoutNow = async () => {
    if (loggingOut || submitting) return;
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

  const handleLogoutClick = () => {
    if (loggingOut || submitting) return;
    const warnings = getLogoutPendingWarningsForUser(currentUser.id, pendingSubmission);
    if (warnings && (shouldWarnBeforeLogout(warnings.posPending) || warnings.shiftPending !== null)) {
      setLogoutWarnings(warnings);
      return;
    }
    void executeLogoutNow();
  };

  // Access denied / re-verifying screen (matches /tables)
  const draftItemsFingerprint = useMemo(
    () => buildDraftItemsFingerprint(draftItems),
    [draftItems],
  );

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

  const isLinkedUnavailable =
    orderMode.kind === 'linked_loading' || orderMode.kind === 'linked_error';
  const draftQtyCount = countDraftItemQuantity(draftItems);
  const draftSubtotal = calculateProvisionalSubtotal(draftItems) ?? 0;
  const activeDraftDiscount = paymentMode === 'PAY_FIRST' ? draftDiscount : null;
  const draftPayable = computeDraftPayableTotal(draftSubtotal, activeDraftDiscount);
  const draftPayableTotal = draftPayable.payableTotal ?? draftSubtotal;
  const draftDiscountApprovalReq = activeDraftDiscount
    ? getDiscountApprovalRequirement(currentUser.role, draftPayable.ownerRequired)
    : null;
  const mobileSummaryTotal = activeOrder ? activeOrder.total : draftPayableTotal;
  const mobileSummaryCount = activeOrder
    ? activeOrder.items.filter((i) => i.status !== 'VOIDED').reduce((s, i) => s + i.quantity, 0) +
      draftQtyCount
    : draftQtyCount;

  const canShowPaymentModal =
    (paymentModalContext?.mode === 'PAY_FIRST' && orderMode.kind === 'new_draft') ||
    (paymentModalContext?.mode === 'PAY_LATER' &&
      orderMode.kind === 'linked_open' &&
      orderMode.order.id === paymentModalContext.orderId);
  const paymentModalTotal =
    orderMode.kind === 'linked_open' ? orderMode.order.total : draftPayableTotal;
  const paymentModalMode = paymentModalContext?.mode ?? 'PAY_FIRST';
  const paymentModalCode =
    orderMode.kind === 'linked_open' ? orderMode.order.code : orderCode;

  const isDiscountModalOpen = Boolean(
    editActions.discountModalTarget &&
      ((editActions.discountModalTarget.kind === 'order' && orderMode.kind === 'linked_open') ||
        (editActions.discountModalTarget.kind === 'draft' &&
          orderMode.kind === 'new_draft' &&
          draftSubtotal > 0)),
  );
  const isVoidModalOpen = Boolean(editActions.voidModalTarget && orderMode.kind === 'linked_open');

  // BUG-044: Ensure at most ONE UncertainPinRetryBox is mounted in the DOM at any instant
  const uncertainPinHost = selectUncertainPinHost({
    uncertainKind: uncertainSubmission?.kind ?? null,
    requiresPinReentry: Boolean(uncertainSubmission?.requiresPinReentry),
    paymentModalOpen: canShowPaymentModal,
    discountModalOpen: isDiscountModalOpen,
    voidModalOpen: isVoidModalOpen,
    mobileCartOpen,
  });

  return (
    <>
      <div className="min-h-screen lg:h-screen flex flex-col overflow-x-hidden lg:overflow-hidden pos-no-print">
        {/* Top Navigation Bar */}
        <header
          className="border-b px-3 sm:px-5 py-2 flex flex-wrap items-center justify-between gap-2 shrink-0"
          style={{
            backgroundColor: 'var(--color-brand-primary)',
            borderColor: 'var(--color-brand-primary-hover)',
            color: 'var(--color-brand-primary-fg)',
          }}
        >
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <span className="text-[17px] font-bold tracking-tight whitespace-nowrap">
              POS Bán hàng
            </span>
            <span
              className="rounded-full px-2.5 py-0.5 text-[12px] font-semibold truncate max-w-[190px]"
              style={{ backgroundColor: 'var(--color-brand-accent)', color: '#FFFFFF' }}
            >
              {currentUser.fullName} · {ROLE_LABELS[currentUser.role]}
            </span>
            {shiftState.shift ? (
              <Link
                href="/shift"
                className="inline-flex items-center min-h-[44px] sm:min-h-[32px] rounded-full px-3 py-0.5 text-[11px] font-bold whitespace-nowrap"
                style={{
                  backgroundColor: 'var(--color-status-success-subtle)',
                  color: 'var(--color-status-success-text)',
                }}
              >
                Ca đang mở
              </Link>
            ) : shiftState.pendingExplanation ? (
              <Link
                href="/shift"
                className="inline-flex items-center min-h-[44px] rounded-full px-3 py-1 text-[12px] font-bold whitespace-nowrap"
                style={{
                  backgroundColor: 'var(--color-status-warning-subtle)',
                  color: 'var(--color-status-warning-text)',
                }}
              >
                Chờ giải trình · Xử lý
              </Link>
            ) : (
              <button
                type="button"
                onClick={() => setOpenShiftModalOpen(true)}
                className="min-h-[44px] rounded-full px-3 py-1 text-[12px] font-bold cursor-pointer whitespace-nowrap"
                style={{
                  backgroundColor: 'var(--color-status-warning-subtle)',
                  color: 'var(--color-status-warning-text)',
                }}
              >
                Chưa mở ca · Mở ngay
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => setPaidOrdersOpen(true)}
              className="inline-flex items-center justify-center min-h-[44px] px-3 rounded-xl border text-[13px] font-semibold cursor-pointer"
              style={{ borderColor: 'rgba(255,253,249,0.4)' }}
            >
              Đơn đã thu hôm nay
            </button>
            <Link
              href="/tables"
              className="inline-flex items-center justify-center min-h-[44px] px-3 rounded-xl border text-[13px] font-semibold"
              style={{ borderColor: 'rgba(255,253,249,0.35)' }}
            >
              Sơ đồ bàn
            </Link>
            <Link
              href="/shift"
              className="inline-flex items-center justify-center min-h-[44px] px-3 rounded-xl border text-[13px] font-semibold"
              style={{ borderColor: 'rgba(255,253,249,0.35)' }}
            >
              Ca làm việc
            </Link>
            {isAdmin && (
              <>
                <Link
                  href="/admin/menu"
                  className="hidden sm:inline-flex items-center justify-center min-h-[44px] px-3 rounded-xl border text-[13px] font-semibold"
                  style={{ borderColor: 'rgba(255,253,249,0.35)' }}
                >
                  Quản trị
                </Link>
                <Link
                  href="/admin/reports"
                  className="hidden sm:inline-flex items-center justify-center min-h-[44px] px-3 rounded-xl border text-[13px] font-semibold"
                  style={{ borderColor: 'rgba(255,253,249,0.35)' }}
                >
                  Báo cáo
                </Link>
                <Link
                  href="/kds"
                  className="hidden sm:inline-flex items-center justify-center min-h-[44px] px-3 rounded-xl border text-[13px] font-semibold"
                  style={{ borderColor: 'rgba(255,253,249,0.35)' }}
                >
                  KDS
                </Link>
              </>
            )}
            <button
              type="button"
              disabled={loggingOut || submitting}
              onClick={handleLogoutClick}
              className="inline-flex items-center justify-center min-h-[44px] px-3 rounded-xl border text-[13px] font-semibold cursor-pointer disabled:opacity-50"
              style={{ borderColor: 'rgba(255,253,249,0.35)' }}
            >
              {loggingOut ? 'Đang thoát...' : 'Đăng xuất'}
            </button>
          </div>
        </header>

        {/* Status & Alert Banners */}
        <div className="px-3 sm:px-5 pt-2.5 space-y-2 shrink-0">
          {logoutError && (
            <div
              role="alert"
              className="rounded-xl border px-3.5 py-2.5 text-[13px] font-semibold flex flex-wrap items-center justify-between gap-2"
              style={{
                backgroundColor: 'var(--color-status-danger-subtle)',
                borderColor: 'var(--color-status-danger)',
                color: 'var(--color-status-danger-text)',
              }}
            >
              <span>{logoutError}</span>
              <button
                type="button"
                onClick={handleLogoutClick}
                className="min-h-[44px] px-3 rounded-xl border text-[13px] font-bold cursor-pointer"
                style={{
                  backgroundColor: 'var(--color-surface-card)',
                  borderColor: 'var(--color-status-danger)',
                }}
              >
                Thử đăng xuất lại
              </button>
            </div>
          )}

          {/* Shift Guard Banner: routes to /shift for pending explanation; keeps modal open-shift for DEC-029 */}
          {!initialLoading && !shiftState.shift && (
            <div
              role="alert"
              className="rounded-xl border px-3.5 py-2.5 text-[13px] flex flex-wrap items-center justify-between gap-2.5"
              style={{
                backgroundColor: 'var(--color-status-warning-subtle)',
                borderColor: 'var(--color-status-warning)',
                color: 'var(--color-status-warning-text)',
              }}
            >
              <div className="space-y-0.5 min-w-0">
                {shiftState.pendingExplanation ? (
                  <>
                    <div className="font-bold">
                      Ca trước chênh lệch{' '}
                      <span className="tabular-nums">
                        {describeShiftVariance(shiftState.pendingExplanation.variance).fullText}
                      </span>{' '}
                      chưa giải trình — chưa thể mở ca mới để bán hàng.
                    </div>
                    <div className="text-[12px]">
                      Cần hoàn tất giải trình chênh lệch &gt; 10.000 đ trước khi mở ca.
                    </div>
                  </>
                ) : (
                  <div className="font-bold">
                    Chưa mở ca làm việc — hãy mở ca ngay tại POS hoặc màn hình Ca trước khi tạo đơn
                    hoặc thu tiền.
                  </div>
                )}
              </div>
              {shiftState.pendingExplanation ? (
                <Link
                  href="/shift"
                  className="inline-flex items-center justify-center min-h-[44px] px-4 rounded-xl text-[13px] font-bold shrink-0"
                  style={{
                    backgroundColor: 'var(--color-brand-primary)',
                    color: 'var(--color-brand-primary-fg)',
                  }}
                >
                  Giải trình ngay
                </Link>
              ) : (
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setOpenShiftModalOpen(true)}
                    className="min-h-[44px] px-4 rounded-xl text-[13px] font-bold cursor-pointer"
                    style={{
                      backgroundColor: 'var(--color-brand-primary)',
                      color: 'var(--color-brand-primary-fg)',
                    }}
                  >
                    Mở ca ngay
                  </button>
                  <Link
                    href="/shift"
                    className="inline-flex items-center justify-center min-h-[44px] px-3.5 rounded-xl border text-[13px] font-bold"
                    style={{
                      backgroundColor: 'var(--color-surface-card)',
                      borderColor: 'var(--color-status-warning)',
                      color: 'var(--color-status-warning-text)',
                    }}
                  >
                    Màn hình ca
                  </Link>
                </div>
              )}
            </div>
          )}

          {/* Connection status strip */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
            <div className="flex items-center gap-2 min-w-0">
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
                      ? `Trực tuyến · dự phòng 2s · ${formatTimeVn(lastUpdatedAt)}`
                      : 'Trực tuyến · dự phòng 2s'
                    : lastUpdatedAt
                      ? `Đồng bộ 2s · ${formatTimeVn(lastUpdatedAt)}`
                      : 'Đồng bộ 2s'}
              </span>
              {networkError && (
                <span
                  className="font-semibold truncate"
                  style={{ color: 'var(--color-status-danger-text)' }}
                >
                  {networkError}
                </span>
              )}
            </div>

            <button
              type="button"
              disabled={refreshing}
              onClick={() => void loadPosData('manual')}
              className="min-h-[44px] px-3 rounded-xl border text-[12px] font-semibold cursor-pointer disabled:opacity-50"
              style={{
                backgroundColor: 'var(--color-surface-card)',
                borderColor: 'var(--color-border-strong)',
              }}
            >
              {refreshing ? 'Đang tải...' : 'Làm mới'}
            </button>
          </div>

          {uncertainSubmission && (
            <div
              role="alert"
              className="lg:hidden rounded-xl border px-3.5 py-2.5 text-[13px] flex flex-wrap items-center justify-between gap-2"
              style={{
                backgroundColor: 'var(--color-status-danger-subtle)',
                borderColor: 'var(--color-status-danger)',
                color: 'var(--color-status-danger-text)',
              }}
            >
              <div className="space-y-0.5 min-w-0">
                <div className="font-bold">
                  Chưa rõ kết quả lần gửi trước
                  {uncertainSubmission.summaryLabel ? ` (${uncertainSubmission.summaryLabel})` : ''} —
                  thao tác đang tạm khóa.
                </div>
                {uncertainSubmission.hasVietQr && (
                  <div className="text-[12px] font-bold">
                    VietQR trả trước: kiểm tra tài khoản ngân hàng trước khi thu lại.
                  </div>
                )}
              </div>
              <button
                type="button"
                disabled={submitting}
                onClick={() =>
                  uncertainSubmission.requiresPinReentry
                    ? setMobileCartOpen(true)
                    : handleRetryUncertain()
                }
                className="min-h-[44px] px-4 rounded-xl text-[13px] font-bold cursor-pointer shrink-0 disabled:opacity-60"
                style={{
                  backgroundColor: 'var(--color-status-danger)',
                  color: '#FFFFFF',
                }}
              >
                {submitting
                  ? 'Đang gửi lại...'
                  : uncertainSubmission.requiresPinReentry
                    ? 'Nhập PIN gửi lại'
                    : 'Gửi lại cùng khóa'}
              </button>
            </div>
          )}
        </div>

        {/* Toast notification (top right, never covers bottom payment bar) */}
        {toast && (
          <div
            role="status"
            aria-live="polite"
            className="fixed top-16 right-3 sm:right-5 z-40 max-w-[360px] rounded-2xl border p-3.5 shadow-lg flex flex-col gap-2"
            style={{
              backgroundColor: 'var(--color-status-success-subtle)',
              borderColor: 'var(--color-status-success)',
              color: 'var(--color-status-success-text)',
              boxShadow: 'var(--shadow-modal)',
            }}
          >
            <div className="flex items-start justify-between gap-2 text-[13px] font-bold">
              <span>{toast.message}</span>
              <button
                type="button"
                onClick={() => setToast(null)}
                aria-label="Đóng thông báo"
                className="min-h-[44px] min-w-[44px] -my-2 -mr-2 inline-flex items-center justify-center text-[16px] font-bold cursor-pointer"
              >
                ×
              </button>
            </div>
            {toast.receiptOrder && (
              <button
                type="button"
                onClick={() => {
                  setReceiptModal({ order: toast.receiptOrder!, isReprint: false });
                  setToast(null);
                }}
                className="min-h-[44px] px-3 rounded-xl border text-[13px] font-bold cursor-pointer self-start"
                style={{
                  backgroundColor: 'var(--color-surface-card)',
                  borderColor: 'var(--color-status-success)',
                }}
              >
                Xem & In lại hóa đơn 80mm
              </button>
            )}
            {toast.action && (
              <button
                type="button"
                onClick={() => {
                  const fn = toast.action!.onClick;
                  setToast(null);
                  fn();
                }}
                className="min-h-[44px] px-3 rounded-xl border text-[13px] font-bold cursor-pointer self-start"
                style={{
                  backgroundColor: 'var(--color-surface-card)',
                  borderColor: 'var(--color-status-success)',
                }}
              >
                {toast.action.label}
              </button>
            )}
          </div>
        )}

        {/* Main 2-column POS Grid (1280px) / 1-column + Sticky Cart Bar (390px) */}
        <main className="flex-1 min-h-0 w-full px-3 sm:px-5 pt-2.5 pb-24 lg:pb-4 grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_410px] xl:grid-cols-[minmax(0,1fr)_440px] gap-4">
          <PosMenuPanel
            catalog={catalog}
            loading={initialLoading}
            selectedCategoryId={selectedCategoryId}
            onSelectCategory={setSelectedCategoryId}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            disabled={locked || isLinkedUnavailable}
            onSelectItem={handleSelectMenuItem}
          />

          {/* Desktop right-side Order Panel */}
          <div className="hidden lg:block lg:h-full lg:min-h-0">
            <PosOrderPanel
              orderMode={orderMode}
              activeOrder={activeOrder}
              serviceType={serviceType}
              paymentMode={paymentMode}
              selectedTableName={selectedTableName}
              draftItems={draftItems}
              draftDiscount={activeDraftDiscount}
              unavailableLineIds={unavailableLineIds}
              hasOpenShift={Boolean(shiftState.shift)}
              submitting={submitting}
              reloadingLinkedOrder={refreshing}
              uncertainSubmission={uncertainSubmission}
              showUncertainPinBox={uncertainPinHost === 'desktop_panel'}
              uncertainPinError={editActions.pinError}
              pinResetSeq={editActions.pinResetSeq}
              storageWarning={storageWarning}
              approvers={editActions.approversCtrl.approvers}
              remainingLockSeconds={editActions.approversCtrl.remainingLockSeconds}
              occupiedByOther={occupiedByOther}
              actionError={actionError}
              priceNotice={priceNotice}
              onSwitchServiceType={handleSwitchServiceType}
              onSwitchPaymentMode={handleSwitchPaymentMode}
              onOpenTablePicker={() => setTablePickerOpen(true)}
              onOpenOccupiedByOtherOrder={handleOpenOccupiedOrder}
              onOpenMergedTargetOrder={handleOpenMergedTargetOrder}
              onReloadLinkedOrder={() =>
                void loadPosData('manual', { explicitOrderId: linkedOrderIdRef.current })
              }
              onStartNewOrder={handleStartNewOrder}
              onUpdateDraftQty={handleUpdateDraftQty}
              onEditDraftLine={handleEditDraftLine}
              onClearDraft={handleClearDraft}
              onSubmitPayLater={handleSubmitPayLater}
              onSubmitAddItems={handleSubmitAddItems}
              onOpenPayment={handleOpenPayment}
              onOpenDiscount={editActions.openDiscountForCurrentContext}
              onRemoveDiscount={editActions.openRemoveDiscountForCurrentContext}
              onOpenVoidItem={editActions.openVoidItem}
              onOpenVoidOrder={editActions.openVoidOrder}
              onOpenTableOperation={editActions.openTableOperation}
              onRetryUncertain={handleRetryUncertain}
              onCancelUncertain={handleCancelUncertain}
              onOpenReceipt={(order) => setReceiptModal({ order, isReprint: true })}
            />
          </div>
        </main>

        {/* Mobile (390px) Sticky Bottom Cart Bar */}
        <div
          className="lg:hidden fixed bottom-0 inset-x-0 z-30 border-t px-3 py-2.5 flex items-center justify-between gap-2"
          style={{
            backgroundColor: 'var(--color-surface-card)',
            borderColor: 'var(--color-border-strong)',
            boxShadow: '0 -6px 20px rgba(38, 24, 18, 0.12)',
          }}
        >
          <div className="min-w-0">
            {isLinkedUnavailable ? (
              <>
                <div
                  className="text-[12px] font-bold truncate"
                  style={{
                    color:
                      orderMode.kind === 'linked_error'
                        ? 'var(--color-status-danger-text)'
                        : 'var(--color-status-warning-text)',
                  }}
                >
                  {orderMode.kind === 'linked_error'
                    ? 'Chưa tải được đơn đang mở'
                    : 'Đang tải đơn đang mở...'}
                </div>
                <div
                  className="text-[13px] font-semibold truncate"
                  style={{ color: 'var(--color-text-secondary)' }}
                >
                  {draftQtyCount > 0
                    ? `Đang giữ ${draftQtyCount} món gọi thêm`
                    : 'Chạm để tải lại hoặc tạo đơn mới'}
                </div>
              </>
            ) : (
              <>
                <div className="text-[12px] font-semibold truncate" style={{ color: 'var(--color-text-secondary)' }}>
                  {activeOrder
                    ? `${activeOrder.tableName ? `Bàn ${activeOrder.tableName}` : 'Mang đi'} · ${mobileSummaryCount} món`
                    : `${serviceType === 'TAKEAWAY' ? 'Mang đi' : selectedTableName ? `Bàn ${selectedTableName}` : 'Tại bàn'} · ${mobileSummaryCount} món`}
                </div>
                <div className="text-[17px] font-bold tabular-nums">
                  {formatVnd(mobileSummaryTotal)}
                </div>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={() => setMobileCartOpen(true)}
            className="min-h-[48px] px-4 rounded-xl text-[14px] font-bold cursor-pointer shrink-0"
            style={{
              backgroundColor: uncertainSubmission
                ? 'var(--color-status-danger)'
                : isLinkedUnavailable
                  ? 'var(--color-status-warning)'
                  : 'var(--color-brand-primary)',
              color: '#FFFFFF',
            }}
          >
            {uncertainSubmission
              ? 'Cần gửi lại!'
              : isLinkedUnavailable
                ? 'Xem trạng thái đơn'
                : 'Xem đơn / Thanh toán'}
          </button>
        </div>

        {/* Mobile Bottom Sheet for Order Panel */}
        {mobileCartOpen && (
          <div
            className="lg:hidden fixed inset-0 z-40 flex items-end"
            style={{ backgroundColor: 'var(--color-overlay)' }}
            role="dialog"
            aria-modal="true"
            aria-label="Giỏ hàng và thanh toán"
            onClick={(e) => {
              if (e.target === e.currentTarget && !locked) {
                setMobileCartOpen(false);
              }
            }}
          >
            <div
              ref={mobileSheetRef}
              className="w-full h-[90vh] flex flex-col rounded-t-2xl overflow-hidden"
              style={{
                backgroundColor: 'var(--color-surface-card)',
                boxShadow: 'var(--shadow-modal)',
              }}
            >
              <div
                className="px-4 py-2.5 border-b flex items-center justify-between shrink-0"
                style={{ borderColor: 'var(--color-border-subtle)' }}
              >
                <span className="text-[15px] font-bold">
                  {isLinkedUnavailable ? 'Trạng thái đơn đang mở' : 'Chi tiết giỏ hàng / Đơn'}
                </span>
                <button
                  type="button"
                  disabled={locked}
                  onClick={() => setMobileCartOpen(false)}
                  aria-label="Đóng giỏ hàng"
                  className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl border text-[18px] font-bold cursor-pointer disabled:opacity-40"
                  style={{ borderColor: 'var(--color-border-strong)' }}
                >
                  ×
                </button>
              </div>
              <div className="flex-1 min-h-0 overflow-hidden">
                <PosOrderPanel
                  orderMode={orderMode}
                  activeOrder={activeOrder}
                  serviceType={serviceType}
                  paymentMode={paymentMode}
                  selectedTableName={selectedTableName}
                  draftItems={draftItems}
                  draftDiscount={activeDraftDiscount}
                  unavailableLineIds={unavailableLineIds}
                  hasOpenShift={Boolean(shiftState.shift)}
                  submitting={submitting}
                  reloadingLinkedOrder={refreshing}
                  uncertainSubmission={uncertainSubmission}
                  showUncertainPinBox={uncertainPinHost === 'mobile_panel'}
                  uncertainPinError={editActions.pinError}
                  pinResetSeq={editActions.pinResetSeq}
                  storageWarning={storageWarning}
                  approvers={editActions.approversCtrl.approvers}
                  remainingLockSeconds={editActions.approversCtrl.remainingLockSeconds}
                  occupiedByOther={occupiedByOther}
                  actionError={actionError}
                  priceNotice={priceNotice}
                  onSwitchServiceType={handleSwitchServiceType}
                  onSwitchPaymentMode={handleSwitchPaymentMode}
                  onOpenTablePicker={() => setTablePickerOpen(true)}
                  onOpenOccupiedByOtherOrder={handleOpenOccupiedOrder}
                  onOpenMergedTargetOrder={handleOpenMergedTargetOrder}
                  onReloadLinkedOrder={() =>
                    void loadPosData('manual', { explicitOrderId: linkedOrderIdRef.current })
                  }
                  onStartNewOrder={handleStartNewOrder}
                  onUpdateDraftQty={handleUpdateDraftQty}
                  onEditDraftLine={handleEditDraftLine}
                  onClearDraft={handleClearDraft}
                  onSubmitPayLater={handleSubmitPayLater}
                  onSubmitAddItems={handleSubmitAddItems}
                  onOpenPayment={handleOpenPayment}
                  onOpenDiscount={editActions.openDiscountForCurrentContext}
                  onRemoveDiscount={editActions.openRemoveDiscountForCurrentContext}
                  onOpenVoidItem={editActions.openVoidItem}
                  onOpenVoidOrder={editActions.openVoidOrder}
                  onOpenTableOperation={editActions.openTableOperation}
                  onRetryUncertain={handleRetryUncertain}
                  onCancelUncertain={handleCancelUncertain}
                  onOpenReceipt={(order) => setReceiptModal({ order, isReprint: true })}
                />
              </div>
            </div>
          </div>
        )}

        {/* Item Configuration Modal */}
        {configModal && (
          <ItemConfigModal
            item={configModal.item}
            modifiers={catalog.modifiers}
            initialLine={configModal.editingLine}
            onClose={() => setConfigModal(null)}
            onConfirm={handleConfirmItemConfig}
          />
        )}

        {/* Table Picker Modal */}
        {tablePickerOpen && (
          <TablePickerModal
            floor={floor}
            selectedTableId={tableId}
            onSelectEmptyTable={handleSelectEmptyTable}
            onOpenOccupiedOrder={handleOpenOccupiedOrder}
            onClose={() => setTablePickerOpen(false)}
          />
        )}

        {/* Payment Modal */}
        {canShowPaymentModal && (
          <PaymentModal
            mode={paymentModalMode}
            itemsFingerprint={draftItemsFingerprint}
            subtotal={orderMode.kind === 'linked_open' ? orderMode.order.subtotal : draftSubtotal}
            total={paymentModalTotal}
            totalLabel={
              orderMode.kind === 'linked_open'
                ? 'Tổng đơn máy chủ cần thu'
                : activeDraftDiscount
                  ? 'Phải thu sau giảm (máy chủ xác nhận khi gửi)'
                  : 'Tạm tính cần thu (máy chủ xác nhận khi gửi)'
            }
            draftDiscount={paymentModalMode === 'PAY_FIRST' ? activeDraftDiscount : null}
            draftDiscountAmount={paymentModalMode === 'PAY_FIRST' ? draftPayable.discountAmount : 0}
            onOpenDraftDiscount={
              paymentModalMode === 'PAY_FIRST' ? editActions.openDraftDiscountFromPayment : undefined
            }
            onRemoveDraftDiscount={
              paymentModalMode === 'PAY_FIRST' && activeDraftDiscount
                ? () => {
                    draftDiscountRef.current = null;
                    setDraftDiscount(null);
                    editActions.clearPinError();
                  }
                : undefined
            }
            needsDiscountPin={Boolean(
              paymentModalMode === 'PAY_FIRST' && draftDiscountApprovalReq?.needsPin,
            )}
            discountRequireOwner={Boolean(
              paymentModalMode === 'PAY_FIRST' && draftDiscountApprovalReq?.requireOwner,
            )}
            approvers={editActions.approversCtrl.approvers}
            approversLoading={editActions.approversCtrl.loading}
            approversError={editActions.approversCtrl.error}
            onReloadApprovers={() => void editActions.approversCtrl.reload()}
            pinError={editActions.pinError}
            pinResetSeq={editActions.pinResetSeq}
            remainingLockSeconds={editActions.approversCtrl.remainingLockSeconds}
            orderCode={paymentModalCode}
            reservingCode={reservingCode}
            reserveError={reserveError}
            onRequestReserveCode={() => void handleRequestReserveCode()}
            store={store}
            submitting={submitting}
            uncertainSubmission={uncertainSubmission}
            showUncertainPinBox={uncertainPinHost === 'payment_modal'}
            storageWarning={storageWarning}
            errorMessage={actionError}
            priceChangedNotice={priceNotice}
            paused={editActions.discountModalTarget !== null}
            onClose={() => {
              if (!locked) {
                editActions.clearPinError();
                setPaymentModalContext(null);
              }
            }}
            onConfirmPayment={handleConfirmPayment}
            onRetryUncertain={handleRetryUncertain}
            onCancelUncertain={handleCancelUncertain}
          />
        )}

        {/* Discount Modal (open order & PAY_FIRST draft cart) */}
        {isDiscountModalOpen && editActions.discountModalTarget && (
            <DiscountModal
              mode={editActions.discountModalTarget.kind === 'order' ? 'open_order' : 'draft_pay_first'}
              subtotal={
                editActions.discountModalTarget.kind === 'order' && orderMode.kind === 'linked_open'
                  ? orderMode.order.subtotal
                  : draftSubtotal
              }
              orderId={
                editActions.discountModalTarget.kind === 'order' && orderMode.kind === 'linked_open'
                  ? orderMode.order.id
                  : null
              }
              orderVersion={
                editActions.discountModalTarget.kind === 'order' && orderMode.kind === 'linked_open'
                  ? orderMode.order.version
                  : null
              }
              orderCode={
                editActions.discountModalTarget.kind === 'order' && orderMode.kind === 'linked_open'
                  ? orderMode.order.code
                  : null
              }
              currentDiscount={
                editActions.discountModalTarget.kind === 'order' && orderMode.kind === 'linked_open'
                  ? orderMode.order.discountType && orderMode.order.discountValue !== null
                    ? {
                        type: orderMode.order.discountType,
                        value: orderMode.order.discountValue,
                        reason: orderMode.order.discountReason ?? '',
                      }
                    : null
                  : activeDraftDiscount
              }
              userRole={currentUser.role}
              approvers={editActions.approversCtrl.approvers}
              approversLoading={editActions.approversCtrl.loading}
              approversError={editActions.approversCtrl.error}
              onReloadApprovers={() => void editActions.approversCtrl.reload()}
              remainingLockSeconds={editActions.approversCtrl.remainingLockSeconds}
              submitting={submitting}
              uncertainSubmission={
                uncertainSubmission?.kind === 'discount' ? uncertainSubmission : null
              }
              showUncertainPinBox={uncertainPinHost === 'discount_modal'}
              storageWarning={storageWarning}
              errorMessage={actionError}
              pinError={editActions.pinError}
              pinResetSeq={editActions.pinResetSeq}
              onApply={editActions.submitDiscountModal}
              onRemoveDraftDiscount={
                editActions.discountModalTarget.kind === 'draft'
                  ? () => {
                      draftDiscountRef.current = null;
                      setDraftDiscount(null);
                      editActions.closeDiscountModal();
                    }
                  : undefined
              }
              onRetryUncertain={handleRetryUncertain}
              onCancelUncertain={handleCancelUncertain}
              onClose={editActions.closeDiscountModal}
            />
          )}

        {/* Remove Discount Confirmation Modal (open order, no PIN) */}
        {editActions.removeDiscountOpen && orderMode.kind === 'linked_open' && (
          <RemoveDiscountModal
            order={orderMode.order}
            submitting={submitting}
            uncertainSubmission={
              uncertainSubmission?.kind === 'discount' ? uncertainSubmission : null
            }
            storageWarning={storageWarning}
            errorMessage={actionError}
            onConfirmRemove={editActions.submitRemoveOrderDiscount}
            onRetryUncertain={() => handleRetryUncertain()}
            onClose={editActions.closeRemoveDiscountModal}
          />
        )}

        {/* Void Modal (item or entire open order) */}
        {isVoidModalOpen && editActions.voidModalTarget && orderMode.kind === 'linked_open' && (
          <VoidModal
            target={editActions.voidModalTarget}
            currentOrderVersion={orderMode.order.version}
            userRole={currentUser.role}
            approvers={editActions.approversCtrl.approvers}
            approversLoading={editActions.approversCtrl.loading}
            approversError={editActions.approversCtrl.error}
            onReloadApprovers={() => void editActions.approversCtrl.reload()}
            remainingLockSeconds={editActions.approversCtrl.remainingLockSeconds}
            submitting={submitting}
            uncertainSubmission={
              uncertainSubmission?.kind === 'void_item' ||
              uncertainSubmission?.kind === 'void_order'
                ? uncertainSubmission
                : null
            }
            showUncertainPinBox={uncertainPinHost === 'void_modal'}
            storageWarning={storageWarning}
            errorMessage={actionError}
            pinError={editActions.pinError}
            pinResetSeq={editActions.pinResetSeq}
            onConfirmVoid={editActions.submitVoidModal}
            onRetryUncertain={handleRetryUncertain}
            onCancelUncertain={handleCancelUncertain}
            onClose={editActions.closeVoidModal}
          />
        )}

        {/* Table Operation Modal (Transfer / Split / Merge) */}
        {editActions.tableOpTab && orderMode.kind === 'linked_open' && (
          <TableOperationModal
            initialTab={editActions.tableOpTab}
            order={orderMode.order}
            floor={floor}
            submitting={submitting}
            uncertainSubmission={
              uncertainSubmission?.kind === 'transfer' ||
              uncertainSubmission?.kind === 'split' ||
              uncertainSubmission?.kind === 'merge'
                ? uncertainSubmission
                : null
            }
            storageWarning={storageWarning}
            errorMessage={actionError}
            onFetchTargetOrder={fetchOrderDetail}
            onConfirmTransfer={editActions.submitTransfer}
            onConfirmSplit={editActions.submitSplit}
            onConfirmMerge={editActions.submitMerge}
            onRetryUncertain={() => handleRetryUncertain()}
            onClose={editActions.closeTableOpModal}
          />
        )}

        {/* Open Shift Modal (DEC-029) */}
        {openShiftModalOpen && (
          <OpenShiftModal
            userId={currentUser.id}
            pendingExplanation={shiftState.pendingExplanation}
            onClose={() => setOpenShiftModalOpen(false)}
            onOpened={(nextShift) => {
              setShiftState(nextShift);
              setOpenShiftModalOpen(false);
              showToast({ message: 'Đã mở ca làm việc thành công.' });
            }}
            onShiftReloadRequired={async () => {
              await loadPosData('manual');
            }}
            onUnauthorized={handleUnauthorized}
            onForbidden={handleForbidden}
          />
        )}

        {/* Paid Orders Today Drawer */}
        {paidOrdersOpen && (
          <PaidOrdersDrawer
            userRole={currentUser.role}
            onSelectOrderForReprint={(order) => {
              setPaidOrdersOpen(false);
              setReceiptModal({ order, isReprint: true });
            }}
            onUnauthorized={handleUnauthorized}
            onForbidden={handleForbidden}
            onClose={() => setPaidOrdersOpen(false)}
          />
        )}

        {/* 80mm Receipt Preview Modal */}
        {receiptModal && (
          <ReceiptPreviewModal
            order={receiptModal.order}
            store={store}
            isReprint={receiptModal.isReprint}
            onClose={() => setReceiptModal(null)}
          />
        )}

        {/* BUG-027, BUG-033, BUG-034: Confirm Discard / Drop VietQR / Closed Order Add-Items Modal */}
        {pendingSwitchConfirm && (
          <ConfirmDiscardModal
            variant={
              pendingSwitchConfirm.kind === 'drop_vietqr_to_pay_later'
                ? 'drop_vietqr_to_pay_later'
                : pendingSwitchConfirm.kind === 'discard_closed_order_add_items'
                  ? 'discard_closed_order_add_items'
                  : 'discard_draft'
            }
            itemCount={pendingSwitchConfirm.itemCount}
            orderCode={
              pendingSwitchConfirm.kind === 'discard_closed_order_add_items'
                ? null
                : pendingSwitchConfirm.orderCode
            }
            hasDiscount={
              pendingSwitchConfirm.kind === 'drop_vietqr_to_pay_later'
                ? pendingSwitchConfirm.hasDiscount
                : false
            }
            targetLabel={
              pendingSwitchConfirm.kind === 'switch_context'
                ? pendingSwitchConfirm.targetLabel
                : ''
            }
            closedOrderLabel={
              pendingSwitchConfirm.kind === 'discard_closed_order_add_items'
                ? `${pendingSwitchConfirm.closedOrderCode} (${pendingSwitchConfirm.closedOrderStatusLabel})`
                : undefined
            }
            busy={
              pendingSwitchConfirm.kind === 'switch_context' ? pendingSwitchConfirm.busy : false
            }
            errorMessage={
              pendingSwitchConfirm.kind === 'switch_context' ? pendingSwitchConfirm.error : null
            }
            onKeepCurrent={() => {
              const wasFromUrl =
                pendingSwitchConfirm.kind === 'switch_context' && pendingSwitchConfirm.fromUrl;
              setPendingSwitchConfirm(null);
              if (wasFromUrl) {
                syncUrlToContext({
                  linkedOrderId: linkedOrderIdRef.current,
                  serviceType: serviceTypeRef.current,
                  tableId: tableIdRef.current,
                });
              }
            }}
            onConfirmDiscard={() => {
              const snap = pendingSwitchConfirm;
              if (snap.kind === 'drop_vietqr_to_pay_later') {
                // BUG-033: only drop reserved VietQR code, keep all items in cart!
                contextEpochRef.current += 1;
                abortAndResetReserveCode();
                if (draftDiscountRef.current) {
                  draftDiscountRef.current = null;
                  setDraftDiscount(null);
                }
                paymentModeRef.current = 'PAY_LATER';
                setPaymentMode('PAY_LATER');
                setPendingSwitchConfirm(null);
                return;
              }
              if (snap.kind === 'discard_closed_order_add_items') {
                // BUG-034: discard leftover add-items of closed order, start fresh order with clicked item
                contextEpochRef.current += 1;
                abortAndResetReserveCode();
                linkedOrderIdRef.current = null;
                tableIdRef.current = null;
                serviceTypeRef.current = 'TAKEAWAY';
                paymentModeRef.current = 'PAY_FIRST';
                draftItemsRef.current = [];
                setLinkedOrderId(null);
                setLinkedOrderLoadStatus('idle');
                setLinkedOrderError(null);
                setActiveOrder(null);
                setTableId(null);
                setServiceType('TAKEAWAY');
                setPaymentMode('PAY_FIRST');
                setDraftItems([]);
                setDraftStartedAt(null);
                setUnavailableLineIds(new Set());
                setActionError(null);
                setPriceNotice(null);
                setPendingSwitchConfirm(null);
                syncUrlToContext({ linkedOrderId: null, serviceType: 'TAKEAWAY', tableId: null });
                proceedAddMenuItem(snap.pendingMenuItem, []);
                return;
              }
              setPendingSwitchConfirm((prev) =>
                prev && prev.kind === 'switch_context' ? { ...prev, busy: true, error: null } : prev,
              );
              const sequence = ++switchSequenceRef.current;
              void applyContextSwitch(snap.target).then((res) => {
                if (!mountedRef.current || sequence !== switchSequenceRef.current) return;
                if (res.ok) {
                  setPendingSwitchConfirm(null);
                } else {
                  const current = readSwitchSnapshot();
                  setPendingSwitchConfirm((prev) =>
                    prev && prev.kind === 'switch_context'
                      ? {
                          ...prev,
                          itemCount: countDraftItemQuantity(current.items),
                          orderCode: current.orderCode,
                          busy: false,
                          error: res.error,
                        }
                      : prev,
                  );
                }
              });
            }}
          />
        )}

        {/* BUG-026 & BUG-059: Logout Warning Modal when uncertain POS or shift command exists */}
        {logoutWarnings && (
          <LogoutWarningModal
            pendingSubmission={logoutWarnings.posPending}
            pendingShiftCommand={logoutWarnings.shiftPending}
            isOnPos={true}
            isOnShift={false}
            loggingOut={loggingOut}
            onReturnToPos={() => setLogoutWarnings(null)}
            onReturnToShift={() => {
              setLogoutWarnings(null);
              router.push('/shift');
            }}
            onConfirmForceLogout={() => void executeLogoutNow()}
            onClose={() => setLogoutWarnings(null)}
          />
        )}
      </div>

      {/* Dedicated 80mm print-only target */}
      {receiptModal && (
        <div className="pos-receipt-print-root" aria-hidden="true">
          <Receipt80mmSheet
            order={receiptModal.order}
            store={store}
            isReprint={receiptModal.isReprint}
          />
        </div>
      )}
    </>
  );
}
