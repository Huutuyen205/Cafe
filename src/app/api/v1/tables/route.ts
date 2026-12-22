import { create } from '@/app/api/v1/floor/handlers';
import { table } from '@/modules/floor/schemas';
import { createTable } from '@/modules/floor/service';

export const POST = create(table, createTable);
