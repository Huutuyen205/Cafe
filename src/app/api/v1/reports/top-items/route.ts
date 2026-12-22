import { admins, query, read } from '@/app/api/v1/pos';
import { rangeQuery } from '@/modules/reports/schemas';
import { topItems } from '@/modules/reports/service';

export function GET(request: Request) {
  return read(() => topItems(query(rangeQuery, request)), admins);
}
