import { lockStaff } from '@/server/staff';
import { NextResponse } from 'next/server';
import { canManageUserRole } from '@/modules/auth/policy';
import { CreateUserSchema, ROLE_LABELS } from '@/modules/auth/schemas';
import { writeAuditLog } from '@/server/audit';
import { hashSecret } from '@/server/crypto';
import { getDb } from '@/server/db';
import { AppError, toErrorResponse } from '@/server/errors';
import { mapUserPublicDto, requireSession } from '@/server/session';

export async function GET(request: Request): Promise<NextResponse> {
  try {
    const auth = await requireSession(['OWNER', 'MANAGER']);
    const { searchParams } = new URL(request.url);
    const role = searchParams.get('role');
    const status = searchParams.get('status');

    const db = getDb();
    const users = await db.user.findMany({
      where: {
        ...(auth.user.role === 'MANAGER' ? { AND: { role: { in: ['CASHIER', 'BARISTA'] } } } : {}),
        ...(role === 'OWNER' ||
          role === 'MANAGER' ||
          role === 'CASHIER' ||
          role === 'BARISTA'
          ? { role }
          : {}),
        ...(status === 'ACTIVE' || status === 'LOCKED' ? { status } : {}),
      },
      orderBy: [{ role: 'asc' }, { createdAt: 'asc' }],
    });

    return NextResponse.json(
      { items: users.map(mapUserPublicDto) },
      { status: 200 },
    );
  } catch (err) {
    return toErrorResponse(err, 'USERNAME_TAKEN');
  }
}

export async function POST(request: Request): Promise<NextResponse> {
  try {
    const auth = await requireSession(['OWNER', 'MANAGER']);
    const rawBody: unknown = await request.json();
    const input = CreateUserSchema.parse(rawBody);

    if (!canManageUserRole(auth.user.role, input.role)) {
      throw new AppError(
        403,
        'FORBIDDEN_ROLE_SCOPE',
        'Quản lý chỉ được tạo tài khoản Thu ngân hoặc Pha chế.',
      );
    }

    if (input.approvalPin && auth.user.role !== 'OWNER') {
      throw new AppError(
        403,
        'FORBIDDEN',
        'Chỉ Chủ quán mới có quyền cài đặt mã PIN duyệt.',
      );
    }

    const db = getDb();
    const existing = await db.user.findUnique({
      where: { username: input.username },
    });
    if (existing) {
      throw new AppError(
        409,
        'USERNAME_TAKEN',
        'Tên đăng nhập đã tồn tại trong hệ thống.',
      );
    }

    const passwordHash = await hashSecret(input.password);
    const supportsPin = input.role === 'OWNER' || input.role === 'MANAGER';
    const approvalPinHash =
      supportsPin && input.approvalPin
        ? await hashSecret(input.approvalPin)
        : null;

    const created = await db.$transaction(async (tx) => {
      await lockStaff(tx, auth);
      const user = await tx.user.create({
        data: {
          username: input.username,
          fullName: input.fullName,
          role: input.role,
          passwordHash,
          approvalPinHash,
        },
      });
      await writeAuditLog(tx, {
        actorId: auth.user.id,
        action: 'USER_CREATED',
        targetType: 'User',
        targetId: user.id,
        detail: `Tạo nhân sự @${user.username} vai trò ${ROLE_LABELS[user.role]}`,
      });
      return user;
    });

    return NextResponse.json(mapUserPublicDto(created), { status: 201 });
  } catch (err) {
    return toErrorResponse(err, 'USERNAME_TAKEN');
  }
}
