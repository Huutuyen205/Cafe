import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { Pool } from 'pg';
import { PrismaClient, type UserRole } from '../src/generated/prisma/client';
import { hashSecret } from '../src/server/crypto';

async function main(): Promise<void> {
  const connectionString =
    process.env.DIRECT_DATABASE_URL || process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error('DATABASE_URL or DIRECT_DATABASE_URL is required to seed.');
  }

  const pool = new Pool({ connectionString });
  const adapter = new PrismaPg(pool);
  const prisma = new PrismaClient({ adapter });

  try {
    const ownerUsername = (
      process.env.BOOTSTRAP_OWNER_USERNAME || 'owner'
    )
      .trim()
      .toLowerCase();
    const ownerFullName = (
      process.env.BOOTSTRAP_OWNER_FULL_NAME || 'Chủ quán'
    ).trim();
    const ownerPassword =
      process.env.BOOTSTRAP_OWNER_PASSWORD || 'OwnerPassword123!';
    const ownerPin = process.env.BOOTSTRAP_OWNER_PIN || '123456';

    const seedAccounts: Array<{
      username: string;
      fullName: string;
      role: UserRole;
      password: string;
      pin: string | null;
    }> = [
      {
        username: ownerUsername,
        fullName: ownerFullName,
        role: 'OWNER',
        password: ownerPassword,
        pin: ownerPin,
      },
      {
        username: 'manager',
        fullName: 'Quản lý ca',
        role: 'MANAGER',
        password: 'ManagerPassword123!',
        pin: '654321',
      },
      {
        username: 'cashier',
        fullName: 'Thu ngân',
        role: 'CASHIER',
        password: 'CashierPassword123!',
        pin: null,
      },
      {
        username: 'barista',
        fullName: 'Pha chế',
        role: 'BARISTA',
        password: 'BaristaPassword123!',
        pin: null,
      },
    ];

    for (const acc of seedAccounts) {
      const passwordHash = await hashSecret(acc.password);
      const approvalPinHash = acc.pin ? await hashSecret(acc.pin) : null;
      await prisma.user.upsert({
        where: { username: acc.username },
        update: {
          fullName: acc.fullName,
          role: acc.role,
          status: 'ACTIVE',
          passwordHash,
          approvalPinHash,
        },
        create: {
          username: acc.username,
          fullName: acc.fullName,
          role: acc.role,
          status: 'ACTIVE',
          passwordHash,
          approvalPinHash,
        },
      });
    }

    console.info(
      `Seeded ${seedAccounts.length} staff accounts (OWNER=${ownerUsername}, MANAGER=manager, CASHIER=cashier, BARISTA=barista).`,
    );
  } finally {
    await prisma.$disconnect();
    await pool.end();
  }
}

main().catch((err: unknown) => {
  console.error(
    'Seed failed:',
    err instanceof Error ? err.message : String(err),
  );
  process.exit(1);
});
