'use client';

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import type { AreaInput, FloorArea, TableInput } from '@/modules/floor/schemas';
import {
  mapFloorError,
  parseSortOrder,
  type EditableTableContext,
  type FloorApiErrorBody,
} from './floor-utils';

function FloorModalFrame({
  title,
  saving,
  onClose,
  onSubmit,
  submitLabel,
  children,
}: {
  title: string;
  saving: boolean;
  onClose: () => void;
  onSubmit: (e: FormEvent<HTMLFormElement>) => void;
  submitLabel: string;
  children: ReactNode;
}) {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !saving) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [saving, onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4"
      style={{ backgroundColor: 'var(--color-overlay)' }}
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={(e) => {
        if (e.target === e.currentTarget && !saving) {
          onClose();
        }
      }}
    >
      <form
        onSubmit={onSubmit}
        className="w-full sm:max-w-md max-h-[90vh] flex flex-col rounded-t-2xl sm:rounded-2xl border overflow-hidden"
        style={{
          backgroundColor: 'var(--color-surface-card)',
          borderColor: 'var(--color-border-strong)',
          boxShadow: 'var(--shadow-modal)',
        }}
      >
        <div
          className="px-5 py-4 border-b flex items-center justify-between gap-3 shrink-0"
          style={{ borderColor: 'var(--color-border-subtle)' }}
        >
          <h2 className="text-[18px] font-bold">{title}</h2>
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            aria-label="Đóng hộp thoại"
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl border text-[16px] font-bold cursor-pointer disabled:opacity-40"
            style={{ borderColor: 'var(--color-border-strong)' }}
          >
            ×
          </button>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto flex-1">{children}</div>

        <div
          className="px-5 py-3.5 border-t flex items-center justify-end gap-2 shrink-0"
          style={{
            backgroundColor: 'var(--color-surface-subtle)',
            borderColor: 'var(--color-border-subtle)',
          }}
        >
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            className="min-h-[44px] px-4 rounded-xl border text-[14px] font-semibold cursor-pointer disabled:opacity-40"
            style={{
              backgroundColor: 'var(--color-surface-card)',
              borderColor: 'var(--color-border-strong)',
            }}
          >
            Hủy
          </button>
          <button
            type="submit"
            disabled={saving}
            className="min-h-[44px] px-5 rounded-xl text-[14px] font-bold cursor-pointer disabled:opacity-60"
            style={{
              backgroundColor: 'var(--color-brand-primary)',
              color: 'var(--color-brand-primary-fg)',
            }}
          >
            {saving ? 'Đang lưu...' : submitLabel}
          </button>
        </div>
      </form>
    </div>
  );
}

