import { NextResponse } from 'next/server';
import { toErrorResponse } from '@/server/errors';
import { requireSession } from '@/server/session';

export async function GET(): Promise<NextResponse> {
  try {
    const auth = await requireSession();
    return NextResponse.json({ user: auth.user, expiresAt: auth.expiresAt.toISOString() });
  } catch (err) {
    return toErrorResponse(err);
  }
}
