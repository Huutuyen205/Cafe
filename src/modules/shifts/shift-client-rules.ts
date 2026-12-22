// Pure client-side rules for SCR-09 (/shift): blind close validation, variance labels,
// Unicode explanation counting, user-scoped sessionStorage pending command persistence,
// and error classification/mapping (DEC-030).
// Does NOT import src/server or any service.ts.

import {
  formatSignedVnd,
  formatVnd,
  MAX_VND,
  type StorageLike,
} from '@/modules/orders/pos-utils';

export const SHIFT_VARIANCE_TOLERANCE = 10000;
export const EXPLANATION_MIN_CHARS = 3;
export const EXPLANATION_MAX_CHARS = 500;
export const SHIFT_POLL_INTERVAL_MS = 5000;
export const SHIFT_PENDING_STORAGE_PREFIX = 'cafe-pos:shift-pending:v1:';

export interface ShiftApiErrorBody {
  error?: {
    code?: string;
    message?: string;
  };
}

export interface VarianceDescription {
  kind: 'pending' | 'match' | 'over' | 'short';
  label: string;
  formattedAmount: string;
  fullText: string;
  exceedsTolerance: boolean;
  tone: 'neutral' | 'success' | 'danger';
}

export function describeShiftVariance(variance: number | null): VarianceDescription {
  if (variance === null || !Number.isFinite(variance)) {
    return {
      kind: 'pending',
      label: 'Chờ chốt ca',
      formattedAmount: 'Chờ chốt ca',
      fullText: 'Chờ chốt ca',
      exceedsTolerance: false,
      tone: 'neutral',
    };
  }
  const safe = Math.trunc(variance);
  const exceedsTolerance = Math.abs(safe) > SHIFT_VARIANCE_TOLERANCE;
  if (safe === 0) {
    return {
      kind: 'match',
      label: 'Khớp',
      formattedAmount: '0 đ',
      fullText: 'Khớp (0 đ)',
      exceedsTolerance: false,
      tone: 'success',
    };
  }
  if (safe > 0) {
    const formatted = formatSignedVnd(safe);
    return {
      kind: 'over',
      label: 'Thừa',
      formattedAmount: formatted,
      fullText: `Thừa (${formatted})`,
      exceedsTolerance,
      tone: exceedsTolerance ? 'danger' : 'success',
    };
  }
  const formatted = formatSignedVnd(safe);
  return {
    kind: 'short',
    label: 'Thiếu',
    formattedAmount: formatted,
    fullText: `Thiếu (${formatted})`,
    exceedsTolerance,
    tone: exceedsTolerance ? 'danger' : 'success',
  };
}

/**
 * Formats reconciliation money columns (expectedCash, countedCash) in shift history/detail.
 * Blind-close rule (Rule 1): null for an open shift MUST show "Chờ chốt ca", never "0 đ".
 */
export function formatReconciliationMoney(amount: number | null): string {
  if (amount === null || !Number.isFinite(amount)) {
    return 'Chờ chốt ca';
  }
  return formatVnd(amount);
}

/**
 * Blind close cash input validation (Rule 2):
 * Empty input is NOT treated as 0 đ — user must explicitly type "0" for 0 đ.
 */
export function parseBlindCountedCash(
  raw: string,
): { ok: true; amount: number } | { ok: false; error: string } {
  const cleaned = raw.replace(/[.\s,]/g, '').trim();
  if (!cleaned) {
    return {
      ok: false,
      error: 'Vui lòng nhập số tiền mặt thực đếm (ô trống không tự hiểu là 0 đ; muốn chốt 0 đ hãy gõ số 0).',
    };
  }
  if (!/^\d+$/.test(cleaned)) {
    return {
      ok: false,
      error: 'Số tiền mặt thực đếm chỉ được nhập chữ số nguyên không âm.',
    };
  }
  const value = Number(cleaned);
  if (!Number.isSafeInteger(value) || value < 0 || value > MAX_VND) {
    return {
      ok: false,
      error: `Số tiền vượt quá giới hạn cho phép (tối đa ${formatVnd(MAX_VND)}).`,
    };
  }
  return { ok: true, amount: value };
}

