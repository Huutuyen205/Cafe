import { post } from '@/app/api/v1/pos';
import { closeShiftSchema } from '@/modules/shifts/schemas';
import { closeShift } from '@/modules/shifts/service';

export const POST = post(closeShiftSchema, closeShift);
