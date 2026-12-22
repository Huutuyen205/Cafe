import { postById } from '@/app/api/v1/pos';
import { voidSchema } from '@/modules/orders/schemas';
import { voidOrder } from '@/modules/orders/changes';

export const POST = postById(voidSchema, voidOrder);
