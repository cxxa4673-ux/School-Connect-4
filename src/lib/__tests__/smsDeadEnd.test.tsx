/**
 * @vitest-environment jsdom
 */
import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';

/**
 * The phone-OTP DEAD-END states — the part of "OTP nahi aa raha" this repo kept
 * getting wrong:
 *
 *  1. When NO channel on the deployment can text (Firebase billing-blocked, no
 *     Supabase phone, no server SMS key), the user used to get a bare error and
 *     an endless retry loop. Now the send chain flags `providerUnavailable`
 *     (see phoneAuth.test.ts) and the form renders the OWNER SETUP GUIDE —
 *     collapsed, visitor-safe, with the exact names the owner must paste.
 *  2. When a code went out via the browser-side provider but the server ALSO
 *     has its own sender, the code step offers the second channel so "SMS nahi
 *     aaya" has a real answer. Verify follows the channel that actually sent
 *     the pending code.
 *  3. GitHub sign-in was removed on the owner's request ("study app me GitHub
 *     kaun use karega") — pinned so it stays out.
 */

vi.mock('../../services/analytics', () => ({ trackEvent: vi.fn(), initAnalytics: vi.fn() }));
// Local/demo mode, so AppProvider does not spend the test awaiting Supabase.
vi.stubEnv('VITE_SUPABASE_URL', '');
vi.stubEnv('VITE_SUPABASE_ANON_KEY', '');

const phone = vi.hoisted(() => ({
  provider: 'firebase' as 'firebase' | 'supabase' | null,
  send: vi.fn(),
  verify: vi.fn(),
  init: vi.fn(),
  reset: vi.fn(),
  setPreference: vi.fn(),
}));

vi.mock('../../services/phoneAuthService', () => ({
  activePhoneProvider: () => phone.provider,
  // The hook and AuthForm read the RESOLVED provider (deployment pin included),
  // so the mock answers both — see resolvePhoneProvider in phoneAuthService.
  resolvePhoneProvider: () => phone.provider,
  initRecaptcha: phone.init,
  sendSmsOtp: phone.send,
  verifySmsOtp: phone.verify,
  resetPhoneOtpFlow: phone.reset,
  setPhoneOtpProviderPreference: phone.setPreference,
}));

import { AppProvider } from '../../context/AppContext';
import { applyRuntimeConfig, resetRuntimeConfig } from '../../lib/config';
import PhoneOtpForm from '../../components/auth/PhoneOtpForm';

const renderForm = (onSuccess = vi.fn()) =>
  render(
    <AppProvider>
      <PhoneOtpForm onSuccess={onSuccess} />
    </AppProvider>
  );

const fillAndSubmit = async (container: HTMLElement) => {
  fireEvent.change(screen.getByLabelText('Mobile number'), { target: { value: '98765 43210' } });
  fireEvent.submit(container.querySelector('form')!);
};

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  resetRuntimeConfig();
  phone.provider = 'firebase';
  phone.send.mockReset();
  phone.verify.mockReset();
  phone.init.mockReset();
  phone.setPreference.mockReset();
  phone.init.mockResolvedValue(undefined);
  phone.reset.mockReset();
});

afterEach(() => {
  cleanup();
});

describe('no-SMS-channel dead end (owner setup guide)', () => {
  it('renders the owner guide when the send reports "no channel can text"', async () => {
    // Production jaisa gate: vitest me DEV hamesha true hota hai, aur dev gate
    // khule hone par displayError raw text dikhata hai. Visitor copy assert karne
    // ke liye documented test seam use karo (devPanel.ts).
    (globalThis as { __SC_DEV_PANEL_FORCE__?: boolean }).__SC_DEV_PANEL_FORCE__ = false;
    // Every sentence of the raw error is deployment-speak, so the sanitized
    // visitor copy falls back to SMS_UNAVAILABLE — and the collapsed guide
    // carries the exact fix for whoever owns the deployment.
    phone.send.mockResolvedValue({
      ok: false,
      providerUnavailable: true,
      error:
        'Firebase SMS: Billing must be enabled on the project to use Phone Authentication. · ' +
        'koi bhi SMS channel is deployment par kaam nahi kar raha. Koi EK enable karo: ' +
        '(A) Firebase Console → Authentication → Sign-in method → Phone → ENABLE, ya ' +
        '(C) server SMS: TWOFACTOR_API_KEY set karo.',
    });

    const { container } = renderForm();
    await fillAndSubmit(container);

    await waitFor(() => expect(screen.getByRole('alert')).toBeTruthy());
    // Visitor-clean sentence (the sanitized fallback), not the raw dev text.
    expect(
      screen.getByText(/Mobile OTP is not available right now\. Please sign in with your email/i)
    ).toBeTruthy();
    // The guide, collapsed but present, with the exact names to paste.
    expect(
      screen.getByText(/Website ke owner hain\? Mobile OTP chalu karne ke 4 steps/)
    ).toBeTruthy();
    expect(screen.getByText('TWOFACTOR_API_KEY')).toBeTruthy();
    expect(screen.getByText('SMS_PROVIDER')).toBeTruthy();
    // And the raw combined error never reaches the screen.
    expect(screen.queryByText(/koi bhi SMS channel is deployment par kaam nahi kar raha/)).toBeNull();
  });

  it('does NOT render the guide for an ordinary retryable failure', async () => {
    (globalThis as { __SC_DEV_PANEL_FORCE__?: boolean }).__SC_DEV_PANEL_FORCE__ = false;
    phone.send.mockResolvedValue({
      ok: false,
      error: 'Too many codes requested for this number. Wait a few minutes.',
    });

    const { container } = renderForm();
    await fillAndSubmit(container);

    await waitFor(() => expect(screen.getByRole('alert')).toBeTruthy());
    expect(
      screen.queryByText(/Website ke owner hain\? Mobile OTP chalu karne ke 4 steps/)
    ).toBeNull();
    // The retryable error itself is user-safe, so it shows as-is.
    expect(screen.getByText(/Too many codes requested/i)).toBeTruthy();
  });
});

