/**
 * @vitest-environment jsdom
 *
 * TEACHER ACCOUNT — FULL AUDIT, PHASE 1: account creation lifecycle.
 *
 *   signup(role=teacher) → email OTP confirm → sign-in → 3-step onboarding
 *   wizard (every field inventoried) → profile persisted → reload keeps it.
 *
 * Findings are RECORDED (not asserted) into /tmp/teacher-audit.json so the sweep
 * always produces the complete list.
 */
import { describe, it, expect, beforeEach, afterEach, vi, beforeAll } from 'vitest';
import { render, screen, fireEvent, waitFor, act, cleanup } from '@testing-library/react';

vi.mock('../../services/analytics', () => ({ trackEvent: vi.fn(), initAnalytics: vi.fn() }));
vi.stubEnv('VITE_SUPABASE_URL', '');
vi.stubEnv('VITE_SUPABASE_ANON_KEY', '');

import { record, resetLog, count } from './auditRecorder';
import { inventory, startConsoleCapture, type CapturedError } from './auditInventory';
import { PASSWORD, boot, cleanPdfArtifacts } from './sweepUtils';

const EMAIL = 'audit.teacher1@example.com';
const NAME = 'Rahul Faculty';
const errors: CapturedError[] = [];
const viewRef = { current: 'signup' };
const actionRef = { current: 'boot' };
let stopCapture = () => {};

beforeAll(() => {
  resetLog();
  stopCapture = startConsoleCapture(errors, viewRef, actionRef);
});

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  window.history.replaceState({}, '', '/');
  cleanPdfArtifacts();
  errors.length = 0;
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  cleanPdfArtifacts();
});

/** Every field the signup form renders, inventoried for wiring. */
function auditFields(stage: string, expectedLabels: string[]) {
  const inv = inventory(stage);
  const fields = inv.filter((c) => ['input', 'select', 'textarea', 'checkbox', 'radio', 'file'].includes(c.kind));
  count(`fields:${stage}`, fields.length);
  count(`buttons:${stage}`, inv.filter((c) => c.kind === 'button' || c.kind === 'submit').length);

  for (const f of fields) {
    if (!f.wired && f.visible) {
      record({
        severity: 'major',
        area: 'signup-form',
        view: stage,
        title: `Field "${f.name}" cannot be filled (no onChange wired)`,
        detail: `Rendered ${f.kind} type=${f.type || 'text'} with ${f.wiring}. ${f.notes.join('; ')}`,
        evidence: f.selector,
        location: f.owner.join(' > '),
        expected: 'User can type/select a value and the form reads it',
        actual: 'Control ignores input',
      });
    }
    for (const n of f.notes) {
      if (/CONTROLLED-NO-ONCHANGE|SELECT-HAS-NO-OPTIONS|DEAD-HREF/.test(n)) {
        record({
          severity: 'major',
          area: 'signup-form',
          view: stage,
          title: `"${f.name}": ${n}`,
          detail: `${f.kind} at ${f.selector}`,
          evidence: n,
        });
      }
    }
    if (!f.label && !f.placeholder && f.name === '(unnamed)') {
      record({
        severity: 'minor',
        area: 'signup-form',
        view: stage,
        title: `Field has no label/placeholder: ${f.selector}`,
        detail: 'A data-entry box with no visible label or placeholder — the user cannot tell what to type.',
        evidence: f.selector,
      });
    }
  }
  for (const b of inv.filter((c) => c.kind === 'button' || c.kind === 'submit')) {
    if (!b.wired && b.visible) {
      record({
        severity: 'critical',
        area: 'signup-form',
        view: stage,
        title: `Button "${b.name}" is not wired (no handler)`,
        detail: `${b.kind} at ${b.selector} — ${b.wiring}`,
        evidence: b.selector,
        location: b.owner.join(' > '),
      });
    }
  }
  for (const want of expectedLabels) {
    const found = fields.some(
      (f) => (f.label || '').toLowerCase().includes(want.toLowerCase()) || (f.placeholder || '').toLowerCase().includes(want.toLowerCase()) || f.name.toLowerCase().includes(want.toLowerCase())
    );
    if (!found) {
      record({
        severity: 'major',
        area: 'signup-form',
        view: stage,
        title: `Expected field missing on ${stage}: "${want}"`,
        detail: `Fields actually present: ${fields.map((f) => f.label || f.placeholder || f.name).join(' | ')}`,
        expected: want,
        actual: 'not rendered',
      });
    }
  }
  return fields;
}

