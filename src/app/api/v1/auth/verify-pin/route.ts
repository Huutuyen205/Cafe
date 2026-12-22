import { NextResponse } from 'next/server';
import {
  computeNextPinFailureState,
  isEligiblePinApprover,
  isPinLockedAt,
  PIN_MAX_FAILURES,
} from '@/modules/auth/policy';
import { VerifyPinSchema } from '@/modules/auth/schemas';
import { writeAuditLog } from '@/server/audit';
import { verifySecret } from '@/server/crypto';
import { getDb } from '@/server/db';
import { AppError, toErrorResponse } from '@/server/errors';
import { requireSession } from '@/server/session';

export async function POST(request: Request): Promise<NextResponse> {
  try {
    const auth = await requireSession(['OWNER', 'MANAGER', 'CASHIER']);
    const rawBody: unknown = await request.json();
    const input = VerifyPinSchema.parse(rawBody);

    const db = getDb();
    const now = new Date();
    const nowMs = now.getTime();
    const actorScope = `ACTOR:${auth.user.id}`;
    const approverScope = `APPROVER:${input.approverId}`;

    // Check existing lockout before testing PIN so even a valid PIN stays blocked during lockout window.
    const existingLocks = await db.pinAttemptLockout.findMany({
      where: { scopeKey: { in: [actorScope, approverScope] } },
    });
    const activeLock = existingLocks.find((row) =>
      isPinLockedAt(row.lockedUntil, nowMs),
    );
    if (activeLock && activeLock.lockedUntil) {
      const remainingSeconds = Math.ceil(
        (activeLock.lockedUntil.getTime() - nowMs) / 1000,
      );
      throw new AppError(
        429,
        'PIN_LOCKED',
        `Xác thực PIN đã bị tạm khóa. Vui lòng thử lại sau ${remainingSeconds} giây.`,
        {
          lockedUntil: activeLock.lockedUntil.toISOString(),
          remainingSeconds,
        },
      );
    }

    const approver = await db.user.findUnique({
      where: { id: input.approverId },
    });

    if (!approver) {
      throw new AppError(
        403,
        'APPROVER_NOT_FOUND',
        'Người duyệt không tồn tại hoặc không hợp lệ.',
      );
    }

    const eligibility = isEligiblePinApprover(
      {
        role: approver.role,
        status: approver.status,
        hasApprovalPin: Boolean(approver.approvalPinHash),
      },
      input.requireOwner,
    );
    if (!eligibility.ok) {
      throw new AppError(
        403,
        eligibility.code ?? 'FORBIDDEN',
        eligibility.message ?? 'Người duyệt không đủ điều kiện.',
      );
    }

    const pinMatches =
      approver.approvalPinHash !== null &&
      (await verifySecret(input.pin, approver.approvalPinHash));

    if (!pinMatches) {
      const actorRow =
        existingLocks.find((r) => r.scopeKey === actorScope) ?? null;
      const approverRow =
        existingLocks.find((r) => r.scopeKey === approverScope) ?? null;

      const nextActor = computeNextPinFailureState(actorRow, nowMs);
      const nextApprover = computeNextPinFailureState(approverRow, nowMs);

      await db.$transaction(async (tx) => {
        await tx.pinAttemptLockout.upsert({
          where: { scopeKey: actorScope },
          create: {
            scopeKey: actorScope,
            failedCount: nextActor.failedCount,
            lockedUntil: nextActor.lockedUntil,
          },
          update: {
            failedCount: nextActor.failedCount,
            lockedUntil: nextActor.lockedUntil,
          },
        });

        await tx.pinAttemptLockout.upsert({
          where: { scopeKey: approverScope },
          create: {
            scopeKey: approverScope,
            failedCount: nextApprover.failedCount,
            lockedUntil: nextApprover.lockedUntil,
          },
          update: {
            failedCount: nextApprover.failedCount,
            lockedUntil: nextApprover.lockedUntil,
          },
        });

        if (nextActor.justLocked || nextApprover.justLocked) {
          await writeAuditLog(tx, {
            actorId: auth.user.id,
            approverId: approver.id,
            action: 'PIN_LOCKOUT',
            targetType: 'User',
            targetId: approver.id,
            detail: `Khóa thử sai PIN 5 phút do nhập sai ${PIN_MAX_FAILURES} lần liên tiếp.`,
          });
        }
      });

      if (nextActor.justLocked || nextApprover.justLocked) {
        const lockedUntil = nextActor.lockedUntil ?? nextApprover.lockedUntil;
        throw new AppError(
          429,
          'PIN_LOCKED',
          'Nhập sai mã PIN 5 lần liên tiếp — đã khóa xác thực PIN trong 5 phút.',
          lockedUntil ? { lockedUntil: lockedUntil.toISOString() } : undefined,
        );
      }

      const maxFailed = Math.max(nextActor.failedCount, nextApprover.failedCount);
      const remainingAttempts = Math.max(0, PIN_MAX_FAILURES - maxFailed);
      throw new AppError(
        401,
        'PIN_INVALID',
        `Mã PIN không đúng. Còn ${remainingAttempts} lần thử.`,
        { remainingAttempts },
      );
    }

    // Success: reset actor and approver failure counters.
    await db.pinAttemptLockout.updateMany({
      where: { scopeKey: { in: [actorScope, approverScope] } },
      data: { failedCount: 0, lockedUntil: null },
    });

    return NextResponse.json(
      {
        verified: true,
        approver: {
          id: approver.id,
          fullName: approver.fullName,
          role: approver.role,
        },
      },
      { status: 200 },
    );
  } catch (err) {
    return toErrorResponse(err);
  }
}
