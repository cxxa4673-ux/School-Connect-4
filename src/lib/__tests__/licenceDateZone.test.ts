/**
 * licenceDateZone — a school licence's start/expiry are CALENDAR dates in the
 * product's time zone, not UTC instants sliced to 10 characters.
 *
 * `new Date(t).toISOString().slice(0, 10)` is the UTC date. At 02:00 IST the
 * UTC day is still yesterday, so a licence created then began a day early and
 * expired a day early — an "expires today" warning would fire on the wrong day,
 * and a renewal reminder a day off is the difference between a paid campus and
 * a lapsed one.
 */
// @vitest-environment jsdom
import { describe, expect, it, vi, afterEach } from 'vitest';
import { dateInAppZone } from '../appDate';
import { ensureInstitutionLicense } from '../monetization';

describe('licence dates use the app calendar', () => {
  afterEach(() => vi.useRealTimers());

  it('the helper and the source agree on the IST day at 02:00 local', () => {
    // 2026-10-28T20:30Z = 2026-10-29 02:00 IST
    const moment = new Date('2026-10-28T20:30:00Z');
    expect(dateInAppZone(moment)).toBe('2026-10-29');
    // The UTC slice the old code used says the 28th.
    expect(moment.toISOString().slice(0, 10)).toBe('2026-10-28');
  });

  it('the generator writes app-zone dates', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-10-28T20:30:00Z'));
    const licence = ensureInstitutionLicense(
      {
        id: 'inst-1',
        name: 'Apex Academy',
        schoolConnectId: 'SC-INS-001',
        totalStudents: 20,
        enrolledStudents: [],
      } as never,
      { institutionLicenses: {}, globalQuotas: { monthlySeatSwapPct: { paidLimit: 10 } } } as never,
    );
    expect(licence.startDate).toBe(dateInAppZone(new Date('2026-10-13T20:30:00Z')));
    expect(licence.expiryDate).toBe(dateInAppZone(new Date('2027-10-13T20:30:00Z')));
    // 02:00 IST on the 29th is still October; the UTC month is October too, but
    // 05:00 IST on the 1st would not be.
    expect(licence.monthlySwapMonth).toBe('2026-10');
  });
});
