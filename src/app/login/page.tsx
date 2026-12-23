'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { getDefaultRouteForRole } from '@/modules/auth/policy';
import type { UserPublicDto } from '@/modules/auth/schemas';

export default function LoginPage() {
  const router = useRouter();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMessage(null);
    setSubmitting(true);

    try {
      const res = await fetch('/api/v1/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ username, password }),
      });

      const body = (await res.json()) as {
        user?: UserPublicDto;
        error?: { message?: string };
      };

      if (!res.ok || !body.user) {
        setErrorMessage(
          body.error?.message || 'Đăng nhập thất bại, vui lòng thử lại.',
        );
        setSubmitting(false);
        return;
      }

      router.replace(getDefaultRouteForRole(body.user.role));
    } catch {
      setErrorMessage('Không thể kết nối máy chủ.');
      setSubmitting(false);
    }
  };

  return (
    <main className="min-h-screen flex items-center justify-center p-4">
      <section
        className="w-full max-w-md rounded-2xl border p-6 sm:p-8 space-y-6"
        style={{
          backgroundColor: 'var(--color-surface-card)',
          borderColor: 'var(--color-border-subtle)',
          boxShadow: 'var(--shadow-modal)',
        }}
      >
        <div className="space-y-1.5 text-center">
          <div
            className="inline-flex items-center rounded-full px-3 py-1 text-[12px] font-bold"
            style={{
              backgroundColor: 'var(--color-brand-accent-subtle)',
              color: 'var(--color-brand-accent-text)',
            }}
          >
            Quản lý bán hàng quán Cafe
          </div>
          <h1
            className="text-[24px] font-bold tracking-tight"
            style={{ color: 'var(--color-brand-primary)' }}
          >
            Đăng nhập hệ thống
          </h1>
          <p className="text-[13px]" style={{ color: 'var(--color-text-secondary)' }}>
            Dành cho Chủ quán, Quản lý, Thu ngân và Quầy pha chế
          </p>
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="rounded-xl border px-4 py-3 text-[13px] font-medium"
            style={{
              backgroundColor: 'var(--color-status-danger-subtle)',
              borderColor: 'var(--color-status-danger)',
              color: 'var(--color-status-danger-text)',
            }}
          >
            {errorMessage}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="login-username"
              className="block text-[13px] font-semibold mb-1.5"
              style={{ color: 'var(--color-text-secondary)' }}
            >
              Tên đăng nhập
            </label>
            <input
              id="login-username"
              type="text"
              required
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="vd: owner, cashier, barista"
              className="w-full min-h-[46px] rounded-xl border px-3.5 text-[14px]"
              style={{
                backgroundColor: 'var(--color-bg-canvas)',
                borderColor: 'var(--color-border-strong)',
              }}
            />
          </div>

          <div>
            <label
              htmlFor="login-password"
              className="block text-[13px] font-semibold mb-1.5"
              style={{ color: 'var(--color-text-secondary)' }}
            >
              Mật khẩu
            </label>
            <input
              id="login-password"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Nhập mật khẩu"
              className="w-full min-h-[46px] rounded-xl border px-3.5 text-[14px]"
              style={{
                backgroundColor: 'var(--color-bg-canvas)',
                borderColor: 'var(--color-border-strong)',
              }}
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full min-h-[48px] rounded-xl text-[15px] font-bold cursor-pointer disabled:opacity-60"
            style={{
              backgroundColor: 'var(--color-brand-primary)',
              color: 'var(--color-brand-primary-fg)',
            }}
          >
            {submitting ? 'Đang đăng nhập...' : 'Đăng nhập'}
          </button>
        </form>

        <div
          className="pt-3 border-t text-center"
          style={{ borderColor: 'var(--color-border-subtle)' }}
        >
          <Link
            href="/menu"
            className="inline-flex items-center justify-center min-h-[44px] px-4 rounded-xl text-[13px] font-semibold underline-offset-4 hover:underline"
            style={{ color: 'var(--color-brand-accent-text)' }}
          >
            Xem thực đơn
          </Link>
        </div>
      </section>
    </main>
  );
}
