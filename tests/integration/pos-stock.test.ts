import { beforeAll, expect, it } from 'vitest';
import { setTimeout as delay } from 'node:timers/promises';
import { call, db, draft, items, json, key, opening, payment } from './pos';

beforeAll(async () => { await json(call('open', opening())); });

it('TC-010 từ chối giá từ máy khách, sai cỡ, topping trùng và tràn số', async () => {
  const coffee = items[0]!;
  for (const change of [{ unitPrice: 1 }, { sizeOptionId: undefined }, { sizeOptionId: items[1]!.sizeOptionId },
    { modifierIds: [...coffee.modifierIds, ...coffee.modifierIds] }, { quantity: 51 }, { note: 'a'.repeat(151) }])
    await json(call('create', { ...draft(), items: [{ ...coffee, ...change }] }), 400);
  await db.menuItem.update({ where: { code: 'BN01' }, data: { basePrice: 2147483647 } });
  await json(call('create', draft()), 400);
  await db.menuItem.update({ where: { code: 'BN01' }, data: { basePrice: 20000 } });
  const where = { id: coffee.sizeOptionId! };
  await db.sizeOption.update({ where, data: { status: 'INACTIVE' } });
  expect((await json(call('create', draft()), 409)).error.code).toBe('ITEM_UNAVAILABLE');
  await db.sizeOption.update({ where, data: { status: 'ACTIVE' } });
  expect(await db.order.count()).toBe(0);
});

it('TC-010 tranh khóa báo hết, gọi thêm sau khi hết và sau khi bật lại', async () => {
  const { order } = await json(call('create', draft()), 201);
  const coffee = items[0]!;
  for (const [route, id, name] of [['stock', coffee.menuItemId, 'Cà phê sữa'],
    ['topping', coffee.modifierIds[0]!, 'Trân châu']] as const) {
    const data = draft(route === 'stock' ? 1 : 2);
    const [sale, patch] = await Promise.all([call('create', data), call(route, { available: false }, id, 'B')]);
    expect(patch.status).toBe(200);
    expect([201, 409]).toContain(sale.status);
    if (sale.ok) expect((await sale.json()).order.total).toBe(120000);
    else expect((await sale.json()).error.details.names).toContain(name);
    const add = { ...key(), version: route === 'stock' ? 1 : 2, items: [coffee] };
    for (const response of [call('create', draft(3)), call('add', add, order.id)]) {
      expect((await json(response, 409)).error).toMatchObject({ code: 'ITEM_UNAVAILABLE', details: { names: [name] } });
    }
    await json(call(route, { available: true }, id, 'B'));
    await json(call('add', add, order.id));
  }
});

it('TC-010 đơn chờ giao dịch báo hết hàng phải đọc lại sau khi lấy khóa', async () => {
  const id = items[2]!.menuItemId;
  let sale: Promise<Response> | undefined;
  await db.$transaction(async tx => {
    await tx.menuItem.update({ where: { id }, data: { status: 'OUT_OF_STOCK' } });
    sale = call('create', draft(6));
    const deadline = Date.now() + 3500;
    while (Date.now() < deadline) {
      const rows = await tx.$queryRaw<{ pid: number }[]>`SELECT pid FROM pg_locks
        WHERE NOT granted AND pg_backend_pid() = ANY(pg_blocking_pids(pid)) LIMIT 1`;
      if (rows.length) return;
      await delay(20);
    }
    throw new Error('Không quan sát được đơn chờ khóa món.');
  });
  expect((await json(sale!, 409)).error).toMatchObject({ code: 'ITEM_UNAVAILABLE', details: { names: ['Bánh ngọt'] } });
  await json(call('stock', { available: true }, id, 'B'));
});

it('TC-009 sửa tên, giá, lưu trữ không thay đổi hóa đơn đã thu', async () => {
  const { order } = await json(call('create', draft(4)), 201);
  const paid = await json(call('pay', payment(), order.id));
  await db.modifier.update({ where: { id: items[0]!.modifierIds[0] }, data: { name: 'Mới', price: 9999 } });
  await db.menuItem.update({ where: { code: 'CF01' }, data: { status: 'ARCHIVED', name: 'Đổi tên', basePrice: 1 } });
  expect(await json(call('detail', {}, order.id))).toEqual(paid);
  expect((await json(call('create', draft(4)), 409)).error.code).toBe('ITEM_UNAVAILABLE');
  expect((await json(call('stock', { available: true }, items[0]!.menuItemId, 'B'), 409)).error.code).toBe('ITEM_ARCHIVED');
});
