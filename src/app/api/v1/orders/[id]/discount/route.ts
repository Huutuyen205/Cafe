import { postById } from '@/app/api/v1/pos';
import { discountSchema } from '@/modules/orders/schemas';
import { setDiscount } from '@/modules/orders/changes';

export const POST = postById(discountSchema, setDiscount);