/**
 * Counts Unicode code points after trimming, matching server `reasonText(500)` in
 * `src/modules/orders/schemas.ts` (`[...text.trim()].length`).
 */
export function countExplanationChars(text: string): number {
  return [...text.trim()].length;
}

export function validateExplanationText(
  text: string,
): { valid: true; trimmed: string; length: number } | { valid: false; length: number; error: string } {
  if (text.includes('\0')) {
    return {
      valid: false,
      length: countExplanationChars(text),
      error: 'Nội dung giải trình chứa ký tự không hợp lệ.',
    };
  }
  const trimmed = text.trim();
  const length = [...trimmed].length;
  if (length < EXPLANATION_MIN_CHARS) {
    return {
      valid: false,
      length,
      error: `Lý do giải trình cần tối thiểu ${EXPLANATION_MIN_CHARS} ký tự.`,
    };
  }
  if (length > EXPLANATION_MAX_CHARS) {
    return {
      valid: false,
      length,
      error: `Lý do giải trình tối đa ${EXPLANATION_MAX_CHARS} ký tự (hiện có ${length} ký tự).`,
    };
  }
  return { valid: true, trimmed, length };
}

// === User-scoped sessionStorage persistence for uncertain shift commands (Rule 3, DEC-030) ===

interface PendingShiftCommandBase {
  version: 1;
  userId: string;
  idempotencyKey: string;
  status: 'submitting' | 'uncertain';
  createdAt: string;
}

export type PendingShiftCommand =
  | (PendingShiftCommandBase & {
      kind: 'open';
      openingCash: number;
    })
  | (PendingShiftCommandBase & {
      kind: 'close';
      shiftId: string;
      countedCash: number;
      openTableCountSnapshot: number;
    })
  | (PendingShiftCommandBase & {
      kind: 'explain';
      shiftId: string;
      explanation: string;
    });

export function getShiftPendingStorageKey(userId: string): string {
  return `${SHIFT_PENDING_STORAGE_PREFIX}${userId}`;
}

