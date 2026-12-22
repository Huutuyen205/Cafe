'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useRef, useState } from 'react';
import { AdminShell } from '@/components/admin/admin-shell';
import { reverifyRoleAfterForbidden } from '@/components/floor/floor-utils';
import type { UserPublicDto, UserRoleType } from '@/modules/auth/schemas';
import {
  getVnDatePresetRange,
  validateReportDateRange,
} from '@/modules/reports/report-client-rules';
import { AuditLogsTab } from './audit-logs-tab';
import { ReportDateBar } from './report-date-bar';
import { RevenueTab } from './revenue-tab';
import { TopItemsTab } from './top-items-tab';
import { VoidsTab } from './voids-tab';

export const REPORT_ROLES: readonly UserRoleType[] = ['OWNER', 'MANAGER'];

type ReportTabKey = 'revenue' | 'top-items' | 'voids' | 'audit-logs';

const REPORT_TABS: readonly { key: ReportTabKey; label: string }[] = [
  { key: 'revenue', label: 'Doanh thu' },
  { key: 'top-items', label: 'Món bán chạy' },
  { key: 'voids', label: 'Đơn hủy & Món hủy' },
  { key: 'audit-logs', label: 'Nhật ký AuditLog' },
];

type AccessState =
  | { kind: 'ok' }
  | { kind: 'verifying' }
  | { kind: 'denied'; message: string }
  | { kind: 'error'; message: string };

