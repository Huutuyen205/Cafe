import { expect, it } from 'vitest';
import { randomInt } from 'node:crypto';
import { getDb } from '@/server/db';
import { seedLocal } from '../../prisma/seed-data';
import { localUrl, secret } from '../../scripts/local-postgres';

it('TC-050 file-private DB and repeatable sample seed', async () => {
  const db = getDb();
  const [row] = await db.$queryRaw<{ name: string }[]>`SELECT current_database() AS name`;
  expect(row?.name).toMatch(/^test_[0-9a-f]{16}$/);
  expect(new URL(process.env.DATABASE_URL!).pathname).toBe('/' + row?.name);
  expect(await db.user.count()).toBe(0);
  const accounts = (['OWNER', 'MANAGER', 'CASHIER', 'BARISTA'] as const).map((role, i) => ({
    role, username: role.toLowerCase(), fullName: role, password: secret(), pin: i < 2 ? String(randomInt(100000, 1000000)) : null,
  }));
  await seedLocal(db, accounts);
  await db.user.update({ where: { username: 'owner' }, data: { status: 'LOCKED' } });
  await db.category.updateMany({ where: { name: 'Espresso' }, data: { name: 'ESPRESSO' } });
  await db.area.updateMany({ where: { name: 'Tầng 1' }, data: { name: 'tầng 1' } });
  await seedLocal(db, accounts);
  expect(await db.user.count()).toBe(4);
  expect(await db.user.count({ where: { status: 'LOCKED' } })).toBe(1);
  expect(await db.user.count({ where: { approvalPinHash: { not: null } } })).toBe(2);
  expect(await db.area.count()).toBe(3);
  expect(await db.table.count()).toBe(20);
  expect(await db.category.count()).toBe(5);
  expect(await db.menuItem.count()).toBe(15);
  expect(await db.modifier.count()).toBe(5);
  expect(await db.sizeOption.count()).toBe(24);
  expect(await db.shift.count()).toBe(0);
  for (const url of ['postgresql://invalid.test:5432/test', 'postgresql://127.0.0.1:1234/test?host=other']) {
    expect(() => localUrl(url)).toThrow();
  }
});
