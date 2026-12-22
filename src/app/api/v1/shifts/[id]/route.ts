import { admins, parse, read, type Context } from '@/app/api/v1/pos';
import { identifier } from '@/modules/orders/schemas';
import { readShiftDetail } from '@/modules/shifts/service';

export function GET(_request: Request, context: Context) {
  return read(async () => readShiftDetail(parse(identifier, (await context.params).id)), admins);
}
