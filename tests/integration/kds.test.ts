import { expect, it, vi } from 'vitest';
import type { KdsQueueDto } from '@/modules/kds/schemas';
import { queue } from '@/modules/kds/service';
import { subscribe } from '@/server/events';
import { call, cash, db, draft, items, json, key, tables } from './pos';
import { pinFor, reason, reduction, sale } from './edits';

const fetchQueue = (since?: string): Promise<KdsQueueDto> =>
  json(call('queue', {}, '', 'B', since === undefined ? '' : '?since=' + since));
const step = (itemIds: string[], status: string, code = 200, user = 'B') =>
  json(call('progress', { itemIds, status }, '', user), code);
const of = (q: KdsQueueDto, orderId: string) => q.tickets.filter(t => t.orderId === orderId);
const ids = (rows: { id: string }[]) => rows.map(r => r.id);

it('TC-029 FIFO theo lượt gọi, đơn đã thu vẫn pha, không lộ tiền', async () => {
  const first = await sale(0);
  const second = (await json(call('create', { ...draft(), tableId: undefined, serviceType: 'TAKEAWAY',
    paymentMode: 'PAY_FIRST', payments: [cash()], items: [{ ...items[0]!, note: 'Ít ngọt' }, ...items.slice(1)] }), 201)).order;
  await json(call('add', { ...key(), version: 1, items: [items[1]] }, first.id));
  const q = await fetchQueue();
  expect(q.tickets.map(t => [t.orderId, t.batchNo])).toEqual([[first.id, 1], [second.id, 1], [first.id, 2]]);
  expect(q.tickets[1]).toMatchObject({ orderCode: second.code, serviceType: 'TAKEAWAY', tableName: null });
  expect(q.tickets[1]!.items[0]).toEqual({ id: second.items[0].id, name: 'Cà phê sữa', sizeName: 'L',
    modifiers: ['Trân châu'], quantity: 2, note: 'Ít ngọt', status: 'QUEUED', voidedAt: null, acked: false });
  const sent = await db.orderItem.findUniqueOrThrow({ where: { id: second.items[0].id } });
  expect(q.tickets[1]!.sentAt).toBe(sent.sentAt.toISOString());
  expect(JSON.stringify(q)).not.toMatch(/price|total|amount|payment|discount/i);
  await step(ids(second.items), 'IN_PROGRESS');
  await step(ids(second.items), 'DONE');
  expect(of(await fetchQueue(), second.id)).toEqual([]);
  expect((await json(call('detail', {}, second.id))).order.items.map((i: { status: string }) => i.status))
    .toEqual(['DONE', 'DONE', 'DONE']);
});

it('TC-030 chỉ đi tới, tất cả hoặc không gì, đúng quyền', async () => {
  const { id, items: lines } = await sale(1);
  const all = ids(lines);
  expect((await step([all[0]!], 'DONE', 409)).error.code).toBe('INVALID_TRANSITION');
  await step([all[0]!], 'IN_PROGRESS');
  await step(all, 'IN_PROGRESS', 409);
  await step([all[0]!, 'khong-co'], 'DONE', 404);
  expect((await db.orderItem.findMany({ where: { orderId: id }, orderBy: { id: 'asc' } })).map(l => l.status))
    .toEqual(['IN_PROGRESS', 'QUEUED', 'QUEUED']);
  await step([all[0]!], 'DONE');
  await step([all[0]!], 'IN_PROGRESS', 409);
  await step([all[0]!], 'DONE', 409);
  for (const body of [{ itemIds: [], status: 'DONE' }, { itemIds: [all[1], all[1]], status: 'IN_PROGRESS' },
    { itemIds: [all[1]], status: 'VOIDED' }, { itemIds: Array.from({ length: 51 }, (_, i) => 'x' + i), status: 'DONE' }])
    await json(call('progress', body, '', 'B'), 400);
  const row = await db.orderItem.findUniqueOrThrow({ where: { id: all[0] } });
  expect(row.startedAt! >= row.sentAt && row.doneAt! >= row.startedAt!).toBe(true);
  expect((await db.order.findUniqueOrThrow({ where: { id } })).version).toBe(1);
  for (const [route, body] of [['queue', {}], ['progress', { itemIds: [all[1]], status: 'IN_PROGRESS' }],
    ['ack', { itemIds: [all[1]] }]] as const) {
    await json(call(route, body, '', 'C'), 403);
    await json(call(route, body, '', ''), 401);
  }
  await step([all[1]!], 'IN_PROGRESS', 200, 'M');
});

