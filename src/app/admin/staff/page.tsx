'use client';

import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { AdminShell } from '@/components/admin/admin-shell';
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

  return (
    <AdminShell currentUser={currentUser}>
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
              className="min-h-[44px] min-w-[160px] rounded-xl border px-3 text-[13px]"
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
              className="min-h-[44px] min-w-[160px] rounded-xl border px-3 text-[13px]"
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
              <thead className="hidden md:table-header-group">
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
                        className="grid grid-cols-2 gap-y-2 py-3 md:table-row md:py-0 border-b text-[13px]"
                        style={{ borderColor: 'var(--color-border-subtle)' }}
                      >
                        <td className="px-4 md:py-3 font-bold">{u.fullName}</td>
                        <td className="px-4 md:py-3 font-mono text-right md:text-left break-all">{u.username}</td>
                        <td className="px-4 md:py-3">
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
                        <td className="px-4 md:py-3 text-right md:text-left">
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
                        <td className="px-4 md:py-3 self-center">
                          <span className="md:hidden font-semibold">PIN duyệt: </span>
                          {u.role === 'OWNER' || u.role === 'MANAGER'
                            ? u.hasApprovalPin
                              ? 'Đã cài PIN'
                              : 'Chưa cài PIN'
                            : 'Không áp dụng'}
                        </td>
                        <td className="px-4 md:py-3">
                          <div className="flex justify-end gap-2">
                            {canPin && (
                              <button
                                type="button"
                                onClick={() => setPinUser(u)}
                                className="min-h-[44px] min-w-[44px] px-3 rounded-lg border text-[12px] font-semibold cursor-pointer"
                                style={{ borderColor: 'var(--color-border-strong)' }}
                              >
                                {u.hasApprovalPin ? 'Đổi PIN' : 'Đặt PIN'}
                              </button>
                            )}
                            {editable ? (
                              <button
                                type="button"
                                onClick={() => setEditingUser(u)}
                                className="min-h-[44px] min-w-[44px] px-3 rounded-lg border text-[12px] font-semibold cursor-pointer"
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
    </AdminShell>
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
  const savingRef = useRef(false);

  const supportsPin = isOwner && (role === 'OWNER' || role === 'MANAGER');

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (savingRef.current) return;
    savingRef.current = true;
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
      const body = (await res.json().catch(() => ({}))) as {
        username?: string;
        error?: { message?: string };
      };
      if (!res.ok) {
        setErr(body.error?.message || 'Không tạo được tài khoản.');
        return;
      }
      await onDone(`Đã tạo tài khoản @${body.username}.`);
    } catch {
      setErr('Lỗi kết nối máy chủ.');
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ backgroundColor: 'var(--color-overlay)' }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-staff-title"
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
        <h2 id="create-staff-title" className="text-[18px] font-bold">
          Thêm nhân sự mới
        </h2>
        {err && (
          <p role="alert" className="text-[13px] font-medium" style={{ color: 'var(--color-status-danger-text)' }}>
            {err}
          </p>
        )}
        <div className="space-y-1">
          <label htmlFor="staff-create-username" className="block text-[13px] font-semibold">
            Tên đăng nhập *
          </label>
          <input
            id="staff-create-username"
            type="text"
            required
            minLength={3}
            disabled={saving}
            placeholder="Tên đăng nhập (vd: linh.cashier)"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            className="w-full min-h-[44px] rounded-xl border px-3 text-[14px]"
            style={{ borderColor: 'var(--color-border-strong)' }}
          />
        </div>
        <div className="space-y-1">
          <label htmlFor="staff-create-fullname" className="block text-[13px] font-semibold">
            Họ và tên *
          </label>
          <input
            id="staff-create-fullname"
            type="text"
            required
            disabled={saving}
            placeholder="Họ và tên"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className="w-full min-h-[44px] rounded-xl border px-3 text-[14px]"
            style={{ borderColor: 'var(--color-border-strong)' }}
          />
        </div>
        <div className="space-y-1">
          <label htmlFor="staff-create-role" className="block text-[13px] font-semibold">
            Vai trò *
          </label>
          <select
            id="staff-create-role"
            disabled={saving}
            value={role}
            onChange={(e) => setRole(e.target.value as UserRoleType)}
            className="w-full min-h-[44px] rounded-xl border px-3 text-[14px]"
            style={{ borderColor: 'var(--color-border-strong)' }}
          >
            {roles.map((r) => (
              <option key={r} value={r}>
                {ROLE_LABELS[r]}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-1">
          <label htmlFor="staff-create-password" className="block text-[13px] font-semibold">
            Mật khẩu *
          </label>
          <input
            id="staff-create-password"
            type="password"
            required
            minLength={8}
            disabled={saving}
            placeholder="Mật khẩu (>= 8 ký tự)"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full min-h-[44px] rounded-xl border px-3 text-[14px]"
            style={{ borderColor: 'var(--color-border-strong)' }}
          />
        </div>
        {supportsPin && (
          <div className="space-y-1">
            <label htmlFor="staff-create-pin" className="block text-[13px] font-semibold">
              Mã PIN duyệt 6 số (tùy chọn)
            </label>
            <input
              id="staff-create-pin"
              type="password"
              inputMode="numeric"
              maxLength={6}
              disabled={saving}
              placeholder="Mã PIN 6 số (tùy chọn)"
              value={pin}
              onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
              className="w-full min-h-[44px] rounded-xl border px-3 text-[14px]"
              style={{ borderColor: 'var(--color-border-strong)' }}
            />
          </div>
        )}
        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            className="min-h-[44px] px-4 rounded-xl border text-[13px] font-semibold cursor-pointer disabled:opacity-40"
          >
            Hủy
          </button>
          <button
            type="submit"
            disabled={saving}
            className="min-h-[44px] px-5 rounded-xl text-[13px] font-bold cursor-pointer disabled:opacity-60"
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
  const savingRef = useRef(false);

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (savingRef.current) return;
    savingRef.current = true;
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
      const body = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
      if (!res.ok) {
        setErr(body.error?.message || 'Cập nhật thất bại.');
        return;
      }
      await onDone(`Đã cập nhật tài khoản @${user.username}.`);
    } catch {
      setErr('Lỗi kết nối máy chủ.');
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ backgroundColor: 'var(--color-overlay)' }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-staff-title"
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
        <h2 id="edit-staff-title" className="text-[18px] font-bold">
          Sửa nhân sự (@{user.username})
        </h2>
        {err && (
          <p role="alert" className="text-[13px] font-medium" style={{ color: 'var(--color-status-danger-text)' }}>
            {err}
          </p>
        )}
        <div className="space-y-1">
          <label htmlFor="staff-edit-fullname" className="block text-[13px] font-semibold">
            Họ và tên *
          </label>
          <input
            id="staff-edit-fullname"
            type="text"
            required
            disabled={saving}
            placeholder="Họ và tên"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className="w-full min-h-[44px] rounded-xl border px-3 text-[14px]"
            style={{ borderColor: 'var(--color-border-strong)' }}
          />
        </div>
        <div className="space-y-1">
          <label htmlFor="staff-edit-role" className="block text-[13px] font-semibold">
            Vai trò *
          </label>
          <select
            id="staff-edit-role"
            disabled={saving}
            value={role}
            onChange={(e) => setRole(e.target.value as UserRoleType)}
            className="w-full min-h-[44px] rounded-xl border px-3 text-[14px]"
            style={{ borderColor: 'var(--color-border-strong)' }}
          >
            {roles.map((r) => (
              <option key={r} value={r}>
                {ROLE_LABELS[r]}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-1">
          <label htmlFor="staff-edit-status" className="block text-[13px] font-semibold">
            Trạng thái *
          </label>
          <select
            id="staff-edit-status"
            disabled={saving}
            value={status}
            onChange={(e) => setStatus(e.target.value as UserStatusType)}
            className="w-full min-h-[44px] rounded-xl border px-3 text-[14px]"
            style={{ borderColor: 'var(--color-border-strong)' }}
          >
            <option value="ACTIVE">{STATUS_LABELS.ACTIVE}</option>
            <option value="LOCKED">{STATUS_LABELS.LOCKED}</option>
          </select>
        </div>
        <div className="space-y-1">
          <label htmlFor="staff-edit-password" className="block text-[13px] font-semibold">
            Mật khẩu mới (tùy chọn)
          </label>
          <input
            id="staff-edit-password"
            type="password"
            minLength={8}
            disabled={saving}
            placeholder="Đổi mật khẩu mới (để trống nếu giữ nguyên)"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full min-h-[44px] rounded-xl border px-3 text-[14px]"
            style={{ borderColor: 'var(--color-border-strong)' }}
          />
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            className="min-h-[44px] px-4 rounded-xl border text-[13px] font-semibold cursor-pointer disabled:opacity-40"
          >
            Hủy
          </button>
          <button
            type="submit"
            disabled={saving}
            className="min-h-[44px] px-5 rounded-xl text-[13px] font-bold cursor-pointer disabled:opacity-60"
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
  const savingRef = useRef(false);

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (savingRef.current) return;
    savingRef.current = true;
    setErr(null);
    setSaving(true);
    try {
      const res = await fetch(`/api/v1/users/${user.id}/pin`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ approvalPin: pin }),
      });
      const body = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
      if (!res.ok) {
        setErr(body.error?.message || 'Không cập nhật được PIN.');
        return;
      }
      await onDone(`Đã đặt mã PIN 6 số cho ${user.fullName}.`);
    } catch {
      setErr('Lỗi kết nối máy chủ.');
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ backgroundColor: 'var(--color-overlay)' }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="set-pin-title"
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
        <h2 id="set-pin-title" className="text-[18px] font-bold">
          Đặt mã PIN duyệt 6 số
        </h2>
        <p className="text-[13px]" style={{ color: 'var(--color-text-secondary)' }}>
          Nhân sự: <strong>{user.fullName}</strong> (@{user.username})
        </p>
        {err && (
          <p role="alert" className="text-[13px] font-medium" style={{ color: 'var(--color-status-danger-text)' }}>
            {err}
          </p>
        )}
        <div className="space-y-1">
          <label htmlFor="staff-set-pin" className="block text-[13px] font-semibold">
            Mã PIN duyệt 6 số *
          </label>
          <input
            id="staff-set-pin"
            type="password"
            inputMode="numeric"
            required
            maxLength={6}
            disabled={saving}
            placeholder="Nhập đúng 6 chữ số"
            value={pin}
            onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
            className="w-full min-h-[46px] rounded-xl border px-3 text-[18px] text-center tracking-[0.3em] font-bold"
            style={{ borderColor: 'var(--color-border-strong)' }}
          />
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            className="min-h-[44px] px-4 rounded-xl border text-[13px] font-semibold cursor-pointer disabled:opacity-40"
          >
            Hủy
          </button>
          <button
            type="submit"
            disabled={saving || pin.length !== 6}
            className="min-h-[44px] px-5 rounded-xl text-[13px] font-bold cursor-pointer disabled:opacity-50"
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
