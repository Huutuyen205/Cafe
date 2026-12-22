import type { Prisma } from '@/generated/prisma/client';
import { lockAvailableTable } from '@/modules/floor/service';
import { lockOpenShift, reserveCash } from '@/modules/shifts/service';
import { writeAuditLog } from '@/server/audit';
import { revise } from './changes';
import { runCommand } from '@/server/pos-command';
import type { AuthenticatedContext as Auth } from '@/server/session';
import { lockOrders } from './locks';
import { approve, calculate, logDiscount, ownerRequired } from './discount';
import { claimCode } from './codes';
import { checked, validatePayments } from './money';
import { insertBatch, priceItems } from './pricing';
import { orderDto } from './read';
import type { AddItemsInput, CreateOrderInput, PayInput } from './schemas';

type Tx = Prisma.TransactionClient;
const vnd = (amount: number) => amount.toLocaleString('vi-VN') + ' đ';
function audit(tx: Tx, actorId: string, targetId: string, action: string, detail: string) {
  return writeAuditLog(tx, { actorId, targetId, action, detail, targetType: 'Order' });
}

function settlement(auth: Auth, paidShiftId: string, paidAt: Date) {
  return { status: 'PAID' as const, paidShiftId, paidAt, paidBy: auth.user.id, paidByName: auth.user.fullName };
}

async function recordPayments(tx: Tx, auth: Auth, orderId: string, shiftId: string, total: number,
  payments: ReturnType<typeof validatePayments>) {
  const cash = payments.find(p => p.method === 'CASH');
  if (cash) await reserveCash(tx, shiftId, cash.amount);
  if (payments.length) await tx.payment.createMany({ data: payments.map(p => ({ ...p, orderId, shiftId })) });
  await audit(tx, auth.user.id, orderId, 'ORDER_PAY', 'Thu ' + vnd(total));
}

export function createOrder(auth: Auth, data: CreateOrderInput) {
  return runCommand(auth, '/orders', data, async tx => {
    const d = data.discount;
    const approver = d && await approve(tx, auth, d.approval, d.type === 'PERCENT' ? d.value > 20 :
      ownerRequired(d, (await priceItems(tx, data.items, true)).subtotal));
    const shiftId = await lockOpenShift(tx);
    const table = data.tableId ? await lockAvailableTable(tx, data.tableId) : null;
    const { lines, subtotal } = await priceItems(tx, data.items);
    const discount = d && approver && calculate(d, subtotal, approver);
    const total = discount?.total ?? subtotal;
    const payments = data.payments && validatePayments(total, data.payments);
    const createdBy = auth.user.id;
    const code = await claimCode(tx, createdBy, data.orderCode);
    const submittedAt = new Date();
    const { id } = await tx.order.create({ data: {
      code, shiftId, tableId: table?.id, tableName: table?.name, serviceType: data.serviceType,
      paymentMode: data.paymentMode, createdBy, createdByName: auth.user.fullName,
      draftStartedAt: new Date(data.draftStartedAt), submittedAt, subtotal, total, ...discount,
      ...(payments && settlement(auth, shiftId, submittedAt)),
    } });
    await tx.orderCodeReservation.update({ where: { code }, data: { orderId: id } });
    await insertBatch(tx, id, 1, lines, submittedAt);
    await audit(tx, createdBy, id, 'ORDER_CREATE', 'Tạo đơn ' + code + ', tổng ' + vnd(total));
    if (discount) await logDiscount(tx, createdBy, id, discount);
    if (payments) await recordPayments(tx, auth, id, shiftId, total, payments);
    return { order: await orderDto(tx, id) };
  }, ['order.changed', 'kds.changed', 'floor.changed'], 201);
}

export function addItems(auth: Auth, data: AddItemsInput, id: string) {
  return runCommand(auth, '/orders/' + id + '/items', data, async tx => {
    await lockOpenShift(tx);
    const { order } = await lockOrders(tx, id, data.version);
    const batch = await tx.orderItem.aggregate({ where: { orderId: id }, _max: { batchNo: true } });
    const batchNo = (batch._max.batchNo ?? 0) + 1;
    const priced = await priceItems(tx, data.items);
    const subtotal = checked(BigInt(order.subtotal) + BigInt(priced.subtotal));
    await insertBatch(tx, id, batchNo, priced.lines, new Date());
    await revise(tx, auth.user.id, order, subtotal);
    await audit(tx, auth.user.id, id, 'ORDER_ADD_ITEMS', 'Lượt ' + batchNo + ', thêm ' + vnd(priced.subtotal));
    return { order: await orderDto(tx, id) };
  }, ['order.changed', 'floor.changed', 'kds.changed']);
}

export function pay(auth: Auth, data: PayInput, id: string) {
  return runCommand(auth, '/orders/' + id + '/pay', data, async tx => {
    const shiftId = await lockOpenShift(tx);
    const { order } = await lockOrders(tx, id, data.version);
    const payments = validatePayments(order.total, data.payments);
    await tx.order.update({ where: { id }, data: { ...settlement(auth, shiftId, new Date()), version: { increment: 1 } } });
    await recordPayments(tx, auth, id, shiftId, order.total, payments);
    return { order: await orderDto(tx, id) };
  }, ['order.changed', 'floor.changed']);
}
