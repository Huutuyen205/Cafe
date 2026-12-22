import { setTimeout as delay } from 'node:timers/promises';
import { afterEach, expect, it, vi } from 'vitest';
import type { AuditLogsDto, RevenueDto, VoidsDto } from '@/modules/reports/schemas';
import { call, cash, db, draft, items, json, key, opening, payment, tables } from './pos';
import { reason, reduction, sale } from './edits';

const day = (offset = 0) => new Date(Date.now() + 7 * 3600000 + offset * 86400000).toISOString().slice(0, 10);
const range = (from: string, to = from) => `?from=${from}&to=${to}`;
const reports = ['revenue', 'top', 'voids'] as const;
afterEach(() => { vi.useRealTimers(); });

const counterSale = (index: number, payments: unknown[], discount?: unknown) => json(call('create', {
  ...draft(index), paymentMode: 'PAY_FIRST', payments, ...(discount ? { discount } : {}) }, '', 'O'), 201);
async function closeExact() {
  const shift = await db.shift.findFirstOrThrow({ where: { status: 'OPEN' } });
  const sum = await db.payment.aggregate({ where: { shiftId: shift.id, method: 'CASH' }, _sum: { amount: true } });
  return (await json(call('close', { ...key(), shiftId: shift.id, countedCash: shift.openingCash + (sum._sum.amount ?? 0) }))).shift;
}

it('TC-006 quyền và khoảng ngày của báo cáo', async () => {
  for (const route of [...reports, 'audit'] as const) {
    await json(call(route, {}, '', '', range(day())), 401);
    for (const user of ['C', 'B']) await json(call(route, {}, '', user, range(day())), 403);
    for (const user of ['O', 'M']) await json(call(route, {}, '', user, range(day())));
    for (const q of [range('2026-02-30'), range('2026-01-02', '2026-01-01'), range(day()) + '&x=1', range('0000-01-01')])
      await json(call(route, {}, '', 'O', q), 400);
  }
  for (const route of reports) await json(call(route, {}, '', 'O', '?from=' + day()), 400);
});

it('TC-043 doanh thu qua nửa đêm: hóa đơn = khoản thu = báo cáo', async () => {
  const today = day();
  const yesterday = day(-1);
  const midnight = Date.parse(today + 'T00:00:00+07:00');
  vi.useFakeTimers({ toFake: ['Date'], now: midnight - 1 });
  const mixed = [cash(48000), { method: 'VIETQR', amount: 60000 }];
  await counterSale(0, mixed, reduction(10).discount);
  vi.setSystemTime(midnight);
  await counterSale(1, [], reduction(120000, 'AMOUNT').discount);
  vi.useRealTimers();
  const first = await closeExact();
  await json(call('open', opening()));
  await counterSale(2, [{ method: 'CARD', amount: 120000, reference: 'TEST' }]);
  const open = await sale(3);
  const voided = await sale(4);
  await json(call('cancel', { ...key(), version: 1, reason }, voided.id, 'M'));

  const get = (q: string): Promise<RevenueDto> => json(call('revenue', {}, '', 'M', q));
  const old = await get(range(yesterday));
  expect(old).toMatchObject({ total: 108000, orderCount: 1, discountTotal: 12000,
    byDay: [{ date: yesterday, orderCount: 1, total: 108000 }],
    byShift: [{ shiftId: first.id, openedByName: 'C', total: 108000, orderCount: 1, closedAt: first.closedAt }] });
  expect(old.byMethod).toEqual([{ method: 'CASH', amount: 48000, count: 1 }, { method: 'VIETQR', amount: 60000, count: 1 }]);
  const now = await get(range(today));
  expect(now).toMatchObject({ total: 120000, orderCount: 2, discountTotal: 120000,
    byDay: [{ date: today, orderCount: 2, total: 120000 }], byMethod: [{ method: 'CARD', amount: 120000, count: 1 }] });
  expect(now.byShift.map(s => [s.total, s.orderCount, s.closedAt === null]).sort()).toEqual([[0, 1, false], [120000, 1, true]]);
  const both = await get(range(yesterday, today));
  const invoices = await db.order.aggregate({ where: { status: 'PAID' }, _sum: { total: true }, _count: true });
  const receipts = await db.payment.aggregate({ _sum: { amount: true } });
  expect(both.total).toBe(228000);
  expect([invoices._sum.total, receipts._sum.amount, ...[both.byDay, both.byShift].map(r => r.reduce((s, x) => s + x.total, 0)),
    both.byMethod.reduce((s, x) => s + x.amount, 0)]).toEqual(Array(5).fill(both.total));
  expect([both.orderCount, both.byDay.reduce((s, x) => s + x.orderCount, 0), both.byShift.reduce((s, x) => s + x.orderCount, 0)])
    .toEqual([invoices._count, invoices._count, invoices._count]);
  expect(await get(range('2000-01-01'))).toEqual({ total: 0, orderCount: 0, discountTotal: 0, byDay: [], byMethod: [], byShift: [] });
  await json(call('cancel', { ...key(), version: 1, reason }, open.id, 'M'));
});

