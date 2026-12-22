import { Prisma } from '@/generated/prisma/client';
import { getDb } from '@/server/db';
import { days, type AuditLogsDto, type AuditQuery, type Range, type RevenueDto, type TopItemsDto, type VoidsDto } from './schemas';

// Every report starts from settled orders by paid_at, so the three totals always describe the same orders.
function paidIn(range: Range) {
  const { gte, lt } = days(range) as { gte: Date; lt: Date };
  return Prisma.sql`o.status='PAID' AND o.paid_at >= (${gte}::timestamptz AT TIME ZONE 'UTC')
    AND o.paid_at < (${lt}::timestamptz AT TIME ZONE 'UTC')`;
}
type Sum = { total: bigint; count: bigint };

export function revenue(range: Range): Promise<RevenueDto> {
  const paid = paidIn(range);
  return getDb().$transaction(async tx => {
    const [sum] = await tx.$queryRaw<(Sum & { discount: bigint })[]>`
      SELECT coalesce(sum(o.total), 0)::bigint AS total, count(*) AS count,
        coalesce(sum(o.discount_amount), 0)::bigint AS discount FROM orders o WHERE ${paid}`;
    const byDay = await tx.$queryRaw<(Sum & { date: string })[]>`
      SELECT to_char(o.paid_at + interval '7 hours', 'YYYY-MM-DD') AS date, sum(o.total)::bigint AS total, count(*) AS count
      FROM orders o WHERE ${paid} GROUP BY 1 ORDER BY 1`;
    const byMethod = await tx.$queryRaw<(Sum & { method: RevenueDto['byMethod'][number]['method'] })[]>`
      SELECT p.method::text AS method, sum(p.amount)::bigint AS total, count(*) AS count
      FROM payments p JOIN orders o ON o.id=p.order_id WHERE ${paid} GROUP BY p.method ORDER BY p.method`;
    const byShift = await tx.$queryRaw<(Sum & { id: string; openedAt: Date; closedAt: Date | null; name: string })[]>`
      SELECT s.id, s.opened_at AS "openedAt", s.closed_at AS "closedAt", u.full_name AS name,
        sum(o.total)::bigint AS total, count(*) AS count
      FROM orders o JOIN shifts s ON s.id=o.paid_shift_id JOIN users u ON u.id=s.opened_by
      WHERE ${paid} GROUP BY s.id, u.id ORDER BY s.opened_at, s.id`;
    return {
      total: Number(sum!.total), orderCount: Number(sum!.count), discountTotal: Number(sum!.discount),
      byDay: byDay.map(d => ({ date: d.date, orderCount: Number(d.count), total: Number(d.total) })),
      byMethod: byMethod.map(m => ({ method: m.method, amount: Number(m.total), count: Number(m.count) })),
      byShift: byShift.map(s => ({ shiftId: s.id, openedAt: s.openedAt.toISOString(), closedAt: s.closedAt?.toISOString() ?? null,
        openedByName: s.name, total: Number(s.total), orderCount: Number(s.count) })),
    };
  }, { isolationLevel: 'RepeatableRead' });
}

export async function topItems(range: Range): Promise<TopItemsDto> {
  const rows = await getDb().$queryRaw<{ id: string; name: string; quantity: bigint; revenue: bigint }[]>`
    SELECT m.id, m.name, sum(i.quantity)::bigint AS quantity, sum(i.line_total)::bigint AS revenue
    FROM order_items i JOIN orders o ON o.id=i.order_id JOIN menu_items m ON m.id=i.menu_item_id
    WHERE ${paidIn(range)} AND i.status<>'VOIDED'
    GROUP BY m.id ORDER BY quantity DESC, revenue DESC, m.id`;
  return { items: rows.map(r => ({ menuItemId: r.id, name: r.name, quantity: Number(r.quantity), revenue: Number(r.revenue) })) };
}

const people = { actor: { select: { fullName: true } }, approver: { select: { fullName: true } } } as const;

// The audit log holds the table and amount at the moment of voiding, one row per action, including merged orders (DEC-036).
export async function voids(range: Range): Promise<VoidsDto> {
  const db = getDb();
  const logs = await db.auditLog.findMany({
    where: { action: { in: ['ORDER_VOID', 'ORDER_ITEM_VOID'] }, createdAt: days(range) },
    include: people, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
  });
  const names = new Map((await db.orderItem.findMany({
    where: { id: { in: logs.filter(l => l.action === 'ORDER_ITEM_VOID').map(l => l.targetId) } }, select: { id: true, name: true },
  })).map(i => [i.id, i.name]));
  return { items: logs.map(log => {
    const d = JSON.parse(log.detail) as { code: string; tableName: string | null; reason: string; amount: number; quantity?: number };
    const item = log.action === 'ORDER_ITEM_VOID';
    return { kind: item ? 'ITEM' : 'ORDER', orderCode: d.code, tableName: d.tableName,
      itemName: item ? names.get(log.targetId) ?? null : null, quantity: item ? d.quantity ?? null : null,
      amount: d.amount, reason: d.reason, voidedByName: log.actor?.fullName ?? null,
      approvedByName: log.approver?.fullName ?? null, voidedAt: log.createdAt.toISOString() };
  }) };
}

export function auditLogs({ action, page, pageSize, ...range }: AuditQuery): Promise<AuditLogsDto> {
  const where: Prisma.AuditLogWhereInput = { action, createdAt: days(range) };
  return getDb().$transaction(async tx => ({
    items: (await tx.auditLog.findMany({ where, include: people, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      skip: (page - 1) * pageSize, take: pageSize })).map(l => ({
      id: l.id, createdAt: l.createdAt.toISOString(), action: l.action, targetType: l.targetType, targetId: l.targetId,
      detail: l.detail, actorName: l.actor?.fullName ?? null, approverName: l.approver?.fullName ?? null,
    })),
    total: await tx.auditLog.count({ where }), page, pageSize,
  }), { isolationLevel: 'RepeatableRead' });
}
