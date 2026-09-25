/**
 * @vitest-environment jsdom
 *
 * "Gmail par OTP hi nahi aata" ka screen-level hissa.
 *
 * Create Account dabane ke baad jo line dikhti hai, wahi decide karti hai ki
 * user inbox dekhega ya dobara bhejega. Pehle HAR case me ek hi line thi
 * ("enter the 6-digit code"), to jis case me koi mail hi nahi ja saka tha usme
 * bhi user inbox dekhta rehta tha — aur jab-jo screen bani thi wahi bug wapas
 * aa jaata. Yahan teeno verdicts pin kiye hue hain:
 *
 *   'server'  → "code raaste me hai" (mailer ne bheja)
 *   'none'    → "abhi bhej nahi paye" + dobara bhejne ka rasta
 *   devOtp    → code SCREEN par hai, isliye inbox ka zikr hi nahi
 *
 * Aur resend fail hone par bhi sach — kabhi "bhej diya" ka jhooth nahi.
 */
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

const ctx = {
  loginAccount: vi.fn(),
  registerAccount: vi.fn(),
  loginWithGoogle: vi.fn(),
  applyAuthResult: vi.fn(),
  classes: ['Class 12'],
};

vi.mock('../../context/AppContext', () => ({ useApp: () => ctx, useOptionalApp: () => ctx }));
vi.mock('../../services/analytics', () => ({ trackEvent: vi.fn(), initAnalytics: vi.fn() }));
// The phone card and the Google doctor are their own stories (smsDeadEnd /
// googleRedirectFallback pin them); yahan sirf email-code screen ka sach.
vi.mock('../../components/auth/PhoneOtpForm', () => ({ PhoneOtpForm: () => <div data-testid="phone-form" /> }));
vi.mock('../../components/auth/GoogleLoginDoctor', () => ({ GoogleLoginDoctor: () => null }));

const auth = vi.hoisted(() => ({
  verifyEmailOtp: vi.fn(),
  resendVerificationEmail: vi.fn(),
  requestPasswordReset: vi.fn(),
  confirmPasswordReset: vi.fn(),
}));
vi.mock('../../services/authService', () => auth);

import { AuthCard } from '../../components/auth/AuthCard';

/** Fill the create-account form the way a visitor does, then submit it. */
async function signUpWith(email = 'student@example.com') {
  render(<AuthCard />);
  fireEvent.change(screen.getByLabelText('Full Name'), { target: { value: 'Aarav Sharma' } });
  fireEvent.change(screen.getByLabelText('Email or mobile number'), { target: { value: email } });
  fireEvent.change(screen.getByLabelText('Password (min 8 chars, letter + number)'), {
    target: { value: 'Study1234' },
  });
  fireEvent.change(screen.getByLabelText('Confirm password'), { target: { value: 'Study1234' } });
  fireEvent.click(screen.getByRole('button', { name: /Create Account/i }));
}

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  ctx.registerAccount.mockReset();
  auth.verifyEmailOtp.mockReset();
  auth.resendVerificationEmail.mockReset();
});

afterEach(cleanup);

describe('create-account → confirm screen tells the truth', () => {
  it('mailer ne code bheja: "code raaste me hai", aur code box khulta hai', async () => {
    ctx.registerAccount.mockResolvedValue({ ok: true, needsConfirmation: true, otpMail: 'server' });
    await signUpWith();
    expect(await screen.findByText(/A 6-digit code is on its way to your email/i)).toBeTruthy();
    expect(screen.getByLabelText(/6-digit code for student@example.com/i)).toBeTruthy();
    // Koi "code screen par hai" wala amber chip nahi — warna user inbox chhod deta.
    expect(screen.queryByText(/Your code:/i)).toBeNull();
  });

  it('koi mail bhej hi nahi paya: sach, aur "Send the code again" saamne hota hai', async () => {
    ctx.registerAccount.mockResolvedValue({ ok: true, needsConfirmation: true, otpMail: 'none' });
    await signUpWith();
    expect(await screen.findByText(/could not be sent just yet/i)).toBeTruthy();
    // "on its way" jhooth kisi bhi case me nahi.
    expect(screen.queryByText(/is on its way to your email/i)).toBeNull();
    expect(screen.getByRole('button', { name: /Send the code again/i })).toBeTruthy();
  });

  it('devOtp aaya (local ya bina-mailer preview): code SCREEN par dikhta hai', async () => {
    ctx.registerAccount.mockResolvedValue({ ok: true, needsConfirmation: true, devOtp: '654321' });
    await signUpWith();
    expect(await screen.findByText('654321')).toBeTruthy();
    expect(screen.getByRole('button', { name: /Fill in the code 654321/i })).toBeTruthy();
    // Screen par code hai to inbox ki taraf bhejna hi nahi chahiye.
    expect(screen.queryByText(/is on its way to your email/i)).toBeNull();
  });

  it('resend fail ho to error dikhta hai, "bhej diya" nahi', async () => {
    ctx.registerAccount.mockResolvedValue({ ok: true, needsConfirmation: true, otpMail: 'none' });
    auth.resendVerificationEmail.mockResolvedValue({
      ok: false,
      error: 'We could not send a code right now. Please try again in a little while.',
    });
    await signUpWith();
    fireEvent.click(await screen.findByRole('button', { name: /Send the code again/i }));
    await waitFor(() => expect(screen.getByText(/could not send a code right now/i)).toBeTruthy());
    expect(screen.queryByText(/code sent again/i)).toBeNull();
  });

  it('resend ne devOtp diya to wahi code screen par aa jaata hai', async () => {
    ctx.registerAccount.mockResolvedValue({ ok: true, needsConfirmation: true, otpMail: 'none' });
    auth.resendVerificationEmail.mockResolvedValue({ ok: true, devOtp: '111222' });
    await signUpWith();
    fireEvent.click(await screen.findByRole('button', { name: /Send the code again/i }));
    expect(await screen.findByText('111222')).toBeTruthy();
  });
});
