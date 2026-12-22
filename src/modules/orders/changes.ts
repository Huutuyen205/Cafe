import type { Order, Prisma } from '@/generated/prisma/client';
import { lockOpenShift } from '@/modules/shifts/service';
import { writeAuditLog } from '@/server/audit';
import { AppError } from '@/server/errors';
import { runCommand } from '@/server/pos-command';
import type { AuthenticatedContext as Auth } from '@/server/session';
import { approve, calculate, clearDiscount, logDiscount, ownerRequired } from './discount';
import { lockLines, lockOrders, previewOpen } from './locks';
import { checked } from './money';
import { orderDto } from './read';
import type { DiscountInput, VoidInput } from './schemas';

export async function revise(tx: Prisma.TransactionClient, actorId: string, order: Order, subtotal: number,
  changes: Prisma.OrderUncheckedUpdateInput = {}) {
  await tx.order.update({ where: { id: order.id }, data: {
    ...clearDiscount, subtotal, total: subtotal, version: { increment: 1 }, ...changes,
  } });
  if (order.discountType) await writeAuditLog(tx, { actorId, targetType: 'Order', targetId: order.id,
    action: 'DISCOUNT_REMOVE', detail: 'Gỡ giảm giá ' + order.discountAmount.toLocaleString('vi-VN') + ' đ khi đổi món.' });
}

export function setDiscount(auth: Auth, data: DiscountInput, id: string) {
  return runCommand(auth, '/orders/' + id + '/discount', data, async tx => {
    const d = data.discount;
    const approver = d && await approve(tx, auth, d.approval, ownerRequired(d, (await previewOpen(tx, id)).subtotal));
    await lockOpenShift(tx);
    const { order } = await lockOrders(tx, id, data.version);
    const discount = d && approver && calculate(d, order.subtotal, approver);
    await tx.order.update({ where: { id }, data: {
      ...(discount ?? { ...clearDiscount, total: order.subtotal }), version: { increment: 1 },
    } });
    if (discount) await logDiscount(tx, auth.user.id, id, discount);
    else await writeAuditLog(tx, { actorId: auth.user.id, targetType: 'Order', targetId: id,
      action: 'DISCOUNT_REMOVE', detail: 'Gỡ giảm giá ' + order.discountAmount.toLocaleString('vi-VN') + ' đ.' });
    return { order: await orderDto(tx, id) };
  }, ['order.changed', 'floor.changed']);
}

export function voidOrder(auth: Auth, data: VoidInput, id: string, itemId?: string) {
  const path = '/orders/' + id + (itemId ? '/items/' + itemId : '') + '/void';
  return runCommand(auth, path, data, async tx => {
    await previewOpen(tx, id);
    const approver = await approve(tx, auth, data.approval, false);
    await lockOpenShift(tx);
    const { order } = await lockOrders(tx, id, data.version);
    const lines = await lockLines(tx, id);
    const item = lines.find(l => l.id === itemId);
    if (itemId && !item) throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy dòng món.');
    if (item?.status === 'VOIDED') throw new AppError(409, 'ITEM_ALREADY_VOIDED', 'Món đã hủy.');
    const entire = !item || lines.every(l => l.status === 'VOIDED' || l.id === itemId);
    const actorId = auth.user.id;
    const fields = { status: 'VOIDED' as const, voidedAt: new Date(), voidedBy: actorId,
      voidApprovedBy: approver.id, voidReason: data.reason };
    await tx.orderItem.updateMany({ where: { orderId: id, id: itemId, status: { not: 'VOIDED' } }, data: fields });
    const subtotal = entire ? 0 : checked(BigInt(order.subtotal) - BigInt(item!.lineTotal));
    await revise(tx, actorId, order, subtotal, entire ? fields : {});
    // Same instant as the voided rows, so the report never files it under the day the request started waiting.
    await writeAuditLog(tx, { actorId, approverId: approver.id, createdAt: fields.voidedAt,
      targetType: entire ? 'Order' : 'OrderItem', targetId: entire ? id : item!.id,
      action: entire ? 'ORDER_VOID' : 'ORDER_ITEM_VOID', detail: JSON.stringify({
        orderId: id, code: order.code, tableName: order.tableName, reason: data.reason,
        subtotal: order.subtotal, total: order.total, amount: entire ? order.subtotal : item!.lineTotal,
        itemId, quantity: item?.quantity, voidedAt: fields.voidedAt,
      }) });
    return { order: await orderDto(tx, id) };
  }, ['order.changed', 'kds.changed', 'floor.changed']);
}
