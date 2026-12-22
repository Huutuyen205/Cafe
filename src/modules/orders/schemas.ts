import { z } from 'zod';

export const money = z.number().int().min(0).max(2147483647);
export const command = z.strictObject({ idempotencyKey: z.uuid() });
const text = z.string().refine(s => !s.includes('\0'));
export const identifier = text.min(1).max(100);
const item = z.strictObject({
  menuItemId: identifier, sizeOptionId: identifier.optional(),
  modifierIds: z.array(identifier).max(20).refine(ids => new Set(ids).size === ids.length),
  quantity: z.number().int().min(1).max(50), note: text.max(150).optional(),
});
const payment = z.strictObject({
  method: z.enum(['CASH', 'VIETQR', 'CARD']), amount: money.positive(),
  receivedAmount: money.optional(), reference: text.max(100).optional(),
});
const items = z.array(item).min(1).max(30);
const payments = z.array(payment).max(3);
const version = money.positive();
export const createOrderSchema = command.extend({
  serviceType: z.enum(['DINE_IN', 'TAKEAWAY']), paymentMode: z.enum(['PAY_FIRST', 'PAY_LATER']),
  tableId: identifier.optional(), orderCode: identifier.optional(),
  draftStartedAt: z.iso.datetime({ offset: true }).refine(s => Number.isFinite(Date.parse(s)))
    .transform(s => new Date(s).toISOString()), items, payments: payments.optional(),
}).refine(d => (d.serviceType === 'DINE_IN') === !!d.tableId &&
  (d.paymentMode === 'PAY_FIRST' ? !!d.payments : !!d.tableId && !d.payments && !d.orderCode));
export const addItemsSchema = command.extend({ version, items });
export const paySchema = command.extend({ version, payments });
export const orderQuery = z.strictObject({
  status: z.enum(['SUBMITTED', 'PAID', 'VOIDED', 'MERGED']).optional(),
  date: z.iso.date().optional(), q: text.max(100).trim().optional(),
  page: z.coerce.number().int().min(1).max(21474836).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});
export type ItemInput = z.infer<typeof item>;
export type PaymentInput = z.infer<typeof payment>;
export type CreateOrderInput = z.infer<typeof createOrderSchema>;
export type AddItemsInput = z.infer<typeof addItemsSchema>;
export type PayInput = z.infer<typeof paySchema>;
export type OrderQuery = z.infer<typeof orderQuery>;
export type ReservationDto = { code: string };
export type OrderSummary = {
  id: string; code: string; status: NonNullable<OrderQuery['status']>;
  serviceType: CreateOrderInput['serviceType']; tableName: string | null;
  total: number; submittedAt: string; paidAt: string | null; createdByName: string; itemCount: number;
};
export type OrderListDto = { items: OrderSummary[]; page: number; pageSize: number; total: number };
export type OrderDto = Omit<OrderSummary, 'itemCount'> & {
  paymentMode: CreateOrderInput['paymentMode']; tableId: string | null; version: number; subtotal: number;
  discountType: 'AMOUNT' | 'PERCENT' | null; discountValue: number | null; discountAmount: number;
  discountReason: string | null; paidByName: string | null; voidReason: string | null; mergedIntoOrderId: string | null;
  items: {
    id: string; batchNo: number; name: string; sizeName: string | null; unitPrice: number;
    modifiers: { name: string; price: number }[]; quantity: number; note: string | null;
    lineTotal: number; status: 'QUEUED' | 'IN_PROGRESS' | 'DONE' | 'VOIDED'; voidReason: string | null;
  }[];
  payments: {
    method: PaymentInput['method']; amount: number; receivedAmount: number | null;
    changeAmount: number; reference: string | null;
  }[];
};
