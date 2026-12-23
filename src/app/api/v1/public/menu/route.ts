import { NextResponse } from 'next/server';
import { publicMenu } from '@/modules/catalog/public-menu';
import { toErrorResponse } from '@/server/errors';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    return NextResponse.json(await publicMenu(), { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) { return toErrorResponse(error); }
}
