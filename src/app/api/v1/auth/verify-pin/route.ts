import { NextResponse } from 'next/server';
import { VerifyPinSchema } from '@/modules/auth/schemas';
import { verifyApproval } from '@/server/approval';
import { toErrorResponse } from '@/server/errors';
import { requireSession } from '@/server/session';

export async function POST(request: Request): Promise<NextResponse> {
  try {
    const auth = await requireSession(['OWNER', 'MANAGER', 'CASHIER']);
    const input = VerifyPinSchema.parse(await request.json());
    const { approver } = await verifyApproval(auth.user.id, input, input.requireOwner);
    return NextResponse.json({ verified: true, approver });
  } catch (err) {
    return toErrorResponse(err);
  }
}
