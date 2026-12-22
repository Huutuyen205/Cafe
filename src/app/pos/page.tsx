'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { RoleGuard } from '@/components/auth/role-guard';
import { ROLE_LABELS, type UserRoleType } from '@/modules/auth/schemas';

const POS_ROLES: readonly UserRoleType[] = ['OWNER', 'MANAGER', 'CASHIER'];

export default function PosPage() {
  const router = useRouter();

  const handleLogout = async () => {
    await fetch('/api/v1/auth/logout', { method: 'POST', credentials: 'include' });
    router.replace('/login');
  };

  return (
    <RoleGuard allowedRoles={POS_ROLES} surface="light">
      {(user) => {
        const canAdmin = user.role === 'OWNER' || user.role === 'MANAGER';
        return (
          <div className="min-h-screen flex flex-col">
            <header
              className="border-b px-4 sm:px-6 py-3 flex items-center justify-between gap-4"
              style={{
                backgroundColor: 'var(--color-brand-primary)',
                borderColor: 'var(--color-brand-primary-hover)',
                color: 'var(--color-brand-primary-fg)',
              }}
            >
              <div className="flex items-center gap-3">
                <span className="text-[18px] font-bold">POS Quầy thu ngân</span>
                <span
                  className="rounded-full px-2.5 py-0.5 text-[12px] font-semibold"
                  style={{ backgroundColor: 'var(--color-brand-accent)', color: '#FFFFFF' }}
                >
                  {user.fullName} · {ROLE_LABELS[user.role]}
                </span>
              </div>
              <div className="flex items-center gap-2">
                {canAdmin && (
                  <Link
                    href="/admin/staff"
                    className="inline-flex items-center min-h-[40px] px-3 rounded-xl border text-[13px] font-semibold"
                    style={{ borderColor: 'rgba(255,253,249,0.35)' }}
                  >
                    Quản trị
                  </Link>
                )}
                <button
                  type="button"
                  onClick={() => void handleLogout()}
                  className="min-h-[40px] px-3 rounded-xl border text-[13px] font-semibold cursor-pointer"
                  style={{ borderColor: 'rgba(255,253,249,0.35)' }}
                >
                  Đăng xuất
                </button>
              </div>
            </header>

            <main className="flex-1 flex items-center justify-center p-6">
              <section
                className="w-full max-w-lg rounded-2xl border p-6 space-y-2"
                style={{
                  backgroundColor: 'var(--color-surface-card)',
                  borderColor: 'var(--color-border-subtle)',
                }}
              >
                <h1 className="text-[22px] font-bold">Màn hình POS đã sẵn sàng</h1>
                <p className="text-[14px]" style={{ color: 'var(--color-text-secondary)' }}>
                  Đăng nhập thành công với vai trò {ROLE_LABELS[user.role]}. Thực đơn, sơ đồ 20 bàn
                  và luồng lên đơn sẽ nối vào từ Story 1.2, 1.3 và Epic 2.
                </p>
              </section>
            </main>
          </div>
        );
      }}
    </RoleGuard>
  );
}
