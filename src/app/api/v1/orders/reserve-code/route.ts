import { post } from '@/app/api/v1/pos';
import { command } from '@/modules/orders/schemas';
import { reserveCode } from '@/modules/orders/codes';

export const POST = post(command, reserveCode);
