'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { RoleGuard } from '@/components/auth/role-guard';
import { canManageUserRole } from '@/modules/auth/policy';
import {
  ROLE_LABELS,
  STATUS_LABELS,
  type UserPublicDto,
  type UserRoleType,
  type UserStatusType,
} from '@/modules/auth/schemas';

const ADMIN_ROLES: readonly UserRoleType[] = ['OWNER', 'MANAGER'];
const ALL_ROLES: readonly UserRoleType[] = ['OWNER', 'MANAGER', 'CASHIER', 'BARISTA'];
const MANAGER_ROLES: readonly UserRoleType[] = ['CASHIER', 'BARISTA'];

export default function AdminStaffPage() {
  return (
    <RoleGuard allowedRoles={ADMIN_ROLES} surface="light">
      {(currentUser) => <AdminStaffContent currentUser={currentUser} />}
    </RoleGuard>
  );
}

function AdminStaffContent({ currentUser }: { currentUser: UserPublicDto }) {
  const router = useRouter();
  const isOwner = currentUser.role === 'OWNER';
  const assignableRoles = isOwner ? ALL_ROLES : MANAGER_ROLES;

  const [users, setUsers] = useState<UserPublicDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [roleFilter, setRoleFilter] = useState<UserRoleType | ''>('');
  const [statusFilter, setStatusFilter] = useState<UserStatusType | ''>('');
  const [banner, setBanner] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const [createOpen, setCreateOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<UserPublicDto | null>(null);
  const [pinUser, setPinUser] = useState<UserPublicDto | null>(null);

  const loadUsers = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (roleFilter) params.set('role', roleFilter);
      if (statusFilter) params.set('status', statusFilter);
      const res = await fetch(`/api/v1/users?${params.toString()}`, {
        credentials: 'include',
      });
      if (!res.ok) {
        const err = (await res.json()) as { error?: { message?: string } };
        setBanner({ kind: 'err', text: err.error?.message || 'Không tải được nhân sự.' });
        return;
      }
      const data = (await res.json()) as { items: UserPublicDto[] };
      setUsers(data.items);
    } catch {
      setBanner({ kind: 'err', text: 'Lỗi kết nối máy chủ.' });
    } finally {
      setLoading(false);
    }
  }, [roleFilter, statusFilter]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadUsers();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [loadUsers]);

  const handleLogout = async () => {
    await fetch('/api/v1/auth/logout', { method: 'POST', credentials: 'include' });
    router.replace('/login');
  };

  return (
    <div className="min-h-screen flex flex-col">
      <header
        className="border-b px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3"
        style={{
          backgroundColor: 'var(--color-brand-primary)',
          borderColor: 'var(--color-brand-primary-hover)',
          color: 'var(--color-brand-primary-fg)',
        }}
      >
        <div className="flex items-center gap-3">
          <span className="text-[18px] font-bold">Quản trị Cafe POS</span>
          <span
            className="rounded-full px-2.5 py-0.5 text-[12px] font-semibold"
            style={{ backgroundColor: 'var(--color-brand-accent)', color: '#FFFFFF' }}
          >
            {currentUser.fullName} · {ROLE_LABELS[currentUser.role]}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/pos"
            className="inline-flex items-center min-h-[40px] px-3 rounded-xl border text-[13px] font-semibold"
            style={{ borderColor: 'rgba(255,253,249,0.35)' }}
          >
            Quầy POS
          </Link>
          <Link
            href="/kds"
            className="inline-flex items-center min-h-[40px] px-3 rounded-xl border text-[13px] font-semibold"
            style={{ borderColor: 'rgba(255,253,249,0.35)' }}
          >
            Màn hình KDS
          </Link>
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

      <main className="flex-1 max-w-6xl w-full mx-auto p-4 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-[22px] font-bold">Nhân sự & Mã PIN duyệt 6 số</h1>
            <p className="text-[13px]" style={{ color: 'var(--color-text-secondary)' }}>
              {isOwner
                ? 'Chủ quán quản lý đủ 4 vai trò và cài mã PIN duyệt giảm giá/hủy đơn.'
                : 'Quản lý tạo và điều chỉnh tài khoản Thu ngân & Pha chế.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setBanner(null);
              setCreateOpen(true);
            }}
            className="min-h-[44px] px-4 rounded-xl text-[14px] font-bold cursor-pointer"
            style={{
              backgroundColor: 'var(--color-brand-primary)',
              color: 'var(--color-brand-primary-fg)',
            }}
          >
            + Thêm nhân sự
          </button>
        </div>

        {banner && (
          <div
            role="status"
            className="rounded-xl border px-4 py-3 text-[13px] font-semibold flex items-center justify-between"
            style={{
              backgroundColor:
                banner.kind === 'ok'
                  ? 'var(--color-status-success-subtle)'
                  : 'var(--color-status-danger-subtle)',
              borderColor:
                banner.kind === 'ok'
                  ? 'var(--color-status-success)'
                  : 'var(--color-status-danger)',
              color:
                banner.kind === 'ok'
                  ? 'var(--color-status-success-text)'
                  : 'var(--color-status-danger-text)',
            }}
          >
            <span>{banner.text}</span>
            <button type="button" onClick={() => setBanner(null)} className="underline cursor-pointer">
              Đóng
            </button>
          </div>
        )}

        <section
          className="rounded-2xl border p-4 flex flex-wrap gap-3 items-end"
          style={{
            backgroundColor: 'var(--color-surface-card)',
            borderColor: 'var(--color-border-subtle)',
          }}
        >
          <div>
            <label htmlFor="f-role" className="block text-[12px] font-bold mb-1">
              Vai trò
            </label>
            <select
              id="f-role"
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value as UserRoleType | '')}
              className="min-h-[42px] min-w-[160px] rounded-xl border px-3 text-[13px]"
              style={{ borderColor: 'var(--color-border-strong)' }}
            >
              <option value="">Tất cả vai trò</option>
              {ALL_ROLES.map((r) => (
                <option key={r} value={r}>
                  {ROLE_LABELS[r]}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="f-status" className="block text-[12px] font-bold mb-1">
              Trạng thái
            </label>
            <select
              id="f-status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as UserStatusType | '')}
              className="min-h-[42px] min-w-[160px] rounded-xl border px-3 text-[13px]"
              style={{ borderColor: 'var(--color-border-strong)' }}
            >
              <option value="">Tất cả</option>
              <option value="ACTIVE">{STATUS_LABELS.ACTIVE}</option>
              <option value="LOCKED">{STATUS_LABELS.LOCKED}</option>
            </select>
          </div>
          <div className="ml-auto text-[13px] font-semibold tabular-nums">
            Tổng: {users.length} tài khoản
          </div>
        </section>

        <section
          className="rounded-2xl border overflow-hidden"
          style={{
            backgroundColor: 'var(--color-surface-card)',
            borderColor: 'var(--color-border-subtle)',
          }}
        >
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr
                  className="border-b text-[12px] font-bold uppercase"
                  style={{
                    backgroundColor: 'var(--color-surface-subtle)',
                    borderColor: 'var(--color-border-subtle)',
                    color: 'var(--color-text-secondary)',
                  }}
                >
                  <th className="px-4 py-3">Họ tên</th>
                  <th className="px-4 py-3">Tên đăng nhập</th>
                  <th className="px-4 py-3">Vai trò</th>
                  <th className="px-4 py-3">Trạng thái</th>
                  <th className="px-4 py-3">Mã PIN duyệt</th>
                  <th className="px-4 py-3 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-[13px]">
                      Đang tải danh sách nhân sự...
                    </td>
                  </tr>
                ) : users.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-[13px]">
                      Chưa có nhân sự phù hợp bộ lọc.
                    </td>
                  </tr>
                ) : (
                  users.map((u) => {
                    const editable = canManageUserRole(currentUser.role, u.role);
                    const canPin = isOwner && (u.role === 'OWNER' || u.role === 'MANAGER');
                    return (
                      <tr
                        key={u.id}
                        className="border-b text-[13px]"
                        style={{ borderColor: 'var(--color-border-subtle)' }}
                      >
                        <td className="px-4 py-3 font-bold">{u.fullName}</td>
                        <td className="px-4 py-3 font-mono">{u.username}</td>
                        <td className="px-4 py-3">
                          <span
                            className="rounded-full px-2.5 py-0.5 text-[12px] font-bold"
                            style={{
                              backgroundColor: 'var(--color-brand-accent-subtle)',
                              color: 'var(--color-brand-accent-text)',
                            }}
                          >
                            {ROLE_LABELS[u.role]}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className="rounded-full px-2.5 py-0.5 text-[12px] font-bold"
                            style={{
                              backgroundColor:
                                u.status === 'ACTIVE'
                                  ? 'var(--color-status-success-subtle)'
                                  : 'var(--color-status-danger-subtle)',
                              color:
                                u.status === 'ACTIVE'
                                  ? 'var(--color-status-success-text)'
                                  : 'var(--color-status-danger-text)',
                            }}
                          >
                            {STATUS_LABELS[u.status]}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          {u.role === 'OWNER' || u.role === 'MANAGER'
                            ? u.hasApprovalPin
                              ? 'Đã cài PIN'
                              : 'Chưa cài PIN'
                            : 'Không áp dụng'}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex justify-end gap-2">
                            {canPin && (
                              <button
                                type="button"
                                onClick={() => setPinUser(u)}
                                className="min-h-[38px] px-3 rounded-lg border text-[12px] font-semibold cursor-pointer"
                                style={{ borderColor: 'var(--color-border-strong)' }}
                              >
                                {u.hasApprovalPin ? 'Đổi PIN' : 'Đặt PIN'}
                              </button>
                            )}
                            {editable ? (
                              <button
                                type="button"
                                onClick={() => setEditingUser(u)}
                                className="min-h-[38px] px-3 rounded-lg border text-[12px] font-semibold cursor-pointer"
                                style={{
                                  backgroundColor: 'var(--color-surface-subtle)',
                                  borderColor: 'var(--color-border-strong)',
                                }}
                              >
                                Sửa
                              </button>
                            ) : (
                              <span className="text-[12px]" style={{ color: 'var(--color-text-muted)' }}>
                                Ngoài phạm vi
                              </span>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>

        {createOpen && (
          <CreateStaffModal
            isOwner={isOwner}
            roles={assignableRoles}
            onClose={() => setCreateOpen(false)}
            onDone={async (msg) => {
              setCreateOpen(false);
              setBanner({ kind: 'ok', text: msg });
              await loadUsers();
            }}
          />
        )}

        {editingUser && (
          <EditStaffModal
            user={editingUser}
            roles={assignableRoles}
            onClose={() => setEditingUser(null)}
            onDone={async (msg) => {
              setEditingUser(null);
              setBanner({ kind: 'ok', text: msg });
              await loadUsers();
            }}
          />
        )}

        {pinUser && (
          <SetPinModal
            user={pinUser}
            onClose={() => setPinUser(null)}
            onDone={async (msg) => {
              setPinUser(null);
              setBanner({ kind: 'ok', text: msg });
              await loadUsers();
            }}
          />
        )}
      </main>
    </div>
  );
}

function CreateStaffModal({
  isOwner,
  roles,
  onClose,
  onDone,
}: {
  isOwner: boolean;
  roles: readonly UserRoleType[];
  onClose: () => void;
  onDone: (msg: string) => Promise<void>;
}) {
  const [username, setUsername] = useState('');
  const [fullName, setFullName] = useState('');
  const [role, setRole] = useState<UserRoleType>(roles[0] ?? 'CASHIER');
  const [password, setPassword] = useState('');
  const [pin, setPin] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const supportsPin = isOwner && (role === 'OWNER' || role === 'MANAGER');

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErr(null);
    setSaving(true);
    try {
      const res = await fetch('/api/v1/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          username: username.trim().toLowerCase(),
          fullName: fullName.trim(),
          role,
          password,
          approvalPin: supportsPin && pin.trim().length > 0 ? pin.trim() : null,
        }),
      });
      const body = (await res.json()) as {
        username?: string;
        error?: { message?: string };
      };
      if (!res.ok) {
        setErr(body.error?.message || 'Không tạo được tài khoản.');
        setSaving(false);
        return;
      }
      await onDone(`Đã tạo tài khoản @${body.username}.`);
    } catch {
      setErr('Lỗi kết nối máy chủ.');
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ backgroundColor: 'var(--color-overlay)' }}
      role="dialog"
      aria-modal="true"
    >
      <form
        onSubmit={submit}
        className="w-full max-w-md rounded-2xl border p-6 space-y-3"
        style={{
          backgroundColor: 'var(--color-surface-card)',
          borderColor: 'var(--color-border-strong)',
          boxShadow: 'var(--shadow-modal)',
        }}
      >
        <h2 className="text-[18px] font-bold">Thêm nhân sự mới</h2>
        {err && (
          <p className="text-[13px] font-medium" style={{ color: 'var(--color-status-danger-text)' }}>
            {err}
          </p>
        )}
        <input
          type="text"
          required
          minLength={3}
          placeholder="Tên đăng nhập (vd: linh.cashier)"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          className="w-full min-h-[42px] rounded-xl border px-3 text-[14px]"
          style={{ borderColor: 'var(--color-border-strong)' }}
        />
        <input
          type="text"
          required
          placeholder="Họ và tên"
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          className="w-full min-h-[42px] rounded-xl border px-3 text-[14px]"
          style={{ borderColor: 'var(--color-border-strong)' }}
        />
        <select
          value={role}
          onChange={(e) => setRole(e.target.value as UserRoleType)}
          className="w-full min-h-[42px] rounded-xl border px-3 text-[14px]"
          style={{ borderColor: 'var(--color-border-strong)' }}
        >
          {roles.map((r) => (
            <option key={r} value={r}>
              {ROLE_LABELS[r]}
            </option>
          ))}
        </select>
        <input
          type="password"
          required
          minLength={8}
          placeholder="Mật khẩu (>= 8 ký tự)"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="w-full min-h-[42px] rounded-xl border px-3 text-[14px]"
          style={{ borderColor: 'var(--color-border-strong)' }}
        />
        {supportsPin && (
          <input
            type="password"
            inputMode="numeric"
            maxLength={6}
            placeholder="Mã PIN 6 số (tùy chọn)"
            value={pin}
            onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
            className="w-full min-h-[42px] rounded-xl border px-3 text-[14px]"
            style={{ borderColor: 'var(--color-border-strong)' }}
          />
        )}
        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[42px] px-4 rounded-xl border text-[13px] font-semibold cursor-pointer"
          >
            Hủy
          </button>
          <button
            type="submit"
            disabled={saving}
            className="min-h-[42px] px-5 rounded-xl text-[13px] font-bold cursor-pointer"
            style={{
              backgroundColor: 'var(--color-brand-primary)',
              color: 'var(--color-brand-primary-fg)',
            }}
          >
            {saving ? 'Đang lưu...' : 'Tạo tài khoản'}
          </button>
        </div>
      </form>
    </div>
  );
}

