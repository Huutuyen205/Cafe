import { patch } from '@/app/api/v1/catalog/handlers';
import { availability } from '@/modules/catalog/schemas';
import { modifierStock } from '@/modules/catalog/service';

export const PATCH = patch(availability, modifierStock, true);
