import { create } from '@/app/api/v1/catalog/handlers';
import { category } from '@/modules/catalog/schemas';
import { createCategory } from '@/modules/catalog/service';

export const POST = create(category, createCategory);
