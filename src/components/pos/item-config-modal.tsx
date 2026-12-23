'use client';

import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { ProductImage } from '@/components/catalog/product-image';
import type { ItemDto, ModifierDto } from '@/modules/catalog/schemas';
import {
  MAX_LINE_QUANTITY,
  MAX_MODIFIERS_PER_LINE,
  MAX_NOTE_LENGTH,
  QUICK_NOTES,
  calculateProvisionalLineTotal,
  formatVnd,
  getActiveSizes,
  type PosDraftItem,
} from '@/modules/orders/pos-utils';
import { useModalFocus } from './use-modal-focus';

export function ItemConfigModal({
  item,
  modifiers,
  initialLine,
  onClose,
  onConfirm,
}: {
  item: ItemDto;
  modifiers: readonly ModifierDto[];
  initialLine?: PosDraftItem | null;
  onClose: () => void;
  onConfirm: (draft: Omit<PosDraftItem, 'draftLineId'>) => void;
}) {
  const activeSizes = useMemo(() => getActiveSizes(item), [item]);

  const [selectedSizeId, setSelectedSizeId] = useState<string | null>(() => {
    if (initialLine?.sizeOptionId && activeSizes.some((s) => s.id === initialLine.sizeOptionId)) {
      return initialLine.sizeOptionId;
    }
    return activeSizes[0]?.id ?? null;
  });

  const [selectedModIds, setSelectedModIds] = useState<string[]>(() =>
    initialLine ? initialLine.modifiers.map((m) => m.id) : [],
  );
  const [quantity, setQuantity] = useState<number>(initialLine?.quantity ?? 1);
  const [note, setNote] = useState<string>(initialLine?.note ?? '');
  const [error, setError] = useState<string | null>(null);
  const dialogRef = useRef<HTMLFormElement | null>(null);

  useModalFocus(dialogRef);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const selectedSize = activeSizes.find((s) => s.id === selectedSizeId) ?? null;

  const modById = useMemo(() => new Map(modifiers.map((m) => [m.id, m])), [modifiers]);

  const selectedModifiers = useMemo(
    () =>
      selectedModIds
        .map((id) => modById.get(id))
        .filter((m): m is ModifierDto => Boolean(m)),
    [modById, selectedModIds],
  );

  const unavailableSelectedMods = useMemo(
    () => selectedModifiers.filter((m) => m.status !== 'AVAILABLE'),
    [selectedModifiers],
  );

  const provisionalTotal = calculateProvisionalLineTotal({
    basePrice: item.basePrice,
    sizeExtraPrice: selectedSize?.extraPrice ?? 0,
    modifiers: selectedModifiers.map((m) => ({ id: m.id, name: m.name, price: m.price })),
    quantity,
  });

  const toggleModifier = (mod: ModifierDto) => {
    setError(null);
    if (selectedModIds.includes(mod.id)) {
      setSelectedModIds((prev) => prev.filter((id) => id !== mod.id));
      return;
    }
    if (mod.status !== 'AVAILABLE') return;
    if (selectedModIds.length >= MAX_MODIFIERS_PER_LINE) {
      setError(`Mỗi món chỉ chọn tối đa ${MAX_MODIFIERS_PER_LINE} topping.`);
      return;
    }
    setSelectedModIds((prev) => [...prev, mod.id]);
  };

  const appendQuickNote = (chip: string) => {
    setError(null);
    const trimmed = note.trim();
    if (!trimmed) {
      setNote(chip);
      return;
    }
    if (trimmed.toLowerCase().includes(chip.toLowerCase())) return;
    const next = `${trimmed}, ${chip}`;
    if (next.length <= MAX_NOTE_LENGTH) {
      setNote(next);
    }
  };

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    if (activeSizes.length > 0 && !selectedSize) {
      setError('Vui lòng chọn kích cỡ cho món này.');
      return;
    }
    if (unavailableSelectedMods.length > 0) {
      setError(
        `Topping đã hết hàng: ${unavailableSelectedMods.map((m) => m.name).join(', ')}. Vui lòng bỏ chọn.`,
      );
      return;
    }
    if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > MAX_LINE_QUANTITY) {
      setError(`Số lượng phải từ 1 đến ${MAX_LINE_QUANTITY}.`);
      return;
    }
    if (note.length > MAX_NOTE_LENGTH) {
      setError(`Ghi chú tối đa ${MAX_NOTE_LENGTH} ký tự.`);
      return;
    }

    onConfirm({
      menuItemId: item.id,
      code: item.code,
      name: item.name,
      basePrice: item.basePrice,
      sizeOptionId: selectedSize?.id ?? null,
      sizeName: selectedSize?.name ?? null,
      sizeExtraPrice: selectedSize?.extraPrice ?? 0,
      modifiers: selectedModifiers.map((m) => ({ id: m.id, name: m.name, price: m.price })),
      quantity,
      note: note.trim(),
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4"
      style={{ backgroundColor: 'var(--color-overlay)' }}
      role="dialog"
      aria-modal="true"
      aria-label={`Tùy chỉnh món ${item.name}`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <form
        ref={dialogRef}
        onSubmit={handleSubmit}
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
          <div className="flex items-center gap-3 min-w-0">
            <ProductImage
              src={item.imageUrl}
              alt={item.name}
              loading="eager"
              className="w-12 h-12 rounded-xl border border-[var(--color-border-subtle)]"
            />
            <div className="min-w-0">
              <h2 className="text-[18px] font-bold truncate">{item.name}</h2>
              <p className="text-[12px] tabular-nums" style={{ color: 'var(--color-text-secondary)' }}>
                <span className="font-mono">{item.code}</span> · Giá gốc {formatVnd(item.basePrice)}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng hộp thoại chọn món"
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl border text-[18px] font-bold cursor-pointer shrink-0"
            style={{ borderColor: 'var(--color-border-strong)' }}
          >
            ×
          </button>
        </div>

        <div className="p-5 space-y-5 overflow-y-auto flex-1">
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

          {/* Sizes */}
          {activeSizes.length > 0 && (
            <fieldset className="space-y-2">
              <legend className="text-[13px] font-bold">Chọn cỡ (bắt buộc)</legend>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {activeSizes.map((size) => {
                  const active = selectedSizeId === size.id;
                  return (
                    <button
                      key={size.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => {
                        setSelectedSizeId(size.id);
                        setError(null);
                      }}
                      className="min-h-[48px] px-3 py-2 rounded-xl border text-left cursor-pointer transition-colors"
                      style={
                        active
                          ? {
                              backgroundColor: 'var(--color-brand-accent-subtle)',
                              borderColor: 'var(--color-brand-accent)',
                              color: 'var(--color-brand-accent-text)',
                            }
                          : {
                              backgroundColor: 'var(--color-surface-card)',
                              borderColor: 'var(--color-border-strong)',
                            }
                      }
                    >
                      <div className="text-[14px] font-bold">Size {size.name}</div>
                      <div className="text-[12px] tabular-nums">
                        {size.extraPrice > 0 ? `+${formatVnd(size.extraPrice)}` : 'Mặc định'}
                      </div>
                    </button>
                  );
                })}
              </div>
            </fieldset>
          )}

          {/* Modifiers / Toppings */}
          {modifiers.length > 0 && (
            <fieldset className="space-y-2">
              <legend className="text-[13px] font-bold">Topping / Tùy chọn thêm</legend>
              <div className="flex flex-wrap gap-2">
                {modifiers.map((mod) => {
                  const selected = selectedModIds.includes(mod.id);
                  const outOfStock = mod.status !== 'AVAILABLE';
                  return (
                    <button
                      key={mod.id}
                      type="button"
                      disabled={outOfStock && !selected}
                      aria-pressed={selected}
                      onClick={() => toggleModifier(mod)}
                      className="min-h-[44px] px-3.5 py-2 rounded-xl border text-[13px] font-semibold cursor-pointer disabled:cursor-not-allowed transition-colors"
                      style={
                        outOfStock
                          ? {
                              backgroundColor: 'var(--color-surface-disabled)',
                              borderColor: selected
                                ? 'var(--color-status-danger)'
                                : 'var(--color-border-subtle)',
                              color: selected
                                ? 'var(--color-status-danger-text)'
                                : 'var(--color-text-muted)',
                            }
                          : selected
                            ? {
                                backgroundColor: 'var(--color-brand-accent-subtle)',
                                borderColor: 'var(--color-brand-accent)',
                                color: 'var(--color-brand-accent-text)',
                              }
                            : {
                                backgroundColor: 'var(--color-surface-card)',
                                borderColor: 'var(--color-border-strong)',
                              }
                      }
                    >
                      <span>{mod.name}</span>{' '}
                      <span className="tabular-nums">
                        {outOfStock
                          ? '(Hết)'
                          : mod.price > 0
                            ? `(+${formatVnd(mod.price)})`
                            : '(0 đ)'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </fieldset>
          )}

          {/* Quantity */}
          <div className="flex items-center justify-between gap-3">
            <span className="text-[13px] font-bold">Số lượng</span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={quantity <= 1}
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                aria-label="Giảm số lượng"
                className="min-h-[44px] min-w-[44px] rounded-xl border text-[18px] font-bold cursor-pointer disabled:opacity-40"
                style={{
                  backgroundColor: 'var(--color-surface-subtle)',
                  borderColor: 'var(--color-border-strong)',
                }}
              >
                −
              </button>
              <span
                className="min-w-[40px] text-center text-[16px] font-bold tabular-nums"
                aria-live="polite"
              >
                {quantity}
              </span>
              <button
                type="button"
                disabled={quantity >= MAX_LINE_QUANTITY}
                onClick={() => setQuantity((q) => Math.min(MAX_LINE_QUANTITY, q + 1))}
                aria-label="Tăng số lượng"
                className="min-h-[44px] min-w-[44px] rounded-xl border text-[18px] font-bold cursor-pointer disabled:opacity-40"
                style={{
                  backgroundColor: 'var(--color-surface-subtle)',
                  borderColor: 'var(--color-border-strong)',
                }}
              >
                +
              </button>
            </div>
          </div>

          {/* Note */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="pos-item-note" className="text-[13px] font-bold">
                Ghi chú pha chế (tùy chọn)
              </label>
              <span className="text-[12px] tabular-nums" style={{ color: 'var(--color-text-muted)' }}>
                {note.length}/{MAX_NOTE_LENGTH}
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              {QUICK_NOTES.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  onClick={() => appendQuickNote(chip)}
                  className="min-h-[44px] px-3 rounded-full border text-[12px] font-semibold cursor-pointer"
                  style={{
                    backgroundColor: 'var(--color-surface-subtle)',
                    borderColor: 'var(--color-border-subtle)',
                    color: 'var(--color-text-secondary)',
                  }}
                >
                  + {chip}
                </button>
              ))}
            </div>
            <textarea
              id="pos-item-note"
              rows={2}
              maxLength={MAX_NOTE_LENGTH}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Ví dụ: Ít ngọt, đá riêng, không trân châu..."
              className="w-full px-3.5 py-2.5 rounded-xl border text-[14px]"
              style={{
                backgroundColor: 'var(--color-bg-canvas)',
                borderColor: 'var(--color-border-strong)',
              }}
            />
          </div>
        </div>

        <div
          className="px-5 py-3.5 border-t flex items-center justify-end gap-2 shrink-0"
          style={{
            backgroundColor: 'var(--color-surface-subtle)',
            borderColor: 'var(--color-border-subtle)',
          }}
        >
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-4 rounded-xl border text-[14px] font-semibold cursor-pointer"
            style={{
              backgroundColor: 'var(--color-surface-card)',
              borderColor: 'var(--color-border-strong)',
            }}
          >
            Hủy
          </button>
          <button
            type="submit"
            disabled={unavailableSelectedMods.length > 0}
            className="min-h-[48px] px-5 rounded-xl text-[14px] font-bold tabular-nums cursor-pointer disabled:opacity-50"
            style={{
              backgroundColor: 'var(--color-brand-primary)',
              color: 'var(--color-brand-primary-fg)',
            }}
          >
            {initialLine ? 'Cập nhật' : 'Thêm vào đơn'} — {formatVnd(provisionalTotal)}
          </button>
        </div>
      </form>
    </div>
  );
}
