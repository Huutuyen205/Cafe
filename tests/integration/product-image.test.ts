import { beforeAll, beforeEach, afterEach, expect, it, vi } from 'vitest';
import sharp from 'sharp';
import { getDb } from '@/server/db';
import { createDbSession } from '@/server/session';
import { PUT, DELETE } from '@/app/api/v1/catalog/items/[id]/image/route';
import { catalog, createItem, updateItem } from '@/modules/catalog/service';
import { priceItems } from '@/modules/orders/pricing';
import { publicMenu } from '@/modules/catalog/public-menu';

const jar = vi.hoisted(() => ({ token: '' }));
vi.mock('next/headers', () => ({ cookies: async () => ({
  get: () => jar.token ? { value: jar.token } : undefined,
  set: () => {},
}) }));
const db = getDb();
const tokens: Record<string, string> = {};
const base = 'https://fixture.supabase.co';
const files = new Map<string, Uint8Array>();
let png: Uint8Array<ArrayBuffer>;
const request = (image = 'none', body = png, mime = 'image/png') => new Request('http://localhost/image', {
  method: 'PUT', headers: { 'X-Current-Image': image, 'Content-Type': mime }, body,
});
const ctx = (id: string) => ({ params: Promise.resolve({ id }) });
const fakeStorage = vi.fn(async (url: string, init: RequestInit) => {
  const path = base + '/storage/v1/object/menu-images';
  if (new Headers(init.headers).get('apikey') !== 'fixture-only') return new Response(null, { status: 403 });
  if (init.method === 'POST' && url.startsWith(path + '/')) {
    files.set(url.slice(path.length + 1), init.body as Uint8Array);
  } else if (init.method === 'DELETE' && url === path) {
    for (const key of JSON.parse(String(init.body)).prefixes) files.delete(key);
  } else return new Response(null, { status: 400 });
  return new Response('{}');
});
beforeAll(async () => {
  png = new Uint8Array(await sharp({ create: { width: 1200, height: 600, channels: 3, background: 'red' } }).png().toBuffer());
  for (const role of ['OWNER', 'MANAGER', 'BARISTA', 'CASHIER'] as const) {
    const user = await db.user.create({ data: { username: role, fullName: role, role, passwordHash: 'fixture' } });
    tokens[role] = (await createDbSession(user.id)).rawToken;
  }
  const category = await db.category.create({ data: { name: 'Ảnh' } });
  await db.menuItem.createMany({ data: ['A', 'B', 'C'].map(id => ({
    id, code: id, name: id, categoryId: category.id, basePrice: 55000,
  })) });
});
beforeEach(() => {
  vi.stubEnv('SUPABASE_URL', base);
  vi.stubEnv('SUPABASE_SECRET_KEY', 'fixture-only');
  vi.stubGlobal('fetch', fakeStorage);
  fakeStorage.mockClear();
  jar.token = tokens.OWNER!;
});
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

it('protects both commands and rejects malformed, mislabeled and oversized images before uploading', async () => {
  for (const role of ['', 'CASHIER', 'BARISTA']) {
    jar.token = tokens[role] ?? '';
    for (const run of [PUT, DELETE]) expect((await run(request(), ctx('A'))).status).toBe(role ? 403 : 401);
  }
  jar.token = tokens.MANAGER!;
  expect((await PUT(request(), ctx('missing'))).status).toBe(404);
  expect((await PUT(request('none', png, 'image/jpeg'), ctx('A'))).status).toBe(400);
  expect((await PUT(request('none', new TextEncoder().encode('<svg/>')), ctx('A'))).status).toBe(400);
  expect((await PUT(request('none', new Uint8Array(4194305)), ctx('A'))).status).toBe(413);
  vi.stubEnv('SUPABASE_SECRET_KEY', '');
  expect((await PUT(request(), ctx('A'))).status).toBe(503);
  expect(fakeStorage).not.toHaveBeenCalled();
});

it('converts to WebP, publishes only the public URL, keeps prices and removes old objects after commit', async () => {
  const read = async () => (await catalog(false)).categories[0]!.items.find(i => i.id === 'A')!;
  const initial = await read();
  const first = await PUT(request(), ctx('A'));
  expect(first.status).toBe(200);
  const { imageUrl } = await first.json();
  expect(imageUrl).toMatch(/^https:\/\/fixture\.supabase\.co\/storage\/v1\/object\/public\/menu-images\/[a-f0-9]{32}\.webp$/);
  const key = imageUrl.split('/').pop();
  expect(await sharp(files.get(key)).metadata()).toMatchObject({ format: 'webp', width: 960, height: 480 });
  expect(await read()).toEqual({ ...initial, imageUrl });
  const menu = await publicMenu();
  expect(menu.categories[0]!.items.find(i => i.id === 'A')).toMatchObject({ imageUrl });
  expect(JSON.stringify(menu)).not.toContain('fixture-only');
  jar.token = tokens.MANAGER!;
  fakeStorage.mockResolvedValueOnce(new Response(null, { status: 500 }));
  expect((await PUT(request(imageUrl), ctx('A'))).status).toBe(503);
  expect((await read()).imageUrl).toBe(imageUrl);
  const second = await PUT(request(imageUrl), ctx('A'));
  const next = (await second.json()).imageUrl;
  expect(next).not.toBe(imageUrl);
  expect(files.has(key)).toBe(false);
  expect((await DELETE(request(imageUrl), ctx('A'))).status).toBe(409);
  expect((await DELETE(request(next), ctx('A'))).status).toBe(200);
  expect(await read()).toEqual(initial);
  expect(files.size).toBe(0);
  expect(await db.auditLog.count({ where: { targetId: 'A' } })).toBe(3);
});

it('accepts just one concurrent edit and keeps its object', async () => {
  const results = await Promise.all([PUT(request(), ctx('B')), PUT(request(), ctx('B'))]);
  expect(results.map(r => r.status).sort()).toEqual([200, 409]);
  const saved = await db.menuItem.findUniqueOrThrow({ where: { id: 'B' } });
  expect([...files.keys()]).toEqual([saved.imageKey]);
});

it('keeps the catalog and POS usable before the photo migration', async () => {
  // This suite has its own disposable database. Hide the new column without deleting data.
  await db.$executeRaw`ALTER TABLE menu_items RENAME COLUMN image_key TO pending_image_key`;
  try {
    const group = (await catalog(false, 3000)).categories[0]!;
    expect(group.items[0]).not.toHaveProperty('imageUrl');
    expect((await PUT(request(), ctx('A'))).status).toBe(503);
    expect(fakeStorage).not.toHaveBeenCalled();
    const actor = await db.user.findFirstOrThrow({ where: { role: 'OWNER' } });
    const created = await db.$transaction(tx => createItem(tx, {
      categoryId: group.id, name: 'Test', basePrice: 10000, code: 'OLD', sizes: [],
    }, actor.id));
    await db.$transaction(tx => updateItem(tx, {
      basePrice: 12000, priceVersion: created.priceVersion,
    }, created.id, actor.id));
    const result = await db.$transaction(tx => priceItems(tx, [
      { menuItemId: created.id, quantity: 2, modifierIds: [] },
    ]));
    expect(result.subtotal).toBe(24000);
  } finally {
    await db.$executeRaw`ALTER TABLE menu_items RENAME COLUMN pending_image_key TO image_key`;
  }
});
