import type { UserRoleType, UserStatusType } from './schemas';

export const PIN_MAX_FAILURES = 5;
export const PIN_LOCKOUT_MS = 5 * 60 * 1000;

export function getDefaultRouteForRole(role: UserRoleType): string {
  switch (role) {
    case 'BARISTA':
      return '/kds';
    case 'CASHIER':
      return '/pos';
    case 'OWNER':
    case 'MANAGER':
      return '/admin/staff';
  }
}

export function canManageUserRole(
  callerRole: UserRoleType,
  targetRole: UserRoleType,
): boolean {
  if (callerRole === 'OWNER') return true;
  if (callerRole === 'MANAGER') {
    return targetRole === 'CASHIER' || targetRole === 'BARISTA';
  }
  return false;
}

export function canAccessPinApproval(role: UserRoleType): boolean {
  return role === 'OWNER' || role === 'MANAGER' || role === 'CASHIER';
}

export function isEligiblePinApprover(
  approver: {
    role: UserRoleType;
    status: UserStatusType;
    hasApprovalPin: boolean;
  },
  requireOwner: boolean,
): { ok: boolean; code?: string; message?: string } {
  if (approver.status !== 'ACTIVE' || !approver.hasApprovalPin) {
    return {
      ok: false,
      code: 'APPROVER_LOCKED_OR_NO_PIN',
      message: 'Người duyệt đang bị khóa hoặc chưa được cài mã PIN 6 số.',
    };
  }
  if (requireOwner && approver.role !== 'OWNER') {
    return {
      ok: false,
      code: 'APPROVER_ROLE_INSUFFICIENT',
      message: 'Thao tác này yêu cầu mã PIN của Chủ quán.',
    };
  }
  if (approver.role !== 'OWNER' && approver.role !== 'MANAGER') {
    return {
      ok: false,
      code: 'APPROVER_ROLE_INSUFFICIENT',
      message: 'Người duyệt phải có vai trò Quản lý hoặc Chủ quán.',
    };
  }
  return { ok: true };
}

export function isPinLockedAt(
  lockedUntil: Date | null | undefined,
  nowMs: number,
): boolean {
  return Boolean(lockedUntil && lockedUntil.getTime() > nowMs);
}

export function computeNextPinFailureState(
  current: { failedCount: number; lockedUntil: Date | null } | null,
  nowMs: number,
): { failedCount: number; lockedUntil: Date | null; justLocked: boolean } {
  const expiredOrFresh = !current || (current.lockedUntil !== null && current.lockedUntil.getTime() <= nowMs);
  const nextCount = expiredOrFresh ? 1 : current.failedCount + 1;
  if (nextCount >= PIN_MAX_FAILURES) {
    return {
      failedCount: nextCount,
      lockedUntil: new Date(nowMs + PIN_LOCKOUT_MS),
      justLocked: true,
    };
  }
  return {
    failedCount: nextCount,
    lockedUntil: null,
    justLocked: false,
  };
}
