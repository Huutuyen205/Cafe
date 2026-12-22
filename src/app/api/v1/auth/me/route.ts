import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { toErrorResponse } from '@/server/errors';
import {
  attachSessionCookie,
  requireSession,
  SESSION_COOKIE_NAME,
} from '@/server/session';

export async function GET(): Promise<NextResponse> {
  try {
    const auth = await requireSession();
    const response = NextResponse.json(
      {
        user: auth.user,
        expiresAt: auth.expiresAt.toISOString(),
      },
      { status: 200 },
    );

    if (auth.shouldRefreshCookie) {
      const cookieStore = await cookies();
      const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
      if (rawToken) {
        attachSessionCookie(response, rawToken);
      }
    }

    return response;
  } catch (err) {
    return toErrorResponse(err);
  }
}
