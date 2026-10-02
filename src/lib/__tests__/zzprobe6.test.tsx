/**
 * @vitest-environment jsdom
 * PROBE 6 — the exact behaviour of the Change Password flow for a teacher, and
 * what the role switcher really does to the account.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, act, cleanup } from '@testing-library/react';
import { writeFileSync } from 'node:fs';

vi.mock('../../services/analytics', () => ({ trackEvent: vi.fn(), initAnalytics: vi.fn() }));
vi.stubEnv('VITE_SUPABASE_URL', '');
vi.stubEnv('VITE_SUPABASE_ANON_KEY', '');

import { ThemeProvider } from '../../context/ThemeContext';
import { PASSWORD } from './sweepUtils';

const EMAIL = 'probe8.teacher@example.com';
const out: any = { consoleErrors: [] };

beforeEach(() => { localStorage.clear(); sessionStorage.clear(); window.history.replaceState({}, '', '/'); });

describe('probe6', () => {
  it('change-password + role-switch behaviour', async () => {
    const origErr = console.error;
    console.error = (...a: any[]) => { out.consoleErrors.push(a.map((x) => (x instanceof Error ? x.message : String(x))).join(' ').slice(0, 300)); origErr(...a); };

    const auth = await import('../../services/authService');
    const r = await auth.signup({ email: EMAIL, password: PASSWORD, name: 'Probe Eight', role: 'teacher', accountType: 'independent' });
    if (r.needsConfirmation && r.devOtp) await auth.verifyEmailOtp(EMAIL, r.devOtp);
    const App = (await import('../../App')).default;
    await act(async () => { render(<ThemeProvider><App /></ThemeProvider>); });
    await waitFor(() => expect(screen.getByLabelText('Your Name')).toBeTruthy(), { timeout: 30000 });
    fireEvent.click(screen.getByRole('button', { name: /^Teacher/ }));
    fireEvent.change(screen.getByLabelText('Your Name'), { target: { value: 'Probe Eight' } });
    fireEvent.click(screen.getByRole('button', { name: /Next/ }));
    await waitFor(() => expect(screen.getByLabelText('Qualifications')).toBeTruthy(), { timeout: 20000 });
    fireEvent.change(screen.getByLabelText('Qualifications'), { target: { value: 'M.Sc' } });
    fireEvent.change(screen.getByLabelText('Experience'), { target: { value: '5 yrs' } });
    fireEvent.click(screen.getByRole('button', { name: /Next/ }));
    fireEvent.click(await screen.findByRole('button', { name: /Continue to/i }, { timeout: 20000 }));
    await waitFor(() => expect(document.body.textContent).toMatch(/Faculty Dashboard|Faculty Overview/i), { timeout: 40000 });
    await act(async () => { await new Promise((r2) => setTimeout(r2, 800)); });

    // ---- open the profile modal ----
    const edit = Array.from(document.querySelectorAll('button')).find((b) => (b.getAttribute('title') || '').toLowerCase().includes('edit profile'));
    out.editProfileButtonFound = !!edit;
    if (edit) { fireEvent.click(edit); await act(async () => { await new Promise((r2) => setTimeout(r2, 800)); }); }
    const dlg = () => document.querySelector('[role="dialog"]');
    out.modalOpen = !!dlg();
    out.modalButtons = dlg() ? Array.from(dlg()!.querySelectorAll('button')).map((b) => (b.textContent || '').replace(/\s+/g, ' ').trim()).filter(Boolean) : [];

    // ---- change password ----
    const cp = dlg() ? Array.from(dlg()!.querySelectorAll('button')).find((b) => /Change Password/i.test((b.textContent || '').trim())) : null;
    out.changePasswordButtonFound = !!cp;
    if (cp) { fireEvent.click(cp); await act(async () => { await new Promise((r2) => setTimeout(r2, 600)); }); }
    const pwBoxes = Array.from(document.querySelectorAll('input[type=password]'));
    out.pwBoxCount = pwBoxes.length;
    out.pwFormButtons = dlg() ? Array.from(dlg()!.querySelectorAll('form button')).map((b) => (b.textContent || '').trim()) : [];
    out.pwFormHtmlLabels = dlg() ? Array.from(dlg()!.querySelectorAll('form label')).map((l) => (l.textContent || '').trim()) : [];

    if (pwBoxes.length >= 3) {
      // WRONG current password, matching new/confirm
      fireEvent.change(pwBoxes[0], { target: { value: 'TotallyWrong!1' } });
      fireEvent.change(pwBoxes[1], { target: { value: 'N3w!password' } });
      fireEvent.change(pwBoxes[2], { target: { value: 'N3w!password' } });
      await act(async () => { await new Promise((r2) => setTimeout(r2, 200)); });
      const submit = Array.from(dlg()?.querySelectorAll('form button') || []).find((b) => /(Update|Save|Change)/i.test((b.textContent || '').trim()));
      out.submitLabel = submit ? (submit.textContent || '').trim() : null;
      if (submit) {
        out.consoleErrors.length = 0;
        fireEvent.click(submit);
        await act(async () => { await new Promise((r2) => setTimeout(r2, 3000)); });
        out.afterWrongPw_modalStillOpen = !!document.querySelector('[role="dialog"]');
        out.afterWrongPw_dialogText = (document.querySelector('[role="dialog"]')?.textContent || '').replace(/\s+/g, ' ').slice(0, 900);
        out.afterWrongPw_bodyText = (document.body.textContent || '').replace(/\s+/g, ' ').slice(0, 500);
        out.afterWrongPw_consoleErrors = [...out.consoleErrors];
        out.afterWrongPw_oldPasswordStillWorks = (await auth.signin(EMAIL, PASSWORD)).ok;
        out.afterWrongPw_newPasswordWorks = (await auth.signin(EMAIL, 'N3w!password')).ok;
      }

      // MISMATCHED confirm
      const boxes2 = Array.from(document.querySelectorAll('input[type=password]'));
      if (boxes2.length >= 3) {
        fireEvent.change(boxes2[0], { target: { value: PASSWORD } });
        fireEvent.change(boxes2[1], { target: { value: 'N3w!password' } });
        fireEvent.change(boxes2[2], { target: { value: 'Different!9' } });
        await act(async () => { await new Promise((r2) => setTimeout(r2, 200)); });
        const submit2 = Array.from(document.querySelector('[role="dialog"]')?.querySelectorAll('form button') || []).find((b) => /(Update|Save|Change)/i.test((b.textContent || '').trim()));
        out.mismatchSubmitDisabled = submit2 ? (submit2 as HTMLButtonElement).disabled : null;
        if (submit2) {
          fireEvent.click(submit2);
          await act(async () => { await new Promise((r2) => setTimeout(r2, 2000)); });
          out.afterMismatch_dialogText = (document.querySelector('[role="dialog"]')?.textContent || '').replace(/\s+/g, ' ').slice(0, 700);
          out.afterMismatch_changed = (await auth.signin(EMAIL, 'N3w!password')).ok;
        }
      }

      // SHORT new password
      const boxes3 = Array.from(document.querySelectorAll('input[type=password]'));
      if (boxes3.length >= 3) {
        fireEvent.change(boxes3[0], { target: { value: PASSWORD } });
        fireEvent.change(boxes3[1], { target: { value: '123' } });
        fireEvent.change(boxes3[2], { target: { value: '123' } });
        await act(async () => { await new Promise((r2) => setTimeout(r2, 200)); });
        const submit3 = Array.from(document.querySelector('[role="dialog"]')?.querySelectorAll('form button') || []).find((b) => /(Update|Save|Change)/i.test((b.textContent || '').trim()));
        if (submit3) {
          fireEvent.click(submit3);
          await act(async () => { await new Promise((r2) => setTimeout(r2, 2000)); });
          out.afterShort_dialogText = (document.querySelector('[role="dialog"]')?.textContent || '').replace(/\s+/g, ' ').slice(0, 700);
          out.afterShort_weakPasswordAccepted = (await auth.signin(EMAIL, '123')).ok;
        }
      }
    }

    // ---- role switcher ----
    cleanup();
    await act(async () => { render(<ThemeProvider><App /></ThemeProvider>); });
    await act(async () => { await new Promise((r2) => setTimeout(r2, 2500)); });
    const sw = Array.from(document.querySelectorAll('button')).find((b) => /Switch role view/i.test(b.getAttribute('aria-label') || b.getAttribute('title') || ''));
    out.roleSwitchFound = !!sw;
    if (sw) {
      fireEvent.click(sw);
      await act(async () => { await new Promise((r2) => setTimeout(r2, 800)); });
      const sheet = document.querySelector('[role="dialog"]');
      out.roleOptions = sheet ? Array.from(sheet.querySelectorAll('button')).map((b) => (b.textContent || '').replace(/\s+/g, ' ').trim()).filter(Boolean).slice(0, 12) : [];
      out.roleSheetText = (sheet?.textContent || '').replace(/\s+/g, ' ').slice(0, 700);
      const student = sheet ? Array.from(sheet.querySelectorAll('button')).find((b) => /^Student/i.test((b.textContent || '').trim())) : null;
      if (student) {
        fireEvent.click(student);
        await act(async () => { await new Promise((r2) => setTimeout(r2, 2000)); });
        out.afterSwitch_liveRole = JSON.parse(localStorage.getItem('sc_currentUser') || '{}').role;
        const reg = JSON.parse(localStorage.getItem('sc_demo_accounts') || '{}');
        out.afterSwitch_registryRole = (Object.values(reg).find((x: any) => x?.profile?.email === EMAIL) as any)?.profile?.role;
        out.afterSwitch_bodyText = (document.body.textContent || '').replace(/\s+/g, ' ').slice(0, 500);
        out.afterSwitch_url = window.location.search;
        // reload
        cleanup();
        await act(async () => { render(<ThemeProvider><App /></ThemeProvider>); });
        await act(async () => { await new Promise((r2) => setTimeout(r2, 2500)); });
        out.afterReload_liveRole = JSON.parse(localStorage.getItem('sc_currentUser') || '{}').role;
        out.afterReload_bodyText = (document.body.textContent || '').replace(/\s+/g, ' ').slice(0, 400);
      }
    }

    console.error = origErr;
    writeFileSync('/tmp/probe6.json', JSON.stringify(out, null, 2));
    expect(true).toBe(true);
  }, 400000);
});
