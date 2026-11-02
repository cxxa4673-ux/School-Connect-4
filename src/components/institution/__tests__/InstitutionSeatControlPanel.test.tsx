/** @vitest-environment jsdom */
import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';

const state = vi.hoisted(() => ({
  currentUser: { id: 'admin-1', name: 'Coordinator', role: 'institution_admin', instituteDesignation: 'coordinator' } as any,
  institution: {
    id: 'inst-1', name: 'Sunrise School', schoolConnectId: 'SC-INS-1', totalStudents: 2,
    enrolledStudents: [{ studentId: 'SC-STU-1', studentName: 'Aarav Sen' }],
  } as any,
  license: {
    schoolConnectId: 'SC-INS-1', institutionName: 'Sunrise School', totalSeats: 10,
    seatStates: { 'SC-STU-1': 'active' }, planMode: 'standard', status: 'active',
    expiryDate: '2026-12-31', customSwapCapPct: 10, monthlySwapsUsed: 0,
    schoolByokGeminiKey: '', pendingSeatRequests: [] as any[], offlinePayments: [] as any[],
  } as any,
  quote: { wholeMonthsRemaining: 2, monthlyRatePerSeatInr: 100, totalTopUpAmountInr: 5000 },
}));

vi.mock('../../../context/AppContext', () => ({ useApp: () => state }));
vi.mock('../../../lib/monetization', () => ({
  ensureInstitutionLicense: () => state.license,
  calculateRoundMonthTopUp: () => state.quote,
}));
vi.mock('../../../services/monetizationService', () => ({
  loadMonetizationConfig: () => ({}),
  saveInstitutionLicense: vi.fn(),
  recordInstitutionSeatPayment: vi.fn(() => ({ totalSeats: 35, expiryDate: '2026-12-31' })),
  requestInstitutionSeatTopUp: vi.fn(() => ({ ok: true })),
  updateInstitutionStudentSeat: vi.fn(() => ({ ok: true, message: 'ok', license: state.license })),
  syncInstitutionLicense: vi.fn(async () => ({ ok: true })),
  getCommunityKey: () => '',
  addToCommunityKeyPool: vi.fn(),
  pushCommunityKeysToServer: vi.fn(async () => true),
  MONETIZATION_CHANGED_EVENT: 'monetization:changed',
}));

import InstitutionSeatControlPanel, { InstitutionSeatTopUp } from '../InstitutionSeatControlPanel';
import { recordInstitutionSeatPayment, requestInstitutionSeatTopUp } from '../../../services/monetizationService';

/**
 * A campus may ASK for seats; it may never grant them to itself.
 *
 * The old console called `recordInstitutionSeatPayment(institution, { mode:
 * 'Online' })` from the browser: no gateway ran, but the click added paid
 * capacity on the spot and wrote a payment into the platform's revenue table —
 * money nobody had collected — while the school was told the seats were live.
 * These tests pin the request flow: the CTA only files a request, and the
 * capacity number in the panel is untouched until the platform office records
 * the payment.
 */
describe('institution seat controls respect role capabilities', () => {
  beforeEach(() => {
    cleanup();
    state.currentUser = { id: 'admin-1', name: 'Coordinator', role: 'institution_admin', instituteDesignation: 'coordinator' };
    state.license = { ...state.license, status: 'active', pendingSeatRequests: [], offlinePayments: [] };
    state.quote = { wholeMonthsRemaining: 2, monthlyRatePerSeatInr: 100, totalTopUpAmountInr: 5000 };
    vi.mocked(recordInstitutionSeatPayment).mockClear();
    vi.mocked(requestInstitutionSeatTopUp).mockClear();
  });

  it('shows the seat manager to a coordinator', () => {
    render(<InstitutionSeatControlPanel />);
    expect(screen.getByTestId('institution-seat-control-panel')).toBeTruthy();
    expect(screen.getByText(/Campus Plan & Student Seat Manager/)).toBeTruthy();
  });

  it('never records a seat payment from the campus console', () => {
    state.currentUser = { id: 'admin-1', name: 'Principal', role: 'institution_admin', instituteDesignation: 'principal' };
    render(<InstitutionSeatControlPanel />);
    const request = screen.getByRole('button', { name: /Request \+25 Seats/ });
    fireEvent.click(request);
    expect(recordInstitutionSeatPayment).not.toHaveBeenCalled();
    expect(requestInstitutionSeatTopUp).toHaveBeenCalledTimes(1);
    expect(vi.mocked(requestInstitutionSeatTopUp).mock.calls[0][1]).toMatchObject({
      seats: 25,
      amountInr: 5000,
      months: 2,
    });
    // And it says so: capacity did not move.
    expect(screen.getByText(/capacity abhi nahi badhi/i)).toBeTruthy();
  });

  it('puts the mid-session top-up behind the C6 capability', () => {
    render(<InstitutionSeatTopUp />);
    // A coordinator without the billing capability sees nothing at all.
    expect(screen.queryByText('Mid-session seat top-up')).toBeNull();

    cleanup();
    state.currentUser = { id: 'admin-1', name: 'Principal', role: 'institution_admin', instituteDesignation: 'principal' };
    render(<InstitutionSeatTopUp />);
    expect(screen.getByText('Mid-session seat top-up')).toBeTruthy();
    expect(screen.getByRole('button', { name: /Request \+25 Seats/ })).toBeTruthy();
  });

  it('refuses to file a request when the quote is not positive', () => {
    state.currentUser = { id: 'admin-1', name: 'Principal', role: 'institution_admin', instituteDesignation: 'principal' };
    state.quote = { wholeMonthsRemaining: 0, monthlyRatePerSeatInr: 100, totalTopUpAmountInr: 0 };
    render(<InstitutionSeatTopUp />);
    expect(screen.getByText(/expiry is missing or has passed/i)).toBeTruthy();
    expect(screen.getByRole('button', { name: /Request \+25 Seats/ }).hasAttribute('disabled')).toBe(true);
    expect(requestInstitutionSeatTopUp).not.toHaveBeenCalled();
  });

  it('lists pending requests as pending, not as added capacity', () => {
    state.currentUser = { id: 'admin-1', name: 'Principal', role: 'institution_admin', instituteDesignation: 'principal' };
    state.license = {
      ...state.license,
      pendingSeatRequests: [{ id: 'req-1', seats: 10, amountInr: 2000, months: 2, status: 'pending' }],
    };
    render(<InstitutionSeatTopUp />);
    expect(screen.getByText(/\+10 seats requested/)).toBeTruthy();
    expect(screen.getByText(/capacity is unchanged until they record it/i)).toBeTruthy();
  });
});
