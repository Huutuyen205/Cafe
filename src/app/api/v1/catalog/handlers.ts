import { NextResponse } from 'next/server';
import type { z } from 'zod';
import type { Prisma } from '@/generated/prisma/client';
import { change } from '@/modules/catalog/service';
import { AppError, toErrorResponse } from '@/server/errors';
import { requireSession } from '@/server/session';

type Tx = Prisma.TransactionClient;
type Context = { params: Promise<{ id: string }> };
const admins = ['OWNER', 'MANAGER'] as const;

async function handle<T>(request: Request, schema: z.ZodType<T>, action: (tx: Tx, data: T, actorId: string) => Promise<unknown>,
  status: 200 | 201, stock: boolean) {
  try {
    const auth = await requireSession(stock ? [...admins, 'BARISTA'] : admins);
    const parsed = schema.safeParse(await request.json());
    if (!parsed.success) throw new AppError(400, 'VALIDATION_ERROR', 'Vui lòng kiểm tra lại thông tin thực đơn.');
    const saved = await change(auth, tx => action(tx, parsed.data, auth.user.id));
    return NextResponse.json(saved, { status });
  } catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 'P2025')
      return toErrorResponse(new AppError(404, 'NOT_FOUND', 'Không tìm thấy dữ liệu thực đơn.'));
    return toErrorResponse(error);
  }
}

export function create<T>(schema: z.ZodType<T>, action: (tx: Tx, data: T, actorId: string) => Promise<unknown>) {
  return (request: Request) => handle(request, schema, action, 201, false);
}

export function patch<T>(schema: z.ZodType<T>, action: (tx: Tx, data: T, id: string, actorId: string) => Promise<unknown>, stock = false) {
  return async (request: Request, context: Context) => {
    const { id } = await context.params;
    return handle(request, schema, (tx, data, actorId) => action(tx, data, id, actorId), 200, stock);
  };
}
