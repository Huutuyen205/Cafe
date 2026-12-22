import { NextResponse } from 'next/server';
import type { z } from 'zod';
import type { Prisma } from '@/generated/prisma/client';
import { changeFloor } from '@/modules/floor/service';
import { AppError, toErrorResponse } from '@/server/errors';
import { requireSession } from '@/server/session';

type Tx = Prisma.TransactionClient;
type Context = { params: Promise<{ id: string }> };

async function save<T>(request: Request, schema: z.ZodType<T>, action: (tx: Tx, data: T) => Promise<unknown>,
  status: 200 | 201) {
  try {
    const auth = await requireSession(['OWNER', 'MANAGER']);
    const input = schema.safeParse(await request.json());
    if (!input.success) throw new AppError(400, 'VALIDATION_ERROR', 'Vui lòng kiểm tra tên, khu vực và thứ tự hiển thị.');
    const result = await changeFloor(auth, tx => action(tx, input.data));
    return NextResponse.json(result, { status });
  } catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 'P2025')
      return toErrorResponse(new AppError(404, 'NOT_FOUND', 'Không tìm thấy khu vực hoặc bàn.'));
    return toErrorResponse(error);
  }
}

export function create<T>(schema: z.ZodType<T>, action: (tx: Tx, data: T) => Promise<unknown>) {
  return (request: Request) => save(request, schema, action, 201);
}

export function patch<T>(schema: z.ZodType<T>, action: (tx: Tx, data: T, id: string) => Promise<unknown>) {
  return async (request: Request, context: Context) => {
    const { id } = await context.params;
    return save(request, schema, (tx, data) => {
      if (!id || id.includes('\0')) throw new AppError(400, 'VALIDATION_ERROR', 'Mã khu vực hoặc bàn không hợp lệ.');
      return action(tx, data, id);
    }, 200);
  };
}
