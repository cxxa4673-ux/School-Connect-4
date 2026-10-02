/**
 * @vitest-environment jsdom
 *
 * TEACHER ACCOUNT — FULL AUDIT, PHASE 4: profile editing, preferences,
 * sign-out and ACCOUNT DELETION (the last thing the user asked to be checked).
 */
import { describe, it, expect, vi, beforeAll, beforeEach, afterEach } from 'vitest';
import { screen, fireEvent, waitFor, act, cleanup } from '@testing-library/react';

vi.mock('../../services/analytics', () => ({ trackEvent: vi.fn(), initAnalytics: vi.fn() }));
vi.stubEnv('VITE_SUPABASE_URL', '');
vi.stubEnv('VITE_SUPABASE_ANON_KEY', '');

import { record, count } from './auditRecorder';
import { inventory, startConsoleCapture, type CapturedError } from './auditInventory';
import { boot, signupConfirmed, cleanPdfArtifacts, PASSWORD, waitForViewSettled } from './sweepUtils';
import type { AppView } from '../../context/AppContext';

const EMAIL = 'audit.teacher4@example.com';
const NAME = 'Rahul Faculty';
const errors: CapturedError[] = [];
const viewRef = { current: 'profile' };
const actionRef = { current: 'boot' };
let stopCapture = () => {};

beforeAll(() => { stopCapture = startConsoleCapture(errors, viewRef, actionRef); });
beforeEach(() => {
  localStorage.clear(); sessionStorage.clear();
  window.history.replaceState({}, '', '/');
  cleanPdfArtifacts(); errors.length = 0;
});
afterEach(() => { cleanup(); vi.clearAllMocks(); cleanPdfArtifacts(); });

async function goTo(view: AppView) {
  await act(async () => {
    window.history.pushState({}, '', `/?view=${view}`);
    window.dispatchEvent(new PopStateEvent('popstate'));
    await new Promise((r) => setTimeout(r, 400));
  });
  // FIX: was a fixed short sleep — too short for a lazy chunk, so the audit
  // inspected the Suspense spinner and reported controls as missing.
  await waitForViewSettled();
}

/** Signup + OTP + drive the real onboarding wizard to the Faculty portal. */
async function asTeacher(subject = 'Physics') {
  await signupConfirmed('teacher', EMAIL, NAME);
  await boot();
  await waitFor(() => expect(screen.getByLabelText('Your Name')).toBeTruthy(), { timeout: 30000 });
  fireEvent.click(screen.getByRole('button', { name: /^Teacher/ }));
  fireEvent.change(screen.getByLabelText('Your Name'), { target: { value: NAME } });
  fireEvent.click(screen.getByRole('button', { name: /Next/ }));
  await waitFor(() => expect(screen.getByLabelText('Qualifications')).toBeTruthy(), { timeout: 20000 });
  const sel = document.querySelector('select') as HTMLSelectElement;
  if (sel) fireEvent.change(sel, { target: { value: subject } });
  fireEvent.change(screen.getByLabelText('Qualifications'), { target: { value: 'M.Sc ' + subject + ', B.Ed' } });
  fireEvent.change(screen.getByLabelText('Experience'), { target: { value: '6 years teaching ' + subject } });
  fireEvent.click(screen.getByRole('button', { name: /Next/ }));
  fireEvent.click(await screen.findByRole('button', { name: /Continue to/i }, { timeout: 20000 }));
  await waitFor(() => expect(document.body.textContent).toMatch(/Faculty Dashboard|Faculty Overview|My Batches|Faculty & Content Creator Portal|Compose Test/i), { timeout: 60000 });
  await act(async () => { await new Promise((r) => setTimeout(r, 700)); });
}

function openProfileModal() {
  const btn = Array.from(document.querySelectorAll('button')).find(
    (b) => (b.getAttribute('title') || b.getAttribute('aria-label') || '').toLowerCase().includes('edit profile')
  );
  if (!btn) return false;
  fireEvent.click(btn);
  return true;
}

/**
 * The Profile modal opens in READ-ONLY mode; the editable fields only appear
 * after the "Edit" pencil button. Returns false if either step failed.
 */
function enterEditMode(): boolean {
  const dlg = document.querySelector('[role="dialog"]');
  if (!dlg) return false;
  const edit = Array.from(dlg.querySelectorAll('button')).find((b) => /^Edit$/.test((b.textContent || '').trim()));
  if (!edit) return false;
  fireEvent.click(edit);
  return true;
}

function registryProfile(email = EMAIL) {
  const reg = JSON.parse(localStorage.getItem('sc_demo_accounts') || '{}');
  const rec = Object.values(reg).find((r: any) => r?.profile?.email === email) as any;
  return rec?.profile || null;
}

function liveProfile() {
  return JSON.parse(localStorage.getItem('sc_currentUser') || 'null');
}

