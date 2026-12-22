import { setTimeout as delay } from 'node:timers/promises';
import { expect, it } from 'vitest';
import type { Prisma } from '@/generated/prisma/client';
import type { ShiftDetailDto } from '@/modules/shifts/schemas';
import { subscribe } from '@/server/events';
import { call, cash, db, draft, items, json, key, opening, payment, tables } from './pos';
import { reason, reduction, sale } from './edits';

const currentId = async () => (await db.shift.findFirstOrThrow({ where: { status: 'OPEN' } })).id;
const counting = async (countedCash: number) => ({ ...key(), shiftId: await currentId(), countedCash });
const explaining = (explanation: string) => ({ ...key(), explanation });
const reopen = () => json(call('open', opening()));

async function expected() {
  const id = await currentId();
  const { openingCash } = await db.shift.findUniqueOrThrow({ where: { id } });
  const sum = await db.payment.aggregate({ where: { shiftId: id, method: 'CASH' }, _sum: { amount: true } });
  return openingCash + (sum._sum.amount ?? 0);
}

// Holds a lock until every started request is waiting, so the order of a race is fixed.
// Polls outside the transaction because PostgreSQL caches pg_stat_activity inside one.
async function gate(lock: (tx: Prisma.TransactionClient) => Promise<unknown>, steps: (() => Promise<Response>)[]) {
  const running: Promise<Response>[] = [];
  await db.$transaction(async tx => {
    await lock(tx);
    for (const step of steps) {
      running.push(step());
      const deadline = Date.now() + 8000;
      for (;;) {
        const [row] = await db.$queryRaw<{ n: number }[]>`SELECT count(DISTINCT pid)::int AS n FROM pg_locks
          WHERE NOT granted AND pid IN (SELECT pid FROM pg_stat_activity WHERE datname=current_database())`;
        if (row!.n >= running.length) break;
        if (Date.now() > deadline) throw new Error('Không thấy giao dịch chờ khóa.');
        await delay(15);
      }
    }
  }, { timeout: 20000 });
  return Promise.all(running);
}
const holdShift = (tx: Prisma.TransactionClient) => tx.$queryRaw`SELECT id FROM shifts WHERE status='OPEN' FOR SHARE`;
const holdOrder = (id: string) => (tx: Prisma.TransactionClient) => tx.$queryRaw`SELECT id FROM orders WHERE id=${id} FOR UPDATE`;
// The close has already locked its shift when it reaches the handover insert.
const holdHandover = (tx: Prisma.TransactionClient) => tx.$executeRaw`LOCK TABLE shift_handover_snapshots IN EXCLUSIVE MODE`;

async function clearTables() {
  for (const o of await db.order.findMany({ where: { status: 'SUBMITTED' } }))
    await json(call('cancel', { ...key(), version: o.version, reason }, o.id, 'M'));
}

async function snapshotMatchesOpenOrders(shift: ShiftDetailDto) {
  const open = await db.order.findMany({ where: { status: 'SUBMITTED' }, orderBy: [{ tableName: 'asc' }, { code: 'asc' }] });
  expect(shift.handover).toEqual(open.map(o => ({ orderCode: o.code, tableName: o.tableName, total: o.total })));
}

it('TC-006 quyền của chốt ca, giải trình và lịch sử ca', async () => {
  for (const route of ['close', 'explain'] as const) {
    await json(call(route, {}, 'x', ''), 401);
    await json(call(route, {}, 'x', 'B'), 403);
    await json(call(route, {}, 'x', 'C'), 400);
  }
  for (const route of ['shifts', 'shift'] as const) {
    await json(call(route, {}, 'x', ''), 401);
    for (const user of ['B', 'C']) await json(call(route, {}, 'x', user), 403);
  }
  await json(call('shift', {}, 'khong-co', 'M'), 404);
  expect((await json(call('explain', explaining('Đếm nhầm'), 'khong-co'), 404)).error.code).toBe('NOT_FOUND');
});

