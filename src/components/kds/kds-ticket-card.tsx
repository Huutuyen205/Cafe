'use client';

import { memo } from 'react';
import {
  formatShortOrderCode,
  getLatestVoidedAtIso,
  getNextItemAction,
  getTicketBatchAction,
  ticketKey,
  type KdsAdvanceKind,
  type KdsUrgencyLevel,
} from '@/modules/kds/client-policy';
import type { KdsItem, KdsTicket } from '@/modules/kds/schemas';
import {
  useKdsElapsedText,
  useKdsTicketUrgency,
  useKdsVoidRemainingText,
} from './kds-clock';

interface KdsTicketCardProps {
  ticket: KdsTicket;
  clockOffsetMs: number;
  isNew: boolean;
  busyKeys: ReadonlySet<string>;
  cooldownKeys: ReadonlySet<string>;
  /** Server unreachable: lock every action until the queue loads again (BUG-074). */
  offline: boolean;
  onAdvanceItems: (
    ticketKey: string,
    kind: KdsAdvanceKind,
    itemIds: string[],
    nextStatus: 'IN_PROGRESS' | 'DONE',
    lockKey: string,
  ) => void | Promise<void>;
}

const URGENCY_META: Record<
  KdsUrgencyLevel,
  {
    badgeLabel: string;
    headerBg: string;
    headerText: string;
    borderColor: string;
    timerBg: string;
    timerText: string;
  }
> = {
  normal: {
    badgeLabel: 'Đang chờ',
    headerBg: 'var(--color-kds-surface-header)',
    headerText: 'var(--color-kds-text-primary)',
    borderColor: 'var(--color-kds-border-subtle)',
    timerBg: 'var(--color-kds-bg-canvas)',
    timerText: 'var(--color-kds-text-primary)',
  },
  warning: {
    badgeLabel: '⚠ Chờ ≥ 5p',
    headerBg: 'var(--color-kds-warning-bg)',
    headerText: '#161210',
    borderColor: 'var(--color-kds-warning-bg)',
    timerBg: 'rgba(22, 18, 16, 0.16)',
    timerText: '#161210',
  },
  danger: {
    badgeLabel: '⛔ Trễ ≥ 10p',
    headerBg: 'var(--color-kds-danger-bg)',
    headerText: '#FFFFFF',
    borderColor: 'var(--color-kds-danger-bg)',
    timerBg: 'rgba(22, 18, 16, 0.28)',
    timerText: '#FFFFFF',
  },
};

const KdsElapsedClock = memo(function KdsElapsedClock({
  sentAt,
  clockOffsetMs,
}: {
  sentAt: string;
  clockOffsetMs: number;
}) {
  const elapsedText = useKdsElapsedText(sentAt, clockOffsetMs);
  return <span className="text-[18px] font-extrabold tabular-nums leading-none">{elapsedText}</span>;
});

const KdsVoidRemainingClock = memo(function KdsVoidRemainingClock({
  voidedAt,
  clockOffsetMs,
}: {
  voidedAt: string;
  clockOffsetMs: number;
}) {
  const remainingText = useKdsVoidRemainingText(voidedAt, clockOffsetMs);
  return (
    <span data-void-countdown="true" className="text-[18px] font-extrabold tabular-nums leading-none">
      {remainingText}
    </span>
  );
});

