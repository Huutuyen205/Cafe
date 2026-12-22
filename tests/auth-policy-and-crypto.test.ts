import { describe, expect, it } from 'vitest';
import {
  canAccessPinApproval,
  canManageUserRole,
  computeNextPinFailureState,
  getDefaultRouteForRole,
  isEligiblePinApprover,
  isPinLockedAt,
  PIN_LOCKOUT_MS,
  PIN_MAX_FAILURES,
} from '@/modules/auth/policy';
import {
  CreateUserSchema,
  LoginSchema,
  PinCodeSchema,
} from '@/modules/auth/schemas';
import {
  generateSessionToken,
  hashSecret,
  hmacSessionToken,
  verifySecret,
} from '@/server/crypto';

describe('crypto helpers (scrypt & HMAC)', () => {
  it('hashes and verifies passwords/PINs using scrypt and rejects mismatches', async () => {
    const hash = await hashSecret('123456');
    expect(hash).toContain(':');
    expect(await verifySecret('123456', hash)).toBe(true);
    expect(await verifySecret('654321', hash)).toBe(false);
    expect(await verifySecret('123456', 'malformed-hash')).toBe(false);
  });

  it('produces deterministic HMAC digests and random session tokens', () => {
    const t1 = generateSessionToken();
    const t2 = generateSessionToken();
    expect(t1).not.toBe(t2);
    expect(t1.length).toBeGreaterThanOrEqual(32);

    const h1 = hmacSessionToken(t1, 'super-secret-key-at-least-32-bytes');
    const h2 = hmacSessionToken(t1, 'super-secret-key-at-least-32-bytes');
    expect(h1).toBe(h2);
    expect(h1).toHaveLength(64);
  });
});

describe('Zod validation schemas', () => {
  it('validates strict 6-digit PIN format and normalizes usernames', () => {
    expect(PinCodeSchema.safeParse('123456').success).toBe(true);
    expect(PinCodeSchema.safeParse('12345').success).toBe(false);
    expect(PinCodeSchema.safeParse('12a456').success).toBe(false);

    const parsedUser = CreateUserSchema.parse({
      username: '  Linh.Cashier ',
      fullName: 'Bé Linh',
      role: 'CASHIER',
      password: 'Password123!',
    });
    expect(parsedUser.username).toBe('linh.cashier');

    expect(LoginSchema.safeParse({ username: 'ab', password: '123' }).success).toBe(false);
  });
});

describe('RBAC and INV-5 role boundaries', () => {
  it('maps default home route per role', () => {
    expect(getDefaultRouteForRole('OWNER')).toBe('/admin/staff');
    expect(getDefaultRouteForRole('MANAGER')).toBe('/admin/staff');
    expect(getDefaultRouteForRole('CASHIER')).toBe('/pos');
    expect(getDefaultRouteForRole('BARISTA')).toBe('/kds');
  });

  it('enforces OWNER vs MANAGER user-management scope and blocks BARISTA/CASHIER', () => {
    expect(canManageUserRole('OWNER', 'OWNER')).toBe(true);
    expect(canManageUserRole('OWNER', 'MANAGER')).toBe(true);
    expect(canManageUserRole('MANAGER', 'OWNER')).toBe(false);
    expect(canManageUserRole('MANAGER', 'MANAGER')).toBe(false);
    expect(canManageUserRole('MANAGER', 'CASHIER')).toBe(true);
    expect(canManageUserRole('MANAGER', 'BARISTA')).toBe(true);
    expect(canManageUserRole('CASHIER', 'CASHIER')).toBe(false);
    expect(canManageUserRole('BARISTA', 'BARISTA')).toBe(false);
  });

  it('blocks BARISTA from PIN approval flows (INV-5)', () => {
    expect(canAccessPinApproval('OWNER')).toBe(true);
    expect(canAccessPinApproval('MANAGER')).toBe(true);
    expect(canAccessPinApproval('CASHIER')).toBe(true);
    expect(canAccessPinApproval('BARISTA')).toBe(false);
  });

  it('checks approver eligibility and OWNER-only restrictions', () => {
    expect(
      isEligiblePinApprover(
        { role: 'MANAGER', status: 'ACTIVE', hasApprovalPin: true },
        false,
      ).ok,
    ).toBe(true);
    expect(
      isEligiblePinApprover(
        { role: 'MANAGER', status: 'ACTIVE', hasApprovalPin: true },
        true,
      ).ok,
    ).toBe(false);
    expect(
      isEligiblePinApprover(
        { role: 'OWNER', status: 'LOCKED', hasApprovalPin: true },
        false,
      ).ok,
    ).toBe(false);
  });
});

describe('PIN 5-failure 5-minute lockout policy', () => {
  it('locks on the 5th consecutive failure and clears after window expires', () => {
    const start = 1_700_000_000_000;
    let state: { failedCount: number; lockedUntil: Date | null } | null = null;

    for (let i = 1; i < PIN_MAX_FAILURES; i += 1) {
      const next = computeNextPinFailureState(state, start + i * 1000);
      expect(next.failedCount).toBe(i);
      expect(next.lockedUntil).toBeNull();
      expect(next.justLocked).toBe(false);
      state = next;
    }

    const fifth = computeNextPinFailureState(state, start + 5000);
    expect(fifth.failedCount).toBe(5);
    expect(fifth.justLocked).toBe(true);
    expect(fifth.lockedUntil?.getTime()).toBe(start + 5000 + PIN_LOCKOUT_MS);
    expect(isPinLockedAt(fifth.lockedUntil, start + 60_000)).toBe(true);
    expect(isPinLockedAt(fifth.lockedUntil, start + 5000 + PIN_LOCKOUT_MS + 1)).toBe(false);
  });
});
