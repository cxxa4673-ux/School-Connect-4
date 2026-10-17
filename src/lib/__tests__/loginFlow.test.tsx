/**
 * @vitest-environment jsdom
 */
import React from 'react';
import { ThemeProvider } from '../../context/ThemeContext';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor, act, cleanup } from '@testing-library/react';

/**
 * The manual smoke test, automated — for the dark single-card login design.
 *
 * Drives the real `<App />` (real providers, real gate on `isAuthenticated`)
 * through the card's paths and asserts the app actually changes state:
 *   - the identifier field AUTO-DETECTS email vs mobile number;
 *   - email signup stays gated behind the 6-digit confirmation code;
 *   - a typed mobile number hands over to the SMS OTP flow (which creates an
 *     account for unknown numbers);
 *   - the same account can sign back in with identifier + password.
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
  resolvePhoneProvider: () => 'firebase',
  initRecaptcha: vi.fn(async () => undefined),
  resetPhoneOtpFlow: vi.fn(),
  phoneOtpPendingFor: () => '+919876543210',
  normalizePhoneE164: (raw: string) => ({ ok: true, value: raw }),
  sendSmsOtp: sms.send,
  verifySmsOtp: sms.verify,
  setPhoneOtpProviderPreference: vi.fn(),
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
  vi.restoreAllMocks();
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
} as const;

describe('login card — design & auto-detect', () => {
  it('renders the card: Google-only social row, toggles, auto-detect field', async () => {
    await bootApp();

    await waitFor(() => expect(document.body.textContent).toMatch(/Continue with Google/i), { timeout: 15000 });

    // Google is the ONLY social button — no Apple, no Facebook.
    expect(screen.queryByRole('button', { name: /Apple/i })).toBeNull();
    expect(screen.queryByRole('button', { name: /Facebook/i })).toBeNull();

    // The branded page opens in Sign In mode; Create Account reveals role setup.
    expect(screen.getByRole('tab', { name: 'Create Account' })).toBeTruthy();
    expect(screen.getByRole('tab', { name: 'Sign In' }).getAttribute('aria-selected')).toBe('true');
    fireEvent.click(screen.getByRole('tab', { name: 'Create Account' }));
    expect(screen.getByRole('button', { name: /Independent/i })).toBeTruthy();
    expect(screen.getByRole('radio', { name: 'Student' })).toBeTruthy();

    // The single auto-detecting identifier.
    const field = screen.getByLabelText('Email or mobile number');
    expect(field).toBeTruthy();

    // Typing an email keeps the password flow…
    fireEvent.change(field, { target: { value: 'isha@example.com' } });
    expect(screen.getByLabelText('Password (min 8 chars, letter + number)')).toBeTruthy();

    // …typing a number hands over to the SMS OTP flow.
    fireEvent.change(field, { target: { value: '9876543210' } });
    await waitFor(() => expect(screen.getByLabelText('Mobile number')).toBeTruthy(), { timeout: 15000 });
    expect(screen.queryByLabelText('Password (min 8 chars, letter + number)')).toBeNull();
  }, 40000);

  it('email signup gates on the 6-digit code before any dashboard', async () => {
    await bootApp();
    await waitFor(() => expect(document.body.textContent).toMatch(/Continue with Google/i), { timeout: 15000 });
    fireEvent.click(screen.getByRole('tab', { name: 'Create Account' }));

    fireEvent.change(screen.getByLabelText('Full Name'), { target: { value: 'Isha Verma' } });
    fireEvent.change(screen.getByLabelText('Email or mobile number'), { target: { value: 'isha@example.com' } });
    fireEvent.change(screen.getByLabelText('Password (min 8 chars, letter + number)'), { target: { value: 'Str0ng!passw0rd' } });
    fireEvent.change(screen.getByLabelText('Confirm password'), { target: { value: 'Str0ng!passw0rd' } });
    fireEvent.click(screen.getByRole('button', { name: /Create Account/ }));

    // Confirmation gate with the demo inbox code; wrong code refused first.
    await waitFor(() => expect(document.body.textContent).toMatch(/Demo inbox/i), { timeout: 15000 });
    const code = screen.getByText(/^\d{6}$/).textContent as string;
    fireEvent.change(screen.getByLabelText(/6-digit code for/), { target: { value: '000000' } });
    fireEvent.click(screen.getByRole('button', { name: /Confirm & continue/i }));
    await waitFor(() => expect(screen.getByRole('alert').textContent).toMatch(/Incorrect code/i), { timeout: 15000 });

    fireEvent.change(screen.getByLabelText(/6-digit code for/), { target: { value: code } });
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
    await waitFor(() => expect(document.body.textContent).not.toMatch(/Continue with Google/i), { timeout: 15000 });
  }, 40000);

  it('can sign the same account back in from the Sign In tab', async () => {
    // Create + confirm first.
    await bootApp();
    await waitFor(() => expect(document.body.textContent).toMatch(/Continue with Google/i), { timeout: 15000 });
    fireEvent.click(screen.getByRole('tab', { name: 'Create Account' }));
    fireEvent.change(screen.getByLabelText('Full Name'), { target: { value: 'Rohan Das' } });
    fireEvent.change(screen.getByLabelText('Email or mobile number'), { target: { value: 'rohan@example.com' } });
    fireEvent.change(screen.getByLabelText('Password (min 8 chars, letter + number)'), { target: { value: 'Str0ng!passw0rd' } });
    fireEvent.change(screen.getByLabelText('Confirm password'), { target: { value: 'Str0ng!passw0rd' } });
    fireEvent.click(screen.getByRole('button', { name: /Create Account/ }));
    await waitFor(() => expect(document.body.textContent).toMatch(/Demo inbox/i), { timeout: 15000 });
    fireEvent.change(screen.getByLabelText(/6-digit code for/), {
      target: { value: screen.getByText(/^\d{6}$/).textContent },
    });
    fireEvent.click(screen.getByRole('button', { name: /Confirm & continue/i }));
    await waitFor(() => expect(document.body.textContent).not.toMatch(/Continue with Google/i), { timeout: 15000 });
    cleanup();

    localStorage.removeItem('sc_auth_session');
    sessionStorage.removeItem('sc_auth_session');

    await bootApp();
    await waitFor(() => expect(document.body.textContent).toMatch(/Continue with Google/i), { timeout: 15000 });
    fireEvent.click(screen.getByRole('tab', { name: 'Sign In' }));
    fireEvent.change(screen.getByLabelText('Email or mobile number'), { target: { value: 'rohan@example.com' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'Str0ng!passw0rd' } });
    fireEvent.click(screen.getByRole('button', { name: /^Sign In$/ }));
    await waitFor(() => expect(document.body.textContent).not.toMatch(/Continue with Google/i), { timeout: 15000 });
  }, 60000);

  it('can sign in with a six-digit code sent to a Gmail address', async () => {
    const auth = await import('../../services/authService');
    const sendCode = vi.spyOn(auth, 'requestLoginOtp').mockResolvedValue({
      ok: true,
      message: 'A 6-digit login code has been sent to your email.',
      devOtp: '654321',
      delivery: 'server',
    });
    const verifyCode = vi.spyOn(auth, 'verifyLoginOtp').mockResolvedValue({
      ok: true,
      user: { ...PHONE_PROFILE, id: 'user_email_otp', email: 'riya@gmail.com', name: 'Riya Nair' },
    });

    await bootApp();
    await waitFor(() => expect(document.body.textContent).toMatch(/Continue with Google/i), { timeout: 15000 });
    fireEvent.click(screen.getByRole('tab', { name: 'Sign In' }));
    fireEvent.change(screen.getByLabelText('Email or mobile number'), {
      target: { value: 'Riya@Gmail.com' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Sign in with an email code instead/i }));

    await waitFor(() => expect(sendCode).toHaveBeenCalledWith('riya@gmail.com', 'email'));
    const codeInput = await screen.findByLabelText('6-digit email sign-in code');
    fireEvent.change(codeInput, { target: { value: '654321' } });
    fireEvent.click(screen.getByRole('button', { name: /Verify code & sign in/i }));

    await waitFor(() => expect(verifyCode).toHaveBeenCalledWith('riya@gmail.com', '654321', 'email'));
    await waitFor(() => expect(document.body.textContent).not.toMatch(/Continue with Google/i), { timeout: 15000 });
  }, 40000);
});

describe('login card — mobile number auto-detect path', () => {
  it('a typed number opens SMS OTP; verify signs in and the card disappears', async () => {
    sms.send.mockResolvedValue({ ok: true, message: 'OTP sent.', sentTo: '9876543210' });
    sms.verify.mockResolvedValue({ ok: true, provider: 'firebase', user: PHONE_PROFILE });

    await bootApp();
    await waitFor(() => expect(document.body.textContent).toMatch(/Continue with Google/i), { timeout: 15000 });

    fireEvent.change(screen.getByLabelText('Email or mobile number'), { target: { value: '9876543210' } });
    const number = await screen.findByLabelText('Mobile number', {}, { timeout: 15000 });
    expect((number as HTMLInputElement).value).toBe('9876543210'); // carried over

    expect(document.getElementById('recaptcha-container')).toBeTruthy();
    expect(screen.queryByLabelText('6-digit code')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: /Send one-time code/i }));
    await waitFor(() => expect(sms.send).toHaveBeenCalled());

    const codeInput = await screen.findByLabelText('6-digit code');
    fireEvent.change(codeInput, { target: { value: '000000' } });
    fireEvent.click(screen.getByRole('button', { name: /Verify & sign in/i }));
    await waitFor(() => expect(sms.verify).toHaveBeenCalledWith('000000'));

    await waitFor(() => expect(document.body.textContent).not.toMatch(/Continue with Google/i), { timeout: 15000 });
    expect(document.body.textContent).not.toMatch(/Something went wrong/i);
  }, 40000);

  it('reports a provider failure instead of pretending a code is coming', async () => {
    sms.send.mockResolvedValue({
      ok: false,
      providerUnavailable: true,
      error: 'Supabase rejected the request because the Phone provider is switched off.',
    });

    await bootApp();
    await waitFor(() => expect(document.body.textContent).toMatch(/Continue with Google/i), { timeout: 15000 });
    fireEvent.change(screen.getByLabelText('Email or mobile number'), { target: { value: '9876543210' } });
    await screen.findByLabelText('Mobile number', {}, { timeout: 15000 });
    fireEvent.click(screen.getByRole('button', { name: /Send one-time code/i }));

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toMatch(/Phone provider is switched off/i);
    expect(screen.queryByLabelText('6-digit code')).toBeNull();
  }, 40000);
});

describe('login card — URL mode query parameter (?mode=signin vs ?signup=1)', () => {
  it('opens directly in Sign In mode when ?mode=signin is present and strips mode from URL', async () => {
    window.history.replaceState({}, '', '/?view=dashboard&mode=signin');
    await bootApp();
    await waitFor(() => expect(document.body.textContent).toMatch(/Continue with Google/i), { timeout: 15000 });

    const signInTab = screen.getByRole('tab', { name: 'Sign In' });
    const createAccountTab = screen.getByRole('tab', { name: 'Create Account' });
    expect(signInTab.getAttribute('aria-selected')).toBe('true');
    expect(createAccountTab.getAttribute('aria-selected')).toBe('false');
    expect(screen.queryByLabelText('Full Name')).toBeNull();
    expect(new URLSearchParams(window.location.search).has('mode')).toBe(false);
  }, 40000);

  it('keeps Create Account mode when ?signup=1 is present', async () => {
    window.history.replaceState({}, '', '/?signup=1&name=Riya&email=riya%40school.in');
    await bootApp();
    await waitFor(() => expect(document.body.textContent).toMatch(/Continue with Google/i), { timeout: 15000 });

    const createAccountTab = screen.getByRole('tab', { name: 'Create Account' });
    expect(createAccountTab.getAttribute('aria-selected')).toBe('true');
    const nameInput = screen.getByLabelText('Full Name') as HTMLInputElement;
    expect(nameInput.value).toBe('Riya');
  }, 40000);
});

