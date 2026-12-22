'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { getDefaultRouteForRole } from '@/modules/auth/policy';
import type { UserPublicDto } from '@/modules/auth/schemas';

export default function HomePage() {
  const router = useRouter();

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
        router.replace(getDefaultRouteForRole(data.user.role));
      })
      .catch(() => {
        if (active) router.replace('/login');
      });

    return () => {
      active = false;
    };
  }, [router]);

  return (
    <main className="min-h-screen flex items-center justify-center p-6">
      <p className="text-[14px]" style={{ color: 'var(--color-text-secondary)' }}>
        Đang kiểm tra phiên đăng nhập...
      </p>
    </main>
  );
}
