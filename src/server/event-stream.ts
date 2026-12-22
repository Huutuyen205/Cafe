import { getDb } from './db';
import { subscribe } from './events';
import type { AuthenticatedContext } from './session';

// Together at most 15 seconds, so a revoked session is cut off within the promised beat.
// The limit is shorter than the beat, so one stream never has two checks running.
const timing = { beatMs: 12_000, limitMs: 3_000 };
const MAX_PENDING = 100;

async function sessionAlive({ sessionId, user }: AuthenticatedContext, limitMs: number) {
  let timer: NodeJS.Timeout | undefined;
  const expired = new Promise<false>(resolve => { timer = setTimeout(() => resolve(false), limitMs); });
  // The database also stops the query, so an abandoned check does not hold a pooled connection.
  const found = getDb().$transaction(async tx => {
    await tx.$executeRaw`SELECT set_config('statement_timeout', ${String(limitMs)}, true)`;
    return !!await tx.session.findFirst({ where: {
      id: sessionId, revokedAt: null, expiresAt: { gt: new Date() }, user: { status: 'ACTIVE', role: user.role },
    }, select: { id: true } });
  }, { maxWait: limitMs, timeout: limitMs * 2 });
  try { return await Promise.race([found, expired]); }
  catch { return false; } // An unverified session is not served. The client reconnects and polls.
  finally { clearTimeout(timer); }
}

// Sends event names only. Clients reload through the normal APIs, which enforce their own permissions.
export function eventStream(auth: AuthenticatedContext, signal: AbortSignal, { beatMs, limitMs } = timing) {
  const encoder = new TextEncoder();
  let stop = () => {};
  return new ReadableStream<Uint8Array>({
    start(controller) {
      let closed = false;
      const close = () => {
        if (closed) return;
        stop();
        controller.close();
      };
      const send = (text: string) => {
        if (closed) return;
        // A reader that stopped consuming must not grow memory. It reconnects and polls.
        if ((controller.desiredSize ?? 0) < -MAX_PENDING) return close();
        controller.enqueue(encoder.encode(text));
      };
      const unsubscribe = subscribe(event => send(`event: ${event}\ndata: {}\n\n`));
      const timer = setInterval(() => {
        void sessionAlive(auth, limitMs).then(alive => alive ? send(': ping\n\n') : close());
      }, beatMs);
      stop = () => {
        closed = true;
        clearInterval(timer);
        unsubscribe();
        signal.removeEventListener('abort', close);
      };
      signal.addEventListener('abort', close);
      if (signal.aborted) close();
      else send('retry: 3000\n\n');
    },
    cancel() { stop(); },
  });
}
