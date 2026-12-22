import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { hmacSessionToken } from '@/server/crypto';
import { getDb } from '@/server/db';
import { getEnv } from '@/server/env';
import { toErrorResponse } from '@/server/errors';
import { clearSessionCookie, SESSION_COOKIE_NAME } from '@/server/session';

export async function POST(): Promise<NextResponse> {
  try {
    const cookieStore = await cookies();
    const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    if (rawToken) {
      const env = getEnv();
      const db = getDb();
      const tokenHash = hmacSessionToken(rawToken, env.SESSION_SECRET);
      await db.session.updateMany({
        where: { tokenHash, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }

    const response = NextResponse.json({ ok: true }, { status: 200 });
    clearSessionCookie(response);
    return response;
  } catch (err) {
    return toErrorResponse(err);
  }
}
