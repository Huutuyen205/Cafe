import { admins, query, read } from '@/app/api/v1/pos';
import { auditQuery } from '@/modules/reports/schemas';
import { auditLogs } from '@/modules/reports/service';

export function GET(request: Request) {
  return read(() => auditLogs(query(auditQuery, request)), admins);
}
