import type { CatalogDto, ItemDto, ModifierDto } from '@/modules/catalog/schemas';

export const MAX_VND = 2147483647;
export const MAX_IMAGE_BYTES = 4 * 1024 * 1024; // 4 MiB
export const MAX_IMAGE_PIXELS = 20_000_000; // 20 MP
export const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
export const ALLOWED_IMAGE_ACCEPT = ALLOWED_IMAGE_TYPES.join(',');

export type AllowedImageMimeType = (typeof ALLOWED_IMAGE_TYPES)[number];

export interface ItemImageResponseDto {
  imageUrl: string | null;
  cleanupPending: boolean;
}

export function normalizeImageMimeType(type: string): AllowedImageMimeType | null {
  const clean = type.split(';')[0]?.trim().toLowerCase() ?? '';
  if (clean === 'image/jpeg' || clean === 'image/png' || clean === 'image/webp') {
    return clean;
  }
  return null;
}

export function buildCurrentImageHeader(imageUrl?: string | null): string {
  const trimmed = imageUrl?.trim();
  return trimmed && trimmed.length > 0 ? trimmed : 'none';
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return '0 B';
  if (bytes < 1024) return `${Math.trunc(bytes)} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1).replace('.', ',')} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2).replace('.', ',')} MB`;
}

export function validateSelectedImageFile(file: File): string | null {
  if (!normalizeImageMimeType(file.type)) {
    return 'Chỉ hỗ trợ ảnh định dạng JPEG, PNG hoặc WebP tĩnh.';
  }
  if (file.size <= 0) {
    return 'Tệp ảnh rỗng hoặc không hợp lệ.';
  }
  if (file.size > MAX_IMAGE_BYTES) {
    return 'Ảnh không được vượt quá 4 MB.';
  }
  return null;
}

export function validateImageDimensions(width: number, height: number): string | null {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    return 'Không đọc được kích thước ảnh. Vui lòng chọn tệp ảnh hợp lệ.';
  }
  if (width * height > MAX_IMAGE_PIXELS) {
    return 'Ảnh vượt quá giới hạn 20 triệu điểm ảnh. Vui lòng chọn ảnh có độ phân giải nhỏ hơn.';
  }
  return null;
}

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
  if (code === 'IMAGE_CHANGED') {
    return {
      code: 'IMAGE_CHANGED',
      message:
        serverMessage ||
        'Ảnh của món đã được thay đổi ở phiên khác. Vui lòng tải lại thực đơn trước khi thao tác tiếp.',
    };
  }
  if (code === 'ITEM_ARCHIVED') {
    return {
      code: 'ITEM_ARCHIVED',
      message: 'Món đã ở trạng thái Ngừng bán. Hãy mở Sửa món để kích hoạt lại trước.',
    };
  }
  if (status === 413 || code === 'IMAGE_TOO_LARGE') {
    return {
      code: 'IMAGE_TOO_LARGE',
      message: serverMessage || 'Ảnh không được vượt quá 4 MB.',
    };
  }
  if (code === 'INVALID_IMAGE') {
    return {
      code: 'INVALID_IMAGE',
      message:
        serverMessage || 'Chọn ảnh JPEG, PNG hoặc WebP tĩnh, tối đa 20 triệu điểm ảnh.',
    };
  }
  if (code === 'IMAGE_STORAGE_UNAVAILABLE') {
    return {
      code: 'IMAGE_STORAGE_UNAVAILABLE',
      message: serverMessage || 'Chưa kết nối được kho ảnh. Vui lòng thử lại sau.',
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
