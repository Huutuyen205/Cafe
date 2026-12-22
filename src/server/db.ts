import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@/generated/prisma/client';
import { getEnv } from './env';

const clients = globalThis as typeof globalThis & {
  cafePrisma?: PrismaClient;
  cafeApproval?: PrismaClient;
};

function connect(max: number) {
  const adapter = new PrismaPg({
    connectionString: getEnv().DATABASE_URL,
    max,
    idleTimeoutMillis: 20_000,
    // A request that cannot get a connection leaves the queue instead of waiting forever.
    connectionTimeoutMillis: 5_000,
  });
  return new PrismaClient({ adapter });
}

export function getDb(): PrismaClient {
  return clients.cafePrisma ??= connect(10);
}

// PIN failures commit independently. Keep connections available even when
// all business transactions are waiting for approval or a duplicate key.
export function getApprovalDb(): PrismaClient {
  return clients.cafeApproval ??= connect(5);
}

export async function disconnectClients() {
  await Promise.all([clients.cafePrisma?.$disconnect(), clients.cafeApproval?.$disconnect()]);
  delete clients.cafePrisma;
  delete clients.cafeApproval;
}
