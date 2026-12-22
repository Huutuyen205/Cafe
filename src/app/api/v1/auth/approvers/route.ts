import { NextResponse } from 'next/server';
import { getDb } from '@/server/db';
import { toErrorResponse } from '@/server/errors';
import { requireSession } from '@/server/session';

export async function GET(): Promise<NextResponse> {
  try {
    await requireSession(['OWNER', 'MANAGER', 'CASHIER']);

    const db = getDb();
    const approvers = await db.user.findMany({
      where: {
        role: { in: ['OWNER', 'MANAGER'] },
        status: 'ACTIVE',
        approvalPinHash: { not: null },
      },
      orderBy: [{ role: 'asc' }, { fullName: 'asc' }],
      select: {
        id: true,
        fullName: true,
        role: true,
      },
    });

    return NextResponse.json({ items: approvers }, { status: 200 });
  } catch (err) {
    return toErrorResponse(err);
  }
}
