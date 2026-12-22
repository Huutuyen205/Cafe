import { expect, it, vi } from 'vitest';
import { call, closeFixture, db, draft, items, json, key, opening, payment, tables } from './pos';

it('TC-006 kiểm quyền trước dữ liệu đầu vào trên mọi tuyến T-020', async () => {
  for (const route of ['open', 'current', 'reserve', 'list', 'detail', 'create', 'add', 'pay', 'store'] as const) {
    await json(call(route, {}, 'missing', 'B'), 403);
    await json(call(route, {}, 'missing', ''), 401);
  }
  vi.stubEnv('VIETQR_BANK_BIN', '');
  expect((await json(call('store'))).vietQr).toBeNull();
  vi.stubEnv('VIETQR_BANK_BIN', '000000');
  vi.stubEnv('VIETQR_ACCOUNT_NO', '0000');
  vi.stubEnv('VIETQR_ACCOUNT_NAME', 'TEST');
  expect((await json(call('store'))).vietQr).toEqual({ bankBin: '000000', accountNo: '0000', accountName: 'TEST' });
  vi.unstubAllEnvs();
});

it('TC-013, TC-012 đơn mở giữ bàn và chặn tắt bàn hoặc khu', async () => {
  const data = draft();
  expect((await json(call('create', data), 409)).error.code).toBe('SHIFT_REQUIRED');
  await json(call('open', opening()));
  const { order } = await json(call('create', data), 201);
  expect(order).toMatchObject({ status: 'SUBMITTED', subtotal: 120000, total: 120000,
    items: [{ lineTotal: 70000, unitPrice: 30000 }, { lineTotal: 30000 }, { lineTotal: 20000 }] });
  expect((await json(call('floor'))).areas[0].tables[0]).toMatchObject({ status: 'OCCUPIED', order: { itemCount: 4 } });
  const shift = (await json(call('current'))).shift;
  expect(shift.openTableCount).toBe(1);
  expect(Object.keys(shift).sort()).toEqual(['id', 'openTableCount', 'openedAt', 'openedByName', 'openingCash']);
  for (const [route, id] of [['table', data.tableId], ['area', tables[0]!.areaId]] as const)
    expect((await json(call(route, { active: false }, id, 'M'), 409)).error.code).toBe('TABLE_OCCUPIED');
});

it('TC-015 giữ ảnh cũ, thêm lượt, đổi ca và giới hạn danh sách theo DEC-024', async () => {
  const { order } = await json(call('create', draft(1)), 201);
  const prior = (await json(call('create', draft(2)), 201)).order;
  await json(call('pay', payment(), prior.id));
  await db.menuItem.update({ where: { code: 'BN01' }, data: { basePrice: 25000 } });
  await db.orderItem.update({ where: { id: order.items[2].id }, data: { status: 'IN_PROGRESS', startedAt: new Date() } });
  const data = { ...key(), version: 1, items: [items[2]] };
  const added = await json(call('add', data, order.id));
  expect(added.order).toMatchObject({ total: 145000, version: 2 });
  expect(added.order.items.slice(2)).toMatchObject([{ batchNo: 1, unitPrice: 20000, status: 'IN_PROGRESS' },
    { batchNo: 2, unitPrice: 25000, status: 'QUEUED' }]);
  expect(await json(call('add', data, order.id))).toEqual(added);
  expect((await json(call('add', { ...data, ...key() }, order.id), 409)).error.code).toBe('ORDER_VERSION_CONFLICT');
  const old = await closeFixture(-10000);
  expect((await json(call('add', { ...data, ...key(), version: 2 }, order.id), 409)).error.code).toBe('SHIFT_REQUIRED');
  expect((await json(call('pay', payment(), order.id), 409)).error.code).toBe('SHIFT_REQUIRED');
  await json(call('detail', {}, prior.id), 404);
  await json(call('detail', {}, order.id));
  const { shift } = await json(call('open', opening()));
  await json(call('pay', { ...payment(), version: 2, payments: [{ method: 'VIETQR', amount: 145000 }] }, order.id));
  expect(await db.payment.findFirst({ where: { orderId: order.id } })).toMatchObject({ shiftId: shift.id });
  expect(await db.order.findUnique({ where: { id: order.id } })).toMatchObject({ shiftId: old.id, paidShiftId: shift.id });
  await json(call('detail', {}, order.id));
  await json(call('detail', {}, prior.id), 404);
  const date = new Date(Date.parse(order.submittedAt) + 7 * 3600000).toISOString().slice(0, 10);
  expect((await json(call('list', {}, '', 'C', '?date=' + date + '&q=B02'))).total).toBe(1);
  expect((await json(call('list', {}, '', 'C', '?date=2000-01-01'))).total).toBe(0);
  await json(call('list', {}, '', 'C', '?date=2026-02-30'), 400);
  for (const role of ['C', 'M', 'O']) {
    const list = await json(call('list', {}, '', role, '?status=PAID&page=1&pageSize=1&q=ord-'));
    expect(list.total).toBe(role === 'C' ? 1 : 2);
    expect(list.items).toHaveLength(1);
    expect(list.items[0]).not.toHaveProperty('payments');
    if (role !== 'C') await json(call('detail', {}, prior.id, role));
  }
});

it('TC-039 chỉ trả số sổ ca đóng cần giải trình và chặn mở ca', async () => {
  const closed = await closeFixture(10001);
  expect(await json(call('current'))).toMatchObject({ shift: null, pendingExplanation: {
    shiftId: closed.id, variance: 10001, expectedCash: closed.expectedCash, countedCash: closed.countedCash,
  } });
  expect((await json(call('open', opening()), 409)).error.code).toBe('EXPLANATION_REQUIRED');
});
