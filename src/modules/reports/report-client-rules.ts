// Pure client-side rules for SCR-10 (/admin/reports): Vietnam timezone date presets,
// date range validation, big-integer vi-VN formatting, division-by-zero safe metrics,
// void labels, and safe AuditLog action + JSON detail presentation.
// Does NOT import src/server or any service.ts.

import { formatDateTimeVn, PAYMENT_METHOD_LABELS, type PaymentMethod } from '@/modules/orders/pos-utils';
import type { VoidsDto } from '@/modules/reports/schemas';
import { describeShiftVariance } from '@/modules/shifts/shift-client-rules';

const VN_OFFSET_MS = 7 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const MIN_REPORT_DATE = '2000-01-01';

const viNumberFormatter = new Intl.NumberFormat('vi-VN', {
  maximumFractionDigits: 0,
});

const viPercentFormatter = new Intl.NumberFormat('vi-VN', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

/**
 * Formats integer VND amounts using vi-VN grouping, supporting totals exceeding
 * 2.147.483.647 đ (DEC-041, Rule 10).
 */
export function formatReportVnd(amount: number): string {
  if (!Number.isFinite(amount)) return '—';
  const safe = Math.trunc(amount);
  return `${viNumberFormatter.format(safe)} đ`;
}

export function formatReportCount(count: number): string {
  if (!Number.isFinite(count)) return '—';
  return viNumberFormatter.format(Math.trunc(count));
}

/**
 * Computes today's YYYY-MM-DD strictly in Vietnam timezone (UTC+7, Asia/Ho_Chi_Minh),
 * independent of the browser/machine timezone (Rule 9).
 */
export function getVnTodayIso(now: Date = new Date()): string {
  return new Date(now.getTime() + VN_OFFSET_MS).toISOString().slice(0, 10);
}

/**
 * Pure calendar day arithmetic on YYYY-MM-DD using UTC midnight (no DST/timezone drift).
 */
export function addIsoDays(isoDate: string, deltaDays: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const utcMs = Date.UTC(y!, m! - 1, d!) + deltaDays * DAY_MS;
  return new Date(utcMs).toISOString().slice(0, 10);
}

export type ReportDatePresetKey = 'today' | 'yesterday' | 'last7days' | 'thisMonth';

export const REPORT_DATE_PRESETS: readonly { key: ReportDatePresetKey; label: string }[] = [
  { key: 'today', label: 'Hôm nay' },
  { key: 'yesterday', label: 'Hôm qua' },
  { key: 'last7days', label: '7 ngày qua' },
  { key: 'thisMonth', label: 'Tháng này' },
];

export function getVnDatePresetRange(
  preset: ReportDatePresetKey,
  now: Date = new Date(),
): { from: string; to: string } {
  const today = getVnTodayIso(now);
  switch (preset) {
    case 'today':
      return { from: today, to: today };
    case 'yesterday': {
      const yesterday = addIsoDays(today, -1);
      return { from: yesterday, to: yesterday };
    }
    case 'last7days':
      return { from: addIsoDays(today, -6), to: today };
    case 'thisMonth':
      return { from: `${today.slice(0, 8)}01`, to: today };
  }
}

export function detectActiveDatePreset(
  from: string,
  to: string,
  now: Date = new Date(),
): ReportDatePresetKey | null {
  for (const preset of REPORT_DATE_PRESETS) {
    const range = getVnDatePresetRange(preset.key, now);
    if (range.from === from && range.to === to) {
      return preset.key;
    }
  }
  return null;
}

function isValidIsoCalendarDate(isoDate: string): boolean {
  if (!ISO_DATE_RE.test(isoDate)) return false;
  const [y, m, d] = isoDate.split('-').map(Number);
  if (!y || !m || !d) return false;
  const check = new Date(Date.UTC(y, m - 1, d));
  return (
    check.getUTCFullYear() === y &&
    check.getUTCMonth() === m - 1 &&
    check.getUTCDate() === d
  );
}

export function validateReportDateRange(
  from: string,
  to: string,
): { valid: true } | { valid: false; error: string } {
  if (!from || !to) {
    return { valid: false, error: 'Vui lòng chọn đầy đủ Từ ngày và Đến ngày.' };
  }
  if (!isValidIsoCalendarDate(from) || !isValidIsoCalendarDate(to)) {
    return { valid: false, error: 'Định dạng ngày không hợp lệ (cần YYYY-MM-DD).' };
  }
  if (from < MIN_REPORT_DATE || to < MIN_REPORT_DATE) {
    return { valid: false, error: 'Ngày báo cáo phải từ 01/01/2000 trở đi.' };
  }
  if (from > to) {
    return {
      valid: false,
      error: 'Ngày bắt đầu không được lớn hơn ngày kết thúc.',
    };
  }
  return { valid: true };
}

export function formatIsoDateVn(isoDate: string): string {
  if (!ISO_DATE_RE.test(isoDate)) return isoDate;
  const [y, m, d] = isoDate.split('-');
  return `${d}/${m}/${y}`;
}

/**
 * Rule 10: Average order value returns "—" when orderCount === 0 (never divides by 0).
 */
export function formatAverageOrderValue(total: number, orderCount: number): string {
  if (!Number.isFinite(total) || !Number.isFinite(orderCount) || orderCount <= 0) {
    return '—';
  }
  return formatReportVnd(Math.round(total / orderCount));
}

/**
 * Rule 10: Payment method share returns "—" when totalAmount === 0 (never divides by 0).
 */
export function formatPaymentShare(amount: number, totalAmount: number): string {
  if (!Number.isFinite(amount) || !Number.isFinite(totalAmount) || totalAmount <= 0) {
    return '—';
  }
  const pct = (amount / totalAmount) * 100;
  return `${viPercentFormatter.format(pct)}%`;
}

export function getPaymentMethodLabel(method: PaymentMethod): string {
  return PAYMENT_METHOD_LABELS[method] ?? method;
}

// === Voids helpers (Rule 11) ===

export function formatVoidKindLabel(kind: VoidsDto['items'][number]['kind']): string {
  return kind === 'ORDER' ? 'Hủy cả đơn' : 'Hủy món lẻ';
}

export function formatVoidItemDisplay(
  item: Pick<VoidsDto['items'][number], 'kind' | 'itemName' | 'quantity'>,
): string {
  if (item.kind === 'ORDER') {
    return 'Cả đơn';
  }
  const name = item.itemName?.trim() || 'Món lẻ';
  if (typeof item.quantity === 'number' && Number.isFinite(item.quantity)) {
    return `${name} × ${item.quantity}`;
  }
  return name;
}

export function formatVoidTableDisplay(tableName: string | null): string {
  const trimmed = tableName?.trim();
  return trimmed ? trimmed : 'Mang đi';
}

// === AuditLog labels & safe detail parser (Rule 12, HOP-DONG-API §6.2) ===

export const AUDIT_ACTION_LABELS: Readonly<Record<string, string>> = {
  SHIFT_OPEN: 'Mở ca làm việc',
  SHIFT_CLOSE: 'Chốt ca mù',
  SHIFT_EXPLAIN: 'Giải trình lệch két',
  ORDER_CREATE: 'Tạo đơn hàng',
  ORDER_ADD_ITEMS: 'Gọi thêm món',
  ORDER_PAY: 'Thu tiền đơn',
  ORDER_TRANSFER: 'Chuyển bàn',
  ORDER_SPLIT: 'Tách bàn',
  ORDER_MERGE: 'Gộp bàn',
  ORDER_VOID: 'Hủy cả đơn',
  ORDER_ITEM_VOID: 'Hủy món lẻ',
  DISCOUNT_APPLY: 'Áp dụng giảm giá',
  DISCOUNT_REMOVE: 'Gỡ giảm giá',
  PRICE_CREATE: 'Tạo giá bán mới',
  PRICE_UPDATE: 'Cập nhật giá bán',
  USER_CREATED: 'Tạo tài khoản nhân sự',
  USER_UPDATED: 'Cập nhật nhân sự',
  USER_LOCKED: 'Khóa tài khoản',
  USER_PIN_SET: 'Cài / đổi mã PIN',
  PIN_FAILED: 'Nhập sai mã PIN',
  PIN_LOCKOUT: 'Khóa tạm mã PIN',
};

export const AUDIT_ACTION_OPTIONS: readonly { value: string; label: string }[] = Object.entries(
  AUDIT_ACTION_LABELS,
).map(([value, label]) => ({ value, label }));

export function getAuditActionLabel(action: string): string {
  return AUDIT_ACTION_LABELS[action] ?? action;
}

const TARGET_TYPE_LABELS: Readonly<Record<string, string>> = {
  Order: 'Đơn hàng',
  OrderItem: 'Món trong đơn',
  Shift: 'Ca làm việc',
  User: 'Nhân sự',
  MenuItem: 'Món thực đơn',
  Modifier: 'Topping',
  Category: 'Danh mục',
  Area: 'Khu vực',
  Table: 'Bàn',
};

export function getAuditTargetTypeLabel(targetType: string): string {
  return TARGET_TYPE_LABELS[targetType] ?? targetType;
}

const DETAIL_KEY_LABELS: Readonly<Record<string, string>> = {
  openingCash: 'Tiền đầu két',
  expectedCash: 'Tiền sổ sách',
  countedCash: 'Tiền thực đếm',
  variance: 'Chênh lệch',
  handoverCount: 'Số bàn bàn giao',
  explanation: 'Lý do giải trình',
  code: 'Mã đơn',
  tableName: 'Bàn',
  reason: 'Lý do',
  subtotal: 'Tạm tính',
  total: 'Tổng cộng',
  targetSubtotal: 'Tạm tính đơn đích',
  targetTotal: 'Tổng đơn đích',
  amount: 'Số tiền',
  quantity: 'Số lượng',
  voidedAt: 'Thời điểm hủy',
  type: 'Loại giảm giá',
  value: 'Giá trị giảm',
  name: 'Tên',
  before: 'Trước khi sửa',
  after: 'Sau khi sửa',
  items: 'Món tách',
  basePrice: 'Giá gốc',
  price: 'Giá',
  sizes: 'Kích cỡ',
  extraPrice: 'Phụ phí',
  status: 'Trạng thái',
};

// Internal ids stay in the stored log but mean nothing to the owner (BUG-070).
const INTERNAL_DETAIL_KEYS = new Set(['orderId', 'targetOrderId', 'itemId']);

const MONEY_DETAIL_KEYS = new Set([
  'openingCash',
  'expectedCash',
  'countedCash',
  'subtotal',
  'total',
  'targetSubtotal',
  'targetTotal',
  'amount',
  'basePrice',
  'price',
  'extraPrice',
]);

const SIZE_STATUS_LABELS: Readonly<Record<string, string>> = {
  ACTIVE: 'Đang dùng',
  INACTIVE: 'Ngừng dùng',
  AVAILABLE: 'Còn bán',
  OUT_OF_STOCK: 'Hết hàng',
  ARCHIVED: 'Ngừng bán',
};

function formatPriceSnapshotValue(value: unknown): string {
  if (value === null) return 'Chưa có';
  if (typeof value === 'number') return formatReportVnd(value);
  if (typeof value === 'string') return value;
  if (typeof value !== 'object') return String(value);

  const obj = value as Record<string, unknown>;
  const parts: string[] = [];

  if (typeof obj.basePrice === 'number') {
    parts.push(`Giá gốc: ${formatReportVnd(obj.basePrice)}`);
  }
  if (typeof obj.price === 'number') {
    parts.push(`Giá: ${formatReportVnd(obj.price)}`);
  }
  if (Array.isArray(obj.sizes)) {
    const sizeTexts = obj.sizes.map((entry) => {
      if (!entry || typeof entry !== 'object') return String(entry);
      const s = entry as Record<string, unknown>;
      const sName = typeof s.name === 'string' ? s.name : '?';
      const sExtra =
        typeof s.extraPrice === 'number' ? `+${formatReportVnd(s.extraPrice)}` : '';
      const sStatus =
        typeof s.status === 'string' && SIZE_STATUS_LABELS[s.status]
          ? ` (${SIZE_STATUS_LABELS[s.status]})`
          : '';
      return `${sName} ${sExtra}${sStatus}`.trim();
    });
    parts.push(sizeTexts.length > 0 ? `Cỡ: ${sizeTexts.join(', ')}` : 'Cỡ: không có');
  }

  if (parts.length > 0) {
    return parts.join(' · ');
  }
  return JSON.stringify(value);
}

function formatDetailFieldValue(
  key: string,
  value: unknown,
  parentObj: Record<string, unknown>,
): string {
  if (value === null || value === undefined) {
    if (key === 'tableName') return 'Mang đi';
    if (key === 'before') return 'Tạo mới';
    return '—';
  }
  if (key === 'variance' && typeof value === 'number') {
    return describeShiftVariance(value).fullText;
  }
  if (key === 'type' && typeof value === 'string') {
    if (value === 'PERCENT') return 'Phần trăm (%)';
    if (value === 'AMOUNT') return 'Số tiền (VND)';
    return value;
  }
  if (key === 'value' && typeof value === 'number') {
    if (parentObj.type === 'PERCENT') return `${value}%`;
    if (parentObj.type === 'AMOUNT') return formatReportVnd(value);
    return formatReportCount(value);
  }
  if (key === 'voidedAt' && typeof value === 'string') {
    return formatDateTimeVn(value);
  }
  if (key === 'before' || key === 'after') {
    return formatPriceSnapshotValue(value);
  }
  if (key === 'items' && Array.isArray(value)) {
    return `${value.length} dòng món`;
  }
  if (MONEY_DETAIL_KEYS.has(key) && typeof value === 'number') {
    return formatReportVnd(value);
  }
  if (typeof value === 'boolean') {
    return value ? 'Có' : 'Không';
  }
  if (typeof value === 'number') {
    return formatReportCount(value);
  }
  if (typeof value === 'string') {
    return value;
  }
  return JSON.stringify(value);
}

export type ParsedAuditDetail =
  | { kind: 'entries'; entries: { label: string; value: string }[] }
  | { kind: 'text'; text: string };

/**
 * Rule 12:
 * - If detail is valid JSON object, return Vietnamese label/value pairs (pure strings, no HTML).
 * - If plain text, non-object JSON, or malformed JSON, return verbatim plain text.
 */
export function parseAuditDetail(detail: string): ParsedAuditDetail {
  const trimmed = detail.trim();
  if (!trimmed.startsWith('{')) {
    return { kind: 'text', text: detail };
  }
  try {
    const parsed: unknown = JSON.parse(trimmed);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { kind: 'text', text: detail };
    }
    const obj = parsed as Record<string, unknown>;
    const entries: { label: string; value: string }[] = [];
    for (const [k, v] of Object.entries(obj)) {
      if (v === undefined || INTERNAL_DETAIL_KEYS.has(k)) continue;
      entries.push({
        label: DETAIL_KEY_LABELS[k] ?? k,
        value: formatDetailFieldValue(k, v, obj),
      });
    }
    if (entries.length === 0) {
      return { kind: 'text', text: detail };
    }
    return { kind: 'entries', entries };
  } catch {
    return { kind: 'text', text: detail };
  }
}