function KdsItemRow({
  item,
  disabled,
  submitting,
  onAdvance,
}: {
  item: KdsItem;
  disabled: boolean;
  submitting: boolean;
  onAdvance: (itemId: string, nextStatus: 'IN_PROGRESS' | 'DONE') => void;
}) {
  const isVoided = item.status === 'VOIDED';
  const isDone = item.status === 'DONE';
  const action = getNextItemAction(item.status);

  if (isVoided) {
    return (
      <li
        data-item-id={item.id}
        data-item-status="VOIDED"
        className="rounded-xl border p-3 space-y-2"
        style={{
          backgroundColor: 'var(--color-kds-void-bg)',
          borderColor: 'var(--color-kds-void-border)',
        }}
      >
        {/* BUG-064: Put void badge on its own dedicated line so item name/modifiers/note get full card width at 1024x768 */}
        <div className="min-w-0">
          <div className="flex items-baseline gap-2 flex-wrap line-through opacity-90">
            <span className="text-[20px] font-extrabold tabular-nums">×{item.quantity}</span>
            <span className="text-[17px] font-bold leading-snug">
              {item.name}
              {item.sizeName ? ` (${item.sizeName})` : ''}
            </span>
          </div>
          {item.modifiers.length > 0 && (
            <p
              className="text-[14px] font-semibold line-through opacity-80 mt-0.5"
              style={{ color: 'var(--color-kds-text-secondary)' }}
            >
              + {item.modifiers.join(', + ')}
            </p>
          )}
          {item.note && (
            <p
              className="text-[14px] font-semibold line-through opacity-80 mt-0.5"
              style={{ color: 'var(--color-kds-text-secondary)' }}
            >
              Ghi chú: {item.note}
            </p>
          )}
        </div>
        <div>
          <span
            className="kds-void-pulse inline-flex items-center rounded-full px-2.5 py-1 text-[12px] font-extrabold tracking-wide uppercase"
            style={{ backgroundColor: 'var(--color-kds-danger-bg)', color: '#FFFFFF' }}
          >
            ✕ ĐÃ HỦY — KHÔNG PHA
          </span>
        </div>
      </li>
    );
  }

  return (
    <li
      data-item-id={item.id}
      data-item-status={item.status}
      className={`rounded-xl border p-3 flex items-center justify-between gap-2.5 min-h-[56px] ${
        isDone ? 'opacity-65' : ''
      }`}
      style={{
        backgroundColor: isDone ? 'var(--color-kds-bg-canvas)' : 'var(--color-kds-surface-header)',
        borderColor:
          item.status === 'IN_PROGRESS'
            ? 'var(--color-kds-accent-amber)'
            : 'var(--color-kds-border-subtle)',
      }}
    >
      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex items-baseline gap-2 flex-wrap">
          <span
            className="text-[22px] font-extrabold tabular-nums leading-none"
            style={{ color: 'var(--color-kds-accent-amber)' }}
          >
            ×{item.quantity}
          </span>
          <span className="text-[17px] font-bold leading-snug">
            {item.name}
            {item.sizeName ? ` (${item.sizeName})` : ''}
          </span>
        </div>

        {item.modifiers.length > 0 && (
          <p
            className="text-[14px] font-semibold leading-snug"
            style={{ color: '#FCD34D' }}
          >
            + {item.modifiers.join(', + ')}
          </p>
        )}

        {item.note && (
          <p
            className="rounded-lg border px-2.5 py-1 text-[14px] font-semibold leading-snug"
            style={{
              backgroundColor: 'var(--color-kds-note-bg)',
              borderColor: 'var(--color-kds-note-border)',
              color: '#FDE68A',
            }}
          >
            Ghi chú: {item.note}
          </p>
        )}

        <div className="text-[12px] font-semibold" style={{ color: 'var(--color-kds-text-secondary)' }}>
          {item.status === 'QUEUED'
            ? 'Chờ pha'
            : item.status === 'IN_PROGRESS'
              ? 'Đang pha'
              : 'Đã hoàn thành'}
        </div>
      </div>

      <div className="shrink-0">
        {action ? (
          <button
            type="button"
            disabled={disabled}
            onClick={() => onAdvance(item.id, action.nextStatus)}
            className="min-h-[48px] min-w-[100px] px-3.5 rounded-xl text-[14px] font-extrabold cursor-pointer transition-opacity disabled:opacity-50 disabled:cursor-not-allowed"
            style={
              action.nextStatus === 'IN_PROGRESS'
                ? {
                    backgroundColor: 'var(--color-kds-accent-amber)',
                    color: '#161210',
                  }
                : {
                    backgroundColor: 'var(--color-kds-success-bg)',
                    color: '#FFFFFF',
                  }
            }
          >
            {submitting ? 'Đang gửi...' : action.label}
          </button>
        ) : (
          <span
            className="inline-flex items-center justify-center min-h-[44px] px-3 rounded-xl text-[13px] font-bold"
            style={{
              backgroundColor: 'var(--color-kds-success-subtle)',
              color: '#86EFAC',
            }}
          >
            ✓ Xong
          </span>
        )}
      </div>
    </li>
  );
}

