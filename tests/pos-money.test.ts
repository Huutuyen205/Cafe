import { expect, it } from 'vitest';
import { checked, validatePayments } from '@/modules/orders/money';
import { vietnamDay } from '@/modules/orders/codes';

it('biên tiền VND và tổng khoản thu', () => {
  expect(checked(2147483647n)).toBe(2147483647);
  expect(() => checked(2147483648n)).toThrow();
  expect(validatePayments(0, [])).toEqual([]);
  expect(validatePayments(1, [{ method: 'CASH', amount: 1, receivedAmount: 2 }])[0]?.changeAmount).toBe(1);
  expect(() => validatePayments(1, [{ method: 'CARD', amount: 1 }])).toThrow();
});

it('ngày mã đơn đổi đúng nửa đêm Việt Nam', () => {
  expect(vietnamDay(new Date('2026-12-31T16:59:59.999Z'))).toBe('2026-12-31');
  expect(vietnamDay(new Date('2026-12-31T17:00:00Z'))).toBe('2027-01-01');
});
