import { setTimeout as delay } from 'node:timers/promises';
import { expect, it } from 'vitest';
import { call, cash, db, draft, items, json, key, payment, tables } from './pos';
import { reason, reduction, sale } from './edits';

async function race(a: Promise<Response>, b: Promise<Response>) {
  const responses = await Promise.all([a, b]);
  expect(responses.map(r => r.status).sort()).toEqual([200, 409]);
  return (await responses.find(r => r.ok)!.json()).order;
}
const merge = (id: string, targetOrderId: string, actor = 'C') =>
  call('merge', { ...key(), version: 1, targetOrderId, targetVersion: 1 }, id, actor);

it('TC-042 giảm đua thêm món, hủy đua thu tiền', async () => {
  const a = await sale(0);
  const b = await sale(1);
  const edited = await race(call('discount', reduction(), a.id, 'M'),
    call('add', { ...key(), version: 1, items }, a.id));
  expect([108000, 240000]).toContain(edited.total);
  const settled = await race(call('cancel', { ...key(), version: 1, reason }, b.id, 'M'), call('pay', payment(), b.id));
  expect(await db.payment.count({ where: { orderId: b.id } })).toBe(settled.status === 'PAID' ? 1 : 0);
});

it('TC-021, 042 hai đơn cùng chuyển vào một bàn', async () => {
  const a = await sale(2);
  const b = await sale(3);
  const tableId = tables[4]!.id;
  await race(call('transfer', { ...key(), version: 1, tableId }, a.id),
    call('transfer', { ...key(), version: 1, tableId }, b.id, 'C2'));
  expect(await db.order.count({ where: { tableId } })).toBe(1);
});

it('TC-023, 042 gộp chéo giữ lượt pha, không báo hủy', async () => {
  const a = await sale(5);
  const b = await sale(6);
  const startedAt = new Date();
  await db.orderItem.updateMany({ where: { orderId: { in: [a.id, b.id] } }, data: { status: 'IN_PROGRESS', startedAt } });
  const order = await race(merge(a.id, b.id), merge(b.id, a.id, 'C2'));
  expect(order.subtotal).toBe(240000);
  const source = order.id === a.id ? b.id : a.id;
  expect(await db.order.findUniqueOrThrow({ where: { id: source } })).toMatchObject({
    status: 'MERGED', mergedIntoOrderId: order.id, total: 0, voidedAt: null });
  for (const batchNo of [1, 2]) expect(await db.orderItem.count({ where: {
    orderId: order.id, batchNo, status: 'IN_PROGRESS', startedAt } })).toBe(3);
  expect((await json(merge(source, order.id), 409)).error.code).toBe('ORDER_NOT_OPEN');
});

it('TC-042 tách đua gộp không nhân đôi dòng', async () => {
  const a = await sale(7);
  const b = await sale(8);
  await race(merge(a.id, b.id), call('split', { ...key(), version: 1, tableId: tables[9]!.id,
    items: [{ orderItemId: a.items[0]!.id, quantity: 1 }] }, a.id, 'C2'));
  expect((await db.order.aggregate({ where: { tableId: { in: tables.slice(7, 10).map(t => t.id) } },
    _sum: { subtotal: true } }))._sum.subtotal).toBe(240000);
});

it('API-21 phải xét lại mức duyệt sau khi giá giảm trong lúc chờ khóa', async () => {
  const where = { code: 'BN01' };
  let pending: Promise<Response> | undefined;
  await db.$transaction(async tx => {
    await tx.menuItem.update({ where, data: { basePrice: 10000 } });
    pending = call('create', { ...draft(10), paymentMode: 'PAY_FIRST', payments: [cash(86000)],
      discount: reduction(24000, 'AMOUNT').discount }, '', 'M');
    const deadline = Date.now() + 3500;
    while (Date.now() < deadline) {
      const rows = await tx.$queryRaw<{ pid: number }[]>`SELECT pid FROM pg_locks
        WHERE NOT granted AND pg_backend_pid() = ANY(pg_blocking_pids(pid)) LIMIT 1`;
      if (rows.length) return;
      await delay(20);
    }
    throw new Error('Không thấy giao dịch chờ giá món.');
  });
  expect((await json(pending!, 403)).error.code).toBe('APPROVER_ROLE_INSUFFICIENT');
  expect(await db.order.count({ where: { tableId: tables[10]!.id } })).toBe(0);
  await db.menuItem.update({ where, data: { basePrice: 20000 } });
});

it('Từ chối giảm trên đơn 0 đồng và gộp vượt giới hạn, giữ nguyên hai đơn', async () => {
  const where = { code: 'BN01' };
  await db.menuItem.update({ where, data: { basePrice: 0 } });
  const zero = await sale(11, [items[2]!]);
  await json(call('discount', reduction(), zero.id, 'O'), 400);
  await db.menuItem.update({ where, data: { basePrice: 2147483647 } });
  const a = await sale(12, [items[2]!]);
  const b = await sale(13, [items[2]!]);
  await json(merge(a.id, b.id), 400);
  expect(await db.order.count({ where: { id: { in: [a.id, b.id] }, status: 'SUBMITTED', version: 1 } })).toBe(2);
  await db.menuItem.update({ where, data: { basePrice: 20000 } });
});
