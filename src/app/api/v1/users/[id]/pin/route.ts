import { lockStaff } from '@/server/staff';
import { NextResponse } from 'next/server';
import { SetPinSchema } from '@/modules/auth/schemas';
import { writeAuditLog } from '@/server/audit';
import { hashSecret } from '@/server/crypto';
import { getDb } from '@/server/db';
import { AppError, toErrorResponse } from '@/server/errors';
import { mapUserPublicDto, requireSession } from '@/server/session';

export async function PUT(
  request: Request,
  context: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  try {
    const auth = await requireSession(['OWNER']);
    const { id } = await context.params;
    const rawBody: unknown = await request.json();
    const input = SetPinSchema.parse(rawBody);

    const db = getDb();
    const updated = await db.$transaction(async (tx) => {
      await lockStaff(tx, auth);
      const target = await tx.user.findUnique({ where: { id } });
      if (!target) {
        throw new AppError(404, 'USER_NOT_FOUND', 'Không tìm thấy nhân sự.');
      }

      if (target.role !== 'OWNER' && target.role !== 'MANAGER') {
        throw new AppError(
          400,
          'PIN_NOT_SUPPORTED',
          'Chỉ tài khoản Chủ quán và Quản lý mới được cài đặt mã PIN duyệt.',
        );
      }

      const pinHash = await hashSecret(input.approvalPin);
      const user = await tx.user.update({
        where: { id: target.id },
        data: { approvalPinHash: pinHash },
      });
      await writeAuditLog(tx, {
        actorId: auth.user.id,
        action: 'USER_PIN_SET',
        targetType: 'User',
        targetId: target.id,
        detail: `Cập nhật mã PIN duyệt 6 số cho @${target.username}.`,
      });
      return user;
    });

    return NextResponse.json(mapUserPublicDto(updated), { status: 200 });
  } catch (err) {
    return toErrorResponse(err);
  }
}
