import { baristas, parse, read } from '@/app/api/v1/pos';
import { queueQuery } from '@/modules/kds/schemas';
import { queue } from '@/modules/kds/service';

export function GET(request: Request) {
  return read(() => queue(parse(queueQuery, Object.fromEntries(new URL(request.url).searchParams)).since), baristas);
}
