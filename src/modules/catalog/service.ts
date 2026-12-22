import { createHash, randomUUID } from 'node:crypto';
import type { Prisma } from '@/generated/prisma/client';
import { getDb } from '@/server/db';
import { AppError } from '@/server/errors';
import { publish } from '@/server/events';
import type { AuthenticatedContext } from '@/server/session';
import type { CatalogDto, CategoryInput, EditItemInput, ItemInput, ModifierInput } from './schemas';

type Tx = Prisma.TransactionClient;
const categoryFields = { id: true, name: true, sortOrder: true, status: true } as const;
const modifierFields = { id: true, name: true, price: true, status: true } as const;
const itemFields = (all: boolean) => ({
  id: true, code: true, name: true, basePrice: true, status: true,
  sizeOptionMenuItemIdRows: {
    where: all ? {} : { status: 'ACTIVE' },
    select: { id: true, name: true, extraPrice: true, status: true },
    orderBy: [{ extraPrice: 'asc' }, { id: 'asc' }],
  },
} as const satisfies Prisma.MenuItemSelect);
function itemDto({ sizeOptionMenuItemIdRows: sizes, ...item }: Prisma.MenuItemGetPayload<{ select: ReturnType<typeof itemFields> }>) {
  // Use the ordered price snapshot, independent of stock changes and clock precision.
  const snapshot = [item.id, item.basePrice, sizes.map(s => [s.id, s.name, s.extraPrice, s.status])];
  const priceVersion = createHash('sha256').update(JSON.stringify(snapshot)).digest('hex');
  return { ...item, sizes, priceVersion };
}

export async function catalog(all: boolean): Promise<CatalogDto> {
  const db = getDb();
  const [groups, modifiers] = await db.$transaction([
    db.category.findMany({
      where: all ? {} : { status: 'ACTIVE' },
      orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
      select: {
        ...categoryFields,
        menuItemCategoryIdRows: {
          where: all ? {} : { status: { not: 'ARCHIVED' } },
          orderBy: [{ name: 'asc' }, { id: 'asc' }], select: itemFields(all),
        },
      },
    }),
    db.modifier.findMany({ select: modifierFields, orderBy: [{ name: 'asc' }, { id: 'asc' }] }),
  ], { isolationLevel: 'RepeatableRead' });
  return { categories: groups.map(({ menuItemCategoryIdRows, ...group }) =>
    ({ ...group, items: menuItemCategoryIdRows.map(itemDto) })), modifiers };
}

export async function change(auth: AuthenticatedContext, run: (tx: Tx) => Promise<unknown>) {
  const result = await getDb().$transaction(async tx => {
    // Shared counterpart to the staff writer lock. Recheck after any role change.
    await tx.$executeRaw`SELECT pg_advisory_xact_lock_shared(1001, 1)`;
    const session = await tx.session.findFirst({
      where: { id: auth.sessionId, userId: auth.user.id, revokedAt: null, expiresAt: { gt: new Date() },
        user: { status: 'ACTIVE', role: auth.user.role } }, select: { id: true },
    });
    if (!session) throw new AppError(401, 'SESSION_INVALID', 'Phiên đăng nhập không còn hợp lệ.');
    return run(tx);
  });
  publish('catalog.changed');
  return result;
}

export const createCategory = (tx: Tx, data: CategoryInput) => tx.category.create({ data, select: categoryFields });
export const updateCategory = (tx: Tx, data: Partial<CategoryInput>, id: string) =>
  tx.category.update({ where: { id }, data, select: categoryFields });
export const createModifier = (tx: Tx, data: ModifierInput) => tx.modifier.create({ data, select: modifierFields });
export const updateModifier = (tx: Tx, data: Partial<ModifierInput>, id: string) =>
  tx.modifier.update({ where: { id }, data, select: modifierFields });

function invalid(message: string): never { throw new AppError(400, 'VALIDATION_ERROR', message); }