it('TC-030 hai màn hình cùng chạm chỉ một bên thắng', async () => {
  const { items: lines } = await sale(2);
  const results = await Promise.all([1, 2, 3, 4].map(() =>
    call('progress', { itemIds: ids(lines).toReversed(), status: 'IN_PROGRESS' }, '', 'B')));
  expect(results.map(r => r.status).toSorted()).toEqual([200, 409, 409, 409]);
});

it('TC-032 món hủy hiện đủ 10 phút kể cả phiếu cuối, không hồi sinh', async () => {
  const { id, items: lines } = await sale(3, [items[0]!]);
  const line = lines[0]!.id;
  await step([line], 'IN_PROGRESS');
  const approval = await pinFor('M');
  const [done, cancelled] = await Promise.all([call('progress', { itemIds: [line], status: 'DONE' }, '', 'B'),
    call('voidItem', { ...key(), version: 1, reason, approval }, id, 'C', '', line)]);
  expect([200, 409]).toContain(done.status);
  expect(cancelled.status).toBe(200);
  await step([line], 'DONE', 409);
  const { voidedAt } = await db.orderItem.findUniqueOrThrow({ where: { id: line } });
  const at = (ms: number) => queue(undefined, new Date(voidedAt!.getTime() + ms));
  const shown = of(await at(599_000), id);
  expect(shown).toHaveLength(1);
  expect(shown[0]!.items).toMatchObject([{ id: line, status: 'VOIDED', voidedAt: voidedAt!.toISOString(), acked: true }]);
  expect(of(await at(600_000), id)).toEqual([]);
  const visible = await at(599_000);
  expect((await queue(visible.cursor, new Date(voidedAt!.getTime() + 600_000))).changed).toBe(true);
});

it('TC-032 gộp giữ món hủy ở đơn nguồn, tách không tạo lượt pha mới', async () => {
  const { id, items: lines } = await sale(4);
  const target = await sale(5);
  await json(call('ack', { itemIds: ids(lines) }, '', 'B'));
  await step([lines[0]!.id], 'IN_PROGRESS');
  await json(call('voidItem', { ...key(), version: 1, reason }, id, 'M', '', lines[2]!.id));
  await json(call('merge', { ...key(), version: 2, targetVersion: 1, targetOrderId: target.id }, id));
  let q = await fetchQueue();
  expect(of(q, id).flatMap(t => t.items.map(i => [i.id, i.status]))).toEqual([[lines[2]!.id, 'VOIDED']]);
  expect(of(q, target.id).map(t => t.batchNo).toSorted()).toEqual([1, 2]);
  expect(of(q, target.id).find(t => t.batchNo === 2)!.items).toMatchObject([
    { id: lines[0]!.id, status: 'IN_PROGRESS', acked: true }, { id: lines[1]!.id, status: 'QUEUED', acked: true }]);
  const { newOrder } = await json(call('split', { ...key(), version: 2, tableId: tables[6]!.id,
    items: [{ orderItemId: lines[0]!.id, quantity: 1 }] }, target.id));
  q = await fetchQueue();
  expect(of(q, newOrder.id)[0]).toMatchObject({ batchNo: 2, tableName: newOrder.tableName,
    items: [{ status: 'IN_PROGRESS', quantity: 1, acked: true, modifiers: ['Trân châu'] }] });
  expect(q.tickets.flatMap(t => ids(t.items))).toHaveLength(new Set(q.tickets.flatMap(t => ids(t.items))).size);
});

it('TC-034 con trỏ không đổi trả mảng rỗng, con trỏ cũ trả đủ', async () => {
  const before = await fetchQueue();
  expect(await fetchQueue(before.cursor)).toMatchObject({ changed: false, cursor: before.cursor, tickets: [] });
  const { id, items: lines } = await sale(7);
  const after = await fetchQueue(before.cursor);
  expect(after.changed).toBe(true);
  expect(of(after, id)).toHaveLength(1);
  expect(after.tickets).toHaveLength(before.tickets.length + 1);
  await step([lines[0]!.id], 'IN_PROGRESS');
  expect((await fetchQueue(after.cursor)).changed).toBe(true);
  await json(call('queue', {}, '', 'B', '?since=' + 'a'.repeat(101)), 400);
  await json(call('queue', {}, '', 'B', '?khac=1'), 400);
});

