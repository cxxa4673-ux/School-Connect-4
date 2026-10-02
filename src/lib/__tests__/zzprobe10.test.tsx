/**
 * @vitest-environment jsdom
 *
 * PROBE 10 — settle the Change Password validation questions definitively.
 * Phase 4 claimed "new and confirm may differ" and "a wrong current password
 * gives no error"; source review says both checks exist AND pwError renders
 * (ProfileModal.tsx:327-344, 1437). Phase 7 proved the current-password check
 * is bypassed in local mode. This probe exercises each rule one at a time.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { screen, fireEvent, waitFor, act, cleanup } from '@testing-library/react';
import { writeFileSync, readFileSync } from 'node:fs';
import path from 'node:path';

vi.mock('../../services/analytics', () => ({ trackEvent: vi.fn(), initAnalytics: vi.fn() }));
vi.stubEnv('VITE_SUPABASE_URL', '');
vi.stubEnv('VITE_SUPABASE_ANON_KEY', '');

import { boot, signupConfirmed, cleanPdfArtifacts, PASSWORD } from './sweepUtils';

const EMAIL = 'probe10.teacher@example.com';
const NAME = 'Probe Ten';
const out: Record<string, unknown> = {};

beforeEach(() => { localStorage.clear(); sessionStorage.clear(); window.history.replaceState({}, '', '/'); cleanPdfArtifacts(); });
afterEach(() => { cleanup(); vi.clearAllMocks(); cleanPdfArtifacts(); });

async function openPwForm() {
  const edit = Array.from(document.querySelectorAll('button')).find((b) => (b.getAttribute('title') || '').toLowerCase().includes('edit profile'));
  if (!edit) return false;
  fireEvent.click(edit);
  await act(async () => { await new Promise((r) => setTimeout(r, 1000)); });
  const cp = Array.from(document.querySelectorAll('[role="dialog"] button')).find((b) => /Change Password/i.test((b.textContent || '').trim()));
  if (!cp) return false;
  fireEvent.click(cp);
  await act(async () => { await new Promise((r) => setTimeout(r, 800)); });
  return true;
}
const boxes = () => Array.from(document.querySelectorAll('input[type=password],input[aria-label*="password" i]')) as HTMLInputElement[];
const submit = () => Array.from(document.querySelectorAll('[role="dialog"] form button[type=submit]')).find((b) => /Save Password/i.test((b.textContent || '').trim()));
const errText = () => {
  const p = Array.from(document.querySelectorAll('[role="dialog"] p')).map((x) => (x.textContent || '').trim()).filter(Boolean);
  return p.filter((t) => /match|incorrect|wrong|at least|character|invalid|failed/i.test(t)).join(' | ');
};

describe('Probe 10 — Change Password validation, rule by rule', () => {
  it('runs each rule', async () => {
    await signupConfirmed('teacher', EMAIL, NAME);
    await boot();
    await waitFor(() => expect(screen.getByLabelText('Your Name')).toBeTruthy(), { timeout: 30000 });
    fireEvent.click(screen.getByRole('button', { name: /^Teacher/ }));
    fireEvent.change(screen.getByLabelText('Your Name'), { target: { value: NAME } });
    fireEvent.click(screen.getByRole('button', { name: /Next/ }));
    await waitFor(() => expect(screen.getByLabelText('Qualifications')).toBeTruthy(), { timeout: 20000 });
    fireEvent.change(screen.getByLabelText('Qualifications'), { target: { value: 'M.Sc Physics' } });
    fireEvent.change(screen.getByLabelText('Experience'), { target: { value: '5 yrs' } });
    fireEvent.click(screen.getByRole('button', { name: /Next/ }));
    fireEvent.click(await screen.findByRole('button', { name: /Continue to/i }, { timeout: 20000 }));
    await waitFor(() => expect(document.body.textContent).toMatch(/Faculty Dashboard|Faculty Overview|My Batches|Faculty & Content Creator Portal/i), { timeout: 60000 });
    await act(async () => { await new Promise((r) => setTimeout(r, 800)); });

    out.formOpened = await openPwForm();
    out.boxCount = boxes().length;
    out.ariaLabels = boxes().map((b) => b.getAttribute('aria-label'));
    out.htmlLabels = document.querySelectorAll('[role="dialog"] form label').length;
    out.inputsHaveRequired = boxes().map((b) => b.required);
    if (!out.formOpened) { writeFileSync('/tmp/probe10.json', JSON.stringify(out, null, 2)); return; }

    // RULE 1 — new password shorter than 6 chars
    let b = boxes();
    fireEvent.change(b[0], { target: { value: PASSWORD } });
    fireEvent.change(b[1], { target: { value: 'abc' } });
    fireEvent.change(b[2], { target: { value: 'abc' } });
    await act(async () => { await new Promise((r) => setTimeout(r, 250)); });
    const s1 = submit();
    if (s1) { fireEvent.click(s1); await act(async () => { await new Promise((r) => setTimeout(r, 900)); }); }
    out.rule1_shortPassword_error = errText() || '(none)';
    out.rule1_formStillOpen = !!submit();

    // RULE 2 — new and confirm differ
    cleanup(); await boot(); await waitFor(() => expect(document.body.textContent).toMatch(/Faculty Dashboard|Faculty Overview|My Batches|Faculty & Content Creator Portal/i), { timeout: 60000 });
    await act(async () => { await new Promise((r) => setTimeout(r, 600)); });
    out.formReopened2 = await openPwForm();
    b = boxes();
    if (b.length >= 3) {
      fireEvent.change(b[0], { target: { value: PASSWORD } });
      fireEvent.change(b[1], { target: { value: 'LongEnough!1' } });
      fireEvent.change(b[2], { target: { value: 'DifferentLong!2' } });
      await act(async () => { await new Promise((r) => setTimeout(r, 250)); });
      const s2 = submit();
      if (s2) { fireEvent.click(s2); await act(async () => { await new Promise((r) => setTimeout(r, 1200)); }); }
      out.rule2_mismatch_error = errText() || '(none)';
      out.rule2_formStillOpen = !!submit();
      const auth = await import('../../services/authService');
      out.rule2_mismatchPasswordWasChanged = (await auth.signin(EMAIL, 'LongEnough!1')).ok || (await auth.signin(EMAIL, 'DifferentLong!2')).ok;
    }

    // RULE 3 — wrong CURRENT password, matching new ones (the Phase 7 result)
    cleanup(); await boot(); await waitFor(() => expect(document.body.textContent).toMatch(/Faculty Dashboard|Faculty Overview|My Batches|Faculty & Content Creator Portal/i), { timeout: 60000 });
    await act(async () => { await new Promise((r) => setTimeout(r, 600)); });
    out.formReopened3 = await openPwForm();
    b = boxes();
    if (b.length >= 3) {
      fireEvent.change(b[0], { target: { value: 'TotallyWrong!9' } });
      fireEvent.change(b[1], { target: { value: 'Rotated!pass1' } });
      fireEvent.change(b[2], { target: { value: 'Rotated!pass1' } });
      await act(async () => { await new Promise((r) => setTimeout(r, 250)); });
      const s3 = submit();
      if (s3) { fireEvent.click(s3); await act(async () => { await new Promise((r) => setTimeout(r, 3000)); }); }
      out.rule3_wrongCurrent_error = errText() || '(none)';
      out.rule3_successMsg = Array.from(document.querySelectorAll('[role="dialog"] p')).map((x) => (x.textContent || '').trim()).filter((t) => /updated successfully/i.test(t)).join(' | ') || '(none)';
      const auth = await import('../../services/authService');
      out.rule3_oldPasswordStillWorks = (await auth.signin(EMAIL, PASSWORD)).ok;
      out.rule3_newPasswordWorks = (await auth.signin(EMAIL, 'Rotated!pass1')).ok;
    }

    // RULE 4 — try/finally has NO catch: does a rejecting verify leave the form hung?
    const src = readFileSync(path.resolve(__dirname, '../../components/modals/ProfileModal.tsx'), 'utf8');
    out.rule4_handlerHasCatchBlock = /const handleChangePassword[\s\S]{0,1600}?\}\s*catch\s*\(/.test(src);
    out.rule4_handlerHasFinallyOnly = /const handleChangePassword[\s\S]{0,1600}?\}\s*finally\s*\{/.test(src);

    writeFileSync('/tmp/probe10.json', JSON.stringify(out, null, 2));
    expect(true).toBe(true);
  }, 500000);
});