it('TC-044 món bán chạy và danh sách hủy, kể cả đơn đã gộp', async () => {
  const before = (await json(call('voids', {}, '', 'O', range(day())))).items.length;
  const quantities = async () => new Map<string, [number, number]>((await json(call('top', {}, '', 'O', range(day(-1), day())))).items
    .map((i: { menuItemId: string; quantity: number; revenue: number }) => [i.menuItemId, [i.quantity, i.revenue]]));
  const [coffee, tea, cake] = items.map(i => i.menuItemId);
  const old = await quantities();
  // Discounts never reduce item revenue.
  await counterSale(10, [cash(108000)], reduction(10).discount);

  // A voided line inside a settled order is not a sale.
  const partial = await sale(9);
  await json(call('voidItem', { ...key(), version: 1, reason: 'Hết trà' }, partial.id, 'M', '', partial.items[1]!.id));
  await json(call('pay', { ...payment(), version: 2, payments: [cash(90000)] }, partial.id));

  const source = await sale(5);
  const target = await sale(6);
  await json(call('voidItem', { ...key(), version: 1, reason: 'Hết bánh' }, source.id, 'M', '', source.items[2]!.id));
  await json(call('merge', { ...key(), version: 2, targetOrderId: target.id, targetVersion: 1 }, source.id));
  await json(call('transfer', { ...key(), version: 2, tableId: tables[7]!.id }, target.id));
  await json(call('pay', { ...payment(), version: 3, payments: [cash(220000)] }, target.id));
  const whole = await sale(8);
  await json(call('voidItem', { ...key(), version: 1, reason: 'Đổi ý' }, whole.id, 'M', '', whole.items[1]!.id));
  await json(call('cancel', { ...key(), version: 2, reason }, whole.id, 'O'));

  const now = await quantities();
  const gained = [coffee, tea, cake].map(id => now.get(id!)!.map((n, i) => n - (old.get(id!)?.[i] ?? 0)));
  expect(gained).toEqual([[8, 280000], [3, 90000], [3, 60000]]);
  const { items: top } = await json(call('top', {}, '', 'M', range(day())));
  expect(top[0]).toMatchObject({ menuItemId: coffee, name: 'Cà phê sữa' });
  expect(top.map((i: { quantity: number }) => i.quantity)).toEqual(top.map((i: { quantity: number }) => i.quantity).toSorted((a: number, b: number) => b - a));
  const { items: rows }: VoidsDto = await json(call('voids', {}, '', 'M', range(day())));
  expect(rows).toHaveLength(before + 4);
  expect(rows.slice(0, 3)).toMatchObject([
    { kind: 'ORDER', orderCode: whole.code, tableName: 'B09', itemName: null, quantity: null, amount: 90000, reason, voidedByName: 'O', approvedByName: 'O' },
    { kind: 'ITEM', orderCode: whole.code, quantity: 1, amount: 30000, reason: 'Đổi ý', voidedByName: 'M', approvedByName: 'M' },
    { kind: 'ITEM', orderCode: source.code, tableName: 'B06', quantity: 1, amount: 20000, reason: 'Hết bánh' },
  ]);
  expect(rows[2]!.itemName).toBe(source.items[2]!.name);
  expect(rows[0]!.voidedAt).toBe((await db.order.findUniqueOrThrow({ where: { id: whole.id } })).voidedAt!.toISOString());
  expect(rows[2]!.voidedAt).toBe((await db.orderItem.findUniqueOrThrow({ where: { id: source.items[2]!.id } })).voidedAt!.toISOString());
  expect(rows.some(r => r.reason === reason && r.amount === 0)).toBe(false);
  expect((await json(call('voids', {}, '', 'M', range('2000-01-01')))).items).toEqual([]);

  // BUG-053: the report uses the instant of voiding, not the start of the transaction.
  const voidedAt = new Date('2021-03-03T17:00:00.000Z');
  const night = await sale(11);
  vi.useFakeTimers({ toFake: ['Date'], now: voidedAt.getTime() - 2000 });
  let pending: Promise<Response> | undefined;
  await db.$transaction(async tx => {
    await tx.$queryRaw`SELECT id FROM orders WHERE id=${night.id} FOR UPDATE`;
    pending = call('cancel', { ...key(), version: 1, reason }, night.id, 'M');
    for (let i = 0; ; i++) {
      const rows = await db.$queryRaw<unknown[]>`SELECT 1 AS x FROM pg_locks l JOIN pg_stat_activity a USING (pid)
        WHERE NOT l.granted AND a.datname=current_database()`;
      if (rows.length) break;
      if (i > 200) throw new Error('Không thấy lệnh hủy chờ khóa.');
      await delay(15);
    }
    vi.setSystemTime(voidedAt);
  });
  await json(pending!);
  vi.useRealTimers();
  expect((await json(call('voids', {}, '', 'M', range('2021-03-03')))).items).toEqual([]);
  expect((await json(call('voids', {}, '', 'M', range('2021-03-04')))).items).toMatchObject([
    { kind: 'ORDER', orderCode: night.code, voidedAt: voidedAt.toISOString() }]);
  expect((await db.order.findUniqueOrThrow({ where: { id: night.id } })).voidedAt).toEqual(voidedAt);
});

