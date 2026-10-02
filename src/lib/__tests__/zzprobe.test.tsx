/**
 * @vitest-environment jsdom
 * PROBE (not part of the audit report) — dumps the real state after a teacher
 * signs up + completes onboarding, so the audit checks can be calibrated
 * against what the app actually stores instead of guesses.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, act, cleanup } from '@testing-library/react';
import { writeFileSync } from 'node:fs';

vi.mock('../../services/analytics', () => ({ trackEvent: vi.fn(), initAnalytics: vi.fn() }));
vi.stubEnv('VITE_SUPABASE_URL', '');
vi.stubEnv('VITE_SUPABASE_ANON_KEY', '');

import { ThemeProvider } from '../../context/ThemeContext';
import { PASSWORD } from './sweepUtils';

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  window.history.replaceState({}, '', '/');
});

describe('probe', () => {
  it('dumps teacher state after onboarding', async () => {
    const auth = await import('../../services/authService');
    const email = 'probe.teacher@example.com';
    const res = await auth.signup({ email, password: PASSWORD, name: 'Probe Teacher', role: 'teacher', accountType: 'independent' });
    const out: any = { signup: res };
    if (res.needsConfirmation && res.devOtp) out.verify = await auth.verifyEmailOtp(email, res.devOtp);
    out.wrongOtpFirst = undefined;

    // separate: wrong OTP on a FRESH pending account
    localStorage.clear();
    const email2 = 'probe2.teacher@example.com';
    const res2 = await auth.signup({ email: email2, password: PASSWORD, name: 'Probe Two', role: 'teacher', accountType: 'independent' });
    out.wrongOtp = await auth.verifyEmailOtp(email2, '000000');
    out.pendingStore = localStorage.getItem('sc_pending_confirmation');

    // duplicate on a CONFIRMED account
    const dupConfirmed = await auth.signup({ email, password: PASSWORD, name: 'Copy Cat', role: 'teacher', accountType: 'independent' });
    out.duplicateAfterConfirmed = dupConfirmed;
    // duplicate on an UNCONFIRMED account with a different identity
    const dupPending = await auth.signup({ email: email2, password: PASSWORD, name: 'Copy Cat', role: 'teacher', accountType: 'independent' });
    out.duplicateWhilePending = dupPending;

    localStorage.clear();
    const email3 = 'probe3.teacher@example.com';
    const r3 = await auth.signup({ email: email3, password: PASSWORD, name: 'Probe Three', role: 'teacher', accountType: 'independent' });
    if (r3.needsConfirmation && r3.devOtp) await auth.verifyEmailOtp(email3, r3.devOtp);

    const App = (await import('../../App')).default;
    await act(async () => { render(<ThemeProvider><App /></ThemeProvider>); });
    await waitFor(() => expect(screen.getByLabelText('Your Name')).toBeTruthy(), { timeout: 30000 });
    out.step1HtmlLabels = Array.from(document.querySelectorAll('input,select,textarea')).map((e) => ({
      tag: e.tagName, type: e.getAttribute('type'), id: e.getAttribute('id'), ph: e.getAttribute('placeholder'),
      label: document.querySelector(`label[for="${e.getAttribute('id')}"]`)?.textContent?.trim() || null,
    }));
    fireEvent.click(screen.getByRole('button', { name: /^Teacher/ }));
    fireEvent.change(screen.getByLabelText('Your Name'), { target: { value: 'Probe Three' } });
    fireEvent.click(screen.getByRole('button', { name: /Next/ }));
    await waitFor(() => expect(screen.getByLabelText('Qualifications')).toBeTruthy(), { timeout: 20000 });
    out.step2Fields = Array.from(document.querySelectorAll('input,select,textarea')).map((e) => ({
      tag: e.tagName, type: e.getAttribute('type'), id: e.getAttribute('id'), ph: e.getAttribute('placeholder'),
      value: (e as HTMLInputElement).value,
      label: document.querySelector(`label[for="${e.getAttribute('id')}"]`)?.textContent?.trim() || e.closest('label')?.textContent?.trim()?.slice(0, 40) || null,
      options: e.tagName === 'SELECT' ? Array.from(e.querySelectorAll('option')).map((o) => o.textContent?.trim()) : undefined,
    }));
    fireEvent.change(screen.getByLabelText('Qualifications'), { target: { value: 'M.Sc Physics, B.Ed' } });
    fireEvent.change(screen.getByLabelText('Experience'), { target: { value: '6 years teaching JEE Physics' } });
    fireEvent.click(screen.getByRole('button', { name: /Next/ }));
    const done = await screen.findByRole('button', { name: /Continue to/i }, { timeout: 20000 });
    out.step3Text = (document.body.textContent || '').replace(/\s+/g, ' ').slice(0, 1500);
    fireEvent.click(done);
    await waitFor(() => expect(document.body.textContent).toMatch(/Faculty Dashboard|Faculty Overview|My Batches|Faculty & Content Creator Portal|Compose Test/i), { timeout: 40000 });
    await act(async () => { await new Promise((r) => setTimeout(r, 800)); });

    out.storageKeys = Object.keys(localStorage);
    out.storage = Object.fromEntries(Object.keys(localStorage).map((k) => [k, (localStorage.getItem(k) || '').slice(0, 3000)]));
    out.bodyText = (document.body.textContent || '').replace(/\s+/g, ' ').slice(0, 3000);
    writeFileSync('/tmp/probe-teacher.json', JSON.stringify(out, null, 2));
    expect(true).toBe(true);
  }, 240000);
});
