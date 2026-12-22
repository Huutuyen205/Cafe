import { patch } from '@/app/api/v1/catalog/handlers';
import { editItem } from '@/modules/catalog/schemas';
import { updateItem } from '@/modules/catalog/service';

export const PATCH = patch(editItem, updateItem);
