import { beforeAll, expect, it, vi } from 'vitest';
import { call, cash, db, draft, items, json, key, opening, payment } from './pos';

beforeAll(async () => { await json(call('open', opening())); });

it('BUG-022 chỉ nhận mã chưa dùng của đúng người trong hôm nay và hôm qua theo giờ Việt Nam', async () => {
  const { id: userId } = await db.user.findUniqueOrThrow({ where: { username: 'C' } });
  const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date());
  // Cố định ngày để phép thử không đổi mốc nếu qua nửa đêm giữa các yêu cầu.
  vi.useFakeTimers({ toFake: ['Date'] });
  try {
    vi.setSystemTime(new Date(today + 'T00:00:01+07:00'));
    for (const daysAgo of [0, 1, 2]) {
      const businessDate = new Date(Date.parse(today) - daysAgo * 86400000);
      const code = 'ORD-' + businessDate.toISOString().slice(0, 10).replaceAll('-', '') + '-0001';
      await db.orderCodeReservation.create({ data: { userId, businessDate, code, serialNo: 1 } });
      const data = { ...draft(), paymentMode: 'PAY_FIRST', orderCode: code, payments: [{ method: 'VIETQR', amount: 120000 }] };
      expect((await json(call('create', data, '', 'C2'), 409)).error.code).toBe('ORDER_CODE_INVALID');
      if (daysAgo < 2) {
        const { order } = await json(call('create', data), 201);
        expect(order).toMatchObject({ code, status: 'PAID', paidAt: new Date().toISOString() });
      }
      expect((await json(call('create', { ...data, ...key() }), 409)).error.code).toBe('ORDER_CODE_INVALID');
      const saved = await db.orderCodeReservation.findUniqueOrThrow({ where: { code } });
      expect(Boolean(saved.orderId)).toBe(daysAgo < 2);
    }
  } finally {
    vi.useRealTimers();
  }
});

it('BUG-023 kiểm biên 100 và 101 ký tự, 20 và 21 topping', async () => {
  const limit = 'a'.repeat(100);
  const over = limit + 'b';
  await json(call('list', {}, '', 'C', '?q=' + limit));
  await json(call('list', {}, '', 'C', '?q=' + over), 400);
  await json(call('list', {}, '', 'C', '?q=' + limit + '%20'), 400);
  await json(call('detail', {}, limit), 404);
  await json(call('detail', {}, over), 400);

  const modifierIds = Array.from({ length: 21 }, (_, i) => i === 0 ? limit : 'test-' + i);
  await db.modifier.createMany({ data: modifierIds.map((id, i) => ({ id, name: 'Topping ' + i, price: 0 })) });
  const data = draft();
  const create = (ids: string[]) => call('create', { ...data, items: [{ ...items[2], modifierIds: ids }] });
  await json(create(modifierIds), 400);
  await json(create([over]), 400);
  const { order } = await json(create(modifierIds.slice(0, 20)), 201);
  expect(order.items[0].modifiers).toHaveLength(20);
  const pay = (reference: string) => call('pay', {
    ...payment(), payments: [{ method: 'CARD', amount: 20000, reference }],
  }, order.id);
  await json(pay(over), 400);
  expect((await json(pay(limit))).order.payments[0].reference).toBe(limit);
});

it('TC-017 gọi thêm và thu đồng thời chỉ một lệnh thắng, đối soát sau khi thu đủ qua 5 vòng', async () => {
  for (let i = 0; i < 5; i++) {
    const { order } = await json(call('create', draft()), 201);
    const add = () => call('add', { ...key(), version: 1, items: [items[2]] }, order.id, 'C2');
    const pay = () => call('pay', payment(), order.id);
    const [a, b] = await Promise.all(i % 2 ? [add(), pay()] : [pay(), add()]);
    expect([a.status, b.status].sort()).toEqual([200, 409]);
    const winner = (await (a.ok ? a : b).json()).order;
    const added = winner.status === 'SUBMITTED';
    expect((await (a.ok ? b : a).json()).error.code).toBe(added ? 'ORDER_VERSION_CONFLICT' : 'ORDER_NOT_OPEN');
    if (added) {
      expect(winner.payments).toEqual([]);
      await json(call('pay', { ...key(), version: 2, payments: [cash(140000)] }, order.id));
    }
    const row = await db.order.findUniqueOrThrow({ where: { id: order.id },
      include: { orderItemOrderIdRows: true, paymentOrderIdRows: true } });
    expect(row).toMatchObject({ status: 'PAID', total: added ? 140000 : 120000 });
    expect(row.paymentOrderIdRows).toHaveLength(1);
    expect(row.orderItemOrderIdRows.reduce((sum, line) => sum + line.lineTotal, 0)).toBe(row.total);
    expect(row.paymentOrderIdRows.reduce((sum, p) => sum + p.amount, 0)).toBe(row.total);
  }
});
