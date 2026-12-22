'use client';

import { formatDateTimeVn, formatVnd } from '@/modules/orders/pos-utils';
import type { ShiftDetailDto } from '@/modules/shifts/schemas';
import {
  formatReconciliationMoney,
  type PendingShiftCommand,
} from '@/modules/shifts/shift-client-rules';
import { ShiftExplanationForm } from './shift-explanation-form';
import { ShiftVarianceBadge } from './shift-variance-badge';

export function ShiftReceiptCard({
  userId,
  receipt,
  pendingCommand,
  onExplainSubmitted,
  onConflict,
  onPendingSaved,
  onPendingCleared,
  onFocusRecoveryCard,
  onDone,
  onUnauthorized,
  onForbidden,
}: {
  userId: string;
  receipt: ShiftDetailDto;
  pendingCommand: PendingShiftCommand | null;
  onExplainSubmitted: (updated: ShiftDetailDto) => void;
  onConflict: (message: string) => Promise<void>;
  onPendingSaved: (cmd: PendingShiftCommand) => void;
  onPendingCleared: () => void;
  onFocusRecoveryCard?: () => void;
  onDone: () => void;
  onUnauthorized: () => void;
  onForbidden: () => void;
}) {
  return (
    <section
      aria-label="Biên bản chốt ca mù"
      className="rounded-2xl border overflow-hidden"
      style={{
        backgroundColor: 'var(--color-surface-card)',
        borderColor: receipt.explanationRequired
          ? 'var(--color-status-warning)'
          : 'var(--color-status-success)',
      }}
    >
      <div
        className="px-5 py-4 border-b flex flex-wrap items-center justify-between gap-3"
        style={{
          backgroundColor: receipt.explanationRequired
            ? 'var(--color-status-warning-subtle)'
            : 'var(--color-status-success-subtle)',
          borderColor: receipt.explanationRequired
            ? 'var(--color-status-warning)'
            : 'var(--color-status-success)',
          color: receipt.explanationRequired
            ? 'var(--color-status-warning-text)'
            : 'var(--color-status-success-text)',
        }}
      >
        <div>
          <h2 className="text-[18px] font-bold">Biên bản đối soát chốt ca</h2>
          <p className="text-[13px] mt-0.5">
            {receipt.explanationRequired
              ? 'Ca đã đóng — chênh lệch vượt 10.000 đ, cần hoàn tất giải trình trước khi mở ca mới.'
              : 'Ca làm việc đã chốt thành công.'}
          </p>
        </div>
        <ShiftVarianceBadge variance={receipt.variance} size="lg" />
      </div>

      <div className="p-5 space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[13px]">
          <div
            className="rounded-xl border p-3"
            style={{
              backgroundColor: 'var(--color-bg-canvas)',
              borderColor: 'var(--color-border-subtle)',
            }}
          >
            <div style={{ color: 'var(--color-text-secondary)' }}>Mở ca</div>
            <div className="font-bold mt-0.5">{receipt.openedByName}</div>
            <div className="tabular-nums text-[12px]" style={{ color: 'var(--color-text-secondary)' }}>
              {formatDateTimeVn(receipt.openedAt)}
            </div>
          </div>
          <div
            className="rounded-xl border p-3"
            style={{
              backgroundColor: 'var(--color-bg-canvas)',
              borderColor: 'var(--color-border-subtle)',
            }}
          >
            <div style={{ color: 'var(--color-text-secondary)' }}>Chốt ca</div>
            <div className="font-bold mt-0.5">{receipt.closedByName ?? '—'}</div>
            <div className="tabular-nums text-[12px]" style={{ color: 'var(--color-text-secondary)' }}>
              {formatDateTimeVn(receipt.closedAt)}
            </div>
          </div>
        </div>

        {/* Reconciliation numbers */}
        <div
          className="rounded-xl border divide-y"
          style={{
            borderColor: 'var(--color-border-subtle)',
            backgroundColor: 'var(--color-surface-card)',
          }}
        >
          <div className="px-4 py-3 flex items-center justify-between gap-2">
            <span className="text-[14px]" style={{ color: 'var(--color-text-secondary)' }}>
              Tiền đầu két
            </span>
            <span className="text-[15px] font-bold tabular-nums">
              {formatVnd(receipt.openingCash)}
            </span>
          </div>
          <div className="px-4 py-3 flex items-center justify-between gap-2">
            <span className="text-[14px]" style={{ color: 'var(--color-text-secondary)' }}>
              Tiền mặt sổ sách
            </span>
            <span className="text-[15px] font-bold tabular-nums">
              {formatReconciliationMoney(receipt.expectedCash)}
            </span>
          </div>
          <div className="px-4 py-3 flex items-center justify-between gap-2">
            <span className="text-[14px]" style={{ color: 'var(--color-text-secondary)' }}>
              Tiền mặt thực đếm
            </span>
            <span className="text-[15px] font-bold tabular-nums">
              {formatReconciliationMoney(receipt.countedCash)}
            </span>
          </div>
          <div
            className="px-4 py-3.5 flex flex-wrap items-center justify-between gap-2"
            style={{ backgroundColor: 'var(--color-surface-subtle)' }}
          >
            <span className="text-[14px] font-bold">Chênh lệch đối soát</span>
            <ShiftVarianceBadge variance={receipt.variance} size="md" />
          </div>
        </div>

        {/* Handover table */}
        <div className="space-y-2">
          <h3 className="text-[15px] font-bold">
            Bàn đang mở bàn giao ca sau ({receipt.handover.length})
          </h3>
          {receipt.handover.length === 0 ? (
            <p
              className="rounded-xl border px-4 py-3 text-[13px]"
              style={{
                backgroundColor: 'var(--color-surface-subtle)',
                borderColor: 'var(--color-border-subtle)',
                color: 'var(--color-text-secondary)',
              }}
            >
              Không còn bàn đang mở bàn giao.
            </p>
          ) : (
            <div
              className="rounded-xl border overflow-x-auto"
              style={{ borderColor: 'var(--color-border-subtle)' }}
            >
              <table className="w-full text-left border-collapse text-[13px]">
                <thead>
                  <tr
                    className="border-b"
                    style={{
                      backgroundColor: 'var(--color-surface-subtle)',
                      borderColor: 'var(--color-border-subtle)',
                    }}
                  >
                    <th className="px-3.5 py-2.5 font-bold">Mã đơn</th>
                    <th className="px-3.5 py-2.5 font-bold">Bàn</th>
                    <th className="px-3.5 py-2.5 font-bold text-right">Tổng tiền</th>
                  </tr>
                </thead>
                <tbody className="divide-y" style={{ borderColor: 'var(--color-border-subtle)' }}>
                  {receipt.handover.map((row) => (
                    <tr key={`${row.orderCode}-${row.tableName}`}>
                      <td className="px-3.5 py-2.5 font-mono text-[12px] font-semibold">
                        {row.orderCode}
                      </td>
                      <td className="px-3.5 py-2.5 font-bold">{row.tableName}</td>
                      <td className="px-3.5 py-2.5 text-right font-bold tabular-nums">
                        {formatVnd(row.total)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Explanation or Completion */}
        {receipt.explanationRequired ? (
          <ShiftExplanationForm
            userId={userId}
            shiftId={receipt.id}
            pendingCommand={pendingCommand}
            onSubmitted={onExplainSubmitted}
            onConflict={onConflict}
            onPendingSaved={onPendingSaved}
            onPendingCleared={onPendingCleared}
            onFocusRecoveryCard={onFocusRecoveryCard}
            onUnauthorized={onUnauthorized}
            onForbidden={onForbidden}
          />
        ) : (
          <div className="space-y-3">
            {receipt.explanation ? (
              <div
                className="rounded-xl border p-3.5 text-[13px] space-y-1"
                style={{
                  backgroundColor: 'var(--color-status-success-subtle)',
                  borderColor: 'var(--color-status-success)',
                  color: 'var(--color-status-success-text)',
                }}
              >
                <div className="font-bold">Giải trình đã ghi nhận:</div>
                <p className="whitespace-pre-wrap break-words">{receipt.explanation}</p>
              </div>
            ) : (
              <p className="text-[13px]" style={{ color: 'var(--color-text-secondary)' }}>
                Chênh lệch nằm trong ngưỡng cho phép (±10.000 đ), có thể mở ca mới khi cần.
              </p>
            )}
            <div className="flex justify-end">
              <button
                type="button"
                onClick={onDone}
                className="min-h-[48px] px-5 rounded-xl text-[14px] font-bold cursor-pointer"
                style={{
                  backgroundColor: 'var(--color-brand-primary)',
                  color: 'var(--color-brand-primary-fg)',
                }}
              >
                Xong — Quay lại trạng thái ca
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
