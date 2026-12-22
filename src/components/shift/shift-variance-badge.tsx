'use client';

import { describeShiftVariance } from '@/modules/shifts/shift-client-rules';

export function ShiftVarianceBadge({
  variance,
  size = 'md',
}: {
  variance: number | null;
  size?: 'sm' | 'md' | 'lg';
}) {
  const info = describeShiftVariance(variance);

  const style =
    info.tone === 'danger'
      ? {
          backgroundColor: 'var(--color-status-danger-subtle)',
          color: 'var(--color-status-danger-text)',
          borderColor: 'var(--color-status-danger)',
        }
      : info.tone === 'success'
        ? {
            backgroundColor: 'var(--color-status-success-subtle)',
            color: 'var(--color-status-success-text)',
            borderColor: 'var(--color-status-success)',
          }
        : {
            backgroundColor: 'var(--color-surface-subtle)',
            color: 'var(--color-text-secondary)',
            borderColor: 'var(--color-border-strong)',
          };

  const sizeClass =
    size === 'lg'
      ? 'px-3.5 py-1.5 text-[15px] font-extrabold'
      : size === 'sm'
        ? 'px-2.5 py-0.5 text-[12px] font-bold'
        : 'px-3 py-1 text-[13px] font-bold';

  return (
    <span
      className={`inline-flex items-center rounded-full border tabular-nums whitespace-nowrap ${sizeClass}`}
      style={style}
    >
      {info.fullText}
    </span>
  );
}
