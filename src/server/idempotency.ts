import { createHash } from 'node:crypto';
import type { Prisma } from '@/generated/prisma/client';
import { getDb } from './db';
import { AppError } from './errors';

type Input = {
  key: string;
  userId: string;
  action: string;
  path: string;
  body: unknown;
  authorize?: (tx: Prisma.TransactionClient) => Promise<void>;
};
type Result = { status: number; body: Prisma.InputJsonObject };

function canonical(value: unknown): unknown {
  if (value instanceof Date) return value.toISOString();
  if (Array.isArray(value)) return value.map(canonical);
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value)
      .filter(([name]) => name.toLowerCase() !== 'pin')
      .sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0)
      .map(([name, child]) => [name, canonical(child)]));
  }
  return value;
}

// Pass validated JSON and a concrete path including resource IDs. The caller
// must authorize first. Check the version and PIN inside execute, never before.
// Only public DTOs may be returned. Thrown errors roll back the entire command.
export async function withIdempotency(
  input: Input,
  execute: (tx: Prisma.TransactionClient) => Promise<Result>,
): Promise<Result> {
  const key = input.key.toLowerCase();
  const action = JSON.stringify([input.action, input.path]);
  const requestHash = createHash('sha256').update(JSON.stringify(canonical(input.body))).digest('hex');
  const userId = input.userId;
  return getDb().$transaction(async tx => {
    await input.authorize?.(tx);
    // Under READ COMMITTED a competing insert waits for the first transaction.
    const claim = await tx.idempotencyKey.createMany({
      data: [{ key, userId, action, requestHash }], skipDuplicates: true,
    });
    if (!claim.count) {
      const stored = await tx.idempotencyKey.findUniqueOrThrow({ where: { key } });
      if (stored.userId !== userId || stored.action !== action || stored.requestHash !== requestHash ||
        stored.httpStatus === null || stored.response === null) {
        throw new AppError(409, 'IDEMPOTENCY_CONFLICT', 'Khóa đã dùng cho yêu cầu khác.');
      }
      return { status: stored.httpStatus, body: stored.response as Prisma.InputJsonObject };
    }
    const result = await execute(tx);
    if (result.status < 200 || result.status > 299) throw new Error('Expected successful command');
    await tx.idempotencyKey.update({ where: { key }, data: { httpStatus: result.status, response: result.body } });
    return result;
  }, { isolationLevel: 'ReadCommitted' });
}
