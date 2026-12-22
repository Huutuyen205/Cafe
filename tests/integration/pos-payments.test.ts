import { beforeAll, expect, it } from 'vitest';
import { call, cash, db, draft, json, key, opening, payment } from './pos';

beforeAll(async () => { await json(call('open', opening())); });

it('TC-014 trả trước nguyên tử tại bàn và mang đi, từ chối giảm giá', async () => {
  const later = draft();
  await json(call('create', { ...later, serviceType: 'TAKEAWAY', tableId: undefined }), 400);
  await json(call('create', { ...later, discount: null }), 400);
  await json(call('create', { ...later, payments: [] }), 400);
  for (const serviceType of ['DINE_IN', 'TAKEAWAY']) {
    const data = { ...draft(), serviceType, paymentMode: 'PAY_FIRST',
      tableId: serviceType === 'TAKEAWAY' ? undefined : later.tableId };
    const counts = () => Promise.all([db.order.count(), db.payment.count(), db.orderItem.count(), db.idempotencyKey.count()]);
    const before = await counts();
    expect((await json(call('create', { ...data, payments: [cash(119999)] }), 400)).error.code).toBe('PAYMENT_MISMATCH');
    expect(await counts()).toEqual(before);
    const { order } = await json(call('create', { ...data, payments: [cash()] }), 201);
    expect(order).toMatchObject({ status: 'PAID', total: 120000, paidByName: 'C', payments: [{ amount: 120000 }] });
    expect(order.items).toHaveLength(3);
    expect(order.items[0].modifiers).toEqual([{ name: 'Trân châu', price: 5000 }]);
    expect((await json(call('floor'))).areas[0].tables[0].status).toBe('EMPTY');
  }
});

it('TC-025 sai khoản thu không ghi dở, trả kết hợp thối đúng', async () => {
  const { order } = await json(call('create', draft()), 201);
  const data = payment();
  const card = { method: 'CARD', amount: 120000 };
  for (const payments of [[cash(119999)], [cash(120001)], [cash(-1)], [card], [{ ...card, reference: '  ' }],
    [{ ...cash(), receivedAmount: 119999 }], [cash(60000), cash(60000)], [cash(2147483647), card]]) {
    await json(call('pay', { ...data, payments }, order.id), 400);
    expect(await db.payment.count({ where: { orderId: order.id } })).toBe(0);
  }
  const payments = [{ ...cash(50000), receivedAmount: 100000 }, { method: 'VIETQR', amount: 40000 },
    { ...card, amount: 30000, reference: 'TEST-01' }];
  const result = await json(call('pay', { ...data, payments }, order.id));
  expect(result.order.payments).toMatchObject(payments.map((p, i) => ({ ...p, changeAmount: i ? 0 : 50000 })));
  expect((await json(call('floor'))).areas[0].tables[0].status).toBe('EMPTY');
  for (const p of [cash(), { method: 'VIETQR', amount: 120000 }, { ...card, reference: 'TEST-02' }]) {
    const next = (await json(call('create', draft()), 201)).order;
    expect((await json(call('pay', { ...payment(), payments: [p] }, next.id))).order.payments).toMatchObject([p]);
  }
});

it('TC-027 giữ mã đúng người, một lần, không tự ghi khoản thu', async () => {
  const count = await db.payment.count();
  const input = key();
  const { code } = await json(call('reserve', input));
  expect(code).toMatch(/^ORD-\d{8}-\d{4}$/);
  expect(await json(call('reserve', input))).toEqual({ code });
  expect(await db.payment.count()).toBe(count);
  const data = { ...draft(), orderCode: code, paymentMode: 'PAY_FIRST', payments: [{ method: 'VIETQR', amount: 120000 }] };
  expect((await json(call('create', data, '', 'C2'), 409)).error.code).toBe('ORDER_CODE_INVALID');
  expect((await json(call('create', data), 201)).order.code).toBe(code);
  expect((await json(call('create', { ...data, ...key() }), 409)).error.code).toBe('ORDER_CODE_INVALID');
});

it('Tổng bằng không vẫn ghi ca thu, không sinh khoản thu', async () => {
  const { order } = await json(call('create', draft()), 201);
  const row = await db.order.findUniqueOrThrow({ where: { id: order.id } });
  await db.order.update({ where: { id: row.id }, data: {
    discountType: 'PERCENT', discountValue: 100, discountAmount: row.total, total: 0,
    discountApprovedBy: row.createdBy, discountReason: 'Thử nghiệm',
  } });
  const paid = await json(call('pay', { ...payment(), payments: [] }, row.id));
  expect(paid.order).toMatchObject({ status: 'PAID', total: 0, payments: [] });
  expect((await db.order.findUniqueOrThrow({ where: { id: row.id } })).paidShiftId).toBe(row.shiftId);
});

it('TC-047 đối chiếu giờ mở giỏ và gửi đơn ở API, 10 lần mỗi kiểu trả', async () => {
  const durations: number[] = [];
  for (let i = 0; i < 20; i++) {
    const data = draft();
    const start = Date.parse(data.draftStartedAt);
    const { order } = await json(call('create', i % 2 ? data :
      { ...data, paymentMode: 'PAY_FIRST', payments: [cash()] }), 201);
    const elapsed = Date.now() - start;
    durations.push(elapsed);
    const saved = await db.order.findUniqueOrThrow({ where: { id: order.id } });
    expect(saved.draftStartedAt.getTime()).toBe(start);
    expect(saved.submittedAt.toISOString()).toBe(order.submittedAt);
    expect(saved.submittedAt.getTime()).toBeGreaterThanOrEqual(start);
    if (i % 2) await json(call('pay', payment(), order.id));
  }
  const slow = durations.flatMap((ms, i) => ms > 30000 ? [{ attempt: i + 1, ms }] : []);
  const sorted = [...durations].sort((a, b) => a - b);
  const median = (sorted[9]! + sorted[10]!) / 2;
  console.info('TC-047 API', { median, slow });
  expect(median).toBeLessThanOrEqual(30000);
});
