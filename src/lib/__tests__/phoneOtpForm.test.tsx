/**
 * @vitest-environment jsdom
 */
import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';

/**
 * The phone-OTP panel's UI state machine.
 *
 * The service layer has its own tests; this file proves the part users actually
 * feel: buttons disable while a request is in flight (so nobody double-sends and
 * burns the single-use reCAPTCHA token), errors land in an element a screen
 * reader announces, the resend control locks for 30s, and a verified code hands
 * the profile to the same `applyAuthResult` path a password login uses.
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
}));

vi.mock('../../services/phoneAuthService', () => ({
  activePhoneProvider: () => phone.provider,
  // The hook asks for the RESOLVED provider (deployment pin included), so the
  // mock has to answer that too — see resolvePhoneProvider in phoneAuthService.
  resolvePhoneProvider: () => phone.provider,
  initRecaptcha: phone.init,
  sendSmsOtp: phone.send,
  verifySmsOtp: phone.verify,
  resetPhoneOtpFlow: phone.reset,
  setPhoneOtpProviderPreference: vi.fn(),
}));

import { AppProvider } from '../../context/AppContext';
import PhoneOtpForm from '../../components/auth/PhoneOtpForm';

const renderForm = (onSuccess = vi.fn()) => {
  const utils = render(
    <AppProvider>
      <PhoneOtpForm onSuccess={onSuccess} />
    </AppProvider>
  );
  return { ...utils, onSuccess };
};

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  phone.provider = 'firebase';
  phone.send.mockReset();
  phone.verify.mockReset();
  phone.init.mockReset();
  phone.init.mockResolvedValue(undefined);
  phone.reset.mockReset();
});

afterEach(() => {
  cleanup();
});

describe('PhoneOtpForm', () => {
  it('renders an accessible reCAPTCHA host Firebase can reveal if Google asks for a challenge', () => {
    renderForm();
    const host = document.getElementById('recaptcha-container');
    expect(host).toBeTruthy();
    expect(host?.classList.contains('hidden')).toBe(false);
    expect(host?.getAttribute('aria-hidden')).toBeNull();
    // The verifier is constructed on mount for the Firebase provider.
    expect(phone.init).toHaveBeenCalled();
  });

  it('sends to the selected country instead of always assuming +91', async () => {
    phone.send.mockResolvedValue({ ok: true, message: 'Sent.', sentTo: '+6581234567' });
    const { container } = renderForm();
    fireEvent.change(screen.getByLabelText('Country code'), { target: { value: '+65' } });
    fireEvent.change(screen.getByLabelText('Mobile number'), { target: { value: '81234567' } });
    fireEvent.submit(container.querySelector('form')!);

    await waitFor(() => expect(phone.send).toHaveBeenCalledWith('+6581234567'));
  });

  it('shows which provider is delivering codes', () => {
    phone.provider = 'supabase';
    renderForm();
    expect(screen.getByText('Supabase SMS')).toBeTruthy();
  });

  it('sends, locks the button, then moves to the code step and echoes the normalised number', async () => {
    phone.send.mockImplementation(async () => {
      await new Promise((r) => setTimeout(r, 10));
      return { ok: true, message: 'Sent.', sentTo: '+919876543210' };
    });

    const { container } = renderForm();
    fireEvent.change(screen.getByLabelText('Mobile number'), { target: { value: '98765 43210' } });
    fireEvent.submit(container.querySelector('form')!);

    // In flight: the button must not be clickable twice.
    expect(screen.getByText(/Sending code/i)).toBeTruthy();
    await waitFor(() => expect(screen.getByText('Verify & sign in')).toBeTruthy());
    expect(screen.getByText(/Code sent to/)).toBeTruthy();
    expect(screen.getByText('+919876543210')).toBeTruthy();
    expect(phone.send).toHaveBeenCalledWith('+919876543210');
  });

  it('surfaces a provider error in an alert', async () => {
    phone.send.mockResolvedValue({ ok: false, error: 'No SMS sender is configured.' });
    const { container } = renderForm();
    fireEvent.change(screen.getByLabelText('Mobile number'), { target: { value: '9876543210' } });
    fireEvent.submit(container.querySelector('form')!);

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toMatch(/No SMS sender is configured/);
    // Back to the number step, not stuck on a spinner.
    expect(screen.getByText(/Send one-time code/i)).toBeTruthy();
  });

  it('locks resend for the cooldown window', async () => {
    phone.send.mockResolvedValue({ ok: true, message: 'Sent.', sentTo: '+919876543210' });
    const { container } = renderForm();
    fireEvent.change(screen.getByLabelText('Mobile number'), { target: { value: '9876543210' } });
    fireEvent.submit(container.querySelector('form')!);
    await waitFor(() => expect(screen.getByText(/Resend code in 30s/)).toBeTruthy());
    expect((screen.getByRole('button', { name: /Resend code in 30s/i }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('keeps the code button disabled until six digits are in, then applies the session', async () => {
    phone.verify.mockResolvedValue({
      ok: true,
      user: { id: 'u_phone_1', name: 'Isha', email: '', role: 'student', schoolConnectId: 'SC-STU-1234' },
    });
    phone.send.mockResolvedValue({ ok: true, message: 'Sent.', sentTo: '+919876543210' });

    const { container, onSuccess } = renderForm();
    fireEvent.change(screen.getByLabelText('Mobile number'), { target: { value: '9876543210' } });
    fireEvent.submit(container.querySelector('form')!);
    await waitFor(() => expect(screen.getByLabelText('6-digit code')).toBeTruthy());

    const verifyButton = screen.getByText('Verify & sign in').closest('button') as HTMLButtonElement;
    expect(verifyButton.disabled).toBe(true); // no code typed yet

    fireEvent.change(screen.getByLabelText('6-digit code'), { target: { value: '12' } });
    expect(verifyButton.disabled).toBe(true); // still short

    fireEvent.change(screen.getByLabelText('6-digit code'), { target: { value: '123456' } });
    expect(verifyButton.disabled).toBe(false);
    fireEvent.click(verifyButton);

    await waitFor(() => expect(onSuccess).toHaveBeenCalled());
    expect(screen.getByRole('status').textContent).toMatch(/Welcome back, Isha/);
  });

  it('strips non-digits and caps the code at six characters', async () => {
    phone.send.mockResolvedValue({ ok: true, message: 'Sent.', sentTo: '+919876543210' });
    const { container } = renderForm();
    fireEvent.change(screen.getByLabelText('Mobile number'), { target: { value: '9876543210' } });
    fireEvent.submit(container.querySelector('form')!);
    const codeInput = (await screen.findByLabelText('6-digit code')) as HTMLInputElement;
    fireEvent.change(codeInput, { target: { value: '12ab3456789' } });
    expect(codeInput.value).toBe('123456');
  });

  it('abandoning the attempt drops the provider challenge', async () => {
    phone.send.mockResolvedValue({ ok: true, message: 'Sent.', sentTo: '+919876543210' });
    const { container, unmount } = renderForm();
    fireEvent.change(screen.getByLabelText('Mobile number'), { target: { value: '9876543210' } });
    fireEvent.submit(container.querySelector('form')!);
    await waitFor(() => expect(screen.getByText(/Use a different number/)).toBeTruthy());
    unmount();
    expect(phone.reset).toHaveBeenCalled();
  });
});
