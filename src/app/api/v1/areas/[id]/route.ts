import { patch } from '@/app/api/v1/floor/handlers';
import { editArea } from '@/modules/floor/schemas';
import { updateArea } from '@/modules/floor/service';

export const PATCH = patch(editArea, updateArea);
