import { create } from '@/app/api/v1/catalog/handlers';
import { modifier } from '@/modules/catalog/schemas';
import { createModifier } from '@/modules/catalog/service';

export const POST = create(modifier, createModifier);
