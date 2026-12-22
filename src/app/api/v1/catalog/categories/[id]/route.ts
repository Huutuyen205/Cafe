import { patch } from '@/app/api/v1/catalog/handlers';
import { editCategory } from '@/modules/catalog/schemas';
import { updateCategory } from '@/modules/catalog/service';

export const PATCH = patch(editCategory, updateCategory);
