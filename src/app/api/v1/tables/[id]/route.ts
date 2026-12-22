import { patch } from '@/app/api/v1/floor/handlers';
import { editTable } from '@/modules/floor/schemas';
import { updateTable } from '@/modules/floor/service';

export const PATCH = patch(editTable, updateTable);
