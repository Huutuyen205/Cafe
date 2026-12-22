import { baristas, post } from '@/app/api/v1/pos';
import { progressSchema } from '@/modules/kds/schemas';
import { progress } from '@/modules/kds/service';

export const PATCH = post(progressSchema, progress, baristas);
