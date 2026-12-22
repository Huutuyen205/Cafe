import type { z } from 'zod';
import { command, identifier, money, reasonText } from '../orders/schemas';

export const openShiftSchema = command.extend({ openingCash: money });
export const closeShiftSchema = command.extend({ shiftId: identifier, countedCash: money });
export const explainShiftSchema = command.extend({ explanation: reasonText(500) });
export type CloseShiftInput = z.infer<typeof closeShiftSchema>;
export type ExplainShiftInput = z.infer<typeof explainShiftSchema>;
export type OpenShiftInput = z.infer<typeof openShiftSchema>;
export type CurrentShiftDto = {
  shift: { id: string; openedByName: string; openedAt: string; openingCash: number; openTableCount: number } | null;
  pendingExplanation: {
    shiftId: string; openedAt: string; closedAt: string; openingCash: number;
    expectedCash: number; countedCash: number; variance: number;
  } | null;
};
// An open shift returns null for every reconciliation field (blind close, E04-REQ-02).
export type ShiftDto = {
  id: string; status: 'OPEN' | 'CLOSED'; openedByName: string; openedAt: string; openingCash: number;
  closedByName: string | null; closedAt: string | null; expectedCash: number | null;
  countedCash: number | null; variance: number | null; explanation: string | null; explanationRequired: boolean;
};
export type ShiftDetailDto = ShiftDto & { handover: { orderCode: string; tableName: string; total: number }[] };
export type ShiftListDto = { items: ShiftDto[]; total: number; page: number; pageSize: number };
