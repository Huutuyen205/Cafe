'use client';

import {
  detectActiveDatePreset,
  formatIsoDateVn,
  getVnDatePresetRange,
  REPORT_DATE_PRESETS,
  type ReportDatePresetKey,
} from '@/modules/reports/report-client-rules';

export function ReportDateBar({
  draftFrom,
  draftTo,
  appliedFrom,
  appliedTo,
  validationError,
  onDraftFromChange,
  onDraftToChange,
  onApply,
  onSelectPreset,
}: {
  draftFrom: string;
  draftTo: string;
  appliedFrom: string;
  appliedTo: string;
  validationError: string | null;
  onDraftFromChange: (value: string) => void;
  onDraftToChange: (value: string) => void;
  onApply: () => void;
  onSelectPreset: (from: string, to: string) => void;
}) {
  const activePreset = detectActiveDatePreset(appliedFrom, appliedTo);

  const handlePresetClick = (preset: ReportDatePresetKey) => {
    const range = getVnDatePresetRange(preset);
    onSelectPreset(range.from, range.to);
  };

  return (
    <section
      aria-label="Bộ lọc khoảng ngày báo cáo"
      className="rounded-2xl border p-4 space-y-3"
      style={{
        backgroundColor: 'var(--color-surface-card)',
        borderColor: 'var(--color-border-subtle)',
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
          {REPORT_DATE_PRESETS.map((preset) => {
            const active = activePreset === preset.key;
            return (
              <button
                key={preset.key}
                type="button"
                aria-pressed={active}
                onClick={() => handlePresetClick(preset.key)}
                className="whitespace-nowrap min-h-[44px] px-3.5 rounded-full border text-[13px] font-bold cursor-pointer transition-colors"
                style={
                  active
                    ? {
                        backgroundColor: 'var(--color-brand-accent-subtle)',
                        borderColor: 'var(--color-brand-accent)',
                        color: 'var(--color-brand-accent-text)',
                      }
                    : {
                        backgroundColor: 'var(--color-surface-subtle)',
                        borderColor: 'var(--color-border-strong)',
                        color: 'var(--color-text-secondary)',
                      }
                }
              >
                {preset.label}
              </button>
            );
          })}
        </div>
        <span
          className="text-[12px] font-semibold tabular-nums"
          style={{ color: 'var(--color-text-secondary)' }}
        >
          Đang xem: {formatIsoDateVn(appliedFrom)} – {formatIsoDateVn(appliedTo)} (giờ VN)
        </span>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          onApply();
        }}
        className="grid grid-cols-2 sm:flex sm:flex-wrap items-end gap-3"
      >
        <div className="space-y-1 sm:min-w-[160px]">
          <label htmlFor="report-date-from" className="block text-[12px] font-bold">
            Từ ngày
          </label>
          <input
            id="report-date-from"
            type="date"
            value={draftFrom}
            onChange={(e) => onDraftFromChange(e.target.value)}
            className="w-full min-h-[44px] px-3 rounded-xl border text-[14px]"
            style={{
              backgroundColor: 'var(--color-bg-canvas)',
              borderColor: 'var(--color-border-strong)',
            }}
          />
        </div>
        <div className="space-y-1 sm:min-w-[160px]">
          <label htmlFor="report-date-to" className="block text-[12px] font-bold">
            Đến ngày
          </label>
          <input
            id="report-date-to"
            type="date"
            value={draftTo}
            onChange={(e) => onDraftToChange(e.target.value)}
            className="w-full min-h-[44px] px-3 rounded-xl border text-[14px]"
            style={{
              backgroundColor: 'var(--color-bg-canvas)',
              borderColor: 'var(--color-border-strong)',
            }}
          />
        </div>
        <div className="col-span-2 sm:col-span-1">
          <button
            type="submit"
            className="w-full sm:w-auto min-h-[44px] px-5 rounded-xl text-[14px] font-bold cursor-pointer"
            style={{
              backgroundColor: 'var(--color-brand-primary)',
              color: 'var(--color-brand-primary-fg)',
            }}
          >
            Áp dụng
          </button>
        </div>
      </form>

      {validationError && (
        <p
          role="alert"
          className="rounded-xl border px-3.5 py-2.5 text-[13px] font-semibold"
          style={{
            backgroundColor: 'var(--color-status-danger-subtle)',
            borderColor: 'var(--color-status-danger)',
            color: 'var(--color-status-danger-text)',
          }}
        >
          {validationError}
        </p>
      )}
    </section>
  );
}
