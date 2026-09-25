/**
 * @vitest-environment jsdom
 *
 * The EMAIL login code step after a reload — the last surface of the same class.
 *
 * A visitor taps "Send code", switches to their mail app, the page reloads (or
 * they come back later), and the form was back at the start: the code they are
 * holding could not be typed, and re-requesting inside the cooldown only
 * answered "please wait Ns". The delivery record already survives (verification
 * follows it), so the step is restored from the same record.
 */
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';

vi.mock('../../services/analytics', () => ({ trackEvent: vi.fn(), initAnalytics: vi.fn() }));
vi.stubEnv('VITE_SUPABASE_URL', '');
vi.stubEnv('VITE_SUPABASE_ANON_KEY', '');
vi.stubEnv('VITE_FIREBASE_API_KEY', '');

const ctx = {
  loginAccount: vi.fn(),
  registerAccount: vi.fn(),
  loginWithGoogle: vi.fn(),
  applyAuthResult: vi.fn(),
};
vi.mock('../../context/AppContext', () => ({
  useApp: () => ctx,
  useOptionalApp: () => ctx,
}));

import {
  clearEmailOtpDelivery,
  pendingEmailOtpChallenge,
  rememberEmailOtpDelivery,
} from '../../services/authService';
import { AuthForm } from '../../components/auth/AuthForm';

const EMAIL_TTL_MS = 15 * 60 * 1000;

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  // The service keeps an in-memory copy of the last delivery as a fallback when
  // storage is blocked — clear it, or one test's send leaks into the next.
  clearEmailOtpDelivery();
});

afterEach(cleanup);

/** Seed the same record `requestLoginOtp` writes when the server mails a code. */
function seedPendingEmailCode(email: string, at = Date.now()) {
  sessionStorage.setItem('sc_email_otp_delivery', JSON.stringify({ email, delivery: 'server', at }));
}

describe('pendingEmailOtpChallenge (the record itself)', () => {
  it('returns the address + mailer while the record is fresh', () => {
    seedPendingEmailCode('riya@example.com');
    expect(pendingEmailOtpChallenge()).toMatchObject({ email: 'riya@example.com', delivery: 'server' });
  });

  it('drops an expired record', () => {
    seedPendingEmailCode('riya@example.com', Date.now() - (EMAIL_TTL_MS + 1000));
    expect(pendingEmailOtpChallenge()).toBeNull();
  });

  it('ignores corrupt JSON, unknown mailers and missing addresses', () => {
    sessionStorage.setItem('sc_email_otp_delivery', '{oops');
    expect(pendingEmailOtpChallenge()).toBeNull();
    sessionStorage.setItem(
      'sc_email_otp_delivery',
      JSON.stringify({ email: 'a@b.com', delivery: 'carrier-pigeon', at: Date.now() })
    );
    expect(pendingEmailOtpChallenge()).toBeNull();
    sessionStorage.setItem('sc_email_otp_delivery', JSON.stringify({ delivery: 'server', at: Date.now() }));
    expect(pendingEmailOtpChallenge()).toBeNull();
  });

  it('agrees with the in-memory copy when storage is unavailable', () => {
    rememberEmailOtpDelivery('mem@example.com', 'supabase');
    sessionStorage.clear();
    expect(pendingEmailOtpChallenge()).toMatchObject({ email: 'mem@example.com', delivery: 'supabase' });
  });
});

describe('the card comes back to the code step', () => {
  it('reload with a fresh pending code → code step for the SAME address', () => {
    seedPendingEmailCode('riya@example.com');
    render(<AuthForm />);
    // The code box is the decisive probe (the old "Code sent to" line also
    // exists elsewhere in this card with an empty value).
    expect(screen.getByLabelText('6-digit verification code')).toBeTruthy();
    expect(screen.getByText(/Code sent to/i)).toBeTruthy();
    expect(screen.getByText('riya@example.com')).toBeTruthy();
  });

  it('no pending code → the normal sign-up form', () => {
    render(<AuthForm />);
    expect(screen.queryByLabelText('6-digit verification code')).toBeNull();
    expect(screen.getAllByText(/Create Account/i).length).toBeGreaterThan(0);
  });

  it('an expired pending code does not hijack the form', () => {
    seedPendingEmailCode('riya@example.com', Date.now() - (EMAIL_TTL_MS + 1));
    render(<AuthForm />);
    expect(screen.queryByLabelText('6-digit verification code')).toBeNull();
  });
});
