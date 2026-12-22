import { beforeAll, expect, it, vi } from 'vitest';
import { Client } from 'pg';
import { randomInt } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import { toErrorResponse } from '@/server/errors';
import { getDb } from '@/server/db';
import { hashSecret, generateSessionToken, hmacSessionToken } from '@/server/crypto';
import { createDbSession } from '@/server/session';
import { POST as login } from '@/app/api/v1/auth/login/route';
import { POST as logout } from '@/app/api/v1/auth/logout/route';
import { POST as verify } from '@/app/api/v1/auth/verify-pin/route';
import { GET as list, POST as create } from '@/app/api/v1/users/route';
import { PATCH as update } from '@/app/api/v1/users/[id]/route';
import { GET as approvers } from '@/app/api/v1/auth/approvers/route';
import { GET as health } from '@/app/api/v1/health/route';
import { GET as me } from '@/app/api/v1/auth/me/route';

const scryptRuns = vi.hoisted(() => vi.fn());
vi.mock('node:crypto', async importOriginal => {
  const real = await importOriginal<typeof import('node:crypto')>();
  const scrypt = (secret: string, salt: string, length: number, done: (error: Error | null, key: Buffer) => void) => {
    scryptRuns(secret, length);
    real.scrypt(secret, salt, length, done);
  };
  return { ...real, scrypt };
});
const jar = vi.hoisted(() => ({ token: '', set: vi.fn() }));
vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: () => jar.token ? { value: jar.token } : undefined, set: jar.set,
  })
}));

const db = getDb();
const password = generateSessionToken();
const pin = String(randomInt(100000, 1000000));
const wrong = String((Number(pin) + 1) % 1000000).padStart(6, '0');
const ids: Record<string, string> = {};
const req = (body: unknown) => new Request('http://127.0.0.1/', { method: 'POST', body: JSON.stringify(body) });
const patch = (name: string, body: unknown) => update(req(body), { params: Promise.resolve({ id: ids[name]! }) });
async function as(name: string) {
  const session = await createDbSession(ids[name]!);
  jar.token = session.rawToken;
  return session;
}

beforeAll(async () => {
  const passwordHash = await hashSecret(password);
  const approvalPinHash = await hashSecret(pin);
  for (const role of ['OWNER', 'MANAGER', 'CASHIER', 'BARISTA'] as const) {
    const user = await db.user.create({
      data: {
        username: role.toLowerCase(), fullName: role, role, passwordHash,
        approvalPinHash: ['OWNER', 'MANAGER'].includes(role) ? approvalPinHash : null
      }
    });
    ids[role] = user.id;
  }
});

// Hold writes until requests really contend. A serialized implementation can
// already be waiting on a different lock before it reaches the held table.
async function race(table: 'users' | 'pin_attempt_lockouts', tasks: (() => Promise<Response>)[]) {
  const control = new Client({ connectionString: process.env.DATABASE_URL });
  await control.connect();
  try {
    await control.query('BEGIN');
    await control.query('LOCK TABLE ' + table + ' IN SHARE MODE');
    const requests = Promise.all(tasks.map(run => run()));
    const deadline = Date.now() + 10000;
    for (; ;) {
      const { rows } = await control.query("SELECT count(*)::int AS n FROM pg_stat_activity WHERE datname=current_database() AND wait_event_type='Lock'");
      if (rows[0].n >= tasks.length) break;
      if (Date.now() > deadline) throw new Error('Requests did not reach the lock barrier');
      await control.query('SELECT pg_stat_clear_snapshot()');
      await delay(15);
    }
    await control.query('COMMIT');
    return (await requests).map(r => r.status).sort();
  } finally {
    await control.end();
  }
}

it('TC-002 health distinguishes success and unavailable DB', async () => {
  expect((await health()).status).toBe(200);
  const query = vi.spyOn(db, '$queryRaw').mockRejectedValueOnce(new Error());
  try { expect((await health()).status).toBe(503); } finally { query.mockRestore(); }
});

it('TC-003 login, HMAC, logout and expiry for all roles', async () => {
  for (const username of ['owner', 'manager', 'cashier', 'barista']) {
    const response = await login(req({ username, password }));
    expect(response.status).toBe(200);
    const cookie = response.cookies.get('cafe_session')!;
    expect(cookie.httpOnly).toBe(true);
    expect(cookie.sameSite).toBe('lax');
    expect(cookie.maxAge).toBe(43200);
    jar.token = cookie.value;
    const tokenHash = hmacSessionToken(jar.token, process.env.SESSION_SECRET!);
    expect(await db.session.count({ where: { tokenHash } })).toBe(1);
    expect((await (await me()).json()).user.role).toBe(username.toUpperCase());
    await logout();
    expect((await me()).status).toBe(401);
  }
  await as('CASHIER');
  await db.session.updateMany({ where: { userId: ids.CASHIER }, data: { expiresAt: new Date(0) } });
  expect((await me()).status).toBe(401);
});

