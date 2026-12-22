import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import type { UserPublicDto, UserRoleType } from '@/modules/auth/schemas';
import { generateSessionToken, hmacSessionToken } from './crypto';
import { getDb } from './db';
import { getEnv } from './env';
import { AppError } from './errors';

export const SESSION_COOKIE_NAME = 'cafe_session';
export const SESSION_TTL_SECONDS = 12 * 60 * 60;
const SESSION_SLIDE_THRESHOLD_MS = 60 * 60 * 1000;

export interface AuthenticatedContext {
  sessionId: string;
  user: UserPublicDto;
  expiresAt: Date;
}

export function mapUserPublicDto(user: {
  id: string;
  username: string;
  fullName: string;
  role: UserRoleType;
  status: 'ACTIVE' | 'LOCKED';
  approvalPinHash: string | null;
  createdAt: Date;
  updatedAt: Date;
}): UserPublicDto {
  return {
    id: user.id,
    username: user.username,
    fullName: user.fullName,
    role: user.role,
    status: user.status,
    hasApprovalPin: Boolean(user.approvalPinHash),
    createdAt: user.createdAt.toISOString(),
    updatedAt: user.updatedAt.toISOString(),
  };
}

export function attachSessionCookie(
  response: NextResponse,
  rawToken: string,
): void {
  const env = getEnv();
  response.cookies.set(SESSION_COOKIE_NAME, rawToken, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    secure: env.NODE_ENV === 'production',
    maxAge: SESSION_TTL_SECONDS,
  });
}

export function clearSessionCookie(response: NextResponse): void {
  const env = getEnv();
  response.cookies.set(SESSION_COOKIE_NAME, '', {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    secure: env.NODE_ENV === 'production',
    maxAge: 0,
  });
}

export async function createDbSession(
  userId: string,
  db: Pick<ReturnType<typeof getDb>, "session"> = getDb(),
): Promise<{ rawToken: string; expiresAt: Date }> {
  const env = getEnv();
  const rawToken = generateSessionToken();
  const tokenHash = hmacSessionToken(rawToken, env.SESSION_SECRET);
  const expiresAt = new Date(Date.now() + SESSION_TTL_SECONDS * 1000);

  await db.session.create({
    data: {
      tokenHash,
      userId,
      expiresAt,
    },
  });

  return { rawToken, expiresAt };
}

export async function requireSession(
  allowedRoles?: readonly UserRoleType[],
): Promise<AuthenticatedContext> {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!rawToken) {
    throw new AppError(401, 'AUTH_REQUIRED', 'Vui lòng đăng nhập để tiếp tục.');
  }

  const env = getEnv();
  const db = getDb();
  const tokenHash = hmacSessionToken(rawToken, env.SESSION_SECRET);
  const now = new Date();

  const session = await db.session.findUnique({
    where: { tokenHash },
    include: { user: true },
  });

  if (!session || session.revokedAt !== null || session.expiresAt <= now) {
    throw new AppError(
      401,
      'SESSION_INVALID',
      'Phiên đăng nhập đã hết hạn hoặc bị thu hồi.',
    );
  }

  if (session.user.status !== 'ACTIVE') {
    throw new AppError(
      403,
      'ACCOUNT_LOCKED',
      'Tài khoản đã bị khóa. Liên hệ Quản lý hoặc Chủ quán.',
    );
  }

  if (allowedRoles && !allowedRoles.includes(session.user.role)) {
    throw new AppError(
      403,
      'FORBIDDEN',
      'Bạn không có quyền thực hiện thao tác này.',
    );
  }

  const remainingMs = session.expiresAt.getTime() - now.getTime();
  const shouldRefreshCookie =
    SESSION_TTL_SECONDS * 1000 - remainingMs >= SESSION_SLIDE_THRESHOLD_MS;

  let effectiveExpiresAt = session.expiresAt;
  if (shouldRefreshCookie) {
    effectiveExpiresAt = new Date(now.getTime() + SESSION_TTL_SECONDS * 1000);
    await db.session.update({
      where: { id: session.id },
      data: { expiresAt: effectiveExpiresAt },
    });
    cookieStore.set(SESSION_COOKIE_NAME, rawToken, {
      httpOnly: true, sameSite: 'lax', path: '/',
      secure: env.NODE_ENV === 'production', maxAge: SESSION_TTL_SECONDS,
    });
  }

  return {
    sessionId: session.id,
    user: mapUserPublicDto(session.user),
    expiresAt: effectiveExpiresAt,
  };
}
