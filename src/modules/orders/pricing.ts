import { Prisma } from '@/generated/prisma/client';
import { AppError } from '@/server/errors';
import type { ItemInput } from './schemas';
import { checked } from './money';

function invalid(): never {
  throw new AppError(400, 'VALIDATION_ERROR', 'Vui lòng kiểm tra món, cỡ và topping đã chọn.');
}

export async function priceItems(tx: Prisma.TransactionClient, items: ItemInput[], preview = false) {
  const ids = [...new Set(items.map(i => i.menuItemId))];
  const modifierIds = [...new Set(items.flatMap(i => i.modifierIds))];
  const before = await tx.menuItem.findMany({ where: { id: { in: ids } }, select: { id: true, categoryId: true } });
  if (before.length !== ids.length) invalid();
  if (!preview) {
    const categories = [...new Set(before.map(i => i.categoryId))];
    await tx.$queryRaw`SELECT id FROM categories WHERE id IN (${Prisma.join(categories)}) ORDER BY id FOR SHARE`;
    await tx.$queryRaw`SELECT id FROM menu_items WHERE id IN (${Prisma.join(ids)}) ORDER BY id FOR SHARE`;
    await tx.$queryRaw`SELECT id FROM size_options WHERE menu_item_id IN (${Prisma.join(ids)}) ORDER BY id FOR SHARE`;
    if (modifierIds.length)
      await tx.$queryRaw`SELECT id FROM modifiers WHERE id IN (${Prisma.join(modifierIds)}) ORDER BY id FOR SHARE`;
  }

  const menu = await tx.menuItem.findMany({ where: { id: { in: ids } },
    select: { id: true, categoryId: true, name: true, basePrice: true, status: true,
      category: { select: { status: true } }, sizeOptionMenuItemIdRows: true } });
  const toppings = await tx.modifier.findMany({ where: { id: { in: modifierIds } } });
  const byId = new Map(toppings.map(t => [t.id, t]));
  const unavailable = new Set<string>();
  const lines = items.map(({ menuItemId, sizeOptionId, modifierIds, quantity, note }) => {
    const product = menu.find(p => p.id === menuItemId) ?? invalid();
    const { name, basePrice, sizeOptionMenuItemIdRows: sizes } = product;
    if (product.status !== 'AVAILABLE' || product.category.status !== 'ACTIVE' ||
      before.find(p => p.id === menuItemId)?.categoryId !== product.categoryId) unavailable.add(name);
    const size = sizes.find(s => s.id === sizeOptionId);
    if (!size && (sizeOptionId || sizes.some(s => s.status === 'ACTIVE'))) invalid();
    if (size && size.status !== 'ACTIVE') unavailable.add(name + ' ' + size.name);
    const modifiers = modifierIds.map(modifierId => {
      const t = byId.get(modifierId) ?? invalid();
      if (t.status !== 'AVAILABLE') unavailable.add(t.name);
      return { modifierId, name: t.name, price: t.price };
    });
    const extraPrice = size?.extraPrice ?? 0;
    const unitPrice = checked(BigInt(basePrice) + BigInt(extraPrice));
    const lineTotal = checked(modifiers.reduce((s, t) => s + BigInt(t.price), BigInt(unitPrice)) * BigInt(quantity));
    return { menuItemId, name, basePrice, sizeOptionId, sizeName: size?.name, extraPrice, unitPrice,
      quantity, note, lineTotal, modifiers };
  });
  if (unavailable.size) throw new AppError(409, 'ITEM_UNAVAILABLE', 'Có món hoặc topping không còn bán.',
    { names: [...unavailable] });
  return { lines, subtotal: checked(lines.reduce((sum, l) => sum + BigInt(l.lineTotal), 0n)) };
}

export async function insertBatch(tx: Prisma.TransactionClient, orderId: string, batchNo: number,
  lines: Awaited<ReturnType<typeof priceItems>>['lines'], sentAt: Date) {
  const prefix = crypto.randomUUID();
  const rows = lines.map(({ menuItemId, name, basePrice, sizeOptionId, sizeName, extraPrice,
    unitPrice, quantity, note, lineTotal }, index) => ({
    menuItemId, name, basePrice, sizeOptionId, sizeName, extraPrice, unitPrice, quantity, note, lineTotal,
    orderId, batchNo, sentAt, id: prefix + '-' + String(index).padStart(2, '0'),
  }));
  await tx.orderItem.createMany({ data: rows });
  const data = rows.flatMap((row, i) => lines[i]!.modifiers.map(t => ({ ...t, orderItemId: row.id })));
  if (data.length) await tx.orderItemModifier.createMany({ data });
}
