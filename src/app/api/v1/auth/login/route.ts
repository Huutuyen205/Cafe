import { NextResponse } from 'next/server';
import { LoginSchema } from '@/modules/auth/schemas';
import { verifySecret } from '@/server/crypto';
import { getDb } from '@/server/db';
import { AppError, toErrorResponse } from '@/server/errors';
import {
  attachSessionCookie,
  createDbSession,
  mapUserPublicDto,
} from '@/server/session';

export async function POST(request: Request): Promise<NextResponse> {
  try {
    const rawBody: unknown = await request.json();
    const input = LoginSchema.parse(rawBody);

    const db = getDb();
    const user = await db.user.findUnique({
      where: { username: input.username.toLowerCase() },
    });

    if (!user) {
      throw new AppError(
        401,
        'AUTH_INVALID_CREDENTIALS',
        'Tên đăng nhập hoặc mật khẩu không đúng.',
      );
    }

    const passwordMatches = await verifySecret(input.password, user.passwordHash);
    if (!passwordMatches) {
      throw new AppError(
        401,
        'AUTH_INVALID_CREDENTIALS',
        'Tên đăng nhập hoặc mật khẩu không đúng.',
      );
    }

    if (user.status !== 'ACTIVE') {
      throw new AppError(
        403,
        'ACCOUNT_LOCKED',
        'Tài khoản đã bị khóa. Liên hệ Quản lý hoặc Chủ quán.',
      );
    }

    const { rawToken, expiresAt } = await createDbSession(user.id);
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
