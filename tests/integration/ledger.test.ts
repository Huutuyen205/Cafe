import { expect, it, afterAll } from 'vitest';
import { Pool } from 'pg';
import { getDb } from '@/server/db';
import { generateSessionToken, hashSecret } from '@/server/crypto';
import { localUrl } from '../../scripts/local-postgres';

const pool = new Pool({ connectionString: localUrl(process.env.DATABASE_URL!) });
afterAll(async () => { await pool.end(); });
const db = getDb();
it('TC-001 protects migration history even if a read grant is added', async () => {
  const client = await pool.connect();
  try {
    for (const role of ['anon', 'authenticated']) {
      await client.query('BEGIN');
      await client.query('SET LOCAL ROLE ' + role);
      await expect(client.query('SELECT 1 FROM _prisma_migrations')).rejects.toMatchObject({ code: '42501' });
      await client.query('ROLLBACK');
      await client.query('BEGIN');
      await client.query('GRANT SELECT ON _prisma_migrations TO ' + role);
      await client.query('SET LOCAL ROLE ' + role);
      expect((await client.query('SELECT 1 FROM _prisma_migrations')).rowCount).toBe(0);
      await client.query('ROLLBACK');
    }
  } finally { client.release(true); }
});
it('TC-001 RLS and grants on every application table', async () => {
  const { rows } = await pool.query(`SELECT relname,relrowsecurity,relforcerowsecurity,
    has_table_privilege('anon',oid,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE') AS anon,
    has_table_privilege('authenticated',oid,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE') AS authenticated
    FROM pg_class WHERE relnamespace='public'::regnamespace AND relkind='r' AND relname<>'_prisma_migrations'`);
  expect(rows).toHaveLength(19);
  for (const row of rows) expect(row).toMatchObject({ relrowsecurity: true, relforcerowsecurity: true, anon: false, authenticated: false });
  expect((await pool.query("SELECT FROM pg_policies WHERE schemaname='public'")).rowCount).toBe(0);
  await db.area.create({ data: { name: 'RLS' } });
  const client = await pool.connect();
  try {
    for (const role of ['anon', 'authenticated']) {
      await client.query('SET ROLE ' + role);
      await expect(client.query('SELECT * FROM users')).rejects.toMatchObject({ code: '42501' });
      await expect(client.query('INSERT INTO orders DEFAULT VALUES')).rejects.toMatchObject({ code: '42501' });
      await client.query('RESET ROLE');
    }
    await client.query('BEGIN');
    await client.query('GRANT SELECT ON areas TO anon');
    await client.query('SET LOCAL ROLE anon');
    expect((await client.query('SELECT * FROM areas')).rows).toEqual([]);
    await client.query('ROLLBACK');
  } finally { client.release(true); }
});

