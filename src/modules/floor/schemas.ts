import { z } from 'zod';

const text = z.string().trim().min(1).regex(/^[^\0]+$/);
export const area = z.strictObject({
  name: text,
  sortOrder: z.number().int().min(0).max(2147483647).optional(),
  active: z.boolean().optional(),
});
export const table = area.extend({ areaId: text });
const changed = (data: object) => Object.keys(data).length !== 0;
export const editArea = area.partial().refine(changed);
export const editTable = table.partial().refine(changed);
export type AreaInput = z.infer<typeof area>;
export type TableInput = z.infer<typeof table>;
type OrderSummary = {
  id: string; code: string; total: number; submittedAt: string; itemCount: number; doneCount: number;
};
export type FloorTable = Required<AreaInput> & { id: string } & (
  { status: 'EMPTY'; order: null } | { status: 'OCCUPIED'; order: OrderSummary }
);
export type FloorArea = Required<AreaInput> & { id: string; tables: FloorTable[] };
export type FloorDto = { areas: FloorArea[] };