export interface ReportApiErrorBody {
  error?: {
    code?: string;
    message?: string;
  };
}

export function mapReportError(
  status: number,
  body: ReportApiErrorBody | null,
  fallback = 'Không tải được dữ liệu báo cáo. Vui lòng thử lại.',
): { code: string; message: string } {
  const code = body?.error?.code ?? '';
  const serverMessage = body?.error?.message?.trim();

  if (status === 401 || code === 'AUTH_REQUIRED' || code === 'SESSION_INVALID') {
    return {
      code: code || 'AUTH_REQUIRED',
      message: 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.',
    };
  }
  if (status === 403 || code === 'FORBIDDEN') {
    return {
      code: 'FORBIDDEN',
      message: serverMessage || 'Báo cáo và nhật ký chỉ dành cho Chủ quán và Quản lý.',
    };
  }
  if (status === 400 || code === 'VALIDATION_ERROR') {
    return {
      code: 'VALIDATION_ERROR',
      message:
        serverMessage ||
        'Khoảng ngày hoặc bộ lọc không hợp lệ (ngày bắt đầu phải nhỏ hơn hoặc bằng ngày kết thúc).',
    };
  }
  if (status === 404 || code === 'NOT_FOUND') {
    return {
      code: 'NOT_FOUND',
      message: serverMessage || 'Không tìm thấy dữ liệu yêu cầu.',
    };
  }
  return {
    code: code || (status ? `HTTP_${status}` : 'UNKNOWN_ERROR'),
    message: serverMessage || fallback,
  };
}
