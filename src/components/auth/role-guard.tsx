'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { getDefaultRouteForRole } from '@/modules/auth/policy';
import type { UserPublicDto, UserRoleType } from '@/modules/auth/schemas';

export function RoleGuard({
  allowedRoles,
  surface = 'light',
  children,
}: {
  allowedRoles: readonly UserRoleType[];
  surface?: 'light' | 'kds';
  children: (user: UserPublicDto) => ReactNode;
}) {
  const router = useRouter();
  const [user, setUser] = useState<UserPublicDto | null>(null);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    let active = true;
    fetch('/api/v1/auth/me', { credentials: 'include' })
      .then(async (res) => {
        if (!active) return;
        if (!res.ok) {
          router.replace('/login');
          return;
        }
        const data = (await res.json()) as { user: UserPublicDto };
        if (!allowedRoles.includes(data.user.role)) {
          router.replace(getDefaultRouteForRole(data.user.role));
          return;
        }
        setUser(data.user);
        setChecking(false);
      })
      .catch(() => {
        if (active) router.replace('/login');
      });

    return () => {
      active = false;
    };
  }, [allowedRoles, router]);

  if (checking || !user) {
    return (
      <main
        className="min-h-screen flex items-center justify-center p-6"
        style={{
          backgroundColor:
            surface === 'kds'
              ? 'var(--color-kds-bg-canvas)'
              : 'var(--color-bg-canvas)',
          color:
            surface === 'kds'
              ? 'var(--color-kds-text-secondary)'
              : 'var(--color-text-secondary)',
        }}
      >
        <p className="text-[14px]">Đang xác thực quyền truy cập...</p>
      </main>
    );
  }

  return <>{children(user)}</>;
}
