'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  FloorFetchTimeoutError,
  fetchFloorJsonWithTimeout,
} from '@/components/floor/floor-utils';
import {
  QUICK_SHIFT_AMOUNTS,
  formatDateTimeVn,
  formatSignedVnd,
  formatVnd,
  mapPosError,
  parseVndDigits,
  type PosApiErrorBody,
} from '@/modules/orders/pos-utils';
import type { CurrentShiftDto } from '@/modules/shifts/schemas';
import { useModalFocus } from './use-modal-focus';

const WRITE_TIMEOUT_MS = 15000;

export function OpenShiftModal({
  pendingExplanation,
  onClose,
  onOpened,
  onShiftReloadRequired,
  onUnauthorized,
  onForbidden,
}: {
  pendingExplanation: CurrentShiftDto['pendingExplanation'];
  onClose: () => void;
  onOpened: (nextShift: CurrentShiftDto) => void;
  onShiftReloadRequired: () => Promise<void>;
  onUnauthorized: () => void;
  onForbidden: () => void;
}) {
  const [cashRaw, setCashRaw] = useState('0');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [uncertain, setUncertain] = useState(false);

  const pendingKeyRef = useRef<string | null>(null);
  const pendingAmountRef = useRef<number | null>(null);
  const dialogRef = useRef<HTMLFormElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useModalFocus(dialogRef, { initialFocusRef: inputRef });

  useEffect(() => {
    inputRef.current?.select();
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !submitting) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, submitting]);

  const parsedCash = parseVndDigits(cashRaw);

  const submitOpenShift = async (openingCash: number, idempotencyKey: string) => {
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetchFloorJsonWithTimeout<CurrentShiftDto & PosApiErrorBody>(
        '/api/v1/shifts/open',
        {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ idempotencyKey, openingCash }),
        },
        WRITE_TIMEOUT_MS,
      );

      if (!res.ok) {
        if (res.status === 401) {
          onUnauthorized();
          return;
        }
        if (res.status === 403) {
          onForbidden();
          return;
        }
        const mapped = mapPosError(res.status, res.data, 'Không thể mở ca làm việc.');
        if (res.status >= 500) {
          setUncertain(true);
          setError('Máy chủ gặp lỗi khi mở ca — bấm Thử lại để gửi cùng khóa, tránh mở trùng.');
          return;
        }
        // 4xx definite rejection: clear pending key so user can adjust
        pendingKeyRef.current = null;
        pendingAmountRef.current = null;
        setUncertain(false);
        setError(mapped.message);
        if (mapped.code === 'SHIFT_ALREADY_OPEN' || mapped.code === 'EXPLANATION_REQUIRED') {
          await onShiftReloadRequired();
        }
        return;
      }

      if (!res.data || !res.data.shift) {
        setUncertain(true);
        setError('Phản hồi mở ca không đầy đủ. Vui lòng bấm Thử lại hoặc kiểm tra trạng thái ca.');
        return;
      }

      pendingKeyRef.current = null;
      pendingAmountRef.current = null;
      setUncertain(false);
      onOpened(res.data);
    } catch (err) {
      setUncertain(true);
      if (err instanceof FloorFetchTimeoutError) {
        setError(
          'Quá thời gian chờ phản hồi mở ca. Dữ liệu và khóa gửi đã được giữ nguyên — bấm Thử lại để xác nhận.',
        );
      } else {
        setError(
          'Mất kết nối máy chủ khi mở ca. Dữ liệu và khóa gửi đã được giữ nguyên — kiểm tra mạng rồi bấm Thử lại.',
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (submitting) return;

    if (uncertain && pendingKeyRef.current && pendingAmountRef.current !== null) {
      await submitOpenShift(pendingAmountRef.current, pendingKeyRef.current);
      return;
    }

    if (parsedCash === null) {
      setError('Vui lòng nhập tiền đầu két hợp lệ (số nguyên VND ≥ 0).');
      return;
    }

    const key = crypto.randomUUID();
    pendingKeyRef.current = key;
    pendingAmountRef.current = parsedCash;
    await submitOpenShift(parsedCash, key);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4"
      style={{ backgroundColor: 'var(--color-overlay)' }}
      role="dialog"
      aria-modal="true"
      aria-label="Mở ca làm việc"
    >
      <form
        ref={dialogRef}
        onSubmit={(e) => void handleSubmit(e)}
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
          <h2 className="text-[18px] font-bold">Mở ca làm việc</h2>
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            aria-label="Đóng hộp thoại mở ca"
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl border text-[18px] font-bold cursor-pointer disabled:opacity-40"
            style={{ borderColor: 'var(--color-border-strong)' }}
          >
            ×
          </button>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto flex-1">
          {pendingExplanation && (
            <div
              role="alert"
              className="rounded-xl border p-3.5 text-[13px] space-y-1"
              style={{
                backgroundColor: 'var(--color-status-warning-subtle)',
                borderColor: 'var(--color-status-warning)',
                color: 'var(--color-status-warning-text)',
              }}
            >
              <p className="font-bold">
                Ca trước (đóng lúc {formatDateTimeVn(pendingExplanation.closedAt)}) đang lệch{' '}
                <span className="tabular-nums">{formatSignedVnd(pendingExplanation.variance)}</span>{' '}
                chưa có giải trình.
              </p>
              <p>
                Hệ thống sẽ chặn mở ca mới cho tới khi hoàn tất giải trình chênh lệch trên 10.000 đ
                (BR-15).
              </p>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="rounded-xl border p-3.5 text-[13px] font-semibold"
              style={{
                backgroundColor: 'var(--color-status-danger-subtle)',
                borderColor: 'var(--color-status-danger)',
                color: 'var(--color-status-danger-text)',
              }}
            >
              {error}
            </div>
          )}

          <div className="space-y-2">
            <label htmlFor="pos-opening-cash" className="block text-[13px] font-bold">
              Tiền mặt đầu két (VND)
            </label>
            <input
              ref={inputRef}
              id="pos-opening-cash"
              type="text"
              inputMode="numeric"
              disabled={submitting || uncertain}
              value={cashRaw}
              onChange={(e) => {
                const digitsOnly = e.target.value.replace(/[^\d]/g, '');
                setCashRaw(digitsOnly);
                setError(null);
              }}
              placeholder="0"
              className="w-full min-h-[46px] px-3.5 rounded-xl border text-[16px] font-bold tabular-nums disabled:opacity-60"
              style={{
                backgroundColor: 'var(--color-bg-canvas)',
                borderColor: 'var(--color-border-strong)',
              }}
            />
            <p className="text-[13px] font-semibold tabular-nums" style={{ color: 'var(--color-text-secondary)' }}>
              {parsedCash !== null ? `= ${formatVnd(parsedCash)}` : 'Vui lòng nhập số nguyên ≥ 0'}
            </p>
          </div>

          <div className="space-y-1.5">
            <span className="block text-[12px] font-semibold" style={{ color: 'var(--color-text-secondary)' }}>
              Chọn nhanh tiền đầu két
            </span>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={submitting || uncertain}
                onClick={() => {
                  setCashRaw('0');
                  setError(null);
                }}
                className="min-h-[44px] px-3 rounded-xl border text-[13px] font-semibold tabular-nums cursor-pointer disabled:opacity-50"
                style={{
                  backgroundColor: 'var(--color-surface-subtle)',
                  borderColor: 'var(--color-border-strong)',
                }}
              >
                0 đ
              </button>
              {QUICK_SHIFT_AMOUNTS.map((amount) => (
                <button
                  key={amount}
                  type="button"
                  disabled={submitting || uncertain}
                  onClick={() => {
                    setCashRaw(String(amount));
                    setError(null);
                  }}
                  className="min-h-[44px] px-3 rounded-xl border text-[13px] font-semibold tabular-nums cursor-pointer disabled:opacity-50"
                  style={{
                    backgroundColor: 'var(--color-surface-subtle)',
                    borderColor: 'var(--color-border-strong)',
                  }}
                >
                  {formatVnd(amount)}
                </button>
              ))}
            </div>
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
            disabled={submitting}
            onClick={onClose}
            className="min-h-[44px] px-4 rounded-xl border text-[14px] font-semibold cursor-pointer disabled:opacity-40"
            style={{
              backgroundColor: 'var(--color-surface-card)',
              borderColor: 'var(--color-border-strong)',
            }}
          >
            Đóng
          </button>
          <button
            type="submit"
            disabled={submitting || (!uncertain && parsedCash === null)}
            className="min-h-[48px] px-5 rounded-xl text-[14px] font-bold cursor-pointer disabled:opacity-50"
            style={{
              backgroundColor: 'var(--color-brand-primary)',
              color: 'var(--color-brand-primary-fg)',
            }}
          >
            {submitting
              ? 'Đang mở ca...'
              : uncertain
                ? 'Thử mở ca lại (cùng khóa)'
                : 'Mở ca làm việc'}
          </button>
        </div>
      </form>
    </div>
  );
}
