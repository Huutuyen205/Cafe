import { z } from 'zod';

export const USER_ROLES = ['OWNER', 'MANAGER', 'CASHIER', 'BARISTA'] as const;
export type UserRoleType = (typeof USER_ROLES)[number];

export const USER_STATUSES = ['ACTIVE', 'LOCKED'] as const;
export type UserStatusType = (typeof USER_STATUSES)[number];

export const ROLE_LABELS: Record<UserRoleType, string> = {
  OWNER: 'Chủ quán',
  MANAGER: 'Quản lý',
  CASHIER: 'Thu ngân',
  BARISTA: 'Pha chế',
};

export const STATUS_LABELS: Record<UserStatusType, string> = {
  ACTIVE: 'Đang hoạt động',
  LOCKED: 'Đã khóa',
};

export const LoginSchema = z.object({
  username: z
    .string()
    .trim()
    .min(3, 'Tên đăng nhập tối thiểu 3 ký tự.')
    .max(50, 'Tên đăng nhập tối đa 50 ký tự.')
    .regex(/^\P{Cc}+$/u, 'Tên đăng nhập có ký tự không hợp lệ.'),
  password: z
    .string()
    .min(1, 'Vui lòng nhập mật khẩu.')
    .max(128, 'Mật khẩu quá dài.'),
});

export const PinCodeSchema = z
  .string()
  .trim()
  .regex(/^[0-9]{6}$/, 'Mã PIN duyệt phải gồm đúng 6 chữ số.');

export const CreateUserSchema = z.object({
  username: z
    .string()
    .trim()
    .toLowerCase()
    .min(3, 'Tên đăng nhập tối thiểu 3 ký tự.')
    .max(50, 'Tên đăng nhập tối đa 50 ký tự.')
    .regex(/^[a-z0-9._-]+$/, 'Tên đăng nhập chỉ gồm chữ thường, số và . _ -'),
  fullName: z
    .string()
    .trim()
    .min(1, 'Họ và tên không được để trống.')
    .max(120, 'Họ và tên tối đa 120 ký tự.'),
  role: z.enum(USER_ROLES),
  password: z
    .string()
    .min(8, 'Mật khẩu tối thiểu 8 ký tự.')
    .max(128, 'Mật khẩu tối đa 128 ký tự.'),
  approvalPin: PinCodeSchema.nullable().optional(),
});

export const UpdateUserSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(1, 'Họ và tên không được để trống.')
    .max(120, 'Họ và tên tối đa 120 ký tự.')
    .optional(),
  role: z.enum(USER_ROLES).optional(),
  status: z.enum(USER_STATUSES).optional(),
  password: z
    .string()
    .min(8, 'Mật khẩu mới tối thiểu 8 ký tự.')
    .max(128, 'Mật khẩu tối đa 128 ký tự.')
    .optional(),
});

export const SetPinSchema = z.object({
  approvalPin: PinCodeSchema,
});

export const VerifyPinSchema = z.object({
  approverId: z.string().min(1, 'Vui lòng chọn người duyệt.'),
  pin: PinCodeSchema,
  requireOwner: z.boolean().optional().default(false),
});

export interface UserPublicDto {
  id: string;
  username: string;
  fullName: string;
  role: UserRoleType;
  status: UserStatusType;
  hasApprovalPin: boolean;
  createdAt: string;
  updatedAt: string;
}
