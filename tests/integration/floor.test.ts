import { beforeAll, expect, it, vi } from 'vitest';
import { setTimeout as delay } from 'node:timers/promises';
import type { Prisma } from '@/generated/prisma/client';
import { getDb } from '@/server/db';
import { generateSessionToken, hashSecret } from '@/server/crypto';
import { createDbSession } from '@/server/session';
import { subscribe } from '@/server/events';
import { seedLocal } from '../../prisma/seed-data';
import { GET } from '@/app/api/v1/floor/route';
import { POST as area } from '@/app/api/v1/areas/route';
import { POST as table } from '@/app/api/v1/tables/route';
import { PATCH as editArea } from '@/app/api/v1/areas/[id]/route';
import { PATCH as editTable } from '@/app/api/v1/tables/[id]/route';
import { lockAvailableTable } from '@/modules/floor/service';
import type { FloorDto } from '@/modules/floor/schemas';

const jar = vi.hoisted(() => ({ token: '' }));
vi.mock('next/headers', () => ({ cookies: async () => ({
  get: () => jar.token ? { value: jar.token } : undefined,
}) }));
const db = getDb();
const tokens: Record<string, string> = {};
const url = 'http://127.0.0.1/api/v1/floor';
const read = (query = '') => GET(new Request(url + query));
const floor = async (all = false): Promise<FloorDto> => (await read(all ? '?includeInactive=1' : '')).json();
const body = (data: unknown) => new Request(url, { method: 'POST', body: JSON.stringify(data) });
const at = (id: string) => ({ params: Promise.resolve({ id }) });
let createdBy: string;
let shiftId: string;

// Verify real overlap, rather than assuming a second request reached PostgreSQL.
async function waitForContender(tx: Prisma.TransactionClient) {
  const deadline = Date.now() + 3500;
  while (Date.now() < deadline) {
    const blocked = await tx.$queryRaw`SELECT 1 FROM pg_locks
      WHERE NOT granted AND pg_backend_pid() = ANY(pg_blocking_pids(pid)) LIMIT 1`;
    if (Array.isArray(blocked) && blocked.length) return;
    await delay(20);
  }
  throw new Error('No competing lock request observed');
}
beforeAll(async () => {
  const passwordHash = await hashSecret(generateSessionToken());
  for (const role of ['OWNER', 'MANAGER', 'CASHIER', 'BARISTA'] as const) {
    const user = await db.user.create({ data: { role, username: role.toLowerCase(), fullName: role, passwordHash } });
    tokens[role] = (await createDbSession(user.id)).rawToken;
    if (role === 'CASHIER') createdBy = user.id;
  }
  shiftId = (await db.shift.create({ data: { openedBy: createdBy, openingCash: 0 } })).id;
  await seedLocal(db, []);
  await seedLocal(db, []);
});

it('TC-006 API-14..16 enforce access before validation', async () => {
  expect((await read()).status).toBe(401);
  for (const role of Object.keys(tokens)) {
    jar.token = tokens[role]!;
    const admin = role === 'OWNER' || role === 'MANAGER';
    expect((await read()).status).toBe(role === 'BARISTA' ? 403 : 200);
    expect((await read('?includeInactive=1')).status).toBe(admin ? 200 : 403);
    for (const route of [area, table]) expect((await route(body({}))).status).toBe(admin ? 400 : 403);
    for (const route of [editArea, editTable]) expect((await route(body({}), at('x'))).status).toBe(admin ? 400 : 403);
  }
});

it('TC-011 stable 20 tables, normalized uniqueness, partial updates and inactive filters', async () => {
  jar.token = tokens.MANAGER!;
  const { areas } = await floor();
  expect(areas.map(a => a.tables.length)).toEqual([8, 6, 6]);
  expect(areas.flatMap(a => a.tables.map(t => t.name))).toEqual(Array.from({ length: 20 }, (_, i) => 'B' + String(i + 1).padStart(2, '0')));
  expect(areas.every(a => a.tables.every(t => t.status === 'EMPTY' && t.order === null))).toBe(true);
  const areaId = areas[0]!.id;
  for (const data of [{ name: ' ' }, { name: 'A', sortOrder: -1 }, { name: 'A', active: 1 }])
    expect((await area(body(data))).status).toBe(400);
  expect((await table(body({ areaId: 'missing', name: 'X' }))).status).toBe(400);
  expect((await editArea(body({ name: 'X' }), at('missing'))).status).toBe(404);
  expect((await area(body({ name: ' tầng 1 ' }))).status).toBe(409);
  const conflict = await table(body({ areaId, name: ' b01 ' }));
  expect(conflict.status).toBe(409);
  expect((await conflict.json()).error.code).toBe('NAME_TAKEN');
  const group = await area(body({ name: 'Sân', sortOrder: 5 }));
  expect(group.status).toBe(201);
  const newId = (await group.json()).id;
  const saved = await table(body({ areaId: newId, name: 'B01' }));
  expect(saved.status).toBe(201);
  const id = (await saved.json()).id;
  expect((await editTable(body({ areaId }), at(id))).status).toBe(409);
  expect((await editTable(body({ name: 'Đổi tên', active: false }), at(id))).status).toBe(200);
  expect((await floor()).areas.find(a => a.id === newId)?.tables).toEqual([]);
  expect((await editArea(body({ active: false }), at(newId))).status).toBe(200);
  expect((await floor()).areas.some(a => a.id === newId)).toBe(false);
  expect((await floor(true)).areas.find(a => a.id === newId)?.tables[0]).toMatchObject({ id, active: false, name: 'Đổi tên' });
  expect((await editTable(body({ areaId, active: true }), at(id))).status).toBe(200);
});

