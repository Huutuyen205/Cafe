import { Prisma } from '@/generated/prisma/client';
import { ensureEmpty, lockSeating } from '@/modules/floor/service';
import { AppError } from '@/server/errors';

type Tx = Prisma.TransactionClient;

export async function previewOpen(tx: Tx, id: string) {
  const order = await tx.order.findUniqueOrThrow({ where: { id } });
  if (order.status !== 'SUBMITTED') throw new AppError(409, 'ORDER_NOT_OPEN', 'Đơn không còn mở.');
  return order;
}

export async function lockOrders(tx: Tx, id: string, version: number, destination?: string,
  other?: { targetOrderId: string; targetVersion: number }) {
  const ids = other ? [id, other.targetOrderId] : [id];
  const before = await Promise.all(ids.map(key => previewOpen(tx, key)));
  const tables = before.map(o => o.tableId!);
  if (destination) tables.push(destination);
  const table = await lockSeating(tx, tables, destination);
  await tx.$queryRaw`SELECT id FROM orders WHERE id IN (${Prisma.join(ids)}) ORDER BY id FOR UPDATE`;
  const rows = await Promise.all(ids.map(key => previewOpen(tx, key)));
  if (rows.some((o, i) => o.tableId !== before[i]!.tableId || o.version !== (i ? other?.targetVersion : version)))
    throw new AppError(409, 'ORDER_VERSION_CONFLICT', 'Đơn đã thay đổi. Vui lòng tải lại.');
  if (destination) await ensureEmpty(tx, destination);
  return { order: rows[0]!, target: rows[1], table };
}

export async function lockLines(tx: Tx, orderId: string) {
  await tx.$queryRaw`SELECT id FROM order_items WHERE order_id=${orderId} ORDER BY id FOR UPDATE`;
  return tx.orderItem.findMany({ where: { orderId }, orderBy: [{ batchNo: 'asc' }, { id: 'asc' }],
    include: { orderItemModifierOrderItemIdRows: { orderBy: { id: 'asc' } } } });
}
