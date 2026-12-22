import { NextResponse } from 'next/server';
import { getDb } from '@/server/db';

export async function GET(): Promise<NextResponse> {
  try {
    const db = getDb();
    await db.$queryRaw`SELECT 1`;
    return NextResponse.json(
      { ok: true, database: 'connected' },
      { status: 200 },
    );
  } catch {
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: 'DB_UNAVAILABLE',
          message: 'Không thể kết nối tới cơ sở dữ liệu.',
        },
      },
      { status: 503 },
    );
  }
}
