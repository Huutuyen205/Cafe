import { postById } from '@/app/api/v1/pos';
import { transferSchema } from '@/modules/orders/schemas';
import { transfer } from '@/modules/orders/seating';

export const POST = postById(transferSchema, transfer);
