import { post, read, parse } from '@/app/api/v1/pos';
import { createOrderSchema, orderQuery } from '@/modules/orders/schemas';
import { createOrder } from '@/modules/orders/service';
import { listOrders } from '@/modules/orders/read';

export function GET(request: Request) {
  return read(auth => listOrders(auth, parse(orderQuery, Object.fromEntries(new URL(request.url).searchParams))));
}

export const POST = post(createOrderSchema, createOrder);
