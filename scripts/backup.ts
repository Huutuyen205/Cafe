import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { createReadStream, createWriteStream, existsSync, mkdirSync, renameSync } from 'node:fs';
import { resolve } from 'node:path';
import { pipeline } from 'node:stream/promises';
import { pathToFileURL } from 'node:url';
import { createGunzip, createGzip } from 'node:zlib';
import { Client } from 'pg';

// Needs no pg_dump. Holds data only, the schema comes from prisma/migrations.
const FORMAT = 'cafe-pos-backup-1';
// Everybody signs in again after a restore, and old lockouts do not come back.
const SKIPPED = ['_prisma_migrations', 'sessions', 'login_attempt_lockouts', 'pin_attempt_lockouts'];
const BATCH = 500;
// Only these messages are shown. Any other error may quote a row, a file or a server name.
class Refused extends Error {}
type Sums = Record<string, { rows: string; hash: string }>;

const quote = (name: string) => '"' + name.replaceAll('"', '""') + '"';

async function tableNames(db: Client) {
  const { rows } = await db.query<{ name: string }>(`SELECT relname AS name FROM pg_class
    WHERE relnamespace='public'::regnamespace AND relkind='r' ORDER BY relname`);
  return rows.map(r => r.name).filter(name => !SKIPPED.includes(name));
}

// Without this, a role that row level security filters would copy a part and call it complete.
const seeEveryRow = (db: Client) => db.query('SET LOCAL row_security = off');

async function migrations(db: Client) {
  const { rows } = await db.query<{ id: string }>(`SELECT migration_name || ' ' || checksum AS id FROM _prisma_migrations
    WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL ORDER BY migration_name`);
  return rows.map(r => r.id);
}

// Does not depend on row order, so both databases can be compared directly.
async function sums(db: Client, tables: string[]) {
  const result: Sums = {};
  for (const table of tables) {
    const { rows } = await db.query<Sums[string]>(`SELECT count(*)::text AS rows,
      coalesce(sum(hashtextextended(row_to_json(t)::text, 0)::numeric), 0)::text AS hash FROM ${quote(table)} t`);
    result[table] = rows[0]!;
  }
  return result;
}

async function connected<T>(url: string, run: (db: Client) => Promise<T>) {
  const db = new Client({ connectionString: url, connectionTimeoutMillis: 10_000 });
  await db.connect();
  try { return await run(db); }
  finally { await db.end(); }
}

export function backup(url: string, folder: string, now = new Date()) {
  return connected(url, async db => {
    mkdirSync(folder, { recursive: true });
    const file = resolve(folder, 'cafe-' + now.toISOString().replace(/[:.]/g, '-') + '-' + randomBytes(4).toString('hex') + '.ndjson.gz');
    const partial = file + '.dang-ghi';
    // One snapshot, so an order never arrives without its payments. Sales continue meanwhile.
    await db.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
    await seeEveryRow(db);
    const tables = await tableNames(db);
    const header = { format: FORMAT, createdAt: now.toISOString(), migrations: await migrations(db), tables };
    const totals = await sums(db, tables);
    async function* lines() {
      yield JSON.stringify(header) + '\n';
      for (const table of tables) {
        await db.query(`DECLARE rows NO SCROLL CURSOR FOR SELECT row_to_json(t)::text AS row FROM ${quote(table)} t`);
        for (;;) {
          const { rows } = await db.query<{ row: string }>('FETCH ' + BATCH + ' FROM rows');
          if (!rows.length) break;
          yield rows.map(r => `["${table}",${r.row}]\n`).join('');
        }
        await db.query('CLOSE rows');
      }
      yield JSON.stringify({ end: true, totals }) + '\n'; // A cut file has no last line and is refused.
    }
    await pipeline(lines, createGzip(), createWriteStream(partial, { flags: 'wx', mode: 0o600 }));
    await db.query('COMMIT');
    if (existsSync(file)) throw new Refused('Tệp sao lưu cùng tên đã có, không ghi đè.');
    renameSync(partial, file);
    return { file, totals };
  });
}

// Rows are split at line feeds only. PostgreSQL escapes those inside JSON, while readline
// would also break a note at U+2028 and U+2029.
async function* linesOf(chunks: AsyncIterable<string>) {
  let rest = '';
  for await (const chunk of chunks) {
    const parts = (rest + chunk).split('\n');
    rest = parts.pop()!;
    yield* parts;
  }
  if (rest) throw new Refused('Tệp sao lưu bị cắt ngang, không khôi phục.');
}

