import type { Prisma } from '@/generated/prisma/client';
import { publish } from './events';
import { withIdempotency } from './idempotency';
import type { AuthenticatedContext } from './session';
import { lockStaff } from './staff';

export async function runCommand(
  auth: AuthenticatedContext, path: string, body: { idempotencyKey: string },
  execute: (tx: Prisma.TransactionClient) => Promise<Prisma.InputJsonObject>,
  events: Parameters<typeof publish>[0][] = [], status = 200,
) {
  let changed = false;
  const result = await withIdempotency({
    key: body.idempotencyKey, userId: auth.user.id, action: 'POST', path, body,
    authorize: tx => lockStaff(tx, auth, true),
  }, async tx => {
    const response = await execute(tx);
    changed = true;
    return { status, body: response };
  });
  if (changed) for (const event of events) publish(event);
  return result;
}
