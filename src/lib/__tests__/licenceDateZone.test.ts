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
import { ensureInstitutionLicense, mutateInstitutionSeatState } from '../monetization';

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

describe('the seat-swap lock reads the same month as the licence', () => {
  const licence = {
    institutionId: 'i1',
    schoolConnectId: 'SC-INS-001',
    institutionName: 'Apex',
    planMode: 'standard',
    planTier: 'A',
    status: 'active',
    totalSeats: 50,
    startDate: '2026-10-01',
    expiryDate: '2027-09-30',
    seatStates: { S1: 'active', S2: 'active' },
    monthlySwapMonth: '2026-10',
    monthlySwapsUsed: 2,
    customSwapCapPct: 10,
  } as never;

  it('counts this month\'s swaps when the school month matches', () => {
    // 2026-10-28T20:30Z is still October in Kolkata.
    const result = mutateInstitutionSeatState(
      licence,
      'S1',
      'hold',
      new Date('2026-10-28T20:30:00Z'),
    );
    expect(result.updated.monthlySwapMonth).toBe('2026-10');
    expect(result.updated.monthlySwapsUsed).toBe(3);
    // And the cap still bites: 5 swaps allowed at 10% of 50 seats.
    const atCap = mutateInstitutionSeatState(
      { ...(result.updated as object), monthlySwapsUsed: 5 } as never,
      'S2',
      'hold',
      new Date('2026-10-28T20:30:00Z'),
    );
    expect(atCap.ok).toBe(false);
  });

  it('starts a fresh allowance in the school\'s new year/month', () => {
    const result = mutateInstitutionSeatState(
      { ...(licence as object), monthlySwapMonth: '2026-09', monthlySwapsUsed: 2 } as never,
      'S1',
      'hold',
      new Date('2026-10-28T20:30:00Z'),
    );
    expect(result.updated.monthlySwapsUsed).toBe(1);
    // …and stays on the SAME key the licence writer uses.
    expect(result.updated.monthlySwapMonth).toBe(dateInAppZone(new Date('2026-10-28T20:30:00Z')).slice(0, 7));
  });
});
