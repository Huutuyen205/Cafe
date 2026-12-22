import { postById } from '@/app/api/v1/pos';
import { splitSchema } from '@/modules/orders/schemas';
import { split } from '@/modules/orders/seating';

export const POST = postById(splitSchema, split);