function EditStaffModal({
  user,
  roles,
  onClose,
  onDone,
}: {
  user: UserPublicDto;
  roles: readonly UserRoleType[];
  onClose: () => void;
  onDone: (msg: string) => Promise<void>;
}) {
  const [fullName, setFullName] = useState(user.fullName);
  const [role, setRole] = useState<UserRoleType>(user.role);
  const [status, setStatus] = useState<UserStatusType>(user.status);
  const [password, setPassword] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErr(null);
    setSaving(true);
    try {
      const res = await fetch(`/api/v1/users/${user.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          fullName: fullName.trim(),
          role,
          status,
          ...(password.length > 0 ? { password } : {}),
        }),
      });
      const body = (await res.json()) as { error?: { message?: string } };
      if (!res.ok) {
        setErr(body.error?.message || 'Cập nhật thất bại.');
        setSaving(false);
        return;
      }
      await onDone(`Đã cập nhật tài khoản @${user.username}.`);
    } catch {
      setErr('Lỗi kết nối máy chủ.');
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ backgroundColor: 'var(--color-overlay)' }}
      role="dialog"
      aria-modal="true"
    >
      <form
        onSubmit={submit}
        className="w-full max-w-md rounded-2xl border p-6 space-y-3"
        style={{
          backgroundColor: 'var(--color-surface-card)',
          borderColor: 'var(--color-border-strong)',
          boxShadow: 'var(--shadow-modal)',
        }}
      >
        <h2 className="text-[18px] font-bold">Sửa nhân sự (@{user.username})</h2>
        {err && (
          <p className="text-[13px] font-medium" style={{ color: 'var(--color-status-danger-text)' }}>
            {err}
          </p>
        )}
        <input
          type="text"
          required
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          className="w-full min-h-[42px] rounded-xl border px-3 text-[14px]"
          style={{ borderColor: 'var(--color-border-strong)' }}
        />
        <select
          value={role}
          onChange={(e) => setRole(e.target.value as UserRoleType)}
          className="w-full min-h-[42px] rounded-xl border px-3 text-[14px]"
          style={{ borderColor: 'var(--color-border-strong)' }}
        >
          {roles.map((r) => (
            <option key={r} value={r}>
              {ROLE_LABELS[r]}
            </option>
          ))}
        </select>
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value as UserStatusType)}
          className="w-full min-h-[42px] rounded-xl border px-3 text-[14px]"
          style={{ borderColor: 'var(--color-border-strong)' }}
        >
          <option value="ACTIVE">{STATUS_LABELS.ACTIVE}</option>
          <option value="LOCKED">{STATUS_LABELS.LOCKED}</option>
        </select>
        <input
          type="password"
          minLength={8}
          placeholder="Đổi mật khẩu mới (để trống nếu giữ nguyên)"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="w-full min-h-[42px] rounded-xl border px-3 text-[14px]"
          style={{ borderColor: 'var(--color-border-strong)' }}
        />
        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[42px] px-4 rounded-xl border text-[13px] font-semibold cursor-pointer"
          >
            Hủy
          </button>
          <button
            type="submit"
            disabled={saving}
            className="min-h-[42px] px-5 rounded-xl text-[13px] font-bold cursor-pointer"
            style={{
              backgroundColor: 'var(--color-brand-primary)',
              color: 'var(--color-brand-primary-fg)',
            }}
          >
            {saving ? 'Đang lưu...' : 'Lưu thay đổi'}
          </button>
        </div>
      </form>
    </div>
  );
}

function SetPinModal({
  user,
  onClose,
  onDone,
}: {
  user: UserPublicDto;
  onClose: () => void;
  onDone: (msg: string) => Promise<void>;
}) {
  const [pin, setPin] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErr(null);
    setSaving(true);
    try {
      const res = await fetch(`/api/v1/users/${user.id}/pin`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ approvalPin: pin }),
      });
      const body = (await res.json()) as { error?: { message?: string } };
      if (!res.ok) {
        setErr(body.error?.message || 'Không cập nhật được PIN.');
        setSaving(false);
        return;
      }
      await onDone(`Đã đặt mã PIN 6 số cho ${user.fullName}.`);
    } catch {
      setErr('Lỗi kết nối máy chủ.');
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ backgroundColor: 'var(--color-overlay)' }}
      role="dialog"
      aria-modal="true"
    >
      <form
        onSubmit={submit}
        className="w-full max-w-sm rounded-2xl border p-6 space-y-3"
        style={{
          backgroundColor: 'var(--color-surface-card)',
          borderColor: 'var(--color-border-strong)',
          boxShadow: 'var(--shadow-modal)',
        }}
      >
        <h2 className="text-[18px] font-bold">Đặt mã PIN duyệt 6 số</h2>
        <p className="text-[13px]" style={{ color: 'var(--color-text-secondary)' }}>
          Nhân sự: <strong>{user.fullName}</strong> (@{user.username})
        </p>
        {err && (
          <p className="text-[13px] font-medium" style={{ color: 'var(--color-status-danger-text)' }}>
            {err}
          </p>
        )}
        <input
          type="password"
          inputMode="numeric"
          required
          maxLength={6}
          placeholder="Nhập đúng 6 chữ số"
          value={pin}
          onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
          className="w-full min-h-[46px] rounded-xl border px-3 text-[18px] text-center tracking-[0.3em] font-bold"
          style={{ borderColor: 'var(--color-border-strong)' }}
        />
        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[42px] px-4 rounded-xl border text-[13px] font-semibold cursor-pointer"
          >
            Hủy
          </button>
          <button
            type="submit"
            disabled={saving || pin.length !== 6}
            className="min-h-[42px] px-5 rounded-xl text-[13px] font-bold cursor-pointer disabled:opacity-50"
            style={{
              backgroundColor: 'var(--color-brand-primary)',
              color: 'var(--color-brand-primary-fg)',
            }}
          >
            {saving ? 'Đang lưu...' : 'Lưu mã PIN'}
          </button>
        </div>
      </form>
    </div>
  );
}
