import { expect, it } from 'vitest';
import { call, cash, db, draft, items, json, key } from './pos';
import { balances, pinFor, reason, reduction, sale } from './edits';

it('TC-018 giới hạn duyệt theo giá trị nhập, làm tròn và nhật ký', async () => {
  const { id } = await sale(0, [{ ...items[0]!, quantity: 3 }, ...items.slice(1)]);
  const manager = await pinFor('M');
  const owner = await pinFor('O');
  let version = 1;
  const run = (type: string, value: number, user: string, approval?: typeof owner) =>
    call('discount', { ...key(), version, discount: { type, value, reason, approval } }, id, user);
  await json(run('PERCENT', 10, 'B'), 403);
  await json(run('PERCENT', 10, 'C'), 403);
  for (const [type, value, amount] of [['PERCENT', 10, 16000], ['PERCENT', 20, 31000], ['AMOUNT', 31000, 31000]] as const) {
    const result = await json(run(type, value, 'M'));
    expect(result.order).toMatchObject({ subtotal: 155000, discountAmount: amount, version: ++version });
    await balances();
  }
  for (const [type, value] of [['PERCENT', 21], ['AMOUNT', 31001]] as const) {
    expect((await json(run(type, value, 'C', manager), 403)).error.code).toBe('APPROVER_ROLE_INSUFFICIENT');
    await json(run(type, value, 'M'), 403);
    await json(run(type, value, 'M', owner));
    version++;
  }
  await json(run('AMOUNT', 155001, 'O'), 400);
  await json(run('PERCENT', 101, 'O'), 400);
  await json(run('PERCENT', 1.5, 'O'), 400);
  await json(call('discount', { ...key(), version, discount: { type: 'PERCENT', value: 1 } }, id, 'O'), 400);
  const logs = await db.auditLog.findMany({ where: { targetId: id, action: 'DISCOUNT_APPLY' } });
  expect(logs.filter(l => l.approverId === manager.approverId && l.actorId === l.approverId)).toHaveLength(3);
  expect(logs.filter(l => l.approverId === owner.approverId && l.detail.includes(reason))).toHaveLength(2);
});

it('TC-019 gửi lại sau đổi PIN và khóa, gỡ không PIN, giới hạn lý do', async () => {
  const { id } = await sale(1);
  const approval = await pinFor('M');
  const input = { ...key(), version: 1, discount: { type: 'PERCENT', value: 10, reason: ' abc ', approval } };
  for (const length of [2, 201]) await json(call('discount', { ...input, discount: {
    ...input.discount, reason: 'x'.repeat(length) } }, id), 400);
  const response = await json(call('discount', input, id));
  expect(response.order.discountReason).toBe('abc');
  const replacement = await pinFor('M');
  expect(await json(call('discount', input, id))).toEqual(response);
  await db.user.update({ where: { username: 'M' }, data: { status: 'LOCKED' } });
  const retry = { ...input, discount: { ...input.discount, approval: { ...approval, pin: 'wrong' } } };
  expect(await json(call('discount', retry, id))).toEqual(response);
  expect(await db.pinAttemptLockout.count()).toBe(0);
  await json(call('discount', { ...input, ...key(), version: 2 }, id), 403);
  await db.user.update({ where: { username: 'M' }, data: { status: 'ACTIVE' } });
  await json(call('discount', { ...key(), version: 2, discount: null }, id));
  await json(call('discount', { ...key(), version: 3, discount: { ...input.discount, approval: replacement } }, id));
  const actor = await db.user.findUniqueOrThrow({ where: { username: 'C' } });
  await db.user.update({ where: { id: actor.id }, data: { role: 'BARISTA' } });
  await json(call('discount', input, id), 403);
  await db.user.update({ where: { id: actor.id }, data: { role: 'CASHIER' } });
  expect(await db.auditLog.count({ where: { targetId: id, action: 'DISCOUNT_REMOVE' } })).toBe(1);
  const log = await db.auditLog.findMany({ where: { targetId: id } });
  expect(JSON.stringify([log, response])).not.toContain(JSON.stringify(approval.pin));
  expect(JSON.stringify([log, response])).not.toMatch(/"pin"|approvalPinHash/i);
});

it('TC-019 trả trước duyệt lại, giảm hết vẫn ghi ca thu', async () => {
  const approval = await pinFor('O');
  const discount = { type: 'PERCENT', value: 100, reason: 'a'.repeat(200) };
  const data = { ...draft(2), paymentMode: 'PAY_FIRST', payments: [], discount };
  await json(call('create', data), 403);
  await json(call('create', { ...data, discount: { ...discount, approval, verified: true } }), 400);
  await json(call('create', { ...data, discount: { ...discount, approval }, payments: [cash()] }), 400);
  const result = await json(call('create', { ...data, discount: { ...discount, approval } }), 201);
  expect(result.order).toMatchObject({ status: 'PAID', total: 0, payments: [] });
  const row = await db.order.findUniqueOrThrow({ where: { id: result.order.id } });
  expect(row.paidShiftId).toBe(row.shiftId);
  expect(row.discountApprovedBy).toBe(approval.approverId);
  expect((await json(call('cancel', { ...key(), version: 1, reason }, row.id), 409)).error.code).toBe('ORDER_NOT_OPEN');
  await json(call('create', { ...draft(3), paymentMode: 'PAY_FIRST', payments: [cash(96000)],
    discount: { type: 'AMOUNT', value: 24000, reason } }, '', 'M'), 201);
});

it('BR-19 năm lần sai qua API-24 khóa và không đổi đơn', async () => {
  const { id } = await sale(4);
  const approval = await pinFor('M');
  const bad = { ...approval, pin: String(Number(approval.pin) - 1).padStart(6, '0') };
  const send = (a: typeof approval) => call('discount', { ...key(), version: 1,
    discount: { ...reduction().discount, approval: a } }, id);
  for (let i = 0; i < 5; i++) await json(send(bad), i === 4 ? 429 : 401);
  expect((await json(send(approval), 429)).error.code).toBe('PIN_LOCKED');
  expect(await db.auditLog.count({ where: { action: 'PIN_LOCKOUT' } })).toBe(1);
  expect((await db.order.findUniqueOrThrow({ where: { id } })).version).toBe(1);
});
