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

export function toErrorResponse(err: unknown): NextResponse {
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

  console.error(
    '[API_ERROR]',
    err instanceof Error ? err.message : 'Unexpected server error',
  );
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
