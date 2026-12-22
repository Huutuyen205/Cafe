import { postById } from '@/app/api/v1/pos';
import { paySchema } from '@/modules/orders/schemas';
import { pay } from '@/modules/orders/service';

export const POST = postById(paySchema, pay);
