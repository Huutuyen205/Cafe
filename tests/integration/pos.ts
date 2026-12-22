import { randomUUID } from 'node:crypto';
import { AsyncLocalStorage } from 'node:async_hooks';
import { beforeAll, expect, vi } from 'vitest';
import { getDb } from '@/server/db';
import { createDbSession } from '@/server/session';
import { generateSessionToken, hashSecret } from '@/server/crypto';
import { seedLocal } from '../../prisma/seed-data';
import { GET as list, POST as create } from '@/app/api/v1/orders/route';
import { GET as detail } from '@/app/api/v1/orders/[id]/route';
import { POST as add } from '@/app/api/v1/orders/[id]/items/route';
import { POST as pay } from '@/app/api/v1/orders/[id]/pay/route';
import { POST as reserve } from '@/app/api/v1/orders/reserve-code/route';
import { GET as current } from '@/app/api/v1/shifts/current/route';
import { POST as open } from '@/app/api/v1/shifts/open/route';
import { GET as store } from '@/app/api/v1/store/route';
import { GET as floor } from '@/app/api/v1/floor/route';
import { PATCH as area } from '@/app/api/v1/areas/[id]/route';
import { PATCH as table } from '@/app/api/v1/tables/[id]/route';
import { PATCH as stock } from '@/app/api/v1/catalog/items/[id]/availability/route';
import { PATCH as topping } from '@/app/api/v1/catalog/modifiers/[id]/availability/route';
import type { ItemInput } from '@/modules/orders/schemas';

import { POST as discount } from '@/app/api/v1/orders/[id]/discount/route';
import { POST as cancel } from '@/app/api/v1/orders/[id]/void/route';
import { POST as transfer } from '@/app/api/v1/orders/[id]/transfer/route';
import { POST as split } from '@/app/api/v1/orders/[id]/split/route';
import { POST as merge } from '@/app/api/v1/orders/[id]/merge/route';
import { POST as voidItem } from '@/app/api/v1/orders/[id]/items/[itemId]/void/route';
import { GET as queue } from '@/app/api/v1/kds/queue/route';
import { PATCH as progress } from '@/app/api/v1/kds/items/route';
import { POST as ack } from '@/app/api/v1/kds/ack/route';
import { GET as stream } from '@/app/api/v1/events/stream/route';
import { POST as close } from '@/app/api/v1/shifts/current/close/route';
import { POST as explain } from '@/app/api/v1/shifts/[id]/explanation/route';
import { GET as shifts } from '@/app/api/v1/shifts/route';
import { GET as shift } from '@/app/api/v1/shifts/[id]/route';
import { GET as revenue } from '@/app/api/v1/reports/revenue/route';
import { GET as top } from '@/app/api/v1/reports/top-items/route';
import { GET as voids } from '@/app/api/v1/reports/voids/route';
import { GET as audit } from '@/app/api/v1/audit-logs/route';

const jar = new AsyncLocalStorage<string>();
vi.mock('next/headers', () => ({ cookies: async () => ({
  get: () => jar.getStore() ? { value: jar.getStore() } : undefined,
}) }));
const routes = { close, explain, shifts, shift, revenue, top, voids, audit, queue, progress, ack, stream, discount, cancel, transfer, split, merge, voidItem, list, create, detail, add, pay, reserve, current, open, store, floor, area, table, stock, topping };
export const db = getDb();
const tokens: Record<string, string> = {};
export const tables: { id: string; areaId: string }[] = [];
export const items: ItemInput[] = [];
export const key = () => ({ idempotencyKey: randomUUID() });
export const opening = () => ({ ...key(), openingCash: 200000 });
export const draft = (index = 0) => ({
  ...key(), items, tableId: tables[index]!.id, paymentMode: 'PAY_LATER', serviceType: 'DINE_IN',
  draftStartedAt: new Date().toISOString(),
});
export const cash = (amount = 120000) => ({ method: 'CASH', amount, receivedAmount: amount });
export const payment = () => ({ ...key(), version: 1, payments: [cash()] });

export function call(route: keyof typeof routes, body: unknown = {}, id = '', user = 'C', query = '', itemId = '') {
  const req = new Request('http://127.0.0.1/api/v1/' + route + query, { method: 'POST', body: JSON.stringify(body) });
  return jar.run(tokens[user] ?? '', () => routes[route](req, { params: Promise.resolve({ id, itemId }) }));
}

export async function json(response: Promise<Response>, status = 200) {
  const res = await response;
  const value = await res.json();
  expect(res.status, JSON.stringify(value.error)).toBe(status);
  return value;
}

beforeAll(async () => {
  const passwordHash = await hashSecret(generateSessionToken());
  for (const [username, role] of Object.entries({ C: 'CASHIER', C2: 'CASHIER', M: 'MANAGER', O: 'OWNER', B: 'BARISTA' } as const)) {
    const user = await db.user.create({ data: { username, role, fullName: username, passwordHash } });
    tokens[username] = (await createDbSession(user.id)).rawToken;
  }
  await seedLocal(db, []);
  tables.push(...await db.table.findMany({ orderBy: { name: 'asc' } }));
  const pearl = await db.modifier.findFirstOrThrow({ where: { name: 'Trân châu' } });
  for (const code of ['CF01', 'TR01', 'BN01']) {
    const { id } = await db.menuItem.findUniqueOrThrow({ where: { code } });
    const coffee = code === 'CF01';
    const size = await db.sizeOption.findFirst({ where: { menuItemId: id, name: coffee ? 'L' : 'M' } });
    items.push({ menuItemId: id, sizeOptionId: size?.id, modifierIds: coffee ? [pearl.id] : [], quantity: coffee ? 2 : 1 });
  }
});

export async function closeFixture(variance = 0) {
  const shift = await db.shift.findFirstOrThrow({ where: { status: 'OPEN' } });
  const cash = await db.payment.aggregate({ where: { shiftId: shift.id, method: 'CASH' }, _sum: { amount: true } });
  const expectedCash = shift.openingCash + (cash._sum.amount ?? 0);
  return db.shift.update({ where: { id: shift.id }, data: {
    status: 'CLOSED', closedAt: new Date(), closedBy: shift.openedBy,
    expectedCash, countedCash: expectedCash + variance, variance,
  } });
}