export function AreaModal({
  editing,
  onClose,
  onUnauthorized,
  onForbidden,
  onConflictReload,
  onSaved,
}: {
  editing: FloorArea | null;
  onClose: () => void;
  onUnauthorized: () => void;
  onForbidden: () => void;
  onConflictReload: () => Promise<void>;
  onSaved: (message: string, savedAreaId?: string) => Promise<void>;
}) {
  const [name, setName] = useState(editing?.name ?? '');
  const [sortOrder, setSortOrder] = useState(String(editing?.sortOrder ?? 0));
  const [active, setActive] = useState(editing?.active ?? true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);

  const parsedSortPreview = parseSortOrder(sortOrder);
  const sortInvalid = sortOrder.trim().length > 0 && parsedSortPreview === null;
  const occupiedCount = editing
    ? editing.tables.filter((t) => t.status === 'OCCUPIED').length
    : 0;

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (savingRef.current) return;
    setError(null);

    const trimmedName = name.trim();
    if (!trimmedName) {
      setError('Vui lòng nhập tên khu vực.');
      return;
    }
    const parsedOrder = parseSortOrder(sortOrder);
    if (parsedOrder === null) {
      setError('Thứ tự hiển thị phải là số nguyên không âm (0 đến 2.147.483.647).');
      return;
    }

    let payload: AreaInput | Partial<AreaInput>;
    if (editing) {
      const diff: Partial<AreaInput> = {};
      if (trimmedName !== editing.name) diff.name = trimmedName;
      if (parsedOrder !== editing.sortOrder) diff.sortOrder = parsedOrder;
      if (active !== editing.active) diff.active = active;
      if (Object.keys(diff).length === 0) {
        setError('Chưa có thay đổi nào để lưu.');
        return;
      }
      payload = diff;
    } else {
      payload = {
        name: trimmedName,
        sortOrder: parsedOrder,
        active,
      };
    }

    savingRef.current = true;
    setSaving(true);
    try {
      const endpoint = editing ? `/api/v1/areas/${editing.id}` : '/api/v1/areas';
      const res = await fetch(endpoint, {
        method: editing ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(payload),
      });
      const body = (await res.json().catch(() => null)) as
        | (FloorApiErrorBody & { id?: string })
        | null;
      if (!res.ok) {
        const mapped = mapFloorError(res.status, body, 'Không lưu được khu vực.');
        if (res.status === 401) {
          setName('');
          setSortOrder('');
          setError(null);
          onUnauthorized();
          return;
        }
        if (res.status === 403) {
          setName('');
          setSortOrder('');
          setError(null);
          onForbidden();
          return;
        }
        setError(mapped.message);
        if (mapped.shouldReload) {
          await onConflictReload();
        }
        return;
      }
      await onSaved(
        editing
          ? `Đã cập nhật khu vực "${trimmedName}".`
          : `Đã thêm khu vực "${trimmedName}".`,
        body?.id ?? editing?.id,
      );
    } catch {
      setError('Lỗi kết nối máy chủ. Dữ liệu bạn nhập vẫn được giữ nguyên — vui lòng thử lưu lại.');
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  return (
    <FloorModalFrame
      title={editing ? `Sửa khu vực (${editing.name})` : 'Thêm khu vực mới'}
      saving={saving}
      onClose={onClose}
      onSubmit={(e) => void handleSubmit(e)}
      submitLabel={editing ? 'Lưu thay đổi' : 'Tạo khu vực'}
    >
      {error && (
        <div
          role="alert"
          className="rounded-xl border px-3.5 py-2.5 text-[13px] font-semibold"
          style={{
            backgroundColor: 'var(--color-status-danger-subtle)',
            borderColor: 'var(--color-status-danger)',
            color: 'var(--color-status-danger-text)',
          }}
        >
          {error}
        </div>
      )}

      {occupiedCount > 0 && (
        <div
          className="rounded-xl border px-3.5 py-2.5 text-[12px] font-medium"
          style={{
            backgroundColor: 'var(--color-status-warning-subtle)',
            borderColor: 'var(--color-status-warning)',
            color: 'var(--color-status-warning-text)',
          }}
        >
          Khu vực này hiện có {occupiedCount} bàn đang phục vụ khách — không thể tạm ngưng cho tới
          khi các bàn trống.
        </div>
      )}

      <div>
        <label htmlFor="area-name" className="block text-[13px] font-semibold mb-1">
          Tên khu vực *
        </label>
        <input
          id="area-name"
          type="text"
          required
          autoFocus
          disabled={saving}
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="vd: Tầng 1, Sân vườn, Tầng 2"
          className="w-full min-h-[44px] rounded-xl border px-3 text-[14px]"
          style={{
            backgroundColor: 'var(--color-bg-canvas)',
            borderColor: 'var(--color-border-strong)',
          }}
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label htmlFor="area-sort" className="block text-[13px] font-semibold mb-1">
            Thứ tự hiển thị *
          </label>
          <input
            id="area-sort"
            type="text"
            inputMode="numeric"
            required
            disabled={saving}
            value={sortOrder}
            onChange={(e) => setSortOrder(e.target.value)}
            className="w-full min-h-[44px] rounded-xl border px-3 text-[14px] tabular-nums"
            style={{
              backgroundColor: 'var(--color-bg-canvas)',
              borderColor: sortInvalid
                ? 'var(--color-status-danger)'
                : 'var(--color-border-strong)',
            }}
          />
          {sortInvalid && (
            <p
              className="mt-1 text-[12px] font-medium"
              style={{ color: 'var(--color-status-danger-text)' }}
            >
              Chỉ nhập số nguyên không âm.
            </p>
          )}
        </div>

        <div>
          <label htmlFor="area-active" className="block text-[13px] font-semibold mb-1">
            Trạng thái
          </label>
          <select
            id="area-active"
            disabled={saving}
            value={active ? 'active' : 'inactive'}
            onChange={(e) => setActive(e.target.value === 'active')}
            className="w-full min-h-[44px] rounded-xl border px-3 text-[14px]"
            style={{
              backgroundColor: 'var(--color-bg-canvas)',
              borderColor: 'var(--color-border-strong)',
            }}
          >
            <option value="active">Đang dùng</option>
            <option value="inactive">Tạm ngưng</option>
          </select>
        </div>
      </div>

      {!active && (
        <p className="text-[12px]" style={{ color: 'var(--color-text-secondary)' }}>
          Khi tạm ngưng khu vực, toàn bộ bàn trong khu sẽ ẩn khỏi sơ đồ bán hàng nhưng vẫn giữ cờ
          bật/tắt riêng của từng bàn (DEC-023).
        </p>
      )}
    </FloorModalFrame>
  );
}

export function TableModal({
  editing,
  areas,
  defaultAreaId,
  onClose,
  onUnauthorized,
  onForbidden,
  onConflictReload,
  onSaved,
}: {
  editing: EditableTableContext | null;
  areas: FloorArea[];
  defaultAreaId: string;
  onClose: () => void;
  onUnauthorized: () => void;
  onForbidden: () => void;
  onConflictReload: () => Promise<void>;
  onSaved: (message: string, targetAreaId: string) => Promise<void>;
}) {
  const initialAreaId = editing?.areaId ?? defaultAreaId ?? areas[0]?.id ?? '';
  const [name, setName] = useState(editing?.table.name ?? '');
  const [areaId, setAreaId] = useState(initialAreaId);
  const [sortOrder, setSortOrder] = useState(String(editing?.table.sortOrder ?? 0));
  const [active, setActive] = useState(editing?.table.active ?? true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);

  const parsedSortPreview = parseSortOrder(sortOrder);
  const sortInvalid = sortOrder.trim().length > 0 && parsedSortPreview === null;
  const isOccupied = editing?.table.status === 'OCCUPIED';

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (savingRef.current) return;
    setError(null);

    const trimmedName = name.trim();
    if (!trimmedName) {
      setError('Vui lòng nhập tên bàn.');
      return;
    }
    if (!areaId) {
      setError('Vui lòng chọn khu vực cho bàn.');
      return;
    }
    const parsedOrder = parseSortOrder(sortOrder);
    if (parsedOrder === null) {
      setError('Thứ tự hiển thị phải là số nguyên không âm (0 đến 2.147.483.647).');
      return;
    }

    let payload: TableInput | Partial<TableInput>;
    if (editing) {
      const diff: Partial<TableInput> = {};
      if (trimmedName !== editing.table.name) diff.name = trimmedName;
      if (areaId !== editing.areaId) diff.areaId = areaId;
      if (parsedOrder !== editing.table.sortOrder) diff.sortOrder = parsedOrder;
      if (active !== editing.table.active) diff.active = active;
      if (Object.keys(diff).length === 0) {
        setError('Chưa có thay đổi nào để lưu.');
        return;
      }
      payload = diff;
    } else {
      payload = {
        name: trimmedName,
        areaId,
        sortOrder: parsedOrder,
        active,
      };
    }

    savingRef.current = true;
    setSaving(true);
    try {
      const endpoint = editing ? `/api/v1/tables/${editing.table.id}` : '/api/v1/tables';
      const res = await fetch(endpoint, {
        method: editing ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(payload),
      });
      const body = (await res.json().catch(() => null)) as FloorApiErrorBody | null;
      if (!res.ok) {
        const mapped = mapFloorError(res.status, body, 'Không lưu được thông tin bàn.');
        if (res.status === 401) {
          setName('');
          setAreaId('');
          setSortOrder('');
          setError(null);
          onUnauthorized();
          return;
        }
        if (res.status === 403) {
          setName('');
          setAreaId('');
          setSortOrder('');
          setError(null);
          onForbidden();
          return;
        }
        setError(mapped.message);
        if (mapped.shouldReload) {
          await onConflictReload();
        }
        return;
      }
      await onSaved(
        editing ? `Đã cập nhật bàn "${trimmedName}".` : `Đã thêm bàn "${trimmedName}".`,
        areaId,
      );
    } catch {
      setError('Lỗi kết nối máy chủ. Dữ liệu bạn nhập vẫn được giữ nguyên — vui lòng thử lưu lại.');
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  return (
    <FloorModalFrame
      title={editing ? `Sửa bàn (${editing.table.name})` : 'Thêm bàn mới'}
      saving={saving}
      onClose={onClose}
      onSubmit={(e) => void handleSubmit(e)}
      submitLabel={editing ? 'Lưu thay đổi' : 'Tạo bàn'}
    >
      {error && (
        <div
          role="alert"
          className="rounded-xl border px-3.5 py-2.5 text-[13px] font-semibold"
          style={{
            backgroundColor: 'var(--color-status-danger-subtle)',
            borderColor: 'var(--color-status-danger)',
            color: 'var(--color-status-danger-text)',
          }}
        >
          {error}
        </div>
      )}

      {isOccupied && (
        <div
          className="rounded-xl border px-3.5 py-2.5 text-[12px] font-medium"
          style={{
            backgroundColor: 'var(--color-status-warning-subtle)',
            borderColor: 'var(--color-status-warning)',
            color: 'var(--color-status-warning-text)',
          }}
        >
          Bàn đang phục vụ khách — không thể tạm ngưng hoặc chuyển sang khu vực khác.
        </div>
      )}

      <div>
        <label htmlFor="table-name" className="block text-[13px] font-semibold mb-1">
          Tên bàn *
        </label>
        <input
          id="table-name"
          type="text"
          required
          autoFocus
          disabled={saving}
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="vd: B01, B21"
          className="w-full min-h-[44px] rounded-xl border px-3 text-[14px]"
          style={{
            backgroundColor: 'var(--color-bg-canvas)',
            borderColor: 'var(--color-border-strong)',
          }}
        />
      </div>

      <div>
        <label htmlFor="table-area" className="block text-[13px] font-semibold mb-1">
          Khu vực *
        </label>
        <select
          id="table-area"
          required
          disabled={saving}
          value={areaId}
          onChange={(e) => setAreaId(e.target.value)}
          className="w-full min-h-[44px] rounded-xl border px-3 text-[14px]"
          style={{
            backgroundColor: 'var(--color-bg-canvas)',
            borderColor: 'var(--color-border-strong)',
          }}
        >
          {areas.length === 0 && <option value="">Chưa có khu vực</option>}
          {areas.map((area) => (
            <option key={area.id} value={area.id}>
              {area.name}
              {!area.active ? ' (Tạm ngưng)' : ''}
            </option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label htmlFor="table-sort" className="block text-[13px] font-semibold mb-1">
            Thứ tự hiển thị *
          </label>
          <input
            id="table-sort"
            type="text"
            inputMode="numeric"
            required
            disabled={saving}
            value={sortOrder}
            onChange={(e) => setSortOrder(e.target.value)}
            className="w-full min-h-[44px] rounded-xl border px-3 text-[14px] tabular-nums"
            style={{
              backgroundColor: 'var(--color-bg-canvas)',
              borderColor: sortInvalid
                ? 'var(--color-status-danger)'
                : 'var(--color-border-strong)',
            }}
          />
          {sortInvalid && (
            <p
              className="mt-1 text-[12px] font-medium"
              style={{ color: 'var(--color-status-danger-text)' }}
            >
              Chỉ nhập số nguyên không âm.
            </p>
          )}
        </div>

        <div>
          <label htmlFor="table-active" className="block text-[13px] font-semibold mb-1">
            Trạng thái hoạt động
          </label>
          <select
            id="table-active"
            disabled={saving}
            value={active ? 'active' : 'inactive'}
            onChange={(e) => setActive(e.target.value === 'active')}
            className="w-full min-h-[44px] rounded-xl border px-3 text-[14px]"
            style={{
              backgroundColor: 'var(--color-bg-canvas)',
              borderColor: 'var(--color-border-strong)',
            }}
          >
            <option value="active">Đang dùng</option>
            <option value="inactive">Tạm ngưng</option>
          </select>
        </div>
      </div>
    </FloorModalFrame>
  );
}
