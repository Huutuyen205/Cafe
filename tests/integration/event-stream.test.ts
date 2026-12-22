import { afterEach, beforeAll, expect, it } from 'vitest';
import { eventStream } from '@/server/event-stream';
import { publish } from '@/server/events';
import type { AuthenticatedContext } from '@/server/session';
import { call, db, json, opening } from './pos';

const listeners = () => (globalThis as { cafeListeners?: Set<unknown> }).cafeListeners?.size ?? 0;
const text = async (reader: ReadableStreamDefaultReader<Uint8Array>) => {
  const { value, done } = await reader.read();
  return done ? null : new TextDecoder().decode(value);
};
async function login(username: string) {
  const { id, role } = await db.user.findUniqueOrThrow({ where: { username } });
  const session = await db.session.findFirstOrThrow({ where: { userId: id } });
  return { sessionId: session.id, user: { id, role }, expiresAt: session.expiresAt } as AuthenticatedContext;
}

beforeAll(async () => { await json(call('open', opening())); });
afterEach(() => { expect(listeners()).toBe(0); });

it('API-43 mọi vai trò đăng nhập nhận loại sự kiện, người lạ bị chặn', async () => {
  await json(call('stream', {}, '', ''), 401);
  for (const user of ['B', 'C', 'M', 'O']) {
    const res = await call('stream', {}, '', user);
    expect(res.headers.get('content-type')).toContain('text/event-stream');
    expect(res.headers.get('cache-control')).toContain('no-transform');
    const reader = res.body!.getReader();
    expect(await text(reader)).toBe('retry: 3000\n\n');
    publish('kds.changed');
    publish('catalog.changed');
    expect(await text(reader)).toBe('event: kds.changed\ndata: {}\n\n');
    expect(await text(reader)).toBe('event: catalog.changed\ndata: {}\n\n');
    await reader.cancel();
    expect(listeners()).toBe(0);
  }
});

it('API-43 ngắt mạng và màn hình treo đều được dọn', async () => {
  const auth = await login('B');
  const abort = new AbortController();
  const reader = eventStream(auth, abort.signal).getReader();
  await text(reader);
  abort.abort();
  expect(await text(reader)).toBeNull();
  expect(listeners()).toBe(0);
  const already = eventStream(auth, abort.signal).getReader();
  expect(await text(already)).toBeNull();
  eventStream(auth, new AbortController().signal);
  for (let i = 0; i < 200; i++) publish('kds.changed');
  expect(listeners()).toBe(0);
});

async function closesWithin(reader: ReadableStreamDefaultReader<Uint8Array>, ms: number) {
  const start = performance.now();
  while (await text(reader) !== null);
  expect(performance.now() - start).toBeLessThan(ms);
  expect(listeners()).toBe(0);
}

it('API-43 đóng khi thu hồi phiên, hết hạn, khóa tài khoản hoặc đổi vai trò', async () => {
  const auth = await login('C2');
  const session = { where: { id: auth.sessionId } };
  const user = { where: { id: auth.user.id } };
  const cases = [
    [() => db.session.update({ ...session, data: { revokedAt: new Date() } }),
      () => db.session.update({ ...session, data: { revokedAt: null } })],
    [() => db.session.update({ ...session, data: { expiresAt: new Date(Date.now() - 1000) } }),
      () => db.session.update({ ...session, data: { expiresAt: auth.expiresAt } })],
    [() => db.user.update({ ...user, data: { status: 'LOCKED' } }), () => db.user.update({ ...user, data: { status: 'ACTIVE' } })],
    [() => db.user.update({ ...user, data: { role: 'BARISTA' } }), () => db.user.update({ ...user, data: { role: 'CASHIER' } })],
  ] as const;
  for (const [change, restore] of cases) {
    const reader = eventStream(auth, new AbortController().signal, { beatMs: 100, limitMs: 1000 }).getReader();
    await text(reader);
    expect(await text(reader)).toBe(': ping\n\n');
    await change();
    await closesWithin(reader, 1500);
    await restore();
  }
});

it('BUG-045, 046 truy vấn kiểm phiên treo thì đóng đúng hạn và trả kết nối database', async () => {
  const auth = await login('M');
  await db.$transaction(async tx => {
    await tx.$executeRaw`LOCK TABLE sessions IN ACCESS EXCLUSIVE MODE`;
    const readers = Array.from({ length: 12 }, () =>
      eventStream(auth, new AbortController().signal, { beatMs: 600, limitMs: 500 }).getReader());
    await Promise.all(readers.map(r => text(r)));
    const start = performance.now();
    await Promise.all(readers.map(async r => { while (await text(r) !== null); }));
    expect(performance.now() - start).toBeLessThan(1500);
    await expect.poll(async () => (await tx.$queryRaw<{ n: number }[]>`SELECT count(*)::int AS n FROM pg_stat_activity
      WHERE datname = current_database() AND wait_event_type = 'Lock'`)[0]!.n, { timeout: 3000 }).toBe(0);
  }, { timeout: 10_000 });
});

it('BUG-045 truy vấn kiểm phiên lỗi thì đóng, không gửi tiếp sự kiện', async () => {
  const auth = await login('M');
  await db.$executeRaw`ALTER TABLE sessions RENAME TO sessions_off`;
  try {
    const reader = eventStream(auth, new AbortController().signal, { beatMs: 50, limitMs: 1000 }).getReader();
    expect(await text(reader)).toBe('retry: 3000\n\n');
    await closesWithin(reader, 1500);
  } finally { await db.$executeRaw`ALTER TABLE sessions_off RENAME TO sessions`; }
});

it('BUG-046 cả nhóm kết nối đều bận thì luồng đóng và lượt chờ rời hàng đợi', async () => {
  const auth = await login('M');
  let release = () => {};
  const gate = new Promise<void>(resolve => { release = resolve; });
  let held = 0;
  const holders = Array.from({ length: 10 }, () => db.$transaction(async tx => {
    await tx.$executeRaw`SELECT 1`;
    held++;
    await gate;
  }, { maxWait: 5000, timeout: 20_000 }));
  try {
    await expect.poll(() => held, { timeout: 5000 }).toBe(10);
    const start = performance.now();
    const readers = Array.from({ length: 5 }, () =>
      eventStream(auth, new AbortController().signal, { beatMs: 300, limitMs: 200 }).getReader());
    // Queued behind the abandoned checks, this read is refused by the pool while every connection is still held.
    const waiting = expect(db.user.count()).rejects.toThrow();
    await Promise.all(readers.map(async r => { while (await text(r) !== null); }));
    expect(performance.now() - start).toBeLessThan(1500);
    await waiting;
    expect(performance.now() - start).toBeLessThan(7000);
    expect(held).toBe(10);
  } finally { release(); }
  await Promise.all(holders);
  // Nothing abandoned is left ahead of new work once connections return.
  const start = performance.now();
  await db.user.count();
  expect(performance.now() - start).toBeLessThan(1000);
}, 20_000);