it('TC-003 BUG-005 both expiry clocks slide on non-me routes', async () => {
  await as('CASHIER');
  const tokenHash = hmacSessionToken(jar.token, process.env.SESSION_SECRET!);
  await db.session.update({ where: { tokenHash }, data: { expiresAt: new Date(Date.now() + 10000) } });
  jar.set.mockClear();
  expect((await approvers()).status).toBe(200);
  expect(jar.set).toHaveBeenCalledWith('cafe_session', jar.token, expect.objectContaining({ maxAge: 43200, httpOnly: true }));
  expect((await db.session.findUniqueOrThrow({ where: { tokenHash } })).expiresAt.getTime()).toBeGreaterThan(Date.now() + 43190000);
});

it('TC-004 BUG-004 five concurrent failures block correct password until expiry', async () => {
  const fail = () => login(req({ username: ' CASHIER ', password: generateSessionToken() }));
  const good = () => login(req({ username: 'cashier', password }));
  const responses = await Promise.all(Array.from({ length: 5 }, fail));
  expect(responses.map(r => r.status).sort()).toEqual([401, 401, 401, 401, 429]);
  const blocked = await good();
  expect(blocked.status).toBe(429);
  expect((await blocked.json()).error).toMatchObject({ code: 'LOGIN_LOCKED', details: { remainingSeconds: expect.any(Number) } });
  await db.loginAttemptLockout.update({ where: { username: 'cashier' }, data: { lockedUntil: new Date(0) } });
  expect((await good()).status).toBe(200);
  await as('OWNER');
  await patch('BARISTA', { status: 'LOCKED' });
  expect((await login(req({ username: 'barista', password }))).status).toBe(403);
  await patch('BARISTA', { status: 'ACTIVE' });
});

it('TC-006 BUG-006 filters list and rejects unauthorized roles', async () => {
  jar.token = '';
  expect((await list(req({}))).status).toBe(401);
  for (const role of ['BARISTA', 'CASHIER']) {
    await as(role);
    expect((await list(req({}))).status).toBe(403);
    expect((await create(req({}))).status).toBe(403);
  }
  await as('MANAGER');
  expect((await (await list(req({}))).json()).items.map((u: { role: string }) => u.role).sort()).toEqual(['BARISTA', 'CASHIER']);
  expect((await (await list(new Request('http://127.0.0.1/?role=OWNER'))).json()).items).toEqual([]);
  expect((await patch('OWNER', { fullName: 'blocked' })).status).toBe(403);
});

it('TC-048 BUG-007 broken JSON and duplicate usernames', async () => {
  await as('OWNER');
  const bad = await create(new Request('http://127.0.0.1/', { method: 'POST', body: '{' }));
  expect.soft(bad.status).toBe(400);
  const add = () => create(req({ username: 'staff', fullName: 'Staff', role: 'CASHIER', password }));
  expect(await race('users', [add, add])).toEqual([201, 409]);
});

it('TC-007 BUG-001 counts concurrent invalid PINs and rejects valid PIN during lock', async () => {
  await as('CASHIER');
  const send = (value: string) => verify(req({ approverId: ids.MANAGER, pin: value }));
  expect(await race('pin_attempt_lockouts', Array.from({ length: 5 }, () => () => send(wrong)))).toEqual([401, 401, 401, 401, 429]);
  expect(await db.pinAttemptLockout.count({ where: { failedCount: 5 } })).toBe(2);
  expect(await db.auditLog.count({ where: { action: 'PIN_LOCKOUT' } })).toBe(1);
  expect((await send(pin)).status).toBe(429);
  await db.pinAttemptLockout.updateMany({ data: { lockedUntil: new Date(0) } });
  expect((await send(pin)).status).toBe(200);
  expect(await db.pinAttemptLockout.count({ where: { failedCount: 0 } })).toBe(2);
});

it('TC-005 BUG-008 role and password changes revoke sessions', async () => {
  for (const body of [{ password: generateSessionToken() }, { role: 'BARISTA' }]) {
    const old = await as('CASHIER');
    await as('OWNER');
    expect((await patch('CASHIER', body)).status).toBe(200);
    jar.token = old.rawToken;
    expect((await me()).status).toBe(401);
  }
});

