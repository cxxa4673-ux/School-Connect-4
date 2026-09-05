/**
 * @vitest-environment jsdom
 */
import React from 'react';
import { ThemeProvider } from '../../context/ThemeContext';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor, act, cleanup } from '@testing-library/react';

/**
 * The manual smoke test, automated — for the split-screen login design.
 *
 * Drives the real `<App />` (real providers, real gate on `isAuthenticated`)
 * through the paths of the ivory auth card and asserts the app actually
 * changes state:
 *   - signup writes a session and the login card disappears;
 *   - the same account can sign back in with Email + Enter;
 *   - a verified phone code signs the user in the same way.
 *
 * `authService` is NOT mocked, so nothing here passes because a stub said so.
 * Only the SMS provider is simulated: without a Firebase project (and without
 * network egress) no real code can arrive, and faking that layer is the one
 * place where a lie is unavoidable.
 */

vi.mock('../../services/analytics', () => ({ trackEvent: vi.fn(), initAnalytics: vi.fn() }));

// Demo/local mode: no Supabase keys, so auth uses the localStorage path.
vi.stubEnv('VITE_SUPABASE_URL', '');
vi.stubEnv('VITE_SUPABASE_ANON_KEY', '');

const sms = vi.hoisted(() => ({
  send: vi.fn(),
  verify: vi.fn(),
}));

vi.mock('../../services/phoneAuthService', () => ({
  isPhoneOtpUsable: () => true,
  activePhoneProvider: () => 'firebase',
  initRecaptcha: vi.fn(async () => undefined),
  resetPhoneOtpFlow: vi.fn(),
  phoneOtpPendingFor: () => '+919876543210',
  normalizePhoneE164: (raw: string) => ({ ok: true, value: raw }),
  sendSmsOtp: sms.send,
  verifySmsOtp: sms.verify,
}));

const bootApp = async () => {
  const App = (await import('../../App')).default;
  let utils!: ReturnType<typeof render>;
  await act(async () => {
    utils = render(
      <ThemeProvider>
        <App />
      </ThemeProvider>
    );
  });
  return utils;
};

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  sms.send.mockReset();
  sms.verify.mockReset();
  window.history.replaceState({}, '', '/');
});

afterEach(() => {
  cleanup();
});

const PHONE_PROFILE = {
  id: 'user_phone_smoke',
  name: 'Isha Verma',
  email: 'isha@example.com',
  role: 'student',
  accountType: 'independent',
  schoolConnectId: 'SC-STU-4821',
  avatar: '',
  targetExam: 'JEE Main',
  createdAt: new Date().toISOString(),
};

describe('split-screen login page — email & password path', () => {
  it('renders the approved design: role pills, social row and labelled fields', async () => {
    await bootApp();

    await waitFor(() => expect(document.body.textContent).toMatch(/Student Login/i), { timeout: 15000 });

    // Role selector pills above the heading.
    expect(screen.getByRole('tab', { name: 'Student' })).toBeTruthy();
    expect(screen.getByRole('tab', { name: 'Parent' })).toBeTruthy();
    expect(screen.getByRole('tab', { name: 'Teacher' })).toBeTruthy();
    expect(screen.getByRole('tab', { name: 'Institution' })).toBeTruthy();

    // Social row: Google live, Apple/Facebook present but disabled.
    const google = screen.getByRole('button', { name: /Google/i });
    expect((google as HTMLButtonElement).disabled).toBe(false);
    expect((screen.getByRole('button', { name: /Apple/i }) as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByRole('button', { name: /Facebook/i }) as HTMLButtonElement).disabled).toBe(true);

    // Correct field labels (the old bug showed "Name" instead of "Email").
    expect(screen.getByLabelText('Email')).toBeTruthy();
    expect(screen.getByLabelText('Password')).toBeTruthy();
    expect(screen.getByLabelText('Remember me')).toBeTruthy();
    expect(screen.getByRole('button', { name: /Forgot password/i })).toBeTruthy();
    expect(screen.getByRole('button', { name: /^Enter$/ })).toBeTruthy();
  }, 40000);

  it('creates an account, gates it behind the 6-digit code, then enters', async () => {
    await bootApp();

    await waitFor(() => expect(document.body.textContent).toMatch(/Student Login/i), { timeout: 15000 });
    fireEvent.click(screen.getByRole('button', { name: /New here\? Create account/i }));

    fireEvent.change(screen.getByLabelText('Full name'), { target: { value: 'Isha Verma' } });
    fireEvent.change(screen.getAllByLabelText('Email')[0], { target: { value: 'isha@example.com' } });
    fireEvent.change(screen.getAllByLabelText('Password')[0], { target: { value: 'Str0ng!passw0rd' } });
    fireEvent.click(screen.getByRole('button', { name: /Create account/i }));

    // NO dashboard yet: the confirmation step replaces the form, and the demo
    // inbox chip shows the issued code (local mode has no real mailbox).
    await waitFor(() => expect(document.body.textContent).toMatch(/Confirm your email/i), { timeout: 15000 });
    expect(document.body.textContent).toMatch(/Demo inbox/);
    const code = screen.getByText(/^\d{6}$/).textContent as string;

    // A wrong code is refused and keeps the gate shut.
    fireEvent.change(screen.getByLabelText('6-digit code'), { target: { value: '000000' } });
    fireEvent.click(screen.getByRole('button', { name: /Confirm & continue/i }));
    await waitFor(() => expect(screen.getByRole('alert').textContent).toMatch(/Incorrect confirmation code/i), {
      timeout: 15000,
    });

    // The issued code confirms the account: session written, shell replaces card.
    fireEvent.change(screen.getByLabelText('6-digit code'), { target: { value: code } });
    fireEvent.click(screen.getByRole('button', { name: /Confirm & continue/i }));

    await waitFor(
      async () => {
        const { readSession } = await import('../../services/authService');
        const raw = readSession();
        expect(raw).toBeTruthy();
        const parsed = JSON.parse(raw as string);
        expect(parsed.mode).toBe('local');
        expect(parsed.profile.email).toBe('isha@example.com');
      },
      { timeout: 15000 }
    );
    await waitFor(() => expect(document.body.textContent).not.toMatch(/Student Login/i), { timeout: 15000 });
    expect(document.body.textContent).not.toMatch(/Something went wrong/i);
  }, 40000);

  it('can sign the same account back in', async () => {
    // First create it through the UI (including the confirmation gate), then
    // boot again and log in.
    await bootApp();
    fireEvent.click(await screen.findByRole('button', { name: /New here\? Create account/i }, { timeout: 15000 }));
    fireEvent.change(screen.getByLabelText('Full name'), { target: { value: 'Rohan Das' } });
    fireEvent.change(screen.getAllByLabelText('Email')[0], { target: { value: 'rohan@example.com' } });
    fireEvent.change(screen.getAllByLabelText('Password')[0], { target: { value: 'Str0ng!passw0rd' } });
    fireEvent.click(screen.getByRole('button', { name: /Create account/i }));
    await waitFor(() => expect(document.body.textContent).toMatch(/Confirm your email/i), { timeout: 15000 });
    const code = screen.getByText(/^\d{6}$/).textContent as string;
    fireEvent.change(screen.getByLabelText('6-digit code'), { target: { value: code } });
    fireEvent.click(screen.getByRole('button', { name: /Confirm & continue/i }));
    await waitFor(() => expect(document.body.textContent).not.toMatch(/Student Login/i), { timeout: 15000 });
    cleanup();

    // A fresh browser, not a fresh component: the remembered session is exactly
    // why a second boot would skip the login card. Drop the session only —
    // the demo user store lives in localStorage too, and clearing it would
    // delete the very account we are about to sign back into.
    localStorage.removeItem('sc_auth_session');
    sessionStorage.removeItem('sc_auth_session');

    await bootApp();
    await waitFor(() => expect(document.body.textContent).toMatch(/Student Login/i), { timeout: 15000 });
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'rohan@example.com' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'Str0ng!passw0rd' } });
    fireEvent.click(screen.getByRole('button', { name: /^Enter$/ }));
    await waitFor(() => expect(document.body.textContent).not.toMatch(/Student Login/i), { timeout: 15000 });
  }, 60000);
});

