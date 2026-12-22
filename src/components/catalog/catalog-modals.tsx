'use client';

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import type {
  CategoryInput,
  EditItemInput,
  ItemInput,
  ModifierDto,
  ModifierInput,
} from '@/modules/catalog/schemas';
import {
  CATEGORY_STATUS_LABELS,
  ITEM_STATUS_LABELS,
  MAX_VND,
  MODIFIER_STATUS_LABELS,
  formatVnd,
  mapCatalogError,
  parseVndInput,
  type ApiErrorBody,
  type CategoryDto,
  type CategoryStatus,
  type FlattenedItem,
  type ItemStatus,
  type ModifierStatus,
} from './catalog-utils';

function ModalFrame({
  title,
  saving,
  submitDisabled = false,
  onClose,
  onSubmit,
  submitLabel,
  children,
}: {
  title: string;
  saving: boolean;
  submitDisabled?: boolean;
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
        className="w-full sm:max-w-lg max-h-[90vh] flex flex-col rounded-t-2xl sm:rounded-2xl border overflow-hidden"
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
            disabled={saving || submitDisabled}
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

export function CategoryModal({
  editing,
  onClose,
  onUnauthorized,
  onSaved,
}: {
  editing: CategoryDto | null;
  onClose: () => void;
  onUnauthorized: () => void;
  onSaved: (message: string) => Promise<void>;
}) {
  const [name, setName] = useState(editing?.name ?? '');
  const [sortOrder, setSortOrder] = useState(String(editing?.sortOrder ?? 0));
  const [status, setStatus] = useState<CategoryStatus>(editing?.status ?? 'ACTIVE');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);

  const parsedSortPreview = parseVndInput(sortOrder);
  const sortOrderInvalid = sortOrder.trim().length > 0 && parsedSortPreview === null;

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (savingRef.current) return;
    setError(null);

    const trimmedName = name.trim();
    if (!trimmedName) {
      setError('Vui lòng nhập tên danh mục.');
      return;
    }
    const parsedOrder = parseVndInput(sortOrder);
    if (parsedOrder === null) {
      setError('Thứ tự hiển thị phải là số nguyên không âm (0 đến 2.147.483.647).');
      return;
    }

    let payload: CategoryInput | Partial<CategoryInput>;
    if (editing) {
      const diff: Partial<CategoryInput> = {};
      if (trimmedName !== editing.name) diff.name = trimmedName;
      if (parsedOrder !== editing.sortOrder) diff.sortOrder = parsedOrder;
      if (status !== editing.status) diff.status = status;
      if (Object.keys(diff).length === 0) {
        setError('Chưa có thay đổi nào để lưu.');
        return;
      }
      payload = diff;
    } else {
      payload = {
        name: trimmedName,
        sortOrder: parsedOrder,
        status,
      };
    }

    savingRef.current = true;
    setSaving(true);
    try {
      const endpoint = editing
        ? `/api/v1/catalog/categories/${editing.id}`
        : '/api/v1/catalog/categories';
      const res = await fetch(endpoint, {
        method: editing ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(payload),
      });
      const body = (await res.json().catch(() => null)) as ApiErrorBody | null;
      if (!res.ok) {
        const mapped = mapCatalogError(res.status, body, 'Không lưu được danh mục.');
        if (res.status === 401) {
          onUnauthorized();
          return;
        }
        setError(mapped.message);
        return;
      }
      await onSaved(
        editing
          ? `Đã cập nhật danh mục "${trimmedName}".`
          : `Đã thêm danh mục "${trimmedName}".`,
      );
    } catch {
      setError('Lỗi kết nối máy chủ. Vui lòng thử lưu lại.');
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  return (
    <ModalFrame
      title={editing ? 'Sửa danh mục' : 'Thêm danh mục mới'}
      saving={saving}
      onClose={onClose}
      onSubmit={(e) => void handleSubmit(e)}
      submitLabel={editing ? 'Lưu thay đổi' : 'Tạo danh mục'}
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

      <div>
        <label htmlFor="cat-name" className="block text-[13px] font-semibold mb-1">
          Tên danh mục *
        </label>
        <input
          id="cat-name"
          type="text"
          required
          autoFocus
          disabled={saving}
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="vd: Cà phê phin, Trà trái cây"
          className="w-full min-h-[44px] rounded-xl border px-3 text-[14px]"
          style={{
            backgroundColor: 'var(--color-bg-canvas)',
            borderColor: 'var(--color-border-strong)',
          }}
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label htmlFor="cat-sort" className="block text-[13px] font-semibold mb-1">
            Thứ tự hiển thị
          </label>
          <input
            id="cat-sort"
            type="text"
            inputMode="numeric"
            disabled={saving}
            value={sortOrder}
            onChange={(e) => setSortOrder(e.target.value)}
            className="w-full min-h-[44px] rounded-xl border px-3 text-[14px] tabular-nums"
            style={{
              backgroundColor: 'var(--color-bg-canvas)',
              borderColor: sortOrderInvalid
                ? 'var(--color-status-danger)'
                : 'var(--color-border-strong)',
            }}
          />
          {sortOrderInvalid && (
            <p
              className="mt-1 text-[12px] font-medium"
              style={{ color: 'var(--color-status-danger-text)' }}
            >
              Chỉ nhập số nguyên không âm.
            </p>
          )}
        </div>
        <div>
          <label htmlFor="cat-status" className="block text-[13px] font-semibold mb-1">
            Trạng thái
          </label>
          <select
            id="cat-status"
            disabled={saving}
            value={status}
            onChange={(e) => setStatus(e.target.value as CategoryStatus)}
            className="w-full min-h-[44px] rounded-xl border px-3 text-[14px]"
            style={{
              backgroundColor: 'var(--color-bg-canvas)',
              borderColor: 'var(--color-border-strong)',
            }}
          >
            <option value="ACTIVE">{CATEGORY_STATUS_LABELS.ACTIVE}</option>
            <option value="HIDDEN">{CATEGORY_STATUS_LABELS.HIDDEN}</option>
          </select>
        </div>
      </div>
    </ModalFrame>
  );
}

interface EditableSizeRow {
  localKey: string;
  id?: string;
  name: string;
  extraPrice: string;
  status: 'ACTIVE' | 'INACTIVE';
}

export function ItemModal({
  editing,
  categories,
  onClose,
  onUnauthorized,
  onReloadItem,
  onSaved,
}: {
  editing: FlattenedItem | null;
  categories: CategoryDto[];
  onClose: () => void;
  onUnauthorized: () => void;
  onReloadItem?: (id: string) => Promise<FlattenedItem | null>;
  onSaved: (message: string) => Promise<void>;
}) {
  const [baseItem, setBaseItem] = useState<FlattenedItem | null>(editing);
  const defaultCategoryId = baseItem?.categoryId ?? categories[0]?.id ?? '';
  const [code, setCode] = useState(baseItem?.code ?? '');
  const [name, setName] = useState(baseItem?.name ?? '');
  const [categoryId, setCategoryId] = useState(defaultCategoryId);
  const [basePrice, setBasePrice] = useState(baseItem ? String(baseItem.basePrice) : '');
  const [status, setStatus] = useState<ItemStatus>(baseItem?.status ?? 'AVAILABLE');
  const [sizes, setSizes] = useState<EditableSizeRow[]>(() =>
    baseItem
      ? baseItem.sizes.map((s) => ({
          localKey: s.id,
          id: s.id,
          name: s.name,
          extraPrice: String(s.extraPrice),
          status: s.status,
        }))
      : [],
  );
  const nextKeyRef = useRef(1);
  const [error, setError] = useState<string | null>(null);
  const [infoNotice, setInfoNotice] = useState<string | null>(null);
  const [priceConflict, setPriceConflict] = useState(false);
  const [reloading, setReloading] = useState(false);
  const [codeError, setCodeError] = useState(false);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const reloadingRef = useRef(false);

  const parsedBasePreview = parseVndInput(basePrice);
  const basePriceInvalid = basePrice.trim().length > 0 && parsedBasePreview === null;
  const activeSizes = sizes.filter((s) => s.status === 'ACTIVE');
  const inactiveSizes = sizes.filter((s) => s.status === 'INACTIVE');

  const addSizeRow = () => {
    const localKey = `new-${nextKeyRef.current}`;
    nextKeyRef.current += 1;
    setSizes((prev) => [
      ...prev,
      {
        localKey,
        name: '',
        extraPrice: '0',
        status: 'ACTIVE',
      },
    ]);
  };

  const updateSizeRow = (localKey: string, patch: Partial<EditableSizeRow>) => {
    setSizes((prev) =>
      prev.map((row) => (row.localKey === localKey ? { ...row, ...patch } : row)),
    );
  };

  const deactivateOrRemoveSize = (row: EditableSizeRow) => {
    if (row.id) {
      updateSizeRow(row.localKey, { status: 'INACTIVE' });
    } else {
      setSizes((prev) => prev.filter((item) => item.localKey !== row.localKey));
    }
  };

  const reactivateSize = (row: EditableSizeRow) => {
    // Keep the original id and explicitly set status back to ACTIVE.
    updateSizeRow(row.localKey, { status: 'ACTIVE' });
  };

  const handleReloadLatest = async () => {
    if (!baseItem || !onReloadItem || reloadingRef.current || savingRef.current) return;
    reloadingRef.current = true;
    setReloading(true);
    setInfoNotice(null);
    try {
      const fresh = await onReloadItem(baseItem.id);
      if (!fresh) {
        setError('Không tải được bản mới nhất của món. Vui lòng thử lại.');
        return;
      }
      setBaseItem(fresh);
      setCode(fresh.code);
      setName(fresh.name);
      setCategoryId(fresh.categoryId);
      setBasePrice(String(fresh.basePrice));
      setStatus(fresh.status);
      setSizes(
        fresh.sizes.map((s) => ({
          localKey: s.id,
          id: s.id,
          name: s.name,
          extraPrice: String(s.extraPrice),
          status: s.status,
        })),
      );
      setPriceConflict(false);
      setError(null);
      setCodeError(false);
      setInfoNotice('Đã tải bản mới nhất của món (bao gồm giá và kích cỡ mới). Vui lòng kiểm tra rồi sửa tiếp.');
    } catch {
      setError('Lỗi kết nối khi tải bản mới nhất. Vui lòng thử lại.');
    } finally {
      reloadingRef.current = false;
      setReloading(false);
    }
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (priceConflict || savingRef.current || reloadingRef.current) return;
    setError(null);
    setInfoNotice(null);
    setCodeError(false);

    const normalizedCode = code.trim().toUpperCase();
    if (!/^[A-Z0-9_-]+$/.test(normalizedCode)) {
      setCodeError(true);
      setError('Mã món chỉ gồm chữ Latin (A-Z), số, dấu gạch ngang (-) hoặc gạch dưới (_).');
      return;
    }
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError('Vui lòng nhập tên món.');
      return;
    }
    if (!categoryId) {
      setError('Vui lòng chọn danh mục cho món.');
      return;
    }
    const parsedBase = parseVndInput(basePrice);
    if (parsedBase === null) {
      setError('Giá gốc phải là số nguyên VND từ 0 đến 2.147.483.647.');
      return;
    }

    const seenNames = new Set<string>();
    const payloadSizes: {
      id?: string;
      name: string;
      extraPrice: number;
      status: 'ACTIVE' | 'INACTIVE';
    }[] = [];

    for (const row of sizes) {
      // Inactive existing sizes stay INACTIVE in DB when omitted or sent as INACTIVE;
      // send them explicitly so name/price edits or re-activations preserve original id.
      const trimmedSizeName = row.name.trim();
      if (!trimmedSizeName) {
        setError('Tên kích cỡ không được để trống.');
        return;
      }
      const lower = trimmedSizeName.toLowerCase();
      if (seenNames.has(lower)) {
        setError(`Tên kích cỡ "${trimmedSizeName}" bị trùng trong cùng món.`);
        return;
      }
      seenNames.add(lower);

      const parsedExtra = parseVndInput(row.extraPrice);
      if (parsedExtra === null) {
        setError(`Phụ thu của size "${trimmedSizeName}" phải là số nguyên VND ≥ 0 (không nhập số âm, thập phân hay ký tự chữ).`);
        return;
      }
      if (row.status === 'ACTIVE' && BigInt(parsedBase) + BigInt(parsedExtra) > BigInt(MAX_VND)) {
        setError(`Giá món cộng phụ thu size "${trimmedSizeName}" vượt giới hạn cho phép.`);
        return;
      }

      payloadSizes.push({
        ...(row.id ? { id: row.id } : {}),
        name: trimmedSizeName,
        extraPrice: parsedExtra,
        status: row.status,
      });
    }

    let payload: ItemInput | EditItemInput;
    if (baseItem) {
      const diff: EditItemInput = {};
      if (normalizedCode !== baseItem.code) diff.code = normalizedCode;
      if (trimmedName !== baseItem.name) diff.name = trimmedName;
      if (categoryId !== baseItem.categoryId) diff.categoryId = categoryId;
      if (parsedBase !== baseItem.basePrice) diff.basePrice = parsedBase;
      if (status !== baseItem.status) diff.status = status;

      const sizesChanged =
        payloadSizes.length !== baseItem.sizes.length ||
        payloadSizes.some((next, idx) => {
          const prev = baseItem.sizes[idx];
          return (
            !prev ||
            next.id !== prev.id ||
            next.name !== prev.name ||
            next.extraPrice !== prev.extraPrice ||
            next.status !== prev.status
          );
        });
      if (sizesChanged) {
        diff.sizes = payloadSizes;
      }

      if (Object.keys(diff).length === 0) {
        setError('Chưa có thay đổi nào để lưu.');
        return;
      }
      if (diff.basePrice !== undefined || diff.sizes !== undefined) {
        diff.priceVersion = baseItem.priceVersion;
      }
      payload = diff;
    } else {
      payload = {
        code: normalizedCode,
        name: trimmedName,
        categoryId,
        basePrice: parsedBase,
        status,
        sizes: payloadSizes,
      };
    }

    savingRef.current = true;
    setSaving(true);
    try {
      const endpoint = baseItem ? `/api/v1/catalog/items/${baseItem.id}` : '/api/v1/catalog/items';
      const res = await fetch(endpoint, {
        method: baseItem ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(payload),
      });
      const body = (await res.json().catch(() => null)) as ApiErrorBody | null;
      if (!res.ok) {
        const mapped = mapCatalogError(res.status, body, 'Không lưu được thông tin món.');
        if (res.status === 401) {
          onUnauthorized();
          return;
        }
        if (mapped.code === 'CODE_TAKEN') {
          setCodeError(true);
        }
        if (mapped.code === 'PRICE_VERSION_CONFLICT') {
          setPriceConflict(true);
        }
        setError(mapped.message);
        return;
      }
      await onSaved(
        baseItem ? `Đã cập nhật món "${trimmedName}" (${normalizedCode}).` : `Đã thêm món "${trimmedName}" (${normalizedCode}).`,
      );
    } catch {
      setError('Lỗi kết nối máy chủ. Vui lòng thử lưu lại.');
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  return (
    <ModalFrame
      title={baseItem ? `Sửa món (${baseItem.code})` : 'Thêm món mới'}
      saving={saving || reloading}
      submitDisabled={priceConflict}
      onClose={onClose}
      onSubmit={(e) => void handleSubmit(e)}
      submitLabel={baseItem ? 'Lưu thay đổi' : 'Tạo món'}
    >
      {error && (
        <div
          role="alert"
          className="rounded-xl border px-3.5 py-2.5 text-[13px] font-semibold space-y-2.5"
          style={{
            backgroundColor: 'var(--color-status-danger-subtle)',
            borderColor: 'var(--color-status-danger)',
            color: 'var(--color-status-danger-text)',
          }}
        >
          <p>{error}</p>
          {priceConflict && baseItem && onReloadItem && (
            <button
              type="button"
              disabled={reloading}
              onClick={() => void handleReloadLatest()}
              className="min-h-[44px] px-4 rounded-xl border text-[13px] font-bold cursor-pointer disabled:opacity-50"
              style={{
                backgroundColor: 'var(--color-surface-card)',
                borderColor: 'var(--color-status-danger)',
                color: 'var(--color-status-danger-text)',
              }}
            >
              {reloading ? 'Đang tải bản mới...' : 'Tải lại bản mới nhất'}
            </button>
          )}
        </div>
      )}

      {infoNotice && (
        <div
          role="status"
          className="rounded-xl border px-3.5 py-2.5 text-[13px] font-semibold"
          style={{
            backgroundColor: 'var(--color-status-success-subtle)',
            borderColor: 'var(--color-status-success)',
            color: 'var(--color-status-success-text)',
          }}
        >
          {infoNotice}
        </div>
      )}

      <div
        className="rounded-xl border px-3.5 py-2.5 text-[12px]"
        style={{
          backgroundColor: 'var(--color-surface-subtle)',
          borderColor: 'var(--color-border-subtle)',
          color: 'var(--color-text-secondary)',
        }}
      >
        Thay đổi tên hoặc giá chỉ áp dụng cho đơn mới, không làm thay đổi hóa đơn cũ (BR-08).
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label htmlFor="item-code" className="block text-[13px] font-semibold mb-1">
            Mã món *
          </label>
          <input
            id="item-code"
            type="text"
            required
            autoFocus={!baseItem}
            disabled={saving || reloading}
            value={code}
            onChange={(e) => {
              setCode(e.target.value.toUpperCase());
              if (codeError) setCodeError(false);
            }}
            placeholder="vd: CF01, TR04"
            className="w-full min-h-[44px] rounded-xl border px-3 text-[14px] font-mono uppercase"
            style={{
              backgroundColor: 'var(--color-bg-canvas)',
              borderColor: codeError ? 'var(--color-status-danger)' : 'var(--color-border-strong)',
            }}
          />
        </div>

        <div>
          <label htmlFor="item-category" className="block text-[13px] font-semibold mb-1">
            Danh mục *
          </label>
          <select
            id="item-category"
            required
            disabled={saving}
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            className="w-full min-h-[44px] rounded-xl border px-3 text-[14px]"
            style={{
              backgroundColor: 'var(--color-bg-canvas)',
              borderColor: 'var(--color-border-strong)',
            }}
          >
            {categories.length === 0 && <option value="">Chưa có danh mục</option>}
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
                {cat.status === 'HIDDEN' ? ' (Đang ẩn)' : ''}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div>
        <label htmlFor="item-name" className="block text-[13px] font-semibold mb-1">
          Tên món *
        </label>
        <input
          id="item-name"
          type="text"
          required
          autoFocus={Boolean(baseItem)}
          disabled={saving || reloading}
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="vd: Cà phê sữa đá"
          className="w-full min-h-[44px] rounded-xl border px-3 text-[14px]"
          style={{
            backgroundColor: 'var(--color-bg-canvas)',
            borderColor: 'var(--color-border-strong)',
          }}
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label htmlFor="item-price" className="block text-[13px] font-semibold mb-1">
            Giá gốc (VND) *
          </label>
          <input
            id="item-price"
            type="text"
            inputMode="numeric"
            required
            disabled={saving}
            value={basePrice}
            onChange={(e) => setBasePrice(e.target.value)}
            placeholder="vd: 35000"
            className="w-full min-h-[44px] rounded-xl border px-3 text-[14px] tabular-nums"
            style={{
              backgroundColor: 'var(--color-bg-canvas)',
              borderColor: basePriceInvalid
                ? 'var(--color-status-danger)'
                : 'var(--color-border-strong)',
            }}
          />
          <p
            className="mt-1 text-[12px] tabular-nums"
            style={{
              color: basePriceInvalid
                ? 'var(--color-status-danger-text)'
                : 'var(--color-text-secondary)',
            }}
          >
            {basePriceInvalid
              ? 'Giá không hợp lệ — chỉ nhập số nguyên VND ≥ 0.'
              : parsedBasePreview !== null
                ? `= ${formatVnd(parsedBasePreview)}`
                : 'Nhập số nguyên VND ≥ 0'}
          </p>
        </div>

        <div>
          <label htmlFor="item-status" className="block text-[13px] font-semibold mb-1">
            Trạng thái
          </label>
          <select
            id="item-status"
            disabled={saving}
            value={status}
            onChange={(e) => setStatus(e.target.value as ItemStatus)}
            className="w-full min-h-[44px] rounded-xl border px-3 text-[14px]"
            style={{
              backgroundColor: 'var(--color-bg-canvas)',
              borderColor: 'var(--color-border-strong)',
            }}
          >
            <option value="AVAILABLE">{ITEM_STATUS_LABELS.AVAILABLE}</option>
            <option value="OUT_OF_STOCK">{ITEM_STATUS_LABELS.OUT_OF_STOCK}</option>
            <option value="ARCHIVED">{ITEM_STATUS_LABELS.ARCHIVED} (Lưu trữ)</option>
          </select>
        </div>
      </div>

      <div
        className="rounded-xl border p-3.5 space-y-3"
        style={{
          backgroundColor: 'var(--color-bg-canvas)',
          borderColor: 'var(--color-border-subtle)',
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-[13px] font-bold">Kích cỡ (SizeOption)</p>
            <p className="text-[12px]" style={{ color: 'var(--color-text-secondary)' }}>
              Bỏ trống nếu món bán đồng giá (vd: bánh ngọt).
            </p>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={addSizeRow}
            className="min-h-[44px] px-3.5 rounded-xl border text-[13px] font-bold cursor-pointer disabled:opacity-50"
            style={{
              backgroundColor: 'var(--color-surface-card)',
              borderColor: 'var(--color-border-strong)',
            }}
          >
            + Thêm size
          </button>
        </div>

        {activeSizes.length === 0 ? (
          <p className="text-[12px]" style={{ color: 'var(--color-text-muted)' }}>
            Chưa có kích cỡ đang dùng.
          </p>
        ) : (
          <div className="space-y-2">
            {activeSizes.map((row) => {
              const extraNum = parseVndInput(row.extraPrice);
              const extraInvalid = row.extraPrice.trim().length > 0 && extraNum === null;
              return (
                <div
                  key={row.localKey}
                  className="rounded-xl border p-2.5 space-y-2"
                  style={{
                    backgroundColor: 'var(--color-surface-card)',
                    borderColor: 'var(--color-border-subtle)',
                  }}
                >
                  <div className="grid grid-cols-1 sm:grid-cols-[1fr_1fr_auto] gap-2 items-center">
                    <input
                      type="text"
                      required
                      disabled={saving}
                      aria-label="Tên kích cỡ"
                      value={row.name}
                      onChange={(e) => updateSizeRow(row.localKey, { name: e.target.value })}
                      placeholder="Tên size (vd: M, L)"
                      className="min-h-[44px] rounded-xl border px-3 text-[13px]"
                      style={{
                        backgroundColor: 'var(--color-bg-canvas)',
                        borderColor: 'var(--color-border-strong)',
                      }}
                    />
                    <input
                      type="text"
                      inputMode="numeric"
                      required
                      disabled={saving}
                      aria-label="Phụ thu kích cỡ"
                      value={row.extraPrice}
                      onChange={(e) =>
                        updateSizeRow(row.localKey, { extraPrice: e.target.value })
                      }
                      placeholder="Phụ thu (VND)"
                      className="min-h-[44px] rounded-xl border px-3 text-[13px] tabular-nums"
                      style={{
                        backgroundColor: 'var(--color-bg-canvas)',
                        borderColor: extraInvalid
                          ? 'var(--color-status-danger)'
                          : 'var(--color-border-strong)',
                      }}
                    />
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => deactivateOrRemoveSize(row)}
                      className="min-h-[44px] px-3 rounded-xl border text-[12px] font-semibold cursor-pointer disabled:opacity-50"
                      style={{
                        borderColor: 'var(--color-status-danger)',
                        color: 'var(--color-status-danger-text)',
                        backgroundColor: 'var(--color-status-danger-subtle)',
                      }}
                    >
                      {row.id ? 'Ngừng dùng' : 'Bỏ'}
                    </button>
                  </div>
                  {extraInvalid ? (
                    <p
                      className="text-[12px] font-medium"
                      style={{ color: 'var(--color-status-danger-text)' }}
                    >
                      Phụ thu không hợp lệ — chỉ nhập số nguyên VND ≥ 0.
                    </p>
                  ) : (
                    parsedBasePreview !== null &&
                    extraNum !== null && (
                      <p
                        className="text-[12px] tabular-nums"
                        style={{ color: 'var(--color-text-secondary)' }}
                      >
                        Phụ thu: +{formatVnd(extraNum)} · Giá bán:{' '}
                        {formatVnd(parsedBasePreview + extraNum)}
                      </p>
                    )
                  )}
                </div>
              );
            })}
          </div>
        )}

        {inactiveSizes.length > 0 && (
          <div
            className="pt-2 border-t space-y-2"
            style={{ borderColor: 'var(--color-border-subtle)' }}
          >
            <p className="text-[12px] font-bold" style={{ color: 'var(--color-text-secondary)' }}>
              Kích cỡ đã ngừng dùng (giữ nguyên mã để bảo toàn hóa đơn cũ)
            </p>
            {inactiveSizes.map((row) => (
              <div
                key={row.localKey}
                className="rounded-xl border px-3 py-2 flex flex-wrap items-center justify-between gap-2"
                style={{
                  backgroundColor: 'var(--color-surface-disabled)',
                  borderColor: 'var(--color-border-subtle)',
                }}
              >
                <div className="text-[13px]">
                  <span className="font-bold">{row.name}</span>
                  <span
                    className="ml-2 tabular-nums"
                    style={{ color: 'var(--color-text-secondary)' }}
                  >
                    +{formatVnd(parseVndInput(row.extraPrice || '0') ?? 0)}
                  </span>
                  <span
                    className="ml-2 rounded-full px-2 py-0.5 text-[11px] font-bold"
                    style={{
                      backgroundColor: 'var(--color-surface-card)',
                      color: 'var(--color-text-muted)',
                    }}
                  >
                    Ngừng dùng
                  </span>
                </div>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => reactivateSize(row)}
                  className="min-h-[44px] px-3 rounded-xl border text-[12px] font-bold cursor-pointer disabled:opacity-50"
                  style={{
                    backgroundColor: 'var(--color-status-success-subtle)',
                    borderColor: 'var(--color-status-success)',
                    color: 'var(--color-status-success-text)',
                  }}
                >
                  Mở lại
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </ModalFrame>
  );
}

export function ModifierModal({
  editing,
  onClose,
  onUnauthorized,
  onSaved,
}: {
  editing: ModifierDto | null;
  onClose: () => void;
  onUnauthorized: () => void;
  onSaved: (message: string) => Promise<void>;
}) {
  const [name, setName] = useState(editing?.name ?? '');
  const [price, setPrice] = useState(editing ? String(editing.price) : '0');
  const [status, setStatus] = useState<ModifierStatus>(editing?.status ?? 'AVAILABLE');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);

  const parsedPreview = parseVndInput(price);
  const priceInvalid = price.trim().length > 0 && parsedPreview === null;

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (savingRef.current) return;
    setError(null);

    const trimmedName = name.trim();
    if (!trimmedName) {
      setError('Vui lòng nhập tên topping.');
      return;
    }
    const parsedPrice = parseVndInput(price);
    if (parsedPrice === null) {
      setError('Giá topping phải là số nguyên VND từ 0 đến 2.147.483.647.');
      return;
    }

    let payload: ModifierInput | Partial<ModifierInput>;
    if (editing) {
      const diff: Partial<ModifierInput> = {};
      if (trimmedName !== editing.name) diff.name = trimmedName;
      if (parsedPrice !== editing.price) diff.price = parsedPrice;
      if (status !== editing.status) diff.status = status;
      if (Object.keys(diff).length === 0) {
        setError('Chưa có thay đổi nào để lưu.');
        return;
      }
      payload = diff;
    } else {
      payload = {
        name: trimmedName,
        price: parsedPrice,
        status,
      };
    }

    savingRef.current = true;
    setSaving(true);
    try {
      const endpoint = editing
        ? `/api/v1/catalog/modifiers/${editing.id}`
        : '/api/v1/catalog/modifiers';
      const res = await fetch(endpoint, {
        method: editing ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(payload),
      });
      const body = (await res.json().catch(() => null)) as ApiErrorBody | null;
      if (!res.ok) {
        const mapped = mapCatalogError(res.status, body, 'Không lưu được topping.');
        if (res.status === 401) {
          onUnauthorized();
          return;
        }
        setError(mapped.message);
        return;
      }
      await onSaved(
        editing
          ? `Đã cập nhật topping "${trimmedName}".`
          : `Đã thêm topping "${trimmedName}".`,
      );
    } catch {
      setError('Lỗi kết nối máy chủ. Vui lòng thử lưu lại.');
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  return (
    <ModalFrame
      title={editing ? 'Sửa topping' : 'Thêm topping mới'}
      saving={saving}
      onClose={onClose}
      onSubmit={(e) => void handleSubmit(e)}
      submitLabel={editing ? 'Lưu thay đổi' : 'Tạo topping'}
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

      <div
        className="rounded-xl border px-3.5 py-2.5 text-[12px]"
        style={{
          backgroundColor: 'var(--color-surface-subtle)',
          borderColor: 'var(--color-border-subtle)',
          color: 'var(--color-text-secondary)',
        }}
      >
        Thay đổi tên hoặc giá chỉ áp dụng cho đơn mới, không làm thay đổi hóa đơn cũ (BR-08).
      </div>

      <div>
        <label htmlFor="mod-name" className="block text-[13px] font-semibold mb-1">
          Tên topping *
        </label>
        <input
          id="mod-name"
          type="text"
          required
          autoFocus
          disabled={saving}
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="vd: Trân châu, Kem muối"
          className="w-full min-h-[44px] rounded-xl border px-3 text-[14px]"
          style={{
            backgroundColor: 'var(--color-bg-canvas)',
            borderColor: 'var(--color-border-strong)',
          }}
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label htmlFor="mod-price" className="block text-[13px] font-semibold mb-1">
            Giá thêm (VND) *
          </label>
          <input
            id="mod-price"
            type="text"
            inputMode="numeric"
            required
            disabled={saving}
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            placeholder="vd: 5000"
            className="w-full min-h-[44px] rounded-xl border px-3 text-[14px] tabular-nums"
            style={{
              backgroundColor: 'var(--color-bg-canvas)',
              borderColor: priceInvalid
                ? 'var(--color-status-danger)'
                : 'var(--color-border-strong)',
            }}
          />
          <p
            className="mt-1 text-[12px] tabular-nums"
            style={{
              color: priceInvalid
                ? 'var(--color-status-danger-text)'
                : 'var(--color-text-secondary)',
            }}
          >
            {priceInvalid
              ? 'Giá không hợp lệ — chỉ nhập số nguyên VND ≥ 0.'
              : parsedPreview !== null
                ? `= ${formatVnd(parsedPreview)}`
                : 'Nhập số nguyên VND ≥ 0'}
          </p>
        </div>

        <div>
          <label htmlFor="mod-status" className="block text-[13px] font-semibold mb-1">
            Trạng thái
          </label>
          <select
            id="mod-status"
            disabled={saving}
            value={status}
            onChange={(e) => setStatus(e.target.value as ModifierStatus)}
            className="w-full min-h-[44px] rounded-xl border px-3 text-[14px]"
            style={{
              backgroundColor: 'var(--color-bg-canvas)',
              borderColor: 'var(--color-border-strong)',
            }}
          >
            <option value="AVAILABLE">{MODIFIER_STATUS_LABELS.AVAILABLE}</option>
            <option value="OUT_OF_STOCK">{MODIFIER_STATUS_LABELS.OUT_OF_STOCK}</option>
          </select>
        </div>
      </div>
    </ModalFrame>
  );
}
