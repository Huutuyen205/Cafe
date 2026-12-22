import { patch } from '@/app/api/v1/catalog/handlers';
import { editModifier } from '@/modules/catalog/schemas';
import { updateModifier } from '@/modules/catalog/service';

export const PATCH = patch(editModifier, updateModifier);
