import { randomInt } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { expect, it } from 'vitest';
import { getDb } from '@/server/db';
import { generateSessionToken, hashSecret } from '@/server/crypto';
import { localUrl } from '../../scripts/local-postgres';

it('TC-001 BUG-003 production bootstrap never overwrites an existing owner', async () => {
  const db = getDb();
  const passwordHash = await hashSecret(generateSessionToken());
  const user = await db.user.create({ data: { username: 'owner', fullName: 'Original', role: 'OWNER', status: 'LOCKED', passwordHash } });
  const url = localUrl(process.env.DATABASE_URL!);
  execFileSync(process.execPath, ['--import', 'tsx', 'prisma/seed.ts'], {
    env: {
      ...process.env, DATABASE_URL: url, DIRECT_DATABASE_URL: url,
      BOOTSTRAP_OWNER_USERNAME: 'owner', BOOTSTRAP_OWNER_FULL_NAME: 'New',
      BOOTSTRAP_OWNER_PASSWORD: generateSessionToken(), BOOTSTRAP_OWNER_PIN: String(randomInt(100000, 1000000)),
    }
  });
  const actual = await db.user.findUniqueOrThrow({ where: { id: user.id } });
  expect(actual.passwordHash === passwordHash).toBe(true);
  expect(actual.status).toBe('LOCKED');
  expect(await db.user.count()).toBe(1);
});