export function restore(url: string, file: string) {
  return connected(url, async db => {
    await db.query('BEGIN');
    await seeEveryRow(db);
    const { rowCount: altered } = await db.query(`SELECT FROM pg_trigger g JOIN pg_class t ON t.oid=g.tgrelid
      WHERE t.relnamespace='public'::regnamespace AND NOT tgisinternal AND tgenabled<>'O'`);
    if (altered) throw new Refused('Database đích có khóa bảo vệ đang tắt. Hãy tạo database trống mới.');
    for (const table of ['sessions', 'login_attempt_lockouts', 'pin_attempt_lockouts'])
      if ((await db.query(`SELECT FROM ${quote(table)} LIMIT 1`)).rowCount) throw new Refused('Database đích đã có dữ liệu, đã có người dùng. Chỉ khôi phục vào database trống.');
    const tables = await tableNames(db);
    for (const table of tables) {
      await db.query(`LOCK TABLE ${quote(table)} IN ACCESS EXCLUSIVE MODE`);
      if ((await db.query(`SELECT FROM ${quote(table)} LIMIT 1`)).rowCount)
        throw new Refused(`Database đích đã có dữ liệu ở bảng ${table}. Chỉ khôi phục vào database trống.`);
    }
    // The ledger guards refuse copies of settled orders, and rows arrive in no particular order.
    // Everything here is undone if the transaction fails.
    const { rows: links } = await db.query<{ name: string; tbl: string }>(`SELECT conname AS name, relname AS tbl
      FROM pg_constraint c JOIN pg_class t ON t.oid=c.conrelid
      WHERE contype='f' AND NOT condeferrable AND t.relnamespace='public'::regnamespace`);
    for (const table of tables) await db.query(`ALTER TABLE ${quote(table)} DISABLE TRIGGER USER`);
    for (const l of links) await db.query(`ALTER TABLE ${quote(l.tbl)} ALTER CONSTRAINT ${quote(l.name)} DEFERRABLE INITIALLY DEFERRED`);

    const input = createReadStream(file);
    const unzipped = createGunzip();
    unzipped.setEncoding('utf8');
    const reading = pipeline(input, unzipped);
    reading.catch(() => {}); // Reported below, after the reader stops.
    let header = false;
    let totals: Sums | undefined;
    let current = '';
    let batch: string[] = [];
    const flush = async () => {
      if (batch.length) await db.query(`INSERT INTO ${quote(current)}
        SELECT * FROM json_populate_recordset(NULL::${quote(current)}, $1::json)`, ['[' + batch.join(',') + ']']);
      batch = [];
    };
    for await (const line of linesOf(unzipped)) {
      if (!header) {
        const h = JSON.parse(line) as { format?: string; migrations?: string[]; tables?: string[] };
        if (h.format !== FORMAT) throw new Refused('Tệp này không phải bản sao lưu của Cafe POS.');
        if (JSON.stringify(h.migrations) !== JSON.stringify(await migrations(db)) || JSON.stringify(h.tables) !== JSON.stringify(tables))
          throw new Refused('Database đích khác phiên bản cấu trúc. Dùng đúng phiên bản ứng dụng lúc sao lưu để tạo database trống.');
        header = true;
      } else if (line.startsWith('{')) totals = (JSON.parse(line) as { totals: Sums }).totals;
      else {
        const split = line.indexOf(',');
        const table = JSON.parse(line.slice(1, split)) as string;
        if (!tables.includes(table)) throw new Refused('Bản sao lưu có bảng lạ.');
        if (table !== current) { await flush(); current = table; }
        // The row text goes to PostgreSQL untouched, so no number is rounded on the way.
        batch.push(line.slice(split + 1, -1));
        if (batch.length === BATCH) await flush();
      }
    }
    await reading;
    if (!totals) throw new Refused('Tệp sao lưu bị cắt ngang, không khôi phục.');
    await flush();
    await db.query('SET CONSTRAINTS ALL IMMEDIATE');
    for (const l of links) await db.query(`ALTER TABLE ${quote(l.tbl)} ALTER CONSTRAINT ${quote(l.name)} NOT DEFERRABLE`);
    for (const table of tables) await db.query(`ALTER TABLE ${quote(table)} ENABLE TRIGGER USER`);
    if (JSON.stringify(await sums(db, tables)) !== JSON.stringify(totals)) throw new Refused('Dữ liệu khôi phục không khớp bản sao lưu.');
    await db.query('COMMIT');
    return totals;
  });
}

