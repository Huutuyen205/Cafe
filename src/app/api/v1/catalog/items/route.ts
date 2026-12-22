import { create } from '@/app/api/v1/catalog/handlers';
import { item } from '@/modules/catalog/schemas';
import { createItem } from '@/modules/catalog/service';

export const POST = create(item, createItem);
