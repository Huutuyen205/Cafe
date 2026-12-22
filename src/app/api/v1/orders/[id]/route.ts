import { read, parse, type Context } from '@/app/api/v1/pos';
import { identifier } from '@/modules/orders/schemas';
import { readOrder } from '@/modules/orders/read';

export function GET(_: Request, context: Context) {
  return read(async auth => readOrder(auth, parse(identifier, (await context.params).id)));
}
