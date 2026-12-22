import { describe, expect, it } from 'vitest';
import type { StorageLike } from '@/modules/orders/pos-utils';
import {
  canSavePendingShiftCommand,
  clearAllShiftPending,
  clearOtherUsersShiftPending,
  clearPendingShiftCommand,
  countExplanationChars,
  describePendingShiftCommand,
  describeShiftVariance,
  evaluateShiftActionGate,
  formatReconciliationMoney,
  formatShiftSaveFailureMessage,
  getShiftPendingStorageKey,
  loadPendingShiftCommand,
  mapShiftError,
  parseBlindCountedCash,
  savePendingShiftCommand,
  savePendingShiftCommandIfAllowed,
  shouldKeepShiftKeyOnError,
  shouldShowTopPendingBanner,
  shouldWarnBeforeShiftLogout,
  validateExplanationText,
  type PendingShiftCommand,
} from '@/modules/shifts/shift-client-rules';

function createMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (k) => (map.has(k) ? map.get(k)! : null),
    setItem: (k, v) => {
      map.set(k, v);
    },
    removeItem: (k) => {
      map.delete(k);
    },
    get length() {
      return map.size;
    },
    key: (idx) => Array.from(map.keys())[idx] ?? null,
  };
}

describe('shift-client-rules: variance & blind reconciliation labels', () => {
  it('shows "Chờ chốt ca" for null values (never 0 đ)', () => {
    expect(formatReconciliationMoney(null)).toBe('Chờ chốt ca');
    expect(formatReconciliationMoney(0)).toBe('0 đ');
    expect(formatReconciliationMoney(250000)).toBe('250.000 đ');

    const pending = describeShiftVariance(null);
    expect(pending.kind).toBe('pending');
    expect(pending.label).toBe('Chờ chốt ca');
    expect(pending.fullText).toBe('Chờ chốt ca');
    expect(pending.exceedsTolerance).toBe(false);
  });

  it('classifies exact match, ±10.000 tolerance boundary, and ±10.001 excess with text labels', () => {
    const match = describeShiftVariance(0);
    expect(match.kind).toBe('match');
    expect(match.label).toBe('Khớp');
    expect(match.fullText).toBe('Khớp (0 đ)');
    expect(match.exceedsTolerance).toBe(false);
    expect(match.tone).toBe('success');

    const over10k = describeShiftVariance(10000);
    expect(over10k.kind).toBe('over');
    expect(over10k.label).toBe('Thừa');
    expect(over10k.fullText).toBe('Thừa (+10.000 đ)');
    expect(over10k.exceedsTolerance).toBe(false);
    expect(over10k.tone).toBe('success');

    const short10k = describeShiftVariance(-10000);
    expect(short10k.kind).toBe('short');
    expect(short10k.label).toBe('Thiếu');
    expect(short10k.fullText).toBe('Thiếu (-10.000 đ)');
    expect(short10k.exceedsTolerance).toBe(false);
    expect(short10k.tone).toBe('success');

    const over10001 = describeShiftVariance(10001);
    expect(over10001.kind).toBe('over');
    expect(over10001.label).toBe('Thừa');
    expect(over10001.fullText).toBe('Thừa (+10.001 đ)');
    expect(over10001.exceedsTolerance).toBe(true);
    expect(over10001.tone).toBe('danger');

    const short10001 = describeShiftVariance(-10001);
    expect(short10001.kind).toBe('short');
    expect(short10001.label).toBe('Thiếu');
    expect(short10001.fullText).toBe('Thiếu (-10.001 đ)');
    expect(short10001.exceedsTolerance).toBe(true);
    expect(short10001.tone).toBe('danger');
  });
});

