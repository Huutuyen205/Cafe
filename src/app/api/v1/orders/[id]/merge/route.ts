import { postById } from '@/app/api/v1/pos';
import { mergeSchema } from '@/modules/orders/schemas';
import { merge } from '@/modules/orders/seating';

export const POST = postById(mergeSchema, merge);