async function checkCategory(tx: Tx, id: string) {
  const rows = await tx.$queryRaw<{ id: string }[]>`SELECT id FROM categories WHERE id=${id} FOR SHARE`;
  if (!rows.length) invalid('Danh mục không tồn tại.');
}

async function saveSizes(tx: Tx, menuItemId: string, sizes: ItemInput['sizes']) {
  const previous = await tx.sizeOption.findMany({ where: { menuItemId } });
  const kept = new Set<string>();
  for (const size of sizes) {
    if (!size.id) continue;
    if (kept.has(size.id) || !previous.some(s => s.id === size.id)) invalid('Kích cỡ bị lặp hoặc không thuộc món này.');
    kept.add(size.id);
  }
  // Free the old unique names first so two existing sizes can swap labels.
  for (const old of previous) {
    const next = sizes.find(s => s.id === old.id);
    if (next && next.name !== old.name) {
      await tx.sizeOption.update({ where: { id: old.id }, data: { name: randomUUID() } });
    }
  }
  await tx.sizeOption.updateMany({ where: { menuItemId, id: { notIn: [...kept] } }, data: { status: 'INACTIVE' } });
  for (const { id, ...data } of sizes) {
    if (id) await tx.sizeOption.update({ where: { id }, data });
    else await tx.sizeOption.create({ data: { ...data, menuItemId } });
  }
}

async function writeItem(tx: Tx, write: () => Promise<{ id: string }>, sizes?: ItemInput['sizes']) {
  let saved;
  try { saved = await write(); }
  catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 'P2002')
      throw new AppError(409, 'CODE_TAKEN', 'Mã món đã tồn tại.');
    throw error;
  }
  if (sizes) await saveSizes(tx, saved.id, sizes);
  const item = itemDto(await tx.menuItem.findUniqueOrThrow({ where: saved, select: itemFields(true) }));
  if (item.sizes.some(s => s.status === 'ACTIVE' && BigInt(item.basePrice) + BigInt(s.extraPrice) > 2147483647n))
    invalid('Giá món cộng phụ thu kích cỡ vượt giới hạn.');
  return item;
}

export async function createItem(tx: Tx, { sizes, ...data }: ItemInput) {
  await checkCategory(tx, data.categoryId);
  return writeItem(tx, () => tx.menuItem.create({ data, select: { id: true } }), sizes);
}

export async function updateItem(tx: Tx, { sizes, priceVersion, ...data }: EditItemInput, id: string) {
  if (data.categoryId) await checkCategory(tx, data.categoryId);
  if (sizes !== undefined || data.basePrice !== undefined) {
    await tx.$queryRaw`SELECT id FROM menu_items WHERE id=${id} FOR UPDATE`;
    const current = await tx.menuItem.findUniqueOrThrow({ where: { id }, select: itemFields(true) });
    if (priceVersion !== itemDto(current).priceVersion)
      throw new AppError(409, 'PRICE_VERSION_CONFLICT', 'Giá hoặc kích cỡ đã thay đổi. Vui lòng tải lại món trước khi sửa.');
  }
  return writeItem(tx, () => tx.menuItem.update({
    where: { id }, data: { ...data, updatedAt: new Date() }, select: { id: true },
  }), sizes);
}

export async function itemStock(tx: Tx, { available }: { available: boolean }, id: string) {
  const [item] = await tx.$queryRaw<{ status: string }[]>`SELECT status::text FROM menu_items WHERE id=${id} FOR UPDATE`;
  if (item?.status === 'ARCHIVED') throw new AppError(409, 'ITEM_ARCHIVED', 'Món đã ngừng kinh doanh.');
  return tx.menuItem.update({ where: { id }, data: { status: available ? 'AVAILABLE' : 'OUT_OF_STOCK' },
    select: { id: true, status: true } });
}

export function modifierStock(tx: Tx, { available }: { available: boolean }, id: string) {
  return tx.modifier.update({ where: { id }, data: { status: available ? 'AVAILABLE' : 'OUT_OF_STOCK' },
    select: { id: true, status: true } });
}
