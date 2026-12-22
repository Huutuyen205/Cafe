import type { CatalogDto, ItemDto, ModifierDto } from '@/modules/catalog/schemas';

export const MAX_VND = 2147483647;

export type CategoryDto = CatalogDto['categories'][number];
export type CategoryStatus = CategoryDto['status'];
export type ItemStatus = ItemDto['status'];
export type ModifierStatus = ModifierDto['status'];

export interface FlattenedItem extends ItemDto {
  categoryId: string;
  categoryName: string;
  categoryStatus: CategoryStatus;
}

export const CATEGORY_STATUS_LABELS: Record<CategoryStatus, string> = {
  ACTIVE: 'Đang hiển thị',
  HIDDEN: 'Đang ẩn',
};

export const ITEM_STATUS_LABELS: Record<ItemStatus, string> = {
  AVAILABLE: 'Còn bán',
  OUT_OF_STOCK: 'Hết hàng',
  ARCHIVED: 'Ngừng bán',
};

export const MODIFIER_STATUS_LABELS: Record<ModifierStatus, string> = {
  AVAILABLE: 'Còn hàng',
  OUT_OF_STOCK: 'Hết hàng',
};

export function formatVnd(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.trunc(amount) : 0;
  const sign = safe < 0 ? '-' : '';
  const digits = String(Math.abs(safe)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${sign}${digits} đ`;
}

export function parseVndInput(raw: string): number | null {
  const trimmed = raw.trim();
  if (!/^\d+$/.test(trimmed)) return null;
  const value = Number(trimmed);
  if (!Number.isSafeInteger(value) || value < 0 || value > MAX_VND) return null;
  return value;
}

export interface ApiErrorBody {
  error?: {
    code?: string;
    message?: string;
  };
}

export function mapCatalogError(
  status: number,
  body: ApiErrorBody | null,
  fallback = 'Thao tác không thành công. Vui lòng thử lại.',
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
      message: serverMessage || 'Bạn không có quyền thực hiện thao tác này.',
    };
  }
  if (status === 404 || code === 'NOT_FOUND') {
    return {
      code: 'NOT_FOUND',
      message: 'Không tìm thấy dữ liệu yêu cầu. Danh sách sẽ được làm mới.',
    };
  }
  if (code === 'CODE_TAKEN') {
    return {
      code: 'CODE_TAKEN',
      message: 'Mã món này đã tồn tại. Vui lòng chọn mã khác.',
    };
  }
  if (code === 'NAME_TAKEN') {
    return {
      code: 'NAME_TAKEN',
      message: 'Tên này đã được sử dụng. Vui lòng chọn tên khác.',
    };
  }
  if (code === 'PRICE_VERSION_CONFLICT') {
    return {
      code: 'PRICE_VERSION_CONFLICT',
      message:
        serverMessage ||
        'Giá hoặc kích cỡ của món đã được cập nhật ở phiên khác. Dữ liệu đang mở đã cũ — vui lòng tải lại bản mới nhất trước khi sửa tiếp.',
    };
  }
  if (code === 'ITEM_ARCHIVED') {
    return {
      code: 'ITEM_ARCHIVED',
      message: 'Món đã ở trạng thái Ngừng bán. Hãy mở Sửa món để kích hoạt lại trước.',
    };
  }
  if (status === 400 || code === 'VALIDATION_ERROR') {
    return {
      code: 'VALIDATION_ERROR',
      message:
        serverMessage || 'Vui lòng kiểm tra lại tên, mã món và giá bán (số nguyên VND ≥ 0).',
    };
  }
  return {
    code: code || 'UNKNOWN_ERROR',
    message: serverMessage || fallback,
  };
}

export function flattenCatalogItems(catalog: CatalogDto): FlattenedItem[] {
  const items: FlattenedItem[] = [];
  for (const cat of catalog.categories) {
    for (const item of cat.items) {
      items.push({
        ...item,
        categoryId: cat.id,
        categoryName: cat.name,
        categoryStatus: cat.status,
      });
    }
  }
  return items;
}
