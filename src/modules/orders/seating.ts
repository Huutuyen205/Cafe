import { lockOpenShift } from '@/modules/shifts/service';
import { writeAuditLog } from '@/server/audit';
import { AppError } from '@/server/errors';
import { runCommand } from '@/server/pos-command';
import type { AuthenticatedContext as Auth } from '@/server/session';
import { revise } from './changes';
import { claimCode } from './codes';
import { lockLines, lockOrders } from './locks';
import { checked } from './money';
import { orderDto } from './read';
import type { MergeInput, SplitInput, TransferInput } from './schemas';

export function transfer(auth: Auth, data: TransferInput, id: string) {
  return runCommand(auth, '/orders/' + id + '/transfer', data, async tx => {
    await lockOpenShift(tx);
    const { order, table } = await lockOrders(tx, id, data.version, data.tableId);
    await tx.order.update({ where: { id }, data: {
      tableId: data.tableId, tableName: table!.name, version: { increment: 1 },
    } });
    await writeAuditLog(tx, { actorId: auth.user.id, targetId: id, targetType: 'Order',
      action: 'ORDER_TRANSFER', detail: 'Chuyển từ ' + order.tableName + ' sang ' + table!.name });
    return { order: await orderDto(tx, id) };
  }, ['order.changed', 'floor.changed', 'kds.changed']);
}

function invalid(): never {
  throw new AppError(400, 'SPLIT_INVALID', 'Kiểm tra món và số lượng tách. Đơn cũ phải còn món.');
}

export function split(auth: Auth, data: SplitInput, id: string) {
  return runCommand(auth, '/orders/' + id + '/split', data, async tx => {
    const shiftId = await lockOpenShift(tx);
    const { order, table } = await lockOrders(tx, id, data.version, data.tableId);
    const lines = (await lockLines(tx, id)).filter(l => l.status !== 'VOIDED');
    const amounts = new Map(data.items.map(i => [i.orderItemId, i.quantity]));
    if (!amounts.size || amounts.size !== data.items.length) invalid();
    const moving = lines.filter(l => amounts.has(l.id)).map(line => {
      const quantity = amounts.get(line.id)!;
      if (!Number.isInteger(quantity) || quantity < 1 || quantity > line.quantity) invalid();
      const lineTotal = checked(BigInt(line.lineTotal) * BigInt(quantity) / BigInt(line.quantity));
      return { line, quantity, lineTotal };
    });
    if (moving.length !== amounts.size || lines.every(l => amounts.get(l.id) === l.quantity)) invalid();
    const subtotal = checked(moving.reduce((sum, m) => sum + BigInt(m.lineTotal), 0n));
    const actorId = auth.user.id;
    const code = await claimCode(tx, actorId);
    const now = new Date();
    const { id: orderId } = await tx.order.create({ data: {
      code, shiftId, createdBy: actorId, createdByName: auth.user.fullName, submittedAt: now, draftStartedAt: now,
      serviceType: 'DINE_IN', paymentMode: 'PAY_LATER', status: 'SUBMITTED', tableId: data.tableId,
      tableName: table!.name, subtotal, total: subtotal,
    } });
    await tx.orderCodeReservation.update({ where: { code }, data: { orderId } });
    for (const { line, quantity, lineTotal } of moving) {
      const where = { id: line.id };
      if (quantity === line.quantity) {
        await tx.orderItem.update({ where, data: { orderId } });
      } else {
        await tx.orderItem.update({ where, data: { quantity: line.quantity - quantity, lineTotal: line.lineTotal - lineTotal } });
        const { batchNo, menuItemId, name, basePrice, sizeOptionId, sizeName, extraPrice, unitPrice,
          note, status, sentAt, kdsAckAt, startedAt, doneAt } = line;
        await tx.orderItem.create({ data: {
          orderId, batchNo, menuItemId, name, basePrice, sizeOptionId, sizeName, extraPrice, unitPrice,
          quantity, note, lineTotal, status, sentAt, kdsAckAt, startedAt, doneAt, originItemId: line.originItemId ?? line.id,
          orderItemModifierOrderItemIdRows: { create: line.orderItemModifierOrderItemIdRows.map(
            ({ modifierId, name, price }) => ({ modifierId, name, price })) },
        } });
      }
    }
    await revise(tx, actorId, order, checked(BigInt(order.subtotal) - BigInt(subtotal)));
    await writeAuditLog(tx, { actorId, targetId: id, targetType: 'Order', action: 'ORDER_SPLIT',
      detail: JSON.stringify({ orderId, code, subtotal, items: data.items }) });
    return { order: await orderDto(tx, id), newOrder: await orderDto(tx, orderId) };
  }, ['order.changed', 'floor.changed', 'kds.changed']);
}

export function merge(auth: Auth, data: MergeInput, id: string) {
  return runCommand(auth, '/orders/' + id + '/merge', data, async tx => {
    if (id === data.targetOrderId) throw new AppError(400, 'VALIDATION_ERROR', 'Chọn hai đơn khác nhau.');
    await lockOpenShift(tx);
    const { order, target } = await lockOrders(tx, id, data.version, undefined, data);
    const subtotal = checked(BigInt(order.subtotal) + BigInt(target!.subtotal));
    const orderId = data.targetOrderId;
    const last = await tx.orderItem.aggregate({ where: { orderId }, _max: { batchNo: true } });
    let next = last._max.batchNo ?? 0;
    const lines = await lockLines(tx, id);
    const batches = new Set(lines.filter(l => l.status !== 'VOIDED').map(l => l.batchNo));
    for (const batchNo of batches) {
      await tx.orderItem.updateMany({ where: { orderId: id, batchNo, status: { not: 'VOIDED' } },
        data: { orderId, batchNo: checked(BigInt(++next)) } });
    }
    const actorId = auth.user.id;
    await revise(tx, actorId, order, 0, { status: 'MERGED', mergedIntoOrderId: orderId });
    await revise(tx, actorId, target!, subtotal);
    await writeAuditLog(tx, { actorId, targetId: id, targetType: 'Order', action: 'ORDER_MERGE',
      detail: JSON.stringify({ targetOrderId: orderId, subtotal: order.subtotal, total: order.total,
        targetSubtotal: target!.subtotal, targetTotal: target!.total }) });
    return { order: await orderDto(tx, orderId) };
  }, ['order.changed', 'floor.changed', 'kds.changed']);
}
