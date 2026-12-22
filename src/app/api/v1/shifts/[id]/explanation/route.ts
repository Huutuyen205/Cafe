import { postById } from '@/app/api/v1/pos';
import { explainShiftSchema } from '@/modules/shifts/schemas';
import { explainShift } from '@/modules/shifts/service';

export const POST = postById(explainShiftSchema, explainShift);
