'use client';

import { useEffect, useRef, useState } from 'react';
import { useModalFocus } from '@/components/pos/use-modal-focus';
import {
  PAYMENT_METHOD_LABELS,
  formatDateTimeVn,
  formatVnd,
} from '@/modules/orders/pos-utils';
import type { OrderDto } from '@/modules/orders/schemas';
import type { StoreDto } from '@/modules/store/schemas';

export function Receipt80mmSheet({
  order,
  store,
  isReprint = false,
}: {
  order: OrderDto;
  store: StoreDto | null;
  isReprint?: boolean;
}) {
  const storeName = store?.name.trim() || 'QUÁN CÀ PHÊ';
  const storeAddress = store?.address.trim() || '';
  const visibleItems = order.items.filter((item) => item.status !== 'VOIDED');
  const serviceLabel =
    order.serviceType === 'TAKEAWAY'
      ? 'Mang đi'
      : order.paymentMode === 'PAY_FIRST'
        ? `Bàn ${order.tableName ?? ''} (Trả trước)`.trim()
        : `Bàn ${order.tableName ?? ''}`.trim();

  return (
    <article
      className="receipt-80mm bg-white text-black font-sans text-[12px] leading-[1.35] p-3 mx-auto"
      style={{ width: '72mm', maxWidth: '100%', color: '#000000', backgroundColor: '#FFFFFF' }}
    >
      {/* Store header */}
      <div className="text-center space-y-0.5 pb-2 border-b border-dashed border-black">
        <div className="text-[16px] font-bold uppercase tracking-tight">{storeName}</div>
        {storeAddress && <div className="text-[11px]">{storeAddress}</div>}
      </div>

      {/* Receipt title */}
      <div className="text-center py-2 border-b border-dashed border-black">
        <div className="text-[14px] font-bold">HÓA ĐƠN THANH TOÁN</div>
        {isReprint && <div className="text-[11px] italic">(Bản in lại)</div>}
      </div>

      {/* Metadata */}
      <div className="py-2 border-b border-dashed border-black space-y-0.5 text-[11.5px]">
        <div className="flex justify-between gap-2">
          <span>Mã đơn:</span>
          <span className="font-mono font-bold">{order.code}</span>
        </div>
        <div className="flex justify-between gap-2">
          <span>Phục vụ:</span>
          <span className="font-semibold">{serviceLabel}</span>
        </div>
        <div className="flex justify-between gap-2">
          <span>Thời gian:</span>
          <span className="tabular-nums">{formatDateTimeVn(order.paidAt ?? order.submittedAt)}</span>
        </div>
        <div className="flex justify-between gap-2">
          <span>Thu ngân:</span>
          <span>{order.paidByName || order.createdByName}</span>
        </div>
      </div>

      {/* Line items */}
      <div className="py-2 border-b border-dashed border-black space-y-2">
        {visibleItems.map((item) => (
          <div key={item.id} className="space-y-0.5">
            <div className="font-bold">
              {item.name}
              {item.sizeName ? ` (${item.sizeName})` : ''}
            </div>
            {item.modifiers.length > 0 && (
              <div className="text-[11px] pl-2">
                {item.modifiers
                  .map((m) => (m.price > 0 ? `+ ${m.name} (+${formatVnd(m.price)})` : `+ ${m.name}`))
                  .join(', ')}
              </div>
            )}
            {item.note && (
              <div className="text-[11px] pl-2 italic">Ghi chú: {item.note}</div>
            )}
            <div className="flex justify-between gap-2 tabular-nums text-[11.5px]">
              <span>
                {item.quantity} × {formatVnd(item.unitPrice + item.modifiers.reduce((s, m) => s + m.price, 0))}
              </span>
              <span className="font-semibold">{formatVnd(item.lineTotal)}</span>
            </div>
          </div>
        ))}
      </div>

      {/* Totals */}
      <div className="py-2 border-b border-dashed border-black space-y-1 tabular-nums">
        <div className="flex justify-between gap-2">
          <span>Tạm tính</span>
          <span>{formatVnd(order.subtotal)}</span>
        </div>
        {order.discountAmount > 0 && (
          <div className="space-y-0.5">
            <div className="flex justify-between gap-2">
              <span>
                Giảm giá
                {order.discountType === 'PERCENT' && order.discountValue !== null
                  ? ` (${order.discountValue}%)`
                  : ''}
              </span>
              <span>-{formatVnd(order.discountAmount)}</span>
            </div>
            {order.discountReason && (
              <div className="text-[11px] pl-2 italic">
                Lý do:{' '}
                {[...order.discountReason].length > 60
                  ? `${[...order.discountReason].slice(0, 60).join('')}…`
                  : order.discountReason}
              </div>
            )}
          </div>
        )}
        <div className="flex justify-between gap-2 text-[15px] font-bold pt-1">
          <span>TỔNG CỘNG</span>
          <span>{formatVnd(order.total)}</span>
        </div>
      </div>

      {/* Payments */}
      <div className="py-2 border-b border-dashed border-black space-y-1 tabular-nums text-[11.5px]">
        {order.payments.length === 0 ? (
          <div className="flex justify-between gap-2">
            <span>Thanh toán</span>
            <span>0 đ</span>
          </div>
        ) : (
          order.payments.map((p, idx) => (
            <div key={`${p.method}-${idx}`} className="space-y-0.5">
              <div className="flex justify-between gap-2 font-semibold">
                <span>
                  {PAYMENT_METHOD_LABELS[p.method]}
                  {p.method === 'CARD' && p.reference ? ` (Mã: ${p.reference})` : ''}
                </span>
                <span>{formatVnd(p.amount)}</span>
              </div>
              {p.method === 'CASH' && p.receivedAmount !== null && (
                <>
                  <div className="flex justify-between gap-2 pl-2 text-[11px]">
                    <span>Khách đưa</span>
                    <span>{formatVnd(p.receivedAmount)}</span>
                  </div>
                  {p.changeAmount > 0 && (
                    <div className="flex justify-between gap-2 pl-2 text-[11.5px] font-bold">
                      <span>Tiền thối</span>
                      <span>{formatVnd(p.changeAmount)}</span>
                    </div>
                  )}
                </>
              )}
            </div>
          ))
        )}
      </div>

      {/* Footer */}
      <div className="pt-2.5 text-center text-[11.5px] font-semibold">
        Cảm ơn quý khách và hẹn gặp lại!
      </div>
    </article>
  );
}

