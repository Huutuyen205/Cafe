import type { Prisma } from '@/generated/prisma/client';
import { verifyApproval } from '@/server/approval';
import { writeAuditLog } from '@/server/audit';
import { AppError } from '@/server/errors';
import type { AuthenticatedContext as Auth } from '@/server/session';
import type { Discount } from './schemas';
import { checked } from './money';

type Tx = Prisma.TransactionClient;
export const clearDiscount = {
  discountAmount: 0, discountType: null, discountValue: null, discountReason: null, discountApprovedBy: null,
};

export function ownerRequired(d: Discount, subtotal: number) {
  if (!subtotal || (d.type === 'AMOUNT' && d.value > subtotal))
    throw new AppError(400, 'VALIDATION_ERROR', 'Kiểm tra số tiền giảm và tạm tính.');
  return d.type === 'PERCENT' ? d.value > 20 : BigInt(d.value) * 100n > BigInt(subtotal) * 20n;
}

export async function approve(tx: Tx, auth: Auth, approval: Discount['approval'], owner: boolean) {
  const { user } = auth;
  if (user.role === 'OWNER' || (!owner && user.role === 'MANAGER')) return user;
  if (!approval) throw new AppError(403, 'APPROVAL_REQUIRED', 'Cần người duyệt.');
  const proof = await verifyApproval(user.id, approval, owner);
  await proof.recheck(tx);
  return proof.approver;
}

export function calculate(d: Discount, subtotal: number, approver: Awaited<ReturnType<typeof approve>>) {
  if (ownerRequired(d, subtotal) && approver.role !== 'OWNER')
    throw new AppError(403, 'APPROVER_ROLE_INSUFFICIENT', 'Cần chủ quán duyệt.');
  const rounded = (BigInt(subtotal) * BigInt(d.value) + 50000n) / 100000n * 1000n;
  const discountAmount = d.type === 'AMOUNT' ? d.value : checked(rounded > BigInt(subtotal) ? BigInt(subtotal) : rounded);
  return { discountType: d.type, discountValue: d.value, discountReason: d.reason,
    discountApprovedBy: approver.id, discountAmount, total: subtotal - discountAmount };
}

export function logDiscount(tx: Tx, actorId: string, targetId: string, d: ReturnType<typeof calculate>) {
  return writeAuditLog(tx, { actorId, targetId, targetType: 'Order', action: 'DISCOUNT_APPLY',
    approverId: d.discountApprovedBy, detail: JSON.stringify({ type: d.discountType, value: d.discountValue,
      amount: d.discountAmount, reason: d.discountReason }) });
}
