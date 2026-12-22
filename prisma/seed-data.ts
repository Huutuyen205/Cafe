import type { PrismaClient, UserRole } from '../src/generated/prisma/client';
import { hashSecret } from '../src/server/crypto';

export type Account = {
  username: string; fullName: string; role: UserRole; password: string; pin: string | null;
};

export async function seedUsers(db: PrismaClient, accounts: Account[]) {
  for (const account of accounts) {
    if (await db.user.findUnique({ where: { username: account.username }, select: { id: true } })) continue;
    const { password, pin, ...user } = account;
    await db.user.createMany({
      data: [{ ...user, passwordHash: await hashSecret(password), approvalPinHash: pin ? await hashSecret(pin) : null }],
      skipDuplicates: true,
    });
  }
}

const menu: [string, string, string, number][] = [
  ['Cà phê phin', 'CF01', 'Cà phê sữa', 25000],
  ['Cà phê phin', 'CF02', 'Cà phê đen', 20000],
  ['Cà phê phin', 'CF03', 'Bạc xỉu', 30000],
  ['Espresso', 'ES01', 'Espresso', 30000],
  ['Espresso', 'ES02', 'Latte', 40000],
  ['Espresso', 'ES03', 'Cappuccino', 45000],
  ['Trà trái cây', 'TR01', 'Trà đào', 30000],
  ['Trà trái cây', 'TR02', 'Trà vải', 35000],
  ['Trà trái cây', 'TR03', 'Trà xoài', 35000],
  ['Đá xay', 'DX01', 'Matcha đá xay', 45000],
  ['Đá xay', 'DX02', 'Sô cô la đá xay', 45000],
  ['Đá xay', 'DX03', 'Dừa đá xay', 40000],
  ['Bánh ngọt', 'BN01', 'Bánh ngọt', 20000],
  ['Bánh ngọt', 'BN02', 'Bánh chuối', 25000],
  ['Bánh ngọt', 'BN03', 'Bánh phô mai', 35000],
];

export async function seedLocal(db: PrismaClient, accounts: Account[]) {
  await seedUsers(db, accounts);
  await db.$transaction(async tx => {
    const areas = ['Tầng 1', 'Sân vườn', 'Tầng 2'];
    await tx.area.createMany({ data: areas.map((name, sortOrder) => ({ name, sortOrder })), skipDuplicates: true });
    const existing = await tx.$queryRaw<{ id: string; name: string }[]>`
      SELECT a.id, s.name FROM areas a JOIN unnest(${areas}::text[]) s(name)
        ON lower(trim(a.name)) = lower(s.name)`;
    const tables = Array.from({ length: 20 }, (_, i) => ({
      name: 'B' + String(i + 1).padStart(2, '0'), sortOrder: i + 1,
      areaId: existing.find(a => a.name === areas[i < 8 ? 0 : i < 14 ? 1 : 2])!.id,
    }));
    await tx.table.createMany({ data: tables, skipDuplicates: true });
    const categories = [...new Set(menu.map(([group]) => group))];
    await tx.category.createMany({ data: categories.map((name, sortOrder) => ({ name, sortOrder })), skipDuplicates: true });
    const groups = await tx.$queryRaw<{ id: string; name: string }[]>`
      SELECT c.id, s.name FROM categories c JOIN unnest(${categories}::text[]) s(name)
        ON lower(trim(c.name)) = lower(s.name)`;
    await tx.menuItem.createMany({
      data: menu.map(([group, code, name, basePrice]) => ({ categoryId: groups.find(g => g.name === group)!.id, code, name, basePrice })),
      skipDuplicates: true,
    });
    const drinks = await tx.menuItem.findMany({ where: { code: { in: menu.map(row => row[1]).filter(c => !c.startsWith('BN')) } } });
    await tx.sizeOption.createMany({
      data: drinks.flatMap(({ id: menuItemId }) => [
        { menuItemId, name: 'M', extraPrice: 0 }, { menuItemId, name: 'L', extraPrice: 5000 },
      ]), skipDuplicates: true
    });
    await tx.modifier.createMany({
      data: [
        { name: 'Trân châu', price: 5000 }, { name: 'Kem muối', price: 10000 }, { name: 'Ít đá', price: 0 },
        { name: 'Thêm shot', price: 10000 }, { name: 'Thạch', price: 5000 },
      ], skipDuplicates: true
    });
  });
}
