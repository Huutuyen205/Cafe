import { create } from '@/app/api/v1/floor/handlers';
import { area } from '@/modules/floor/schemas';
import { createArea } from '@/modules/floor/service';

export const POST = create(area, createArea);
