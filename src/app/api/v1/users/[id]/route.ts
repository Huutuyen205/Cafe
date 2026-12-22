import { lockStaff } from '@/server/staff';
import { NextResponse } from 'next/server';
import { canManageUserRole } from '@/modules/auth/policy';
import { ROLE_LABELS, STATUS_LABELS, UpdateUserSchema } from '@/modules/auth/schemas';
import { writeAuditLog } from '@/server/audit';
import { hashSecret } from '@/server/crypto';
import { getDb } from '@/server/db';
import { AppError, toErrorResponse } from '@/server/errors';
import { mapUserPublicDto, requireSession } from '@/server/session';

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  try {
    const auth = await requireSession(['OWNER', 'MANAGER']);
    const { id } = await context.params;
    const rawBody: unknown = await request.json();
    const input = UpdateUserSchema.parse(rawBody);

    const db = getDb();
    const updated = await db.$transaction(async (tx) => {
      await lockStaff(tx, auth);
      const target = await tx.user.findUnique({ where: { id } });
      if (!target) {
        throw new AppError(404, 'USER_NOT_FOUND', 'Không tìm thấy tài khoản nhân sự.');
      }

      if (!canManageUserRole(auth.user.role, target.role)) {
        throw new AppError(
          403,
          'FORBIDDEN_ROLE_SCOPE',
          'Bạn không có quyền chỉnh sửa tài khoản cấp này.',
        );
      }

      const nextRole = input.role ?? target.role;
      if (!canManageUserRole(auth.user.role, nextRole)) {
        throw new AppError(
          403,
          'FORBIDDEN_ROLE_SCOPE',
          'Bạn không thể nâng vai trò vượt quá phạm vi quyền của mình.',
        );
      }

      const nextStatus = input.status ?? target.status;

      if (
        target.role === 'OWNER' &&
        target.status === 'ACTIVE' &&
        (nextStatus === 'LOCKED' || nextRole !== 'OWNER')
      ) {
        const activeOwners = await tx.user.count({
          where: { role: 'OWNER', status: 'ACTIVE' },
        });
        if (activeOwners <= 1) {
          throw new AppError(
            409,
            'LAST_ACTIVE_OWNER',
            'Không thể khóa hoặc hạ quyền Chủ quán đang hoạt động cuối cùng.',
          );
        }
      }

      const shouldClearPin =
        nextStatus === 'LOCKED' ||
        (nextRole !== 'OWNER' && nextRole !== 'MANAGER');
      const newPasswordHash = input.password
        ? await hashSecret(input.password)
        : undefined;
      const user = await tx.user.update({
        where: { id: target.id },
        data: {
          ...(input.fullName !== undefined ? { fullName: input.fullName } : {}),
          ...(input.role !== undefined ? { role: input.role } : {}),
          ...(input.status !== undefined ? { status: input.status } : {}),
          ...(newPasswordHash ? { passwordHash: newPasswordHash } : {}),
          ...(shouldClearPin ? { approvalPinHash: null } : {}),
        },
      });

      // BUG-017: say what changed, never the password itself.
      const changes = [
        user.fullName !== target.fullName && `tên "${target.fullName}" thành "${user.fullName}"`,
        user.role !== target.role && `vai trò ${ROLE_LABELS[target.role]} thành ${ROLE_LABELS[user.role]}`,
        user.status !== target.status && `trạng thái ${STATUS_LABELS[target.status]} thành ${STATUS_LABELS[user.status]}`,
        newPasswordHash && 'đặt lại mật khẩu',
        target.approvalPinHash && !user.approvalPinHash && 'xóa PIN duyệt',
      ].filter(Boolean).join(', ') || 'không đổi thông tin';
      const locking = nextStatus === 'LOCKED' && target.status !== 'LOCKED';
      if (locking || newPasswordHash || nextRole !== target.role) {
        await tx.session.updateMany({
          where: { userId: target.id, revokedAt: null },
          data: { revokedAt: new Date() },
        });
      }
      if (locking) {
        await writeAuditLog(tx, {
          actorId: auth.user.id,
          action: 'USER_LOCKED',
          targetType: 'User',
          targetId: target.id,
          detail: `Khóa tài khoản @${target.username} và thu hồi mọi phiên hoạt động. Thay đổi: ${changes}.`,
        });
      } else {
        await writeAuditLog(tx, {
          actorId: auth.user.id,
          action: 'USER_UPDATED',
          targetType: 'User',
          targetId: target.id,
          detail: `Cập nhật nhân sự @${target.username}: ${changes}.`,
        });
      }

      return user;
    });

    return NextResponse.json(mapUserPublicDto(updated), { status: 200 });
  } catch (err) {
    return toErrorResponse(err);
  }
}
