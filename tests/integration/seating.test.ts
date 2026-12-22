import { expect, it } from 'vitest';
import { call, db, items, json, key, tables } from './pos';
import { balances, pinFor, reason, reduction, sale } from './edits';

it('TC-020 hủy dòng đang pha, hủy dòng cuối đã pha, giữ thông tin từng lần', async () => {
  const { id, items: lines } = await sale(0);
  const approval = await pinFor('M');
  const now = new Date();
  await db.orderItem.updateMany({ where: { orderId: id }, data: { status: 'IN_PROGRESS', startedAt: now } });
  await db.orderItem.update({ where: { id: lines[0]!.id }, data: { status: 'DONE', doneAt: now } });
  const cancel = (i: number, version: number, auth = true) =>
    call('voidItem', { ...key(), version, reason, approval: auth ? approval : undefined }, id, 'C', '', lines[i]!.id);
  await json(cancel(2, 1, false), 403);
  expect((await json(cancel(2, 1))).order.total).toBe(100000);
  await balances();
  expect((await json(cancel(2, 2), 409)).error.code).toBe('ITEM_ALREADY_VOIDED');
  await json(cancel(1, 2));
  await balances();
  expect((await json(cancel(0, 3))).order).toMatchObject({ status: 'VOIDED', total: 0 });
  expect((await json(call('floor'))).areas[0].tables[0].status).toBe('EMPTY');
  const row = await db.order.findUniqueOrThrow({ where: { id } });
  expect(row.voidApprovedBy).toBe(approval.approverId);
  expect(row.voidedBy).toBe(row.createdBy);
  const log = await db.auditLog.findFirstOrThrow({ where: { targetId: id, action: 'ORDER_VOID' } });
  expect(JSON.parse(log.detail).amount).toBe(70000);
  expect((await json(cancel(0, 4), 409)).error.code).toBe('ORDER_NOT_OPEN');
});

it('TC-020, 024 hủy đơn giữ lần hủy lẻ và giá trị trước hủy', async () => {
  const { id, items: lines } = await sale(1);
  await json(call('discount', reduction(), id, 'M'));
  await json(call('voidItem', { ...key(), version: 2, reason }, id, 'M', '', lines[2]!.id));
  const where = { id: lines[2]!.id };
  const before = await db.orderItem.findUniqueOrThrow({ where });
  expect(before.voidApprovedBy).toBe(before.voidedBy);
  await json(call('cancel', { ...key(), version: 3, reason }, id), 403);
  const result = await json(call('cancel', { ...key(), version: 3, reason: 'Đổi ý' }, id, 'O'));
  expect(result.order).toMatchObject({ status: 'VOIDED', subtotal: 0, discountType: null });
  expect(await db.orderItem.findUniqueOrThrow({ where })).toEqual(before);
  expect(await db.orderItem.count({ where: { orderId: id, status: 'VOIDED' } })).toBe(3);
  expect(await db.auditLog.count({ where: { targetId: id, action: 'DISCOUNT_REMOVE' } })).toBe(1);
});

it('TC-021 chuyển bàn giữ giảm, từ chối bàn bận, bàn tắt và phiên bản cũ', async () => {
  const { id } = await sale(2);
  await sale(4);
  const move = (i: number, version: number) => call('transfer', { ...key(), version, tableId: tables[i]!.id }, id);
  expect((await json(move(3, 1))).order).toMatchObject({ tableId: tables[3]!.id, total: 120000 });
  await sale(2);
  await json(call('table', { active: false }, tables[5]!.id, 'M'));
  expect((await json(move(4, 2), 409)).error.code).toBe('TABLE_OCCUPIED');
  expect((await json(move(5, 2), 409)).error.code).toBe('TABLE_INACTIVE');
  expect((await json(move(6, 1), 409)).error.code).toBe('ORDER_VERSION_CONFLICT');
  await json(call('discount', reduction(10, 'PERCENT', 2), id, 'M'));
  expect((await json(move(6, 3))).order).toMatchObject({ total: 108000, discountAmount: 12000 });
});

it('TC-022 tách giữ giá, topping, gốc, mốc pha và từ chối dữ liệu sai', async () => {
  const { id, items: lines } = await sale(7);
  const orderItemId = lines[0]!.id;
  const now = new Date();
  const progress = { status: 'IN_PROGRESS' as const, kdsAckAt: now, startedAt: now };
  await db.orderItem.update({ where: { id: orderItemId }, data: progress });
  const pick = { orderItemId, quantity: 1 };
  const split = (items: unknown[], version = 1, i = 8) =>
    call('split', { ...key(), version, tableId: tables[i]!.id, items }, id, 'C2');
  for (const selection of [[], [pick, pick], [{ ...pick, quantity: 3 }], [{ ...pick, quantity: 0 }],
    lines.map(l => ({ orderItemId: l.id, quantity: l.quantity }))]) {
    expect((await json(split(selection), 400)).error.code).toBe('SPLIT_INVALID');
  }
  const { order, newOrder } = await json(split([pick]));
  expect(order.subtotal).toBe(85000);
  expect(newOrder).toMatchObject({ subtotal: 35000, createdByName: 'C2' });
  expect(newOrder.items[0].modifiers).toEqual(lines[0]!.modifiers);
  const row = await db.orderItem.findUniqueOrThrow({ where: { id: orderItemId } });
  expect(await db.orderItem.findUniqueOrThrow({ where: { id: newOrder.items[0].id } }))
    .toMatchObject({ ...progress, originItemId: orderItemId, sentAt: row.sentAt, unitPrice: row.unitPrice });
  await json(split([{ ...pick, orderItemId: newOrder.items[0].id }], 2, 9), 400);
});

it('TC-023, 024 tách, gộp gỡ giảm hai bên, dòng hủy ở lại nguồn', async () => {
  const { id, items: lines } = await sale(10);
  await json(call('voidItem', { ...key(), version: 1, reason }, id, 'O', '', lines[2]!.id));
  await json(call('discount', reduction(10, 'PERCENT', 2), id, 'M'));
  const { order, newOrder } = await json(call('split', { ...key(), version: 3, tableId: tables[11]!.id,
    items: [{ orderItemId: lines[1]!.id, quantity: 1 }] }, id));
  expect(order.total + newOrder.total).toBe(100000);
  await balances();
  for (const o of [order, newOrder]) await json(call('discount', reduction(10, 'PERCENT', o.version), o.id, 'M'));
  const merge = (targetVersion: number) => call('merge', { ...key(), version: 5, targetVersion, targetOrderId: newOrder.id }, id);
  await json(merge(1), 409);
  expect((await json(merge(2))).order.total).toBe(100000);
  expect(await db.orderItem.count({ where: { orderId: id, status: 'VOIDED' } })).toBe(1);
  expect(await db.auditLog.count({ where: { targetId: { in: [id, newOrder.id] }, action: 'DISCOUNT_REMOVE' } })).toBe(3);
  await balances();
  await json(call('discount', reduction(10, 'PERCENT', 3), newOrder.id, 'M'));
  expect((await json(call('add', { ...key(), version: 4, items }, newOrder.id))).order.total).toBe(220000);
  expect(await db.auditLog.count({ where: { targetId: newOrder.id, action: 'DISCOUNT_REMOVE' } })).toBe(2);
});
