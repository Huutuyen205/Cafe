import { PrismaPg } from '@prisma/adapter-pg';
import { Pool } from 'pg';
import { PrismaClient } from '@/generated/prisma/client';
import { getEnv } from './env';

const globalForPrisma = globalThis as unknown as {
  cafePrisma?: PrismaClient;
  cafePool?: Pool;
};

function createPrismaClient(): PrismaClient {
  const env = getEnv();
  const pool =
    globalForPrisma.cafePool ??
    new Pool({
      connectionString: env.DATABASE_URL,
      max: 10,
      idleTimeoutMillis: 20_000,
    });
  if (!globalForPrisma.cafePool) {
    globalForPrisma.cafePool = pool;
  }
  const adapter = new PrismaPg(pool);
  return new PrismaClient({ adapter });
}

export function getDb(): PrismaClient {
  if (!globalForPrisma.cafePrisma) {
    globalForPrisma.cafePrisma = createPrismaClient();
  }
  return globalForPrisma.cafePrisma;
}
