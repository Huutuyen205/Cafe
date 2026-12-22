'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { FloorDto, FloorTable } from '@/modules/floor/schemas';
import {
  calculateMergePreview,
  calculateSplitPreview,
  hasOrderDiscount,
} from '@/modules/orders/pos-edit-rules';
import {
  ORDER_ITEM_STATUS_LABELS,
  formatOrderStatusVn,
  formatVnd,
  type PendingSubmission,
} from '@/modules/orders/pos-utils';
import type { OrderDto } from '@/modules/orders/schemas';
import { useModalFocus } from './use-modal-focus';

export type TableOperationTab = 'transfer' | 'split' | 'merge';

export function TableOperationModal({
  initialTab,
  order,
  floor,
  submitting,
  uncertainSubmission,
  storageWarning = null,
  errorMessage,
  onFetchTargetOrder,
  onConfirmTransfer,
  onConfirmSplit,
  onConfirmMerge,
  onRetryUncertain,
  onClose,
}: {
  initialTab: TableOperationTab;
  order: OrderDto;
  floor: FloorDto;
  submitting: boolean;
  uncertainSubmission: PendingSubmission | null;
  storageWarning?: string | null;
  errorMessage: string | null;
  onFetchTargetOrder: (
    orderId: string,
    signal: AbortSignal,
  ) => Promise<{ order: OrderDto | null; error: string | null }>;
  onConfirmTransfer: (table: FloorTable) => void;
  onConfirmSplit: (params: {
    table: FloorTable;
    items: { orderItemId: string; quantity: number }[];
  }) => void;
  onConfirmMerge: (targetOrder: OrderDto) => void;
  onRetryUncertain: () => void;
  onClose: () => void;
}) {
  const [tab, setTab] = useState<TableOperationTab>(initialTab);
  const [selectedEmptyTableId, setSelectedEmptyTableId] = useState<string | null>(null);
  const [splitQuantities, setSplitQuantities] = useState<Record<string, number>>({});

  // Merge target order state with sequence + AbortController race protection (Rule 8)
  const [selectedMergeOrderId, setSelectedMergeOrderId] = useState<string | null>(null);
  const [mergeTargetOrder, setMergeTargetOrder] = useState<OrderDto | null>(null);
  const [loadingMergeTarget, setLoadingMergeTarget] = useState(false);
  const [mergeTargetError, setMergeTargetError] = useState<string | null>(null);
  const mergeFetchSeqRef = useRef(0);
  const mergeAbortRef = useRef<AbortController | null>(null);

  const dialogRef = useRef<HTMLDivElement | null>(null);
  const locked = submitting || uncertainSubmission !== null;

  useModalFocus(dialogRef);

  useEffect(() => {
    return () => {
      mergeAbortRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !locked) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [locked, onClose]);

  // Active empty tables grouped by active area (for transfer & split)
  const emptyAreas = useMemo(
    () =>
      floor.areas
        .filter((a) => a.active)
        .map((a) => ({
          ...a,
          tables: a.tables.filter((t) => t.active && t.status === 'EMPTY'),
        }))
        .filter((a) => a.tables.length > 0),
    [floor],
  );

  // Active occupied tables excluding current order (for merge)
  const mergeCandidateAreas = useMemo(
    () =>
      floor.areas
        .filter((a) => a.active)
        .map((a) => ({
          ...a,
          tables: a.tables.filter(
            (t): t is Extract<FloorTable, { status: 'OCCUPIED' }> =>
              t.active && t.status === 'OCCUPIED' && t.order.id !== order.id,
          ),
        }))
        .filter((a) => a.tables.length > 0),
    [floor, order.id],
  );

  const selectedEmptyTable = useMemo(() => {
    if (!selectedEmptyTableId) return null;
    for (const area of emptyAreas) {
      const match = area.tables.find((t) => t.id === selectedEmptyTableId);
      if (match) return match;
    }
    return null;
  }, [emptyAreas, selectedEmptyTableId]);

  const activeOrderLines = useMemo(
    () => order.items.filter((i) => i.status !== 'VOIDED'),
    [order.items],
  );

  const splitPreview = useMemo(
    () => calculateSplitPreview(order, splitQuantities, selectedEmptyTable?.id ?? null),
    [order, selectedEmptyTable, splitQuantities],
  );

  const loadMergeTarget = useCallback(
    async (targetOrderId: string) => {
      const seq = ++mergeFetchSeqRef.current;
      mergeAbortRef.current?.abort();
      const controller = new AbortController();
      mergeAbortRef.current = controller;

      setSelectedMergeOrderId(targetOrderId);
      setMergeTargetOrder(null);
      setMergeTargetError(null);
      setLoadingMergeTarget(true);

      const res = await onFetchTargetOrder(targetOrderId, controller.signal);
      if (controller.signal.aborted || seq !== mergeFetchSeqRef.current) return;

      setLoadingMergeTarget(false);
      if (!res.order) {
        setMergeTargetError(res.error ?? 'Không tải được chi tiết đơn bàn đích.');
        return;
      }
      if (res.order.status !== 'SUBMITTED') {
        setMergeTargetError(
          `Đơn đích ${res.order.code} không còn đang mở (${formatOrderStatusVn(res.order.status)}). Vui lòng chọn bàn khác.`,
        );
        return;
      }
      setMergeTargetOrder(res.order);
    },
    [onFetchTargetOrder],
  );

  const mergePreview = useMemo(
    () => (mergeTargetOrder ? calculateMergePreview(order, mergeTargetOrder) : null),
    [mergeTargetOrder, order],
  );

  const adjustSplitQty = (itemId: string, maxQty: number, delta: number) => {
    if (locked) return;
    setSplitQuantities((prev) => {
      const next = Math.max(0, Math.min(maxQty, (prev[itemId] ?? 0) + delta));
      return { ...prev, [itemId]: next };
    });
  };

  const canConfirm =
    !locked &&
    (tab === 'transfer'
      ? selectedEmptyTable !== null
      : tab === 'split'
        ? selectedEmptyTable !== null && splitPreview.valid
        : mergeTargetOrder !== null && !loadingMergeTarget);

  const handleConfirm = () => {
    if (!canConfirm) return;
    if (tab === 'transfer' && selectedEmptyTable) {
      onConfirmTransfer(selectedEmptyTable);
      return;
    }
    if (tab === 'split' && selectedEmptyTable && splitPreview.valid) {
      onConfirmSplit({
        table: selectedEmptyTable,
        items: splitPreview.movingItems.map(({ orderItemId, quantity }) => ({
          orderItemId,
          quantity,
        })),
      });
      return;
    }
    if (tab === 'merge' && mergeTargetOrder) {
      onConfirmMerge(mergeTargetOrder);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4"
      style={{ backgroundColor: 'var(--color-overlay)' }}
      role="dialog"
      aria-modal="true"
      aria-label="Thao tác bàn: Chuyển, Tách, Gộp"
    >
      <div
        ref={dialogRef}
        className="w-full sm:max-w-xl max-h-[92vh] flex flex-col rounded-t-2xl sm:rounded-2xl border overflow-hidden"
        style={{
          backgroundColor: 'var(--color-surface-card)',
          borderColor: 'var(--color-border-strong)',
          boxShadow: 'var(--shadow-modal)',
        }}
      >
        {/* Header */}
        <div
          className="px-5 py-4 border-b flex items-center justify-between gap-3 shrink-0"
          style={{ borderColor: 'var(--color-border-subtle)' }}
        >
          <div className="min-w-0">
            <h2 className="text-[18px] font-bold">
              Thao tác bàn {order.tableName ?? ''}
            </h2>
            <p className="text-[12px] font-mono truncate" style={{ color: 'var(--color-text-secondary)' }}>
              {order.code} · Tạm tính {formatVnd(order.subtotal)}
            </p>
          </div>
          <button
            type="button"
            disabled={locked}
            onClick={onClose}
            aria-label="Đóng hộp thoại thao tác bàn"
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl border text-[18px] font-bold cursor-pointer disabled:opacity-40 shrink-0"
            style={{ borderColor: 'var(--color-border-strong)' }}
          >
            ×
          </button>
        </div>

        {/* Mode tabs */}
        <div
          className="px-5 py-2.5 border-b grid grid-cols-3 gap-2 shrink-0"
          style={{
            backgroundColor: 'var(--color-surface-subtle)',
            borderColor: 'var(--color-border-subtle)',
          }}
          role="tablist"
          aria-label="Chọn thao tác bàn"
        >
          {(
            [
              ['transfer', 'Chuyển bàn'],
              ['split', 'Tách bàn'],
              ['merge', 'Gộp bàn'],
            ] as const
          ).map(([key, label]) => {
            const active = tab === key;
            return (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={active}
                disabled={locked}
                onClick={() => setTab(key)}
                className="min-h-[44px] px-2.5 rounded-xl border text-[13px] font-bold cursor-pointer disabled:opacity-50"
                style={
                  active
                    ? {
                        backgroundColor: 'var(--color-brand-primary)',
                        borderColor: 'var(--color-brand-primary)',
                        color: 'var(--color-brand-primary-fg)',
                      }
                    : {
                        backgroundColor: 'var(--color-surface-card)',
                        borderColor: 'var(--color-border-strong)',
                      }
                }
              >
                {label}
              </button>
            );
          })}
        </div>

        {/* Scrollable body */}
        <div className="p-5 space-y-4 overflow-y-auto flex-1">
          {storageWarning && (
            <div
              role="alert"
              className="rounded-xl border p-3 text-[13px] font-semibold"
              style={{
                backgroundColor: 'var(--color-status-warning-subtle)',
                borderColor: 'var(--color-status-warning)',
                color: 'var(--color-status-warning-text)',
              }}
            >
              {storageWarning}
            </div>
          )}

          {uncertainSubmission && (
            <div
              role="alert"
              className="rounded-xl border p-3.5 text-[13px] space-y-2"
              style={{
                backgroundColor: 'var(--color-status-danger-subtle)',
                borderColor: 'var(--color-status-danger)',
                color: 'var(--color-status-danger-text)',
              }}
            >
              <p className="font-bold">
                Chưa rõ kết quả thao tác bàn vừa gửi — bấm <strong>Gửi lại cùng khóa</strong> để
                kiểm tra và hoàn tất an toàn.
              </p>
              <button
                type="button"
                disabled={submitting}
                onClick={onRetryUncertain}
                className="w-full min-h-[44px] px-4 rounded-xl text-[13px] font-bold cursor-pointer disabled:opacity-60"
                style={{
                  backgroundColor: 'var(--color-status-danger)',
                  color: '#FFFFFF',
                }}
              >
                {submitting ? 'Đang gửi lại...' : 'Gửi lại cùng khóa'}
              </button>
            </div>
          )}

          {errorMessage && !uncertainSubmission && (
            <div
              role="alert"
              className="rounded-xl border p-3 text-[13px] font-semibold"
              style={{
                backgroundColor: 'var(--color-status-danger-subtle)',
                borderColor: 'var(--color-status-danger)',
                color: 'var(--color-status-danger-text)',
              }}
            >
              {errorMessage}
            </div>
          )}

          {/* TAB 1: TRANSFER */}
          {tab === 'transfer' && (
            <div className="space-y-3">
              {hasOrderDiscount(order) && (
                <div
                  className="rounded-xl border p-3 text-[12.5px] font-semibold"
                  style={{
                    backgroundColor: 'var(--color-status-success-subtle)',
                    borderColor: 'var(--color-status-success)',
                    color: 'var(--color-status-success-text)',
                  }}
                >
                  Chuyển bàn sẽ <strong>giữ nguyên</strong> giảm giá (
                  {order.discountType === 'PERCENT' && order.discountValue !== null
                    ? `${order.discountValue}% · `
                    : ''}
                  -{formatVnd(order.discountAmount)}) và tiến độ pha chế hiện tại của đơn.
                </div>
              )}

              <p className="text-[13px] font-bold" style={{ color: 'var(--color-text-secondary)' }}>
                Chọn bàn trống muốn chuyển sang:
              </p>

              {emptyAreas.length === 0 ? (
                <p
                  className="py-8 text-center text-[14px]"
                  style={{ color: 'var(--color-text-muted)' }}
                >
                  Hiện không còn bàn trống nào để chuyển.
                </p>
              ) : (
                emptyAreas.map((area) => (
                  <div key={area.id} className="space-y-2">
                    <h3
                      className="text-[12px] font-bold uppercase tracking-wide"
                      style={{ color: 'var(--color-text-secondary)' }}
                    >
                      {area.name}
                    </h3>
                    <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                      {area.tables.map((t) => {
                        const selected = selectedEmptyTable?.id === t.id;
                        return (
                          <button
                            key={t.id}
                            type="button"
                            disabled={locked}
                            aria-pressed={selected}
                            onClick={() => setSelectedEmptyTableId(t.id)}
                            className="min-h-[52px] px-3 py-2 rounded-xl border text-center font-bold cursor-pointer disabled:opacity-50"
                            style={
                              selected
                                ? {
                                    backgroundColor: 'var(--color-brand-accent-subtle)',
                                    borderColor: 'var(--color-brand-accent)',
                                    color: 'var(--color-brand-accent-text)',
                                  }
                                : {
                                    backgroundColor: 'var(--color-bg-canvas)',
                                    borderColor: 'var(--color-border-strong)',
                                  }
                            }
                          >
                            <div className="text-[15px]">{t.name}</div>
                            <div className="text-[11px] font-semibold" style={{ color: 'var(--color-status-success-text)' }}>
                              Trống
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {/* TAB 2: SPLIT */}
          {tab === 'split' && (
            <div className="space-y-4">
              {hasOrderDiscount(order) && (
                <div
                  role="status"
                  className="rounded-xl border p-3 text-[12.5px] font-semibold"
                  style={{
                    backgroundColor: 'var(--color-status-warning-subtle)',
                    borderColor: 'var(--color-status-warning)',
                    color: 'var(--color-status-warning-text)',
                  }}
                >
                  Đơn đang có giảm giá (
                  {order.discountType === 'PERCENT' && order.discountValue !== null
                    ? `${order.discountValue}% · `
                    : ''}
                  -{formatVnd(order.discountAmount)}). Khi tách bàn, giảm giá sẽ tự động bị gỡ ở cả
                  hai đơn và cần duyệt lại sau (DEC-011, BR-05). Tổng tạm tính được bảo toàn.
                </div>
              )}

              {/* Step 1: Pick empty target table */}
              <div className="space-y-2">
                <h3 className="text-[13px] font-bold">1. Chọn bàn trống để tách sang</h3>
                {emptyAreas.length === 0 ? (
                  <p className="text-[13px]" style={{ color: 'var(--color-status-danger-text)' }}>
                    Hiện không còn bàn trống nào để tách bàn.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {emptyAreas.map((area) => (
                      <div key={area.id} className="space-y-1.5">
                        <div
                          className="text-[11px] font-bold uppercase"
                          style={{ color: 'var(--color-text-secondary)' }}
                        >
                          {area.name}
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {area.tables.map((t) => {
                            const selected = selectedEmptyTable?.id === t.id;
                            return (
                              <button
                                key={t.id}
                                type="button"
                                disabled={locked}
                                aria-pressed={selected}
                                onClick={() => setSelectedEmptyTableId(t.id)}
                                className="min-h-[44px] min-w-[68px] px-3 rounded-xl border text-[13px] font-bold cursor-pointer disabled:opacity-50"
                                style={
                                  selected
                                    ? {
                                        backgroundColor: 'var(--color-brand-accent-subtle)',
                                        borderColor: 'var(--color-brand-accent)',
                                        color: 'var(--color-brand-accent-text)',
                                      }
                                    : {
                                        backgroundColor: 'var(--color-bg-canvas)',
                                        borderColor: 'var(--color-border-strong)',
                                      }
                                }
                              >
                                {t.name}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Step 2: Select item quantities to move */}
              <div className="space-y-2">
                <h3 className="text-[13px] font-bold">
                  2. Chọn món và số lượng tách sang bàn mới (phải giữ lại ít nhất 1 món ở bàn cũ)
                </h3>
                <div className="space-y-2">
                  {activeOrderLines.map((line) => {
                    const moveQty = splitQuantities[line.id] ?? 0;
                    return (
                      <div
                        key={line.id}
                        className="rounded-xl border p-3 flex flex-wrap items-center justify-between gap-2"
                        style={{
                          backgroundColor:
                            moveQty > 0
                              ? 'var(--color-brand-accent-subtle)'
                              : 'var(--color-bg-canvas)',
                          borderColor:
                            moveQty > 0
                              ? 'var(--color-brand-accent)'
                              : 'var(--color-border-subtle)',
                        }}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="text-[14px] font-bold">
                            {line.name}
                            {line.sizeName ? ` (${line.sizeName})` : ''}
                          </div>
                          <div className="text-[12px]" style={{ color: 'var(--color-text-secondary)' }}>
                            Hiện có ×{line.quantity} · {formatVnd(line.lineTotal)} ·{' '}
                            {ORDER_ITEM_STATUS_LABELS[line.status]}
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            disabled={locked || moveQty <= 0}
                            onClick={() => adjustSplitQty(line.id, line.quantity, -1)}
                            aria-label={`Giảm số lượng tách ${line.name}`}
                            className="min-h-[44px] min-w-[44px] rounded-xl border text-[16px] font-bold cursor-pointer disabled:opacity-40"
                            style={{
                              backgroundColor: 'var(--color-surface-card)',
                              borderColor: 'var(--color-border-strong)',
                            }}
                          >
                            −
                          </button>
                          <span className="min-w-[44px] text-center text-[14px] font-bold tabular-nums">
                            {moveQty}/{line.quantity}
                          </span>
                          <button
                            type="button"
                            disabled={locked || moveQty >= line.quantity}
                            onClick={() => adjustSplitQty(line.id, line.quantity, 1)}
                            aria-label={`Tăng số lượng tách ${line.name}`}
                            className="min-h-[44px] min-w-[44px] rounded-xl border text-[16px] font-bold cursor-pointer disabled:opacity-40"
                            style={{
                              backgroundColor: 'var(--color-surface-card)',
                              borderColor: 'var(--color-border-strong)',
                            }}
                          >
                            +
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Split subtotal preview */}
              <div
                className="rounded-xl border p-3.5 text-[13px] space-y-1 tabular-nums"
                style={{
                  backgroundColor: 'var(--color-surface-subtle)',
                  borderColor: 'var(--color-border-subtle)',
                }}
              >
                <div className="flex justify-between gap-2">
                  <span style={{ color: 'var(--color-text-secondary)' }}>
                    Tạm tính bàn cũ ({order.tableName ?? 'Nguồn'}) còn lại ({splitPreview.remainingQty} món)
                  </span>
                  <span className="font-bold">{formatVnd(splitPreview.remainingSubtotal)}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span style={{ color: 'var(--color-text-secondary)' }}>
                    Tạm tính bàn mới ({selectedEmptyTable?.name ?? 'Chưa chọn'}) ({splitPreview.movingQty} món)
                  </span>
                  <span className="font-bold">{formatVnd(splitPreview.movingSubtotal)}</span>
                </div>
              </div>

              {splitPreview.allSelected && (
                <div
                  role="alert"
                  className="rounded-xl border p-3 text-[13px] font-semibold flex flex-wrap items-center justify-between gap-2"
                  style={{
                    backgroundColor: 'var(--color-status-danger-subtle)',
                    borderColor: 'var(--color-status-danger)',
                    color: 'var(--color-status-danger-text)',
                  }}
                >
                  <span>{splitPreview.error}</span>
                  <button
                    type="button"
                    disabled={locked}
                    onClick={() => setTab('transfer')}
                    className="min-h-[44px] px-3 rounded-xl border text-[12px] font-bold cursor-pointer"
                    style={{
                      backgroundColor: 'var(--color-surface-card)',
                      borderColor: 'var(--color-status-danger)',
                    }}
                  >
                    Sang Chuyển bàn
                  </button>
                </div>
              )}
            </div>
          )}

          {/* TAB 3: MERGE */}
          {tab === 'merge' && (
            <div className="space-y-4">
              <p className="text-[13px] font-bold" style={{ color: 'var(--color-text-secondary)' }}>
                Chọn bàn đang có khách để gộp toàn bộ món từ bàn {order.tableName ?? ''} vào:
              </p>

              {mergeCandidateAreas.length === 0 ? (
                <p
                  className="py-8 text-center text-[14px]"
                  style={{ color: 'var(--color-text-muted)' }}
                >
                  Hiện không có bàn đang có khách nào khác để gộp.
                </p>
              ) : (
                mergeCandidateAreas.map((area) => (
                  <div key={area.id} className="space-y-2">
                    <h3
                      className="text-[12px] font-bold uppercase tracking-wide"
                      style={{ color: 'var(--color-text-secondary)' }}
                    >
                      {area.name}
                    </h3>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {area.tables.map((t) => {
                        const selected = selectedMergeOrderId === t.order.id;
                        return (
                          <button
                            key={t.id}
                            type="button"
                            disabled={locked}
                            aria-pressed={selected}
                            onClick={() => void loadMergeTarget(t.order.id)}
                            className="min-h-[64px] p-3 rounded-xl border text-left space-y-0.5 cursor-pointer disabled:opacity-50"
                            style={
                              selected
                                ? {
                                    backgroundColor: 'var(--color-brand-accent-subtle)',
                                    borderColor: 'var(--color-brand-accent)',
                                    color: 'var(--color-brand-accent-text)',
                                  }
                                : {
                                    backgroundColor: 'var(--color-bg-canvas)',
                                    borderColor: 'var(--color-border-strong)',
                                  }
                            }
                          >
                            <div className="text-[15px] font-bold">Bàn {t.name}</div>
                            <div className="text-[11px] font-mono truncate">{t.order.code}</div>
                            <div className="text-[12px] font-bold tabular-nums">
                              {formatVnd(t.order.total)} · {t.order.itemCount} món
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))
              )}

              {/* Target order fetch status & merge subtotal preview */}
              {loadingMergeTarget && (
                <div
                  className="rounded-xl border p-3.5 text-[13px] font-semibold"
                  style={{
                    backgroundColor: 'var(--color-surface-subtle)',
                    borderColor: 'var(--color-border-subtle)',
                    color: 'var(--color-text-secondary)',
                  }}
                >
                  Đang tải phiên bản mới nhất của đơn bàn đích...
                </div>
              )}

              {mergeTargetError && !loadingMergeTarget && (
                <div
                  role="alert"
                  className="rounded-xl border p-3 text-[13px] font-semibold space-y-2"
                  style={{
                    backgroundColor: 'var(--color-status-danger-subtle)',
                    borderColor: 'var(--color-status-danger)',
                    color: 'var(--color-status-danger-text)',
                  }}
                >
                  <p>{mergeTargetError}</p>
                  {selectedMergeOrderId && (
                    <button
                      type="button"
                      disabled={locked}
                      onClick={() => void loadMergeTarget(selectedMergeOrderId)}
                      className="min-h-[44px] px-3.5 rounded-xl border text-[12px] font-bold cursor-pointer"
                      style={{
                        backgroundColor: 'var(--color-surface-card)',
                        borderColor: 'var(--color-status-danger)',
                      }}
                    >
                      Tải lại đơn đích
                    </button>
                  )}
                </div>
              )}

              {mergeTargetOrder && mergePreview && !loadingMergeTarget && (
                <div className="space-y-3">
                  <div
                    className="rounded-2xl border p-4 space-y-1.5 text-[13px] tabular-nums"
                    style={{
                      backgroundColor: 'var(--color-surface-subtle)',
                      borderColor: 'var(--color-border-strong)',
                    }}
                  >
                    <div className="flex items-center justify-between gap-2 pb-1">
                      <span className="font-bold">Tóm tắt gộp đơn (tính theo tạm tính)</span>
                      <button
                        type="button"
                        disabled={locked}
                        onClick={() => void loadMergeTarget(mergeTargetOrder.id)}
                        className="min-h-[44px] px-3 rounded-xl border text-[12px] font-semibold cursor-pointer"
                        style={{
                          backgroundColor: 'var(--color-surface-card)',
                          borderColor: 'var(--color-border-strong)',
                        }}
                      >
                        Làm mới
                      </button>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span style={{ color: 'var(--color-text-secondary)' }}>
                        Đơn nguồn (Bàn {order.tableName ?? ''} · {order.code})
                      </span>
                      <span className="font-semibold">{formatVnd(mergePreview.sourceSubtotal)}</span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span style={{ color: 'var(--color-text-secondary)' }}>
                        Đơn đích (Bàn {mergeTargetOrder.tableName ?? ''} · {mergeTargetOrder.code})
                      </span>
                      <span className="font-semibold">{formatVnd(mergePreview.targetSubtotal)}</span>
                    </div>
                    <div
                      className="flex justify-between gap-2 pt-1.5 border-t text-[16px] font-bold"
                      style={{ borderColor: 'var(--color-border-strong)' }}
                    >
                      <span>Tạm tính sau khi gộp</span>
                      <span>{formatVnd(mergePreview.combinedSubtotal)}</span>
                    </div>
                  </div>

                  {mergePreview.willRemoveDiscount && (
                    <div
                      role="status"
                      className="rounded-xl border p-3 text-[12.5px] font-semibold"
                      style={{
                        backgroundColor: 'var(--color-status-warning-subtle)',
                        borderColor: 'var(--color-status-warning)',
                        color: 'var(--color-status-warning-text)',
                      }}
                    >
                      Cảnh báo giảm giá: {mergePreview.sourceHasDiscount && mergePreview.targetHasDiscount
                        ? 'Cả hai đơn đang có giảm giá.'
                        : mergePreview.sourceHasDiscount
                          ? 'Đơn nguồn đang có giảm giá.'
                          : 'Đơn đích đang có giảm giá.'}{' '}
                      Sau khi gộp bàn, giảm giá sẽ tự động bị gỡ (DEC-011, BR-05) và tổng đơn sau gộp
                      bằng tạm tính {formatVnd(mergePreview.combinedSubtotal)}. Cần áp dụng và duyệt
                      lại giảm giá sau khi gộp nếu muốn.
                    </div>
                  )}

                  <p className="text-[12px]" style={{ color: 'var(--color-text-secondary)' }}>
                    Bàn {order.tableName ?? ''} sẽ chuyển về trạng thái Trống (đơn nguồn chuyển sang
                    trạng thái Đã gộp, không tính là đơn hủy) và màn hình sẽ mở bàn{' '}
                    {mergeTargetOrder.tableName ?? ''}.
                  </p>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div
          className="px-5 py-3.5 border-t flex flex-wrap items-center justify-end gap-2 shrink-0"
          style={{
            backgroundColor: 'var(--color-surface-subtle)',
            borderColor: 'var(--color-border-subtle)',
          }}
        >
          <button
            type="button"
            disabled={locked}
            onClick={onClose}
            className="min-h-[44px] px-4 rounded-xl border text-[14px] font-semibold cursor-pointer disabled:opacity-40"
            style={{
              backgroundColor: 'var(--color-surface-card)',
              borderColor: 'var(--color-border-strong)',
            }}
          >
            Hủy
          </button>
          {!uncertainSubmission && (
            <button
              type="button"
              disabled={!canConfirm}
              onClick={handleConfirm}
              className="min-h-[48px] px-5 rounded-xl text-[14px] font-bold cursor-pointer disabled:opacity-50"
              style={{
                backgroundColor: 'var(--color-brand-primary)',
                color: 'var(--color-brand-primary-fg)',
              }}
            >
              {submitting
                ? 'Đang xử lý...'
                : tab === 'transfer'
                  ? selectedEmptyTable
                    ? `Chuyển sang bàn ${selectedEmptyTable.name}`
                    : 'Chọn bàn để chuyển'
                  : tab === 'split'
                    ? selectedEmptyTable
                      ? `Tách sang bàn ${selectedEmptyTable.name}`
                      : 'Chọn bàn để tách'
                    : mergeTargetOrder
                      ? `Gộp vào bàn ${mergeTargetOrder.tableName ?? ''}`
                      : 'Chọn bàn đích để gộp'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
