import { eventStream } from '@/server/event-stream';
import { toErrorResponse } from '@/server/errors';
import { requireSession } from '@/server/session';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const auth = await requireSession();
    return new Response(eventStream(auth, request.signal), { headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      'X-Accel-Buffering': 'no',
    } });
  } catch (error) { return toErrorResponse(error); }
}