export const KdsTicketCard = memo(function KdsTicketCard({
  ticket,
  clockOffsetMs,
  isNew,
  busyKeys,
  cooldownKeys,
  offline,
  onAdvanceItems,
}: KdsTicketCardProps) {
  const key = ticketKey(ticket);
  const urgency = useKdsTicketUrgency(ticket.sentAt, clockOffsetMs);
  const styleMeta = URGENCY_META[urgency];
  const batchAction = getTicketBatchAction(ticket.items);

  const ticketLockKey = `ticket:${key}`;
  const isTicketBusy = busyKeys.has(ticketLockKey);
  const isTicketCooling = cooldownKeys.has(ticketLockKey);
  const hasBusyItem = ticket.items.some((item) => busyKeys.has(`item:${item.id}`));
  const hasCoolingItem = ticket.items.some((item) => cooldownKeys.has(`item:${item.id}`));
  const isVoidOnly = ticket.items.every((item) => item.status === 'VOIDED');
  const latestVoidedAt = isVoidOnly ? getLatestVoidedAtIso(ticket.items) : null;

  return (
    <article
      data-ticket-key={key}
      data-order-code={ticket.orderCode}
      data-urgency={urgency}
      className={`rounded-2xl border-2 flex flex-col overflow-hidden ${
        isNew ? 'kds-ticket-arrive' : ''
      }`}
      style={{
        backgroundColor: 'var(--color-kds-surface-card)',
        borderColor: isVoidOnly ? 'var(--color-kds-void-border)' : styleMeta.borderColor,
      }}
    >
      {/* Ticket Header */}
      <header
        className="px-3.5 py-3 flex items-start justify-between gap-2 border-b"
        style={{
          backgroundColor: isVoidOnly ? 'var(--color-kds-void-bg)' : styleMeta.headerBg,
          color: isVoidOnly ? '#FFFFFF' : styleMeta.headerText,
          borderColor: 'var(--color-kds-border-subtle)',
        }}
      >
        <div className="min-w-0 space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            {ticket.serviceType === 'TAKEAWAY' ? (
              <span
                className="rounded-lg px-2.5 py-0.5 text-[15px] font-extrabold tracking-wide uppercase"
                style={{ backgroundColor: '#161210', color: '#FCD34D' }}
              >
                MANG ĐI
              </span>
            ) : (
              <h2 className="text-[20px] font-extrabold leading-tight truncate">
                Bàn {ticket.tableName ?? '—'}
              </h2>
            )}
            {ticket.batchNo > 1 && (
              <span
                className="rounded-full px-2.5 py-0.5 text-[12px] font-extrabold"
                style={{ backgroundColor: 'rgba(22, 18, 16, 0.35)', color: '#FFFFFF' }}
              >
                Lượt {ticket.batchNo}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2 text-[13px] font-mono font-semibold opacity-90">
            <span>{formatShortOrderCode(ticket.orderCode)}</span>
            <span className="truncate text-[12px] opacity-80">{ticket.orderCode}</span>
          </div>
        </div>

        <div
          className="shrink-0 rounded-xl px-2.5 py-1.5 text-right flex flex-col items-end gap-0.5"
          style={{
            backgroundColor: isVoidOnly ? 'rgba(22, 18, 16, 0.35)' : styleMeta.timerBg,
            color: isVoidOnly ? '#FFFFFF' : styleMeta.timerText,
          }}
        >
          <span className="text-[11px] font-extrabold uppercase tracking-wide leading-none">
            {isVoidOnly
              ? latestVoidedAt
                ? '✕ Phiếu hủy · Tự ẩn sau'
                : '✕ Phiếu hủy'
              : styleMeta.badgeLabel}
          </span>
          {isVoidOnly && latestVoidedAt ? (
            <KdsVoidRemainingClock voidedAt={latestVoidedAt} clockOffsetMs={clockOffsetMs} />
          ) : (
            <KdsElapsedClock sentAt={ticket.sentAt} clockOffsetMs={clockOffsetMs} />
          )}
        </div>
      </header>

      {/* Ticket Items */}
      <ul className="p-3 space-y-2.5 flex-1">
        {ticket.items.map((item) => {
          const itemLockKey = `item:${item.id}`;
          const itemSubmitting = busyKeys.has(itemLockKey);
          const itemCooling = cooldownKeys.has(itemLockKey);
          return (
            <KdsItemRow
              key={item.id}
              item={item}
              disabled={offline || isTicketBusy || isTicketCooling || itemSubmitting || itemCooling}
              submitting={itemSubmitting}
              onAdvance={(itemId, nextStatus) =>
                onAdvanceItems(key, 'item', [itemId], nextStatus, itemLockKey)
              }
            />
          );
        })}
      </ul>

      {/* Ticket Footer: One-tap batch action */}
      {batchAction && (
        <footer
          className="px-3 pb-3 pt-1"
          style={{ backgroundColor: 'var(--color-kds-surface-card)' }}
        >
          <button
            type="button"
            disabled={offline || isTicketBusy || isTicketCooling || hasBusyItem || hasCoolingItem}
            onClick={() =>
              onAdvanceItems(key, 'ticket', batchAction.itemIds, batchAction.nextStatus, ticketLockKey)
            }
            className="w-full min-h-[48px] px-4 rounded-xl text-[15px] font-extrabold cursor-pointer transition-opacity disabled:opacity-50 disabled:cursor-not-allowed"
            style={
              batchAction.nextStatus === 'IN_PROGRESS'
                ? {
                    backgroundColor: 'var(--color-kds-accent-amber)',
                    color: '#161210',
                  }
                : {
                    backgroundColor: 'var(--color-kds-success-bg)',
                    color: '#FFFFFF',
                  }
            }
          >
            {isTicketBusy ? 'Đang cập nhật cả phiếu...' : batchAction.label}
          </button>
        </footer>
      )}
    </article>
  );
});
