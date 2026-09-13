/**
 * @vitest-environment jsdom
 * PROBE 2 — does the teacher profile survive sign-out → sign-in?
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, act, cleanup } from '@testing-library/react';
import { writeFileSync } from 'node:fs';

vi.mock('../../services/analytics', () => ({ trackEvent: vi.fn(), initAnalytics: vi.fn() }));
vi.stubEnv('VITE_SUPABASE_URL', '');
vi.stubEnv('VITE_SUPABASE_ANON_KEY', '');

import { ThemeProvider } from '../../context/ThemeContext';
import { PASSWORD } from './sweepUtils';

const EMAIL = 'probe4.teacher@example.com';
const out: any = {};

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  window.history.replaceState({}, '', '/');
});

async function onboardTeacher(subject: string) {
  const auth = await import('../../services/authService');
  const r = await auth.signup({ email: EMAIL, password: PASSWORD, name: 'Probe Four', role: 'teacher', accountType: 'independent' });
  out.signup = r;
  if (r.needsConfirmation && r.devOtp) out.verify = await auth.verifyEmailOtp(EMAIL, r.devOtp);

  // duplicate signup attempt on the NOW-CONFIRMED account (no storage clear!)
  out.duplicateAfterConfirmed = await auth.signup({ email: EMAIL, password: PASSWORD, name: 'Copy Cat', role: 'teacher', accountType: 'independent' });

  const App = (await import('../../App')).default;
  await act(async () => { render(<ThemeProvider><App /></ThemeProvider>); });
  await waitFor(() => expect(screen.getByLabelText('Your Name')).toBeTruthy(), { timeout: 30000 });
  fireEvent.click(screen.getByRole('button', { name: /^Teacher/ }));
  fireEvent.change(screen.getByLabelText('Your Name'), { target: { value: 'Probe Four' } });
  fireEvent.click(screen.getByRole('button', { name: /Next/ }));
  await waitFor(() => expect(screen.getByLabelText('Qualifications')).toBeTruthy(), { timeout: 20000 });
  const sel = document.querySelector('select') as HTMLSelectElement;
  if (sel) fireEvent.change(sel, { target: { value: subject } });
  fireEvent.change(screen.getByLabelText('Qualifications'), { target: { value: 'M.Sc Chemistry, B.Ed' } });
  fireEvent.change(screen.getByLabelText('Experience'), { target: { value: '9 years NEET Chemistry' } });
  fireEvent.click(screen.getByRole('button', { name: /Next/ }));
  out.step3Text = (document.body.textContent || '').replace(/\s+/g, ' ').slice(0, 900);
  fireEvent.click(await screen.findByRole('button', { name: /Continue to/i }, { timeout: 20000 }));
  await waitFor(() => expect(document.body.textContent).toMatch(/Faculty Overview|My Batches|Compose Test/i), { timeout: 40000 });
  await act(async () => { await new Promise((r) => setTimeout(r, 600)); });
  out.afterOnboarding_currentUser = JSON.parse(localStorage.getItem('sc_currentUser') || 'null');
  out.afterOnboarding_demoAccounts = JSON.parse(localStorage.getItem('sc_demo_accounts') || 'null');
  out.afterOnboarding_session = JSON.parse(localStorage.getItem('sc_auth_session') || 'null');
}

describe('probe2', () => {
  it('teacher profile round-trip', async () => {
    await onboardTeacher('Chemistry');

    const auth = await import('../../services/authService');
    // sign out
    out.signout = await auth.signout();
    out.afterSignout_session = localStorage.getItem('sc_auth_session');
    out.afterSignout_currentUser = localStorage.getItem('sc_currentUser');

    // sign back in
    out.signin = await auth.signin(EMAIL, PASSWORD);
    out.afterSignin_profile = out.signin?.user || null;
    out.afterSignin_demoAccounts = JSON.parse(localStorage.getItem('sc_demo_accounts') || 'null');

    // boot the app again: what does the portal show?
    cleanup();
    const App = (await import('../../App')).default;
    await act(async () => { render(<ThemeProvider><App /></ThemeProvider>); });
    await act(async () => { await new Promise((r) => setTimeout(r, 2500)); });
    out.rebootBody = (document.body.textContent || '').replace(/\s+/g, ' ').slice(0, 2500);
    out.rebootCurrentUser = JSON.parse(localStorage.getItem('sc_currentUser') || 'null');
    out.needsOnboardingAgain = !!screen.queryByLabelText('Your Name');

    writeFileSync('/tmp/probe2-teacher.json', JSON.stringify(out, null, 2));
    expect(true).toBe(true);
  }, 300000);
});
