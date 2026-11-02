// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  loadMonetizationConfig,
  recordInstitutionSeatPayment,
} from '../monetizationService';

const institution = {
  id: 'inst-payment-test',
  name: 'Payment Test School',
  schoolConnectId: 'SC-PAYMENT-TEST',
  totalStudents: 10,
  enrolledStudents: [],
};

const validPayment = {
  amountInr: 5000,
  mode: 'UPI' as const,
  reference: 'BANK-REF-17',
  seatsAdded: 5,
  monthsAdded: 2,
  note: 'Verified external top-up',
};

describe('institution seat payment recording', () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true }));
  });

  it('rejects invalid financial amounts and seat/month counts', () => {
    expect(() => recordInstitutionSeatPayment(institution, { ...validPayment, amountInr: Infinity })).toThrow(/finite positive/i);
    expect(() => recordInstitutionSeatPayment(institution, { ...validPayment, seatsAdded: 1.5 })).toThrow(/valid positive number/i);
    expect(() => recordInstitutionSeatPayment(institution, { ...validPayment, seatsAdded: 0, monthsAdded: 0 })).toThrow(/valid positive number/i);
  });

  it('rejects a duplicate receipt reference without adding seats or a second ledger row', () => {
    recordInstitutionSeatPayment(institution, validPayment);

    expect(() => recordInstitutionSeatPayment(institution, {
      ...validPayment,
      reference: ' bank-ref-17 ',
    })).toThrow(/already been recorded/i);

    const license = loadMonetizationConfig().institutionLicenses['SC-PAYMENT-TEST'];
    expect(license.totalSeats).toBe(20);
    expect(license.offlinePayments).toHaveLength(1);
  });
});
