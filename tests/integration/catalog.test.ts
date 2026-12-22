import { beforeAll, expect, it, vi } from 'vitest';
import { getDb } from '@/server/db';
import { hashSecret, generateSessionToken } from '@/server/crypto';
import { createDbSession } from '@/server/session';
import { subscribe } from '@/server/events';
import { GET } from '@/app/api/v1/catalog/route';
import { POST as category } from '@/app/api/v1/catalog/categories/route';
import { PATCH as editCategory } from '@/app/api/v1/catalog/categories/[id]/route';
import { POST as item } from '@/app/api/v1/catalog/items/route';
import { PATCH as edit } from '@/app/api/v1/catalog/items/[id]/route';
import { POST as topping } from '@/app/api/v1/catalog/modifiers/route';
import { PATCH as editTopping } from '@/app/api/v1/catalog/modifiers/[id]/route';
import { PATCH as stock } from '@/app/api/v1/catalog/items/[id]/availability/route';
import { PATCH as toppingStock } from '@/app/api/v1/catalog/modifiers/[id]/availability/route';

const jar = vi.hoisted(() => ({ token: '' }));
vi.mock('next/headers', () => ({ cookies: async () => ({
  get: () => jar.token ? { value: jar.token } : undefined,
}) }));
const db = getDb();
const tokens: Record<string, string> = {};
const url = 'http://127.0.0.1/api/v1/catalog';
const read = (all = false) => GET(new Request(url + (all ? '?includeArchived=1' : '')));
const body = (data: unknown) => new Request(url, { method: 'POST', body: JSON.stringify(data) });
const at = (id: string) => ({ params: Promise.resolve({ id }) });
const sizes = [{ name: 'M', extraPrice: 0 }, { name: 'L', extraPrice: 8000 }];
let categoryId: string;
const dish = (code: string) => ({ categoryId, name: 'Cà phê', code, basePrice: 35000, sizes });
beforeAll(async () => {
  const passwordHash = await hashSecret(generateSessionToken());
  for (const role of ['OWNER', 'MANAGER', 'CASHIER', 'BARISTA'] as const) {
    const user = await db.user.create({ data: { role, username: role.toLowerCase(), fullName: role, passwordHash } });
    tokens[role] = (await createDbSession(user.id)).rawToken;
  }
  categoryId = (await db.category.create({ data: { name: 'Cà phê' } })).id;
});

it('TC-006 catalog access matrix and strict availability payload', async () => {
  expect((await read()).status).toBe(401);
  for (const role of Object.keys(tokens)) {
    jar.token = tokens[role]!;
    expect((await read()).status).toBe(200);
    const admin = role === 'MANAGER' || role === 'OWNER';
    expect((await read(true)).status).toBe(admin ? 200 : 403);
    for (const route of [category, item, topping]) expect((await route(body({}))).status).toBe(admin ? 400 : 403);
    for (const route of [edit, editCategory, editTopping]) expect((await route(body({}), at('missing'))).status).toBe(admin ? 400 : 403);
    for (const route of [stock, toppingStock]) {
      expect((await route(body({ available: true, price: 0 }), at('missing'))).status).toBe(role === 'CASHIER' ? 403 : 400);
    }
  }
});

it('TC-008 validates money, handles concurrent duplicate codes and preserves omitted sizes', async () => {
  jar.token = tokens.MANAGER!;
  const data = dish('cf01');
  for (const basePrice of [-1, 1.5, 2147483648, '0']) expect((await item(body({ ...data, basePrice }))).status).toBe(400);
  expect((await item(body({ ...data, categoryId: 'missing' }))).status).toBe(400);
  const responses = await Promise.all([item(body(data)), item(body({ ...data, code: 'CF01' }))]);
  expect(responses.map(r => r.status).sort()).toEqual([201, 409]);
  expect((await responses.find(r => r.status === 409)!.json()).error.code).toBe('CODE_TAKEN');
  const created = await responses.find(r => r.status === 201)!.json();
  expect(created.code).toBe('CF01');
  const context = at(created.id);
  const first = created.sizes[0];
  const other = await (await item(body(dish('CF02')))).json();
  const invalid = await edit(body({ basePrice: 123, sizes: [other.sizes[0]] }), context);
  expect(invalid.status).toBe(400);
  expect((await db.menuItem.findUniqueOrThrow({ where: { id: created.id } })).basePrice).toBe(35000);
  expect((await edit(body({ sizes: [first, first] }), context)).status).toBe(400);
  const saved = await edit(body({ basePrice: 0, sizes: [first] }), context);
  expect(saved.status).toBe(200);
  expect((await saved.json()).sizes).toContainEqual(expect.objectContaining({ status: 'INACTIVE' }));
  expect((await edit(body({ name: 'Mới' }), context)).status).toBe(200);
  expect(await db.sizeOption.count({ where: { menuItemId: created.id, status: 'ACTIVE' } })).toBe(1);
});

