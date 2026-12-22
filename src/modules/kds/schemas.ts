import { z } from 'zod';
import { identifier, type OrderDto } from '@/modules/orders/schemas';

const itemIds = z.array(identifier).min(1).max(50).refine(ids => new Set(ids).size === ids.length);
export const progressSchema = z.strictObject({ itemIds, status: z.enum(['IN_PROGRESS', 'DONE']) });
export const ackSchema = z.strictObject({ itemIds });
export const queueQuery = z.strictObject({ since: z.string().max(100).optional() });
export type ProgressInput = z.infer<typeof progressSchema>;
export type AckInput = z.infer<typeof ackSchema>;

export type KdsItem = {
  id: string; name: string; sizeName: string | null; modifiers: string[]; quantity: number;
  note: string | null; status: OrderDto['items'][number]['status']; voidedAt: string | null;
  // True once received, and always true for a voided line because it needs no receipt.
  acked: boolean;
};
export type KdsTicket = {
  orderId: string; orderCode: string; batchNo: number; serviceType: OrderDto['serviceType'];
  tableName: string | null; sentAt: string; items: KdsItem[];
};
export type KdsQueueDto = { changed: boolean; cursor: string; serverTime: string; tickets: KdsTicket[] };
