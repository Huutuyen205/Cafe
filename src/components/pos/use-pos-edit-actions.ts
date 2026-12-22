'use client';

import { useCallback, useState } from 'react';
import type { UserRoleType } from '@/modules/auth/schemas';
import type { FloorTable } from '@/modules/floor/schemas';
import {
  getDiscountApprovalRequirement,
  getVoidApprovalRequirement,
  hasOrderDiscount,
  resolveLockedUntilMs,
} from '@/modules/orders/pos-edit-rules';
import {
  canRunOpenOrderEdit,
  type PosOrderModeState,
} from '@/modules/orders/pos-state';
import {
  formatVnd,
  type PendingSubmission,
  type PosApiErrorBody,
  type PosDraftDiscount,
} from '@/modules/orders/pos-utils';
import type { OrderDto } from '@/modules/orders/schemas';
import type { DiscountModalSubmitPayload } from './discount-modal';
import type { TableOperationTab } from './table-operation-modal';
import { useApprovers, type ApproversController } from './use-approvers';
import type { VoidModalSubmitPayload, VoidModalTarget } from './void-modal';

export type DiscountModalTarget =
  | { kind: 'draft' }
  | { kind: 'order'; baseVersion: number }
  | null;

export interface PosEditActionsController {
  approversCtrl: ApproversController;
  discountModalTarget: DiscountModalTarget;
  removeDiscountOpen: boolean;
  voidModalTarget: VoidModalTarget | null;
  tableOpTab: TableOperationTab | null;
  pinError: string | null;
  pinResetSeq: number;
  hasAnyEditModalOpen: boolean;
  clearPinError: () => void;
  closeAllEditModals: () => void;
  closeDiscountModal: () => void;
  closeRemoveDiscountModal: () => void;
  closeVoidModal: () => void;
  closeTableOpModal: () => void;
  openDiscountForCurrentContext: () => void;
  openDraftDiscountFromPayment: () => void;
  openRemoveDiscountForCurrentContext: () => void;
  openVoidItem: (item: OrderDto['items'][number]) => void;
  openVoidOrder: () => void;
  openTableOperation: (tab: TableOperationTab) => void;
  submitDiscountModal: (data: DiscountModalSubmitPayload) => void;
  submitRemoveOrderDiscount: () => void;
  submitVoidModal: (data: VoidModalSubmitPayload) => void;
  submitTransfer: (table: FloorTable) => void;
  submitSplit: (params: {
    table: FloorTable;
    items: { orderItemId: string; quantity: number }[];
  }) => void;
  submitMerge: (targetOrder: OrderDto) => void;
  handleApprovalErrorResponse: (params: {
    action: 'pin_error' | 'approval_error' | 'pin_locked' | 'pin_reentry_required';
    code: string;
    message: string;
    body: PosApiErrorBody | null;
  }) => void;
}

/**
 * Encapsulates T-023 modal state and command builders (discount, remove discount,
 * void item/order, transfer, split, merge) so src/app/pos/page.tsx stays concise.
 * Never persists PIN anywhere.
 */