it('TC-008 swaps size names atomically and rolls back duplicate sizes or overflowing prices', async () => {
  jar.token = tokens.OWNER!;
  const created = await (await item(body(dish('SWAP')))).json();
  const context = at(created.id);
  const [m, l] = created.sizes;
  const swapped = [{ ...m, name: 'L' }, { ...l, name: 'M' }];
  expect((await (await edit(body({ sizes: swapped }), context)).json()).sizes).toEqual(swapped);
  const events: string[] = [];
  const off = subscribe(event => events.push(event));
  try {
    const clash = await edit(body({ name: 'Rollback', sizes: [{ ...m, name: 'X' }, { ...l, name: 'x' }] }), context);
    expect(clash.status).toBe(409);
    expect((await clash.json()).error.code).toBe('NAME_TAKEN');
    expect((await edit(body({ basePrice: 2147483647 }), context)).status).toBe(400);
    expect(events).toEqual([]);
    expect(await db.menuItem.findUnique({ where: { id: created.id } })).toMatchObject({ name: 'Cà phê', basePrice: 35000 });
    expect((await edit(body({ sizes: [] }), context)).status).toBe(200);
    expect(await db.sizeOption.count({ where: { menuItemId: created.id, status: 'INACTIVE' } })).toBe(2);
  } finally { off(); }
});

it('TC-009/010, TC-033 stock changes notify after commit, archive blocks KDS, hidden groups stay private', async () => {
  jar.token = tokens.OWNER!;
  const group = await (await category(body({ name: 'Trà' }))).json();
  expect((await category(body({ name: ' trà ' }))).status).toBe(409);
  const tea = await (await item(body({ ...dish('TR01'), categoryId: group.id }))).json();
  const extra = await (await topping(body({ name: 'Kem', price: 0 }))).json();
  expect((await editTopping(body({ price: 5000 }), at(extra.id))).status).toBe(200);
  jar.token = tokens.BARISTA!;
  const events: string[] = [];
  const off = subscribe(event => events.push(event));
  try {
    for (const [route, id] of [[stock, tea.id], [toppingStock, extra.id]] as const) {
      const response = await route(body({ available: false }), at(id));
      expect((await response.json()).status).toBe('OUT_OF_STOCK');
    }
    expect(events).toEqual(['catalog.changed', 'catalog.changed']);
    const menu = await (await read()).json();
    expect(menu.modifiers[0]).toEqual({ id: extra.id, name: 'Kem', price: 5000, status: 'OUT_OF_STOCK' });
    expect((await stock(body({ available: true }), at(tea.id))).status).toBe(200);
    jar.token = tokens.OWNER!;
    expect((await edit(body({ status: 'ARCHIVED' }), at(tea.id))).status).toBe(200);
    const count = events.length;
    const blocked = await stock(body({ available: true }), at(tea.id));
    expect(blocked.status).toBe(409);
    expect((await blocked.json()).error.code).toBe('ITEM_ARCHIVED');
    expect((await stock(body({ available: true }), at('missing'))).status).toBe(404);
    expect(events).toHaveLength(count);
    expect(JSON.stringify(await (await read()).json())).not.toContain(tea.id);
    expect((await editCategory(body({ status: 'HIDDEN' }), at(group.id))).status).toBe(200);
    expect(JSON.stringify(await (await read()).json())).not.toContain(group.id);
    expect(JSON.stringify(await (await read(true)).json())).toContain(tea.id);
  } finally { off(); }
});
