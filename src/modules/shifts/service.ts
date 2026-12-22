import type { Prisma } from '@/generated/prisma/client';
import { getDb } from '@/server/db';
import { AppError } from '@/server/errors';
import { writeAuditLog } from '@/server/audit';
import { runCommand } from '@/server/pos-command';
import type { AuthenticatedContext } from '@/server/session';
import { checked } from '@/modules/orders/money';
import type { DayPage } from '@/modules/reports/schemas';
import { days } from '@/modules/reports/schemas';
import type { CloseShiftInput, CurrentShiftDto, ExplainShiftInput, OpenShiftInput, ShiftDetailDto, ShiftDto, ShiftListDto } from './schemas';

type Tx = Prisma.TransactionClient;

// Mở ca, chốt ca và giải trình lấy khóa này trước khi khóa dòng ca.
export async function lockShiftChange(tx: Tx) {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(1002, 1)`;
}

export async function lockOpenShift(tx: Tx) {
  const [shift] = await tx.$queryRaw<{ id: string }[]>`SELECT id FROM shifts WHERE status='OPEN' FOR SHARE`;
  if (!shift) throw new AppError(409, 'SHIFT_REQUIRED', 'Vui lòng mở ca trước khi bán hàng.');
  return shift.id;
}

async function bookCash(tx: Tx, shiftId: string, added = 0n) {
  const [row] = await tx.$queryRaw<{ total: bigint }[]>`
    SELECT opening_cash + coalesce((SELECT sum(amount) FROM payments WHERE shift_id=s.id AND method='CASH'), 0)::bigint AS total
    FROM shifts s WHERE id=${shiftId}`;
  return checked(row!.total + added);
}

// Any shift that accepts cash must still fit the ledger column at closing time.
// Taken after every order lock and held to commit, so two payments cannot both pass the last check.
export async function reserveCash(tx: Tx, shiftId: string, amount: number) {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(1004, hashtext(${shiftId}))`;
  await bookCash(tx, shiftId, BigInt(amount));
}

const TOLERANCE = 10000;
const pending = {
  status: 'CLOSED', explanation: null, OR: [{ variance: { gt: TOLERANCE } }, { variance: { lt: -TOLERANCE } }],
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
      detail: 'Tiền đầu ca ' + data.openingCash.toLocaleString('vi-VN') + ' đ' });
    return current(tx);
  }, ['shift.changed']);
}

const fields = {
  id: true, status: true, openedAt: true, openingCash: true, closedAt: true, expectedCash: true, countedCash: true,
  variance: true, explanation: true, openedByUser: { select: { fullName: true } }, closedByUser: { select: { fullName: true } },
} as const satisfies Prisma.ShiftSelect;

function shiftDto({ openedByUser, closedByUser, ...shift }: Prisma.ShiftGetPayload<{ select: typeof fields }>): ShiftDto {
  return { ...shift, openedByName: openedByUser.fullName, closedByName: closedByUser?.fullName ?? null,
    openedAt: shift.openedAt.toISOString(), closedAt: shift.closedAt?.toISOString() ?? null,
    explanationRequired: shift.explanation === null && Math.abs(shift.variance ?? 0) > TOLERANCE };
}

async function detail(tx: Tx, id: string): Promise<ShiftDetailDto> {
  const row = await tx.shift.findUnique({ where: { id }, select: { ...fields, shiftHandoverSnapshotShiftIdRows: {
    select: { orderCode: true, tableName: true, total: true }, orderBy: [{ tableName: 'asc' }, { orderCode: 'asc' }],
  } } });
  if (!row) throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy ca làm việc.');
  const { shiftHandoverSnapshotShiftIdRows: handover, ...shift } = row;
  return { ...shiftDto(shift), handover };
}

export function readShiftDetail(id: string) {
  return getDb().$transaction(async tx => ({ shift: await detail(tx, id) }), { isolationLevel: 'RepeatableRead' });
}

export function listShifts({ page, pageSize, ...range }: DayPage): Promise<ShiftListDto> {
  const where = { openedAt: days(range) };
  return getDb().$transaction(async tx => ({
    items: (await tx.shift.findMany({ where, select: fields, orderBy: [{ openedAt: 'desc' }, { id: 'desc' }],
      skip: (page - 1) * pageSize, take: pageSize })).map(shiftDto),
    total: await tx.shift.count({ where }), page, pageSize,
  }), { isolationLevel: 'RepeatableRead' });
}

export function closeShift(auth: AuthenticatedContext, data: CloseShiftInput) {
  return runCommand(auth, '/shifts/current/close', data, async tx => {
    await lockShiftChange(tx);
    // Waits for every sale holding this shift FOR SHARE. The queries below then see their committed result.
    const [shift] = await tx.$queryRaw<{ status: string; opening: number; openedAt: Date }[]>`
      SELECT status::text, opening_cash AS opening, opened_at AS "openedAt" FROM shifts
      WHERE id=${data.shiftId} FOR UPDATE`;
    if (!shift) throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy ca làm việc.');
    if (shift.status !== 'OPEN') throw new AppError(409, 'SHIFT_NOT_OPEN', 'Ca này đã đóng hoặc không còn là ca đang mở.');
    const expectedCash = await bookCash(tx, data.shiftId);
    const { countedCash } = data;
    const variance = countedCash - expectedCash;
    const actorId = auth.user.id;
    const open = await tx.order.findMany({ where: { status: 'SUBMITTED' },
      select: { id: true, code: true, tableId: true, tableName: true, total: true } });
    await tx.shiftHandoverSnapshot.createMany({ data: open.map(o => ({
      shiftId: data.shiftId, orderId: o.id, orderCode: o.code, tableId: o.tableId!, tableName: o.tableName!, total: o.total,
    })) });
    await tx.shift.update({ where: { id: data.shiftId }, data: { status: 'CLOSED', closedBy: actorId,
      closedAt: new Date(Math.max(Date.now(), shift.openedAt.getTime())), countedCash, expectedCash, variance } });
    await writeAuditLog(tx, { actorId, action: 'SHIFT_CLOSE', targetType: 'Shift', targetId: data.shiftId,
      detail: JSON.stringify({ openingCash: shift.opening, expectedCash, countedCash, variance, handoverCount: open.length }) });
    return { shift: await detail(tx, data.shiftId) };
  }, ['shift.changed']);
}

export function explainShift(auth: AuthenticatedContext, data: ExplainShiftInput, id: string) {
  return runCommand(auth, '/shifts/' + id + '/explanation', data, async tx => {
    const { explanation } = data;
    await lockShiftChange(tx);
    const shift = await detail(tx, id);
    if (shift.explanation !== null)
      throw new AppError(409, 'EXPLANATION_ALREADY_SUBMITTED', 'Ca này đã có giải trình, không sửa được.');
    if (!shift.explanationRequired)
      throw new AppError(409, 'EXPLANATION_NOT_REQUIRED', 'Ca này không cần giải trình.');
    // Raw SQL leaves updated_at alone. INV-6 lets a closed shift change only its explanation.
    await tx.$executeRaw`UPDATE shifts SET explanation=${explanation} WHERE id=${id}`;
    await writeAuditLog(tx, { actorId: auth.user.id, action: 'SHIFT_EXPLAIN', targetType: 'Shift', targetId: id,
      detail: JSON.stringify({ variance: shift.variance, explanation }) });
    return { shift: await detail(tx, id) };
  }, ['shift.changed']);
}
