/** @vitest-environment jsdom */
/**
 * seatTopUpHonesty — a school may ASK for seats; only the office may grant them.
 *
 * The campus console called `recordInstitutionSeatPayment(institution, { mode:
 * 'Online' })` itself: no gateway ran, but the click added paid capacity on the
 * spot and wrote a payment into the platform's revenue table — money nobody had
 * collected — while the school was told the seats were live.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import { ensureInstitutionLicense } from '../monetization';
import {
  loadMonetizationConfig,
  recordInstitutionSeatPayment,
  requestInstitutionSeatTopUp,
  updateInstitutionStudentSeat,
} from '../../services/monetizationService';
import type { Institution } from '../../types';

const read = (p: string) => readFileSync(resolve(process.cwd(), p), 'utf8');

const inst: Institution = {
  id: 'inst-topup',
  name: 'Apex Coaching',
  type: 'Coaching Institute',
  schoolConnectId: 'SC-INS-7001',
  logo: '',
  city: 'Kota',
  contactEmail: 'office@apex.in',
  contactPhone: '9876543210',
  totalStudents: 40,
  totalTeachers: 4,
  establishedYear: 2019,
  batches: [],
  teachers: [],
  enrolledStudents: [],
};

describe('seat top-up request', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('grants no seats and records no money', () => {
    const before = ensureInstitutionLicense(inst, loadMonetizationConfig());
    const after = requestInstitutionSeatTopUp(inst, {
      seats: 10,
      amountInr: 4200,
      months: 6,
      note: 'need more seats',
      requestedBy: 'office@apex.in',
    });
    expect(after.totalSeats).toBe(before.totalSeats);
    expect(after.offlinePayments.length).toBe(before.offlinePayments.length);
    expect(after.pendingSeatRequests?.[0]?.seats).toBe(10);
  });

  it('a recorded payment grants the seats and clears the queue', () => {
    requestInstitutionSeatTopUp(inst, { seats: 10, amountInr: 4200, months: 6, note: 'x' });
    const before = ensureInstitutionLicense(inst, loadMonetizationConfig());
    const paid = recordInstitutionSeatPayment(inst, {
      amountInr: 4200,
      mode: 'NEFT',
      reference: 'UTR123',
      seatsAdded: 10,
      monthsAdded: 6,
      note: 'received',
      recordedBy: 'admin@platform',
    });
    expect(paid.totalSeats).toBe(before.totalSeats + 10);
    expect(paid.pendingSeatRequests).toEqual([]);
    expect(paid.offlinePayments[0].mode).toBe('NEFT');
  });

  it('the campus console no longer records a payment by itself', () => {
    const panel = read('src/components/institution/InstitutionSeatControlPanel.tsx');
    expect(panel).toMatch(/requestInstitutionSeatTopUp\(institution, \{/);
    expect(panel).not.toMatch(/recordInstitutionSeatPayment\(institution, \{/);
    // …and it says the capacity did not change.
    expect(panel).toMatch(/capacity abhi nahi badhi/);
  });
});

describe('seat assignment refuses non-student IDs', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('a typo does not burn a paid seat', () => {
    const res = updateInstitutionStudentSeat(inst, 'SC-STU-577', 'active');
    expect(res.ok).toBe(false);
    expect(res.message).toMatch(/not a School-Connect ID/);
    expect(res.license.seatStates['SC-STU-577']).toBeUndefined();
  });

  it('a parent/teacher ID cannot hold a student seat', () => {
    const res = updateInstitutionStudentSeat(inst, 'SC-PAR-12345678', 'active');
    expect(res.ok).toBe(false);
    expect(res.message).toMatch(/only student IDs/);
  });

  it('a real student ID is accepted', () => {
    const res = updateInstitutionStudentSeat(inst, 'sc-stu-5772', 'active');
    expect(res.ok).toBe(true);
    expect(res.license.seatStates['SC-STU-5772']).toBe('active');
  });
});

describe('legacy licence records are normalised', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('a licence saved before seatStates/offlinePayments existed does not blank the panel', () => {
    // Exactly what an older build left in localStorage.
    const legacy = {
      institutionId: inst.id,
      schoolConnectId: 'SC-INS-7001',
      institutionName: 'Apex Coaching',
      planMode: 'standard',
      planTier: 'A',
      status: 'active',
      totalSeats: 40,
      startDate: '2026-01-01',
      expiryDate: '2027-01-01',
    } as unknown as Parameters<typeof ensureInstitutionLicense>[1]['institutionLicenses'][string];
    const license = ensureInstitutionLicense(inst, {
      ...loadMonetizationConfig(),
      institutionLicenses: { 'SC-INS-7001': legacy },
    });
    expect(license.seatStates).toEqual({});
    expect(license.offlinePayments).toEqual([]);
    expect(license.pendingSeatRequests).toEqual([]);
    expect(() => Object.entries(license.seatStates)).not.toThrow();
    expect(license.totalSeats).toBe(40);
  });
});
