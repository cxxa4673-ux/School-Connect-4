/**
 * @vitest-environment jsdom
 *
 * TEACHER ACCOUNT — AUDIT PHASE 8: THE GAPS PHASES 1–7 NEVER COVERED.
 *
 * Phases 1–7 inventoried screens, forms and the create paths. Four whole
 * categories were never examined, and they are exactly where a teacher account
 * lives or dies over time:
 *
 *   8.1 CRUD COMPLETENESS — a teacher can CREATE content, but can they ever see
 *       a list of their own, EDIT it, or DELETE it? Create-only content is a
 *       one-way door: a typo or a wrong answer key can never be corrected.
 *   8.2 THE DOUBT LOOP END TO END, ACROSS TWO REAL ACCOUNTS — C5 was verified at
 *       source level only. Here a student actually raises a doubt, then the
 *       teacher signs in and must find it, reply, and the student must see the
 *       reply. This is the product's core loop.
 *   8.3 POST-DELETION INTEGRITY — after DELETE ACCOUNT, what happens to the
 *       questions/tests/listings that teacher published? Are they orphaned with
 *       a dangling authorId? Is the email re-registerable? Is the School-Connect
 *       ID freed, and can it collide with a new account?
 *   8.4 RELOAD DURABILITY OF CREATED CONTENT — 1.7 proved the SESSION survives a
 *       reload; this proves the teacher's DATA does.
 *   8.5 SEARCH / FILTER / SORT — phases 1–7 asked "is the box fillable?". This
 *       asks "does typing in it change what is on screen?"
 *
 * Findings are RECORDED (not asserted), like every other audit phase:
 *   TEACHER_AUDIT_FILE=/tmp/audit8.json npx vitest run \
 *     --config vitest.audit.config.ts src/lib/__tests__/teacherAudit8Gaps.test.tsx
 */
/*
 * Boot-waits below key off "Faculty Desk" — the sidebar section heading and
 * footer banner, which render for a teacher on EVERY view. They used to key off
 * dashboard/tab copy, which silently depended on the teacher sidebar carrying a
 * "My Batches" entry; when that entry was folded into the dashboard tab bar
 * (2026-10-02) the waits that resume onto Chat had nothing left to match and
 * died at the 60s timeout. Match on something role-stable, not view-stable.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { screen, fireEvent, waitFor, act, cleanup } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import path from 'node:path';

vi.mock('../../services/analytics', () => ({ trackEvent: vi.fn(), initAnalytics: vi.fn() }));
vi.stubEnv('VITE_SUPABASE_URL', '');
vi.stubEnv('VITE_SUPABASE_ANON_KEY', '');

import { record, count } from './auditRecorder';
import { boot, signupConfirmed, signIn, waitForViewSettled, cleanPdfArtifacts, PASSWORD } from './sweepUtils';
import type { AppView } from '../../context/AppContext';

const T_EMAIL = 'gap.teacher@example.com';
const S_EMAIL = 'gap.student@example.com';
const T_NAME = 'Gap Teacher';

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  window.history.replaceState({}, '', '/');
  cleanPdfArtifacts();
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  cleanPdfArtifacts();
});

async function goTo(view: AppView) {
  await act(async () => {
    window.history.pushState({}, '', `/?view=${view}`);
    window.dispatchEvent(new PopStateEvent('popstate'));
    await new Promise((r) => setTimeout(r, 400));
  });
  await waitForViewSettled();
}

/** Accessible name of a control, resolved the way an AT would. */
const accName = (b: Element) =>
  [
    b.getAttribute('aria-label'),
    b.getAttribute('aria-labelledby') &&
      document.getElementById(b.getAttribute('aria-labelledby')!)?.textContent,
    b.textContent,
    b.getAttribute('title'),
  ]
    .filter(Boolean)
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();

const everyButton = () => Array.from(document.querySelectorAll('main button')).map(accName).filter(Boolean);

async function asTeacher(subject = 'Physics', email = T_EMAIL, name = T_NAME) {
  await signupConfirmed('teacher', email, name);
  await boot();
  await waitFor(() => expect(screen.getByLabelText('Your Name')).toBeTruthy(), { timeout: 30000 });
  fireEvent.click(screen.getByRole('button', { name: /^Teacher/ }));
  fireEvent.change(screen.getByLabelText('Your Name'), { target: { value: name } });
  fireEvent.click(screen.getByRole('button', { name: /Next/ }));
  await waitFor(() => expect(screen.getByLabelText('Qualifications')).toBeTruthy(), { timeout: 20000 });
  const sel = document.querySelector('select') as HTMLSelectElement | null;
  if (sel) fireEvent.change(sel, { target: { value: subject } });
  fireEvent.change(screen.getByLabelText('Qualifications'), { target: { value: `M.Sc ${subject}, B.Ed` } });
  fireEvent.change(screen.getByLabelText('Experience'), { target: { value: '6 years' } });
  fireEvent.click(screen.getByRole('button', { name: /Next/ }));
  fireEvent.click(await screen.findByRole('button', { name: /Continue to/i }, { timeout: 20000 }));
  await waitFor(() => expect(document.body.textContent).toMatch(/Faculty Desk|Faculty Dashboard|Faculty Overview|My Batches/i), {
    timeout: 60000,
  });
  await act(async () => {
    await new Promise((r) => setTimeout(r, 800));
  });
}

