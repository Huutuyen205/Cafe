import { randomUUID } from 'node:crypto';
import { Client } from 'pg';
import { beforeAll, expect, it } from 'vitest';
import { getDb } from '@/server/db';
import { withIdempotency } from '@/server/idempotency';

const db = getDb();
let userId: string;
beforeAll(async () => {
  const user = await db.user.create({ data: {
    username: 'gioihan', fullName: 'Giới hạn', role: 'CASHIER', passwordHash: 'x' } });
  userId = user.id;
});

const run = async (key: string, sql: string) => {
  return withIdempotency({ key, userId, action: 'POST', path: '/thu', body: {} }, async tx => {
    await tx.$executeRawUnsafe(sql);
    return { status: 200, body: { ok: true } };
  });
};

it.concurrent('BUG-085: a command slower than 5 seconds still commits once', async () => {
  const key = randomUUID();
  expect(await run(key, 'SELECT pg_sleep(6)')).toEqual({ status: 200, body: { ok: true } });
  const start = performance.now();
  expect(await run(key, 'SELECT pg_sleep(6)')).toEqual({ status: 200, body: { ok: true } });
  expect(performance.now() - start).toBeLessThan(3_000);
});

it.concurrent('BUG-085: a command blocked on a lock stops and leaves nothing behind', async () => {
  const holder = new Client({ connectionString: process.env.DATABASE_URL });
  await holder.connect();
  const key = randomUUID();
  try {
    await holder.query('SELECT pg_advisory_lock(424242)');
    const start = performance.now();
    await expect(run(key, 'SELECT pg_advisory_xact_lock(424242)')).rejects.toThrow(/55P03|lock timeout/i);
    expect(performance.now() - start).toBeLessThan(10_500);
    const { rows } = await holder.query(`SELECT count(*)::int AS n FROM pg_locks
      WHERE NOT granted AND locktype='advisory'
        AND database=(SELECT oid FROM pg_database WHERE datname=current_database())
        AND classid=0 AND objid=424242 AND objsubid=1`);
    expect(rows[0].n).toBe(0);
  } finally { await holder.end(); }
  expect(await db.idempotencyKey.count({ where: { key } })).toBe(0);
  expect((await run(key, 'SELECT 1')).status).toBe(200);
});
