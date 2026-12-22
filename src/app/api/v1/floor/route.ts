import { NextResponse } from 'next/server';
import { readFloor } from '@/modules/floor/service';
import { requireSession } from '@/server/session';
import { AppError, toErrorResponse } from '@/server/errors';

export async function GET(request: Request) {
  try {
    const flag = new URL(request.url).searchParams.get('includeInactive');
    await requireSession(flag === '1' ? ['OWNER', 'MANAGER'] : ['OWNER', 'MANAGER', 'CASHIER']);
    if (flag !== null && flag !== '0' && flag !== '1')
      throw new AppError(400, 'VALIDATION_ERROR', 'Bộ lọc sơ đồ bàn không hợp lệ.');
    return NextResponse.json(await readFloor(flag === '1'));
  } catch (error) { return toErrorResponse(error); }
}
