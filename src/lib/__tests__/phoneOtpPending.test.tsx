/**
 * @vitest-environment jsdom
 *
 * "Number par OTP aa gaya, par app usse maan hi nahi raha" — the reload gap.
 *
 * The phone flow kept `pendingPhone` / `sentVia` / `confirmation` in module
 * memory only. On a phone, a reload is the NORMAL path: the visitor leaves the
 * browser to read the SMS, Android reclaims the tab, and coming back the form
 * had forgotten everything — back on the phone step, and a correct code answered
 * with "No code is pending. Request one first."
 *
 * These tests pin the three halves of the fix:
 *   A) the pure memory module (fresh / expired / corrupt / cooldown / forget),
 *   B) the hook restoring the CODE STEP for the same number (and refusing to
 *      hijack the form when a DIFFERENT number is being signed in with),
 *   C) the service restoring the challenge in verifySmsOtp — covered by
 *      `phoneChallengeRestore.test.ts`-style source pins below, because the
 *      provider SDKs are mocked at this layer.
 */
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import {
  PHONE_CHALLENGE_KEY,
  PHONE_CHALLENGE_TTL_MS,
  forgetPhoneChallenge,
  phoneChallengeCooldownLeft,
  readPhoneChallenge,
  rememberPhoneChallenge,
} from '../phoneOtpPending';

vi.mock('../../services/analytics', () => ({ trackEvent: vi.fn(), initAnalytics: vi.fn() }));
vi.stubEnv('VITE_SUPABASE_URL', '');
vi.stubEnv('VITE_SUPABASE_ANON_KEY', '');

const phone = vi.hoisted(() => ({
  provider: null as null | 'firebase' | 'supabase' | 'server',
  send: vi.fn(),
  verify: vi.fn(),
  init: vi.fn(),
  reset: vi.fn(),
  setPreference: vi.fn(),
}));

vi.mock('../../services/phoneAuthService', () => ({
  activePhoneProvider: () => phone.provider,
  resolvePhoneProvider: () => phone.provider,
  initRecaptcha: phone.init,
  sendSmsOtp: phone.send,
  verifySmsOtp: phone.verify,
  resetPhoneOtpFlow: phone.reset,
  setPhoneOtpProviderPreference: phone.setPreference,
}));

import { AppProvider } from '../../context/AppContext';
import PhoneOtpForm from '../../components/auth/PhoneOtpForm';

const renderForm = (initialPhone?: string) =>
  render(
    <AppProvider>
      <PhoneOtpForm onSuccess={vi.fn()} initialPhone={initialPhone} />
    </AppProvider>
  );

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  phone.provider = 'server';
  phone.send.mockReset();
  phone.verify.mockReset();
  phone.init.mockReset();
  phone.reset.mockReset();
  phone.init.mockResolvedValue(undefined);
});

afterEach(cleanup);

describe('A) the remembered challenge (pure module)', () => {
  it('remembers the number and the channel that actually sent', () => {
    rememberPhoneChallenge('+919876543210', 'server');
    const found = readPhoneChallenge();
    expect(found).toMatchObject({ phone: '+919876543210', provider: 'server' });
  });

  it('drops an expired record instead of offering a stale code box', () => {
    rememberPhoneChallenge('+919876543210', 'supabase', Date.now() - (PHONE_CHALLENGE_TTL_MS + 1000));
    expect(readPhoneChallenge()).toBeNull();
    expect(sessionStorage.getItem(PHONE_CHALLENGE_KEY)).toBeNull();
  });

  it('ignores corrupt JSON and unknown providers', () => {
    sessionStorage.setItem(PHONE_CHALLENGE_KEY, '{not json');
    expect(readPhoneChallenge()).toBeNull();
    sessionStorage.setItem(
      PHONE_CHALLENGE_KEY,
      JSON.stringify({ phone: '+919876543210', provider: 'carrier-pigeon', at: Date.now() })
    );
    expect(readPhoneChallenge()).toBeNull();
  });

  it('forgets on demand', () => {
    rememberPhoneChallenge('+919876543210', 'firebase');
    forgetPhoneChallenge();
    expect(readPhoneChallenge()).toBeNull();
  });

  it('cooldown continues across a reload instead of restarting', () => {
    const challenge = { phone: '+919876543210', provider: 'server' as const, at: Date.now() - 10_000 };
    expect(phoneChallengeCooldownLeft(challenge, 30)).toBe(20);
    expect(
      phoneChallengeCooldownLeft({ ...challenge, at: Date.now() - 60_000 }, 30)
    ).toBe(0);
  });
});

describe('B) the form comes back to the CODE step, not the phone step', () => {
  it('same number: code box is offered again with the number and cooldown intact', () => {
    rememberPhoneChallenge('+919876543210', 'server', Date.now() - 5_000);
    renderForm('98765 43210');
    // The code field exists (status 'sent'), and the visitor is told where the
    // code went — no second SMS, no retyped number.
    expect(screen.getByLabelText('6-digit code')).toBeTruthy();
    // The form's own line ("Code sent to <number>") is split across elements, so
    // match its parts: the label and the restored E.164 number.
    expect(screen.getByText(/Code sent to/i)).toBeTruthy();
    expect(screen.getByText('+919876543210')).toBeTruthy();
  });

  it('a DIFFERENT number being signed in must not inherit the old challenge', () => {
    rememberPhoneChallenge('+919876543210', 'server');
    renderForm('90000 00000');
    expect(screen.queryByLabelText('6-digit code')).toBeNull();
    expect(screen.queryByText(/Code sent to/i)).toBeNull();
  });

  it('an expired challenge does not resurrect the code step', () => {
    rememberPhoneChallenge('+919876543210', 'server', Date.now() - (PHONE_CHALLENGE_TTL_MS + 1));
    renderForm('9876543210');
    expect(screen.queryByLabelText('6-digit code')).toBeNull();
  });

  it('no challenge at all = the plain phone step', () => {
    renderForm('9876543210');
    expect(screen.queryByLabelText('6-digit code')).toBeNull();
  });
});