it('TC-045 nhật ký chỉ đọc, phân trang ổn định khi trùng thời điểm', async () => {
  const createdAt = new Date('2020-05-05T05:00:00Z');
  const actor = await db.user.findUniqueOrThrow({ where: { username: 'M' } });
  await db.auditLog.createMany({ data: Array.from({ length: 25 }, (_, i) => ({ action: i % 5 ? 'TEST_A' : 'TEST_B', createdAt,
    targetType: 'Test', targetId: String(i), detail: 'dòng ' + i, actorId: actor.id })) });
  const seen: string[] = [];
  for (const page of [1, 2, 3]) {
    const list: AuditLogsDto = await json(call('audit', {}, '', 'O', range('2020-05-05') + `&page=${page}&pageSize=10`));
    expect(list).toMatchObject({ total: 25, page, pageSize: 10 });
    seen.push(...list.items.map(i => i.targetId));
  }
  expect(seen).toHaveLength(25);
  expect(new Set(seen).size).toBe(25);
  const filtered: AuditLogsDto = await json(call('audit', {}, '', 'M', range('2020-05-05') + '&action=TEST_B'));
  expect(filtered.total).toBe(5);
  expect(filtered.items[0]).toEqual({ id: expect.any(String), createdAt: createdAt.toISOString(), action: 'TEST_B', targetType: 'Test',
    targetId: expect.any(String), detail: expect.any(String), actorName: 'M', approverName: null });
  const all = JSON.stringify(await json(call('audit', {}, '', 'O', '?pageSize=100')));
  const secrets = await db.user.findMany({ select: { passwordHash: true, approvalPinHash: true } });
  for (const s of secrets) for (const value of [s.passwordHash, s.approvalPinHash]) if (value) expect(all).not.toContain(value);
});
