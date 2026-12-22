import { NextResponse } from 'next/server';
import { ZodError } from 'zod';

export class AppError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: Record<string, unknown>;

  constructor(
    status: number,
    code: string,
    message: string,
    details?: Record<string, unknown>,
  ) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function toErrorResponse(err: unknown, uniqueCode = 'NAME_TAKEN'): NextResponse {
  if (err instanceof SyntaxError) {
    return toErrorResponse(new AppError(400, 'VALIDATION_ERROR', 'Dữ liệu JSON không hợp lệ.'));
  }
  if (err instanceof Error && 'code' in err && err.code === 'P2002') {
    return toErrorResponse(new AppError(409, uniqueCode, uniqueCode === 'USERNAME_TAKEN' ? 'Tên đăng nhập đã tồn tại trong hệ thống.' : 'Tên đã được sử dụng.'));
  }
  if (err instanceof AppError) {
    return NextResponse.json(
      {
        error: {
          code: err.code,
          message: err.message,
          ...(err.details ? { details: err.details } : {}),
        },
      },
      { status: err.status },
    );
  }

  if (err instanceof ZodError) {
    const firstIssue = err.issues[0];
    return NextResponse.json(
      {
        error: {
          code: 'VALIDATION_ERROR',
          message: firstIssue?.message || 'Dữ liệu đầu vào không hợp lệ.',
        },
      },
      { status: 400 },
    );
  }

  console.error('[API_ERROR] Unexpected server error');
  return NextResponse.json(
    {
      error: {
        code: 'INTERNAL_SERVER_ERROR',
        message: 'Đã xảy ra lỗi hệ thống, vui lòng thử lại.',
      },
    },
    { status: 500 },
  );
}
