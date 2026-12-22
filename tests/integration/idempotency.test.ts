import { randomInt, randomUUID } from 'node:crypto';
import { expect, it } from 'vitest';
import { getDb } from '@/server/db';
import { verifyApproval } from '@/server/approval';
import { withIdempotency } from '@/server/idempotency';
import { generateSessionToken, hashSecret } from '@/server/crypto';

const db = getDb();
it('§6.3.1 concurrent replay, conflict, rollback and PIN separation', async () => {
  const pin = String(randomInt(100000, 1000000));
  const passwordHash = await hashSecret(generateSessionToken());
  const { id: userId } = await db.user.create({ data: { username: 'owner', role: 'OWNER', passwordHash, fullName: 'Owner', approvalPinHash: await hashSecret(pin) } });
  const actor = await db.user.create({ data: { username: 'caller', role: 'CASHIER', passwordHash, fullName: 'Cashier' } });
  const input = {
    userId: actor.id, action: 'POST', path: '/orders/one/discount', key: randomUUID(),
    body: { version: 1, approval: { approverId: userId, pin } }
  };
  let calls = 0;
  const result = { status: 201, body: { version: 2 } };
  const run = () => withIdempotency(input, async tx => {
    calls++;
    await tx.area.create({ data: { name: 'Single' } });
    return result;
  });
  expect(await Promise.all([run(), run(), run()])).toEqual([result, result, result]);
  expect(calls).toBe(1);
  expect(await db.area.count()).toBe(1);
  const unexpected = async (): Promise<never> => { throw Error('Must not run version or PIN checks'); };
  const changedPin = { approval: { pin: 'omitted', approverId: userId }, version: 1 };
  expect(await withIdempotency({ ...input, body: changedPin }, unexpected)).toEqual(result);
  for (const change of [{ userId }, { action: 'PATCH' }, { path: '/orders/two/discount' }, { body: { ...input.body, version: 2 } }]) {
    await expect(withIdempotency({ ...input, ...change }, unexpected)).rejects.toMatchObject({ status: 409, code: 'IDEMPOTENCY_CONFLICT' });
  }
  const retry = { ...input, key: randomUUID() };
  await expect(withIdempotency(retry, async tx => {
    await tx.area.create({ data: { name: 'Rolled back' } });
    await verifyApproval(actor.id, { approverId: userId, pin: String((Number(pin) + 1) % 1000000).padStart(6, '0') }, true);
    return result;
  })).rejects.toMatchObject({ code: 'PIN_INVALID' });
  expect(await db.area.count()).toBe(1);
  expect(await db.idempotencyKey.count()).toBe(1);
  expect(await db.pinAttemptLockout.count({ where: { failedCount: 1 } })).toBe(2);
  expect(await withIdempotency(retry, async tx => {
    const proof = await verifyApproval(actor.id, input.body.approval, true);
    expect(await proof.recheck(tx)).toBe(userId);
    return result;
  })).toEqual(result);
  const proof = await verifyApproval(actor.id, input.body.approval, true);
  await db.user.update({ where: { id: userId }, data: { status: 'LOCKED' } });
  await expect(db.$transaction(tx => proof.recheck(tx))).rejects.toMatchObject({ status: 403 });
});

it('distinguishes draft timestamps while replaying the same instant', async () => {
  const { id: userId } = await db.user.create({ data: {
    username: 'draft', fullName: 'Draft', role: 'CASHIER', passwordHash: await hashSecret(generateSessionToken()),
  } });
  const request = (time: string) => ({
    userId, key, action: 'POST', path: '/orders', body: { draftStartedAt: new Date(time) },
  });
  const key = randomUUID();
  const result = { status: 201, body: { created: true } };
  const unexpected = async (): Promise<never> => { throw Error('duplicate execution'); };
  await withIdempotency(request('2026-12-22T01:00:00Z'), async () => result);
  expect(await withIdempotency(request('2026-12-22T08:00:00+07:00'), unexpected)).toEqual(result);
  await expect(withIdempotency(request('2026-12-22T01:00:00.001Z'), unexpected))
    .rejects.toMatchObject({ status: 409, code: 'IDEMPOTENCY_CONFLICT' });
});
