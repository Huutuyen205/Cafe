import { baristas, post } from '@/app/api/v1/pos';
import { ackSchema } from '@/modules/kds/schemas';
import { acknowledge } from '@/modules/kds/service';

export const POST = post(ackSchema, acknowledge, baristas);
