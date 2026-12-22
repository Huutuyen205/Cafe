'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import {
  getUncertainPosDraftForUser,
  performSharedLogout,
} from '@/components/auth/logout-utils';
import { LogoutWarningModal } from '@/components/auth/logout-warning-modal';
import { RoleGuard } from '@/components/auth/role-guard';
import { ROLE_LABELS, type UserRoleType } from '@/modules/auth/schemas';
import type { PendingSubmission } from '@/modules/orders/pos-utils';

const KDS_ROLES: readonly UserRoleType[] = ['OWNER', 'MANAGER', 'BARISTA'];

export default function KdsPage() {
  const router = useRouter();
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState<string | null>(null);
  const [logoutWarningPending, setLogoutWarningPending] = useState<PendingSubmission | null>(null);

  const executeLogoutNow = async () => {
    setLogoutError(null);
    setLoggingOut(true);
    const result = await performSharedLogout();
    if (!result.ok) {
      setLogoutError(result.message);
      setLoggingOut(false);
      setLogoutWarningPending(null);
      return;
    }
    setLogoutWarningPending(null);
    router.replace('/login');
  };

  const handleLogout = (userId: string) => {
    if (loggingOut) return;
    const uncertain = getUncertainPosDraftForUser(userId)?.pendingSubmission ?? null;
    if (uncertain) {
      setLogoutWarningPending(uncertain);
      return;
    }
    void executeLogoutNow();
  };

  return (
    <RoleGuard allowedRoles={KDS_ROLES} surface="kds">
      {(user) => {
        // INV-5: BARISTA strictly never sees navigation to POS or Admin routes.
        const isManagement = user.role === 'OWNER' || user.role === 'MANAGER';
        return (
          <div
            className="min-h-screen flex flex-col"
            style={{
              backgroundColor: 'var(--color-kds-bg-canvas)',
              color: 'var(--color-kds-text-primary)',
            }}
          >
            <header
              className="border-b px-4 sm:px-6 py-3 flex items-center justify-between gap-4"
              style={{
                backgroundColor: 'var(--color-kds-surface-header)',
                borderColor: 'var(--color-kds-border-subtle)',
              }}
            >
              <div className="flex items-center gap-3">
                <h1 className="text-[19px] font-bold">KDS Quầy pha chế</h1>
                <span
                  className="rounded-full px-3 py-0.5 text-[12px] font-semibold"
                  style={{
                    backgroundColor: 'var(--color-kds-surface-card)',
                    color: 'var(--color-kds-text-secondary)',
                  }}
                >
                  {user.fullName} · {ROLE_LABELS[user.role]}
                </span>
              </div>
              <div className="flex items-center gap-2">
                {isManagement && (
                  <>
                    <Link
                      href="/pos"
                      className="inline-flex items-center min-h-[40px] px-3 rounded-xl border text-[13px] font-semibold"
                      style={{ borderColor: 'var(--color-kds-border-subtle)' }}
                    >
                      POS
                    </Link>
                    <Link
                      href="/admin/staff"
                      className="inline-flex items-center min-h-[40px] px-3 rounded-xl border text-[13px] font-semibold"
                      style={{ borderColor: 'var(--color-kds-border-subtle)' }}
                    >
                      Quản trị
                    </Link>
                  </>
                )}
                <button
                  type="button"
                  disabled={loggingOut}
                  onClick={() => handleLogout(user.id)}
                  className="min-h-[40px] px-4 rounded-xl border text-[13px] font-semibold cursor-pointer disabled:opacity-60"
                  style={{ borderColor: 'var(--color-kds-border-subtle)' }}
                >
                  {loggingOut ? 'Đang thoát...' : 'Đăng xuất'}
                </button>
              </div>
            </header>

            <main className="flex-1 flex flex-col items-center justify-center p-6 gap-4">
              {logoutError && (
                <div
                  role="alert"
                  className="w-full max-w-lg rounded-xl border px-4 py-3 text-[13px] font-semibold flex flex-wrap items-center justify-between gap-2"
                  style={{
                    backgroundColor: 'var(--color-status-danger-subtle)',
                    borderColor: 'var(--color-status-danger)',
                    color: 'var(--color-status-danger-text)',
                  }}
                >
                  <span>{logoutError}</span>
                  <button
                    type="button"
                    disabled={loggingOut}
                    onClick={() => handleLogout(user.id)}
                    className="min-h-[44px] px-3 rounded-xl border text-[13px] font-bold cursor-pointer"
                    style={{
                      backgroundColor: 'var(--color-surface-card)',
                      borderColor: 'var(--color-status-danger)',
                    }}
                  >
                    Thử đăng xuất lại
                  </button>
                </div>
              )}
              <section
                className="w-full max-w-lg rounded-2xl border p-8 text-center space-y-2"
                style={{
                  backgroundColor: 'var(--color-kds-surface-card)',
                  borderColor: 'var(--color-kds-border-subtle)',
                }}
              >
                <p className="text-[20px] font-bold">Hàng đợi KDS đang sẵn sàng</p>
                <p className="text-[14px]" style={{ color: 'var(--color-kds-text-secondary)' }}>
                  Phiếu pha chế thời gian thực sẽ hiển thị tại đây khi kết nối Epic 3.
                </p>
              </section>
            </main>
            {logoutWarningPending && (
              <LogoutWarningModal
                pendingSubmission={logoutWarningPending}
                isOnPos={false}
                loggingOut={loggingOut}
                onReturnToPos={() => {
                  setLogoutWarningPending(null);
                  router.push('/pos');
                }}
                onConfirmForceLogout={() => void executeLogoutNow()}
                onClose={() => setLogoutWarningPending(null)}
              />
            )}
          </div>
        );
      }}
    </RoleGuard>
  );
}