export function usePosEditActions(params: {
  userRole: UserRoleType;
  orderModeRef: React.RefObject<PosOrderModeState>;
  draftItemCountRef: React.RefObject<number>;
  hasOpenShift: boolean;
  locked: boolean;
  onUnauthorized: () => void;
  onForbidden: () => void;
  onSetActionError: (msg: string | null) => void;
  onSetDraftDiscount: (next: PosDraftDiscount | null) => void;
  onExecuteSubmission: (
    submission: PendingSubmission,
    wasPreviouslyUncertain: boolean,
    ephemeralPin?: string,
  ) => Promise<void>;
}): PosEditActionsController {
  const {
    userRole,
    orderModeRef,
    draftItemCountRef,
    hasOpenShift,
    locked,
    onUnauthorized,
    onForbidden,
    onSetActionError,
    onSetDraftDiscount,
    onExecuteSubmission,
  } = params;

  const approversCtrl = useApprovers({ onUnauthorized, onForbidden });

  const [discountModalTarget, setDiscountModalTarget] = useState<DiscountModalTarget>(null);
  const [removeDiscountBaseVersion, setRemoveDiscountBaseVersion] = useState<number | null>(null);
  const [voidModalTarget, setVoidModalTarget] = useState<VoidModalTarget | null>(null);
  const [tableOpState, setTableOpState] = useState<{
    tab: TableOperationTab;
    baseVersion: number;
  } | null>(null);
  const [pinError, setPinError] = useState<string | null>(null);
  const [pinResetSeq, setPinResetSeq] = useState(0);

  const removeDiscountOpen = removeDiscountBaseVersion !== null;
  const tableOpTab = tableOpState?.tab ?? null;

  const clearPinError = useCallback(() => {
    setPinError(null);
  }, []);

  const closeAllEditModals = useCallback(() => {
    setDiscountModalTarget(null);
    setRemoveDiscountBaseVersion(null);
    setVoidModalTarget(null);
    setTableOpState(null);
    setPinError(null);
  }, []);

  const closeDiscountModal = useCallback(() => {
    setDiscountModalTarget(null);
    setPinError(null);
  }, []);

  const closeRemoveDiscountModal = useCallback(() => {
    setRemoveDiscountBaseVersion(null);
  }, []);

  const closeVoidModal = useCallback(() => {
    setVoidModalTarget(null);
    setPinError(null);
  }, []);

  const closeTableOpModal = useCallback(() => {
    setTableOpState(null);
  }, []);

  const guardOpenOrderEdit = useCallback((): OrderDto | null => {
    const mode = orderModeRef.current;
    const check = canRunOpenOrderEdit({
      mode,
      draftItemCount: draftItemCountRef.current,
      hasOpenShift,
      locked,
    });
    if (!check.allowed) {
      onSetActionError(check.reason);
      return null;
    }
    return mode.kind === 'linked_open' ? mode.order : null;
  }, [draftItemCountRef, hasOpenShift, locked, onSetActionError, orderModeRef]);

  const openDiscountForCurrentContext = useCallback(() => {
    if (locked) return;
    onSetActionError(null);
    setPinError(null);
    const mode = orderModeRef.current;
    if (mode.kind === 'linked_open') {
      const order = guardOpenOrderEdit();
      if (!order) return;
      if (userRole !== 'OWNER') {
        approversCtrl.ensureLoaded();
      }
      setDiscountModalTarget({ kind: 'order', baseVersion: order.version });
      return;
    }
    if (mode.kind === 'new_draft') {
      if (!hasOpenShift || draftItemCountRef.current === 0) return;
      if (userRole !== 'OWNER') {
        approversCtrl.ensureLoaded();
      }
      setDiscountModalTarget({ kind: 'draft' });
    }
  }, [
    approversCtrl,
    draftItemCountRef,
    guardOpenOrderEdit,
    hasOpenShift,
    locked,
    onSetActionError,
    orderModeRef,
    userRole,
  ]);

  const openDraftDiscountFromPayment = useCallback(() => {
    if (locked || orderModeRef.current.kind !== 'new_draft' || draftItemCountRef.current === 0) {
      return;
    }
    onSetActionError(null);
    setPinError(null);
    if (userRole !== 'OWNER') {
      approversCtrl.ensureLoaded();
    }
    setDiscountModalTarget({ kind: 'draft' });
  }, [approversCtrl, draftItemCountRef, locked, onSetActionError, orderModeRef, userRole]);

  const openRemoveDiscountForCurrentContext = useCallback(() => {
    if (locked) return;
    onSetActionError(null);
    const mode = orderModeRef.current;
    if (mode.kind === 'new_draft') {
      onSetDraftDiscount(null);
      return;
    }
    const order = guardOpenOrderEdit();
    if (!order || !hasOrderDiscount(order)) return;
    setRemoveDiscountBaseVersion(order.version);
  }, [guardOpenOrderEdit, locked, onSetActionError, onSetDraftDiscount, orderModeRef]);

  const openVoidItem = useCallback(
    (item: OrderDto['items'][number]) => {
      const order = guardOpenOrderEdit();
      if (!order || item.status === 'VOIDED') return;
      onSetActionError(null);
      setPinError(null);
      if (getVoidApprovalRequirement(userRole).needsPin) {
        approversCtrl.ensureLoaded();
      }
      setVoidModalTarget({ kind: 'item', order, item });
    },
    [approversCtrl, guardOpenOrderEdit, onSetActionError, userRole],
  );

  const openVoidOrder = useCallback(() => {
    const order = guardOpenOrderEdit();
    if (!order) return;
    onSetActionError(null);
    setPinError(null);
    if (getVoidApprovalRequirement(userRole).needsPin) {
      approversCtrl.ensureLoaded();
    }
    setVoidModalTarget({ kind: 'order', order });
  }, [approversCtrl, guardOpenOrderEdit, onSetActionError, userRole]);

  const openTableOperation = useCallback(
    (tab: TableOperationTab) => {
      const order = guardOpenOrderEdit();
      if (!order) return;
      if (order.serviceType !== 'DINE_IN' || order.paymentMode !== 'PAY_LATER') {
        onSetActionError('Thao tác bàn chỉ áp dụng cho đơn ngồi bàn trả sau đang mở.');
        return;
      }
      onSetActionError(null);
      setTableOpState({ tab, baseVersion: order.version });
    },
    [guardOpenOrderEdit, onSetActionError],
  );

  const submitDiscountModal = useCallback(
    (data: DiscountModalSubmitPayload) => {
      if (locked) return;
      setPinError(null);
      onSetActionError(null);

      if (discountModalTarget?.kind === 'draft') {
        onSetDraftDiscount({
          type: data.type,
          value: data.value,
          reason: data.reason,
        });
        setDiscountModalTarget(null);
        return;
      }

      const order = guardOpenOrderEdit();
      if (!order) return;

      const req = getDiscountApprovalRequirement(userRole, data.requireOwner);
      const idempotencyKey = crypto.randomUUID();
      const sanitizedApproval =
        req.needsPin && data.approval ? { approverId: data.approval.approverId } : undefined;

      const submission: PendingSubmission = {
        kind: 'discount',
        orderId: order.id,
        idempotencyKey,
        hasVietQr: false,
        orderCode: order.code,
        status: 'submitting',
        approverId: sanitizedApproval?.approverId ?? null,
        approverName: data.approval?.approverName ?? null,
        requireOwner: data.requireOwner,
        summaryLabel:
          data.type === 'PERCENT'
            ? `Giảm ${data.value}% cho đơn ${order.code}`
            : `Giảm ${formatVnd(data.value)} cho đơn ${order.code}`,
        payload: {
          idempotencyKey,
          version:
            discountModalTarget?.kind === 'order' ? discountModalTarget.baseVersion : order.version,
          discount: {
            type: data.type,
            value: data.value,
            reason: data.reason,
            ...(sanitizedApproval ? { approval: sanitizedApproval } : {}),
          },
        },
      };

      void onExecuteSubmission(submission, false, data.approval?.pin);
    },
    [
      discountModalTarget,
      guardOpenOrderEdit,
      locked,
      onExecuteSubmission,
      onSetActionError,
      onSetDraftDiscount,
      userRole,
    ],
  );

  const submitRemoveOrderDiscount = useCallback(() => {
    const order = guardOpenOrderEdit();
    if (!order) return;
    onSetActionError(null);
    const idempotencyKey = crypto.randomUUID();
    const submission: PendingSubmission = {
      kind: 'discount',
      orderId: order.id,
      idempotencyKey,
      hasVietQr: false,
      orderCode: order.code,
      status: 'submitting',
      summaryLabel: `Gỡ giảm giá đơn ${order.code}`,
      payload: {
        idempotencyKey,
        version: removeDiscountBaseVersion ?? order.version,
        discount: null,
      },
    };
    void onExecuteSubmission(submission, false);
  }, [guardOpenOrderEdit, onExecuteSubmission, onSetActionError, removeDiscountBaseVersion]);

  const submitVoidModal = useCallback(
    (data: VoidModalSubmitPayload) => {
      const order = guardOpenOrderEdit();
      if (!order || !voidModalTarget) return;
      setPinError(null);
      onSetActionError(null);

      const req = getVoidApprovalRequirement(userRole);
      const idempotencyKey = crypto.randomUUID();
      const sanitizedApproval =
        req.needsPin && data.approval ? { approverId: data.approval.approverId } : undefined;

      if (voidModalTarget.kind === 'item') {
        const submission: PendingSubmission = {
          kind: 'void_item',
          orderId: order.id,
          itemId: voidModalTarget.item.id,
          itemName: voidModalTarget.item.name,
          idempotencyKey,
          hasVietQr: false,
          orderCode: order.code,
          status: 'submitting',
          approverId: sanitizedApproval?.approverId ?? null,
          approverName: data.approval?.approverName ?? null,
          requireOwner: false,
          summaryLabel: `Hủy món ${voidModalTarget.item.name} (${order.code})`,
          payload: {
            idempotencyKey,
            version: voidModalTarget.order.version,
            reason: data.reason,
            ...(sanitizedApproval ? { approval: sanitizedApproval } : {}),
          },
        };
        void onExecuteSubmission(submission, false, data.approval?.pin);
        return;
      }

      const submission: PendingSubmission = {
        kind: 'void_order',
        orderId: order.id,
        idempotencyKey,
        hasVietQr: false,
        orderCode: order.code,
        status: 'submitting',
        approverId: sanitizedApproval?.approverId ?? null,
        approverName: data.approval?.approverName ?? null,
        requireOwner: false,
        summaryLabel: `Hủy toàn bộ đơn ${order.code}`,
        payload: {
          idempotencyKey,
          version: voidModalTarget.order.version,
          reason: data.reason,
          ...(sanitizedApproval ? { approval: sanitizedApproval } : {}),
        },
      };
      void onExecuteSubmission(submission, false, data.approval?.pin);
    },
    [guardOpenOrderEdit, onExecuteSubmission, onSetActionError, userRole, voidModalTarget],
  );

  const submitTransfer = useCallback(
    (table: FloorTable) => {
      const order = guardOpenOrderEdit();
      if (!order) return;
      onSetActionError(null);
      const idempotencyKey = crypto.randomUUID();
      const submission: PendingSubmission = {
        kind: 'transfer',
        orderId: order.id,
        targetTableName: table.name,
        idempotencyKey,
        hasVietQr: false,
        orderCode: order.code,
        status: 'submitting',
        summaryLabel: `Chuyển bàn ${order.tableName ?? ''} sang ${table.name}`,
        payload: {
          idempotencyKey,
          version: tableOpState?.baseVersion ?? order.version,
          tableId: table.id,
        },
      };
      void onExecuteSubmission(submission, false);
    },
    [guardOpenOrderEdit, onExecuteSubmission, onSetActionError, tableOpState],
  );

  const submitSplit = useCallback(
    (splitParams: { table: FloorTable; items: { orderItemId: string; quantity: number }[] }) => {
      const order = guardOpenOrderEdit();
      if (!order) return;
      onSetActionError(null);
      const idempotencyKey = crypto.randomUUID();
      const submission: PendingSubmission = {
        kind: 'split',
        orderId: order.id,
        targetTableName: splitParams.table.name,
        idempotencyKey,
        hasVietQr: false,
        orderCode: order.code,
        status: 'submitting',
        summaryLabel: `Tách món từ bàn ${order.tableName ?? ''} sang ${splitParams.table.name}`,
        payload: {
          idempotencyKey,
          version: tableOpState?.baseVersion ?? order.version,
          tableId: splitParams.table.id,
          items: splitParams.items,
        },
      };
      void onExecuteSubmission(submission, false);
    },
    [guardOpenOrderEdit, onExecuteSubmission, onSetActionError, tableOpState],
  );

  const submitMerge = useCallback(
    (targetOrder: OrderDto) => {
      const order = guardOpenOrderEdit();
      if (!order) return;
      onSetActionError(null);
      const idempotencyKey = crypto.randomUUID();
      const submission: PendingSubmission = {
        kind: 'merge',
        orderId: order.id,
        sourceTableName: order.tableName ?? '',
        targetTableName: targetOrder.tableName ?? '',
        idempotencyKey,
        hasVietQr: false,
        orderCode: order.code,
        status: 'submitting',
        summaryLabel: `Gộp bàn ${order.tableName ?? ''} vào bàn ${targetOrder.tableName ?? ''}`,
        payload: {
          idempotencyKey,
          version: tableOpState?.baseVersion ?? order.version,
          targetOrderId: targetOrder.id,
          targetVersion: targetOrder.version,
        },
      };
      void onExecuteSubmission(submission, false);
    },
    [guardOpenOrderEdit, onExecuteSubmission, onSetActionError, tableOpState],
  );

  const handleApprovalErrorResponse = useCallback(
    ({
      action,
      code,
      message,
      body,
    }: {
      action: 'pin_error' | 'approval_error' | 'pin_locked' | 'pin_reentry_required';
      code: string;
      message: string;
      body: PosApiErrorBody | null;
    }) => {
      if (action === 'pin_reentry_required') {
        approversCtrl.ensureLoaded();
        setPinError(null);
        return;
      }
      setPinResetSeq((n) => n + 1);
      setPinError(message);
      if (action === 'pin_locked') {
        const untilMs = resolveLockedUntilMs(
          body?.error?.details?.lockedUntil,
          body?.error?.details?.remainingSeconds,
        );
        if (untilMs) {
          approversCtrl.setLockedUntilMs(untilMs);
        }
        return;
      }
      if (
        action === 'approval_error' &&
        (code === 'APPROVER_LOCKED_OR_NO_PIN' || code === 'APPROVER_NOT_FOUND')
      ) {
        void approversCtrl.reload();
      }
    },
    [approversCtrl],
  );

  const hasAnyEditModalOpen = Boolean(
    discountModalTarget !== null ||
      removeDiscountOpen ||
      voidModalTarget !== null ||
      tableOpTab !== null,
  );

  return {
    approversCtrl,
    discountModalTarget,
    removeDiscountOpen,
    voidModalTarget,
    tableOpTab,
    pinError,
    pinResetSeq,
    hasAnyEditModalOpen,
    clearPinError,
    closeAllEditModals,
    closeDiscountModal,
    closeRemoveDiscountModal,
    closeVoidModal,
    closeTableOpModal,
    openDiscountForCurrentContext,
    openDraftDiscountFromPayment,
    openRemoveDiscountForCurrentContext,
    openVoidItem,
    openVoidOrder,
    openTableOperation,
    submitDiscountModal,
    submitRemoveOrderDiscount,
    submitVoidModal,
    submitTransfer,
    submitSplit,
    submitMerge,
    handleApprovalErrorResponse,
  };
}
