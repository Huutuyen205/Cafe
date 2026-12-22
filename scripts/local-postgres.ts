import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync, realpathSync } from 'node:fs';
import { createServer } from 'node:net';
import { resolve } from 'node:path';
import { Pool } from 'pg';
import EmbeddedPostgres from 'embedded-postgres';

const host = '127.0.0.1';
export const root = resolve('.local-db');
export const secret = () => randomBytes(32).toString('hex');

export function localUrl(value: string) {
  const url = new URL(value);
  if (url.protocol !== 'postgresql:' || url.hostname !== host || !url.port ||
    url.search || url.hash || !/^\/[a-z0-9_]+$/.test(url.pathname)) {
    throw new Error('Expected a private loopback PostgreSQL URL');
  }
  return value;
}

async function freePort() {
  const server = createServer();
  await new Promise<void>((ok, fail) => server.once('error', fail).listen(0, host, ok));
  const address = server.address();
  await new Promise<void>((ok) => server.close(() => ok()));
  if (!address || typeof address === 'string') throw new Error('No local port');
  return address.port;
}

export async function startCluster(test: boolean) {
  mkdirSync(root, { recursive: true, mode: 0o700 });
  if (realpathSync(root) !== root) throw new Error('Unexpected local DB path');
  const dir = resolve(root, test ? 'test-' + secret().slice(0, 12) : 'dev');
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  if (realpathSync(dir) !== dir) throw new Error('Unexpected cluster path');
  Object.assign(process.env, { TMP: dir, TEMP: dir, TMPDIR: dir, NEXT_TELEMETRY_DISABLED: '1', CHECKPOINT_DISABLE: '1' });
  const databaseDir = resolve(dir, 'pg');
  const key = resolve(dir, 'db.secret');
  if (!existsSync(key)) writeFileSync(key, secret(), { flag: 'wx', mode: 0o600 });
  const password = readFileSync(key, 'utf8');
  if (!/^[a-f0-9]{64}$/.test(password)) throw new Error('Invalid local DB secret');
  const port = await freePort();
  const flags = ['-h', host, '-p', String(port), '-c', 'timezone=UTC'];
  // Only disposable test clusters may skip syncing files to stable storage.
  if (test) flags.push('-F');
  const db = new EmbeddedPostgres({
    databaseDir, port, user: 'postgres', password, persistent: true,
    authMethod: 'scram-sha-256', initdbFlags: ['--locale=C', '--encoding=UTF8'],
    postgresFlags: flags, onLog: () => { }, onError: () => { },
  });
  if (existsSync(databaseDir) && realpathSync(databaseDir) !== databaseDir) throw new Error('Unexpected PGDATA');
  if (!existsSync(resolve(databaseDir, 'PG_VERSION'))) await db.initialise();
  // Use the bundled pg_ctl on Windows. The package's stop() uses taskkill.
  const win = process.platform === 'win32';
  const ctl = win ? (await import('@embedded-postgres/' + 'windows-' + process.arch)).pg_ctl : '';
  const run = (...args: string[]) => execFileSync(ctl, ['-D', databaseDir, '-w', ...args], { windowsHide: true, stdio: 'ignore', timeout: 60000 });
  if (win) run('start', '-l', resolve(dir, 'postgres.log'), '-o', flags.join(' '));
  else await db.start();
  let stopped = false;
  const stop = async () => {
    if (stopped) return;
    stopped = true;
    process.removeListener('SIGINT', shutdown);
    process.removeListener('SIGTERM', shutdown);
    process.removeListener('exit', shutdown);
    if (win) run('stop', '-m', 'fast');
    else await db.stop();
  };
  // Register immediately so interruption during migration also stops pg_ctl.
  const shutdown = () => { void stop(); };
  process.prependOnceListener('SIGINT', shutdown);
  process.prependOnceListener('SIGTERM', shutdown);
  process.once('exit', shutdown);
  const url = (name: string) => localUrl('postgresql://postgres:' + password + '@' + host + ':' + port + '/' + name);
  const admin = new Pool({ connectionString: url('postgres') });
  const name = test ? 'cafe_template' : 'cafe_local';
  try {
    const check = await admin.query('SHOW data_directory');
    if (realpathSync(check.rows[0].data_directory) !== databaseDir) throw new Error('Wrong local cluster');
    if (test) await admin.query('CREATE ROLE anon; CREATE ROLE authenticated');
    if (!(await admin.query('SELECT FROM pg_database WHERE datname=$1', [name])).rowCount)
      await admin.query('CREATE DATABASE ' + name);
    const connectionString = url(name);
    execFileSync(process.execPath, ['node_modules/prisma/build/index.js', 'migrate', 'deploy'], {
      env: { ...process.env, DATABASE_URL: connectionString, DIRECT_DATABASE_URL: connectionString },
      stdio: 'inherit', windowsHide: true,
    });
    return { stop, connectionString };
  } catch (error) {
    await stop();
    throw error;
  } finally {
    await admin.end();
  }
}