export function ReportsWorkspace({ currentUser }: { currentUser: UserPublicDto }) {
  const router = useRouter();
  const initialRange = getVnDatePresetRange('today');

  const [activeTab, setActiveTab] = useState<ReportTabKey>('revenue');
  const [draftFrom, setDraftFrom] = useState(initialRange.from);
  const [draftTo, setDraftTo] = useState(initialRange.to);
  const [appliedFrom, setAppliedFrom] = useState(initialRange.from);
  const [appliedTo, setAppliedTo] = useState(initialRange.to);
  const [dateError, setDateError] = useState<string | null>(null);
  const [accessState, setAccessState] = useState<AccessState>({ kind: 'ok' });

  const verifyAbortRef = useRef<AbortController | null>(null);

  const verifyAccessAfterForbidden = useCallback(async () => {
    verifyAbortRef.current?.abort();
    const controller = new AbortController();
    verifyAbortRef.current = controller;
    setAccessState({ kind: 'verifying' });
    try {
      const result = await reverifyRoleAfterForbidden(REPORT_ROLES, controller.signal);
      if (controller.signal.aborted) return;
      if (result.kind === 'redirect') {
        router.replace(result.to);
        return;
      }
      setAccessState(result);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      setAccessState({
        kind: 'error',
        message: 'Không thể xác minh lại quyền truy cập. Vui lòng thử lại hoặc đăng nhập lại.',
      });
    }
  }, [router]);

  const handleUnauthorized = useCallback(() => {
    setAccessState({ kind: 'verifying' });
    router.replace('/login');
  }, [router]);

  const handleForbidden = useCallback(() => {
    void verifyAccessAfterForbidden();
  }, [verifyAccessAfterForbidden]);

  const handleApplyRange = () => {
    const check = validateReportDateRange(draftFrom, draftTo);
    if (!check.valid) {
      setDateError(check.error);
      return;
    }
    setDateError(null);
    setAppliedFrom(draftFrom);
    setAppliedTo(draftTo);
  };

  const handleSelectPreset = (from: string, to: string) => {
    setDraftFrom(from);
    setDraftTo(to);
    setDateError(null);
    setAppliedFrom(from);
    setAppliedTo(to);
  };

  if (accessState.kind !== 'ok') {
    return (
      <main
        className="min-h-screen flex items-center justify-center p-6"
        style={{ backgroundColor: 'var(--color-bg-canvas)' }}
      >
        <div
          className="w-full max-w-md rounded-2xl border p-6 text-center space-y-4"
          style={{
            backgroundColor: 'var(--color-surface-card)',
            borderColor: 'var(--color-border-subtle)',
          }}
        >
          {accessState.kind === 'verifying' ? (
            <p className="text-[14px] font-medium" style={{ color: 'var(--color-text-secondary)' }}>
              Đang kiểm tra lại quyền truy cập...
            </p>
          ) : (
            <>
              <h1 className="text-[18px] font-bold">Không có quyền truy cập</h1>
              <p
                role="alert"
                className="text-[13px] font-medium"
                style={{ color: 'var(--color-status-danger-text)' }}
              >
                {accessState.message}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => void verifyAccessAfterForbidden()}
                  className="min-h-[44px] px-4 rounded-xl border text-[13px] font-semibold cursor-pointer"
                  style={{
                    backgroundColor: 'var(--color-surface-subtle)',
                    borderColor: 'var(--color-border-strong)',
                  }}
                >
                  Kiểm tra lại quyền
                </button>
                <button
                  type="button"
                  onClick={() => router.replace('/login')}
                  className="min-h-[44px] px-4 rounded-xl text-[13px] font-bold cursor-pointer"
                  style={{
                    backgroundColor: 'var(--color-brand-primary)',
                    color: 'var(--color-brand-primary-fg)',
                  }}
                >
                  Đăng nhập lại
                </button>
              </div>
            </>
          )}
        </div>
      </main>
    );
  }

  return (
    <AdminShell currentUser={currentUser}>
      <div className="space-y-1">
        <h1 className="text-[22px] sm:text-[24px] font-bold">Báo cáo & Nhật ký kiểm soát</h1>
        <p className="text-[13px]" style={{ color: 'var(--color-text-secondary)' }}>
          Số liệu doanh thu tính theo thời điểm thu tiền, chuẩn ngày giờ Việt Nam (UTC+7).
        </p>
      </div>

      <ReportDateBar
        draftFrom={draftFrom}
        draftTo={draftTo}
        appliedFrom={appliedFrom}
        appliedTo={appliedTo}
        validationError={dateError}
        onDraftFromChange={(v) => {
          setDraftFrom(v);
          setDateError(null);
        }}
        onDraftToChange={(v) => {
          setDraftTo(v);
          setDateError(null);
        }}
        onApply={handleApplyRange}
        onSelectPreset={handleSelectPreset}
      />

      <div
        role="tablist"
        aria-label="Các mục báo cáo"
        className="flex items-center gap-2 overflow-x-auto pb-1 border-b"
        style={{ borderColor: 'var(--color-border-subtle)' }}
      >
        {REPORT_TABS.map((tab) => {
          const active = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.key)}
              className="whitespace-nowrap min-h-[44px] px-4 rounded-xl text-[14px] font-bold cursor-pointer transition-colors"
              style={
                active
                  ? {
                      backgroundColor: 'var(--color-brand-accent-subtle)',
                      color: 'var(--color-brand-accent-text)',
                      border: '1px solid var(--color-brand-accent)',
                    }
                  : {
                      backgroundColor: 'transparent',
                      color: 'var(--color-text-secondary)',
                      border: '1px solid transparent',
                    }
              }
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {activeTab === 'revenue' && (
        <RevenueTab
          from={appliedFrom}
          to={appliedTo}
          onUnauthorized={handleUnauthorized}
          onForbidden={handleForbidden}
        />
      )}
      {activeTab === 'top-items' && (
        <TopItemsTab
          from={appliedFrom}
          to={appliedTo}
          onUnauthorized={handleUnauthorized}
          onForbidden={handleForbidden}
        />
      )}
      {activeTab === 'voids' && (
        <VoidsTab
          from={appliedFrom}
          to={appliedTo}
          onUnauthorized={handleUnauthorized}
          onForbidden={handleForbidden}
        />
      )}
      {activeTab === 'audit-logs' && (
        <AuditLogsTab
          from={appliedFrom}
          to={appliedTo}
          onUnauthorized={handleUnauthorized}
          onForbidden={handleForbidden}
        />
      )}
    </AdminShell>
  );
}
