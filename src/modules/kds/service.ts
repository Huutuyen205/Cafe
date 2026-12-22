import { createHash } from 'node:crypto';
import { Prisma } from '@/generated/prisma/client';
import { getDb } from '@/server/db';
import { AppError } from '@/server/errors';
import { publish } from '@/server/events';
import type { AuthenticatedContext as Auth } from '@/server/session';
import { lockStaff } from '@/server/staff';
import type { AckInput, KdsItem, KdsQueueDto, KdsTicket, ProgressInput } from './schemas';

type Tx = Prisma.TransactionClient;
type Row = Omit<KdsItem, 'voidedAt'> & Omit<KdsTicket, 'items' | 'sentAt'> & { sentAt: Date; voidedAt: Date | null };
export const VOID_VISIBLE_MS = 10 * 60 * 1000;

export async function queue(since?: string, now = new Date()): Promise<KdsQueueDto> {
  const cutoff = new Date(now.getTime() - VOID_VISIBLE_MS).toISOString();
  // One statement reads one snapshot, so a concurrent split or merge cannot lose or repeat a ticket.
  // A voided line stays with its own order, including a MERGED source (DEC-036). No money is selected.
  const rows = await getDb().$queryRaw<Row[]>`
    WITH recent AS (SELECT id, order_id, batch_no FROM order_items
      WHERE status = 'VOIDED' AND voided_at > (${cutoff}::timestamptz AT TIME ZONE 'UTC')),
    live AS (SELECT order_id, batch_no FROM order_items WHERE status IN ('QUEUED', 'IN_PROGRESS')
      UNION SELECT order_id, batch_no FROM recent)
    SELECT i.order_id AS "orderId", o.code AS "orderCode", i.batch_no AS "batchNo",
      o.service_type::text AS "serviceType", o.table_name AS "tableName", min(i.sent_at) OVER (PARTITION BY i.order_id, i.batch_no) AS "sentAt",
      i.id, i.name, i.size_name AS "sizeName", i.quantity, i.note, i.status::text AS status, i.voided_at AS "voidedAt",
      (i.kds_ack_at IS NOT NULL OR i.status = 'VOIDED') AS acked,
      ARRAY(SELECT m.name FROM order_item_modifiers m WHERE m.order_item_id = i.id ORDER BY m.id) AS modifiers
    FROM live JOIN order_items i USING (order_id, batch_no) JOIN orders o ON o.id = i.order_id
    WHERE i.status <> 'VOIDED' OR i.id IN (SELECT id FROM recent)
    ORDER BY "sentAt", i.order_id, i.batch_no, i.id`;
  const tickets: KdsTicket[] = [];
  for (const { orderId, orderCode, batchNo, serviceType, tableName, sentAt, voidedAt, ...item } of rows) {
    let ticket = tickets.at(-1);
    if (ticket?.orderId !== orderId || ticket.batchNo !== batchNo) {
      ticket = { orderId, orderCode, batchNo, serviceType, tableName, sentAt: sentAt.toISOString(), items: [] };
      tickets.push(ticket);
    }
    ticket.items.push({ ...item, voidedAt: voidedAt?.toISOString() ?? null });
  }
  const cursor = createHash('sha256').update(JSON.stringify(tickets)).digest('hex');
  const changed = cursor !== since;
  return { changed, cursor, serverTime: now.toISOString(), tickets: changed ? tickets : [] };
}

// Lines only, by id. Order commands take the order first and then its lines, so neither side can deadlock.
function lockItems(tx: Tx, ids: string[]) {
  return tx.$queryRaw<{ id: string; status: string; sentAt: Date; startedAt: Date | null }[]>`
    SELECT id, status::text AS status, sent_at AS "sentAt", started_at AS "startedAt"
    FROM order_items WHERE id IN (${Prisma.join(ids)}) ORDER BY id FOR UPDATE`;
}

// Never earlier than the previous milestone, even if the clock moved back.
const after = (times: (Date | null)[]) => new Date(Math.max(Date.now(), ...times.map(t => t?.getTime() ?? 0)));

export async function progress(auth: Auth, { itemIds, status }: ProgressInput) {
  await getDb().$transaction(async tx => {
    await lockStaff(tx, auth, true);
    const rows = await lockItems(tx, itemIds);
    if (rows.length !== itemIds.length) throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy món cần đổi trạng thái.');
    const starting = status === 'IN_PROGRESS';
    if (rows.some(r => r.status !== (starting ? 'QUEUED' : 'IN_PROGRESS')))
      throw new AppError(409, 'INVALID_TRANSITION', 'Trạng thái món đã thay đổi. Vui lòng xem lại hàng đợi.');
    const at = after(rows.map(r => starting ? r.sentAt : r.startedAt));
    await tx.orderItem.updateMany({ where: { id: { in: itemIds } },
      data: { status, ...(starting ? { startedAt: at } : { doneAt: at }) } });
  });
  publish('kds.changed');
  publish('order.changed');
  return { body: { items: itemIds.map(id => ({ id, status })) }, status: 200 };
}

export async function acknowledge(auth: Auth, { itemIds }: AckInput) {
  const count = await getDb().$transaction(async tx => {
    await lockStaff(tx, auth, true);
    const rows = await lockItems(tx, itemIds);
    const result = await tx.orderItem.updateMany({
      where: { id: { in: itemIds }, kdsAckAt: null, status: { not: 'VOIDED' } },
      data: { kdsAckAt: after(rows.map(r => r.sentAt)) },
    });
    return result.count;
  });
  // Nothing visible changed, so screens are not asked to reload.
  return { body: { acked: count }, status: 200 };
}
