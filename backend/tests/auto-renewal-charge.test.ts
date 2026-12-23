import { describe, it, expect } from 'vitest';
import { autoRenewalCharge } from '../src/server/services/billing/auto-renewal-charge';

const user = { createdAt: new Date('2026-01-01T00:00:00Z') };
const bill = (amount: number, invoiceType = 'RENEWAL', createdAt = '2026-12-01T00:00:00Z') => ({
  amount,
  invoiceType,
  createdAt: new Date(createdAt),
});

describe('autoRenewalCharge', () => {
  it('takes the package price when nothing is billed', () => {
    expect(autoRenewalCharge([], user, 150000)).toBe(150000);
  });

  it('takes the bill of the period, not the package price on top of it', () => {
    expect(autoRenewalCharge([bill(175000)], user, 150000)).toBe(175000);
  });

  it('takes every unpaid bill', () => {
    expect(autoRenewalCharge([bill(150000, 'MONTHLY'), bill(150000)], user, 150000)).toBe(300000);
  });

  it('still charges the period when only an installation fee or the first bill is open', () => {
    expect(autoRenewalCharge([bill(200000, 'INSTALLATION')], user, 150000)).toBe(350000);
    expect(autoRenewalCharge([bill(100000, 'MONTHLY', '2026-01-01T01:00:00Z')], user, 150000)).toBe(250000);
  });
});
