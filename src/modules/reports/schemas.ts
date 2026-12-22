import { z } from 'zod';
import { identifier } from '../orders/schemas';

const day = z.iso.date().refine(s => s >= '2000-01-01');
const ordered = ({ from, to }: { from?: string; to?: string }) => !from || !to || from <= to;
const paging = {
  page: z.coerce.number().int().min(1).max(21474836).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
};
export const rangeQuery = z.strictObject({ from: day, to: day }).refine(ordered);
export const shiftQuery = z.strictObject({ from: day.optional(), to: day.optional(), ...paging }).refine(ordered);
export const auditQuery = z.strictObject({ from: day.optional(), to: day.optional(), action: identifier.optional(), ...paging })
  .refine(ordered);
export type Range = z.infer<typeof rangeQuery>;
export type DayPage = z.infer<typeof shiftQuery>;
export type AuditQuery = z.infer<typeof auditQuery>;

// BR-21: whole Vietnamese days, both ends included.
export function days({ from, to }: Partial<Range>) {
  const start = (d: string) => new Date(d + 'T00:00:00+07:00');
  return { gte: from && start(from), lt: to && new Date(start(to).getTime() + 86400000) };
}

export type RevenueDto = {
  total: number; orderCount: number; discountTotal: number;
  byDay: { date: string; orderCount: number; total: number }[];
  byMethod: { method: 'CASH' | 'VIETQR' | 'CARD'; amount: number; count: number }[];
  byShift: { shiftId: string; openedAt: string; closedAt: string | null; openedByName: string; total: number; orderCount: number }[];
};
export type TopItemsDto = { items: { menuItemId: string; name: string; quantity: number; revenue: number }[] };
export type VoidsDto = { items: {
  kind: 'ORDER' | 'ITEM'; orderCode: string; tableName: string | null; itemName: string | null; quantity: number | null;
  amount: number; reason: string; voidedByName: string | null; approvedByName: string | null; voidedAt: string;
}[] };
export type AuditLogsDto = { items: {
  id: string; createdAt: string; action: string; targetType: string; targetId: string; detail: string;
  actorName: string | null; approverName: string | null;
}[]; total: number; page: number; pageSize: number };