describe('shift-client-rules: blind close input & explanation length', () => {
  it('does NOT treat empty input as 0 đ; requires explicit "0"', () => {
    expect(parseBlindCountedCash('').ok).toBe(false);
    expect(parseBlindCountedCash('   ').ok).toBe(false);
    expect(parseBlindCountedCash('0')).toEqual({ ok: true, amount: 0 });
    expect(parseBlindCountedCash('240.000')).toEqual({ ok: true, amount: 240000 });
    expect(parseBlindCountedCash('-1000').ok).toBe(false);
    expect(parseBlindCountedCash('2147483648').ok).toBe(false);
  });

  it('counts Unicode code points matching server [...text.trim()].length (3..500)', () => {
    // Emoji is 2 UTF-16 code units, 1 Unicode code point
    expect(countExplanationChars('  😀😀  ')).toBe(2);
    expect(countExplanationChars('  😀😀😀  ')).toBe(3);

    expect(validateExplanationText('ab').valid).toBe(false);
    expect(validateExplanationText('😀😀').valid).toBe(false);
    expect(validateExplanationText('  abc  ')).toEqual({
      valid: true,
      trimmed: 'abc',
      length: 3,
    });
    expect(validateExplanationText('😀😀😀')).toEqual({
      valid: true,
      trimmed: '😀😀😀',
      length: 3,
    });
    expect(validateExplanationText('a'.repeat(500)).valid).toBe(true);
    expect(validateExplanationText('😀'.repeat(500)).valid).toBe(true);
    expect(validateExplanationText('a'.repeat(501)).valid).toBe(false);
    expect(validateExplanationText('abc\0def').valid).toBe(false);
  });
});

describe('shift-client-rules: pending command sessionStorage & DEC-030', () => {
  it('saves, loads (downgrading submitting -> uncertain), scopes by user, and clears on logout', () => {
    const storage = createMemoryStorage();
    const closeCmd: PendingShiftCommand = {
      version: 1,
      userId: 'user-a',
      kind: 'close',
      idempotencyKey: '11111111-1111-4111-8111-111111111111',
      shiftId: 'shift-1',
      countedCash: 240000,
      openTableCountSnapshot: 2,
      status: 'submitting',
      createdAt: '2026-12-23T01:00:00.000Z',
    };
    const openCmdB: PendingShiftCommand = {
      version: 1,
      userId: 'user-b',
      kind: 'open',
      idempotencyKey: '22222222-2222-4222-8222-222222222222',
      openingCash: 500000,
      status: 'uncertain',
      createdAt: '2026-12-23T01:05:00.000Z',
    };

    expect(savePendingShiftCommand(storage, closeCmd)).toBe(true);
    expect(savePendingShiftCommand(storage, openCmdB)).toBe(true);

    // Scoped by userId; submitting transitions to uncertain after reload
    const loadedA = loadPendingShiftCommand(storage, 'user-a');
    expect(loadedA).toEqual({ ...closeCmd, status: 'uncertain' });
    expect(loadPendingShiftCommand(storage, 'user-c')).toBeNull();

    // Clear other users keeps only current user
    clearOtherUsersShiftPending(storage, 'user-a');
    expect(loadPendingShiftCommand(storage, 'user-a')).not.toBeNull();
    expect(loadPendingShiftCommand(storage, 'user-b')).toBeNull();

    // Clear single user
    clearPendingShiftCommand(storage, 'user-a');
    expect(loadPendingShiftCommand(storage, 'user-a')).toBeNull();

    // Clear all on logout does not touch unrelated keys
    storage.setItem('unrelated-key', 'keep');
    savePendingShiftCommand(storage, closeCmd);
    clearAllShiftPending(storage);
    expect(storage.getItem(getShiftPendingStorageKey('user-a'))).toBeNull();
    expect(storage.getItem('unrelated-key')).toBe('keep');
  });

  it('drops corrupted or mismatched userId payloads cleanly', () => {
    const storage = createMemoryStorage();
    storage.setItem(getShiftPendingStorageKey('user-a'), '{bad-json');
    expect(loadPendingShiftCommand(storage, 'user-a')).toBeNull();
    expect(storage.getItem(getShiftPendingStorageKey('user-a'))).toBeNull();

    storage.setItem(
      getShiftPendingStorageKey('user-a'),
      JSON.stringify({
        version: 1,
        userId: 'user-other',
        kind: 'open',
        idempotencyKey: 'k1',
        openingCash: 100,
        status: 'uncertain',
        createdAt: '2026-12-23T00:00:00.000Z',
      }),
    );
    expect(loadPendingShiftCommand(storage, 'user-a')).toBeNull();
  });

  it('keeps key on network/401/403/5xx and drops key on definite 4xx business rejections (DEC-030)', () => {
    expect(shouldKeepShiftKeyOnError(null)).toBe(true);
    expect(shouldKeepShiftKeyOnError(401)).toBe(true);
    expect(shouldKeepShiftKeyOnError(403)).toBe(true);
    expect(shouldKeepShiftKeyOnError(500)).toBe(true);
    expect(shouldKeepShiftKeyOnError(503)).toBe(true);

    expect(shouldKeepShiftKeyOnError(400)).toBe(false);
    expect(shouldKeepShiftKeyOnError(404)).toBe(false);
    expect(shouldKeepShiftKeyOnError(409)).toBe(false);
    expect(shouldKeepShiftKeyOnError(429)).toBe(false);

    const notOpen = mapShiftError(409, { error: { code: 'SHIFT_NOT_OPEN' } });
    expect(notOpen.keepPendingKey).toBe(false);
    expect(notOpen.shouldReload).toBe(true);
    expect(notOpen.shouldCloseModal).toBe(true);

    const alreadyExplained = mapShiftError(409, {
      error: { code: 'EXPLANATION_ALREADY_SUBMITTED' },
    });
    expect(alreadyExplained.keepPendingKey).toBe(false);
    expect(alreadyExplained.shouldReload).toBe(true);

    const notFound = mapShiftError(404, { error: { code: 'NOT_FOUND' } });
    expect(notFound.keepPendingKey).toBe(false);
    expect(notFound.shouldReload).toBe(true);
    expect(notFound.shouldCloseModal).toBe(true);

    const serverErr = mapShiftError(500, { error: { code: 'INTERNAL_ERROR' } });
    expect(serverErr.keepPendingKey).toBe(true);
  });
});

