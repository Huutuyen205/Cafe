'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useState, type ReactNode } from 'react';
import {
  getUncertainPosDraftForUser,
  performSharedLogout,
} from '@/components/auth/logout-utils';
import { LogoutWarningModal } from '@/components/auth/logout-warning-modal';
import { ROLE_LABELS, type UserPublicDto } from '@/modules/auth/schemas';
import type { PendingSubmission } from '@/modules/orders/pos-utils';

const ADMIN_TABS = [
  { href: '/admin/menu', label: 'Thực đơn' },
  { href: '/admin/tables', label: 'Khu vực & Bàn' },
  { href: '/admin/staff', label: 'Nhân sự & PIN' },
] as const;

export function AdminShell({
  currentUser,
  children,
}: {
  currentUser: UserPublicDto;
  children: ReactNode;
}) {
  const pathname = usePathname();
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

  const handleLogout = () => {
    if (loggingOut) return;
    const uncertain = getUncertainPosDraftForUser(currentUser.id)?.pendingSubmission ?? null;
    if (uncertain) {
      setLogoutWarningPending(uncertain);
      return;
    }
    void executeLogoutNow();
  };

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
        <div className="flex flex-wrap items-center gap-2.5 min-w-0">
          <span className="text-[17px] sm:text-[18px] font-bold tracking-tight">
            Quản trị Cafe POS
          </span>
          <span
            className="rounded-full px-2.5 py-0.5 text-[12px] font-semibold truncate max-w-[220px]"
            style={{ backgroundColor: 'var(--color-brand-accent)', color: '#FFFFFF' }}
          >
            {currentUser.fullName} · {ROLE_LABELS[currentUser.role]}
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
          <Link
            href="/pos"
            className="inline-flex items-center justify-center min-h-[44px] px-3 rounded-xl border text-[13px] font-semibold"
            style={{ borderColor: 'rgba(255,253,249,0.35)' }}
          >
            Quầy POS
          </Link>
          <Link
            href="/kds"
            className="inline-flex items-center justify-center min-h-[44px] px-3 rounded-xl border text-[13px] font-semibold"
            style={{ borderColor: 'rgba(255,253,249,0.35)' }}
          >
            Màn hình KDS
          </Link>
          <button
            type="button"
            disabled={loggingOut}
            onClick={handleLogout}
            className="inline-flex items-center justify-center min-h-[44px] px-3 rounded-xl border text-[13px] font-semibold cursor-pointer disabled:opacity-60"
            style={{ borderColor: 'rgba(255,253,249,0.35)' }}
          >
            {loggingOut ? 'Đang thoát...' : 'Đăng xuất'}
          </button>
        </div>
      </header>

      <nav
        aria-label="Điều hướng khu quản trị"
        className="border-b px-4 sm:px-6 overflow-x-auto"
        style={{
          backgroundColor: 'var(--color-surface-card)',
          borderColor: 'var(--color-border-subtle)',
        }}
      >
        <div className="max-w-6xl mx-auto flex items-center gap-2 py-2">
          {ADMIN_TABS.map((tab) => {
            const active = pathname === tab.href;
            return (
              <Link
                key={tab.href}
                href={tab.href}
                aria-current={active ? 'page' : undefined}
                className="inline-flex items-center justify-center whitespace-nowrap min-h-[44px] px-4 rounded-xl text-[14px] font-bold transition-colors"
                style={
                  active
                    ? {
                        backgroundColor: 'var(--color-brand-accent-subtle)',
                        color: 'var(--color-brand-accent-text)',
                        border: '1px solid var(--color-brand-accent)',
                      }
                    : {
                        backgroundColor: 'transparent',
                        color: 'var(--color-text-secondary)',
                        border: '1px solid transparent',
                      }
                }
              >
                {tab.label}
              </Link>
            );
          })}
        </div>
      </nav>

      <main className="flex-1 max-w-6xl w-full mx-auto p-4 sm:p-6 space-y-5">
        {logoutError && (
          <div
            role="alert"
            className="rounded-xl border px-4 py-3 text-[13px] font-semibold flex flex-wrap items-center justify-between gap-3"
            style={{
              backgroundColor: 'var(--color-status-danger-subtle)',
              borderColor: 'var(--color-status-danger)',
              color: 'var(--color-status-danger-text)',
            }}
          >
            <span>{logoutError}</span>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={loggingOut}
                onClick={handleLogout}
                className="min-h-[44px] px-3.5 rounded-xl border text-[13px] font-bold cursor-pointer disabled:opacity-50"
                style={{
                  backgroundColor: 'var(--color-surface-card)',
                  borderColor: 'var(--color-status-danger)',
                }}
              >
                {loggingOut ? 'Đang thử lại...' : 'Thử đăng xuất lại'}
              </button>
              <button
                type="button"
                onClick={() => setLogoutError(null)}
                className="min-h-[44px] px-2 underline cursor-pointer"
              >
                Đóng
              </button>
            </div>
          </div>
        )}
        {children}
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
}
