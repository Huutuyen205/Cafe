'use client';

import { RoleGuard } from '@/components/auth/role-guard';
import { KDS_ROLES, KdsBoard } from '@/components/kds/kds-board';

export default function KdsPage() {
  return (
    <RoleGuard allowedRoles={KDS_ROLES} surface="kds">
      {(user) => <KdsBoard currentUser={user} />}
    </RoleGuard>
  );
}
