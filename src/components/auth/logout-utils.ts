'use client';

// Shared logout & pending draft/shift cleanup helper across POS, /tables, /shift, /admin/*, /kds
// (covers BUG-026, BUG-029, BUG-059).

import {
  clearAllPosDrafts,
  loadPosDraft,
  type PendingSubmission,
  type PosPersistedDraft,
} from '@/modules/orders/pos-utils';
import {
  clearAllShiftPending,
  loadPendingShiftCommand,
  type PendingShiftCommand,
} from '@/modules/shifts/shift-client-rules';

export interface LogoutPendingWarnings {
  posPending: PendingSubmission | null;
  shiftPending: PendingShiftCommand | null;
}

export function getUncertainPosDraftForUser(userId: string): PosPersistedDraft | null {
  if (typeof window === 'undefined') return null;
  const draft = loadPosDraft(window.sessionStorage, userId);
  if (!draft || !draft.pendingSubmission) return null;
  return draft;
}

export function getUncertainShiftCommandForUser(userId: string): PendingShiftCommand | null {
  if (typeof window === 'undefined') return null;
  return loadPendingShiftCommand(window.sessionStorage, userId);
}

export function getLogoutPendingWarningsForUser(
  userId: string,
  inMemoryPosPending?: PendingSubmission | null,
  inMemoryShiftPending?: PendingShiftCommand | null,
): LogoutPendingWarnings | null {
  const posPending =
    inMemoryPosPending ?? getUncertainPosDraftForUser(userId)?.pendingSubmission ?? null;
  const shiftPending = inMemoryShiftPending ?? getUncertainShiftCommandForUser(userId);
  if (!posPending && !shiftPending) return null;
  return { posPending, shiftPending };
}

export async function performSharedLogout(): Promise<
  { ok: true } | { ok: false; message: string }
> {
  try {
    const res = await fetch('/api/v1/auth/logout', {
      method: 'POST',
      credentials: 'include',
    });
    if (!res.ok) {
      return {
        ok: false,
        message:
          'Đăng xuất thất bại — phiên đăng nhập có thể vẫn còn hiệu lực. Vui lòng thử lại.',
      };
    }
    if (typeof window !== 'undefined') {
      clearAllPosDrafts(window.sessionStorage);
      clearAllShiftPending(window.sessionStorage);
    }
    return { ok: true };
  } catch {
    return {
      ok: false,
      message:
        'Không thể kết nối máy chủ để đăng xuất — phiên đăng nhập có thể vẫn còn hiệu lực. Vui lòng thử lại.',
    };
  }
}
