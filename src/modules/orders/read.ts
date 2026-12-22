import type { Prisma } from '@/generated/prisma/client';
import { getDb } from '@/server/db';
import { AppError } from '@/server/errors';
import type { AuthenticatedContext } from '@/server/session';
import type { OrderDto, OrderListDto, OrderQuery } from './schemas';

type Tx = Prisma.TransactionClient;
const summary = {
  id: true, code: true, status: true, serviceType: true, tableName: true,
  total: true, submittedAt: true, paidAt: true, createdByName: true,
} as const;

function scope(auth: AuthenticatedContext): Prisma.OrderWhereInput {
  if (auth.user.role !== 'CASHIER') return {};
  return { OR: [{ status: 'SUBMITTED' }, { shift: { status: 'OPEN' } }, { paidShift: { status: 'OPEN' } }] };
}

export async function orderDto(tx: Tx, id: string, where: Prisma.OrderWhereInput = {}): Promise<OrderDto> {
  const row = await tx.order.findFirst({ where: { id, ...where }, select: {
    ...summary, tableId: true, paymentMode: true, version: true, subtotal: true, discountType: true,
    discountValue: true, discountAmount: true, discountReason: true, paidByName: true,
    voidReason: true, mergedIntoOrderId: true,
    orderItemOrderIdRows: {
      orderBy: [{ batchNo: 'asc' }, { id: 'asc' }],
      select: {
        id: true, batchNo: true, name: true, sizeName: true, unitPrice: true, quantity: true, note: true,
        lineTotal: true, status: true, voidReason: true,
        orderItemModifierOrderItemIdRows: { orderBy: { id: 'asc' }, select: { name: true, price: true } },
      },
    },
    paymentOrderIdRows: { orderBy: { method: 'asc' }, select: {
      method: true, amount: true, receivedAmount: true, changeAmount: true, reference: true,
    } },
  } });
  if (!row) throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy đơn hàng.');
  const { orderItemOrderIdRows, paymentOrderIdRows: payments, submittedAt, paidAt, ...order } = row;
  return { ...order, submittedAt: submittedAt.toISOString(), paidAt: paidAt?.toISOString() ?? null, payments,
    items: orderItemOrderIdRows.map(({ orderItemModifierOrderItemIdRows: modifiers, ...item }) => ({ ...item, modifiers })),
  };
}

export function readOrder(auth: AuthenticatedContext, id: string) {
  return getDb().$transaction(async tx => ({ order: await orderDto(tx, id, scope(auth)) }),
    { isolationLevel: 'RepeatableRead' });
}

export function listOrders(auth: AuthenticatedContext, query: OrderQuery): Promise<OrderListDto> {
  const { date, q, status, page, pageSize } = query;
  const start = date && new Date(date + 'T00:00:00+07:00');
  const search = { contains: q?.replace(/[\\%_]/g, '\\$&'), mode: 'insensitive' } as const;
  const where: Prisma.OrderWhereInput = {
    AND: [scope(auth), q ? { OR: [{ code: search }, { tableName: search }] } : {}],
    status, submittedAt: start ? { gte: start, lt: new Date(start.getTime() + 86400000) } : undefined,
  };
  return getDb().$transaction(async tx => {
    const rows = await tx.order.findMany({ where, orderBy: [{ submittedAt: 'desc' }, { id: 'desc' }],
      skip: (page - 1) * pageSize, take: pageSize, select: { ...summary,
        orderItemOrderIdRows: { where: { status: { not: 'VOIDED' } }, select: { quantity: true } },
      } });
    return { total: await tx.order.count({ where }), page, pageSize,
      items: rows.map(({ submittedAt, paidAt, orderItemOrderIdRows, ...row }) => ({
        ...row, submittedAt: submittedAt.toISOString(), paidAt: paidAt?.toISOString() ?? null,
        itemCount: orderItemOrderIdRows.reduce((s, i) => s + i.quantity, 0),
      })),
    };
  }, { isolationLevel: 'RepeatableRead' });
}
