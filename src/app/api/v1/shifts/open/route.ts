import { post } from '@/app/api/v1/pos';
import { openShiftSchema } from '@/modules/shifts/schemas';
import { openShift } from '@/modules/shifts/service';

export const POST = post(openShiftSchema, openShift);
