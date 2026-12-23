import { Client } from 'pg';
import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { getDb } from '@/server/db';
import { GET } from '@/app/api/v1/public/menu/route';
import { publicMenu } from '@/modules/catalog/public-menu';

const db = getDb();
const secrets = ['MA-NOI-BO', '970499', '99887766', 'CHU TAI KHOAN'];
let clock = Date.now();
const wait = (ms: number) => vi.setSystemTime(clock += ms);

beforeAll(async () => {
  vi.stubEnv('STORE_NAME', 'Quán Thử');
  vi.stubEnv('STORE_ADDRESS', '1 Đường Thử');
  vi.stubEnv('VIETQR_BANK_BIN', secrets[1]);
  vi.stubEnv('VIETQR_ACCOUNT_NO', secrets[2]);
  vi.stubEnv('VIETQR_ACCOUNT_NAME', secrets[3]);
  const groups = [{ id: 'g1', name: 'Cà phê' }, { id: 'g2', name: 'Ẩn', status: 'HIDDEN' as const }, { id: 'g3', name: 'Trống' }];
  await db.category.createMany({ data: groups });
  const item = (id: string, categoryId: string, name: string, status: 'AVAILABLE' | 'OUT_OF_STOCK' | 'ARCHIVED') =>
    ({ id, categoryId, name, status, code: secrets[0] + id.toUpperCase(), basePrice: 25000 });
  await db.menuItem.createMany({ data: [
    item('i1', 'g1', 'Bạc xỉu', 'AVAILABLE'), item('i2', 'g1', 'Cà phê đen', 'OUT_OF_STOCK'),
    item('i3', 'g1', 'Món ngừng bán', 'ARCHIVED'), item('i4', 'g2', 'Món ẩn', 'AVAILABLE'),
  ] });
  await db.sizeOption.createMany({ data: [
    { id: 's1', menuItemId: 'i1', name: 'L', extraPrice: 5000 },
    { id: 's2', menuItemId: 'i1', name: 'Cũ', extraPrice: 1000, status: 'INACTIVE' },
  ] });
  await db.modifier.create({ data: { id: 't1', name: 'Trân châu', price: 5000, status: 'OUT_OF_STOCK' } });
});
// Only the clock is faked. Each test starts after any earlier result has expired.
beforeEach(() => { vi.useFakeTimers({ toFake: ['Date'] }); wait(60_000); });
afterEach(() => { vi.restoreAllMocks(); vi.useRealTimers(); });

it('needs no login and exposes only guest fields', async () => {
  const response = await GET();
  expect(response.status).toBe(200);
  expect(response.headers.get('cache-control')).toBe('no-store');
  const text = await response.text();
  for (const secret of secrets) expect(text).not.toContain(secret);
  expect(JSON.parse(text)).toStrictEqual({
    store: { name: 'Quán Thử', address: '1 Đường Thử' },
    categories: [{ id: 'g1', name: 'Cà phê', items: [
      { id: 'i1', name: 'Bạc xỉu', basePrice: 25000, available: true, sizes: [{ id: 's1', name: 'L', extraPrice: 5000 }] },
      { id: 'i2', name: 'Cà phê đen', basePrice: 25000, available: false, sizes: [] },
    ] }],
    toppings: [{ id: 't1', name: 'Trân châu', price: 5000, available: false }],
  });
});

it('a burst of guests shares one read, then stock changes appear', async () => {
  const reads = vi.spyOn(db, '$transaction');
  await Promise.all(Array.from({ length: 50 }, () => publicMenu()));
  await db.menuItem.update({ where: { id: 'i1' }, data: { status: 'OUT_OF_STOCK' } });
  wait(4_999);
  expect((await publicMenu()).categories[0]!.items[0]!.available).toBe(true);
  expect(reads).toHaveBeenCalledTimes(1);
  wait(1);
  expect((await publicMenu()).categories[0]!.items[0]!.available).toBe(false);
  expect(reads).toHaveBeenCalledTimes(2);
});

it('a failure hides its cause, rests, then recovers', async () => {
  const reads = vi.spyOn(db, '$transaction').mockRejectedValueOnce(new Error('password=' + secrets[2]));
  const failed = await GET();
  expect(failed.status).toBe(500);
  expect(await failed.json()).toStrictEqual({ error: {
    code: 'INTERNAL_SERVER_ERROR', message: 'Đã xảy ra lỗi hệ thống, vui lòng thử lại.',
  } });
  wait(1_999);
  expect((await GET()).status).toBe(500);
  expect(reads).toHaveBeenCalledTimes(1);
  wait(1);
  expect((await GET()).status).toBe(200);
});

it('a read that never returns answers 503, runs alone and is abandoned later', async () => {
  const reads = vi.spyOn(db, '$transaction').mockReturnValueOnce(new Promise(() => {}) as never);
  await expect(publicMenu(50)).rejects.toMatchObject({ status: 503, code: 'MENU_BUSY' });
  wait(14_999);
  await expect(publicMenu(50)).rejects.toMatchObject({ status: 503 });
  expect(reads).toHaveBeenCalledTimes(1);
  wait(1);
  await expect(publicMenu()).resolves.toBeTruthy();
});

it('PostgreSQL stops a blocked read and frees the connection', async () => {
  const holder = new Client({ connectionString: process.env.DATABASE_URL });
  await holder.connect();
  try {
    await holder.query('BEGIN; LOCK TABLE modifiers IN ACCESS EXCLUSIVE MODE');
    const start = performance.now();
    expect((await GET()).status).toBe(500);
    expect(performance.now() - start).toBeLessThan(5_500);
    // Observe the timeout while the lock still blocks any unfinished query.
    await holder.query('SELECT pg_stat_clear_snapshot()');
    const { rows } = await holder.query(`SELECT count(*)::int AS n FROM pg_stat_activity
      WHERE datname=current_database() AND wait_event_type='Lock'`);
    expect(rows[0].n).toBe(0);
    await holder.query('COMMIT');
  } finally { await holder.end(); }
  wait(2_001);
  expect((await GET()).status).toBe(200);
});
