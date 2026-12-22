import type { Prisma } from '@/generated/prisma/client';
import { computeNextPinFailureState, isEligiblePinApprover, PIN_MAX_FAILURES } from '@/modules/auth/policy';
import { PinCodeSchema } from '@/modules/auth/schemas';
import { getApprovalDb } from './db';
import { AppError } from './errors';
import { verifySecret } from './crypto';
import { writeAuditLog } from './audit';

export function checkLock(until: Date | null | undefined, now: number, kind: 'LOGIN' | 'PIN') {
  if (until && until.getTime() > now) {
    const remainingSeconds = Math.ceil((until.getTime() - now) / 1000);
    throw new AppError(429, kind + '_LOCKED', 'Tạm khóa xác thực. Vui lòng thử lại sau ' + remainingSeconds + ' giây.', {
      remainingSeconds, lockedUntil: until.toISOString(),
    });
  }
}

function eligible(user: { role: 'OWNER' | 'MANAGER' | 'BARISTA' | 'CASHIER'; status: 'ACTIVE' | 'LOCKED'; approvalPinHash: string | null }, owner: boolean) {
  const result = isEligiblePinApprover({ ...user, hasApprovalPin: Boolean(user.approvalPinHash) }, owner);
  if (!result.ok) throw new AppError(403, result.code!, result.message!);
}

// This transaction must commit even if the caller subsequently rolls back.
// Only use the recheck closure inside the same request, never a client proof.
export async function verifyApproval(actorId: string, input: { approverId: string; pin: string }, requireOwner: boolean) {
  const pin = PinCodeSchema.parse(input.pin);
  const { approverId } = input;
  const keys = ['ACTOR:' + actorId, 'APPROVER:' + approverId];
  const result = await getApprovalDb().$transaction(async tx => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(1002,hashtext(${actorId}))`;
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(1004,hashtext(${approverId}))`;
    const rows = await tx.pinAttemptLockout.findMany({
      where: { scopeKey: { in: keys } },
      orderBy: { lockedUntil: { sort: 'desc', nulls: 'last' } },
    });
    const now = Date.now();
    checkLock(rows[0]?.lockedUntil, now, 'PIN');
    const user = await tx.user.findUnique({ where: { id: approverId } });
    if (!user) throw new AppError(403, 'APPROVER_NOT_FOUND', 'Người duyệt không tồn tại.');
    eligible(user, requireOwner);
    if (await verifySecret(pin, user.approvalPinHash!)) {
      await tx.pinAttemptLockout.updateMany({ where: { scopeKey: { in: keys } }, data: { failedCount: 0, lockedUntil: null } });
      return { user };
    }
    const states = keys.map(key => computeNextPinFailureState(rows.find(r => r.scopeKey === key) ?? null, now));
    for (const [index, scopeKey] of keys.entries()) {
      const { failedCount, lockedUntil } = states[index]!;
      await tx.pinAttemptLockout.upsert({ where: { scopeKey }, create: { scopeKey, failedCount, lockedUntil }, update: { failedCount, lockedUntil } });
    }
    const locked = states.find(s => s.justLocked);
    await writeAuditLog(tx, {
      actorId, approverId, targetType: 'User', targetId: approverId,
      action: locked ? 'PIN_LOCKOUT' : 'PIN_FAILED', detail: locked ? 'Khóa PIN 5 phút.' : 'Nhập sai PIN.'
    });
    return { locked, remainingAttempts: PIN_MAX_FAILURES - Math.max(...states.map(s => s.failedCount)) };
  });
  if (!result.user) {
    checkLock(result.locked?.lockedUntil, Date.now(), 'PIN');
    throw new AppError(401, 'PIN_INVALID', 'Mã PIN không đúng.', { remainingAttempts: result.remainingAttempts });
  }
  const { id, fullName, role, approvalPinHash } = result.user;
  return {
    approver: { id, fullName, role },
    async recheck(tx: Prisma.TransactionClient) {
      await tx.$queryRaw`SELECT id FROM users WHERE id=${id} FOR SHARE`;
      const current = await tx.user.findUnique({ where: { id } });
      if (!current || current.approvalPinHash !== approvalPinHash || current.role !== role)
        throw new AppError(403, 'APPROVAL_REQUIRED', 'Vui lòng duyệt lại.');
      eligible(current, requireOwner);
      return id;
    },
  };
}