describe('Teacher account — Phase 4: profile, preferences, sign-out, deletion', () => {
  it('4.1 Profile modal opens for a teacher and every box is fillable', async () => {
    await asTeacher('Physics');
    viewRef.current = 'profile-modal';
    if (!openProfileModal()) {
      record({ severity: 'critical', area: 'profile', title: 'There is no "Edit Profile" control for a signed-in teacher', detail: 'Navbar exposes no button with title/aria-label "Edit Profile".' });
      return;
    }
    await act(async () => { await new Promise((r) => setTimeout(r, 700)); });
    if (!document.querySelector('[role="dialog"]')) {
      record({ severity: 'critical', area: 'profile', title: 'Clicking "Edit Profile" in the navbar did NOT open the Profile modal', detail: 'No [role="dialog"] appeared.', evidence: (document.body.textContent || '').replace(/\s+/g, ' ').slice(0, 250) });
      return;
    }
    count('profile:modal-opens', 1);
    // read-only pass first
    const ro = (document.querySelector('[role="dialog"]')?.textContent || '').replace(/\s+/g, ' ');
    const roInputs = document.querySelectorAll('[role="dialog"] input:not([type=hidden]),[role="dialog"] select,[role="dialog"] textarea').length;
    if (roInputs === 0) {
      record({ severity: 'info', area: 'profile', view: 'profile-modal', title: 'The Profile modal opens READ-ONLY — nothing can be typed until "Edit" is pressed', detail: `Read-only summary shows: ${ro.slice(0, 200)}`, expected: 'an obvious Edit affordance', actual: `${roInputs} editable fields before Edit` });
    }
    if (!enterEditMode()) {
      record({ severity: 'critical', area: 'profile', view: 'profile-modal', title: 'There is NO "Edit" button in the Profile modal — the teacher can never change their profile', detail: `Buttons: ${Array.from(document.querySelectorAll('[role="dialog"] button')).map((b) => (b.textContent || '').trim()).filter(Boolean).join(' | ').slice(0, 300)}` });
      return;
    }
    await act(async () => { await new Promise((r) => setTimeout(r, 500)); });
    count('profile:edit-mode', 1);
    const dialog = document.querySelector('[role="dialog"]') || document.body;
    const inv = inventory('profile-modal', dialog);
    const fields = inv.filter((c) => ['input', 'select', 'textarea'].includes(c.kind) && c.visible);
    count('profile:fields', fields.length);
    if (fields.length === 0) {
      record({ severity: 'critical', area: 'profile', title: 'The Profile modal opened with NO editable fields', detail: (document.body.textContent || '').replace(/\s+/g, ' ').slice(0, 300) });
      return;
    }
    for (const f of fields) {
      if (!f.wired) {
        record({ severity: 'major', area: 'unfillable-box', view: 'profile-modal', title: `Profile field "${f.label || f.name}" cannot be edited (${f.notes.join('; ') || f.wiring})`, detail: `${f.kind} type=${f.type}`, evidence: f.selector });
      }
      if (!f.label && !f.placeholder) {
        record({ severity: 'minor', area: 'a11y', view: 'profile-modal', title: `Profile field with no label: ${f.selector}`, detail: 'ProfileModal uses htmlFor everywhere else — this one is missing it.', evidence: f.selector });
      }
    }
    // Teacher-specific fields must be present
    const teacherText = (dialog.textContent || '').replace(/\s+/g, ' ');
    for (const must of ['Subjects You Teach', 'Experience', 'Department', 'Qualifications', 'Bio', 'Availability']) {
      if (!teacherText.includes(must)) {
        record({ severity: 'major', area: 'profile', view: 'profile-modal', title: `Teacher profile is missing the "${must}" field`, detail: `Fields shown: ${fields.map((f) => f.label || f.placeholder || f.name).join(' | ')}`, expected: must, actual: 'absent' });
      } else count('profile:teacher-field-present', 1);
    }
    // A teacher should NOT be shown student-only fields
    for (const shouldNot of ['Attempt Year', 'Relationship to Child']) {
      if (teacherText.includes(shouldNot)) {
        record({ severity: 'minor', area: 'profile', view: 'profile-modal', title: `Teacher profile shows the non-teacher field "${shouldNot}"`, detail: 'Role-conditional rendering leaked.' });
      }
    }
    if (/Blood Group/.test(teacherText)) {
      record({ severity: 'minor', area: 'profile', view: 'profile-modal', title: 'A teacher is asked for "Blood Group"', detail: 'Blood Group sits in the common section, so it is shown to faculty and institution admins too, where it has no meaning.', evidence: 'profile-field-4' });
    }
    // Is there any way to change the EMAIL a teacher signed up with?
    if (!/email/i.test(teacherText) || !fields.some((f) => f.type === 'email')) {
      // Not having an editable email is DELIBERATE — it is the sign-in
      // identifier, so letting it be retyped like a nickname would silently move
      // the account's login. What was missing was any statement of that: the
      // input was simply absent. Check the modal now explains itself.
      const modalText = (document.querySelector('[role="dialog"]')?.textContent || '').replace(/\s+/g, ' ');
      const explained = /sign-in identifier/i.test(modalText);
      count('profile:email-absence-explained', explained ? 1 : 0);
      if (!explained) {
        record({ severity: 'info', area: 'profile', view: 'profile-modal', title: 'No editable email field in the profile modal, and nothing says why', detail: 'Only the "link a missing contact" flow can add one. A teacher who typed the wrong email at signup sees an absent field with no explanation and no route forward.', evidence: fields.map((f) => `${f.label}:${f.type}`).join(' | ').slice(0, 300) });
      }
    }
    expect(fields.length).toBeGreaterThan(0);
  }, 400000);

  it('4.2 editing the teacher profile saves AND survives sign-out → sign-in', async () => {
    await asTeacher('Physics');
    viewRef.current = 'profile-save';
    openProfileModal();
    await act(async () => { await new Promise((r) => setTimeout(r, 600)); });
    if (!enterEditMode()) { record({ severity: 'critical', area: 'profile', title: 'Could not enter Profile edit mode — no Edit button', detail: '' }); return; }
    await act(async () => { await new Promise((r) => setTimeout(r, 400)); });

    const setField = async (labelRe: RegExp, value: string) => {
      const el = document.getElementById(
        Array.from(document.querySelectorAll('label')).find((l) => labelRe.test((l.textContent || '').trim()))?.getAttribute('for') || ''
      ) as HTMLInputElement | null;
      if (!el) { record({ severity: 'major', area: 'profile', view: 'profile-modal', title: `Could not locate the profile field ${labelRe}`, detail: 'label htmlFor lookup failed.' }); return null; }
      fireEvent.change(el, { target: { value } });
      await act(async () => { await new Promise((r) => setTimeout(r, 80)); });
      if (el.value !== value) {
        record({ severity: 'critical', area: 'unfillable-box', view: 'profile-modal', title: `Profile box "${labelRe}" rejects typed text`, detail: `typed "${value}", box shows "${el.value}"`, expected: value, actual: el.value });
        return null;
      }
      return el;
    };

    await setField(/^Full Name$/i, 'Rahul Kumar Verma');
    await setField(/^City$/i, 'Kolkata');
    await setField(/^Qualifications$/i, 'Ph.D. Physics, IIT KGP');
    await setField(/^Experience$/i, '11 years, JEE Advanced Physics');
    await setField(/^Bio$/i, 'I teach rotational mechanics and optics.');
    await setField(/Availability/i, 'Mon-Fri 6-8 PM');

    // Subjects You Teach are toggle buttons, not a select
    const chem = Array.from(document.querySelectorAll('[role="dialog"] button, button')).find((b) => (b.textContent || '').trim() === 'Chemistry');
    if (chem) { fireEvent.click(chem); await act(async () => { await new Promise((r) => setTimeout(r, 150)); }); count('profile:subject-toggled', 1); }
    else record({ severity: 'major', area: 'profile', view: 'profile-modal', title: 'No "Subjects You Teach" toggle chips found', detail: 'A teacher cannot set the subjects they teach.' });

    const dept = document.getElementById('profile-field-10') as HTMLSelectElement | null;
    if (dept) { fireEvent.change(dept, { target: { value: 'Chemistry' } }); await act(async () => { await new Promise((r) => setTimeout(r, 100)); }); }

    const save = Array.from(document.querySelectorAll('button')).find((b) => /^(Save|Save Changes|Update Profile|Save Profile)/i.test((b.textContent || '').trim()));
    if (!save) {
      record({ severity: 'critical', area: 'profile', view: 'profile-modal', title: 'There is NO Save button in the Profile modal', detail: `Buttons: ${Array.from(document.querySelectorAll('button')).map((b) => (b.textContent || '').trim()).filter(Boolean).slice(0, 40).join(' | ')}` });
      return;
    }
    fireEvent.click(save);
    await act(async () => { await new Promise((r) => setTimeout(r, 1200)); });

    const live = liveProfile();
    const reg = registryProfile();
    const checks: Array<[string, string]> = [
      ['name', 'Rahul Kumar Verma'], ['city', 'Kolkata'], ['qualifications', 'Ph.D. Physics, IIT KGP'],
      ['experience', '11 years, JEE Advanced Physics'], ['bio', 'I teach rotational mechanics and optics.'],
      ['availability', 'Mon-Fri 6-8 PM'], ['department', 'Chemistry'],
    ];
    for (const [field, want] of checks) {
      if (live?.[field] !== want) {
        record({ severity: 'critical', area: 'profile-save', view: 'profile-modal', title: `Saving the profile did NOT update "${field}" in the live session`, detail: `expected "${want}", got ${JSON.stringify(live?.[field])}`, expected: want, actual: String(live?.[field]) });
      }
      if (reg && reg[field] !== want) {
        record({ severity: 'critical', area: 'profile-persistence', view: 'profile-modal', title: `"${field}" was not written to the account record — it is lost on the next sign-in`, detail: `registry has ${JSON.stringify(reg?.[field])}, expected "${want}"`, evidence: JSON.stringify(reg).slice(0, 400), expected: want, actual: String(reg?.[field]) });
      }
    }
    if (reg && !(reg.subjects || []).includes('Chemistry')) {
      record({ severity: 'major', area: 'profile-persistence', view: 'profile-modal', title: '"Subjects You Teach" was not written to the account record', detail: `registry subjects = ${JSON.stringify(reg.subjects)}`, evidence: JSON.stringify(reg).slice(0, 300) });
    }
    count('profile:saved', 1);

    // Does the modal close + confirm?
    const stillOpen = !!document.querySelector('[role="dialog"]');
    if (stillOpen && !/saved|updated|success/i.test((document.body.textContent || ''))) {
      record({ severity: 'minor', area: 'feedback', view: 'profile-modal', title: 'Saving the profile gives no confirmation and the modal stays open', detail: 'No "Profile saved" feedback.' });
    }

    // ---- the stale-subject badge bug ----
    // FIX: this fired whenever a teacher taught MORE THAN ONE subject
    // (subject='Physics' + subjects=['Physics','Chemistry']) — which is correct
    // data, not a disagreement. ProfileModal.toggleSubject() keeps the two in
    // sync (`subject: next[0]`), so the only genuine defect is `subject` naming
    // a subject the teacher says they do NOT teach.
    if (reg && Array.isArray(reg.subjects) && reg.subjects.length > 0 && !reg.subjects.includes(reg.subject)) {
      await goTo('teacher-portal');
      const side = (document.body.textContent || '').replace(/\s+/g, ' ');
      const badge = side.match(/Student Syllabus Mastery Matrix\s*(\w+)/);
      record({
        severity: 'major', area: 'data-integrity', view: 'teacher-portal',
        title: `Two different "subject" values now disagree: profile.subject="${reg.subject}" (onboarding) vs profile.subjects=${JSON.stringify(reg.subjects)} (profile modal)`,
        detail: `Onboarding writes the SINGULAR \`subject\`; the Profile modal writes the ARRAY \`subjects\`. Nothing keeps them in sync, and the sidebar badge reads \`currentUser.subject || currentUser.subjects?.[0]\` — so it keeps showing the onboarding value forever. Sidebar badge now reads: "${badge?.[1] || '?'}".`,
        evidence: `subject=${reg.subject} subjects=${JSON.stringify(reg.subjects)} badge=${badge?.[1] || '?'}`,
        location: 'src/components/layout/Sidebar.tsx teacherMenuItems badge + src/components/modals/ProfileModal.tsx toggleSubject()',
        expected: 'one source of truth for the teacher subject',
        actual: 'two fields that drift apart',
      });
    }

    // ---- sign out, sign in: does it survive? ----
    const auth = await import('../../services/authService');
    await auth.signout();
    cleanup();
    const back = await auth.signin(EMAIL, PASSWORD);
    if (!back.ok) {
      record({ severity: 'critical', area: 'signin', title: 'Teacher cannot sign back in after editing the profile', detail: String(back.error) });
    } else {
      const lost = checks.filter(([f, w]) => (back.user as any)?.[f] !== w);
      if (lost.length) {
        record({ severity: 'critical', area: 'profile-persistence', title: `Profile edits LOST after sign-out → sign-in: ${lost.map(([f]) => f).join(', ')}`, detail: `sign-in returned ${JSON.stringify(back.user).slice(0, 500)}`, expected: 'all edited fields return', actual: `${lost.length} field(s) missing` });
      } else count('profile:survives-relogin', 1);
    }
  }, 500000);

  it('4.3 notification preferences and theme toggle actually persist', async () => {
    await asTeacher('Physics');
    viewRef.current = 'preferences';
    openProfileModal();
    await act(async () => { await new Promise((r) => setTimeout(r, 700)); });
    enterEditMode();
    await act(async () => { await new Promise((r) => setTimeout(r, 400)); });
    const text = (document.body.textContent || '').replace(/\s+/g, ' ');
    if (/Notification Preferences/i.test(text)) {
      const boxes = Array.from(document.querySelectorAll('input[type=checkbox]')) as HTMLInputElement[];
      count('prefs:checkboxes', boxes.length);
      if (!boxes.length) record({ severity: 'major', area: 'preferences', view: 'profile-modal', title: '"Notification Preferences" heading renders but there are no toggles under it', detail: 'Nothing to switch on or off.' });

      // A DISABLED toggle is not a broken toggle. Some rows here are disabled on
      // purpose because nothing in the app consumes that preference — NH2 did it
      // for the parent attendance alert ("no attendance data source exists
      // anywhere in the app") and the teacher rows follow the same rule, since
      // notifyParentEvent gates the PARENT's profile and no code reads a
      // teacher's. Clicking one and reporting "does not switch" blames the
      // product for being honest. What a disabled control MUST do is say why, so
      // that is what gets asserted instead.
      const enabled = boxes.filter((b) => !b.disabled);
      const disabled = boxes.filter((b) => b.disabled);
      count('prefs:enabled', enabled.length);
      count('prefs:disabled', disabled.length);

      for (const b of enabled.slice(0, 6)) {
        const before = b.checked;
        fireEvent.click(b);
        await act(async () => { await new Promise((r) => setTimeout(r, 120)); });
        if (b.checked === before) {
          record({ severity: 'major', area: 'unfillable-box', view: 'profile-modal', title: 'A notification toggle does not switch when clicked', detail: `checked stayed ${before}`, evidence: b.outerHTML.slice(0, 160) });
        }
      }

      for (const b of disabled) {
        const label = b.closest('label');
        const why = (label?.getAttribute('title') || b.getAttribute('aria-label') || label?.textContent || '');
        const explains = /not available yet|not wired yet|cannot fire|coming soon|unavailable/i.test(why);
        if (explains) count('prefs:disabled-explained', 1);
        else record({
          severity: 'minor', area: 'preferences', view: 'profile-modal',
          title: 'A disabled notification toggle does not say why it is disabled',
          detail: 'A switch that cannot work is fine only if it says so — otherwise it reads as broken.',
          evidence: (label?.outerHTML || b.outerHTML).slice(0, 200),
        });
      }
    } else {
      // Not currently reachable: teachers DO get this section, with honestly
      // disabled rows. Kept as a guard, with the old wording corrected — it used
      // to claim "teachers receive doubt notifications", which is not true (no
      // code reads a teacher's notificationPrefs). The real complaint would be
      // silence, not a missing control for alerts that exist.
      record({ severity: 'minor', area: 'preferences', view: 'profile-modal', title: 'No "Notification Preferences" section for a teacher', detail: 'A teacher cannot tell which alerts exist or are planned. If none are wired, the section should say so rather than vanish.' });
    }

    // Theme toggle in the navbar
    const themeBtn = Array.from(document.querySelectorAll('button')).find((b) => /Switch to (light|dark) mode/i.test(b.getAttribute('aria-label') || b.getAttribute('title') || b.textContent || ''));
    if (!themeBtn) {
      record({ severity: 'minor', area: 'preferences', view: 'navbar', title: 'No light/dark theme toggle found for a teacher', detail: 'Buttons: ' + Array.from(document.querySelectorAll('button')).map((b) => b.getAttribute('aria-label') || (b.textContent || '').trim()).filter(Boolean).slice(0, 30).join(' | ') });
    } else {
      const htmlClassBefore = document.documentElement.className + '|' + document.documentElement.getAttribute('data-theme');
      const bodyBefore = document.body.className;
      fireEvent.click(themeBtn);
      await act(async () => { await new Promise((r) => setTimeout(r, 400)); });
      const htmlClassAfter = document.documentElement.className + '|' + document.documentElement.getAttribute('data-theme');
      const bodyAfter = document.body.className;
      if (htmlClassBefore === htmlClassAfter && bodyBefore === bodyAfter) {
        record({ severity: 'major', area: 'preferences', view: 'navbar', title: 'The theme toggle does not change the theme', detail: `Neither <html class/data-theme> nor <body class> changed after clicking "${themeBtn.getAttribute('aria-label') || themeBtn.textContent}".`, evidence: htmlClassBefore });
      } else {
        count('prefs:theme-toggles', 1);
        const stored = localStorage.getItem('sc_theme_v2');
        if (!stored) record({ severity: 'minor', area: 'preferences', view: 'navbar', title: 'The chosen theme is not persisted (sc_theme_v2 empty)', detail: 'A reload will drop the teacher back to the default theme.' });
      }
    }
    expect(true).toBe(true);
  }, 400000);

  it('4.4 change-password flow validates before it submits', async () => {
    await asTeacher('Physics');
    viewRef.current = 'change-password';
    openProfileModal();
    await act(async () => { await new Promise((r) => setTimeout(r, 600)); });
    const cp = Array.from(document.querySelectorAll('button')).find((b) => /Change Password/i.test((b.textContent || '').trim()));
    if (!cp) { record({ severity: 'major', area: 'security', view: 'profile-modal', title: 'No "Change Password" control for a teacher', detail: 'A teacher who signed up with email+password has no way to rotate it.' }); return; }
    fireEvent.click(cp);
    await act(async () => { await new Promise((r) => setTimeout(r, 400)); });
    const pw = screen.queryByLabelText(/current password/i) || document.querySelector('input[type=password]');
    if (!pw) { record({ severity: 'critical', area: 'security', view: 'profile-modal', title: 'Pressing "Change Password" opens no password fields', detail: (document.body.textContent || '').replace(/\s+/g, ' ').slice(0, 300) }); return; }
    const boxes = Array.from(document.querySelectorAll('input[type=password]'));
    count('changepw:boxes', boxes.length);
    if (boxes.length < 3) record({ severity: 'major', area: 'security', view: 'profile-modal', title: `The change-password form has only ${boxes.length} password box(es) — current/new/confirm are not all present`, detail: 'Without a confirm box a typo silently locks the teacher out.' });
    // wrong current password
    fireEvent.change(boxes[0], { target: { value: 'TotallyWrong!1' } });
    if (boxes[1]) fireEvent.change(boxes[1], { target: { value: 'N3w!password' } });
    if (boxes[2]) fireEvent.change(boxes[2], { target: { value: 'N3w!password' } });
    await act(async () => { await new Promise((r) => setTimeout(r, 150)); });
    const submit = Array.from(document.querySelectorAll('button')).find((b) => /(Update Password|Save Password|Change Password)/i.test((b.textContent || '').trim()) && b !== cp);
    if (submit) {
      fireEvent.click(submit);
      await act(async () => { await new Promise((r) => setTimeout(r, 1500)); });
      const t = (document.body.textContent || '').replace(/\s+/g, ' ');
      const auth = await import('../../services/authService');
      const stillOld = await auth.signin(EMAIL, PASSWORD);
      if (stillOld.ok && /success|updated|changed/i.test(t) && !/incorrect|wrong|failed|invalid/i.test(t)) {
        record({ severity: 'critical', area: 'security', view: 'profile-modal', title: 'The password was changed even though the CURRENT password entered was wrong', detail: 'Old password still signs in and the UI reported success.', evidence: t.slice(0, 200) });
      } else if (!/incorrect|wrong|failed|invalid|does not match|error/i.test(t)) {
        record({ severity: 'major', area: 'security', view: 'profile-modal', title: 'A wrong current password produced no error message', detail: t.slice(0, 300) });
      } else count('changepw:wrong-rejected', 1);
      // mismatched confirm
      fireEvent.change(boxes[1], { target: { value: 'N3w!password' } });
      if (boxes[2]) fireEvent.change(boxes[2], { target: { value: 'Different!9' } });
      await act(async () => { await new Promise((r) => setTimeout(r, 120)); });
      const submit2 = Array.from(document.querySelectorAll('button')).find((b) => /(Update Password|Save Password|Change Password)/i.test((b.textContent || '').trim()) && b !== cp);
      if (submit2 && !(submit2 as HTMLButtonElement).disabled) {
        fireEvent.click(boxes[0]); fireEvent.change(boxes[0], { target: { value: PASSWORD } });
        await act(async () => { await new Promise((r) => setTimeout(r, 100)); });
        fireEvent.click(submit2);
        await act(async () => { await new Promise((r) => setTimeout(r, 1200)); });
        const t2 = (document.body.textContent || '').replace(/\s+/g, ' ');
        if (!/match/i.test(t2)) {
          record({ severity: 'major', area: 'security', view: 'profile-modal', title: 'New password and Confirm password are allowed to differ', detail: t2.slice(0, 300) });
        } else count('changepw:mismatch-blocked', 1);
      }
    } else {
      record({ severity: 'critical', area: 'security', view: 'profile-modal', title: 'The change-password form has no submit button', detail: 'Buttons: ' + Array.from(document.querySelectorAll('button')).map((b) => (b.textContent || '').trim()).filter(Boolean).slice(0, 30).join(' | ') });
    }
  }, 400000);

  it('4.5 sign-out returns to the login page and blocks the teacher portal', async () => {
    await asTeacher('Physics');
    viewRef.current = 'signout';
    openProfileModal();
    await act(async () => { await new Promise((r) => setTimeout(r, 600)); });
    const so = Array.from(document.querySelectorAll('button')).find((b) => /^(Sign Out|Logout|Log out|Sign out)$/i.test((b.textContent || '').trim()));
    if (!so) {
      record({ severity: 'critical', area: 'signout', title: 'No Sign Out button reachable by a teacher', detail: 'Buttons: ' + Array.from(document.querySelectorAll('button')).map((b) => (b.textContent || '').trim()).filter(Boolean).slice(0, 40).join(' | ') });
      return;
    }
    fireEvent.click(so);
    await act(async () => { await new Promise((r) => setTimeout(r, 1500)); });
    const t = (document.body.textContent || '').replace(/\s+/g, ' ');
    if (/Faculty Dashboard|Faculty Overview|My Batches|Faculty & Content Creator Portal/i.test(t)) {
      record({ severity: 'critical', area: 'signout', title: 'Sign Out did NOT sign the teacher out — the Faculty portal is still on screen', detail: t.slice(0, 300) });
    } else count('signout:ok', 1);
    if (localStorage.getItem('sc_auth_session')) {
      record({ severity: 'major', area: 'signout', title: 'sc_auth_session survived Sign Out', detail: localStorage.getItem('sc_auth_session')?.slice(0, 200) || '' });
    }
    // Deep-linking back into the portal after sign-out
    await goTo('teacher-portal');
    await act(async () => { await new Promise((r) => setTimeout(r, 900)); });
    const t2 = (document.body.textContent || '').replace(/\s+/g, ' ');
    if (/Faculty Dashboard|Faculty Overview|My Batches & Students|Faculty & Content Creator Portal/i.test(t2)) {
      record({ severity: 'critical', area: 'authz', view: 'teacher-portal', title: 'A signed-OUT user can open /?view=teacher-portal and see the Faculty portal', detail: t2.slice(0, 300), evidence: '/?view=teacher-portal' });
    } else count('authz:signed-out-blocked', 1);
  }, 400000);

  it('4.6 DELETE ACCOUNT with the password proof — full wipe', async () => {
    await asTeacher('Physics');
    viewRef.current = 'delete-account';
    // create some real data first so the wipe has something to remove
    await goTo('teacher-create-question');
    const qText = Array.from(document.querySelectorAll('textarea')).find((t) => /question/i.test(t.placeholder || ''));
    if (qText) {
      fireEvent.change(qText, { target: { value: 'Data that must be wiped on delete' } });
      const opts = Array.from(document.querySelectorAll('input[type=text]'));
      opts.slice(0, 4).forEach((o, i) => fireEvent.change(o, { target: { value: 'wipeopt' + i } }));
      await act(async () => { await new Promise((r) => setTimeout(r, 150)); });
      const pub = Array.from(document.querySelectorAll('button')).find((b) => /Publish to Question Bank/i.test(b.textContent || ''));
      if (pub) { fireEvent.click(pub); await act(async () => { await new Promise((r) => setTimeout(r, 700)); }); }
    }
    const uid = liveProfile()?.id;
    const dataKeysBefore = Object.keys(localStorage).filter((k) => k.endsWith('_' + uid));
    count('delete:data-buckets-before', dataKeysBefore.length);

    openProfileModal();
    await act(async () => { await new Promise((r) => setTimeout(r, 700)); });
    const del = Array.from(document.querySelectorAll('button')).find((b) => /Delete My Account/i.test((b.textContent || '').trim()));
    if (!del) { record({ severity: 'critical', area: 'delete-account', title: 'There is NO "Delete My Account" control for a teacher', detail: 'GDPR right-to-erasure is unreachable.', evidence: Array.from(document.querySelectorAll('button')).map((b) => (b.textContent || '').trim()).filter(Boolean).slice(0, 40).join(' | ') }); return; }
    fireEvent.click(del);
    await act(async () => { await new Promise((r) => setTimeout(r, 500)); });
    const warn = (document.body.textContent || '').replace(/\s+/g, ' ');
    if (!/permanently deletes/i.test(warn)) record({ severity: 'major', area: 'delete-account', title: 'The delete flow does not warn that deletion is permanent', detail: warn.slice(0, 300) });

    const pwMethod = Array.from(document.querySelectorAll('button')).find((b) => /My current password/i.test((b.textContent || '').trim()));
    if (!pwMethod) { record({ severity: 'critical', area: 'delete-account', title: 'No "My current password" option in the delete verification step', detail: warn.slice(0, 400) }); return; }
    fireEvent.click(pwMethod);
    await act(async () => { await new Promise((r) => setTimeout(r, 400)); });

    // ---- wrong password must be refused ----
    const pwBox = screen.queryByLabelText(/Enter your current password/i) as HTMLInputElement | null;
    if (!pwBox) { record({ severity: 'critical', area: 'delete-account', title: 'The password box for delete verification did not render', detail: warn.slice(0, 300) }); return; }
    fireEvent.change(pwBox, { target: { value: 'NotMyPassword!1' } });
    await act(async () => { await new Promise((r) => setTimeout(r, 150)); });
    const go = Array.from(document.querySelectorAll('button')).find((b) => /Verify & Delete My Account/i.test((b.textContent || '').trim()));
    if (!go) { record({ severity: 'critical', area: 'delete-account', title: 'No "Verify & Delete My Account" submit button', detail: 'The flow cannot be completed.' }); return; }
    fireEvent.click(go);
    await act(async () => { await new Promise((r) => setTimeout(r, 2000)); });
    if (!localStorage.getItem('sc_auth_session') === false) { /* still signed in */ }
    const t1 = (document.body.textContent || '').replace(/\s+/g, ' ');
    const stillSignedIn = !!registryProfile();
    if (!stillSignedIn) {
      record({ severity: 'critical', area: 'delete-account', title: 'The account was DELETED with a WRONG password', detail: 'Ownership proof was not enforced.', evidence: t1.slice(0, 200) });
      return;
    }
    if (!/incorrect|wrong|invalid|failed|could not|doesn|does not/i.test(t1)) {
      record({ severity: 'major', area: 'delete-account', title: 'A wrong delete password produced no visible error message', detail: t1.slice(0, 350) });
    } else count('delete:wrong-password-rejected', 1);

    // ---- correct password wipes everything ----
    fireEvent.change(pwBox, { target: { value: PASSWORD } });
    await act(async () => { await new Promise((r) => setTimeout(r, 150)); });
    const go2 = Array.from(document.querySelectorAll('button')).find((b) => /Verify & Delete My Account/i.test((b.textContent || '').trim()));
    if (!go2 || (go2 as HTMLButtonElement).disabled) {
      record({ severity: 'major', area: 'delete-account', title: 'The "Verify & Delete My Account" button stayed disabled after typing the correct password', detail: `disabled=${(go2 as HTMLButtonElement)?.disabled}` });
      return;
    }
    fireEvent.click(go2);
    await act(async () => { await new Promise((r) => setTimeout(r, 3500)); });

    const regAfter = registryProfile();
    if (regAfter) {
      record({ severity: 'critical', area: 'delete-account', title: 'The account record still exists after "Verify & Delete My Account"', detail: JSON.stringify(regAfter).slice(0, 400) });
    } else count('delete:registry-wiped', 1);
    if (localStorage.getItem('sc_auth_session')) {
      record({ severity: 'critical', area: 'delete-account', title: 'The session survived account deletion', detail: localStorage.getItem('sc_auth_session')?.slice(0, 200) || '' });
    } else count('delete:session-cleared', 1);
    const leftovers = Object.keys(localStorage).filter((k) => k.endsWith('_' + (uid || '___')));
    if (leftovers.length) {
      record({ severity: 'major', area: 'delete-account', title: `${leftovers.length} data bucket(s) for the deleted teacher were NOT purged`, detail: `Keys still on device: ${leftovers.join(', ')}`, expected: 'all per-account buckets removed', actual: leftovers.join(', ') });
    } else count('delete:data-buckets-purged', dataKeysBefore.length);
    if (localStorage.getItem('sc_currentUser')) {
      const cu = liveProfile();
      if (cu && cu.email === EMAIL) record({ severity: 'major', area: 'delete-account', title: 'sc_currentUser still holds the deleted teacher profile', detail: JSON.stringify(cu).slice(0, 300) });
    }

    const t2 = (document.body.textContent || '').replace(/\s+/g, ' ');
    if (/Faculty Dashboard|Faculty Overview|My Batches & Students|Faculty & Content Creator Portal/i.test(t2)) {
      record({ severity: 'critical', area: 'delete-account', title: 'After deletion the app still shows the Faculty portal', detail: 'It must land on the login page.', evidence: t2.slice(0, 250) });
    } else count('delete:landed-on-login', 1);

    // ---- the deleted account must not be able to sign in again ----
    const auth = await import('../../services/authService');
    const relogin = await auth.signin(EMAIL, PASSWORD);
    if (relogin.ok) {
      record({ severity: 'critical', area: 'delete-account', title: 'The DELETED teacher account can still sign in', detail: JSON.stringify(relogin.user).slice(0, 300), expected: 'sign-in refused', actual: 'ok:true' });
    } else count('delete:relogin-blocked', 1);

    // ---- and the deep link must not resurrect the portal ----
    cleanup();
    await boot();
    await goTo('teacher-portal');
    await act(async () => { await new Promise((r) => setTimeout(r, 1200)); });
    const t3 = (document.body.textContent || '').replace(/\s+/g, ' ');
    if (/Faculty Dashboard|Faculty Overview|My Batches & Students|Faculty & Content Creator Portal/i.test(t3)) {
      record({ severity: 'critical', area: 'authz', view: 'teacher-portal', title: 'A deleted/signed-out teacher can still open /?view=teacher-portal', detail: t3.slice(0, 300) });
    } else count('authz:deleted-blocked', 1);
  }, 600000);

  it('4.7 DELETE ACCOUNT with the email-OTP proof', async () => {
    await asTeacher('Physics');
    viewRef.current = 'delete-account-otp';
    openProfileModal();
    await act(async () => { await new Promise((r) => setTimeout(r, 700)); });
    const del = Array.from(document.querySelectorAll('button')).find((b) => /Delete My Account/i.test((b.textContent || '').trim()));
    if (!del) { record({ severity: 'critical', area: 'delete-account', title: 'No "Delete My Account" control (OTP path)', detail: '' }); return; }
    fireEvent.click(del);
    await act(async () => { await new Promise((r) => setTimeout(r, 500)); });
    const emailMethod = Array.from(document.querySelectorAll('button')).find((b) => /Email OTP code/i.test((b.textContent || '').trim()));
    if (!emailMethod) {
      record({ severity: 'major', area: 'delete-account', title: 'No "Email OTP code" option offered to delete the account', detail: `Options: ${Array.from(document.querySelectorAll('button')).map((b) => (b.textContent || '').trim()).filter(Boolean).slice(0, 20).join(' | ')}` });
      return;
    }
    const masked = (emailMethod.textContent || '').match(/→\s*(\S+)/)?.[1];
    if (masked && !/\*/.test(masked)) {
      record({ severity: 'minor', area: 'privacy', view: 'profile-modal', title: `The delete step shows the full email instead of a masked one: "${masked}"`, detail: 'On a shared screen this leaks the address.', evidence: masked });
    } else count('delete:email-masked', 1);
    fireEvent.click(emailMethod);
    await act(async () => { await new Promise((r) => setTimeout(r, 400)); });
    const send = Array.from(document.querySelectorAll('button')).find((b) => /Send the code/i.test((b.textContent || '').trim()));
    if (!send) { record({ severity: 'critical', area: 'delete-account', title: 'No "Send the code" button in the email-OTP delete path', detail: '' }); return; }
    fireEvent.click(send);
    await act(async () => { await new Promise((r) => setTimeout(r, 2500)); });
    const codeBox = screen.queryByLabelText(/6-digit deletion code/i) as HTMLInputElement | null;
    if (!codeBox) {
      record({ severity: 'critical', area: 'delete-account', title: 'After "Send the code" no code box appeared — the OTP delete path is stuck', detail: (document.body.textContent || '').replace(/\s+/g, ' ').slice(0, 400) });
      return;
    }
    count('delete:otp-sent', 1);
    // wrong code
    fireEvent.change(codeBox, { target: { value: '000000' } });
    await act(async () => { await new Promise((r) => setTimeout(r, 150)); });
    const go = Array.from(document.querySelectorAll('button')).find((b) => /Verify & Delete My Account/i.test((b.textContent || '').trim()));
    if (go) {
      fireEvent.click(go);
      await act(async () => { await new Promise((r) => setTimeout(r, 2500)); });
      if (!registryProfile()) {
        record({ severity: 'critical', area: 'delete-account', title: 'A WRONG deletion code deleted the account', detail: 'Ownership proof not enforced on the OTP path.' });
        return;
      }
      const t = (document.body.textContent || '').replace(/\s+/g, ' ');
      if (!/incorrect|wrong|invalid|failed|expired/i.test(t)) {
        record({ severity: 'major', area: 'delete-account', title: 'A wrong deletion code produced no error message', detail: t.slice(0, 300) });
      } else count('delete:wrong-code-rejected', 1);
    }
    // non-digit input must be stripped
    fireEvent.change(codeBox, { target: { value: '12ab34cd' } });
    await act(async () => { await new Promise((r) => setTimeout(r, 150)); });
    if (/[^0-9]/.test(codeBox.value)) {
      record({ severity: 'minor', area: 'validation', view: 'profile-modal', title: `The deletion-code box accepted non-digits: "${codeBox.value}"`, detail: 'It should strip everything that is not 0-9.' });
    } else count('delete:code-digits-only', 1);
    // the dev/demo code chip, if shown, must be the real code
    const chip = Array.from(document.querySelectorAll('button')).find((b) => /^\d{6}$/.test((b.textContent || '').trim()));
    if (!chip) {
      record({ severity: 'major', area: 'delete-account', title: 'In local mode no deletion code is surfaced to the user, so the account can never be deleted', detail: 'There is no mailbox in local mode; without the on-screen "demo inbox" chip the OTP path is a dead end.', evidence: (document.body.textContent || '').replace(/\s+/g, ' ').slice(0, 300) });
      return;
    }
    const code = (chip.textContent || '').trim();
    fireEvent.click(chip);
    await act(async () => { await new Promise((r) => setTimeout(r, 200)); });
    if (codeBox.value !== code) {
      record({ severity: 'minor', area: 'delete-account', title: 'Tapping the code chip did not fill the box', detail: `chip="${code}" box="${codeBox.value}"` });
    } else count('delete:chip-fills', 1);
    fireEvent.change(codeBox, { target: { value: code } });
    await act(async () => { await new Promise((r) => setTimeout(r, 150)); });
    const go2 = Array.from(document.querySelectorAll('button')).find((b) => /Verify & Delete My Account/i.test((b.textContent || '').trim()));
    if (!go2 || (go2 as HTMLButtonElement).disabled) {
      record({ severity: 'major', area: 'delete-account', title: 'The delete submit stayed disabled after entering the correct 6-digit code', detail: `value="${codeBox.value}" disabled=${(go2 as HTMLButtonElement)?.disabled}` });
      return;
    }
    fireEvent.click(go2);
    await act(async () => { await new Promise((r) => setTimeout(r, 3500)); });
    if (registryProfile()) record({ severity: 'critical', area: 'delete-account', title: 'The account survived the OTP-verified deletion', detail: JSON.stringify(registryProfile()).slice(0, 300) });
    else count('delete:otp-path-wiped', 1);
    if (localStorage.getItem('sc_auth_session')) record({ severity: 'major', area: 'delete-account', title: 'Session survived the OTP-verified deletion', detail: '' });
    const auth = await import('../../services/authService');
    const re = await auth.signin(EMAIL, PASSWORD);
    if (re.ok) record({ severity: 'critical', area: 'delete-account', title: 'The OTP-deleted account can still sign in', detail: JSON.stringify(re.user).slice(0, 200) });
    else count('delete:otp-relogin-blocked', 1);
  }, 600000);

  it('4.8 role switcher — what a teacher is allowed to become', async () => {
    await asTeacher('Physics');
    viewRef.current = 'role-switcher';
    const sw = Array.from(document.querySelectorAll('button')).find((b) => /Switch role view/i.test(b.getAttribute('aria-label') || b.getAttribute('title') || ''));
    if (!sw) { count('roleswitch:not-offered', 1); return; }
    fireEvent.click(sw);
    await act(async () => { await new Promise((r) => setTimeout(r, 600)); });
    const sheet = document.querySelector('[role="dialog"]') || document.body;
    const opts = Array.from(sheet.querySelectorAll('button')).map((b) => (b.textContent || '').replace(/\s+/g, ' ').trim()).filter(Boolean);
    count('roleswitch:options', opts.length);
    // FIX(M11) changed the contract, so this checks the NEW one. The switcher is
    // an intentional product feature (preview another stakeholder's lens); what
    // was broken was that it claimed to switch YOUR role and did it in one click.
    // Now: the copy must say it is a preview, a single click must NOT switch (a
    // confirmation is required), and the account record must never change.
    const header = (sheet.textContent || '').replace(/\s+/g, ' ');
    if (!/Preview another persona/i.test(header)) {
      record({ severity: 'major', area: 'authz', view: 'role-switcher', title: 'M11 REGRESSION: the role switcher no longer calls itself a preview', detail: `Sheet copy: ${header.slice(0, 220)}`, expected: '"Preview another persona" + "your own account is not changed"', actual: header.slice(0, 120) });
    } else count('m11:honest-copy', 1);
    if (!/account is not changed|not changed/i.test(header)) {
      record({ severity: 'major', area: 'authz', view: 'role-switcher', title: 'M11 REGRESSION: the sheet does not say the account stays unchanged', detail: `Sheet copy: ${header.slice(0, 220)}` });
    } else count('m11:says-account-unchanged', 1);
    for (const o of ['Student', 'Parent', 'Institution']) {
      if (opts.some((t) => t.includes(o))) {
        // Offering the option is fine now; switching on ONE click is not.
        count(`m11:offers-${o.toLowerCase()}`, 1);
      }
    }
    const studentOpt = Array.from(sheet.querySelectorAll('button')).find((b) => /Student/i.test(b.textContent || ''));
    if (studentOpt) {
      fireEvent.click(studentOpt);
      await act(async () => { await new Promise((r) => setTimeout(r, 1200)); });
      const reg = registryProfile();
      const live = liveProfile();
      // One click must land on the CONFIRMATION, not on a switched session.
      if (live?.role === 'student') {
        record({ severity: 'major', area: 'authz', view: 'role-switcher', title: 'M11 REGRESSION: one click on "Student" switched the session with no confirmation', detail: `live.role=${live?.role} after a single click. The confirmation dialog (pendingRole) is supposed to gate this.`, evidence: JSON.stringify({ live: live?.role, registry: reg?.role }) });
      } else count('m11:one-click-does-not-switch', 1);
      const confirmText = (document.body.textContent || '').replace(/\s+/g, ' ');
      if (!/Previewing the|not changed/i.test(confirmText)) {
        record({ severity: 'major', area: 'authz', view: 'role-switcher', title: 'M11 REGRESSION: no confirmation dialog appeared', detail: `After clicking Student the screen says: ${confirmText.slice(0, 200)}`, expected: 'a "Previewing the student … your account is not changed" confirmation', actual: 'none' });
      } else count('m11:confirmation-shown', 1);
      // The invariant that actually matters: the account record is never mutated.
      if (reg?.role !== 'teacher') {
        record({ severity: 'critical', area: 'authz', view: 'role-switcher', title: 'A teacher permanently converted their account into another role', detail: `registry.role=${reg?.role} — the faculty account, its questions and its tests are orphaned.`, evidence: JSON.stringify(reg).slice(0, 300) });
      } else count('m11:registry-untouched', 1);
      count('roleswitch:exercised', 1);
    }
    expect(true).toBe(true);
  }, 400000);
});
