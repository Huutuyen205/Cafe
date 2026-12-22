import { beforeAll, expect, it } from 'vitest';
import { setTimeout as delay } from 'node:timers/promises';
import { getDb } from '@/server/db';
import { generateSessionToken, hashSecret } from '@/server/crypto';

const db = getDb();
let paidId: string, paidLineId: string, openId: string, openLineId: string;
let shiftId: string, menuItemId: string, modifierId: string;
const line = (orderId: string) => ({
  orderId, menuItemId, batchNo: 1, name: 'Coffee', quantity: 1,
  basePrice: 1000, unitPrice: 1000, lineTotal: 1000,
});
const payment = (orderId: string) => ({ orderId, shiftId, method: 'VIETQR' as const, amount: 1000 });

beforeAll(async () => {
  const owner = await db.user.create({ data: {
    username: 'owner', fullName: 'O', role: 'OWNER', passwordHash: await hashSecret(generateSessionToken()),
  } });
  shiftId = (await db.shift.create({ data: { openedBy: owner.id, openingCash: 0 } })).id;
  const group = await db.category.create({ data: { name: 'Drinks' } });
  menuItemId = (await db.menuItem.create({ data: { categoryId: group.id, name: 'Coffee', basePrice: 1000, code: 'CF' } })).id;
  modifierId = (await db.modifier.create({ data: { name: 'Milk', price: 100 } })).id;
  const area = await db.area.create({ data: { name: 'Floor' } });
  const table = await db.table.create({ data: { name: 'B01', areaId: area.id } });
  const now = new Date();
  const base = { createdBy: owner.id, createdByName: 'O', draftStartedAt: now, submittedAt: now,
    shiftId, subtotal: 1000, total: 1000 };
  await db.$transaction(async tx => {
    paidId = (await tx.order.create({ data: {
      ...base, code: 'ORD-20261222-0001', serviceType: 'TAKEAWAY', paymentMode: 'PAY_FIRST',
      status: 'PAID', paidAt: now, paidBy: owner.id, paidByName: 'O', paidShiftId: shiftId,
    } })).id;
    paidLineId = (await tx.orderItem.create({ data: line(paidId) })).id;
    await tx.payment.create({ data: { ...payment(paidId), method: 'CASH', receivedAmount: 1000 } });
  });
  openId = (await db.order.create({ data: {
    ...base, code: 'ORD-20261222-0002', serviceType: 'DINE_IN', paymentMode: 'PAY_LATER',
    tableId: table.id, tableName: table.name,
  } })).id;
  openLineId = (await db.orderItem.create({ data: line(openId) })).id;
});

it('BUG-016 rejects a late item on a prepaid order', async () => {
  await expect(db.orderItem.create({ data: line(paidId) })).rejects.toThrow('INV-6');
});

it('BUG-016 rejects moving an open item into a paid order', async () => {
  await expect(db.orderItem.update({ where: { id: openLineId }, data: { orderId: paidId } })).rejects.toThrow('INV-6');
  expect((await db.orderItem.findUniqueOrThrow({ where: { id: openLineId } })).orderId).toBe(openId);
});

it('BUG-016 rejects a late topping', async () => {
  await expect(db.orderItemModifier.create({ data: {
    orderItemId: paidLineId, modifierId, name: 'Milk', price: 100,
  } })).rejects.toThrow('INV-6');
});

it('BUG-016 rejects a different payment method added later', async () => {
  await expect(db.payment.create({ data: payment(paidId) })).rejects.toThrow('INV-6');
  expect(await db.payment.count({ where: { orderId: paidId } })).toBe(1);
});

it('BUG-016 rejects a receipt without a settled order', async () => {
  await expect(db.payment.create({ data: payment(openId) })).rejects.toThrow('INV-6');
});

it('BUG-016 permits prepaid toppings and split receipts, rejecting the wrong shift atomically', async () => {
  const { createdBy, createdByName } = await db.order.findUniqueOrThrow({ where: { id: paidId } });
  const now = new Date();
  const code = 'ORD-20261222-0003';
  const settle = (receiptShift: string) => db.$transaction(async tx => {
    const order = await tx.order.create({ data: {
      code, shiftId, createdBy, createdByName, draftStartedAt: now, submittedAt: now,
      serviceType: 'TAKEAWAY', paymentMode: 'PAY_FIRST', subtotal: 1100, total: 1100,
      status: 'PAID', paidAt: now, paidBy: createdBy, paidByName: createdByName, paidShiftId: shiftId,
    } });
    const item = await tx.orderItem.create({ data: { ...line(order.id), lineTotal: 1100 } });
    await tx.orderItemModifier.create({ data: { orderItemId: item.id, modifierId, name: 'Milk', price: 100 } });
    await tx.payment.createMany({ data: [
      { ...payment(order.id), method: 'CASH', amount: 100, receivedAmount: 100 },
      { ...payment(order.id), shiftId: receiptShift },
    ] });
    return order.id;
  });
  await expect(settle('wrong-shift')).rejects.toThrow('INV-6');
  expect(await db.order.findUnique({ where: { code } })).toBeNull();
  const id = await settle(shiftId);
  expect(await db.payment.count({ where: { orderId: id } })).toBe(2);
});

it('BUG-016 waits for a concurrent settlement then rejects the late line', async () => {
  const { createdBy, createdByName, tableId } = await db.order.findUniqueOrThrow({ where: { id: openId } });
  const { areaId } = await db.table.findUniqueOrThrow({ where: { id: tableId! } });
  const table = await db.table.create({ data: { areaId, name: 'B02' } });
  const { id } = await db.order.create({ data: {
    code: 'ORD-20261222-0004', tableId: table.id, tableName: table.name, shiftId,
    createdBy, createdByName, serviceType: 'DINE_IN', paymentMode: 'PAY_LATER',
    draftStartedAt: new Date(), subtotal: 1000, total: 1000,
  } });
  await db.orderItem.create({ data: line(id) });
  let pending!: Promise<unknown>;
  await db.$transaction(async tx => {
    await tx.order.update({ where: { id }, data: {
      status: 'PAID', paidAt: new Date(), paidBy: createdBy, paidByName: createdByName, paidShiftId: shiftId,
    } });
    await tx.payment.create({ data: payment(id) });
    pending = db.orderItem.create({ data: line(id) }).catch((error: unknown) => error);
    const deadline = Date.now() + 5000;
    while (Date.now() < deadline) {
      const waiting = await tx.$queryRaw<unknown[]>`SELECT 1 FROM pg_locks
        WHERE NOT granted AND pg_backend_pid() = ANY(pg_blocking_pids(pid)) LIMIT 1`;
      if (waiting.length) return;
      await delay(20);
    }
    throw new Error('No waiting insert observed');
  }, { timeout: 10000 });
  expect(await pending).toMatchObject({ message: expect.stringContaining('INV-6') });
  expect(await db.orderItem.count({ where: { orderId: id } })).toBe(1);
});
