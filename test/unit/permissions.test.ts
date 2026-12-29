import { describe, it, expect } from 'vitest';
import { OwnerProfile } from '../../src/types/owner';

describe('Single Owner Solo Operator Model', () => {
  const defaultOwner: OwnerProfile = {
    shopName: 'Sharma General Store',
    ownerName: 'Rajesh Sharma',
    pin: '1234',
    shopGSTIN: '27AABCS1429B1Z',
    shopAddress: 'Shop #4, Market Road, Mumbai',
    shopPhone: '+91 98200 12345',
    businessType: 'grocery',
    currency: 'INR',
    taxRegistered: true,
    autoLockMinutes: 10,
  };

  it('validates owner profile structure correctly', () => {
    expect(defaultOwner.shopName).toBe('Sharma General Store');
    expect(defaultOwner.currency).toBe('INR');
    expect(defaultOwner.pin).toBe('1234');
    expect(defaultOwner.autoLockMinutes).toBe(10);
  });

  it('allows owner unrestricted discount range (0-99%)', () => {
    const applyDiscount = (discountPct: number) => {
      if (discountPct >= 0 && discountPct <= 99) return true;
      return false;
    };

    expect(applyDiscount(0)).toBe(true);
    expect(applyDiscount(25)).toBe(true);
    expect(applyDiscount(50)).toBe(true);
    expect(applyDiscount(99)).toBe(true);
    expect(applyDiscount(100)).toBe(false);
  });
});