describe('split-screen login page — mobile OTP path', () => {
  it('sends a code, shows the input only afterwards, and signs in on verify', async () => {
    sms.send.mockResolvedValue({ ok: true, message: 'OTP sent.', sentTo: '+919876543210' });
    sms.verify.mockResolvedValue({ ok: true, provider: 'firebase', user: PHONE_PROFILE });

    await bootApp();
    await waitFor(() => expect(document.body.textContent).toMatch(/Student Login/i), { timeout: 15000 });

    fireEvent.click(screen.getByRole('button', { name: /Mobile OTP/i }));
    const number = await screen.findByLabelText('Mobile number', {}, { timeout: 15000 });

    // Firebase renders its invisible challenge into this node; without it the
    // verifier cannot be constructed at all.
    expect(document.getElementById('recaptcha-container')).toBeTruthy();

    const codeFieldBefore = () => screen.queryByLabelText('6-digit code');
    expect(codeFieldBefore()).toBeNull(); // the code step is conditional

    fireEvent.change(number, { target: { value: '98765 43210' } });
    fireEvent.click(screen.getByRole('button', { name: /Send one-time code/i }));
    await waitFor(() => expect(sms.send).toHaveBeenCalled());
    expect(sms.send).toHaveBeenLastCalledWith('98765 43210');

    // Step 2 appears, addressed to the normalised number.
    const codeInput = await screen.findByLabelText('6-digit code');
    expect(document.body.textContent).toContain('+919876543210');

    fireEvent.change(codeInput, { target: { value: '000000' } });
    fireEvent.click(screen.getByRole('button', { name: /Verify & sign in/i }));
    await waitFor(() => expect(sms.verify).toHaveBeenCalledWith('000000'));

    // The card is gone: AppContext accepted the profile and let the app in.
    await waitFor(() => expect(document.body.textContent).not.toMatch(/Student Login/i), { timeout: 15000 });
    expect(document.body.textContent).not.toMatch(/Something went wrong/i);

    // This profile has no avatar, which used to render <img src=""> in the app
    // chrome — one re-download of the whole page per avatar.
    expect(document.querySelectorAll('img[src=""]')).toHaveLength(0);
  }, 40000);

  it('reports a provider failure instead of pretending a code is coming', async () => {
    sms.send.mockResolvedValue({
      ok: false,
      providerUnavailable: true,
      error: 'Supabase rejected the request because the Phone provider is switched off.',
    });

    await bootApp();
    await waitFor(() => expect(document.body.textContent).toMatch(/Student Login/i), { timeout: 15000 });
    fireEvent.click(screen.getByRole('button', { name: /Mobile OTP/i }));
    fireEvent.change(await screen.findByLabelText('Mobile number', {}, { timeout: 15000 }), {
      target: { value: '9876543210' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Send one-time code/i }));

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toMatch(/Phone provider is switched off/i);
    // Still on the number step, and the button is usable again.
    expect(screen.queryByLabelText('6-digit code')).toBeNull();
    expect((screen.getByRole('button', { name: /Send one-time code/i }) as HTMLButtonElement).disabled).toBe(false);
  }, 40000);
});