it('TC-035 ACK đồng thời và gửi muộn chỉ giữ lần đầu, bỏ qua món hủy của đơn đã thu', async () => {
  const { id, items: lines } = await sale(8);
  const all = ids(lines);
  const acks = await Promise.all([all, all.toReversed(), all].map(itemIds => json(call('ack', { itemIds }, '', 'B'))));
  expect(acks.reduce((sum, r) => sum + r.acked, 0)).toBe(3);
  const read = () => db.orderItem.findMany({ where: { orderId: id }, orderBy: { id: 'asc' } });
  const first = await read();
  expect(first.every(l => l.kdsAckAt! >= l.sentAt)).toBe(true);
  expect(await json(call('ack', { itemIds: all }, '', 'O'))).toEqual({ acked: 0 });
  expect((await read()).map(l => l.kdsAckAt)).toEqual(first.map(l => l.kdsAckAt));

  const other = await sale(9);
  await json(call('voidItem', { ...key(), version: 1, reason }, other.id, 'M', '', other.items[2]!.id));
  await json(call('pay', { ...key(), version: 2, payments: [cash(100000)] }, other.id));
  expect(await json(call('ack', { itemIds: ids(other.items) }, '', 'B'))).toEqual({ acked: 2 });
});

it('Pha chế đua với hủy, gộp và giảm giá không khóa chéo', async () => {
  const source = await sale(10);
  const target = await sale(11);
  const all = ids([...source.items, ...target.items]);
  const results = await Promise.all([
    call('progress', { itemIds: all.toReversed(), status: 'IN_PROGRESS' }, '', 'B'),
    call('ack', { itemIds: all }, '', 'B'),
    call('merge', { ...key(), version: 1, targetVersion: 1, targetOrderId: target.id }, source.id),
    call('discount', reduction(), target.id, 'M'),
    call('voidItem', { ...key(), version: 1, reason }, source.id, 'M', '', source.items[0]!.id),
    call('ack', { itemIds: all.toReversed() }, '', 'B'),
  ]);
  for (const r of results) expect([200, 409]).toContain(r.status);
  const seen = (await fetchQueue()).tickets.flatMap(t => ids(t.items));
  for (const id of all) expect(seen.filter(s => s === id)).toHaveLength(1);
});

it('BUG-047 tách và thu tiền cùng lúc với pha chế giữ đúng tiến độ và tiền', async () => {
  for (let round = 0; round < 3; round++) {
    const { id, items: lines } = await sale(13 + round * 2);
    const all = ids(lines);
    const [progressed, acked, splitted] = await Promise.all([
      call('progress', { itemIds: all, status: 'IN_PROGRESS' }, '', 'B'),
      call('ack', { itemIds: all.toReversed() }, '', 'B'),
      call('split', { ...key(), version: 1, tableId: tables[14 + round * 2]!.id,
        items: [{ orderItemId: all[0], quantity: 1 }] }, id),
    ]);
    expect([progressed.status, acked.status, splitted.status]).toEqual([200, 200, 200]);
    const { order, newOrder } = await splitted.json();
    const kept = await db.orderItem.findUniqueOrThrow({ where: { id: all[0] } });
    const moved = await db.orderItem.findUniqueOrThrow({ where: { id: newOrder.items[0].id } });
    expect(kept).toMatchObject({ status: 'IN_PROGRESS', quantity: 1 });
    expect(moved).toMatchObject({ quantity: 1, originItemId: all[0], sentAt: kept.sentAt });
    // The new part copies the progress at the moment of the split, before or after the tap.
    expect(['QUEUED', 'IN_PROGRESS']).toContain(moved.status);
    expect(moved.startedAt).toEqual(moved.status === 'QUEUED' ? null : kept.startedAt);
    const [done, paid] = await Promise.all([
      call('progress', { itemIds: all, status: 'DONE' }, '', 'B'),
      call('pay', { ...key(), version: order.version, payments: [cash(order.total)] }, id),
    ]);
    expect([done.status, paid.status]).toEqual([200, 200]);
    const after = (await json(call('detail', {}, id))).order;
    expect(after).toMatchObject({ status: 'PAID', total: order.total });
    expect(after.items.map((i: { status: string }) => i.status)).toEqual(['DONE', 'DONE', 'DONE']);
  }
});

it('TC-033 chỉ phát sự kiện sau khi ghi thành công', async () => {
  const { items: lines } = await sale(12);
  const listener = vi.fn();
  const off = subscribe(listener);
  try {
    await step([lines[0]!.id], 'DONE', 409);
    await json(call('ack', { itemIds: [lines[0]!.id] }, '', 'B'));
    expect(listener).not.toHaveBeenCalled();
    await step([lines[0]!.id], 'IN_PROGRESS');
    expect(listener.mock.calls.flat().toSorted()).toEqual(['kds.changed', 'order.changed']);
    listener.mockClear();
    await json(call('stock', { available: false }, 'khong-co', 'B'), 404);
    expect(listener).not.toHaveBeenCalled();
    await json(call('stock', { available: false }, items[1]!.menuItemId, 'B'));
    expect(listener.mock.calls).toEqual([['catalog.changed']]);
    await json(call('stock', { available: true }, items[1]!.menuItemId, 'B'));
  } finally { off(); }
});
