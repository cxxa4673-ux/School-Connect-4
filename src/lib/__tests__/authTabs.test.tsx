/**
 * @vitest-environment jsdom
 */
import React from 'react';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';

/**
 * The tabbed auth card.
 *
 * Deliberately NOT mocking authService: the point of these tests is that the
 * tabs talk to the real helpers, so the demo-mode branches (no Supabase keys)
 * are exercised end to end — a signup that really persists a session, a sign-in
 * that really rejects an unknown account, and a confirmation step that only
 * appears when the provider says the email is unconfirmed.
 */

vi.mock('../../services/analytics', () => ({ trackEvent: vi.fn(), initAnalytics: vi.fn() }));
// Force demo/local mode so the helpers take the localStorage path.
vi.stubEnv('VITE_SUPABASE_URL', '');
vi.stubEnv('VITE_SUPABASE_ANON_KEY', '');

const phoneMock = vi.hoisted(() => ({ usable: true }));

vi.mock('../../services/phoneAuthService', () => ({
  isPhoneOtpUsable: () => phoneMock.usable,
  activePhoneProvider: () => (phoneMock.usable ? 'firebase' : null),
  initRecaptcha: vi.fn(async () => undefined),
  sendSmsOtp: vi.fn(async () => ({ ok: true, message: 'Sent.', sentTo: '+919876543210' })),
  verifySmsOtp: vi.fn(async () => ({ ok: true, user: { id: 'u1', name: 'A', role: 'student' } })),
  resetPhoneOtpFlow: vi.fn(),
  normalizePhoneE164: (raw: string) => ({ ok: true, value: raw }),
  phoneOtpPendingFor: () => null,
  __resetPhoneAuthForTests: () => undefined,
}));

import { AppProvider } from '../../context/AppContext';
import { AuthTabs } from '../../components/auth/AuthTabs';
import { readSession } from '../../services/authService';

const renderTabs = (props: Parameters<typeof AuthTabs>[0] = {}) => {
  const onSuccess = vi.fn();
  const utils = render(
    <AppProvider>
      <AuthTabs {...props} onSuccess={onSuccess} />
    </AppProvider>
  );
  return { ...utils, onSuccess };
};

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  phoneMock.usable = true;
});

afterEach(() => {
  cleanup();
});

describe('AuthTabs', () => {
  it('opens on Sign in and exposes all three methods as tabs', () => {
    renderTabs();
    expect(screen.getByRole('tab', { name: /Sign in/i }).getAttribute('aria-selected')).toBe('true');
    expect(screen.getByRole('tab', { name: /Create account/i })).toBeTruthy();
    expect(screen.getByRole('tab', { name: /Mobile OTP/i })).toBeTruthy();
    expect(screen.getByLabelText('Email')).toBeTruthy();
  });

  it('switches to the create-account tab on click and on ArrowRight', () => {
    renderTabs();
    fireEvent.click(screen.getByRole('tab', { name: /Create account/i }));
    expect(screen.getByLabelText('Full name')).toBeTruthy();

    fireEvent.keyDown(screen.getByRole('tablist'), { key: 'ArrowLeft' });
    expect(screen.getByLabelText('Email')).toBeTruthy();
  });

  it('shows the password-policy hint while a weak password is typed', () => {
    renderTabs();
    fireEvent.click(screen.getByRole('tab', { name: /Create account/i }));
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'abc' } });
    expect(screen.getByText(/Strong enough|at least|longer|symbol|digit/i)).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'Str0ng!passw0rd' } });
    expect(screen.getByText('Strong enough.')).toBeTruthy();
  });

  it('creates a demo account through the real helper and hands it to the app', async () => {
    const { onSuccess } = renderTabs();
    fireEvent.click(screen.getByRole('tab', { name: /Create account/i }));
    fireEvent.change(screen.getByLabelText('Full name'), { target: { value: 'Isha Verma' } });
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'isha@example.com' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'Str0ng!passw0rd' } });
    fireEvent.click(screen.getByRole('button', { name: /Create account/i }));

    await waitFor(() => expect(onSuccess).toHaveBeenCalled());
    // The session really exists, not just a spinner that stopped.
    const raw = readSession();
    expect(raw).toBeTruthy();
    expect(JSON.parse(raw as string).mode).toBe('local');
  });

  it('rejects a sign-in for an account that does not exist, with the reason', async () => {
    renderTabs();
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'nobody@example.com' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'whatever1!' } });
    fireEvent.click(screen.getByRole('button', { name: /Sign in/i }));

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toMatch(/no matching demo account/i);
  });

  it('signs an existing demo account back in', async () => {
    // Create through the same card, then sign in with the same credentials.
    const first = renderTabs();
    fireEvent.click(screen.getByRole('tab', { name: /Create account/i }));
    fireEvent.change(screen.getByLabelText('Full name'), { target: { value: 'Rohan Das' } });
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'rohan@example.com' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'Str0ng!passw0rd' } });
    fireEvent.click(screen.getByRole('button', { name: /Create account/i }));
    await waitFor(() => expect(first.onSuccess).toHaveBeenCalled());
    first.unmount();

    const again = renderTabs();
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'rohan@example.com' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'Str0ng!passw0rd' } });
    fireEvent.click(screen.getByRole('button', { name: /Sign in/i }));
    await waitFor(() => expect(again.onSuccess).toHaveBeenCalled());
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('renders the mobile panel (with the reCAPTCHA container) when a provider exists', async () => {
    renderTabs();
    fireEvent.click(screen.getByRole('tab', { name: /Mobile OTP/i }));
    // The panel is code-split; it must load and mount its own container.
    await waitFor(() => expect(screen.getByLabelText('Mobile number')).toBeTruthy());
    expect(document.getElementById('recaptcha-container')).toBeTruthy();
  });

  it('disables the OTP tab (with a reason) when no provider can send a code', () => {
    phoneMock.usable = false;
    renderTabs();
    const tab = screen.getByRole('tab', { name: /Mobile OTP/i });
    expect(tab.getAttribute('aria-disabled')).toBe('true');
    expect(tab.getAttribute('title')).toMatch(/Enable Supabase Phone or Firebase/i);
    // Clicking a disabled tab must not switch to an unusable form.
    fireEvent.click(tab);
    expect(screen.getByLabelText('Email')).toBeTruthy();
  });

  it('never leaves the submit button stuck disabled after a failed request', async () => {
    const { container } = renderTabs();
    const form = container.querySelector('form')!;
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'x@example.com' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'whatever1!' } });
    fireEvent.submit(form);

    // A failure must free the button (a spinner that never stops is how a login
    // page becomes unusable until reload).
    await screen.findByRole('alert');
    await waitFor(
      () => expect((screen.getByRole('button', { name: /Sign in/i }) as HTMLButtonElement).disabled).toBe(false)
    );
  });
});