describe('Teacher account — Phase 1: create profile end to end', () => {
  it('1.1 signup(role=teacher) returns ok + needs an email OTP', async () => {
    const auth = await import('../../services/authService');
    actionRef.current = 'signup';
    const res = await auth.signup({
      email: EMAIL,
      password: PASSWORD,
      name: NAME,
      role: 'teacher',
      accountType: 'independent',
    });
    if (!res.ok) {
      record({ severity: 'critical', area: 'signup', title: 'signup(role=teacher) failed', detail: String(res.error), evidence: JSON.stringify(res) });
    }
    expect(res.ok).toBe(true);
    if (!res.needsConfirmation) {
      record({ severity: 'major', area: 'signup', title: 'Teacher account created WITHOUT email confirmation', detail: 'needsConfirmation was false — the email-OTP gate did not apply.', evidence: JSON.stringify(res) });
    }
    if (!res.devOtp) {
      record({ severity: 'major', area: 'signup', title: 'No OTP returned to confirm the teacher account', detail: 'devOtp missing — in local mode there is no way to confirm the email.', evidence: JSON.stringify(res) });
    }
    count('signup:ok', 1);
  }, 60000);

  it('1.2 duplicate teacher signup is rejected (pending AND confirmed), within one storage lifetime', async () => {
    const auth = await import('../../services/authService');
    actionRef.current = 'duplicate-signup';
    const email = 'dup.teacher@example.com';
    // (a) while the first signup is still PENDING confirmation
    const first = await auth.signup({ email, password: PASSWORD, name: NAME, role: 'teacher', accountType: 'independent' });
    expect(first.ok).toBe(true);
    const whilePending = await auth.signup({ email, password: PASSWORD, name: 'Copy Cat', role: 'teacher', accountType: 'independent' });
    if (!whilePending.alreadyPending && !whilePending.accountExists) {
      record({ severity: 'critical', area: 'signup', title: 'A second teacher signup overwrote the pending one', detail: 'The retry with a DIFFERENT name must not replace the first attempt.', evidence: JSON.stringify(whilePending) });
    } else count('signup:duplicate-pending-handled', 1);

    // (b) after the account is CONFIRMED — must be a hard "already exists"
    if (first.devOtp) await auth.verifyEmailOtp(email, first.devOtp);
    const afterConfirmed = await auth.signup({ email, password: PASSWORD, name: 'Copy Cat', role: 'teacher', accountType: 'independent' });
    if (afterConfirmed.ok) {
      record({ severity: 'critical', area: 'signup', title: 'A CONFIRMED teacher email could be signed up again', detail: 'A second account was created over an existing confirmed one.', evidence: JSON.stringify(afterConfirmed) });
    } else {
      count('signup:duplicate-confirmed-rejected', 1);
      if (!/already|exist|registered|sign in/i.test(afterConfirmed.error || '')) {
        record({ severity: 'minor', area: 'signup', title: `Duplicate-email error text is unclear: "${afterConfirmed.error}"`, detail: 'Should say the account already exists and point at Sign in.' });
      }
    }
    // (c) signing in with the WRONG password must fail
    const badPw = await auth.signin(email, 'WrongPassword!123');
    if (badPw.ok) record({ severity: 'critical', area: 'signin', title: 'Sign-in succeeded with the WRONG password', detail: JSON.stringify(badPw) });
    else count('signin:wrong-password-rejected', 1);
    // (d) the confirmed account must still be able to sign in
    const good = await auth.signin(email, PASSWORD);
    if (!good.ok) record({ severity: 'critical', area: 'signin', title: 'A confirmed teacher cannot sign back in', detail: String(good.error) });
    else {
      count('signin:ok', 1);
      if (good.user?.role !== 'teacher') record({ severity: 'major', area: 'signin', title: `Sign-in returned role "${good.user?.role}" instead of teacher`, detail: JSON.stringify(good.user).slice(0, 300) });
      for (const f of ['subject', 'qualifications', 'experience'] as const) {
        // these were never entered for this account, so only flag if they came
        // back as a WRONG value rather than undefined
      }
    }
  }, 120000);

  it('1.3 email OTP verify creates the teacher session', async () => {
    const auth = await import('../../services/authService');
    actionRef.current = 'verify-otp';
    const res = await auth.signup({ email: EMAIL, password: PASSWORD, name: NAME, role: 'teacher', accountType: 'independent' });
    if (res.ok && res.needsConfirmation) {
      // wrong OTP FIRST, on the still-pending account
      const wrong = await auth.verifyEmailOtp(EMAIL, '000000');
      if (wrong.ok) {
        record({ severity: 'critical', area: 'otp-verify', title: 'A WRONG email OTP was accepted', detail: 'verifyEmailOtp returned ok for code 000000 on a pending account.', evidence: JSON.stringify(wrong) });
      } else count('otp:wrong-rejected', 1);
      const verified = await auth.verifyEmailOtp(EMAIL, res.devOtp as string);
      if (!verified.ok) {
        record({ severity: 'critical', area: 'otp-verify', title: 'Email OTP verification failed for a teacher account', detail: String(verified.error), evidence: JSON.stringify(verified) });
      } else {
        count('otp:verified', 1);
      }
    } else if (res.ok && !res.needsConfirmation) {
      count('otp:skipped', 1);
    } else {
      record({ severity: 'major', area: 'otp-verify', title: 'Could not reach OTP verify — signup failed', detail: String(res.error) });
    }
  }, 60000);

  it('1.4 login page for a teacher: every box is fillable, buttons wired', async () => {
    actionRef.current = 'login-page';
    viewRef.current = 'login';
    await boot();
    await waitFor(() => expect(document.body.textContent).toMatch(/Sign in|Create Account|Continue/i), { timeout: 30000 });
    auditFields('login-page', ['email', 'password']);
    const inv = inventory('login-page');
    const tabs = inv.filter((c) => /Teacher|Student|Parent|Institution/i.test(c.name) && (c.kind === 'button' || c.kind === 'input'));
    count('login:role-selectors', tabs.length);
    if (tabs.length === 0) {
      record({ severity: 'major', area: 'login', view: 'login-page', title: 'No role selector visible on the login screen', detail: 'A teacher cannot choose the Teacher role at sign-in.', evidence: inv.map((c) => c.name).join(' | ').slice(0, 500) });
    }
    for (const e of errors.filter((x) => x.level === 'error')) {
      record({ severity: 'major', area: 'login', view: 'login-page', title: 'Console error while rendering the login page', detail: e.message, evidence: `${e.view}/${e.action}` });
    }
  }, 120000);

  it('1.5 onboarding wizard (teacher): all 3 steps, every field inventoried and filled', async () => {
    actionRef.current = 'onboarding';
    viewRef.current = 'onboarding';
    const auth = await import('../../services/authService');
    const res = await auth.signup({ email: EMAIL, password: PASSWORD, name: NAME, role: 'teacher', accountType: 'independent' });
    if (res.needsConfirmation && res.devOtp) await auth.verifyEmailOtp(EMAIL, res.devOtp);

    await boot();

    let landed = true;
    try {
      await waitFor(() => expect(screen.getByLabelText('Your Name')).toBeTruthy(), { timeout: 30000 });
    } catch {
      landed = false;
    }
    if (!landed) {
      record({
        severity: 'critical',
        area: 'onboarding',
        title: 'A fresh teacher account never reached the onboarding wizard',
        detail: `After confirming the email the app did not show the "Your Name" step. Screen text: ${(document.body.textContent || '').replace(/\s+/g, ' ').slice(0, 300)}`,
        expected: '3-step wizard (name/role → teacher details → review)',
        actual: 'wizard not shown',
      });
      return;
    }

    // ---- STEP 1 ----
    const step1 = auditFields('onboarding-step1', ['your name']);
    const roleButtons = Array.from(document.querySelectorAll('button')).filter((b) => /^(Student|Parent|Teacher|Institution)/.test((b.textContent || '').trim()));
    count('onboarding:role-cards', roleButtons.length);
    if (!roleButtons.some((b) => /^Teacher/.test((b.textContent || '').trim()))) {
      record({ severity: 'critical', area: 'onboarding', view: 'onboarding-step1', title: 'No "Teacher" role card in onboarding', detail: `Cards: ${roleButtons.map((b) => b.textContent?.trim().slice(0, 20)).join(' | ')}` });
    }
    fireEvent.click(screen.getByRole('button', { name: /^Teacher/ }));
    // Next must be blocked when the name is empty
    const nameField = screen.getByLabelText('Your Name');
    fireEvent.change(nameField, { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: /Next/ }));
    await act(async () => { await new Promise((r) => setTimeout(r, 60)); });
    if (!/enter your name/i.test(document.body.textContent || '')) {
      record({ severity: 'major', area: 'onboarding', view: 'onboarding-step1', title: 'Empty name accepted on step 1 (no validation message)', detail: 'Pressing Next with a blank name should say "Please enter your name."', actual: (document.body.textContent || '').slice(0, 200) });
    } else {
      count('onboarding:name-validation', 1);
    }
    fireEvent.change(screen.getByLabelText('Your Name'), { target: { value: NAME } });
    fireEvent.click(screen.getByRole('button', { name: /Next/ }));

    // ---- STEP 2 (teacher details) ----
    await waitFor(() => expect(screen.getByLabelText('Qualifications')).toBeTruthy(), { timeout: 20000 });
    viewRef.current = 'onboarding-step2';
    const step2 = auditFields('onboarding-step2', ['qualifications', 'experience']);
    // Subject selector must exist and have real options
    const subjectSel = Array.from(document.querySelectorAll('select')).find((s) => /subject/i.test((s.getAttribute('aria-label') || '') + (labelText(s) || '')));
    if (!subjectSel) {
      record({ severity: 'major', area: 'onboarding', view: 'onboarding-step2', title: 'No subject selector for the teacher on onboarding step 2', detail: `Selects present: ${Array.from(document.querySelectorAll('select')).map((s) => labelText(s) || s.getAttribute('aria-label') || '?').join(' | ')}` });
    } else {
      const opts = subjectSel.querySelectorAll('option').length;
      count('onboarding:subject-options', opts);
      if (opts < 2) record({ severity: 'major', area: 'onboarding', view: 'onboarding-step2', title: 'Teacher subject dropdown has no real choices', detail: `${opts} option(s)`, evidence: Array.from(subjectSel.querySelectorAll('option')).map((o) => o.textContent).join(',') });
    }
    // validation: Next with blank quals
    fireEvent.click(screen.getByRole('button', { name: /Next/ }));
    await act(async () => { await new Promise((r) => setTimeout(r, 60)); });
    if (!/qualification/i.test(document.body.textContent || '')) {
      record({ severity: 'major', area: 'onboarding', view: 'onboarding-step2', title: 'Blank qualifications/experience accepted on step 2', detail: 'Next should be blocked until both are filled.' });
    } else count('onboarding:teacher-validation', 1);

    fireEvent.change(screen.getByLabelText('Qualifications'), { target: { value: 'M.Sc Physics, B.Ed' } });
    fireEvent.change(screen.getByLabelText('Experience'), { target: { value: '6 years teaching JEE Physics' } });
    if (subjectSel) fireEvent.change(subjectSel, { target: { value: 'Chemistry' } });
    // Back button must work
    fireEvent.click(screen.getByRole('button', { name: /Back/ }));
    await act(async () => { await new Promise((r) => setTimeout(r, 60)); });
    if (!screen.queryByLabelText('Your Name')) {
      record({ severity: 'major', area: 'onboarding', view: 'onboarding-step2', title: 'Back button on step 2 does not return to step 1', detail: '"Your Name" field not found after pressing Back.' });
    } else count('onboarding:back-works', 1);
    fireEvent.click(screen.getByRole('button', { name: /Next/ }));
    await waitFor(() => expect(screen.getByLabelText('Qualifications')).toBeTruthy(), { timeout: 20000 });
    // Values must survive Back/Forward
    const qAfter = (screen.getByLabelText('Qualifications') as HTMLInputElement).value;
    if (qAfter !== 'M.Sc Physics, B.Ed') {
      record({ severity: 'major', area: 'onboarding', view: 'onboarding-step2', title: 'Qualifications value LOST after Back → Next', detail: `Expected "M.Sc Physics, B.Ed", got "${qAfter}"`, expected: 'M.Sc Physics, B.Ed', actual: qAfter });
    } else count('onboarding:values-survive-back', 1);
    fireEvent.change(screen.getByLabelText('Qualifications'), { target: { value: 'M.Sc Physics, B.Ed' } });
    fireEvent.change(screen.getByLabelText('Experience'), { target: { value: '6 years teaching JEE Physics' } });
    fireEvent.click(screen.getByRole('button', { name: /Next/ }));

    // ---- STEP 3 (review) ----
    await waitFor(() => expect(screen.queryAllByRole('button', { name: /Continue to/i }).length).toBeGreaterThan(0), { timeout: 20000 });
    viewRef.current = 'onboarding-step3';
    auditFields('onboarding-step3', []);
    const reviewText = (document.body.textContent || '').replace(/\s+/g, ' ');
    for (const must of ['Teacher', NAME]) {
      if (!reviewText.includes(must)) {
        record({ severity: 'minor', area: 'onboarding', view: 'onboarding-step3', title: `Review step does not show "${must}"`, detail: reviewText.slice(0, 300) });
      }
    }
    if (!/M\.Sc Physics/.test(reviewText)) {
      record({ severity: 'minor', area: 'onboarding', view: 'onboarding-step3', title: 'Review step does not echo the teacher qualifications', detail: reviewText.slice(0, 400) });
    }
    count('onboarding:steps-reached', 3);
    expect(step1.length + step2.length).toBeGreaterThan(0);
  }, 240000);

  it('1.6 finishing onboarding lands on the Teacher portal and persists the profile', async () => {
    actionRef.current = 'finish-onboarding';
    viewRef.current = 'teacher-portal';
    const auth = await import('../../services/authService');
    const res = await auth.signup({ email: EMAIL, password: PASSWORD, name: NAME, role: 'teacher', accountType: 'independent' });
    if (res.needsConfirmation && res.devOtp) await auth.verifyEmailOtp(EMAIL, res.devOtp);
    await boot();
    await waitFor(() => expect(screen.getByLabelText('Your Name')).toBeTruthy(), { timeout: 30000 });
    fireEvent.click(screen.getByRole('button', { name: /^Teacher/ }));
    fireEvent.change(screen.getByLabelText('Your Name'), { target: { value: NAME } });
    fireEvent.click(screen.getByRole('button', { name: /Next/ }));
    await waitFor(() => expect(screen.getByLabelText('Qualifications')).toBeTruthy(), { timeout: 20000 });
    fireEvent.change(screen.getByLabelText('Qualifications'), { target: { value: 'M.Sc Physics, B.Ed' } });
    fireEvent.change(screen.getByLabelText('Experience'), { target: { value: '6 years teaching JEE Physics' } });
    fireEvent.click(screen.getByRole('button', { name: /Next/ }));
    const done = await screen.findByRole('button', { name: /Continue to/i }, { timeout: 20000 });
    const doneLabel = done.textContent?.trim();
    if (!/Teacher Portal/i.test(doneLabel || '')) {
      record({ severity: 'major', area: 'onboarding', view: 'onboarding-step3', title: `Finish button for a teacher says "${doneLabel}" instead of "Continue to Teacher Portal"`, detail: 'Role-specific routing label is wrong.', expected: 'Continue to Teacher Portal', actual: doneLabel });
    }
    fireEvent.click(done);
    let ok = true;
    try {
      await waitFor(() => expect(document.body.textContent).toMatch(/Faculty Dashboard|Faculty Overview|My Batches|Faculty & Content Creator Portal|Compose Test/i), { timeout: 40000 });
    } catch { ok = false; }
    if (!ok) {
      record({ severity: 'critical', area: 'onboarding', title: 'After onboarding the teacher did NOT land on the Faculty portal', detail: (document.body.textContent || '').replace(/\s+/g, ' ').slice(0, 400) });
    } else count('onboarding:landed-teacher-portal', 1);

    // Profile persisted?
    // The durable account registry (sc_demo_accounts) is what a later sign-in
    // reads back; sc_currentUser is only this tab's live copy.
    const raw = Object.keys(localStorage).filter((k) => /sc_demo_accounts|sc_auth_session|sc_currentUser/i.test(k));
    // FIX: this searched a 400-char TRUNCATION of each value, so `experience` /
    // `qualifications` — which sit past char 400 inside the sc_demo_accounts
    // JSON — were reported as "not persisted" even though they were stored
    // (the recorded evidence was itself cut off mid-word at `"qualifi`).
    // Search the full values; keep the short blob only for the evidence text.
    const full = raw.map((k) => `${k}=${localStorage.getItem(k) || ''}`).join('\n');
    const blob = raw.map((k) => `${k}=${(localStorage.getItem(k) || '').slice(0, 400)}`).join('\n');
    for (const must of ['M.Sc Physics', '6 years teaching JEE Physics', 'teacher']) {
      if (!full.includes(must)) {
        record({ severity: 'major', area: 'profile-persistence', title: `Teacher profile field not persisted: "${must}"`, detail: `localStorage keys: ${raw.join(', ')}`, evidence: blob.slice(0, 600) });
      }
    }
    if (/M\.Sc Physics/.test(blob) && /6 years teaching/.test(blob)) count('profile:persisted', 1);
    // Now the sharp check: is it in the REGISTRY (survives sign-out) or only in
    // this tab's live copy?
    const registry = JSON.parse(localStorage.getItem('sc_demo_accounts') || '{}');
    const rec = Object.values(registry).find((r: any) => r?.profile?.email === EMAIL) as any;
    const regProfile = rec?.profile || {};
    for (const field of ['subject', 'qualifications', 'experience']) {
      if (!regProfile[field]) {
        record({
          severity: 'critical',
          area: 'profile-persistence',
          title: `Teacher "${field}" from onboarding is NEVER written to the account record — it is lost on the next sign-in`,
          detail: `completeOnboarding() only calls setCurrentUser(); unlike updateUserProfile() it never calls patchLocalProfileById(). The value lives solely in this tab's sc_currentUser copy. After Sign out → Sign in, the profile is rebuilt from the registry and "${field}" is gone for good (onboarding is not re-run, so there is no way to re-enter it).`,
          evidence: `registry profile = ${JSON.stringify(regProfile).slice(0, 400)}`,
          location: 'src/context/AppContext.tsx completeOnboarding() vs updateUserProfile()',
          expected: `${field} persisted on the account so it survives sign-out/sign-in`,
          actual: `${field} = ${JSON.stringify(regProfile[field])} (missing)`,
        });
      }
    }
  }, 240000);

  it('1.7 reload keeps the teacher signed in (no forced re-login)', async () => {
    actionRef.current = 'reload';
    viewRef.current = 'teacher-portal-after-reload';
    const auth = await import('../../services/authService');
    const res = await auth.signup({ email: EMAIL, password: PASSWORD, name: NAME, role: 'teacher', accountType: 'independent' });
    if (res.needsConfirmation && res.devOtp) await auth.verifyEmailOtp(EMAIL, res.devOtp);
    await boot();
    await waitFor(() => expect(screen.getByLabelText('Your Name')).toBeTruthy(), { timeout: 30000 });
    fireEvent.click(screen.getByRole('button', { name: /^Teacher/ }));
    fireEvent.change(screen.getByLabelText('Your Name'), { target: { value: NAME } });
    fireEvent.click(screen.getByRole('button', { name: /Next/ }));
    await waitFor(() => expect(screen.getByLabelText('Qualifications')).toBeTruthy(), { timeout: 20000 });
    fireEvent.change(screen.getByLabelText('Qualifications'), { target: { value: 'M.Sc Physics, B.Ed' } });
    fireEvent.change(screen.getByLabelText('Experience'), { target: { value: '6 years' } });
    fireEvent.click(screen.getByRole('button', { name: /Next/ }));
    fireEvent.click(await screen.findByRole('button', { name: /Continue to/i }, { timeout: 20000 }));
    await waitFor(() => expect(document.body.textContent).toMatch(/Faculty Dashboard|Faculty Overview|My Batches|Faculty & Content Creator Portal|Compose Test/i), { timeout: 40000 });

    cleanup();
    await boot(); // same storage = a page reload
    let stayed = true;
    try {
      await waitFor(() => expect(document.body.textContent).toMatch(/Faculty Dashboard|Faculty Overview|My Batches|Faculty & Content Creator Portal|Compose Test/i), { timeout: 40000 });
    } catch { stayed = false; }
    if (!stayed) {
      record({ severity: 'critical', area: 'session', title: 'Teacher is logged OUT after a page reload', detail: `Screen after reload: ${(document.body.textContent || '').replace(/\s+/g, ' ').slice(0, 300)}`, expected: 'still on Faculty portal', actual: 'login/onboarding shown' });
    } else count('session:survives-reload', 1);
  }, 300000);
});

function labelText(el: Element): string | null {
  const id = el.getAttribute('id');
  if (id) {
    const l = document.querySelector(`label[for="${id}"]`);
    if (l?.textContent) return l.textContent.trim();
  }
  const w = el.closest('label');
  return w?.textContent?.trim() || null;
}
