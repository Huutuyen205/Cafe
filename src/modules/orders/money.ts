import { AppError } from '@/server/errors';
import type { PaymentInput } from './schemas';

export function checked(amount: bigint) {
  if (amount < 0n || amount > 2147483647n)
    throw new AppError(400, 'VALIDATION_ERROR', 'Số tiền ngoài phạm vi cho phép.');
  return Number(amount);
}

export function validatePayments(total: number, payments: PaymentInput[]) {
  const sum = payments.reduce((s, p) => s + BigInt(p.amount), 0n);
  if (checked(sum) !== total || new Set(payments.map(p => p.method)).size !== payments.length)
    throw new AppError(400, 'PAYMENT_MISMATCH', 'Kiểm tra tổng tiền và các phương thức thanh toán.');
  return payments.map(p => {
    if (p.method === 'CASH' ? p.receivedAmount === undefined || p.receivedAmount < p.amount :
      p.receivedAmount !== undefined || (p.method === 'CARD' && !p.reference?.trim()))
      throw new AppError(400, 'PAYMENT_MISMATCH', 'Kiểm tra tiền khách đưa và mã tham chiếu thẻ.');
    return { ...p, reference: p.reference?.trim() || null, changeAmount: (p.receivedAmount ?? p.amount) - p.amount };
  });
}