export function savePendingShiftCommand(
  storage: StorageLike,
  command: PendingShiftCommand,
): boolean {
  try {
    const key = getShiftPendingStorageKey(command.userId);
    const serialized = JSON.stringify(command);
    storage.setItem(key, serialized);
    return storage.getItem(key) === serialized;
  } catch {
    return false;
  }
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function isValidMoneyInt(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 && value <= MAX_VND;
}

export function loadPendingShiftCommand(
  storage: StorageLike,
  userId: string,
): PendingShiftCommand | null {
  const key = getShiftPendingStorageKey(userId);
  try {
    const raw = storage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PendingShiftCommand> | null;
    if (
      !parsed ||
      parsed.version !== 1 ||
      parsed.userId !== userId ||
      !isNonEmptyString(parsed.idempotencyKey) ||
      !isNonEmptyString(parsed.createdAt)
    ) {
      storage.removeItem(key);
      return null;
    }

    // Any command still marked 'submitting' after reload has an uncertain outcome.
    const status = 'uncertain' as const;

    if (parsed.kind === 'open' && isValidMoneyInt(parsed.openingCash)) {
      return {
        version: 1,
        userId,
        kind: 'open',
        idempotencyKey: parsed.idempotencyKey,
        openingCash: parsed.openingCash,
        status,
        createdAt: parsed.createdAt,
      };
    }

    if (
      parsed.kind === 'close' &&
      isNonEmptyString(parsed.shiftId) &&
      isValidMoneyInt(parsed.countedCash)
    ) {
      const openTableCountSnapshot =
        typeof parsed.openTableCountSnapshot === 'number' &&
        Number.isSafeInteger(parsed.openTableCountSnapshot) &&
        parsed.openTableCountSnapshot >= 0
          ? parsed.openTableCountSnapshot
          : 0;
      return {
        version: 1,
        userId,
        kind: 'close',
        idempotencyKey: parsed.idempotencyKey,
        shiftId: parsed.shiftId,
        countedCash: parsed.countedCash,
        openTableCountSnapshot,
        status,
        createdAt: parsed.createdAt,
      };
    }

    if (
      parsed.kind === 'explain' &&
      isNonEmptyString(parsed.shiftId) &&
      typeof parsed.explanation === 'string' &&
      parsed.explanation.trim().length > 0
    ) {
      return {
        version: 1,
        userId,
        kind: 'explain',
        idempotencyKey: parsed.idempotencyKey,
        shiftId: parsed.shiftId,
        explanation: parsed.explanation,
        status,
        createdAt: parsed.createdAt,
      };
    }

    storage.removeItem(key);
    return null;
  } catch {
    try {
      storage.removeItem(key);
    } catch {
      // ignore
    }
    return null;
  }
}

export function clearPendingShiftCommand(storage: StorageLike, userId: string): void {
  try {
    storage.removeItem(getShiftPendingStorageKey(userId));
  } catch {
    // ignore
  }
}

export function clearOtherUsersShiftPending(storage: StorageLike, currentUserId: string): void {
  const ownKey = getShiftPendingStorageKey(currentUserId);
  const toRemove: string[] = [];
  for (let i = 0; i < storage.length; i++) {
    const k = storage.key(i);
    if (k && k.startsWith(SHIFT_PENDING_STORAGE_PREFIX) && k !== ownKey) {
      toRemove.push(k);
    }
  }
  for (const k of toRemove) {
    storage.removeItem(k);
  }
}

export function clearAllShiftPending(storage: StorageLike): void {
  const toRemove: string[] = [];
  for (let i = 0; i < storage.length; i++) {
    const k = storage.key(i);
    if (k && k.startsWith(SHIFT_PENDING_STORAGE_PREFIX)) {
      toRemove.push(k);
    }
  }
  for (const k of toRemove) {
    storage.removeItem(k);
  }
}

// === BUG-057: Pure guards preventing any shift command from overwriting an unresolved pending command ===

export type ShiftActionTarget =
  | { kind: 'open' }
  | { kind: 'close'; shiftId: string }
  | { kind: 'explain'; shiftId: string };

export type ShiftActionGate =
  | { mode: 'allow_new' }
  | {
      mode: 'replay_existing';
      pending: PendingShiftCommand;
      message: string;
    }
  | {
      mode: 'blocked_by_pending';
      pending: PendingShiftCommand;
      reason: string;
      hint: string;
    };

export interface PendingShiftCommandDescription {
  title: string;
  summary: string;
  replayButtonLabel: string;
}

export function describePendingShiftCommand(
  command: PendingShiftCommand,
): PendingShiftCommandDescription {
  if (command.kind === 'open') {
    return {
      title: 'lệnh mở ca',
      summary: `lệnh mở ca (tiền đầu két ${formatVnd(command.openingCash)})`,
      replayButtonLabel: 'Thử mở ca lại (cùng khóa)',
    };
  }
  if (command.kind === 'close') {
    return {
      title: 'lệnh chốt ca',
      summary: `lệnh chốt ca (thực đếm ${formatVnd(command.countedCash)})`,
      replayButtonLabel: 'Gửi lại cùng khóa để nhận biên bản',
    };
  }
  return {
    title: 'lệnh gửi giải trình',
    summary: 'lệnh gửi giải trình chênh lệch',
    replayButtonLabel: 'Gửi lại giải trình (cùng khóa)',
  };
}

/**
 * Pure guard: only allows writing to sessionStorage when no pending command exists
 * or when updating the exact same pending command (same userId, kind, and idempotencyKey).
 */
export function canSavePendingShiftCommand(
  existing: PendingShiftCommand | null,
  incoming: PendingShiftCommand,
): boolean {
  if (!existing) return true;
  return (
    existing.userId === incoming.userId &&
    existing.kind === incoming.kind &&
    existing.idempotencyKey === incoming.idempotencyKey
  );
}

export type SavePendingShiftResult =
  | { ok: true }
  | { ok: false; reason: 'blocked_by_pending'; blockedBy: PendingShiftCommand }
  | { ok: false; reason: 'storage_unavailable'; blockedBy: null };

export function savePendingShiftCommandIfAllowed(
  storage: StorageLike,
  incoming: PendingShiftCommand,
): SavePendingShiftResult {
  const existing = loadPendingShiftCommand(storage, incoming.userId);
  if (!canSavePendingShiftCommand(existing, incoming)) {
    return { ok: false, reason: 'blocked_by_pending', blockedBy: existing! };
  }
  const saved = savePendingShiftCommand(storage, incoming);
  if (!saved) {
    return { ok: false, reason: 'storage_unavailable', blockedBy: null };
  }
  return { ok: true };
}

/**
 * BUG-060: Pure message formatter distinguishing browser storage failures from
 * another pending shift command, so storage quota errors never blame a non-existent pending command.
 */
export function formatShiftSaveFailureMessage(
  result: Exclude<SavePendingShiftResult, { ok: true }>,
  target: ShiftActionTarget,
): string {
  if (result.reason === 'storage_unavailable') {
    return 'Không lưu được khóa chống trùng vào bộ nhớ tạm của trình duyệt (bộ nhớ tạm có thể đang đầy hoặc bị chặn) nên chưa gửi yêu cầu lên máy chủ. Vui lòng giải phóng bộ nhớ trình duyệt hoặc tải lại trang rồi thử lại.';
  }
  const blocked = evaluateShiftActionGate(result.blockedBy, target);
  if (blocked.mode === 'blocked_by_pending') {
    return blocked.reason;
  }
  const desc = describePendingShiftCommand(result.blockedBy);
  return `Không thể gửi yêu cầu mới vì đang có ${desc.summary} chưa rõ kết quả.`;
}

/**
 * Pure decision function for BUG-057:
 * Determines whether a shift action (open / close / explain) can create a new key,
 * must replay the existing matching key, or is blocked by another unresolved pending shift command.
 */
export function evaluateShiftActionGate(
  pending: PendingShiftCommand | null,
  target: ShiftActionTarget,
): ShiftActionGate {
  if (!pending) {
    return { mode: 'allow_new' };
  }

  const desc = describePendingShiftCommand(pending);

  if (target.kind === 'open') {
    if (pending.kind === 'open') {
      return {
        mode: 'replay_existing',
        pending,
        message:
          'Lần mở ca trước chưa nhận được phản hồi từ máy chủ. Bấm Thử mở ca lại (cùng khóa) để xác nhận mà không mở trùng ca, hoặc chọn Bỏ lệnh chờ trước.',
      };
    }
    return {
      mode: 'blocked_by_pending',
      pending,
      reason: `Nút Mở ca tạm khóa vì đang có ${desc.summary} chưa rõ kết quả.`,
      hint: 'Hãy dùng thẻ khôi phục trên màn hình Ca làm việc để gửi lại cùng khóa cũ hoặc chọn Bỏ lệnh chờ trước.',
    };
  }

  if (target.kind === 'close') {
    if (pending.kind === 'close' && pending.shiftId === target.shiftId) {
      return {
        mode: 'replay_existing',
        pending,
        message: `Đang có ${desc.summary} chưa rõ kết quả cho ca này. Hãy gửi lại cùng khóa cũ để nhận đúng biên bản đối soát hoặc chọn Bỏ lệnh chờ trước.`,
      };
    }
    return {
      mode: 'blocked_by_pending',
      pending,
      reason: `Nút Chốt ca mù tạm khóa vì đang có ${desc.summary} chưa rõ kết quả.`,
      hint: 'Hãy dùng thẻ khôi phục ở phía trên để gửi lại cùng khóa cũ hoặc chọn Bỏ lệnh chờ trước.',
    };
  }

  // target.kind === 'explain'
  if (pending.kind === 'explain' && pending.shiftId === target.shiftId) {
    return {
      mode: 'replay_existing',
      pending,
      message:
        'Lần gửi giải trình trước chưa nhận được phản hồi từ máy chủ. Hãy bấm Gửi lại giải trình (cùng khóa) để xác nhận hoặc chọn Bỏ lệnh chờ trước.',
    };
  }
  return {
    mode: 'blocked_by_pending',
    pending,
    reason: `Biểu mẫu giải trình tạm khóa vì đang có ${desc.summary} chưa rõ kết quả.`,
    hint: 'Hãy dùng thẻ khôi phục ở phía trên để gửi lại cùng khóa cũ hoặc chọn Bỏ lệnh chờ trước.',
  };
}

export interface TopPendingBannerInput {
  pending: PendingShiftCommand | null;
  activeTab: 'current' | 'history';
  initialLoading: boolean;
  hasSucceededOnce: boolean;
  hasOpenShift: boolean;
  pendingExplanationShiftId: string | null;
  closedReceiptId: string | null;
  closedReceiptRequiresExplanation: boolean;
}

/**
 * Pure rule ensuring the user is NEVER trapped with a hidden pending shift command:
 * returns true whenever the top-level recovery card on /shift must be shown.
 */
export function shouldShowTopPendingBanner(input: TopPendingBannerInput): boolean {
  const { pending } = input;
  if (!pending) return false;

  if (input.activeTab !== 'current' || input.initialLoading || !input.hasSucceededOnce) {
    return true;
  }

  if (pending.kind === 'close') {
    return true;
  }

  if (pending.kind === 'open') {
    const inlineOpenFormVisible =
      !input.closedReceiptId && !input.pendingExplanationShiftId && !input.hasOpenShift;
    return !inlineOpenFormVisible;
  }

  const explainFormMountedForReceipt =
    input.closedReceiptId === pending.shiftId && input.closedReceiptRequiresExplanation;
  const explainFormMountedForPending =
    !input.closedReceiptId && input.pendingExplanationShiftId === pending.shiftId;
  return !(explainFormMountedForReceipt || explainFormMountedForPending);
}

/**
 * BUG-059: Mirrors `shouldWarnBeforeLogout` (BUG-026) for unresolved shift commands.
 */
export function shouldWarnBeforeShiftLogout(pending: PendingShiftCommand | null): boolean {
  return pending !== null;
}

/**
 * DEC-030:
 * - Definite 4xx business rejections (400, 404, 409, 422, 429) did NOT write data -> clear key.
 * - 401, 403, 5xx, network errors, timeouts (status === null) -> keep key for safe replay.
 */
export function shouldKeepShiftKeyOnError(status: number | null): boolean {
  if (status === null) return true;
  if (status === 401 || status === 403) return true;
  if (status >= 500) return true;
  if (status >= 400 && status < 500) return false;
  return true;
}

export interface MappedShiftError {
  code: string;
  message: string;
  shouldReload: boolean;
  shouldCloseModal: boolean;
  keepPendingKey: boolean;
}

export function mapShiftError(
  status: number,
  body: ShiftApiErrorBody | null,
  fallback = 'Thao tác ca làm việc không thành công. Vui lòng thử lại.',
): MappedShiftError {
  const code = body?.error?.code ?? '';
  const serverMessage = body?.error?.message?.trim();
  const keepPendingKey = shouldKeepShiftKeyOnError(status);

  if (status === 401 || code === 'AUTH_REQUIRED' || code === 'SESSION_INVALID') {
    return {
      code: code || 'AUTH_REQUIRED',
      message: 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.',
      shouldReload: false,
      shouldCloseModal: false,
      keepPendingKey: true,
    };
  }
  if (status === 403 || code === 'FORBIDDEN') {
    return {
      code: 'FORBIDDEN',
      message: serverMessage || 'Bạn không có quyền thực hiện thao tác này.',
      shouldReload: false,
      shouldCloseModal: false,
      keepPendingKey: true,
    };
  }
  if (code === 'SHIFT_NOT_OPEN') {
    return {
      code: 'SHIFT_NOT_OPEN',
      message: 'Ca làm việc này đã được đóng hoặc không còn mở. Hệ thống đã tải lại trạng thái mới nhất.',
      shouldReload: true,
      shouldCloseModal: true,
      keepPendingKey: false,
    };
  }
  if (code === 'SHIFT_ALREADY_OPEN') {
    return {
      code: 'SHIFT_ALREADY_OPEN',
      message: 'Hiện đã có ca làm việc đang mở. Hệ thống đã tải lại thông tin ca hiện tại.',
      shouldReload: true,
      shouldCloseModal: true,
      keepPendingKey: false,
    };
  }
  if (code === 'EXPLANATION_REQUIRED') {
    return {
      code: 'EXPLANATION_REQUIRED',
      message:
        'Ca trước có chênh lệch trên 10.000 đ chưa giải trình. Vui lòng hoàn tất giải trình trước khi mở ca mới.',
      shouldReload: true,
      shouldCloseModal: true,
      keepPendingKey: false,
    };
  }
  if (code === 'EXPLANATION_ALREADY_SUBMITTED') {
    return {
      code: 'EXPLANATION_ALREADY_SUBMITTED',
      message: 'Ca này đã được gửi giải trình trước đó và không thể sửa lại. Hệ thống đã cập nhật trạng thái mới nhất.',
      shouldReload: true,
      shouldCloseModal: true,
      keepPendingKey: false,
    };
  }
  if (code === 'EXPLANATION_NOT_REQUIRED') {
    return {
      code: 'EXPLANATION_NOT_REQUIRED',
      message: 'Ca này có chênh lệch trong ngưỡng ±10.000 đ nên không cần gửi giải trình.',
      shouldReload: true,
      shouldCloseModal: true,
      keepPendingKey: false,
    };
  }
  if (code === 'IDEMPOTENCY_CONFLICT') {
    return {
      code: 'IDEMPOTENCY_CONFLICT',
      message: 'Khóa gửi trước đang xung đột với nội dung mới. Hệ thống đã tải lại trạng thái ca mới nhất.',
      shouldReload: true,
      shouldCloseModal: true,
      keepPendingKey: false,
    };
  }
  if (status === 404 || code === 'NOT_FOUND') {
    return {
      code: 'NOT_FOUND',
      message: serverMessage || 'Không tìm thấy ca làm việc yêu cầu. Hệ thống đã tải lại trạng thái mới nhất.',
      shouldReload: true,
      shouldCloseModal: true,
      keepPendingKey: false,
    };
  }
  if (status === 400 || code === 'VALIDATION_ERROR') {
    return {
      code: 'VALIDATION_ERROR',
      message: serverMessage || 'Dữ liệu nhập chưa hợp lệ. Vui lòng kiểm tra lại.',
      shouldReload: false,
      shouldCloseModal: false,
      keepPendingKey: false,
    };
  }
  if (status >= 500) {
    return {
      code: code || `HTTP_${status}`,
      message:
        serverMessage ||
        'Máy chủ gặp lỗi trong lúc xử lý. Dữ liệu và khóa gửi đã được giữ nguyên — vui lòng bấm Thử lại.',
      shouldReload: false,
      shouldCloseModal: false,
      keepPendingKey: true,
    };
  }
  return {
    code: code || (status ? `HTTP_${status}` : 'UNKNOWN_ERROR'),
    message: serverMessage || fallback,
    shouldReload: false,
    shouldCloseModal: false,
    keepPendingKey,
  };
}