describe('shift-client-rules: BUG-057 pending command gate & anti-overwrite rules', () => {
  const pendingOpen: PendingShiftCommand = {
    version: 1,
    userId: 'user-a',
    kind: 'open',
    idempotencyKey: 'open-key-1',
    openingCash: 200000,
    status: 'uncertain',
    createdAt: '2026-12-23T01:00:00.000Z',
  };
  const pendingClose: PendingShiftCommand = {
    version: 1,
    userId: 'user-a',
    kind: 'close',
    idempotencyKey: 'close-key-1',
    shiftId: 'shift-1',
    countedCash: 250000,
    openTableCountSnapshot: 1,
    status: 'uncertain',
    createdAt: '2026-12-23T02:00:00.000Z',
  };
  const pendingExplain: PendingShiftCommand = {
    version: 1,
    userId: 'user-a',
    kind: 'explain',
    idempotencyKey: 'explain-key-1',
    shiftId: 'shift-1',
    explanation: 'Trả nhầm tiền thừa bàn B02',
    status: 'uncertain',
    createdAt: '2026-12-23T03:00:00.000Z',
  };

  it('allows new actions only when no pending command exists', () => {
    expect(evaluateShiftActionGate(null, { kind: 'open' })).toEqual({ mode: 'allow_new' });
    expect(evaluateShiftActionGate(null, { kind: 'close', shiftId: 'shift-1' })).toEqual({
      mode: 'allow_new',
    });
    expect(evaluateShiftActionGate(null, { kind: 'explain', shiftId: 'shift-1' })).toEqual({
      mode: 'allow_new',
    });
  });

  it('returns replay_existing for the exact same pending command and blocks every other action', () => {
    // Pending CLOSE blocks OPEN, EXPLAIN, and CLOSE on a different shift; replays CLOSE on same shift
    expect(evaluateShiftActionGate(pendingClose, { kind: 'close', shiftId: 'shift-1' }).mode).toBe(
      'replay_existing',
    );
    const blockCloseDiffShift = evaluateShiftActionGate(pendingClose, {
      kind: 'close',
      shiftId: 'shift-2',
    });
    expect(blockCloseDiffShift.mode).toBe('blocked_by_pending');
    if (blockCloseDiffShift.mode === 'blocked_by_pending') {
      expect(blockCloseDiffShift.reason).toContain('lệnh chốt ca');
      expect(blockCloseDiffShift.reason).toContain('250.000 đ');
    }

    const blockOpenByClose = evaluateShiftActionGate(pendingClose, { kind: 'open' });
    expect(blockOpenByClose.mode).toBe('blocked_by_pending');
    const blockExplainByClose = evaluateShiftActionGate(pendingClose, {
      kind: 'explain',
      shiftId: 'shift-1',
    });
    expect(blockExplainByClose.mode).toBe('blocked_by_pending');

    // Pending OPEN replays OPEN; blocks CLOSE and EXPLAIN
    expect(evaluateShiftActionGate(pendingOpen, { kind: 'open' }).mode).toBe('replay_existing');
    expect(evaluateShiftActionGate(pendingOpen, { kind: 'close', shiftId: 'shift-1' }).mode).toBe(
      'blocked_by_pending',
    );
    expect(evaluateShiftActionGate(pendingOpen, { kind: 'explain', shiftId: 'shift-1' }).mode).toBe(
      'blocked_by_pending',
    );

    // Pending EXPLAIN replays EXPLAIN on same shiftId; blocks OPEN, CLOSE, and EXPLAIN on different shiftId
    expect(
      evaluateShiftActionGate(pendingExplain, { kind: 'explain', shiftId: 'shift-1' }).mode,
    ).toBe('replay_existing');
    expect(
      evaluateShiftActionGate(pendingExplain, { kind: 'explain', shiftId: 'shift-2' }).mode,
    ).toBe('blocked_by_pending');
    expect(evaluateShiftActionGate(pendingExplain, { kind: 'open' }).mode).toBe(
      'blocked_by_pending',
    );
    expect(
      evaluateShiftActionGate(pendingExplain, { kind: 'close', shiftId: 'shift-1' }).mode,
    ).toBe('blocked_by_pending');
  });

  it('prevents storage overwrite when an existing pending command has a different key or kind', () => {
    const storage = createMemoryStorage();
    expect(savePendingShiftCommandIfAllowed(storage, pendingClose)).toEqual({ ok: true });

    // Updating status of the EXACT same command & key is allowed
    expect(canSavePendingShiftCommand(pendingClose, { ...pendingClose, status: 'submitting' })).toBe(
      true,
    );
    expect(
      savePendingShiftCommandIfAllowed(storage, { ...pendingClose, status: 'submitting' }),
    ).toEqual({ ok: true });

    // A new close command with a different idempotencyKey MUST be rejected (never overwrite!)
    const newClose = { ...pendingClose, idempotencyKey: 'close-key-2' };
    expect(canSavePendingShiftCommand(pendingClose, newClose)).toBe(false);
    const blockedClose = savePendingShiftCommandIfAllowed(storage, newClose);
    expect(blockedClose.ok).toBe(false);
    if (!blockedClose.ok) {
      expect(blockedClose.blockedBy?.idempotencyKey).toBe('close-key-1');
    }

    // Open or explain command MUST also be rejected while close is pending
    const blockedOpen = savePendingShiftCommandIfAllowed(storage, pendingOpen);
    expect(blockedOpen.ok).toBe(false);
    const blockedExplain = savePendingShiftCommandIfAllowed(storage, pendingExplain);
    expect(blockedExplain.ok).toBe(false);

    // Original key in storage stays intact
    expect(loadPendingShiftCommand(storage, 'user-a')?.idempotencyKey).toBe('close-key-1');
  });

  it('never hides recovery UI across loading, offline, history tab, or mismatched states', () => {
    // No pending -> never show
    expect(
      shouldShowTopPendingBanner({
        pending: null,
        activeTab: 'current',
        initialLoading: false,
        hasSucceededOnce: true,
        hasOpenShift: false,
        pendingExplanationShiftId: null,
        closedReceiptId: null,
        closedReceiptRequiresExplanation: false,
      }),
    ).toBe(false);

    // Pending close -> ALWAYS show top banner
    expect(
      shouldShowTopPendingBanner({
        pending: pendingClose,
        activeTab: 'current',
        initialLoading: false,
        hasSucceededOnce: true,
        hasOpenShift: true,
        pendingExplanationShiftId: null,
        closedReceiptId: null,
        closedReceiptRequiresExplanation: false,
      }),
    ).toBe(true);

    // Pending open -> hidden ONLY when inline open form is visible on current tab after successful load
    expect(
      shouldShowTopPendingBanner({
        pending: pendingOpen,
        activeTab: 'current',
        initialLoading: false,
        hasSucceededOnce: true,
        hasOpenShift: false,
        pendingExplanationShiftId: null,
        closedReceiptId: null,
        closedReceiptRequiresExplanation: false,
      }),
    ).toBe(false);
    expect(
      shouldShowTopPendingBanner({
        pending: pendingOpen,
        activeTab: 'current',
        initialLoading: false,
        hasSucceededOnce: false, // offline reload!
        hasOpenShift: false,
        pendingExplanationShiftId: null,
        closedReceiptId: null,
        closedReceiptRequiresExplanation: false,
      }),
    ).toBe(true);
    expect(
      shouldShowTopPendingBanner({
        pending: pendingOpen,
        activeTab: 'history',
        initialLoading: false,
        hasSucceededOnce: true,
        hasOpenShift: false,
        pendingExplanationShiftId: null,
        closedReceiptId: null,
        closedReceiptRequiresExplanation: false,
      }),
    ).toBe(true);

    // Pending explain -> hidden ONLY when matching explanation form is mounted
    expect(
      shouldShowTopPendingBanner({
        pending: pendingExplain,
        activeTab: 'current',
        initialLoading: false,
        hasSucceededOnce: true,
        hasOpenShift: false,
        pendingExplanationShiftId: 'shift-1',
        closedReceiptId: null,
        closedReceiptRequiresExplanation: false,
      }),
    ).toBe(false);
    expect(
      shouldShowTopPendingBanner({
        pending: pendingExplain,
        activeTab: 'current',
        initialLoading: false,
        hasSucceededOnce: true,
        hasOpenShift: false,
        pendingExplanationShiftId: null, // server already committed explanation -> reload sees null!
        closedReceiptId: null,
        closedReceiptRequiresExplanation: false,
      }),
    ).toBe(true);
  });

  it('describes pending commands and warns before logout when a shift command is pending (BUG-059)', () => {
    expect(describePendingShiftCommand(pendingOpen).summary).toContain('200.000 đ');
    expect(describePendingShiftCommand(pendingClose).summary).toContain('250.000 đ');
    expect(describePendingShiftCommand(pendingExplain).title).toBe('lệnh gửi giải trình');
    expect(shouldWarnBeforeShiftLogout(null)).toBe(false);
    expect(shouldWarnBeforeShiftLogout(pendingClose)).toBe(true);
  });

  it('distinguishes browser storage failure from another pending command across all 3 shift actions (BUG-060)', () => {
    const quotaStorage: StorageLike = {
      getItem: () => null,
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
      removeItem: () => undefined,
      length: 0,
      key: () => null,
    };

    const openSave = savePendingShiftCommandIfAllowed(quotaStorage, pendingOpen);
    expect(openSave).toEqual({ ok: false, reason: 'storage_unavailable', blockedBy: null });
    if (!openSave.ok) {
      const openMsg = formatShiftSaveFailureMessage(openSave, { kind: 'open' });
      const closeMsg = formatShiftSaveFailureMessage(openSave, { kind: 'close', shiftId: 'shift-1' });
      const explainMsg = formatShiftSaveFailureMessage(openSave, {
        kind: 'explain',
        shiftId: 'shift-1',
      });
      for (const msg of [openMsg, closeMsg, explainMsg]) {
        expect(msg).toContain('bộ nhớ tạm');
        expect(msg).not.toContain('lệnh chờ khác');
        expect(msg).not.toContain('lệnh ca chờ khác');
      }
    }

    // When genuinely blocked by another pending command, message names that command accurately
    const normalStorage = createMemoryStorage();
    savePendingShiftCommand(normalStorage, pendingClose);
    const blocked = savePendingShiftCommandIfAllowed(normalStorage, pendingOpen);
    expect(blocked.ok).toBe(false);
    if (!blocked.ok) {
      expect(blocked.reason).toBe('blocked_by_pending');
      const msg = formatShiftSaveFailureMessage(blocked, { kind: 'open' });
      expect(msg).toContain('lệnh chốt ca');
    }
  });
});