it('TC-012 holds the table while seating guests, rejects area disable and relocation, counts quantities', async () => {
  jar.token = tokens.OWNER!;
  const seat = await db.table.findFirstOrThrow({ where: { name: 'B02' } });
  const other = await db.area.findFirstOrThrow({ where: { id: { not: seat.areaId }, active: true } });
  const menu = await db.menuItem.findUniqueOrThrow({ where: { code: 'CF01' } });
  const events: string[] = [];
  const off = subscribe(event => events.push(event));
  try {
    let disable!: Promise<Response>;
    const order = await db.$transaction(async tx => {
      await lockAvailableTable(tx, seat.id);
      disable = editTable(body({ active: false }), at(seat.id));
      await waitForContender(tx);
      const order = await tx.order.create({ data: {
        tableId: seat.id, tableName: seat.name, code: 'ORD-20261222-0001', shiftId, createdBy, createdByName: 'C',
        serviceType: 'DINE_IN', paymentMode: 'PAY_LATER', draftStartedAt: new Date(), subtotal: 75000, total: 75000,
      } });
      const line = { orderId: order.id, batchNo: 1, menuItemId: menu.id, name: menu.name, basePrice: 25000, unitPrice: 25000 };
      const now = new Date();
      await tx.orderItem.createMany({ data: [
        { ...line, quantity: 2, lineTotal: 50000, sentAt: now, startedAt: now, doneAt: now, status: 'DONE' },
        { ...line, quantity: 1, lineTotal: 25000 },
        { ...line, quantity: 4, lineTotal: 100000, status: 'VOIDED', voidedAt: now,
          voidedBy: createdBy, voidApprovedBy: createdBy, voidReason: 'Wrong item' },
      ] });
      return order;
    });
    for (const result of [await disable, await editArea(body({ active: false }), at(seat.areaId)),
      await editTable(body({ areaId: other.id }), at(seat.id))]) {
      expect(result.status).toBe(409);
      expect((await result.json()).error.code).toBe('TABLE_OCCUPIED');
    }
    expect(events).toEqual([]);
    const current = (await floor()).areas.flatMap(a => a.tables).find(t => t.id === seat.id);
    expect(current?.status).toBe('OCCUPIED');
    expect(current?.order).toEqual({ id: order.id, code: order.code, submittedAt: order.submittedAt.toISOString(),
      total: 75000, doneCount: 2, itemCount: 3 });
    await expect(db.$transaction(tx => lockAvailableTable(tx, seat.id))).rejects.toMatchObject({ code: 'TABLE_OCCUPIED' });
    const free = await db.table.findFirstOrThrow({ where: { name: 'B03' } });
    expect((await editTable(body({ active: false }), at(free.id))).status).toBe(200);
    await expect(db.$transaction(tx => lockAvailableTable(tx, free.id))).rejects.toMatchObject({ code: 'TABLE_INACTIVE' });
    expect(events).toEqual(['floor.changed']);
  } finally { off(); }
});

it('TC-012 area disable wins first and a waiting order must recheck the area', async () => {
  jar.token = tokens.MANAGER!;
  const group = await db.area.create({ data: { name: 'Ngoài trời' } });
  const seat = await db.table.create({ data: { areaId: group.id, name: 'X' } });
  let pending!: Promise<unknown>;
  await db.$transaction(async tx => {
    await tx.area.update({ where: { id: group.id }, data: { active: false } });
    pending = db.$transaction(inner => lockAvailableTable(inner, seat.id)).catch((error: unknown) => error);
    await waitForContender(tx);
  });
  expect(await pending).toMatchObject({ status: 409, code: 'TABLE_INACTIVE' });
  expect((await floor()).areas.some(a => a.id === group.id)).toBe(false);
  expect((await floor(true)).areas.find(a => a.id === group.id)?.tables[0]?.active).toBe(true);
  expect((await editArea(body({ active: true }), at(group.id))).status).toBe(200);
  expect(await db.$transaction(tx => lockAvailableTable(tx, seat.id))).toMatchObject({ id: seat.id });
});

it('BR-10 prepaid dine-in does not reserve the table', async () => {
  jar.token = tokens.CASHIER!;
  const seat = await db.table.findFirstOrThrow({ where: { name: 'B04' } });
  const now = new Date();
  await db.order.create({ data: {
    tableId: seat.id, tableName: seat.name, code: 'ORD-20261222-0002', shiftId, createdBy, createdByName: 'C',
    serviceType: 'DINE_IN', paymentMode: 'PAY_FIRST', draftStartedAt: now, submittedAt: now,
    status: 'PAID', paidAt: now, paidBy: createdBy, paidByName: 'C', paidShiftId: shiftId, subtotal: 0, total: 0,
  } });
  const current = (await floor()).areas.flatMap(a => a.tables).find(t => t.id === seat.id);
  expect(current).toMatchObject({ status: 'EMPTY', order: null });
});
