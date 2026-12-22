import { randomInt } from 'node:crypto';
import { afterEach, beforeAll, expect } from 'vitest';
import { hashSecret } from '@/server/crypto';
import type { OrderDto } from '@/modules/orders/schemas';
import { call, db, draft, items, json, key, opening } from './pos';

beforeAll(async () => { await json(call('open', opening())); });

export async function pinFor(username: string) {
  const pin = String(randomInt(100000, 1000000));
  const { id } = await db.user.update({ where: { username }, data: { approvalPinHash: await hashSecret(pin) } });
  return { approverId: id, pin };
}

export const reason = 'Khách đổi món';
export const reduction = (value = 10, type = 'PERCENT', version = 1) =>
  ({ ...key(), version, discount: { type, value, reason } });

export async function sale(index: number, lines = items): Promise<OrderDto> {
  return (await json(call('create', { ...draft(index), items: lines }), 201)).order;
}

export async function balances() {
  const orders = await db.order.findMany({ include: { orderItemOrderIdRows: true } });
  for (const o of orders) {
    const active = o.orderItemOrderIdRows.filter(l => l.status !== 'VOIDED');
    expect(active.reduce((s, l) => s + l.lineTotal, 0)).toBe(o.subtotal);
    expect(o.total).toBe(o.subtotal - o.discountAmount);
  }
}
afterEach(balances);
