import type { Prisma, PrismaClient } from '@/generated/prisma/client';

type DbLike = PrismaClient | Prisma.TransactionClient;

export async function writeAuditLog(
  db: DbLike,
  entry: {
    actorId?: string | null;
    approverId?: string | null;
    action: string;
    targetType: string;
    targetId: string;
    detail: string;
    /** Defaults to the start of the transaction. */
    createdAt?: Date;
  },
): Promise<void> {
  await db.auditLog.create({
    data: {
      actorId: entry.actorId ?? null,
      approverId: entry.approverId ?? null,
      action: entry.action,
      targetType: entry.targetType,
      targetId: entry.targetId,
      detail: entry.detail,
      createdAt: entry.createdAt,
    },
  });
}
