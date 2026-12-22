'use client';

import { useEffect, useRef, useState } from 'react';
import type { FloorDto, FloorTable } from '@/modules/floor/schemas';
import { formatVnd } from '@/modules/orders/pos-utils';
import { useModalFocus } from './use-modal-focus';

export function TablePickerModal({
  floor,
  selectedTableId,
  onSelectEmptyTable,
  onOpenOccupiedOrder,
  onClose,
}: {
  floor: FloorDto;
  selectedTableId: string | null;
  onSelectEmptyTable: (table: FloorTable) => void;
  onOpenOccupiedOrder: (orderId: string) => void;
  onClose: () => void;
}) {
  const [tab, setTab] = useState<'EMPTY' | 'OCCUPIED'>('EMPTY');
  const dialogRef = useRef<HTMLDivElement | null>(null);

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

  const areasWithFiltered = floor.areas
    .filter((a) => a.active)
    .map((area) => ({
      ...area,
      tables: area.tables.filter((t) => t.active && t.status === tab),
    }))
    .filter((area) => area.tables.length > 0);

  const emptyCount = floor.areas.reduce(
    (sum, a) => sum + (a.active ? a.tables.filter((t) => t.active && t.status === 'EMPTY').length : 0),
    0,
  );
  const occupiedCount = floor.areas.reduce(
    (sum, a) =>
      sum + (a.active ? a.tables.filter((t) => t.active && t.status === 'OCCUPIED').length : 0),
    0,
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4"
      style={{ backgroundColor: 'var(--color-overlay)' }}
      role="dialog"
      aria-modal="true"
      aria-label="Chọn bàn phục vụ"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        className="w-full sm:max-w-lg max-h-[88vh] flex flex-col rounded-t-2xl sm:rounded-2xl border overflow-hidden"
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
          <h2 className="text-[18px] font-bold">Chọn bàn phục vụ</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng hộp thoại chọn bàn"
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl border text-[18px] font-bold cursor-pointer"
            style={{ borderColor: 'var(--color-border-strong)' }}
          >
            ×
          </button>
        </div>

        <div
          className="px-5 pt-3 pb-2 border-b flex gap-2 shrink-0"
          style={{ borderColor: 'var(--color-border-subtle)' }}
          role="tablist"
        >
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'EMPTY'}
            onClick={() => setTab('EMPTY')}
            className="flex-1 min-h-[44px] px-3 rounded-xl text-[13px] font-bold cursor-pointer"
            style={
              tab === 'EMPTY'
                ? {
                    backgroundColor: 'var(--color-brand-primary)',
                    color: 'var(--color-brand-primary-fg)',
                  }
                : {
                    backgroundColor: 'var(--color-surface-subtle)',
                    color: 'var(--color-text-secondary)',
                  }
            }
          >
            Bàn trống ({emptyCount})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'OCCUPIED'}
            onClick={() => setTab('OCCUPIED')}
            className="flex-1 min-h-[44px] px-3 rounded-xl text-[13px] font-bold cursor-pointer"
            style={
              tab === 'OCCUPIED'
                ? {
                    backgroundColor: 'var(--color-brand-primary)',
                    color: 'var(--color-brand-primary-fg)',
                  }
                : {
                    backgroundColor: 'var(--color-surface-subtle)',
                    color: 'var(--color-text-secondary)',
                  }
            }
          >
            Đang có khách ({occupiedCount})
          </button>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto flex-1">
          {tab === 'EMPTY' && (
            <p className="text-[12px]" style={{ color: 'var(--color-text-secondary)' }}>
              Đơn mới tại bàn (cả trả sau lẫn trả trước) chỉ chọn bàn đang trống.
            </p>
          )}
          {tab === 'OCCUPIED' && (
            <p className="text-[12px]" style={{ color: 'var(--color-text-secondary)' }}>
              Chạm bàn có khách để mở đơn hiện tại (gọi thêm món hoặc thu tiền).
            </p>
          )}

          {areasWithFiltered.length === 0 ? (
            <p className="py-8 text-center text-[14px]" style={{ color: 'var(--color-text-muted)' }}>
              {tab === 'EMPTY'
                ? 'Hiện không còn bàn trống nào.'
                : 'Hiện chưa có bàn nào đang phục vụ.'}
            </p>
          ) : (
            areasWithFiltered.map((area) => (
              <div key={area.id} className="space-y-2">
                <h3 className="text-[13px] font-bold" style={{ color: 'var(--color-text-secondary)' }}>
                  {area.name}
                </h3>
                <div className="grid grid-cols-3 gap-2">
                  {area.tables.map((table) => {
                    if (table.status === 'EMPTY') {
                      const isSelected = table.id === selectedTableId;
                      return (
                        <button
                          key={table.id}
                          type="button"
                          onClick={() => onSelectEmptyTable(table)}
                          className="min-h-[52px] px-3 py-2 rounded-xl border text-left cursor-pointer"
                          style={
                            isSelected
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
                          <div className="text-[15px] font-bold">{table.name}</div>
                          <div
                            className="text-[11px] font-semibold"
                            style={{ color: 'var(--color-status-success-text)' }}
                          >
                            Trống
                          </div>
                        </button>
                      );
                    }
                    return (
                      <button
                        key={table.id}
                        type="button"
                        onClick={() => onOpenOccupiedOrder(table.order.id)}
                        className="min-h-[56px] px-3 py-2 rounded-xl border text-left cursor-pointer"
                        style={{
                          backgroundColor: 'var(--color-brand-accent-subtle)',
                          borderColor: 'var(--color-status-warning)',
                        }}
                      >
                        <div className="text-[15px] font-bold">{table.name}</div>
                        <div className="text-[12px] font-bold tabular-nums">
                          {formatVnd(table.order.total)}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
