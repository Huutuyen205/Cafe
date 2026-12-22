'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { RoleGuard } from '@/components/auth/role-guard';
import { ROLE_LABELS, type UserRoleType } from '@/modules/auth/schemas';

const POS_ROLES: readonly UserRoleType[] = ['OWNER', 'MANAGER', 'CASHIER'];

export default function PosPage() {
  const router = useRouter();
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState<string | null>(null);

  const handleLogout = async () => {
    setLogoutError(null);
    setLoggingOut(true);
    try {
      const res = await fetch('/api/v1/auth/logout', { method: 'POST', credentials: 'include' });
      if (!res.ok) {
        setLogoutError(
          'Đăng xuất thất bại — phiên đăng nhập có thể vẫn còn hiệu lực. Vui lòng thử lại.',
        );
        setLoggingOut(false);
        return;
      }
      router.replace('/login');
    } catch {
      setLogoutError(
        'Không thể kết nối máy chủ để đăng xuất — phiên đăng nhập có thể vẫn còn hiệu lực. Vui lòng thử lại.',
      );
      setLoggingOut(false);
    }
  };

  return (
    <RoleGuard allowedRoles={POS_ROLES} surface="light">
      {(user) => {
        const canAdmin = user.role === 'OWNER' || user.role === 'MANAGER';
        return (
          <div className="min-h-screen flex flex-col">
            <header
              className="border-b px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-2.5"
              style={{
                backgroundColor: 'var(--color-brand-primary)',
                borderColor: 'var(--color-brand-primary-hover)',
                color: 'var(--color-brand-primary-fg)',
              }}
            >
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="text-[17px] sm:text-[18px] font-bold">POS Quầy thu ngân</span>
                <span
                  className="rounded-full px-2.5 py-0.5 text-[12px] font-semibold"
                  style={{ backgroundColor: 'var(--color-brand-accent)', color: '#FFFFFF' }}
                >
                  {user.fullName} · {ROLE_LABELS[user.role]}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Link
                  href="/tables"
                  className="inline-flex items-center justify-center min-h-[44px] px-3 rounded-xl border text-[13px] font-semibold"
                  style={{ borderColor: 'rgba(255,253,249,0.35)' }}
                >
                  Sơ đồ bàn
                </Link>
                {canAdmin && (
                  <Link
                    href="/admin/menu"
                    className="inline-flex items-center justify-center min-h-[44px] px-3 rounded-xl border text-[13px] font-semibold"
                    style={{ borderColor: 'rgba(255,253,249,0.35)' }}
                  >
                    Quản trị
                  </Link>
                )}
                <button
                  type="button"
                  disabled={loggingOut}
                  onClick={() => void handleLogout()}
                  className="inline-flex items-center justify-center min-h-[44px] px-3 rounded-xl border text-[13px] font-semibold cursor-pointer disabled:opacity-60"
                  style={{ borderColor: 'rgba(255,253,249,0.35)' }}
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
                    onClick={() => void handleLogout()}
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
                className="w-full max-w-lg rounded-2xl border p-6 space-y-3"
                style={{
                  backgroundColor: 'var(--color-surface-card)',
                  borderColor: 'var(--color-border-subtle)',
                }}
              >
                <h1 className="text-[22px] font-bold">Màn hình POS đã sẵn sàng</h1>
                <p className="text-[14px]" style={{ color: 'var(--color-text-secondary)' }}>
                  Đăng nhập thành công với vai trò {ROLE_LABELS[user.role]}. Luồng lên đơn, thu tiền
                  và hóa đơn 80mm sẽ nối vào từ T-020 và T-021.
                </p>
                <div>
                  <Link
                    href="/tables"
                    className="inline-flex items-center justify-center min-h-[44px] px-4 rounded-xl text-[14px] font-bold"
                    style={{
                      backgroundColor: 'var(--color-brand-primary)',
                      color: 'var(--color-brand-primary-fg)',
                    }}
                  >
                    Mở sơ đồ 20 bàn
                  </Link>
                </div>
              </section>
            </main>
          </div>
        );
      }}
    </RoleGuard>
  );
}
