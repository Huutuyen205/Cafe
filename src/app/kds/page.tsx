'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { RoleGuard } from '@/components/auth/role-guard';
import { ROLE_LABELS, type UserRoleType } from '@/modules/auth/schemas';

const KDS_ROLES: readonly UserRoleType[] = ['OWNER', 'MANAGER', 'BARISTA'];

export default function KdsPage() {
  const router = useRouter();

  const handleLogout = async () => {
    await fetch('/api/v1/auth/logout', { method: 'POST', credentials: 'include' });
    router.replace('/login');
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
                  onClick={() => void handleLogout()}
                  className="min-h-[40px] px-4 rounded-xl border text-[13px] font-semibold cursor-pointer"
                  style={{ borderColor: 'var(--color-kds-border-subtle)' }}
                >
                  Đăng xuất
                </button>
              </div>
            </header>

            <main className="flex-1 flex items-center justify-center p-6">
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
          </div>
        );
      }}
    </RoleGuard>
  );
}
