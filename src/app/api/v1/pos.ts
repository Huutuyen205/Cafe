import { NextResponse } from 'next/server';
import type { z } from 'zod';
import { identifier } from '@/modules/orders/schemas';
import { AppError, toErrorResponse } from '@/server/errors';
import { requireSession, type AuthenticatedContext } from '@/server/session';

export type Context = { params: Promise<{ id: string }> };
type Result = { body: unknown; status: number };
const sellers = ['OWNER', 'MANAGER', 'CASHIER'] as const;
export const baristas = ['OWNER', 'MANAGER', 'BARISTA'] as const;
export const admins = ['OWNER', 'MANAGER'] as const;
type Roles = typeof sellers | typeof baristas | typeof admins;

function posError(error: unknown) {
  if (error instanceof Error && 'code' in error && error.code === 'P2025')
    return toErrorResponse(new AppError(404, 'NOT_FOUND', 'Không tìm thấy đơn hoặc bàn.'));
  if (error instanceof Error && 'code' in error && error.code === 'P2002')
    return toErrorResponse(new AppError(409, 'CONFLICT', 'Dữ liệu đã được sử dụng. Vui lòng tải lại.'));
  return toErrorResponse(error);
}

export function parse<T>(schema: z.ZodType<T>, input: unknown) {
  const result = schema.safeParse(input);
  if (!result.success) throw new AppError(400, 'VALIDATION_ERROR', 'Vui lòng kiểm tra dữ liệu đã nhập.');
  return result.data;
}

export async function read(run: (auth: AuthenticatedContext) => unknown, roles: Roles = sellers) {
  try {
    const auth = await requireSession(roles);
    return NextResponse.json(await run(auth));
  } catch (error) { return posError(error); }
}

export async function write<T>(request: Request, schema: z.ZodType<T>,
  run: (auth: AuthenticatedContext, input: T) => Promise<Result>, roles: Roles = sellers) {
  try {
    const auth = await requireSession(roles);
    const input = parse(schema, await request.json());
    const result = await run(auth, input);
    return NextResponse.json(result.body, { status: result.status });
  } catch (error) { return posError(error); }
}

export function query<T>(schema: z.ZodType<T>, request: Request) {
  return parse(schema, Object.fromEntries(new URL(request.url).searchParams));
}

export function post<T>(schema: z.ZodType<T>, run: (auth: AuthenticatedContext, input: T) => Promise<Result>, roles?: Roles) {
  return (request: Request) => write(request, schema, run, roles);
}

export function postById<T>(schema: z.ZodType<T>, run: (auth: AuthenticatedContext, input: T, id: string) => Promise<Result>) {
  return (request: Request, context: Context) => write(request, schema,
    async (auth, input) => run(auth, input, parse(identifier, (await context.params).id)));
}
