import { patch } from '@/app/api/v1/catalog/handlers';
import { availability } from '@/modules/catalog/schemas';
import { itemStock } from '@/modules/catalog/service';

export const PATCH = patch(availability, itemStock, true);
