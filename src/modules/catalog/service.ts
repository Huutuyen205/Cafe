import { createHash, randomUUID } from 'node:crypto';
import type { Prisma } from '@/generated/prisma/client';
import { imageUrl } from './image-storage';
import { getDb } from '@/server/db';
import { writeAuditLog } from '@/server/audit';
import { AppError } from '@/server/errors';
import { publish } from '@/server/events';
import type { AuthenticatedContext } from '@/server/session';
import type { CatalogDto, CategoryInput, EditItemInput, ItemInput, ModifierInput } from './schemas';

type Tx = Prisma.TransactionClient;
const categoryFields = { id: true, name: true, sortOrder: true, status: true } as const;
const modifierFields = { id: true, name: true, price: true, status: true } as const;
// A web deployment can precede the optional photo migration.
export async function hasImageColumn(db: Pick<Tx, '$queryRaw'>) {
  if (!process.env.SUPABASE_URL) return false;
  const rows = await db.$queryRaw<{ ready: boolean }[]>`SELECT EXISTS (
    SELECT 1 FROM pg_catalog.pg_attribute
    WHERE attrelid='public.menu_items'::regclass AND attname='image_key' AND NOT attisdropped
  ) AS ready`;
  return rows[0]?.ready === true;
}

const itemFields = (all: boolean, withImage: boolean) => ({
  id: true, imageKey: withImage, code: true, name: true, basePrice: true, status: true,
  sizeOptionMenuItemIdRows: {
    where: all ? {} : { status: 'ACTIVE' },
    select: { id: true, name: true, extraPrice: true, status: true },
    orderBy: [{ extraPrice: 'asc' }, { id: 'asc' }],
  },
} as const satisfies Prisma.MenuItemSelect);
function itemDto({ imageKey, sizeOptionMenuItemIdRows: sizes, ...item }: Prisma.MenuItemGetPayload<{ select: ReturnType<typeof itemFields> }>) {
  // Use the ordered price snapshot, independent of stock changes and clock precision.
  const snapshot = [item.id, item.basePrice, sizes.map(s => [s.id, s.name, s.extraPrice, s.status])];
  const priceVersion = createHash('sha256').update(JSON.stringify(snapshot)).digest('hex');
  const url = imageUrl(imageKey ?? null);
  return { ...item, sizes, priceVersion, ...(url && { imageUrl: url }) };
}

export async function catalog(all: boolean, limitMs = 0): Promise<CatalogDto> {
  const db = getDb();
  const withImage = await hasImageColumn(db);
  const queries = [
    db.category.findMany({
      where: all ? {} : { status: 'ACTIVE' },
      orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
      select: {
        ...categoryFields,
        menuItemCategoryIdRows: {
          where: all ? {} : { status: { not: 'ARCHIVED' } },
          orderBy: [{ name: 'asc' }, { id: 'asc' }], select: itemFields(all, withImage),
        },
      },
    }),
    db.modifier.findMany({ select: modifierFields, orderBy: [{ name: 'asc' }, { id: 'asc' }] }),
  ] as const;
  // Explicit zero disables PostgreSQL's timeout. Leave staff sessions untouched.
  const options = { isolationLevel: 'RepeatableRead' } as const;
  const [groups, modifiers] = limitMs > 0
    ? await db.$transaction([
      db.$executeRaw`SELECT set_config('statement_timeout', ${String(limitMs)}, true)`,
      ...queries,
    ], options).then(([, categories, toppings]) => [categories, toppings] as const)
    : await db.$transaction([...queries], options);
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
export async function createModifier(tx: Tx, data: ModifierInput, actorId: string) {
  const saved = await tx.modifier.create({ data, select: modifierFields });
  await logPrice(tx, actorId, 'Modifier', saved, null, saved.price);
  return saved;
}
export async function updateModifier(tx: Tx, data: Partial<ModifierInput>, id: string, actorId: string) {
  if (data.price !== undefined) await tx.$queryRaw`SELECT id FROM modifiers WHERE id=${id} FOR UPDATE`;
  const old = await tx.modifier.findUniqueOrThrow({ where: { id }, select: modifierFields });
  const saved = await tx.modifier.update({ where: { id }, data, select: modifierFields });
  if (data.price !== undefined) await logPrice(tx, actorId, 'Modifier', saved, old.price, saved.price);
  return saved;
}

type Priced = Pick<ReturnType<typeof itemDto>, 'basePrice' | 'sizes'>;
const prices = ({ basePrice, sizes }: Priced) => ({ basePrice,
  sizes: sizes.map(({ name, extraPrice, status }) => ({ name, extraPrice, status })) });

// BUG-017: keep who changed a price, with the old and new values.
async function logPrice(tx: Tx, actorId: string, targetType: 'MenuItem' | 'Modifier',
  { id, name }: { id: string; name: string }, before: unknown, after: unknown) {
  if (JSON.stringify(before) === JSON.stringify(after)) return;
  await writeAuditLog(tx, { actorId, targetType, targetId: id, action: before === null ? 'PRICE_CREATE' : 'PRICE_UPDATE',
    detail: JSON.stringify({ name, before, after }) });
}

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
  const item = itemDto(await tx.menuItem.findUniqueOrThrow({ where: saved, select: itemFields(true, await hasImageColumn(tx)) }));
  if (item.sizes.some(s => s.status === 'ACTIVE' && BigInt(item.basePrice) + BigInt(s.extraPrice) > 2147483647n))
    invalid('Giá món cộng phụ thu kích cỡ vượt giới hạn.');
  return item;
}

export async function createItem(tx: Tx, { sizes, ...data }: ItemInput, actorId: string) {
  await checkCategory(tx, data.categoryId);
  const saved = await writeItem(tx, () => tx.menuItem.create({ data, select: { id: true } }), sizes);
  await logPrice(tx, actorId, 'MenuItem', saved, null, prices(saved));
  return saved;
}

export async function updateItem(tx: Tx, { sizes, priceVersion, ...data }: EditItemInput, id: string, actorId: string) {
  let before: Priced | undefined;
  if (data.categoryId) await checkCategory(tx, data.categoryId);
  if (sizes !== undefined || data.basePrice !== undefined) {
    await tx.$queryRaw`SELECT id FROM menu_items WHERE id=${id} FOR UPDATE`;
    const current = await tx.menuItem.findUniqueOrThrow({ where: { id }, select: itemFields(true, false) });
    before = itemDto(current);
    if (priceVersion !== itemDto(current).priceVersion)
      throw new AppError(409, 'PRICE_VERSION_CONFLICT', 'Giá hoặc kích cỡ đã thay đổi. Vui lòng tải lại món trước khi sửa.');
  }
  const saved = await writeItem(tx, () => tx.menuItem.update({
    where: { id }, data: { ...data, updatedAt: new Date() }, select: { id: true },
  }), sizes);
  if (before) await logPrice(tx, actorId, 'MenuItem', saved, prices(before), prices(saved));
  return saved;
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
