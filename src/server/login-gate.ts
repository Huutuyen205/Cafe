import { AppError } from './errors';

// Password hashing is slow on purpose and holds a pooled connection. Anyone can call login without
// an account, so logins wait here, before taking a connection, and never use up the ones sales need.
const RUNNING = 3;
const WAITING = 20;
// Next can bundle a route more than once.
const scope = globalThis as typeof globalThis & { cafeLogins?: { active: number; queue: (() => void)[] } };
const gate = scope.cafeLogins ??= { active: 0, queue: [] };

export async function throughLoginGate<T>(run: () => Promise<T>): Promise<T> {
  if (gate.active < RUNNING) gate.active++;
  else {
    if (gate.queue.length >= WAITING)
      throw new AppError(503, 'LOGIN_BUSY', 'Đang có quá nhiều lượt đăng nhập. Vui lòng thử lại sau vài giây.');
    await new Promise<void>(resolve => gate.queue.push(resolve)); // The finishing login hands over its slot.
  }
  try { return await run(); }
  finally {
    const next = gate.queue.shift();
    if (next) next();
    else gate.active--;
  }
}