it('TC-038 chốt mù: không lộ sổ trước khi đóng, đóng xong không sửa được số đếm', async () => {
  const order = await sale(0);
  await json(call('pay', { ...payment(), payments: [cash(50000), { method: 'VIETQR', amount: 70000 }] }, order.id));
  const data = await counting(240000);
  for (const user of ['M', 'O']) {
    const { shift } = await json(call('shift', {}, data.shiftId, user));
    expect(shift).toMatchObject({ status: 'OPEN', expectedCash: null, countedCash: null, variance: null, handover: [] });
    expect((await json(call('shifts', {}, '', user))).items[0]).toMatchObject({ id: data.shiftId, expectedCash: null, variance: null });
  }
  expect(JSON.stringify(await json(call('current')))).not.toMatch(/expected|variance|250000/);
  for (const countedCash of [-1, 1.5, '1', 2147483648]) await json(call('close', { ...data, countedCash }), 400);
  const wrong = await json(call('close', { ...data, ...key(), shiftId: 'ca-khac' }), 404);
  expect(wrong.error.code).toBe('NOT_FOUND');
  expect(JSON.stringify(wrong)).not.toContain('250000');

  const events: string[] = [];
  const stop = subscribe(e => events.push(e));
  const closed = await json(call('close', data));
  expect(closed.shift).toMatchObject({ status: 'CLOSED', openedByName: 'C', closedByName: 'C', openingCash: 200000,
    expectedCash: 250000, countedCash: 240000, variance: -10000, explanation: null, explanationRequired: false, handover: [] });
  expect(await json(call('close', data))).toEqual(closed);
  stop();
  expect(events).toEqual(['shift.changed']);
  expect((await json(call('close', { ...data, countedCash: 250000 }), 409)).error.code).toBe('IDEMPOTENCY_CONFLICT');
  expect((await json(call('close', { ...data, ...key(), countedCash: 250000 }), 409)).error.code).toBe('SHIFT_NOT_OPEN');
  expect(await json(call('shift', {}, data.shiftId, 'M'))).toEqual(closed);
  const log = await db.auditLog.findFirstOrThrow({ where: { action: 'SHIFT_CLOSE', targetId: data.shiftId } });
  expect(JSON.parse(log.detail)).toEqual({ openingCash: 200000, expectedCash: 250000, countedCash: 240000, variance: -10000, handoverCount: 0 });
  // A 10.000 đ difference needs no explanation.
  expect((await json(call('explain', explaining('Đếm nhầm'), data.shiftId), 409)).error.code).toBe('EXPLANATION_NOT_REQUIRED');
  await reopen();
  expect((await json(call('explain', explaining('Đếm nhầm'), await currentId()), 409)).error.code).toBe('EXPLANATION_NOT_REQUIRED');
});

it('TC-039 ngưỡng 10.000 đ và giải trình đúng một lần', async () => {
  for (const [variance, required] of [[10000, false], [-10001, true], [10001, true]] as const) {
    const data = await counting(await expected() + variance);
    expect((await json(call('close', data))).shift).toMatchObject({ variance, explanationRequired: required });
    if (!required) { await reopen(); continue; }
    expect((await json(call('current'))).pendingExplanation).toMatchObject({ shiftId: data.shiftId, variance });
    expect((await json(call('open', opening()), 409)).error.code).toBe('EXPLANATION_REQUIRED');
    for (const text of ['ab', '  a  ', 'x'.repeat(501), 'có\0lỗi']) await json(call('explain', explaining(text), data.shiftId), 400);
    const before = await db.shift.findUniqueOrThrow({ where: { id: data.shiftId } });
    const texts = variance < 0 ? ['abc', 'abd'] : ['ế'.repeat(500), '😀'.repeat(500)];
    const requests = texts.map(explaining);
    const responses = await Promise.all(requests.map((r, i) => call('explain', r, data.shiftId, i ? 'M' : 'C')));
    expect(responses.map(r => r.status).sort()).toEqual([200, 409]);
    const won = responses.findIndex(r => r.ok);
    expect((await responses[1 - won]!.json()).error.code).toBe('EXPLANATION_ALREADY_SUBMITTED');
    const saved = await responses[won]!.json();
    expect(saved.shift).toMatchObject({ explanation: texts[won], explanationRequired: false });
    expect(await json(call('explain', requests[won], data.shiftId, won ? 'M' : 'C'))).toEqual(saved);
    expect(await db.shift.findUniqueOrThrow({ where: { id: data.shiftId } })).toEqual({ ...before, explanation: texts[won] });
    expect(await db.auditLog.count({ where: { action: 'SHIFT_EXPLAIN', targetId: data.shiftId } })).toBe(1);
    expect((await json(call('current'))).pendingExplanation).toBeNull();
    await reopen();
  }
});