export function ReceiptPreviewModal({
  order,
  store,
  isReprint = false,
  onClose,
}: {
  order: OrderDto;
  store: StoreDto | null;
  isReprint?: boolean;
  onClose: () => void;
}) {
  const [printing, setPrinting] = useState(false);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const printBtnRef = useRef<HTMLButtonElement | null>(null);

  // DEC-031 & BUG-031: focus Print button on open so pressing Enter prints immediately, trap Tab inside dialog.
  useModalFocus(dialogRef, { initialFocusRef: printBtnRef });

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const handlePrint = () => {
    if (printing) return;
    setPrinting(true);
    try {
      window.print();
    } finally {
      window.setTimeout(() => setPrinting(false), 500);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 pos-no-print"
      style={{ backgroundColor: 'var(--color-overlay)' }}
      role="dialog"
      aria-modal="true"
      aria-label={`Xem trước hóa đơn ${order.code}`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        className="w-full sm:max-w-[360px] max-h-[92vh] flex flex-col rounded-t-2xl sm:rounded-2xl border overflow-hidden"
        style={{
          backgroundColor: 'var(--color-surface-card)',
          borderColor: 'var(--color-border-strong)',
          boxShadow: 'var(--shadow-modal)',
        }}
      >
        <div
          className="px-4 py-3.5 border-b flex items-center justify-between gap-2 shrink-0"
          style={{ borderColor: 'var(--color-border-subtle)' }}
        >
          <h2 className="text-[16px] font-bold">Hóa đơn 80mm</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng xem trước hóa đơn"
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl border text-[18px] font-bold cursor-pointer"
            style={{ borderColor: 'var(--color-border-strong)' }}
          >
            ×
          </button>
        </div>

        <div
          className="p-4 overflow-y-auto flex-1 flex justify-center"
          style={{ backgroundColor: 'var(--color-surface-subtle)' }}
        >
          <div className="shadow-sm border border-neutral-300 bg-white">
            <Receipt80mmSheet order={order} store={store} isReprint={isReprint} />
          </div>
        </div>

        <div
          className="px-4 py-3 border-t flex items-center justify-end gap-2 shrink-0"
          style={{
            backgroundColor: 'var(--color-surface-card)',
            borderColor: 'var(--color-border-subtle)',
          }}
        >
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-4 rounded-xl border text-[14px] font-semibold cursor-pointer"
            style={{
              backgroundColor: 'var(--color-surface-subtle)',
              borderColor: 'var(--color-border-strong)',
            }}
          >
            Đóng
          </button>
          <button
            ref={printBtnRef}
            type="button"
            disabled={printing}
            onClick={handlePrint}
            className="min-h-[44px] px-5 rounded-xl text-[14px] font-bold cursor-pointer disabled:opacity-60"
            style={{
              backgroundColor: 'var(--color-brand-primary)',
              color: 'var(--color-brand-primary-fg)',
            }}
          >
            {printing ? 'Đang mở in...' : 'In hóa đơn 80mm'}
          </button>
        </div>
      </div>
    </div>
  );
}
