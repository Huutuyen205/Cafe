import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { gunzipSync, gzipSync } from 'node:zlib';
import { Client, Pool } from 'pg';
import { afterAll, expect, it } from 'vitest';
import { backup, prepare, restore } from '../../scripts/backup';
import { cleanup } from '../../scripts/cleanup';
import { localUrl, secret } from '../../scripts/local-postgres';
import { pinFor, reason, sale } from './edits';
import { call, cash, db, draft, json, key, payment } from './pos';

const source = localUrl(process.env.DATABASE_URL!);
const folder = mkdtempSync(join(resolve('.local-db'), 'sao-luu-'));
const at = (name: string) => { const url = new URL(source); url.pathname = '/' + name; return localUrl(url.href); };
const admin = new Pool({ connectionString: at('postgres') });
afterAll(async () => { await admin.end(); rmSync(folder, { recursive: true }); });
async function emptyDatabase() {
  const name = 'test_' + secret().slice(0, 16);
  await admin.query('CREATE DATABASE ' + name + ' TEMPLATE cafe_template');
  return at(name);
}
async function using<T>(url: string, run: (client: Client) => Promise<T>) {
  const client = new Client({ connectionString: url });
  await client.connect();
  try { return await run(client); } finally { await client.end(); }
}
const guards = (url: string) => using(url, async c => ({
  triggers: (await c.query(`SELECT tgrelid::regclass::text AS t, tgname, tgenabled FROM pg_trigger WHERE NOT tgisinternal ORDER BY 1, 2`)).rows,
  constraints: (await c.query(`SELECT conrelid::regclass::text AS t, conname, condeferrable, condeferred, convalidated,
    pg_get_constraintdef(oid) AS def FROM pg_constraint WHERE connamespace='public'::regnamespace ORDER BY 1, 2`)).rows,
  security: (await c.query(`SELECT relname, relrowsecurity, relforcerowsecurity FROM pg_class
    WHERE relnamespace='public'::regnamespace AND relkind='r' ORDER BY 1`)).rows,
}));
const books = (url: string) => using(url, async c => (await c.query(`SELECT s.id, s.expected_cash, s.variance,
  (SELECT count(*) FROM orders o WHERE o.paid_shift_id=s.id) AS orders,
  (SELECT sum(amount) FROM payments p WHERE p.shift_id=s.id) AS paid FROM shifts s ORDER BY s.id`)).rows);

it('TC-049 restores a daily copy into an empty database and never over existing data', async () => {
  const { tableId: _table, ...takeaway } = draft();
  await json(call('create', { ...takeaway, serviceType: 'TAKEAWAY', paymentMode: 'PAY_FIRST', payments: [cash()] }), 201);
  // Characters that some line readers treat as a line break.
  const note = 'ít\u2028đá\u2029"\\\n' + 'x';
  await db.area.create({ data: { name: note } });
  const paid = await sale(0);
  await json(call('pay', payment(), paid.id));
  const [from, to] = [await sale(1), await sale(2)];
  await json(call('merge', { ...key(), version: 1, targetOrderId: from.id, targetVersion: 1 }, to.id));
  const gone = await sale(3);
  await json(call('cancel', { ...key(), version: 1, reason, approval: await pinFor('M') }, gone.id));
  const { shift } = await json(call('current'));
  await json(call('close', { ...key(), shiftId: shift.id, countedCash: 1000 }));

  const before = await books(source);
  const { file, totals } = await backup(source, folder);
  expect(await books(source)).toEqual(before);
  expect(Number(totals.orders!.rows)).toBe(await db.order.count());
  expect(await db.order.count()).toBe(5);
  expect(before[0].paid).toBe('240000');

  const target = await emptyDatabase();
  const original = await guards(target);
  expect(await restore(target, file)).toEqual(totals);
  expect(await books(target)).toEqual(before);
  await using(target, async c => expect((await c.query('SELECT FROM areas WHERE name=$1', [note])).rowCount).toBe(1));
  expect(await guards(target)).toEqual(original);
  await using(target, async c => {
    expect((await c.query('SELECT FROM sessions')).rowCount).toBe(0);
    for (const sql of [`UPDATE orders SET total=1 WHERE status='PAID'`, 'DELETE FROM payments', 'DELETE FROM audit_logs',
      'UPDATE shifts SET counted_cash=2'])
      await expect(c.query(sql)).rejects.toThrow();
  });
  await expect(restore(target, file)).rejects.toThrow('đã có dữ liệu');
  await expect(restore(source, file)).rejects.toThrow('đã có dữ liệu');
  expect(await books(target)).toEqual(before);

  // Damaged copies leave the target empty and fully guarded.
  const text = gunzipSync(readFileSync(file)).toString();
  const broken: Record<string, [Buffer, string]> = {
    'thieu-dong-cuoi': [gzipSync(text.slice(0, text.lastIndexOf('{"end"'))), 'cắt ngang'],
    'cat-ngang': [readFileSync(file).subarray(0, 900), 'unexpected end of file'],
    'khong-phai-json': [gzipSync('du-lieu-la\n'), 'JSON'],
    'sua-tien': [gzipSync(text.replace('"opening_cash":200000', '"opening_cash":200001')), 'không khớp'],
    'khac-phien-ban': [gzipSync(text.replace('20261222020000_paid_order_guard', '20261222020000_khac')), 'khác phiên bản'],
  };
  const spare = await emptyDatabase();
  for (const [name, [content, message]] of Object.entries(broken)) {
    const path = join(folder, name);
    writeFileSync(path, content);
    await expect(restore(spare, path), name).rejects.toThrow(message);
    expect(await books(spare)).toEqual([]);
  }
  expect(await guards(spare)).toEqual(original);
});

