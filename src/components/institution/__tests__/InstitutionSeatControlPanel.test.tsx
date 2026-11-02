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
    schoolByokGeminiKey: '',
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
  getCommunityKey: () => '',
  addToCommunityKeyPool: vi.fn(),
  MONETIZATION_CHANGED_EVENT: 'monetization:changed',
}));

import InstitutionSeatControlPanel, { InstitutionSeatTopUp } from '../InstitutionSeatControlPanel';
import { recordInstitutionSeatPayment } from '../../../services/monetizationService';

describe('institution seat controls respect role capabilities', () => {
  beforeEach(() => {
    cleanup();
    state.currentUser = { id: 'admin-1', name: 'Coordinator', role: 'institution_admin', instituteDesignation: 'coordinator' };
    state.license = { ...state.license, status: 'active', customPricePerStudentMoInr: undefined };
    state.quote = { wholeMonthsRemaining: 2, monthlyRatePerSeatInr: 100, totalTopUpAmountInr: 5000 };
    vi.mocked(recordInstitutionSeatPayment).mockClear();
  });

  it('lets a roster-capable coordinator read seat totals, but not manage billing or the campus AI key', () => {
    render(<><InstitutionSeatControlPanel /><InstitutionSeatTopUp /></>);
    expect(screen.getByText('Campus plan & seat summary')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Campus AI key/ })).toBeNull();
    expect(screen.queryByText('Mid-session seat top-up')).toBeNull();
  });

  it('shows billing and campus-key actions to a C6 principal', () => {
    state.currentUser = { id: 'admin-1', name: 'Principal', role: 'institution_admin', instituteDesignation: 'principal' };
    render(<><InstitutionSeatControlPanel /><InstitutionSeatTopUp /></>);
    expect(screen.getByRole('button', { name: /Campus AI key/ })).toBeTruthy();
    expect(screen.getByText('Mid-session seat top-up')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Review payment details' })).toBeTruthy();
  });

  it('does not create a paid seat record until the external payment is explicitly verified', () => {
    state.currentUser = { id: 'admin-1', name: 'Principal', role: 'institution_admin', instituteDesignation: 'principal' };
    render(<InstitutionSeatTopUp />);
    fireEvent.click(screen.getByRole('button', { name: 'Review payment details' }));
    expect(recordInstitutionSeatPayment).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText('Transaction / receipt reference'), { target: { value: 'UPI-RCPT-17' } });
    const confirm = screen.getByLabelText(/I verified that this payment was received/);
    fireEvent.click(confirm);
    fireEvent.click(screen.getByRole('button', { name: /Confirm payment & add 25 seats/ }));

    expect(recordInstitutionSeatPayment).toHaveBeenCalledTimes(1);
    expect(vi.mocked(recordInstitutionSeatPayment).mock.calls[0][1]).toMatchObject({
      amountInr: 5000,
      mode: 'UPI',
      reference: 'UPI-RCPT-17',
      seatsAdded: 25,
      monthsAdded: 2,
    });
  });

  it('rejects confirmation if the reviewed quote changes before payment is recorded', () => {
    state.currentUser = { id: 'admin-1', name: 'Principal', role: 'institution_admin', instituteDesignation: 'principal' };
    const view = render(<InstitutionSeatTopUp />);
    fireEvent.click(screen.getByRole('button', { name: 'Review payment details' }));
    fireEvent.change(screen.getByLabelText('Transaction / receipt reference'), { target: { value: 'UPI-RCPT-18' } });
    fireEvent.click(screen.getByLabelText(/I verified that this payment was received/));

    state.quote = { wholeMonthsRemaining: 2, monthlyRatePerSeatInr: 120, totalTopUpAmountInr: 6000 };
    state.license = { ...state.license, customPricePerStudentMoInr: 120 };
    state.institution = { ...state.institution };
    view.rerender(<InstitutionSeatTopUp />);
    fireEvent.click(screen.getByRole('button', { name: /Confirm payment & add 25 seats/ }));

    expect(recordInstitutionSeatPayment).not.toHaveBeenCalled();
    expect(screen.getByRole('status').textContent).toMatch(/quote changed/i);
  });

  it('requires a cash receipt reference before confirming cash payment', () => {
    state.currentUser = { id: 'admin-1', name: 'Principal', role: 'institution_admin', instituteDesignation: 'principal' };
    render(<InstitutionSeatTopUp />);
    fireEvent.click(screen.getByRole('button', { name: 'Review payment details' }));
    fireEvent.change(screen.getByLabelText('Payment channel'), { target: { value: 'Cash' } });
    fireEvent.click(screen.getByLabelText(/I verified that this payment was received/));
    expect(screen.getByRole('button', { name: /Confirm payment & add 25 seats/ }).hasAttribute('disabled')).toBe(true);

    fireEvent.change(screen.getByLabelText('Cash receipt / voucher reference'), { target: { value: 'CASH-VOUCHER-12' } });
    fireEvent.click(screen.getByLabelText(/I verified that this payment was received/));
    fireEvent.click(screen.getByRole('button', { name: /Confirm payment & add 25 seats/ }));
    expect(vi.mocked(recordInstitutionSeatPayment).mock.calls[0][1]).toMatchObject({
      mode: 'Cash',
      reference: 'CASH-VOUCHER-12',
    });
  });

  it('does not offer payment capture when the plan is expired', () => {
    state.currentUser = { id: 'admin-1', name: 'Principal', role: 'institution_admin', instituteDesignation: 'principal' };
    state.quote = { wholeMonthsRemaining: 0, monthlyRatePerSeatInr: 100, totalTopUpAmountInr: 0 };
    render(<InstitutionSeatTopUp />);
    expect(screen.getByText(/expiry is missing or has passed/i)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Review payment details' }).hasAttribute('disabled')).toBe(true);
    expect(recordInstitutionSeatPayment).not.toHaveBeenCalled();
  });

  it('requires reactivation before a paused campus can top up seats', () => {
    state.currentUser = { id: 'admin-1', name: 'Principal', role: 'institution_admin', instituteDesignation: 'principal' };
    state.license.status = 'paused';
    state.quote = { wholeMonthsRemaining: 0, monthlyRatePerSeatInr: 100, totalTopUpAmountInr: 0 };
    render(<InstitutionSeatTopUp />);
    expect(screen.getByText(/plan is paused/i)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Review payment details' }).hasAttribute('disabled')).toBe(true);
    expect(recordInstitutionSeatPayment).not.toHaveBeenCalled();
  });
});
