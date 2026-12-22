import type { z } from 'zod';
import { command, money } from '../orders/schemas';

export const openShiftSchema = command.extend({ openingCash: money });
export type OpenShiftInput = z.infer<typeof openShiftSchema>;
export type CurrentShiftDto = {
  shift: { id: string; openedByName: string; openedAt: string; openingCash: number; openTableCount: number } | null;
  pendingExplanation: {
    shiftId: string; openedAt: string; closedAt: string; openingCash: number;
    expectedCash: number; countedCash: number; variance: number;
  } | null;
};
