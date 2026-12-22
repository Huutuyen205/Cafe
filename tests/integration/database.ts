import { Pool } from 'pg';
import { afterAll } from 'vitest';
import { localUrl, secret } from '../../scripts/local-postgres';

const template = new URL(localUrl(process.env.CAFE_TEMPLATE ?? ''));
if (template.pathname !== '/cafe_template') throw new Error('Invalid test template');
const name = 'test_' + secret().slice(0, 16);
template.pathname = '/postgres';
const admin = new Pool({ connectionString: localUrl(template.href) });
try {
  await admin.query('CREATE DATABASE ' + name + ' TEMPLATE cafe_template');
} finally {
  await admin.end();
}
template.pathname = '/' + name;
process.env.DATABASE_URL = process.env.DIRECT_DATABASE_URL = localUrl(template.href);
process.env.SESSION_SECRET = secret();
const { disconnectClients } = await import('@/server/db');
afterAll(async () => {
  await disconnectClients();
});