/** A student who has finished onboarding, on the student dashboard. */
async function asStudent(email = S_EMAIL, name = 'Gap Student') {
  await signupConfirmed('student', email, name);
  await boot();
  await waitFor(() => expect(screen.getByLabelText('Your Name')).toBeTruthy(), { timeout: 30000 });
  fireEvent.click(screen.getByRole('button', { name: /^Student/ }));
  fireEvent.change(screen.getByLabelText('Your Name'), { target: { value: name } });
  fireEvent.click(screen.getByRole('button', { name: /Next/ }));
  await waitFor(() => expect(document.body.textContent).toMatch(/Target Exam|Class/i), { timeout: 20000 });
  fireEvent.click(screen.getByRole('button', { name: /Next/ }));
  fireEvent.click(await screen.findByRole('button', { name: /Continue to/i }, { timeout: 20000 }));
  await waitFor(() => expect(document.body.textContent).toMatch(/Launch Live CBT|Solve PYQs|Daily Prep Streak/i), {
    timeout: 60000,
  });
  await act(async () => {
    await new Promise((r) => setTimeout(r, 800));
  });
}

const live = () => JSON.parse(localStorage.getItem('sc_currentUser') || 'null');
const registry = () => JSON.parse(localStorage.getItem('sc_demo_accounts') || '{}');
const recFor = (email: string) => {
  const r = registry();
  return (r[email] || Object.values(r).find((x: any) => x?.profile?.email === email) || null) as any;
};
/** Read a collection, preferring the user-scoped bucket for `uid`. */
function bucket(key: string, uid?: string | null): any[] {
  const id = uid ?? live()?.id;
  const scoped = id ? localStorage.getItem(`${key}_${id}`) : null;
  try {
    const v = JSON.parse(scoped || localStorage.getItem(key) || '[]');
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}
const mainText = () => (document.querySelector('main')?.textContent || '').replace(/\s+/g, ' ').trim();

async function signOutViaProfile() {
  const edit = Array.from(document.querySelectorAll('button')).find((b) =>
    (b.getAttribute('title') || '').toLowerCase().includes('edit profile')
  );
  if (edit) {
    fireEvent.click(edit);
    await act(async () => {
      await new Promise((r) => setTimeout(r, 900));
    });
  }
  const out = Array.from(document.querySelectorAll('[role="dialog"] button')).find((b) =>
    /Sign Out/i.test(accName(b))
  );
  if (out) {
    fireEvent.click(out);
    await act(async () => {
      await new Promise((r) => setTimeout(r, 2500));
    });
  }
}

/** Publish one question through the real form and return its stored record. */
async function publishQuestion(text: string, chapter = 'Laws of Motion') {
  await goTo('teacher-create-question');
  const field = (re: RegExp): HTMLElement | null => {
    const l = Array.from(document.querySelectorAll('main label')).find((x) =>
      re.test((x.textContent || '').trim())
    );
    if (!l) return null;
    const id = l.getAttribute('for');
    return (
      (id ? document.getElementById(id) : (l.parentElement?.querySelector('input,select,textarea') as HTMLElement)) ||
      null
    );
  };
  const qt = field(/Question Text/i) as HTMLTextAreaElement | null;
  if (!qt) return null;
  fireEvent.change(qt, { target: { value: text } });
  const ch = field(/Chapter Name/i) as HTMLInputElement | null;
  if (ch) fireEvent.change(ch, { target: { value: chapter } });
  for (let i = 1; i <= 4; i++) {
    const o = field(new RegExp(`^Option ${i}$`)) as HTMLInputElement | null;
    if (o) {
      fireEvent.change(o, { target: { value: 'choice' + i } });
      await act(async () => {
        await new Promise((r) => setTimeout(r, 50));
      });
    }
  }
  await act(async () => {
    await new Promise((r) => setTimeout(r, 250));
  });
  const pub = Array.from(document.querySelectorAll('main button')).find((b) =>
    /Publish to Question Bank/i.test(b.textContent || '')
  );
  if (!pub) return null;
  const form = pub.closest('form');
  await act(async () => {
    if (form) form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    else fireEvent.click(pub);
    await new Promise((r) => setTimeout(r, 1500));
  });
  return bucket('sc_questions').find((q) => q.questionText === text) || null;
}

describe('Phase 8 — the gaps phases 1–7 never covered', () => {
  it('8.1 CRUD completeness: can a teacher ever list, EDIT or DELETE their own content?', async () => {
    await asTeacher('Physics');
    const stored = await publishQuestion('CRUD probe question with a deliberate typo');
    if (!stored) {
      record({ severity: 'critical', area: 'crud', view: 'teacher-create-question', title: 'Could not publish a question at all, so CRUD cannot be probed', detail: '' });
      return;
    }
    count('crud:question-created', 1);

    // ---- what the context API even offers ----
    const ctx = readFileSync(path.resolve(__dirname, '../../context/AppContext.tsx'), 'utf8');
    const api = (re: RegExp) => re.test(ctx);
    const capabilities: Array<[string, RegExp, RegExp, RegExp]> = [
      ['question', /addNewQuestion/, /update(Question|Bank)|editQuestion/, /deleteQuestion|removeQuestion|withdrawQuestion/],
      ['test', /createTest/, /updateTest|editTest/, /deleteTest|withdrawTest/],
      ['marketplace listing', /addMarketplaceItem/, /update(MarketplaceItem|ResourceItem)|editResource/, /removeMarketplaceItem|removeItem|deleteResource/],
    ];
    for (const [noun, create, update, del] of capabilities) {
      count(`crud:${noun}:create`, api(create) ? 1 : 0);
      if (!api(update)) {
        record({
          severity: 'major', area: 'crud-missing-update', view: 'teacher-portal',
          title: `A teacher can never EDIT a ${noun} they published — there is no update path in the app`,
          detail: `AppContext exposes a create (${create}) and ${api(del) ? 'a delete' : 'NO delete'} for ${noun}s, but no update/edit function exists anywhere. Once published, a ${noun} is a one-way door: a typo, a wrong option, a wrong answer key or a wrong price can never be corrected — only ${api(del) ? 'deleted and re-entered from scratch' : 'left there forever'}.`,
          location: 'src/context/AppContext.tsx',
          expected: `an update/edit path for a ${noun} the teacher owns`,
          actual: 'create only',
        });
      } else count(`crud:${noun}:update`, 1);
      if (!api(del)) {
        record({
          severity: 'major', area: 'crud-missing-delete', view: 'teacher-portal',
          title: `A teacher can never DELETE or withdraw a ${noun} they published`,
          detail: `No delete/remove/withdraw function exists for ${noun}s in AppContext.`,
          location: 'src/context/AppContext.tsx',
          expected: `the author can retract their own ${noun}`,
          actual: 'permanent once published',
        });
      } else count(`crud:${noun}:delete`, 1);
    }

    // ---- and what the UI actually offers ----
    // A "my content" management surface: walk every teacher view and look for a
    // control that edits or deletes a QUESTION.
    const teacherViews: AppView[] = [
      'teacher-portal', 'teacher-batches', 'teacher-create-question',
      'teacher-create-test', 'teacher-doubts', 'teacher-marketplace',
    ];
    let sawOwnQuestionList = false;
    let sawQuestionEdit = false;
    let sawQuestionDelete = false;
    for (const v of teacherViews) {
      await goTo(v);
      const t = mainText();
      if (/CRUD probe question with a deliberate typo/.test(t)) sawOwnQuestionList = true;
      const btns = everyButton();
      // only count controls that sit on the same row as our question
      const row = Array.from(document.querySelectorAll('main *')).find(
        (el) => el.childElementCount === 0 && /CRUD probe question/.test(el.textContent || '')
      );
      const scope = row ? (row.closest('div')?.parentElement || row.parentElement!) : null;
      const local = scope ? Array.from(scope.querySelectorAll('button')).map(accName) : btns;
      if (local.some((b) => /^Edit/i.test(b))) sawQuestionEdit = true;
      if (local.some((b) => /^(Delete|Remove|Withdraw)/i.test(b))) sawQuestionDelete = true;
    }
    // PROBE FIX: the walk above covers the six teacher VIEWS, but question
    // management is a TAB inside the dashboard ("My Question Bank") that no view
    // route opens on its own — so Edit/Delete were reported missing even after
    // they shipped. Open the tab and re-run the same row-scoped check.
    await goTo('teacher-portal');
    const bankTabEl = Array.from(document.querySelectorAll('main button')).find((b) =>
      /^Question Bank/i.test(accName(b))
    );
    if (!bankTabEl) {
      record({
        severity: 'major', area: 'crud-no-management-surface', view: 'teacher-portal',
        title: 'No "My Question Bank" tab on the teacher dashboard',
        detail: 'Controls present: ' + everyButton().slice(0, 20).join(' | '),
      });
    } else {
      fireEvent.click(bankTabEl);
      await act(async () => {
        await new Promise((r) => setTimeout(r, 900));
      });
      if (/CRUD probe question/.test(mainText())) sawOwnQuestionList = true;
      const bankRow = Array.from(document.querySelectorAll('main *')).find(
        (el) => el.childElementCount === 0 && /CRUD probe question/.test(el.textContent || '')
      );
      const bankScope = bankRow
        ? bankRow.closest('div')?.parentElement || bankRow.parentElement!
        : null;
      const bankLocal = bankScope
        ? Array.from(bankScope.querySelectorAll('button')).map(accName)
        : everyButton();
      if (bankLocal.some((b) => /^Edit/i.test(b))) sawQuestionEdit = true;
      if (bankLocal.some((b) => /^(Delete|Remove|Withdraw)/i.test(b))) sawQuestionDelete = true;
    }

    count('crud:ui-own-question-listed', sawOwnQuestionList ? 1 : 0);
    if (!sawOwnQuestionList) {
      record({
        severity: 'major', area: 'crud-no-management-surface', view: 'teacher-portal',
        title: 'A teacher has NO screen that lists the questions they published',
        detail: 'Walked teacher-portal, teacher-batches, teacher-create-question, teacher-create-test, teacher-doubts and teacher-marketplace after publishing a question. The question appears only as a checkbox row inside the Compose-Test picker. There is no "My Questions" list, so the teacher cannot review, audit or manage what they have put into the bank — and cannot even see how many they have except via the Faculty Overview counter.',
        evidence: 'CRUD probe question with a deliberate typo',
        expected: 'a list of the teacher’s own questions',
        actual: 'only a picker row inside Compose Test',
      });
    }
    if (!sawQuestionEdit) {
      record({ severity: 'major', area: 'crud-missing-update', view: 'teacher-portal', title: 'No Edit control on a published question anywhere in the teacher UI', detail: 'Confirmed at UI level across all six teacher views.', expected: 'an Edit control on the teacher’s own question', actual: 'none' });
    }
    if (!sawQuestionDelete) {
      record({ severity: 'major', area: 'crud-missing-delete', view: 'teacher-portal', title: 'No Delete/Withdraw control on a published question anywhere in the teacher UI', detail: 'Confirmed at UI level across all six teacher views.', expected: 'the author can retract their own question', actual: 'none' });
    }
    expect(true).toBe(true);
  }, 600000);

  it('8.2 the doubt loop end to end: student raises → teacher sees it → replies → student sees the reply', async () => {
    // PROBE FIX: this block originally signed the STUDENT up first and then
    // hunted for a doubt button on the syllabus screen. Both choices guaranteed a
    // false CRITICAL:
    //   (a) With no faculty registered yet, openChatWithTeacher correctly answers
    //       "No Physics faculty is registered yet" — that is the intended guard,
    //       not a failure, so the loop could never have completed.
    //   (b) The student's syllabus view renders only subject tabs at the top
    //       level; "Ask Faculty Doubt on {chapter}" lives inside a chapter panel.
    //       The entry point a student actually sees first is the dashboard's
    //       "My teacher" tile (title="Open your 1-on-1 teacher doubt chat").
    // So: register the faculty first, then drive the real tile.
    await asTeacher('Physics');
    const tUid = (recFor(T_EMAIL)?.profile?.schoolConnectId || '').toUpperCase();
    count('doubt-e2e:teacher-registered', tUid ? 1 : 0);
    if (!tUid) {
      record({ severity: 'critical', area: 'doubt-loop', title: 'The teacher got no School-Connect ID, so no student could ever reach them', detail: JSON.stringify(recFor(T_EMAIL)?.profile || {}).slice(0, 300) });
      return;
    }

    // ---- the student side ----
    cleanup();
    await asStudent();
    const sId = live()?.id;
    const sUid = (recFor(S_EMAIL)?.profile?.schoolConnectId || '').toUpperCase();
    count('doubt-e2e:student-signed-up', sUid ? 1 : 0);
    if (!sUid) {
      record({ severity: 'critical', area: 'doubt-loop', title: 'The student got no School-Connect ID, so no teacher could ever reach them', detail: JSON.stringify(recFor(S_EMAIL)?.profile || {}).slice(0, 300) });
      return;
    }

    // The dashboard's faculty tile is the student's real 1-on-1 entry point.
    const raiseBtn =
      Array.from(document.querySelectorAll('main button')).find((b) =>
        /1-on-1 teacher doubt chat/i.test(accName(b))
      ) ||
      Array.from(document.querySelectorAll('main button')).find((b) =>
        /Ask|Doubt|Clarif/i.test(accName(b))
      );
    let raised = false;
    if (!raiseBtn) {
      record({
        severity: 'critical', area: 'doubt-loop', view: 'dashboard',
        title: 'The student dashboard offers no way to open a faculty doubt chat',
        detail: Array.from(document.querySelectorAll('main button')).map(accName).filter(Boolean).slice(0, 30).join(' | '),
      });
    } else {
      fireEvent.click(raiseBtn);
      await act(async () => {
        await new Promise((r) => setTimeout(r, 3000));
      });
      // The tile opens — or creates — the faculty channel; land on the thread.
      await goTo('doubt-chat');
      // PROBE FIX: the sidebar's own search box reads "Search teachers,
      // classmates, doubts..." — a loose /Message|Type|Write|doubt/ match picked
      // THAT first, so the doubt was typed into the search field and "could not
      // be sent". The real composer is the message input; match it on its own
      // placeholder and exclude anything that is a search box.
      const box = Array.from(
        document.querySelectorAll('main textarea, main input[type=text], main input:not([type])')
      ).find((t) => {
        if ((t as HTMLTextAreaElement).readOnly) return false;
        const ph = t.getAttribute('placeholder') || '';
        if (/^search/i.test(ph)) return false;
        return /Type a doubt|Write a message|your message/i.test(ph) || /^Message$/i.test(t.getAttribute('aria-label') || '');
      }) as HTMLTextAreaElement | undefined;
      if (box) {
        fireEvent.change(box, { target: { value: 'E2E doubt: why is the sky blue?' } });
        await act(async () => {
          await new Promise((r) => setTimeout(r, 400));
        });
        // PROBE FIX: the send control is icon-only, so no accessible name matches
        // /Send/. The composer sits in a form — submit it, which is what a real
        // Enter keypress does, then verify the text actually landed in the thread.
        const sendForm = box.closest('form');
        const send =
          Array.from(document.querySelectorAll('main button')).find((b) => /Send/i.test(accName(b))) || null;
        await act(async () => {
          if (sendForm) sendForm.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
          else if (send) fireEvent.click(send);
          await new Promise((r) => setTimeout(r, 2500));
        });
        raised =
          (!!sendForm || !!send) &&
          /why is the sky blue/i.test(mainText() + (document.body.textContent || ''));
      }
      if (!raised) {
        record({
          severity: 'major', area: 'doubt-loop', view: 'doubt-chat',
          title: 'The faculty channel opened but the doubt could not be sent',
          detail: 'No usable composer/Send pair was found on the student side of the thread.',
        });
      }
    }
    count('doubt-e2e:student-raised', raised ? 1 : 0);
    const studentChannels = bucket('sc_channels', sId).filter((c: any) => c.type === 'student_teacher');
    if (!raised || studentChannels.length === 0) {
      record({
        severity: 'critical', area: 'doubt-loop', view: 'doubt-chat',
        title: 'A student could not raise a doubt to a teacher at all',
        detail: `raised=${raised}; student_teacher channels owned by the student = ${studentChannels.length}. This is the C5 path: without it the teacher's Doubt Resolution Queue can never fill from a real account.`,
        evidence: JSON.stringify(bucket('sc_channels', sId).map((c: any) => c.type)),
        expected: 'a student_teacher channel carrying the doubt',
        actual: `${studentChannels.length} channel(s)`,
      });
    }

    // ---- the teacher side ---- (the account already exists; just sign in)
    cleanup();
    await signIn(T_EMAIL);
    await boot();
    await waitFor(() => expect(document.body.textContent).toMatch(/Faculty Desk|Faculty Dashboard|Faculty Overview|My Batches/i), {
      timeout: 60000,
    });
    const tId = live()?.id;
    await goTo('teacher-doubts');
    const queue = mainText();
    const reached = /E2E doubt|why is the sky blue/i.test(queue);
    count('doubt-e2e:reached-teacher-queue', reached ? 1 : 0);
    if (!reached) {
      record({
        severity: 'critical', area: 'doubt-loop', view: 'teacher-doubts',
        title: 'A doubt raised by a real student never reached the teacher’s Doubt Resolution Queue',
        detail: `This is the exact promise of C5. Student ${sUid} raised "E2E doubt: why is the sky blue?"; the teacher's queue shows: ${queue.slice(0, 260)}`,
        expected: 'the student’s doubt in the queue',
        actual: queue.slice(0, 160) || '(empty)',
      });
    }

    // The teacher replies.
    let replied = false;
    if (reached) {
      const open = Array.from(document.querySelectorAll('main button')).find((b) =>
        /Reply|Open|Respond|View/i.test(accName(b))
      );
      if (open) {
        fireEvent.click(open);
        await act(async () => {
          await new Promise((r) => setTimeout(r, 2500));
        });
      }
      await goTo('doubt-chat');
      // PROBE FIX: same search-box trap as the student side.
      const composer = Array.from(
        document.querySelectorAll('main textarea, main input[type=text], main input:not([type])')
      ).find((t) => {
        if ((t as HTMLTextAreaElement).readOnly) return false;
        const ph = t.getAttribute('placeholder') || '';
        if (/^search/i.test(ph)) return false;
        return /Type a doubt|Write a message|your message/i.test(ph) || /^Message$/i.test(t.getAttribute('aria-label') || '');
      }) as HTMLTextAreaElement | undefined;
      if (composer) {
        fireEvent.change(composer, { target: { value: 'E2E reply: Rayleigh scattering.' } });
        await act(async () => {
          await new Promise((r) => setTimeout(r, 400));
        });
        // PROBE FIX: icon-only send — submit the composer's form, then verify.
        const f = composer.closest('form');
        const send = Array.from(document.querySelectorAll('main button')).find((b) => /Send/i.test(accName(b)));
        await act(async () => {
          if (f) f.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
          else if (send) fireEvent.click(send);
          await new Promise((r) => setTimeout(r, 2000));
        });
        replied = /Rayleigh scattering/.test(mainText() + (document.body.textContent || ''));
      }
    }
    count('doubt-e2e:teacher-replied', replied ? 1 : 0);
    if (reached && !replied) {
      record({ severity: 'major', area: 'doubt-loop', view: 'doubt-chat', title: 'The teacher reached the doubt but could not send a reply', detail: 'No usable composer/Send pair was found on the doubt thread.', expected: 'the reply is sent and shown', actual: 'not sent' });
    }

    // ---- back to the student: did the answer arrive? ----
    if (replied) {
      cleanup();
      await signIn(S_EMAIL);
      await boot();
      // PROBE FIX: this waited for the student DASHBOARD, but signing back in
      // restores the last view — the chat thread — so the dashboard text never
      // appeared and the step timed out even though the reply had arrived. Wait
      // for something view-agnostic: the student's own School-Connect ID chrome.
      await waitFor(
        () => expect(document.body.textContent).toMatch(/SC-STU-|Navigation Menu|Messages/i),
        { timeout: 60000 }
      );
      await goTo('doubt-chat');
      const seen = /Rayleigh scattering/.test(mainText() + (document.body.textContent || ''));
      count('doubt-e2e:student-saw-reply', seen ? 1 : 0);
      if (!seen) {
        record({
          severity: 'critical', area: 'doubt-loop', view: 'doubt-chat',
          title: 'The teacher’s reply never reached the student who asked',
          detail: `Teacher ${tId} replied "E2E reply: Rayleigh scattering." to student ${sUid}; the student's chat screen does not contain it.`,
          expected: 'the reply in the student’s thread',
          actual: mainText().slice(0, 160) || '(empty)',
        });
      }
    }
    expect(true).toBe(true);
  }, 900000);

  it('8.3 post-deletion integrity: orphaned content, email reuse, School-Connect ID reuse', async () => {
    await asTeacher('Physics');
    const before = live();
    const tUid = (before?.schoolConnectId || '').toUpperCase();
    const published = await publishQuestion('Question that will outlive its author');
    if (!published) {
      record({ severity: 'major', area: 'delete-account', title: 'Could not publish a question to test deletion integrity', detail: '' });
      return;
    }
    // also a marketplace listing
    await goTo('teacher-marketplace');
    const add = Array.from(document.querySelectorAll('main button')).find((b) => /\+ Add New Resource/i.test(b.textContent || ''));
    if (add) {
      fireEvent.click(add);
      await act(async () => {
        await new Promise((r) => setTimeout(r, 700));
      });
      const titleBox = Array.from(document.querySelectorAll('main input')).find((i) =>
        /Rotational Motion Formula Sheet/i.test((i as HTMLInputElement).placeholder || '')
      ) as HTMLInputElement | undefined;
      if (titleBox) {
        fireEvent.change(titleBox, { target: { value: 'Listing that will outlive its author' } });
        await act(async () => {
          await new Promise((r) => setTimeout(r, 250));
        });
        const pub = Array.from(document.querySelectorAll('main button')).find((b) => /Publish Resource/i.test(b.textContent || ''));
        if (pub) {
          fireEvent.click(pub);
          await act(async () => {
            await new Promise((r) => setTimeout(r, 1500));
          });
        }
      }
    }
    const qBefore = bucket('sc_questions');
    const rBefore = bucket('sc_marketplaceItems');
    count('delete:content-before', qBefore.length + rBefore.length);

    // ---- delete the account through the real UI ----
    // PROBE FIX: this block originally reported "No DELETE ACCOUNT control" as a
    // CRITICAL product bug. It was a probe bug. Phase 4.6 reaches the flow every
    // run, and the differences are threefold: the control is labelled
    // "Delete My Account" (so /Delete Account/ never matched it), it is NOT
    // inside a [role="dialog"] subtree, and between that button and the password
    // box sits a METHOD-CHOICE step ("My current password") that this probe
    // skipped entirely. Mirroring 4.6 exactly.
    // Phase 8 has no openProfileModal helper (that lives in phase 4) — open the
    // profile the same way signOutViaProfile does.
    const openProfile = Array.from(document.querySelectorAll('button')).find((b) =>
      (b.getAttribute('title') || b.getAttribute('aria-label') || '').toLowerCase().includes('edit profile')
    );
    if (!openProfile) {
      record({ severity: 'critical', area: 'delete-account', title: 'No way to open the profile to reach DELETE ACCOUNT', detail: '' });
      return;
    }
    fireEvent.click(openProfile);
    await act(async () => {
      await new Promise((r) => setTimeout(r, 900));
    });
    const del = Array.from(document.querySelectorAll('button')).find((b) =>
      /Delete My Account/i.test((b.textContent || '').trim())
    );
    if (!del) {
      record({ severity: 'critical', area: 'delete-account', title: 'No "Delete My Account" control in the profile modal', detail: Array.from(document.querySelectorAll('button')).map((b) => (b.textContent || '').trim()).filter(Boolean).slice(0, 40).join(' | ') });
      return;
    }
    fireEvent.click(del);
    await act(async () => {
      await new Promise((r) => setTimeout(r, 600));
    });
    const warn = (document.body.textContent || '').replace(/\s+/g, ' ');
    if (!/permanently deletes/i.test(warn)) {
      record({ severity: 'major', area: 'delete-account', title: 'The delete flow does not warn that deletion is permanent', detail: warn.slice(0, 300) });
    }
    // Method-choice step: deletion must be proven with the account password.
    const pwMethod = Array.from(document.querySelectorAll('button')).find((b) =>
      /My current password/i.test((b.textContent || '').trim())
    );
    if (!pwMethod) {
      record({ severity: 'critical', area: 'delete-account', title: 'No "My current password" verification option in the delete flow', detail: warn.slice(0, 300) });
      return;
    }
    fireEvent.click(pwMethod);
    await act(async () => {
      await new Promise((r) => setTimeout(r, 500));
    });
    const pwBox = screen.queryByLabelText(/Enter your current password/i) as HTMLInputElement | null;
    if (!pwBox) {
      record({ severity: 'critical', area: 'delete-account', title: 'The delete-verification password box did not render', detail: warn.slice(0, 300) });
      return;
    }
    fireEvent.change(pwBox, { target: { value: PASSWORD } });
    await act(async () => {
      await new Promise((r) => setTimeout(r, 250));
    });
    const confirm = Array.from(document.querySelectorAll('button')).find((b) =>
      /Verify & Delete My Account/i.test((b.textContent || '').trim())
    );
    if (!confirm) {
      record({ severity: 'critical', area: 'delete-account', title: 'The delete confirmation could not be completed', detail: Array.from(document.querySelectorAll('button')).map((b) => (b.textContent || '').trim()).filter(Boolean).slice(0, 25).join(' | ') });
      return;
    }
    fireEvent.click(confirm);
    await act(async () => {
      await new Promise((r) => setTimeout(r, 3000));
    });
    count('delete:flow-completed', 1);

    // ---- integrity checks ----
    if (recFor(T_EMAIL)) {
      record({ severity: 'critical', area: 'delete-account', title: 'The account record still exists after DELETE ACCOUNT', detail: JSON.stringify(recFor(T_EMAIL)).slice(0, 250) });
    }
    const qAfter = bucket('sc_questions', before?.id);
    const orphans = qAfter.filter((q: any) => q.authorId === before?.id || q.teacherId === before?.id);
    const rAfter = bucket('sc_marketplaceItems', before?.id);
    const orphanListings = rAfter.filter((r: any) => r.authorId === before?.id);
    count('delete:orphan-questions', orphans.length);
    count('delete:orphan-listings', orphanListings.length);
    if (orphans.length) {
      record({
        severity: 'major', area: 'delete-account', view: 'teacher-portal',
        title: `DELETE ACCOUNT left ${orphans.length} published question(s) behind, still attributed to the deleted teacher`,
        detail: `The account record is gone but the content stays in the bank with authorId=${before?.id}. Students keep being served questions whose author no longer exists, "Total Questions Curated"-style author filters keep counting a ghost, and in Supabase mode the rows are unreachable for moderation because their owner cannot be resolved.`,
        evidence: JSON.stringify(orphans.map((q: any) => ({ id: q.id, text: (q.questionText || '').slice(0, 40), authorId: q.authorId }))).slice(0, 300),
        expected: 'the teacher’s own content is withdrawn, anonymised, or explicitly transferred',
        actual: `${orphans.length} orphaned question(s)`,
      });
    }
    if (orphanListings.length) {
      record({
        severity: 'major', area: 'delete-account', view: 'teacher-marketplace',
        title: `DELETE ACCOUNT left ${orphanListings.length} marketplace listing(s) behind, still attributed to the deleted teacher`,
        detail: `Students can still see and download a paid/free resource whose seller no longer exists; authorName="${orphanListings[0]?.authorName}" is now a dangling reference.`,
        evidence: JSON.stringify(orphanListings.map((r: any) => ({ title: r.title, authorId: r.authorId, price: r.price }))).slice(0, 300),
        expected: 'listings withdrawn or anonymised with the account',
        actual: `${orphanListings.length} orphaned listing(s)`,
      });
    }

    // ---- can the email re-register? can the ID be reused / collide? ----
    const auth = await import('../../services/authService');
    const re = await auth.signup({
      name: 'Returned Teacher',
      email: T_EMAIL,
      password: PASSWORD,
      role: 'teacher',
      accountType: 'independent',
    });
    count('delete:email-reusable', re.ok ? 1 : 0);
    if (!re.ok) {
      record({
        severity: 'major', area: 'delete-account',
        title: 'A deleted teacher’s email can never register again',
        detail: `signup after deletion returned ok=false (${(re as any).message || (re as any).error || 'no message'}). DELETE ACCOUNT promises a full wipe, but the email stays blocked — the user cannot come back.`,
        expected: 'the email is free again after a full wipe',
        actual: String((re as any).message || (re as any).error || 'rejected'),
      });
    } else {
      const newUid = ((recFor(T_EMAIL)?.profile?.schoolConnectId) || '').toUpperCase();
      if (newUid && tUid && newUid === tUid) {
        record({
          severity: 'major', area: 'delete-account',
          title: 'A brand-new account was minted the SAME School-Connect ID as the deleted one',
          detail: `Both are ${tUid}. Every orphaned question/listing/chat channel that still carries that ID now silently belongs to a different person — including any student who had added the old teacher by ID.`,
          evidence: tUid,
          expected: 'a fresh, non-colliding ID (or the old one retired)',
          actual: `reused ${tUid}`,
        });
      } else count('delete:id-not-collided', 1);
    }
    expect(true).toBe(true);
  }, 900000);

  it('8.4 created content survives a reload (not just the session)', async () => {
    await asTeacher('Physics');
    const uid = live()?.id;
    const made = await publishQuestion('Reload durability probe question');
    if (!made) {
      record({ severity: 'major', area: 'persistence', view: 'teacher-create-question', title: 'Could not publish a question to test reload durability', detail: '' });
      return;
    }
    // A real reload = tear the React tree down and boot again from storage only.
    cleanup();
    await boot();
    await waitFor(() => expect(document.body.textContent).toMatch(/Faculty Desk|Faculty Dashboard|Faculty Overview|My Batches/i), { timeout: 60000 });
    await act(async () => {
      await new Promise((r) => setTimeout(r, 1200));
    });
    const stillSignedIn = !!live()?.id;
    count('reload:session-survived', stillSignedIn ? 1 : 0);
    if (!stillSignedIn) {
      record({ severity: 'critical', area: 'persistence', title: 'A reload signed the teacher out', detail: 'sc_currentUser is gone after re-booting from storage.' });
      return;
    }
    if (live()?.id !== uid) {
      record({ severity: 'major', area: 'persistence', title: `A reload changed the signed-in identity (${uid} → ${live()?.id})`, detail: 'A different user id after reload means the user-scoped buckets will not resolve.' });
    }
    const afterReload = bucket('sc_questions', live()?.id).find((q: any) => q.questionText === 'Reload durability probe question');
    count('reload:content-survived', afterReload ? 1 : 0);
    if (!afterReload) {
      record({
        severity: 'critical', area: 'persistence', view: 'teacher-create-question',
        title: 'A published question VANISHED after a reload',
        detail: `The session survived but the content did not. Bank after reload holds ${bucket('sc_questions', live()?.id).length} item(s); none is the one just published.`,
        expected: 'the question is still in the bank',
        actual: 'gone',
      });
    } else if (!afterReload.authorId) {
      record({ severity: 'major', area: 'persistence', title: 'M2 REGRESSION: the question lost its authorId across a reload', detail: JSON.stringify(afterReload).slice(0, 250) });
    }
    expect(true).toBe(true);
  }, 600000);

  it('8.5 search / filter / sort controls actually change what is on screen', async () => {
    await asTeacher('Physics');
    // Put two distinguishable listings in the marketplace so a filter has
    // something to discriminate between.
    await goTo('teacher-marketplace');
    for (const t of ['Alpha Mechanics Notes', 'Zeta Organic Chemistry Notes']) {
      const add = Array.from(document.querySelectorAll('main button')).find((b) => /\+ Add New Resource/i.test(b.textContent || ''));
      if (!add) break;
      fireEvent.click(add);
      await act(async () => {
        await new Promise((r) => setTimeout(r, 700));
      });
      const titleBox = Array.from(document.querySelectorAll('main input')).find((i) =>
        /Rotational Motion Formula Sheet/i.test((i as HTMLInputElement).placeholder || '')
      ) as HTMLInputElement | undefined;
      if (!titleBox) break;
      fireEvent.change(titleBox, { target: { value: t } });
      await act(async () => {
        await new Promise((r) => setTimeout(r, 200));
      });
      const pub = Array.from(document.querySelectorAll('main button')).find((b) => /Publish Resource/i.test(b.textContent || ''));
      if (pub) {
        fireEvent.click(pub);
        await act(async () => {
          await new Promise((r) => setTimeout(r, 1400));
        });
      }
    }
    const bothListed = /Alpha Mechanics Notes/.test(mainText()) && /Zeta Organic Chemistry Notes/.test(mainText());
    count('filter:baseline-both-listed', bothListed ? 1 : 0);
    if (!bothListed) {
      record({ severity: 'info', area: 'filter', view: 'teacher-marketplace', title: 'Could not establish a two-item baseline, so filtering cannot be judged here', detail: mainText().slice(0, 200) });
      return;
    }

    // ---- SEARCH ----
    // PROBE FIX: `input[type=text]` does NOT match an <input> written with no
    // type attribute (the default), which is how search boxes are authored in
    // this codebase — so a present, working box was reported missing.
    const search = Array.from(
      document.querySelectorAll('main input:not([type]),main input[type=text],main input[type=search]')
    ).find((i) =>
      /search/i.test(
        (i.getAttribute('placeholder') || '') +
          (i.getAttribute('aria-label') || '') +
          (i.id || '')
      )
    ) as HTMLInputElement | undefined;
    if (!search) {
      record({ severity: 'minor', area: 'filter', view: 'teacher-marketplace', title: 'The marketplace has no search box', detail: 'With listings present there is no way to find one except scrolling.' });
    } else {
      fireEvent.change(search, { target: { value: 'Zeta' } });
      await act(async () => {
        await new Promise((r) => setTimeout(r, 800));
      });
      const t = mainText();
      const kept = /Zeta Organic Chemistry Notes/.test(t);
      const dropped = !/Alpha Mechanics Notes/.test(t);
      count('filter:search-works', kept && dropped ? 1 : 0);
      if (!kept) {
        record({ severity: 'major', area: 'filter', view: 'teacher-marketplace', title: 'Searching for "Zeta" hid the Zeta listing — the search filters out its own match', detail: t.slice(0, 220), expected: 'the Zeta listing stays', actual: 'it is gone' });
      } else if (!dropped) {
        record({ severity: 'major', area: 'filter', view: 'teacher-marketplace', title: 'Typing in the search box does not filter the listings', detail: 'Both "Alpha Mechanics Notes" and "Zeta Organic Chemistry Notes" are still shown after searching for "Zeta". The box accepts text and changes nothing.', expected: 'only matching listings remain', actual: 'nothing changed' });
      }
      fireEvent.change(search, { target: { value: '' } });
      await act(async () => {
        await new Promise((r) => setTimeout(r, 600));
      });
      if (!/Alpha Mechanics Notes/.test(mainText())) {
        record({ severity: 'major', area: 'filter', view: 'teacher-marketplace', title: 'Clearing the search box does not bring the other listings back', detail: 'The filter is sticky — once searched, the hidden items never return without a reload.' });
      }
    }

    // ---- SORT (any select on the screen) ----
    const sortSel = Array.from(document.querySelectorAll('main select')).find((s) =>
      /sort|newest|price|order/i.test(
        (s.getAttribute('aria-label') || '') + Array.from(s.querySelectorAll('option')).map((o) => o.textContent).join(' ')
      )
    ) as HTMLSelectElement | undefined;
    if (sortSel) {
      const beforeText = mainText();
      const opts = Array.from(sortSel.querySelectorAll('option')).map((o) => o.value);
      const other = opts.find((v) => v !== sortSel.value);
      if (other) {
        fireEvent.change(sortSel, { target: { value: other } });
        await act(async () => {
          await new Promise((r) => setTimeout(r, 900));
        });
        const afterText = mainText();
        count('sort:changed-something', beforeText !== afterText ? 1 : 0);
        if (beforeText === afterText) {
          record({ severity: 'minor', area: 'filter', view: 'teacher-marketplace', title: `Changing the sort order to "${other}" reorders nothing`, detail: 'The select accepts the change and the list is byte-identical afterwards.', expected: 'the listings reorder', actual: 'no change' });
        }
      }
    }
    expect(true).toBe(true);
  }, 600000);
});
