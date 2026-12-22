import type { Prisma } from '@/generated/prisma/client';
import type { AuthenticatedContext } from './session';
import { AppError } from './errors';

// One transaction lock serializes staffing decisions including last-owner checks.
export async function lockStaff(tx: Prisma.TransactionClient, auth: AuthenticatedContext, shared = false) {
  if (shared) await tx.$executeRaw`SELECT pg_advisory_xact_lock_shared(1001, 1)`;
  else await tx.$executeRaw`SELECT pg_advisory_xact_lock(1001, 1)`;
  const current = await tx.session.findFirst({
    where: {
      id: auth.sessionId, userId: auth.user.id, revokedAt: null, expiresAt: { gt: new Date() },
      user: { status: 'ACTIVE', role: auth.user.role }
    },
  });
  if (!current) throw new AppError(401, 'SESSION_INVALID', 'Phiên đăng nhập không còn hợp lệ.');
}
