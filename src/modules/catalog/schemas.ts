import { z } from 'zod';

const name = z.string().trim().min(1, 'Vui lòng nhập tên.').refine(s => !s.includes('\0'), 'Tên không hợp lệ.');
const id = z.string().trim().min(1).regex(/^[^\0]+$/);
const amount = z.number().int().min(0).max(2147483647);
const stock = ['AVAILABLE', 'OUT_OF_STOCK'] as const;
const size = z.strictObject({
  id: id.optional(), name, extraPrice: amount, status: z.enum(['ACTIVE', 'INACTIVE']).optional(),
});
const changed = (data: object) => Object.keys(data).length > 0;
export const category = z.strictObject({
  name, sortOrder: amount.optional(), status: z.enum(['ACTIVE', 'HIDDEN']).optional(),
});
export const item = z.strictObject({
  categoryId: id, name, basePrice: amount, sizes: z.array(size),
  code: z.string().trim().regex(/^[a-zA-Z0-9_-]+$/, 'Mã món không hợp lệ.').toUpperCase(),
  status: z.enum([...stock, 'ARCHIVED']).optional(),
});
export const modifier = z.strictObject({ name, price: amount, status: z.enum(stock).optional() });
export const editCategory = category.partial().refine(changed);
export const editItem = item.partial().extend({
  priceVersion: z.string().regex(/^[0-9a-f]{64}$/).optional(),
}).refine(({ priceVersion, ...fields }) => changed(fields) &&
  (fields.basePrice !== undefined || fields.sizes !== undefined) === (priceVersion !== undefined));
export const editModifier = modifier.partial().refine(changed);
export const availability = z.strictObject({ available: z.boolean() });

export type CategoryInput = z.infer<typeof category>;
export type ItemInput = z.infer<typeof item>;
export type EditItemInput = z.infer<typeof editItem>;
export type ModifierInput = z.infer<typeof modifier>;
export type SizeDto = Required<z.infer<typeof size>>;
export type ItemDto = Required<Omit<ItemInput, 'sizes' | 'categoryId'>> & { id: string; sizes: SizeDto[]; priceVersion: string; imageUrl?: string };
export type ModifierDto = Required<ModifierInput> & { id: string };
export type CatalogDto = {
  categories: (Required<CategoryInput> & { id: string; items: ItemDto[] })[];
  modifiers: ModifierDto[];
};