describe('"SMS nahi aaya" second-channel rescue', () => {
  it('offers the server sender after a code is pending via Firebase, and pins the next verify to it', async () => {
    phone.send.mockResolvedValue({ ok: true, message: 'Sent.', sentTo: '+919876543210' });
    // The server reported its own SMS sender at boot (public-config).
    applyRuntimeConfig({ smsAvailable: true });

    const { container } = renderForm();
    await fillAndSubmit(container);

    const codeInput = await screen.findByLabelText('6-digit code');
    expect(codeInput).toBeTruthy();

    const rescue = screen.getByText(/SMS nahi aaya\? Server SMS se code bhejo/);
    fireEvent.click(rescue.closest('button')!);

    await waitFor(() => expect(phone.setPreference).toHaveBeenCalledWith('server'));
    // The rescue goes through the same send path (cooldown, busy-lock, pinning).
    await waitFor(() => expect(phone.send).toHaveBeenCalledTimes(2));
  });

  it('unpins the rescue when the server channel ALSO fails (next retry re-runs the chain)', async () => {
    phone.send.mockResolvedValue({ ok: true, message: 'Sent.', sentTo: '+919876543210' });
    applyRuntimeConfig({ smsAvailable: true });

    const { container } = renderForm();
    await fillAndSubmit(container);

    expect(await screen.findByLabelText('6-digit code')).toBeTruthy();

    // The rescue's send fails (server sender rejects at send time).
    phone.send.mockResolvedValueOnce({
      ok: false,
      provider: 'server',
      error: '2Factor rejected the send.',
    });

    const rescue = screen.getByText(/SMS nahi aaya\? Server SMS se code bhejo/);
    fireEvent.click(rescue.closest('button')!);

    await waitFor(() => expect(phone.setPreference).toHaveBeenCalledWith('server'));
    await waitFor(() => expect(phone.send).toHaveBeenCalledTimes(2));
    // One-shot pin: the failure hands the normal chain back to the next retry.
    await waitFor(() => expect(phone.setPreference).toHaveBeenCalledWith('auto'));
  });

  it('stays hidden when the server has no SMS sender', async () => {
    phone.send.mockResolvedValue({ ok: true, message: 'Sent.', sentTo: '+919876543210' });
    // No applyRuntimeConfig({ smsAvailable: true }) — the server cannot text.

    const { container } = renderForm();
    await fillAndSubmit(container);

    await screen.findByLabelText('6-digit code');
    expect(screen.queryByText(/SMS nahi aaya\? Server SMS se code bhejo/)).toBeNull();
  });
});

describe('GitHub sign-in removal (owner request)', () => {
  it('renders Google but no GitHub button anywhere in the auth surfaces', async () => {
    // AuthCard is the default login card; AuthForm is the modal/standalone one.
    // Render the form directly: its social row must be Google-only now.
    const { AuthForm } = await import('../../components/auth/AuthForm');
    const utils = render(
      <AppProvider>
        <AuthForm onSuccess={vi.fn()} />
      </AppProvider>
    );

    expect(screen.queryByText(/Continue with GitHub/)).toBeNull();
    expect(screen.queryByText(/Redirecting to GitHub/)).toBeNull();
    expect(screen.getByText(/Continue with Google/)).toBeTruthy();
    utils.unmount();
  });
});
