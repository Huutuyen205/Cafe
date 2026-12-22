import { parse, write } from '@/app/api/v1/pos';
import { identifier, voidSchema } from '@/modules/orders/schemas';
import { voidOrder } from '@/modules/orders/changes';

export function POST(request: Request, context: { params: Promise<{ id: string; itemId: string }> }) {
  return write(request, voidSchema, async (auth, data) => {
    const { id, itemId } = await context.params;
    return voidOrder(auth, data, parse(identifier, id), parse(identifier, itemId));
  });
}