// Addresses, poolers and user names can differ for one database, so the servers are asked instead.
// Advisory locks belong to a database: the target cannot take a lock the live one holds only if they are the same.
async function sameDatabase(live: string, target: string) {
  const text = (value: string) => { const u = new URL(value); return [u.hostname, u.port || '5432', u.username, u.pathname].join('|'); };
  if (text(live) === text(target)) return true;
  const holder = new Client({ connectionString: live, connectionTimeoutMillis: 10_000 });
  // After a disaster the live database may be gone, and that must not stop a restore.
  try { await holder.connect(); } catch { return false; }
  try {
    const lock = [randomBytes(4).readInt32BE(), randomBytes(4).readInt32BE()];
    await holder.query('BEGIN'); // Keeps one connection even behind a transaction pooler.
    await holder.query('SELECT pg_advisory_xact_lock($1::int, $2::int)', lock);
    return await connected(target, async db =>
      !(await db.query<{ free: boolean }>('SELECT pg_try_advisory_xact_lock($1::int, $2::int) AS free', lock)).rows[0]!.free);
  } finally { await holder.end(); }
}

// Reads the whole file first, so a bad file never leaves tables behind.
async function checkFile(file: string) {
  let first = true;
  let last = '';
  const unzipped = createGunzip();
  unzipped.setEncoding('utf8');
  const reading = pipeline(createReadStream(file), unzipped, async chunks => {
    for await (const line of linesOf(chunks as AsyncIterable<string>)) {
      if (first && !line.startsWith(`{"format":"${FORMAT}"`)) throw new Refused('Tệp này không phải bản sao lưu của Cafe POS.');
      first = false;
      last = line;
    }
  });
  await reading;
  if (!last.startsWith('{"end":true')) throw new Refused('Tệp sao lưu bị cắt ngang, không khôi phục.');
}

// Prisma itself reads DATABASE_URL, which may still name the live shop. Here it can only see the target.
export async function prepare(url: string, file: string, live: (string | undefined)[]) {
  await checkFile(file);
  for (const value of new Set(live)) if (value && await sameDatabase(value, url))
    throw new Refused('RESTORE_DATABASE_URL đang trỏ vào database của quán. Hãy trỏ tới database trống mới.');
  const empty = await connected(url, async db =>
    !(await db.query(`SELECT FROM pg_class WHERE relnamespace='public'::regnamespace AND relkind='r' LIMIT 1`)).rowCount);
  if (empty) execFileSync(process.execPath, ['node_modules/prisma/build/index.js', 'migrate', 'deploy'], {
    env: { ...process.env, DATABASE_URL: url, DIRECT_DATABASE_URL: url }, stdio: 'ignore', windowsHide: true });
}

async function main() {
  const [command, path] = process.argv.slice(2);
  const { DIRECT_DATABASE_URL, DATABASE_URL, RESTORE_DATABASE_URL } = process.env;
  const source = DIRECT_DATABASE_URL || DATABASE_URL;
  if (command === 'backup' && path && source) {
    const { file, totals } = await backup(source, path);
    console.log(`${new Date().toISOString()} Đã sao lưu ${totals.orders?.rows} đơn, ${totals.payments?.rows} khoản thu vào ${file}`);
  } else if (command === 'restore' && path && RESTORE_DATABASE_URL) {
    await prepare(RESTORE_DATABASE_URL, path, [DATABASE_URL, DIRECT_DATABASE_URL]);
    const totals = await restore(RESTORE_DATABASE_URL, path);
    console.log(`Đã khôi phục và đối chiếu khớp ${totals.orders?.rows} đơn, ${totals.payments?.rows} khoản thu.`);
  } else {
    console.error('Cách dùng: backup <thư mục> với DATABASE_URL, hoặc restore <tệp> với RESTORE_DATABASE_URL trỏ tới database trống.');
    process.exitCode = 1;
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error: unknown) => {
    console.error(new Date().toISOString() + ' ' + (error instanceof Refused ? error.message
      : 'Không thực hiện được. Kiểm tra kết nối, tệp sao lưu và quyền đọc toàn bộ database.'));
    process.exitCode = 1;
  });
}
