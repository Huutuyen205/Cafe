import { expect, it } from 'vitest';
import { subscribe } from '@/server/events';
import { call, db, draft, json, key, opening, payment, tables } from './pos';

it('TC-037 hai thu ngân mở ca đồng thời, khóa thắng dùng lại được', async () => {
  await json(call('open', { ...opening(), openingCash: -1 }), 400);
  const requests = [opening(), opening()];
  const responses = await Promise.all(requests.map((d, i) => call('open', d, '', i ? 'C2' : 'C')));
  expect(responses.map(r => r.status).sort()).toEqual([200, 409]);
  const i = responses.findIndex(r => r.ok);
  expect((await responses[1 - i]!.json()).error.code).toBe('SHIFT_ALREADY_OPEN');
  expect(await json(call('open', requests[i], '', i ? 'C2' : 'C'))).toEqual(await responses[i]!.json());
  expect(await db.shift.count()).toBe(1);
});

it('TC-016 một khóa chỉ tạo và phát một lần, hai khóa tranh bàn', async () => {
  const events: string[] = [];
  const stop = subscribe(e => events.push(e));
  const data = draft(1);
  const pair = await Promise.all([json(call('create', data), 201), json(call('create', data), 201)]);
  expect(pair[0]).toEqual(pair[1]);
  stop();
  const sameInstant = new Date(Date.parse(data.draftStartedAt) + 7 * 3600000).toISOString().replace('Z', '+07:00');
  expect(await json(call('create', { ...data, draftStartedAt: sameInstant }), 201)).toEqual(pair[0]);
  expect(events.filter(e => e === 'order.changed')).toHaveLength(1);
  for (const response of [call('create', data, '', 'C2'), call('create', { ...data, tableId: tables[2]!.id }),
    call('reserve', { idempotencyKey: data.idempotencyKey })]) {
    const result = await json(response, 409);
    expect(result.error.code).toBe('IDEMPOTENCY_CONFLICT');
    expect(JSON.stringify(result)).not.toContain(pair[0].order.id);
  }
  const race = await Promise.all([call('create', draft(2)), call('create', draft(2), '', 'C2')]);
  expect(race.map(r => r.status).sort()).toEqual([201, 409]);
  expect((await race.find(r => !r.ok)!.json()).error.code).toBe('TABLE_OCCUPIED');
  expect(await db.order.count()).toBe(2);
});

it('TC-017 bấm đúp, mất phản hồi và hai người cùng thu', async () => {
  const first = (await json(call('create', draft(3)), 201)).order;
  const second = (await json(call('create', draft(4)), 201)).order;
  const data = payment();
  const pair = await Promise.all([json(call('pay', data, first.id)), json(call('pay', data, first.id))]);
  expect(pair[0]).toEqual(pair[1]);
  expect(await json(call('pay', data, first.id))).toEqual(pair[0]);
  expect((await json(call('pay', data, second.id), 409)).error.code).toBe('IDEMPOTENCY_CONFLICT');
  const race = await Promise.all([call('pay', payment(), second.id), call('pay', payment(), second.id, 'C2')]);
  expect(race.map(r => r.status).sort()).toEqual([200, 409]);
  expect(await db.payment.count()).toBe(2);
  expect(await db.auditLog.count({ where: { action: 'ORDER_PAY' } })).toBe(2);
  expect((await json(call('pay', { ...data, ...key() }, first.id), 409)).error.code).toBe('ORDER_NOT_OPEN');
});

it('TC-012 đua tắt bàn hoặc khu với nhận khách', async () => {
  for (const [route, index] of [['table', 8], ['area', 15]] as const) {
    const t = tables[index]!;
    const id = route === 'table' ? t.id : t.areaId;
    const [sale, off] = await Promise.all([call('create', draft(index)), call(route, { active: false }, id, 'M')]);
    expect([sale.status, off.status]).toEqual(sale.ok ? [201, 409] : [409, 200]);
    expect((await (sale.ok ? off : sale).json()).error.code).toBe(sale.ok ? 'TABLE_OCCUPIED' : 'TABLE_INACTIVE');
    expect(await db.order.count({ where: { tableId: t.id } })).toBe(sale.ok ? 1 : 0);
  }
});
