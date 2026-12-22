import type { Prisma } from '@/generated/prisma/client';
import { AppError } from '@/server/errors';
import { runCommand } from '@/server/pos-command';
import type { AuthenticatedContext } from '@/server/session';

export function vietnamDay(now: Date) {
  return new Date(now.getTime() + 7 * 3600000).toISOString().slice(0, 10);
}

export async function claimCode(tx: Prisma.TransactionClient, userId: string, code?: string) {
  if (code) {
    await tx.$queryRaw`SELECT id FROM order_code_reservations WHERE code=${code} FOR UPDATE`;
    const row = await tx.orderCodeReservation.findUnique({ where: { code } });
    // Prisma biểu diễn cột DATE bằng nửa đêm UTC của ngày ghi trên mã.
    const today = Date.parse(vietnamDay(new Date()));
    const age = row && today - row.businessDate.getTime();
    if (!row || row.userId !== userId || row.orderId || (age !== 0 && age !== 86400000))
      throw new AppError(409, 'ORDER_CODE_INVALID', 'Mã đơn không hợp lệ hoặc đã được sử dụng.');
    return code;
  }
  const day = vietnamDay(new Date());
  const digits = day.replaceAll('-', '');
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(1003, ${Number(digits)}::int)`;
  if (day !== vietnamDay(new Date())) throw new AppError(409, 'ORDER_CODE_INVALID', 'Đã sang ngày mới, vui lòng thử lại.');
  const businessDate = new Date(day);
  const last = await tx.orderCodeReservation.aggregate({ where: { businessDate }, _max: { serialNo: true } });
  const serialNo = (last._max.serialNo ?? 0) + 1;
  if (serialNo > 9999) throw new AppError(409, 'ORDER_CODE_INVALID', 'Đã hết mã đơn trong ngày.');
  const next = 'ORD-' + digits + '-' + String(serialNo).padStart(4, '0');
  await tx.orderCodeReservation.create({ data: { businessDate, serialNo, code: next, userId } });
  return next;
}

export function reserveCode(auth: AuthenticatedContext, data: { idempotencyKey: string }) {
  return runCommand(auth, '/orders/reserve-code', data, async tx => ({ code: await claimCode(tx, auth.user.id) }));
}
