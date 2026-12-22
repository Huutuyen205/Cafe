import { expect, it } from 'vitest';
import { calculate, ownerRequired } from '@/modules/orders/discount';
import { calculateProvisionalDiscount, getDiscountApprovalRequirement } from '@/modules/orders/pos-edit-rules';

it('T-023 đối chiếu tiền lẻ, ngưỡng 20% và quyền duyệt với máy chủ trên mẫu giả ngẫu nhiên', () => {
  let seed = 20261222;
  const next = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0);
  const samples = [1, 499, 500, 501, 999, 1000, 1200, 1499, 1500, 155000, 155001, 2147483647];
  for (let i = 0; i < 2000; i++) samples.push(1 + next() % 2147483647);
  const owner = { id: 'o', fullName: 'Chủ quán', role: 'OWNER' as const };
  let cases = 0;
  for (const subtotal of samples) {
    const boundary = Math.floor(subtotal / 5);
    for (const type of ['PERCENT', 'AMOUNT'] as const) {
      const values = type === 'PERCENT' ? [20, 21, 100, next() % 100 + 1]
        : [Math.max(1, boundary), boundary + 1, subtotal, next() % subtotal + 1];
      for (const value of values) {
        const d = { type, value, reason: 'Đối chiếu' };
        const ui = calculateProvisionalDiscount(d, subtotal);
        const server = calculate(d, subtotal, owner);
        const high = ownerRequired(d, subtotal);
        const roles = (['OWNER', 'MANAGER', 'CASHIER'] as const)
          .map(role => getDiscountApprovalRequirement(role, ui.ownerRequired).needsPin);
        if (!ui.valid || ui.total !== server.total || ui.discountAmount !== server.discountAmount ||
          high !== ui.ownerRequired || roles[0] || roles[1] !== high || !roles[2]) {
          throw new Error(JSON.stringify({ subtotal, type, value, ui, server, high, roles }));
        }
        cases++;
      }
    }
  }
  expect(cases).toBe(16096);
});
