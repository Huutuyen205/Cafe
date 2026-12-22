import type { FloorArea, FloorDto, FloorTable } from '@/modules/floor/schemas';

export const MAX_SORT_ORDER = 2147483647;

export interface FloorApiErrorBody {
  error?: {
    code?: string;
    message?: string;
  };
}

export function formatVnd(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.trunc(amount) : 0;
  const sign = safe < 0 ? '-' : '';
  const digits = String(Math.abs(safe)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${sign}${digits} đ`;
}

export function parseSortOrder(raw: string): number | null {
  const trimmed = raw.trim();
  if (!/^\d+$/.test(trimmed)) return null;
  const value = Number(trimmed);
  if (!Number.isSafeInteger(value) || value < 0 || value > MAX_SORT_ORDER) return null;
  return value;
}

export function formatElapsedMinutes(submittedAt: string, nowMs: number): string {
  const startMs = Date.parse(submittedAt);
  if (!Number.isFinite(startMs)) return 'Vừa mở';
  const mins = Math.max(0, Math.floor((nowMs - startMs) / 60000));
  if (mins < 1) return 'Vừa mở';
  if (mins < 60) return `${mins} phút`;
  const hours = Math.floor(mins / 60);
  const rem = mins % 60;
  return rem === 0 ? `${hours} giờ` : `${hours}g ${rem}p`;
}

export function formatTimeVn(date: Date): string {
  return new Intl.DateTimeFormat('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(date);
}

export function countFloorStats(floor: FloorDto): { total: number; occupied: number } {
  let total = 0;
  let occupied = 0;
  for (const area of floor.areas) {
    for (const table of area.tables) {
      total += 1;
      if (table.status === 'OCCUPIED') occupied += 1;
    }
  }
  return { total, occupied };
}

export function countAreaStats(area: FloorArea): {
  total: number;
  active: number;
  occupied: number;
} {
  let active = 0;
  let occupied = 0;
  for (const table of area.tables) {
    if (table.active) active += 1;
    if (table.status === 'OCCUPIED') occupied += 1;
  }
  return { total: area.tables.length, active, occupied };
}

export function mapFloorError(
  status: number,
  body: FloorApiErrorBody | null,
  fallback = 'Thao tác không thành công. Vui lòng thử lại.',
): { code: string; message: string; shouldReload: boolean } {
  const code = body?.error?.code ?? '';
  const serverMessage = body?.error?.message?.trim();

  if (status === 401 || code === 'AUTH_REQUIRED' || code === 'SESSION_INVALID') {
    return {
      code: code || 'AUTH_REQUIRED',
      message: 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.',
      shouldReload: false,
    };
  }
  if (status === 403 || code === 'FORBIDDEN') {
    return {
      code: 'FORBIDDEN',
      message: serverMessage || 'Bạn không có quyền thực hiện thao tác này.',
      shouldReload: false,
    };
  }
  if (status === 404 || code === 'NOT_FOUND') {
    return {
      code: 'NOT_FOUND',
      message: 'Không tìm thấy khu vực hoặc bàn yêu cầu. Sơ đồ sẽ được làm mới.',
      shouldReload: true,
    };
  }
  if (code === 'TABLE_OCCUPIED') {
    return {
      code: 'TABLE_OCCUPIED',
      message:
        serverMessage ||
        'Không thể tạm ngưng hoặc chuyển khu vì đang có bàn phục vụ khách. Vui lòng thu tiền hoặc chuyển bàn trước.',
      shouldReload: true,
    };
  }
  if (code === 'TABLE_CHANGED') {
    return {
      code: 'TABLE_CHANGED',
      message:
        serverMessage ||
        'Bàn vừa được chuyển sang khu vực khác ở thiết bị khác. Sơ đồ đã được làm mới, vui lòng kiểm tra lại.',
      shouldReload: true,
    };
  }
  if (code === 'NAME_TAKEN') {
    return {
      code: 'NAME_TAKEN',
      message: 'Tên này đã tồn tại. Vui lòng đặt tên khác.',
      shouldReload: false,
    };
  }
  if (status === 400 || code === 'VALIDATION_ERROR') {
    return {
      code: 'VALIDATION_ERROR',
      message: serverMessage || 'Vui lòng nhập tên hợp lệ, chọn khu vực và thứ tự hiển thị ≥ 0.',
      shouldReload: false,
    };
  }
  return {
    code: code || 'UNKNOWN_ERROR',
    message: serverMessage || fallback,
    shouldReload: false,
  };
}

export type EditableTableContext = {
  table: FloorTable;
  areaId: string;
};
