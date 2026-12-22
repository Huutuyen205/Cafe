import { Prisma } from '@/generated/prisma/client';
import { getDb } from '@/server/db';
import { AppError } from '@/server/errors';
import { publish } from '@/server/events';
import { lockStaff } from '@/server/staff';
import type { AuthenticatedContext } from '@/server/session';
import type { AreaInput, TableInput, FloorDto, FloorTable } from './schemas';

type Tx = Prisma.TransactionClient;
const fields = { id: true, name: true, sortOrder: true, active: true } as const;
const tableFields = { ...fields, areaId: true } as const;
const holding = { status: 'SUBMITTED', paymentMode: 'PAY_LATER' } as const;

export async function readFloor(all: boolean): Promise<FloorDto> {
  const where = all ? {} : { active: true };
  const orderBy: Prisma.AreaOrderByWithRelationInput[] = [{ sortOrder: 'asc' }, { id: 'asc' }];
  // Prisma loads relations separately. Keep one snapshot across orders and KDS progress.
  const areas = await getDb().$transaction(tx => tx.area.findMany({
    where, orderBy,
    select: {
      ...fields,
      tableAreaIdRows: {
        where, orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
        select: {
          ...fields,
          orderTableIdRows: {
            where: holding,
            select: {
              id: true, code: true, total: true, submittedAt: true,
              orderItemOrderIdRows: {
                where: { status: { not: 'VOIDED' } },
                select: { quantity: true, status: true },
              },
            },
          },
        },
      },
    },
  }), { isolationLevel: 'RepeatableRead' });
  return { areas: areas.map(({ tableAreaIdRows, ...area }) => ({
    ...area,
    tables: tableAreaIdRows.map(({ orderTableIdRows, ...table }): FloorTable => {
      const order = orderTableIdRows[0];
      if (!order) return { ...table, status: 'EMPTY', order: null };
      const { orderItemOrderIdRows: lines, submittedAt, ...summary } = order;
      let itemCount = 0, doneCount = 0;
      for (const line of lines) {
        itemCount += line.quantity;
        if (line.status === 'DONE') doneCount += line.quantity;
      }
      return { ...table, status: 'OCCUPIED', order: {
        ...summary, submittedAt: submittedAt.toISOString(), itemCount, doneCount,
      } };
    }),
  })) };
}

export async function changeFloor(auth: AuthenticatedContext, run: (tx: Tx) => Promise<unknown>) {
  const result = await getDb().$transaction(async tx => {
    await lockStaff(tx, auth);
    return run(tx);
  }, { isolationLevel: 'ReadCommitted' });
  publish('floor.changed');
  return result;
}

function occupied(): never {
  throw new AppError(409, 'TABLE_OCCUPIED', 'Bàn đang phục vụ khách. Vui lòng thu tiền hoặc chuyển bàn trước.');
}

async function lockAreas(tx: Tx, ids: string[]) {
  const unique = [...new Set(ids)];
  const rows = await tx.$queryRaw<{ id: string; active: boolean }[]>`
    SELECT id, active FROM areas WHERE id IN (${Prisma.join(unique)}) ORDER BY id FOR SHARE`;
  if (rows.length !== unique.length) throw new AppError(400, 'VALIDATION_ERROR', 'Khu vực không tồn tại.');
  return rows;
}

export async function lockSeating(tx: Tx, ids: string[], destination?: string) {
  const unique = [...new Set(ids)];
  if (!unique.length) return;
  const where = { id: { in: unique } };
  const before = await tx.table.findMany({ where, select: { id: true, areaId: true } });
  if (before.length !== unique.length) throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy bàn.');
  const areas = await lockAreas(tx, before.map(t => t.areaId));
  await tx.$queryRaw`SELECT id FROM tables WHERE id IN (${Prisma.join(unique)}) ORDER BY id FOR UPDATE`;
  const tables = await tx.table.findMany({ where, select: tableFields });
  if (before.some(t => tables.find(row => row.id === t.id)?.areaId !== t.areaId))
    throw new AppError(409, 'TABLE_CHANGED', 'Bàn đã đổi khu vực. Vui lòng tải lại sơ đồ.');
  if (destination) {
    const table = tables.find(t => t.id === destination)!;
    if (!table.active || !areas.find(a => a.id === table.areaId)?.active)
      throw new AppError(409, 'TABLE_INACTIVE', 'Bàn hoặc khu vực đang tạm ngưng.');
    return table;
  }
}

// All changes to a table and all seating operations must lock area before table.
export async function lockTable(tx: Tx, id: string, destination?: string) {
  const previous = await tx.table.findUniqueOrThrow({ where: { id }, select: { areaId: true } });
  const areas = await lockAreas(tx, [previous.areaId, destination ?? previous.areaId]);
  await tx.$queryRaw`SELECT id FROM tables WHERE id=${id} FOR UPDATE`;
  const table = await tx.table.findUniqueOrThrow({ where: { id }, select: tableFields });
  if (table.areaId !== previous.areaId)
    throw new AppError(409, 'TABLE_CHANGED', 'Bàn đã đổi khu vực. Vui lòng tải lại sơ đồ.');
  return { table, areaActive: areas.find(a => a.id === table.areaId)!.active };
}

export async function ensureEmpty(tx: Tx, tableId: string) {
  if (await tx.order.findFirst({ where: { ...holding, tableId }, select: { id: true } })) occupied();
}

// T-020 calls this inside the order transaction after locking the open shift.
export async function lockAvailableTable(tx: Tx, id: string) {
  const { table, areaActive } = await lockTable(tx, id);
  if (!table.active || !areaActive) throw new AppError(409, 'TABLE_INACTIVE', 'Bàn hoặc khu vực đang tạm ngưng.');
  await ensureEmpty(tx, id);
  return table;
}

export function createArea(tx: Tx, data: AreaInput) {
  return tx.area.create({ data, select: fields });
}

export async function updateArea(tx: Tx, data: Partial<AreaInput>, id: string) {
  await tx.$queryRaw`SELECT id FROM areas WHERE id=${id} FOR UPDATE`;
  if (data.active === false && await tx.order.findFirst({
    where: { ...holding, table: { areaId: id } }, select: { id: true },
  })) occupied();
  return tx.area.update({ where: { id }, data, select: fields });
}

export async function createTable(tx: Tx, data: TableInput) {
  await lockAreas(tx, [data.areaId]);
  return tx.table.create({ data, select: tableFields });
}

export async function updateTable(tx: Tx, data: Partial<TableInput>, id: string) {
  const { table } = await lockTable(tx, id, data.areaId);
  if (data.active === false || (data.areaId && data.areaId !== table.areaId)) await ensureEmpty(tx, id);
  return tx.table.update({ where: { id }, data, select: tableFields });
}