it('TC-040 bàn đang mở được chụp lại, ca sau thu tiền, ảnh cũ không đổi', async () => {
  const order = await sale(1);
  const old = (await json(call('close', await counting(await expected())))).shift;
  expect(old.handover).toEqual([{ orderCode: order.code, tableName: 'B02', total: 120000 }]);
  expect((await json(call('pay', payment(), order.id), 409)).error.code).toBe('SHIFT_REQUIRED');
  const { shift } = await reopen();
  expect(shift.openTableCount).toBe(1);
  await json(call('pay', payment(), order.id));
  expect(await expected()).toBe(320000);
  expect((await json(call('shift', {}, old.id, 'O'))).shift).toEqual(old);
  expect((await json(call('close', await counting(320000)))).shift).toMatchObject({ variance: 0, handover: [] });
  await reopen();
});

it('TC-041 thu trước hoặc chốt trước đều khớp sổ', async () => {
  const a = await sale(2);
  let data = await counting(320000);
  const [paid, closed] = await gate(holdOrder(a.id), [() => call('pay', payment(), a.id), () => call('close', data, '', 'C2')]);
  expect([paid!.status, closed!.status]).toEqual([200, 200]);
  expect((await closed!.json()).shift).toMatchObject({ expectedCash: 320000, variance: 0, handover: [], closedByName: 'C2' });
  await reopen();

  const b = await sale(3);
  data = await counting(200000);
  const [first, late] = await gate(holdHandover, [() => call('close', data, '', 'C2'), () => call('pay', payment(), b.id)]);
  expect([first!.status, late!.status]).toEqual([200, 409]);
  expect((await first!.json()).shift).toMatchObject({ expectedCash: 200000, variance: 0, handover: [{ orderCode: b.code, total: 120000 }] });
  expect((await late!.json()).error.code).toBe('SHIFT_REQUIRED');
  expect(await db.payment.count({ where: { orderId: b.id } })).toBe(0);
  await reopen();
  await json(call('pay', payment(), b.id));
});

it('TC-042 chốt đua từng thao tác đơn theo cả hai thứ tự, ảnh luôn trọn vẹn', async () => {
  let next = 4;
  const edits: Record<string, (a: Awaited<ReturnType<typeof sale>>, b: Awaited<ReturnType<typeof sale>>, free: number) => Promise<Response>> = {
    transfer: (a, _b, free) => call('transfer', { ...key(), version: 1, tableId: tables[free]!.id }, a.id),
    split: (a, _b, free) => call('split', { ...key(), version: 1, tableId: tables[free]!.id,
      items: [{ orderItemId: a.items[0]!.id, quantity: 1 }] }, a.id),
    merge: (a, b) => call('merge', { ...key(), version: 1, targetOrderId: b.id, targetVersion: 1 }, a.id),
    void: a => call('cancel', { ...key(), version: 1, reason }, a.id, 'M'),
    discount: a => call('discount', reduction(), a.id, 'M'),
  };
  for (const [name, edit] of Object.entries(edits)) for (const editFirst of [true, false]) {
    if (next + 3 > 20) {
      await clearTables();
      next = 4;
    }
    const a = await sale(next);
    const b = await sale(next + 1);
    const free = next + 2;
    next += 3;
    const data = await counting(await expected() + 10001);
    const close = () => call('close', data, '', 'C2');
    const results = await gate(editFirst ? holdOrder(a.id) : holdHandover,
      editFirst ? [() => edit(a, b, free), close] : [close, () => edit(a, b, free)]);
    const [edited, closed] = editFirst ? results : results.toReversed();
    expect([name, edited!.status, closed!.status]).toEqual([name, editFirst ? 200 : 409, 200]);
    if (!editFirst) expect((await edited!.json()).error.code).toBe('SHIFT_REQUIRED');
    const { shift } = await closed!.json();
    expect(shift).toMatchObject({ variance: 10001, explanationRequired: true });
    await snapshotMatchesOpenOrders(shift);
    expect((await json(call('open', opening()), 409)).error.code).toBe('EXPLANATION_REQUIRED');
    await json(call('explain', explaining('Thừa tiền lẻ'), shift.id));
    await reopen();
  }
});