it('TC-046 database constraints and immutable ledgers, including one explanation', async () => {
  const { id } = await db.user.create({ data: { username: 'owner', role: 'OWNER', fullName: 'O', passwordHash: await hashSecret(generateSessionToken()) } });
  const { id: shiftId } = await db.shift.create({ data: { openedBy: id, openingCash: 0 } });
  await expect(db.shift.create({ data: { openedBy: id, openingCash: 0 } })).rejects.toMatchObject({ code: 'P2002' });
  const area = await db.area.create({ data: { name: 'A' } });
  const table = await db.table.create({ data: { areaId: area.id, name: 'B01' } });
  const order = {
    shiftId, tableId: table.id, tableName: table.name, createdBy: id, createdByName: 'O',
    draftStartedAt: new Date(), serviceType: 'DINE_IN', paymentMode: 'PAY_LATER', subtotal: 1000, total: 1000
  } as const;
  const { id: orderId } = await db.order.create({ data: { ...order, code: 'ORD-20261222-0001' } });
  await expect(db.order.create({ data: { ...order, code: 'ORD-20261222-0002' } })).rejects.toMatchObject({ code: 'P2002' });
  const category = await db.category.create({ data: { name: 'Test' } });
  const item = await db.menuItem.create({ data: { name: 'Drink', basePrice: 1000, code: 'CF01', categoryId: category.id } });
  const { id: orderItemId } = await db.orderItem.create({ data: { orderId, menuItemId: item.id, batchNo: 1, name: 'Drink', basePrice: 1000, quantity: 1, unitPrice: 1000, lineTotal: 1000 } });
  const modifier = await db.modifier.create({ data: { name: 'Ice', price: 0 } });
  await db.orderItemModifier.create({ data: { orderItemId, modifierId: modifier.id, name: modifier.name, price: 0 } });
  await db.shiftHandoverSnapshot.create({ data: { shiftId, orderId, tableId: table.id, tableName: table.name, orderCode: 'ORD-20261222-0001', total: 1000 } });
  // Settlement and its receipts must commit together (BUG-016).
  await db.$transaction(async tx => {
    await tx.order.update({ where: { id: orderId }, data: { status: 'PAID', paidAt: new Date(), paidShiftId: shiftId, paidBy: id, paidByName: 'O' } });
    await tx.payment.create({ data: { orderId, shiftId, method: 'CASH', amount: 1000, receivedAmount: 1000 } });
  });
  await db.shift.update({ where: { id: shiftId }, data: { status: 'CLOSED', closedBy: id, closedAt: new Date(), expectedCash: 1000, countedCash: 12000, variance: 11000 } });
  await db.auditLog.create({ data: { action: 'CLOSE', targetType: 'Shift', targetId: shiftId, detail: 'closed' } });
  const client = await pool.connect();
  try {
    for (const command of ['DELETE FROM orders', 'DELETE FROM shifts', 'DELETE FROM audit_logs', 'DELETE FROM payments',
      'DELETE FROM shift_handover_snapshots', 'UPDATE shift_handover_snapshots SET total=0',
      'DELETE FROM order_item_modifiers', 'UPDATE order_item_modifiers SET price=1',
      "UPDATE audit_logs SET detail='edited'", "UPDATE orders SET status='SUBMITTED'", "UPDATE shifts SET status='OPEN'",
      'UPDATE payments SET amount=1', 'UPDATE shifts SET counted_cash=500', "UPDATE order_items SET quantity=2"]) {
      await client.query('BEGIN');
      try { await expect(client.query(command)).rejects.toThrow('INV-6'); }
      finally { await client.query('ROLLBACK'); }
    }
    await expect(client.query('UPDATE order_items SET base_price=1')).rejects.toThrow('INV-2');
    await expect(client.query("UPDATE order_items SET status='DONE', started_at=now(), done_at=now()")).rejects.toThrow('INV-6');
    await client.query('UPDATE order_items SET kds_ack_at=clock_timestamp()');
    await expect(client.query('UPDATE order_items SET kds_ack_at=NULL')).rejects.toThrow('INV-6');
    await expect(client.query("UPDATE order_items SET kds_ack_at=kds_ack_at + interval '1 second'")).rejects.toThrow('INV-6');
    await client.query("UPDATE order_items SET status='IN_PROGRESS', started_at=clock_timestamp()");
    await client.query("UPDATE order_items SET status='DONE', done_at=clock_timestamp()");
    await expect(client.query("UPDATE order_items SET status='QUEUED', started_at=NULL, done_at=NULL")).rejects.toThrow('INV-6');
    await expect(client.query("UPDATE order_items SET done_at=done_at + interval '1 second'")).rejects.toThrow('INV-6');
    await expect(client.query('UPDATE menu_items SET base_price=-1')).rejects.toMatchObject({ code: '23514' });
    await client.query("UPDATE shifts SET explanation='Đếm nhầm'");
    await expect(client.query("UPDATE shifts SET explanation='Lần hai'")).rejects.toThrow('INV-6');
  } finally { client.release(); }
  expect(await db.payment.count()).toBe(1);
  expect(await db.auditLog.count()).toBe(1);
});
