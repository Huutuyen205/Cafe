import type { Prisma } from '@/generated/prisma/client';
import { lockAvailableTable, lockTable } from '@/modules/floor/service';
import { lockOpenShift } from '@/modules/shifts/service';
import { writeAuditLog } from '@/server/audit';
import { AppError } from '@/server/errors';
import { runCommand } from '@/server/pos-command';
import type { AuthenticatedContext as Auth } from '@/server/session';
import { claimCode } from './codes';
import { checked, validatePayments } from './money';
import { insertBatch, priceItems } from './pricing';
import { orderDto } from './read';
import type { AddItemsInput, CreateOrderInput, PayInput } from './schemas';

type Tx = Prisma.TransactionClient;
function audit(tx: Tx, actorId: string, targetId: string, action: string, detail: string) {
  return writeAuditLog(tx, { actorId, targetId, action, detail, targetType: 'Order' });
}

function settlement(auth: Auth, paidShiftId: string, paidAt: Date) {
  return { status: 'PAID' as const, paidShiftId, paidAt, paidBy: auth.user.id, paidByName: auth.user.fullName };
}

async function recordPayments(tx: Tx, auth: Auth, orderId: string, shiftId: string, total: number,
  payments: ReturnType<typeof validatePayments>) {
  if (payments.length) await tx.payment.createMany({ data: payments.map(p => ({ ...p, orderId, shiftId })) });
  await audit(tx, auth.user.id, orderId, 'ORDER_PAY', 'Thu ' + total + ' đ trong ca ' + shiftId);
}

export function createOrder(auth: Auth, data: CreateOrderInput) {
  return runCommand(auth, '/orders', data, async tx => {
    const shiftId = await lockOpenShift(tx);
    const table = data.tableId ? await lockAvailableTable(tx, data.tableId) : null;
    const { lines, subtotal } = await priceItems(tx, data.items);
    const payments = data.payments && validatePayments(subtotal, data.payments);
    const createdBy = auth.user.id;
    const code = await claimCode(tx, createdBy, data.orderCode);
    const submittedAt = new Date();
    const { id } = await tx.order.create({ data: {
      code, shiftId, tableId: table?.id, tableName: table?.name, serviceType: data.serviceType,
      paymentMode: data.paymentMode, createdBy, createdByName: auth.user.fullName,
      draftStartedAt: new Date(data.draftStartedAt), submittedAt, subtotal, total: subtotal,
      ...(payments && settlement(auth, shiftId, submittedAt)),
    } });
    await tx.orderCodeReservation.update({ where: { code }, data: { orderId: id } });
    await insertBatch(tx, id, 1, lines, submittedAt);
    await audit(tx, createdBy, id, 'ORDER_CREATE', 'Tạo đơn ' + code + ', tổng ' + subtotal + ' đ');
    if (payments) await recordPayments(tx, auth, id, shiftId, subtotal, payments);
    return { order: await orderDto(tx, id) };
  }, ['order.changed', 'kds.changed', 'floor.changed'], 201);
}

async function lockOrder(tx: Tx, id: string, version: number) {
  const previous = await tx.order.findUniqueOrThrow({ where: { id }, select: { tableId: true } });
  if (previous.tableId) await lockTable(tx, previous.tableId);
  await tx.$queryRaw`SELECT id FROM orders WHERE id=${id} FOR UPDATE`;
  const order = await tx.order.findUniqueOrThrow({ where: { id } });
  if (order.status !== 'SUBMITTED') throw new AppError(409, 'ORDER_NOT_OPEN', 'Đơn không còn mở.');
  if (order.version !== version || order.tableId !== previous.tableId)
    throw new AppError(409, 'ORDER_VERSION_CONFLICT', 'Đơn đã thay đổi. Vui lòng tải lại.');
  return order;
}

export function addItems(auth: Auth, data: AddItemsInput, id: string) {
  return runCommand(auth, '/orders/' + id + '/items', data, async tx => {
    await lockOpenShift(tx);
    const order = await lockOrder(tx, id, data.version);
    const batch = await tx.orderItem.aggregate({ where: { orderId: id }, _max: { batchNo: true } });
    const batchNo = (batch._max.batchNo ?? 0) + 1;
    const priced = await priceItems(tx, data.items);
    const subtotal = checked(BigInt(order.subtotal) + BigInt(priced.subtotal));
    await insertBatch(tx, id, batchNo, priced.lines, new Date());
    await tx.order.update({ where: { id }, data: {
      subtotal, total: subtotal, version: { increment: 1 },
      discountAmount: 0, discountType: null, discountValue: null, discountReason: null, discountApprovedBy: null,
    } });
    if (order.discountType) await audit(tx, auth.user.id, id, 'DISCOUNT_REMOVE', 'Gỡ giảm giá khi thêm món.');
    await audit(tx, auth.user.id, id, 'ORDER_ADD_ITEMS', 'Lượt ' + batchNo + ', thêm ' + priced.subtotal + ' đ');
    return { order: await orderDto(tx, id) };
  }, ['order.changed', 'floor.changed', 'kds.changed']);
}

export function pay(auth: Auth, data: PayInput, id: string) {
  return runCommand(auth, '/orders/' + id + '/pay', data, async tx => {
    const shiftId = await lockOpenShift(tx);
    const order = await lockOrder(tx, id, data.version);
    const payments = validatePayments(order.total, data.payments);
    await tx.order.update({ where: { id }, data: { ...settlement(auth, shiftId, new Date()), version: { increment: 1 } } });
    await recordPayments(tx, auth, id, shiftId, order.total, payments);
    return { order: await orderDto(tx, id) };
  }, ['order.changed', 'floor.changed']);
}
