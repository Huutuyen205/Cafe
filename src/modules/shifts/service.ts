import type { Prisma } from '@/generated/prisma/client';
import { getDb } from '@/server/db';
import { AppError } from '@/server/errors';
import { writeAuditLog } from '@/server/audit';
import { runCommand } from '@/server/pos-command';
import type { AuthenticatedContext } from '@/server/session';
import type { CurrentShiftDto, OpenShiftInput } from './schemas';

type Tx = Prisma.TransactionClient;

// T-040 cần lấy cùng khóa này trước khi khóa ca FOR UPDATE.
export async function lockShiftChange(tx: Tx) {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(1002, 1)`;
}

export async function lockOpenShift(tx: Tx) {
  const [shift] = await tx.$queryRaw<{ id: string }[]>`SELECT id FROM shifts WHERE status='OPEN' FOR SHARE`;
  if (!shift) throw new AppError(409, 'SHIFT_REQUIRED', 'Vui lòng mở ca trước khi bán hàng.');
  return shift.id;
}

const pending = {
  status: 'CLOSED', explanation: null, OR: [{ variance: { gt: 10000 } }, { variance: { lt: -10000 } }],
} as const satisfies Prisma.ShiftWhereInput;

async function current(tx: Tx): Promise<CurrentShiftDto> {
  const shift = await tx.shift.findFirst({ where: { status: 'OPEN' }, select: {
    id: true, openingCash: true, openedAt: true, openedByUser: { select: { fullName: true } },
  } });
  const last = await tx.shift.findFirst({ where: pending, orderBy: { closedAt: 'desc' }, select: {
    id: true, openedAt: true, closedAt: true, openingCash: true, expectedCash: true, countedCash: true, variance: true,
  } });
  return {
    shift: shift && {
      id: shift.id, openedAt: shift.openedAt.toISOString(), openedByName: shift.openedByUser.fullName,
      openingCash: shift.openingCash, openTableCount: await tx.order.count({ where: { status: 'SUBMITTED' } }),
    },
    pendingExplanation: last && {
      shiftId: last.id, openedAt: last.openedAt.toISOString(), closedAt: last.closedAt!.toISOString(),
      openingCash: last.openingCash, expectedCash: last.expectedCash!, countedCash: last.countedCash!, variance: last.variance!,
    },
  };
}

export function readShift() {
  return getDb().$transaction(current, { isolationLevel: 'RepeatableRead' });
}

export function openShift(auth: AuthenticatedContext, data: OpenShiftInput) {
  return runCommand(auth, '/shifts/open', data, async tx => {
    await lockShiftChange(tx);
    if (await tx.shift.findFirst({ where: { status: 'OPEN' }, select: { id: true } }))
      throw new AppError(409, 'SHIFT_ALREADY_OPEN', 'Đã có ca đang mở.');
    if (await tx.shift.findFirst({ where: pending, select: { id: true } }))
      throw new AppError(409, 'EXPLANATION_REQUIRED', 'Cần giải trình chênh lệch ca trước.');
    const actorId = auth.user.id;
    const shift = await tx.shift.create({ data: { openedBy: actorId, openingCash: data.openingCash } });
    await writeAuditLog(tx, { actorId, action: 'SHIFT_OPEN', targetType: 'Shift', targetId: shift.id,
      detail: 'Tiền đầu ca ' + data.openingCash + ' đ' });
    return current(tx);
  }, ['shift.changed']);
}
