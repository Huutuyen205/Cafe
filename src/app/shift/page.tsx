'use client';

import { RoleGuard } from '@/components/auth/role-guard';
import { SHIFT_ROLES, ShiftWorkspace } from '@/components/shift/shift-workspace';

export default function ShiftPage() {
  return (
    <RoleGuard allowedRoles={SHIFT_ROLES} surface="light">
      {(currentUser) => <ShiftWorkspace currentUser={currentUser} />}
    </RoleGuard>
  );
}
