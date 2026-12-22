import { randomInt } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { createServer } from 'node:http';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client';
import { seedLocal, type Account } from '../prisma/seed-data';
import { root, secret, startCluster } from './local-postgres';

const { values } = parseArgs({ options: { port: { type: 'string', default: '3000' } } });
const port = Number(values.port);
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Invalid --port');
const hostname = '127.0.0.1';
const file = resolve(root, 'tai-khoan-thu.json');

function accounts(): Account[] {
  if (existsSync(file)) return JSON.parse(readFileSync(file, 'utf8'));
  const roles = ['OWNER', 'MANAGER', 'CASHIER', 'BARISTA'] as const;
  const users = roles.map((role, i) => ({
    username: role.toLowerCase(), role,
    fullName: ['Chủ quán', 'Quản lý', 'Thu ngân', 'Pha chế'][i]!,
    password: secret().slice(0, 20),
    pin: i < 2 ? String(randomInt(1000000)).padStart(6, '0') : null,
  }));
  writeFileSync(file, JSON.stringify(users, null, 2), { flag: 'wx', mode: 0o600 });
  return users;
}

async function main() {
  // Next loads these automatically. Fail closed before starting a local app.
  if (['.env', '.env.local', '.env.development', '.env.development.local'].some(file => existsSync(file))) {
    throw new Error('Dừng chạy thử vì Next có thể tự nạp cấu hình ngoài bộ thử.');
  }
  const cluster = await startCluster(false);
  const url = cluster.connectionString;
  Object.assign(process.env, {
    DATABASE_URL: url, DIRECT_DATABASE_URL: url, SESSION_SECRET: secret(),
    STORE_TIMEZONE: 'Asia/Ho_Chi_Minh', STORE_NAME: 'Cafe POS thử nghiệm', STORE_ADDRESS: 'Địa chỉ thử nghiệm',
    VIETQR_BANK_BIN: '000000', VIETQR_ACCOUNT_NO: '0000000000', VIETQR_ACCOUNT_NAME: 'TAI KHOAN THU',
  });
  try {
    const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
    try { await seedLocal(db, accounts()); } finally { await db.$disconnect(); }
    const next = (await import('next')).default;
    const app = next({ dev: true, hostname, port });
    const handle = app.getRequestHandler();
    const server = createServer((request, response) => { void handle(request, response); });
    await app.prepare();
    await new Promise<void>((ok, fail) => server.once('error', fail).listen(port, hostname, ok));
    console.log('Cafe POS local ready http://' + hostname + ':' + port);
    // Allow a parent smoke test to stop the server without killing its process tree.
    process.stdin.on('data', chunk => {
      if (String(chunk).trim() === 'stop') process.emit('SIGINT', 'SIGINT');
    });
  } catch {
    await cluster.stop();
    throw new Error('Không khởi động được ứng dụng cục bộ.');
  }
}

await main();
