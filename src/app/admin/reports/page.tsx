'use client';

import { RoleGuard } from '@/components/auth/role-guard';
import { REPORT_ROLES, ReportsWorkspace } from '@/components/reports/reports-workspace';

export default function AdminReportsPage() {
  return (
    <RoleGuard allowedRoles={REPORT_ROLES} surface="light">
      {(currentUser) => <ReportsWorkspace currentUser={currentUser} />}
    </RoleGuard>
  );
}
