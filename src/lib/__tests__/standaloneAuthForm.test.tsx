/**
 * @vitest-environment jsdom
 */
import React from 'react';
import { ThemeProvider } from '../../context/ThemeContext';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor, act, cleanup } from '@testing-library/react';

/**
 * Tests for the standalone two-tab card at `src/components/AuthForm.tsx` (the
 * component from the auth spec), mounted through the real app via
 * `?auth=standalone` so `useApp()` and the auth gate are the production ones.
 *
 * These cover the four corrections the spec needed, and each one fails if the
 * snippet is ever pasted back verbatim:
 *   - sign-up without a name field can never succeed;
 *   - `sendPhoneOTP`/`verifyPhoneOTP` return a result object, so a `try/catch`
 *     alone reports "success" on a failed send;
 *   - a verified session has to reach app state, not just a green string;
 *   - exactly one `#recaptcha-container` on the page.
 */

vi.mock('../../services/analytics', () => ({ trackEvent: vi.fn(), initAnalytics: vi.fn() }));

vi.stubEnv('VITE_SUPABASE_URL', '');
vi.stubEnv('VITE_SUPABASE_ANON_KEY', '');

const sms = vi.hoisted(() => ({ send: vi.fn(), verify: vi.fn() }));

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

const boot = async () => {
  const App = (await import('../../App')).default;
  await act(async () => {
    render(
      <ThemeProvider>
        <App />
      </ThemeProvider>
    );
  });
};

// The marker for "still on the auth card": the standalone card's own headings
// (the app tabset says "School-Connect access", this one says "Email Login").
const GATE = /Email Login|Email Sign Up|Phone OTP Authentication/i;

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  sms.send.mockReset();
  sms.verify.mockReset();
  window.history.replaceState({}, '', '/?auth=standalone');
  localStorage.setItem('sc_auth_layout', 'standalone');
});

afterEach(() => {
  cleanup();
});

const PHONE_PROFILE = {
  id: 'user_standalone_phone',
  name: 'Nia Kapoor',
  email: 'nia@example.com',
  role: 'student' as const,
  accountType: 'independent' as const,
  schoolConnectId: 'SC-STU-1122',
  avatar: '',
  targetExam: 'JEE Main' as const,
  createdAt: new Date().toISOString(),
};

