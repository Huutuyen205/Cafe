import { admins, query, read } from '@/app/api/v1/pos';
import { shiftQuery } from '@/modules/reports/schemas';
import { listShifts } from '@/modules/shifts/service';

export function GET(request: Request) {
  return read(() => listShifts(query(shiftQuery, request)), admins);
}