it('TC-049 never reports a filtered copy as complete, and never prepares the live database', async () => {
  const role = 'vai_' + secret().slice(0, 8), password = secret();
  await using(source, c => c.query(`CREATE ROLE ${role} LOGIN PASSWORD '${password}'; GRANT USAGE ON SCHEMA public TO ${role};
    GRANT SELECT ON ALL TABLES IN SCHEMA public TO ${role}`));
  const url = new URL(source);
  url.username = role; url.password = password;
  await expect(backup(url.href, folder)).rejects.toThrow('row-level security');

  // Whatever name the live database goes by, a blank one is left without tables.
  const { file } = await backup(source, folder);
  const name = 'test_' + secret().slice(0, 16);
  await admin.query('CREATE DATABASE ' + name + ' TEMPLATE template0');
  const blank = at(name);
  const alias = new URL(blank);
  alias.username = role; alias.password = password;
  const tables = () => using(blank, async c => (await c.query(`SELECT FROM pg_class WHERE relnamespace='public'::regnamespace AND relkind='r'`)).rowCount);
  const cut = join(folder, 'cat-ngang-2');
  writeFileSync(cut, readFileSync(file).subarray(0, 900));
  for (const live of [blank, blank + '?x=1', alias.href, blank.replace('127.0.0.1', 'localhost')])
    await expect(prepare(blank, file, [undefined, live])).rejects.toThrow('database của quán');
  await expect(prepare(blank, join(folder, 'khong-co'), [source])).rejects.toThrow('ENOENT');
  await expect(prepare(blank, cut, [source])).rejects.toThrow('unexpected end of file');
  expect(await tables()).toBe(0);
  // Another database, or a live one that is gone, does not stop the restore.
  await prepare(blank, file, [source, blank.replace(/:\d+\//, ':1/')]);
  expect(await tables()).toBe(20);
  await restore(blank, file);
});

it('BR-18 still recognises a very old request after cleanup', async () => {
  await json(call('explain', { ...key(), explanation: 'Thử sao lưu' }, (await db.shift.findFirstOrThrow()).id));
  await json(call('open', { ...key(), openingCash: 0 }));
  const { tableId: _table, ...body } = draft();
  const request = { ...body, serviceType: 'TAKEAWAY', paymentMode: 'PAY_FIRST', payments: [cash()] };
  const first = await json(call('create', request), 201);
  const payments = await db.payment.count();
  await db.$executeRaw`UPDATE idempotency_keys SET created_at = created_at - interval '400 days'`;
  await cleanup(source);
  expect((await json(call('create', request), 201)).order.id).toBe(first.order.id);
  expect(await db.payment.count()).toBe(payments);
});

it('cleans up only expired technical rows', async () => {
  const old = new Date(Date.now() - 40 * 86400000);
  const { id: userId } = await db.user.findFirstOrThrow();
  await db.session.createMany({ data: [
    { tokenHash: 'het-han', userId, expiresAt: old }, { tokenHash: 'thu-hoi', userId, expiresAt: new Date(Date.now() + 1e8), revokedAt: old }] });
  await db.loginAttemptLockout.createMany({ data: [{ username: 'nguoi-la-cu', failedCount: 2 }, { username: 'nguoi-la-moi', failedCount: 2 },
    { username: 'C', failedCount: 2 }, { username: 'het-khoa', failedCount: 5, lockedUntil: old },
    { username: 'dang-khoa', failedCount: 5, lockedUntil: new Date(Date.now() + 60000) }] });
  await db.$executeRaw`UPDATE login_attempt_lockouts SET updated_at=${old} WHERE username<>'nguoi-la-moi'`;
  const count = async () => [await db.session.count(), await db.idempotencyKey.count(), await db.order.count(), await db.auditLog.count()];
  const [sessions, keys, orders, logs] = await count();
  expect(await cleanup(source)).toEqual({ sessions: 2, loginAttempts: 2 });
  expect(await count()).toEqual([sessions! - 2, keys, orders, logs]);
  expect((await db.loginAttemptLockout.findMany()).map(l => l.username).sort()).toEqual(['C', 'dang-khoa', 'nguoi-la-moi']);
});