it('TC-042 chốt lệch đua mở ca không để lọt ca mới', async () => {
  const data = await counting(await expected() + 10001);
  const [closed, opened] = await gate(holdShift, [() => call('close', data), () => call('open', opening(), '', 'C2')]);
  expect(closed!.status).toBe(200);
  expect((await opened!.json()).error.code).toBe('EXPLANATION_REQUIRED');
  expect(await db.shift.count({ where: { status: 'OPEN' } })).toBe(0);
  await json(call('explain', explaining('Thừa tiền lẻ'), data.shiftId, 'M'));
  await reopen();
  const race = await counting(await expected());
  const results = await Promise.all([call('close', race), call('close', { ...race, ...key() }, '', 'C2')]);
  expect(results.map(r => r.status).sort()).toEqual([200, 409]);
  expect(await db.auditLog.count({ where: { action: 'SHIFT_CLOSE', targetId: race.shiftId } })).toBe(1);
});

it('TC-038 lịch sử ca lọc ngày Việt Nam, phân trang không lặp', async () => {
  const total = await db.shift.count();
  const seen: string[] = [];
  for (let page = 1; page <= total; page++) {
    const list = await json(call('shifts', {}, '', 'M', `?page=${page}&pageSize=1`));
    expect(list).toMatchObject({ total, page, pageSize: 1 });
    seen.push(...list.items.map((s: { id: string }) => s.id));
  }
  expect(new Set(seen).size).toBe(total);
  const openedBy = (await db.user.findUniqueOrThrow({ where: { username: 'C' } })).id;
  for (const at of ['2020-05-04T16:59:59.999Z', '2020-05-04T17:00:00.000Z', '2020-05-05T16:59:59.999Z', '2020-05-05T17:00:00.000Z'])
    await db.shift.create({ data: { openedBy, openingCash: 0, openedAt: new Date(at), status: 'CLOSED', closedBy: openedBy,
      closedAt: new Date(at), expectedCash: 0, countedCash: 0, variance: 0 } });
  const may5 = await json(call('shifts', {}, '', 'O', '?from=2020-05-05&to=2020-05-05'));
  expect(may5.items.map((s: { openedAt: string }) => s.openedAt)).toEqual(['2020-05-05T16:59:59.999Z', '2020-05-04T17:00:00.000Z']);
  for (const q of ['?from=2026-02-30', '?from=2026-01-02&to=2026-01-01', '?page=0', '?pageSize=101', '?x=1', '?from=0000-01-01'])
    await json(call('shifts', {}, '', 'O', q), 400);
});

it('TC-042 chốt đua đơn trả trước, gọi thêm món và chính lệnh chốt gửi lặp', async () => {
  await reopen();
  await clearTables();
  const a = await sale(18);
  const takeaway = () => call('create', { ...draft(), tableId: undefined, serviceType: 'TAKEAWAY', paymentMode: 'PAY_FIRST', payments: [cash()] });
  const add = () => call('add', { ...key(), version: 1, items: [items[1]] }, a.id);
  const before = await expected();
  let data = await counting(before);
  const [first, twin, ...late] = await gate(holdHandover, [() => call('close', data), () => call('close', data), takeaway, add]);
  expect([first!.status, twin!.status, ...late.map(r => r.status)]).toEqual([200, 200, 409, 409]);
  expect(await twin!.json()).toEqual(await first!.json());
  await reopen();
  data = await counting(await expected() + 120000);
  const [sold, closed] = await gate(tx => tx.$queryRaw`SELECT id FROM menu_items FOR UPDATE`, [takeaway, () => call('close', data, '', 'C2')]);
  expect(sold!.status).toBe(201);
  expect((await closed!.json()).shift).toMatchObject({ variance: 0, explanationRequired: false });
  await reopen();
});

it('BUG-052 ca nhận được tiền mặt thì luôn chốt được, kể cả hai khoản cùng lúc', async () => {
  await json(call('close', await counting(await expected())));
  await json(call('open', { ...key(), openingCash: 2147483647 - 150000 }));
  const [a, b] = [await sale(16), await sale(17)];
  // Without a shared lock both would pass the check before either receipt is visible.
  const paid = await gate(tx => tx.$executeRaw`LOCK TABLE payments IN EXCLUSIVE MODE`,
    [() => call('pay', payment(), a.id), () => call('pay', payment(), b.id, 'C2')]);
  expect(paid.map(r => r.status).sort()).toEqual([200, 400]);
  const lost = paid[0]!.ok ? b : a;
  await json(call('create', { ...draft(), tableId: undefined, serviceType: 'TAKEAWAY', paymentMode: 'PAY_FIRST', payments: [cash()] }), 400);
  await json(call('pay', { ...payment(), payments: [{ method: 'VIETQR', amount: 120000 }] }, lost.id));
  expect((await json(call('close', await counting(2147483647 - 30000)))).shift).toMatchObject({ variance: 0 });
});