describe('standalone AuthForm — email tab', () => {
  it('prefills the sign-up panel from the landing page (?signup=1&…) and keeps the chosen role', async () => {
    // The marketing page hands off like this:
    window.history.replaceState(
      {},
      '',
      '/?signup=1&name=Isha%20Verma&email=isha%40example.com&role=parent&exam=NEET%20UG'
    );
    await boot();
    await waitFor(() => expect(screen.getByRole('tab', { name: /Phone OTP/i })).toBeTruthy(), { timeout: 15000 });

    // Lands on the SIGN-UP panel (not login), with name + email prefilled.
    expect(screen.getByRole('heading', { name: /Email Sign Up/i })).toBeTruthy();
    expect((screen.getByLabelText('Full name') as HTMLInputElement).value).toBe('Isha Verma');
    expect((screen.getByLabelText('Email Address') as HTMLInputElement).value).toBe('isha@example.com');

    // The parent pill is the selected one — the role choice was not dropped.
    const parentPill = screen.getByRole('button', { name: /^parent$/i });
    expect(parentPill.getAttribute('aria-pressed')).toBe('true');
    // Parent is not a student → no exam selector shown.
    expect(screen.queryByLabelText('Target exam')).toBeNull();

    // One-shot: the prefill params are stripped from the address bar.
    expect(window.location.search).not.toContain('signup=1');
  }, 40000);

  it('renders the spec card, not the app tabset, and needs a name to sign up', async () => {
    await boot();
    await waitFor(() => expect(screen.getByRole('tab', { name: /Phone OTP/i })).toBeTruthy(), { timeout: 15000 });

    // The two-tab switcher, defaulting to Email Login.
    expect(screen.getByRole('heading', { name: /Email Login/i })).toBeTruthy();
    expect(screen.queryByRole('tab', { name: /Create account/i })).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: /Don't have an account\? Sign Up/ }));
    expect(screen.getByRole('heading', { name: /Email Sign Up/i })).toBeTruthy();
    expect(screen.getByLabelText('Full name')).toBeTruthy();

    fireEvent.change(screen.getByLabelText('Full name'), { target: { value: '   ' } });
    fireEvent.change(screen.getByLabelText('Email Address'), { target: { value: 'no.name@example.com' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'Str0ng!passw0rd' } });
    fireEvent.click(screen.getByRole('button', { name: /^Sign Up$/ }));

    // A whitespace-only name passes the browser's `required` check, so this is
    // the message the service-side validation has to produce — never a silent
    // "success" on an account with no name.
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toMatch(/full name/i);
    expect(document.body.textContent).not.toMatch(/Signup successful/i);
  }, 40000);

  it('signs up, applies the session, and gets past the app gate', async () => {
    await boot();
    await waitFor(() => expect(document.body.textContent).toMatch(GATE), { timeout: 15000 });

    fireEvent.click(screen.getByRole('button', { name: /Don't have an account\? Sign Up/ }));
    fireEvent.change(screen.getByLabelText('Full name'), { target: { value: 'Isha Verma' } });
    fireEvent.change(screen.getByLabelText('Email Address'), { target: { value: 'standalone@example.com' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'Str0ng!passw0rd' } });
    fireEvent.click(screen.getByRole('button', { name: /^Sign Up$/ }));

    // No dashboard yet: the confirmation gate appears, with the demo inbox code.
    await waitFor(() => expect(screen.getByTitle('Tap to fill the code')).toBeTruthy(), { timeout: 15000 });
    expect(document.body.textContent).toMatch(/Demo inbox/);
    fireEvent.click(screen.getByTitle('Tap to fill the code'));
    fireEvent.click(screen.getByRole('button', { name: /Confirm & continue/i }));

    await waitFor(() => expect(document.body.textContent).not.toMatch(GATE), { timeout: 15000 });
    const { readSession } = await import('../../services/authService');
    const raw = readSession();
    expect(raw).toBeTruthy();
    expect(JSON.parse(raw as string).profile.email).toBe('standalone@example.com');
  }, 40000);

  it('never celebrates a failed sign-in', async () => {
    // Create the account first, then get the password wrong on purpose.
    await boot();
    await waitFor(() => expect(document.body.textContent).toMatch(GATE), { timeout: 15000 });
    fireEvent.click(screen.getByRole('button', { name: /Don't have an account\? Sign Up/ }));
    fireEvent.change(screen.getByLabelText('Full name'), { target: { value: 'Rohan Das' } });
    fireEvent.change(screen.getByLabelText('Email Address'), { target: { value: 'wrongpw@example.com' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'Str0ng!passw0rd' } });
    fireEvent.click(screen.getByRole('button', { name: /^Sign Up$/ }));
    await waitFor(() => expect(screen.getByTitle('Tap to fill the code')).toBeTruthy(), { timeout: 15000 });
    fireEvent.click(screen.getByTitle('Tap to fill the code'));
    fireEvent.click(screen.getByRole('button', { name: /Confirm & continue/i }));
    await waitFor(() => expect(document.body.textContent).not.toMatch(GATE), { timeout: 15000 });
    cleanup();
    localStorage.removeItem('sc_auth_session');
    sessionStorage.removeItem('sc_auth_session');

    await boot();
    await waitFor(() => expect(document.body.textContent).toMatch(GATE), { timeout: 15000 });
    fireEvent.change(screen.getByLabelText('Email Address'), { target: { value: 'wrongpw@example.com' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'totally-wrong' } });
    fireEvent.click(screen.getByRole('button', { name: /^Login$/ }));

    await waitFor(() => expect(screen.getByRole('alert').textContent).toMatch(/Incorrect password/i), {
      timeout: 15000,
    });
    expect(document.body.textContent).not.toMatch(/Logged in successfully/i);
    expect(document.body.textContent).toMatch(GATE);
  }, 60000);
});

  it('can also be mounted bare, exactly as the spec mounts it', async () => {
    // No AppProvider here — that is the whole shape of the spec's `App.tsx`, and
    // `useApp()` would have thrown. It must render, work, and hand the profile to
    // `onSuccess` instead of claiming it opened a dashboard it cannot reach.
    cleanup();
    const AuthForm = (await import('../../components/AuthForm')).default;
    const seen: unknown[] = [];
    await act(async () => {
      render(<AuthForm onSuccess={(user) => seen.push(user)} />);
    });

    fireEvent.click(screen.getByRole('button', { name: /Don't have an account\? Sign Up/ }));
    fireEvent.change(screen.getByLabelText('Full name'), { target: { value: 'Bare Mount' } });
    fireEvent.change(screen.getByLabelText('Email Address'), { target: { value: 'bare@example.com' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'Str0ng!passw0rd' } });
    fireEvent.click(screen.getByRole('button', { name: /^Sign Up$/ }));

    // The gate: no onSuccess, no session — just the confirmation step with the
    // demo inbox code. Completing it hands the profile to onSuccess and writes
    // the session, exactly what a bare host needs to close its modal.
    await waitFor(() => expect(screen.getByTitle('Tap to fill the code')).toBeTruthy(), { timeout: 15000 });
    expect(seen).toHaveLength(0);
    const { readSession } = await import('../../services/authService');
    expect(readSession()).toBeNull();

    fireEvent.click(screen.getByTitle('Tap to fill the code'));
    fireEvent.click(screen.getByRole('button', { name: /Confirm & continue/i }));

    await waitFor(() => expect(seen).toHaveLength(1));
    expect((seen[0] as { email?: string }).email).toBe('bare@example.com');
    expect(readSession()).toContain('bare@example.com');
  }, 40000);

describe('standalone AuthForm — phone tab', () => {
  it('keeps one reCAPTCHA container, withholds the code field, and signs in for real', async () => {
    sms.send.mockResolvedValue({ ok: true, message: 'OTP sent.', sentTo: '+919876543210' });
    sms.verify.mockResolvedValue({ ok: true, provider: 'firebase', user: PHONE_PROFILE });

    await boot();
    await waitFor(() => expect(screen.getByRole('tab', { name: /Phone OTP/i })).toBeTruthy(), { timeout: 15000 });
    fireEvent.click(screen.getByRole('tab', { name: /Phone OTP/i }));

    expect(document.querySelectorAll('#recaptcha-container')).toHaveLength(1);

    fireEvent.change(screen.getByLabelText('Phone Number (with Country Code)'), { target: { value: '98765 43210' } });
    fireEvent.click(screen.getByRole('button', { name: /Send OTP/i }));
    await waitFor(() => expect(sms.send).toHaveBeenCalledWith('98765 43210'));

    const otp = await screen.findByLabelText('Enter 6-Digit OTP');
    expect(document.body.textContent).toContain('+919876543210');
    expect((screen.getByRole('button', { name: /Verify & Login/i }) as HTMLButtonElement).disabled).toBe(true);

    fireEvent.change(otp, { target: { value: '12ab34' } });
    expect((otp as HTMLInputElement).value).toBe('1234'); // digits only
    expect((screen.getByRole('button', { name: /Verify & Login/i }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.change(otp, { target: { value: '123456' } });
    fireEvent.click(screen.getByRole('button', { name: /Verify & Login/i }));
    await waitFor(() => expect(sms.verify).toHaveBeenCalledWith('123456'));

    await waitFor(() => expect(document.body.textContent).not.toMatch(GATE), { timeout: 15000 });
    expect(document.body.textContent).not.toMatch(/Logged in successfully!/i); // replaced by the real status
  }, 40000);

  it('surfaces a rejected send instead of moving on to a code that will never come', async () => {
    sms.send.mockResolvedValue({
      ok: false,
      providerUnavailable: true,
      error: 'Supabase rejected the request because the Phone provider is switched off.',
    });

    await boot();
    await waitFor(() => expect(screen.getByRole('tab', { name: /Phone OTP/i })).toBeTruthy(), { timeout: 15000 });
    fireEvent.click(screen.getByRole('tab', { name: /Phone OTP/i }));
    fireEvent.change(screen.getByLabelText('Phone Number (with Country Code)'), { target: { value: '9876543210' } });
    fireEvent.click(screen.getByRole('button', { name: /Send OTP/i }));

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toMatch(/switched off/i);
    expect(screen.queryByLabelText('Enter 6-Digit OTP')).toBeNull();
    expect(document.body.textContent).not.toMatch(/OTP sent to your phone number/i);
    expect((screen.getByRole('button', { name: /Send OTP/i }) as HTMLButtonElement).disabled).toBe(false);
  }, 40000);
});
