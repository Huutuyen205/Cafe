'use client';

// Shared logout & POS draft cleanup helper across POS, /tables, /admin/*, /kds
// (covers BUG-026 and BUG-029).

import {
  clearAllPosDrafts,
  loadPosDraft,
  type PosPersistedDraft,
} from '@/modules/orders/pos-utils';

export function getUncertainPosDraftForUser(userId: string): PosPersistedDraft | null {
  if (typeof window === 'undefined') return null;
  const draft = loadPosDraft(window.sessionStorage, userId);
  if (!draft || !draft.pendingSubmission) return null;
  return draft;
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
