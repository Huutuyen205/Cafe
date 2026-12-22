import { postById } from '@/app/api/v1/pos';
import { addItemsSchema } from '@/modules/orders/schemas';
import { addItems } from '@/modules/orders/service';

export const POST = postById(addItemsSchema, addItems);
