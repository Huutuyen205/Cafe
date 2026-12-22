import { checkLock } from '@/server/approval';
import { computeNextPinFailureState } from '@/modules/auth/policy';
import { NextResponse } from 'next/server';
import { LoginSchema } from '@/modules/auth/schemas';
import { verifySecret } from '@/server/crypto';
import { getDb } from '@/server/db';
import { AppError, toErrorResponse } from '@/server/errors';
import { throughLoginGate } from '@/server/login-gate';
import {
  attachSessionCookie,
  createDbSession,
  mapUserPublicDto,
} from '@/server/session';

// Unknown usernames still pay the scrypt cost, so response time does not reveal which accounts exist.
const UNKNOWN_USER_HASH = `${'0'.repeat(32)}:${'0'.repeat(128)}`;

export async function POST(request: Request): Promise<NextResponse> {
  try {
    const rawBody: unknown = await request.json();
    const input = LoginSchema.parse(rawBody);

    const db = getDb();
    const username = input.username.toLowerCase();
    const result = await throughLoginGate(() => db.$transaction(async tx => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(1003,hashtext(${username}))`;
      const previous = await tx.loginAttemptLockout.findUnique({ where: { username } });
      const now = Date.now();
      checkLock(previous?.lockedUntil, now, 'LOGIN');
      await tx.$queryRaw`SELECT id FROM users WHERE username=${username} FOR SHARE`;
      const user = await tx.user.findUnique({ where: { username } });
      const passwordOk = await verifySecret(input.password, user?.passwordHash ?? UNKNOWN_USER_HASH);
      if (!user || !passwordOk) {
        const { failedCount, lockedUntil } = computeNextPinFailureState(previous, now);
        await tx.loginAttemptLockout.upsert({
          where: { username }, create: { username, failedCount, lockedUntil }, update: { failedCount, lockedUntil },
        });
        return { lockedUntil };
      }
      if (user.status !== 'ACTIVE') throw new AppError(403, 'ACCOUNT_LOCKED', 'Tài khoản đã bị khóa.');
      if (previous) await tx.loginAttemptLockout.update({ where: { username }, data: { failedCount: 0, lockedUntil: null } });
      return { user, ...await createDbSession(user.id, tx) };
    }));
    if (!('user' in result)) {
      checkLock(result.lockedUntil, Date.now(), 'LOGIN');
      throw new AppError(401, 'AUTH_INVALID_CREDENTIALS', 'Tên đăng nhập hoặc mật khẩu không đúng.');
    }
    const { user, rawToken, expiresAt } = result;
    const response = NextResponse.json(
      {
        user: mapUserPublicDto(user),
        expiresAt: expiresAt.toISOString(),
      },
      { status: 200 },
    );
    attachSessionCookie(response, rawToken);
    return response;
  } catch (err) {
    return toErrorResponse(err);
  }
}
