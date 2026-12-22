import { NextResponse } from 'next/server';
import { catalog } from '@/modules/catalog/service';
import { requireSession } from '@/server/session';
import { AppError, toErrorResponse } from '@/server/errors';

export async function GET(request: Request) {
  try {
    const archived = new URL(request.url).searchParams.get('includeArchived');
    await requireSession(archived === '1' ? ['OWNER', 'MANAGER'] : undefined);
    if (archived !== null && archived !== '0' && archived !== '1')
      throw new AppError(400, 'VALIDATION_ERROR', 'Bộ lọc thực đơn không hợp lệ.');
    return NextResponse.json(await catalog(archived === '1'));
  } catch (error) { return toErrorResponse(error); }
}