it('TC-005 BUG-002 preserves the last active owner under concurrent writes', async () => {
  ids.second = (await db.user.create({ data: { username: 'second', fullName: 'Second', role: 'OWNER', passwordHash: await hashSecret(password) } })).id;
  await as('OWNER');
  const results = await race('users', ['second', 'OWNER'].map(name => () => patch(name, { role: 'MANAGER' })));
  expect(await db.user.count({ where: { role: 'OWNER', status: 'ACTIVE' } })).toBe(1);
  expect(results.filter(code => code === 200)).toHaveLength(1);
});

it('TC-048 internal details stay out of logs and client responses', async () => {
  const sensitive = generateSessionToken();
  const log = vi.spyOn(console, 'error').mockImplementation(() => { });
  try {
    const response = toErrorResponse(new Error(sensitive));
    expect(response.status).toBe(500);
    expect((await response.text()).includes(sensitive)).toBe(false);
    expect(JSON.stringify(log.mock.calls).includes(sensitive)).toBe(false);
    const dto = JSON.stringify(await (await login(req({ username: 'owner', password }))).json());
    expect(dto.includes(password)).toBe(false);
    expect(dto).not.toMatch(/passwordHash|approvalPinHash|tokenHash/);
    const records = JSON.stringify(await db.auditLog.findMany());
    expect(records.includes(password)).toBe(false);
    expect(records.includes(jar.token)).toBe(false);
  } finally { log.mockRestore(); }
});

it('BUG-017 nhật ký nhân sự nêu đúng phần đã đổi, không lộ mật khẩu', async () => {
  await as('OWNER');
  const id = (await db.user.create({ data: { username: 'nhatky', fullName: 'Cũ', role: 'MANAGER',
    passwordHash: await hashSecret(password), approvalPinHash: await hashSecret(password) } })).id;
  ids.nhatky = id;
  const newPassword = generateSessionToken();
  for (const data of [{ fullName: 'Mới', role: 'CASHIER', password: newPassword }, { status: 'LOCKED' }, { status: 'ACTIVE' }])
    expect((await patch('nhatky', data)).status).toBe(200);
  const logs = await db.auditLog.findMany({ where: { targetId: id }, orderBy: [{ createdAt: 'asc' }, { id: 'asc' }] });
  expect(logs.map(l => [l.action, l.detail])).toEqual([
    ['USER_UPDATED', 'Cập nhật nhân sự @nhatky: tên "Cũ" thành "Mới", vai trò Quản lý thành Thu ngân, đặt lại mật khẩu, xóa PIN duyệt.'],
    ['USER_LOCKED', 'Khóa tài khoản @nhatky và thu hồi mọi phiên hoạt động. Thay đổi: trạng thái Đang hoạt động thành Đã khóa.'],
    ['USER_UPDATED', 'Cập nhật nhân sự @nhatky: trạng thái Đã khóa thành Đang hoạt động.'],
  ]);
  expect(JSON.stringify(logs)).not.toContain(newPassword);
});

it('rejects control characters in the login name instead of failing with 500 (BUG-018)', async () => {
  for (const username of ['own\u0000er', 'owner\u0007'])
    expect((await login(req({ username, password }))).status).toBe(400);
});

it('spends the same hashing work on unknown and known usernames (BUG-018)', async () => {
  await db.user.create({ data: { username: 'timing', fullName: 'Timing', role: 'CASHIER', passwordHash: await hashSecret(password) } });
  // Counts real scrypt runs instead of measuring time, which depends on machine load.
  for (const username of ['timing', 'khong-co-tai-khoan']) {
    scryptRuns.mockClear();
    const response = await login(req({ username, password: 'sai-mat-khau' }));
    expect(response.status).toBe(401);
    expect((await response.json()).error.code).toBe('AUTH_INVALID_CREDENTIALS');
    expect(scryptRuns.mock.calls).toEqual([['sai-mat-khau', 64]]);
  }
});

it('caps simultaneous logins so strangers cannot use up the database connections', async () => {
  const run = (count: number) => Promise.all(Array.from({ length: count }, async (_, i) => {
    const response = await login(req({ username: `nguoi-la-${i}`, password: 'sai-mat-khau' }));
    return [response.status, (await response.json()).error.code] as const;
  }));
  const results = await run(40);
  expect(results.filter(([status, code]) => status === 401 && code === 'AUTH_INVALID_CREDENTIALS')).toHaveLength(23);
  expect(results.filter(([status, code]) => status === 503 && code === 'LOGIN_BUSY')).toHaveLength(17);
  // Every slot is given back, including after rejected attempts.
  expect((await run(23)).map(([status]) => status)).toEqual(Array(23).fill(401));
});
