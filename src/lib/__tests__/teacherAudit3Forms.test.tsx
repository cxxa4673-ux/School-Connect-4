/**
 * @vitest-environment jsdom
 *
 * TEACHER ACCOUNT — FULL AUDIT, PHASE 3: every data-entry form and CRUD action
 * a teacher owns. Each test fills the REAL form, submits it, and checks that
 * (a) the thing was created, (b) the user got honest feedback, (c) the value
 * survived a reload, (d) validation actually blocks bad input.
 */
import { describe, it, expect, vi, beforeAll, beforeEach, afterEach } from 'vitest';
import { screen, fireEvent, waitFor, act, cleanup } from '@testing-library/react';

vi.mock('../../services/analytics', () => ({ trackEvent: vi.fn(), initAnalytics: vi.fn() }));
vi.stubEnv('VITE_SUPABASE_URL', '');
vi.stubEnv('VITE_SUPABASE_ANON_KEY', '');

import { readFileSync } from 'node:fs';
import path from 'node:path';
import { record, count } from './auditRecorder';
import { inventory, startConsoleCapture, domFingerprint, type CapturedError } from './auditInventory';
import { boot, signupConfirmed, cleanPdfArtifacts, waitForViewSettled } from './sweepUtils';

/**
 * Submit the form that owns a publish button.
 *
 * The publish buttons on these dashboards are framer-motion AnimatedButtons
 * (`motion.button`). In a browser `type="submit"` reaches the DOM node and the
 * form submits normally, but jsdom does not run implicit form submission for it,
 * so `fireEvent.click` leaves `onSubmit` unrun and every assertion downstream
 * measures a form that was never submitted. Dispatching the submit event on the
 * owning form exercises the same handler a real click does.
 */
async function submitPublish(name: RegExp, settle = 900) {
  const btn = screen.getByRole('button', { name });
  const form = btn.closest('form');
  await act(async () => {
    if (form) form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    else fireEvent.click(btn);
    await new Promise((r) => setTimeout(r, settle));
  });
}
import type { AppView } from '../../context/AppContext';

const EMAIL = 'audit.teacher3@example.com';
const NAME = 'Rahul Faculty';
const errors: CapturedError[] = [];
const viewRef = { current: 'forms' };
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

async function asTeacher(subject = 'Physics') {
  await signupConfirmed('teacher', EMAIL, NAME);
  await boot();
  await waitFor(() => expect(screen.getByLabelText('Your Name')).toBeTruthy(), { timeout: 30000 });
  fireEvent.click(screen.getByRole('button', { name: /^Teacher/ }));
  fireEvent.change(screen.getByLabelText('Your Name'), { target: { value: NAME } });
  fireEvent.click(screen.getByRole('button', { name: /Next/ }));
  await waitFor(() => expect(screen.getByLabelText('Qualifications')).toBeTruthy(), { timeout: 20000 });
  const sel = document.querySelector('select') as HTMLSelectElement;
  if (sel && subject) fireEvent.change(sel, { target: { value: subject } });
  fireEvent.change(screen.getByLabelText('Qualifications'), { target: { value: 'M.Sc ' + subject + ', B.Ed' } });
  fireEvent.change(screen.getByLabelText('Experience'), { target: { value: '6 years' } });
  fireEvent.click(screen.getByRole('button', { name: /Next/ }));
  fireEvent.click(await screen.findByRole('button', { name: /Continue to/i }, { timeout: 20000 }));
  await waitFor(() => expect(document.body.textContent).toMatch(/Faculty Dashboard|Faculty Overview|My Batches|Faculty & Content Creator Portal|Compose Test/i), { timeout: 60000 });
  await act(async () => { await new Promise((r) => setTimeout(r, 600)); });
}

/** A field on the teacher forms is addressed by its visible <label> text. */
function fieldByLabel(text: RegExp): HTMLElement | null {
  const labels = Array.from(document.querySelectorAll('label'));
  const lab = labels.find((l) => text.test((l.textContent || '').trim()));
  if (!lab) return null;
  const forId = lab.getAttribute('for');
  if (forId) return document.getElementById(forId);
  // sibling inside the same wrapper div
  const wrap = lab.parentElement;
  return (wrap?.querySelector('input,select,textarea') as HTMLElement) || null;
}

/** Every <label> that is NOT programmatically tied to its control. */
function auditLabelAssociation(view: string) {
  const labels = Array.from(document.querySelectorAll('label'));
  let unassociated = 0;
  const names: string[] = [];
  for (const l of labels) {
    const forId = l.getAttribute('for');
    const wrapped = l.querySelector('input,select,textarea');
    if (!forId && !wrapped) {
      // is the control a sibling?
      const sib = l.parentElement?.querySelector('input,select,textarea');
      if (sib) { unassociated++; names.push((l.textContent || '').trim().slice(0, 40)); }
    }
  }
  count('labels:total', labels.length);
  count('labels:unassociated', unassociated);
  if (unassociated) {
    record({
      severity: 'major',
      area: 'label-association',
      view,
      title: `${unassociated} label(s) on ${view} are not attached to their input (no for=/id)`,
      detail: `Labels: ${names.join(' | ')}. Clicking the label does not focus the box, screen readers announce nothing, and automated tests/users cannot find the field by its name.`,
      evidence: names.join(' | '),
      expected: '<label htmlFor="x"> + <input id="x"> (the way ProfileModal does it)',
      actual: '<label>Text</label><input> with no link',
    });
  }
  return unassociated;
}

describe('Teacher account — Phase 3: forms, data entry and CRUD', () => {
  it('3.1 Create Question form — labels, defaults, validation, publish, persist', async () => {
    await asTeacher('Chemistry');
    viewRef.current = 'teacher-create-question';
    await goTo('teacher-create-question');
    auditLabelAssociation('teacher-create-question');

    // ---- hardcoded defaults that ignore the chosen subject ----
    const chapter = fieldByLabel(/Chapter Name/i) as HTMLInputElement | null;
    const topic = fieldByLabel(/Micro-Topic/i) as HTMLInputElement | null;
    if (chapter && chapter.value && /Ray Optics/i.test(chapter.value)) {
      record({
        severity: 'major', area: 'prefilled-wrong-data', view: 'teacher-create-question',
        title: 'Chapter box is pre-filled with a PHYSICS chapter even for a Chemistry teacher',
        detail: `This teacher's profile subject is Chemistry, but "Chapter Name" is pre-filled with "${chapter.value}" and "Specific Micro-Topic" with "${topic?.value}". If the teacher does not notice, every question they publish is filed under the wrong chapter.`,
        evidence: `chapter="${chapter.value}" topic="${topic?.value || ''}"`,
        location: 'src/components/dashboard/TeacherDashboard.tsx — useState defaults for newChapter/newTopic',
        expected: 'Empty boxes (or a chapter list filtered by the selected subject)',
        actual: 'Hardcoded Physics values',
      });
    }
    if (topic && /Lens Maker/i.test(topic.value || '')) count('prefill:topic-hardcoded', 1);

    // changing Subject must refresh the chapter/topic choices
    const subjectSel = fieldByLabel(/^Subject$/i) as HTMLSelectElement | null;
    if (subjectSel) {
      fireEvent.change(subjectSel, { target: { value: 'Biology' } });
      await act(async () => { await new Promise((r) => setTimeout(r, 150)); });
      const ch2 = (fieldByLabel(/Chapter Name/i) as HTMLInputElement)?.value;
      if (/Ray Optics/i.test(ch2 || '')) {
        record({ severity: 'major', area: 'form-logic', view: 'teacher-create-question', title: 'Changing Subject to Biology leaves the Physics chapter in the box', detail: `Chapter Name still reads "${ch2}" — subject and chapter are not linked.`, expected: 'chapter cleared or filtered to Biology chapters', actual: ch2 });
      }
    }

    // ---- empty submit must be blocked with a message ----
    const publishBtn = screen.getByRole('button', { name: /Publish to Question Bank/i });
    fireEvent.click(publishBtn);
    await act(async () => { await new Promise((r) => setTimeout(r, 200)); });
    const bodyAfterEmpty = (document.body.textContent || '').replace(/\s+/g, ' ');
    if (!/required|enter|⚠|cannot|missing/i.test(bodyAfterEmpty)) {
      record({ severity: 'major', area: 'validation', view: 'teacher-create-question', title: 'Empty question form: pressing "Publish to Question Bank" gives NO error message', detail: 'handleCreateQuestion returns silently when the question text or the four options are blank — the button just does nothing.', expected: 'A visible "…is required" message', actual: 'silent no-op' });
    } else count('validation:question-empty', 1);

    // ---- Year box accepts nonsense ----
    const year = fieldByLabel(/Year/i) as HTMLInputElement | null;
    if (year) {
      fireEvent.change(year, { target: { value: '' } });
      await act(async () => { await new Promise((r) => setTimeout(r, 100)); });
      // FIX(m1): the box now declares a range and the PUBLISH path validates it.
      // Typing 99999 into a controlled number input is supposed to be possible —
      // you cannot validate what the user cannot type — so the old check ("does
      // the box still show 99999?") measured the wrong thing and kept firing
      // after the fix. Assert the declared range here; the behavioural proof
      // (publish refuses 99999, stores nothing, says why) lives in
      // teacherFixVerification.test.tsx.
      if (!year.getAttribute('min') || !year.getAttribute('max')) {
        record({ severity: 'minor', area: 'validation', view: 'teacher-create-question', title: 'm1 REGRESSION: the "Year / Shift" box declares no min/max', detail: `min=${year.getAttribute('min')} max=${year.getAttribute('max')}`, expected: 'min=1990, max=current year + 2', actual: 'no range declared' });
      } else count('m1:year-range-declared', 1);
      fireEvent.change(year, { target: { value: '2024' } });
    }

    // ---- fill and publish for real ----
    // FIX-VERIFICATION (M4): the chapter box used to arrive PRE-FILLED with
    // "Ray Optics & Optical Instruments" — a Physics chapter — for every teacher
    // regardless of subject, and publishing happily stored it. The detector above
    // still catches a regression; here we additionally require it to be EMPTY by
    // default, then type one like a real teacher, because Chapter is now a
    // required field (M8) and publishing correctly refuses without it.
    if (!chapter) {
      record({ severity: 'major', area: 'form', view: 'teacher-create-question', title: 'The "Chapter Name" box could not be found', detail: '' });
    } else {
      if (chapter.value !== '') {
        record({ severity: 'major', area: 'data-integrity', view: 'teacher-create-question', title: 'M4 REGRESSION: the chapter box is pre-filled again', detail: `It holds "${chapter.value}" before the teacher types anything.`, evidence: chapter.value });
      } else {
        count('m4:chapter-starts-empty', 1);
      }
      fireEvent.change(chapter, { target: { value: 'Acids, Bases and Salts' } });
      await act(async () => { await new Promise((r) => setTimeout(r, 80)); });
    }
    const qText = fieldByLabel(/Question Text/i) as HTMLTextAreaElement | null;
    if (!qText) { record({ severity: 'critical', area: 'form', view: 'teacher-create-question', title: 'The "Question Text" box could not be found', detail: 'Labels present: ' + Array.from(document.querySelectorAll('label')).map((l) => l.textContent?.trim()).join(' | ') }); }
    if (qText) fireEvent.change(qText, { target: { value: 'Audit question: which of these is a strong acid?' } });
    for (let i = 1; i <= 4; i++) {
      const o = fieldByLabel(new RegExp(`^Option ${i}$`)) as HTMLInputElement | null;
      if (!o) { record({ severity: 'major', area: 'form', view: 'teacher-create-question', title: `Option ${i} box not found`, detail: 'The MCQ options could not be located by their label.' }); continue; }
      fireEvent.change(o, { target: { value: `Choice ${i}` } });
      await act(async () => { await new Promise((r) => setTimeout(r, 40)); });
      if (o.value !== `Choice ${i}`) {
        record({ severity: 'critical', area: 'unfillable-box', view: 'teacher-create-question', title: `Option ${i} box does not keep what you type`, detail: `Typed "Choice ${i}", the box still shows "${o.value}".`, expected: 'Choice ' + i, actual: o.value });
      }
    }
    const expl = fieldByLabel(/Solution|Teacher Notes/i) as HTMLTextAreaElement | null;
    if (expl) fireEvent.change(expl, { target: { value: 'Because audit.' } });
    const before = JSON.parse(localStorage.getItem('sc_questions_' + JSON.parse(localStorage.getItem('sc_currentUser') || '{}').id) || localStorage.getItem('sc_questions') || '[]');
    count('questions:before', Array.isArray(before) ? before.length : 0);

    fireEvent.click(screen.getByRole('button', { name: /Publish to Question Bank/i }));
    await act(async () => { await new Promise((r) => setTimeout(r, 700)); });
    const body = (document.body.textContent || '').replace(/\s+/g, ' ');
    if (!/successfully published|published/i.test(body)) {
      record({ severity: 'critical', area: 'crud-create', view: 'teacher-create-question', title: 'Publishing a valid question showed NO success message', detail: `Screen: ${body.slice(0, 300)}`, expected: '"Question successfully published…"', actual: 'no confirmation' });
    } else count('crud:question-success-msg', 1);

    const uid = JSON.parse(localStorage.getItem('sc_currentUser') || '{}').id;
    const storedRaw = localStorage.getItem(`sc_questions_${uid}`) || localStorage.getItem('sc_questions') || '[]';
    const stored = JSON.parse(storedRaw);
    const mine = (Array.isArray(stored) ? stored : []).filter((q: any) => /Audit question/.test(q.questionText || ''));
    if (mine.length === 0) {
      record({ severity: 'critical', area: 'crud-create', view: 'teacher-create-question', title: 'The published question was NOT saved', detail: `Question bank after publish holds ${(Array.isArray(stored) ? stored : []).length} item(s); none of them is the one just submitted.`, evidence: storedRaw.slice(0, 300) });
    } else {
      count('crud:question-saved', 1);
      const q = mine[mine.length - 1];
      if (q.subject !== 'Biology') record({ severity: 'major', area: 'crud-create', view: 'teacher-create-question', title: `Saved question subject is "${q.subject}" but the form was set to Biology`, detail: JSON.stringify({ subject: q.subject, chapter: q.chapter, topic: q.topic, year: q.year }) });
      if (q.year === 99999) record({ severity: 'minor', area: 'crud-create', view: 'teacher-create-question', title: 'The bogus year 99999 was saved into the question bank', detail: JSON.stringify({ year: q.year }) });
      if (!q.authorId) record({ severity: 'major', area: 'crud-create', view: 'teacher-create-question', title: 'Saved question has no authorId — the teacher cannot later identify/edit their own question', detail: JSON.stringify(q).slice(0, 300) });
    }

    // ---- numerical question type ----
    const typeSel = fieldByLabel(/Question Type/i) as HTMLSelectElement | null;
    if (typeSel) {
      fireEvent.change(typeSel, { target: { value: 'numerical' } });
      await act(async () => { await new Promise((r) => setTimeout(r, 250)); });
      const num = fieldByLabel(/Numerical Answer/i);
      const tol = fieldByLabel(/Tolerance/i);
      if (!num) record({ severity: 'major', area: 'form-logic', view: 'teacher-create-question', title: 'Choosing "Numerical Value" does not reveal the numerical answer box', detail: 'The conditional fields did not render.' });
      if (!tol) record({ severity: 'minor', area: 'form-logic', view: 'teacher-create-question', title: 'Choosing "Numerical Value" does not reveal the Tolerance box', detail: 'Tolerance is part of the numerical type.' });
      if (num) {
        fireEvent.change(num as HTMLInputElement, { target: { value: '12.5' } });
        await act(async () => { await new Promise((r) => setTimeout(r, 100)); });
        if ((num as HTMLInputElement).value !== '12.5') record({ severity: 'critical', area: 'unfillable-box', view: 'teacher-create-question', title: 'Numerical Answer box does not accept input', detail: `typed 12.5, got "${(num as HTMLInputElement).value}"` });
      }
      fireEvent.change(typeSel, { target: { value: 'assertion_reason' } });
      await act(async () => { await new Promise((r) => setTimeout(r, 250)); });
      // FIX(m6): A–R now auto-fills the four standard choices and locks them.
      // The old check counted the Option 1..4 LABELS, which still exist (they
      // must — the boxes are still there, just pre-filled and read-only), so it
      // kept firing after the fix. Check what actually matters: the wording is
      // the standard A–R set and the teacher cannot overwrite it.
      const arBoxes = [1, 2, 3, 4]
        .map((i) => document.getElementById(`option-${i}`) as HTMLInputElement | null)
        .filter(Boolean) as HTMLInputElement[];
      const arText = arBoxes.map((b) => b.value).join(' | ');
      if (arBoxes.length !== 4 || !/Both A and R are true/.test(arText)) {
        record({ severity: 'minor', area: 'form-logic', view: 'teacher-create-question', title: 'm6 REGRESSION: Assertion–Reason does not pre-fill the standard four choices', detail: `Option values: ${arText || '(none found)'}`, expected: 'the standard A–R wording', actual: arText.slice(0, 120) });
      } else if (!arBoxes.every((b) => b.readOnly)) {
        record({ severity: 'minor', area: 'form-logic', view: 'teacher-create-question', title: 'm6 REGRESSION: the Assertion–Reason choices are editable again', detail: `readOnly flags: ${arBoxes.map((b) => String(b.readOnly)).join(',')}`, expected: 'all four read-only', actual: 'editable' });
      } else count('m6:assertion-reason-locked', 1);
      fireEvent.change(typeSel, { target: { value: 'single_correct' } });
    } else {
      record({ severity: 'major', area: 'form', view: 'teacher-create-question', title: 'No "Question Type" selector found', detail: 'Numerical / Assertion-Reason questions cannot be created.' });
    }

    // ---- survives a reload? ----
    cleanup();
    await boot();
    await act(async () => { await new Promise((r) => setTimeout(r, 1500)); });
    await goTo('teacher-create-test');
    const pickerText = (document.body.textContent || '').replace(/\s+/g, ' ');
    if (!/Audit question/.test(pickerText)) {
      record({ severity: 'major', area: 'persistence', view: 'teacher-create-test', title: 'A question published by the teacher is missing from the Compose Test picker after a reload', detail: 'The picker should list everything in the bank.', evidence: pickerText.slice(0, 300) });
    } else count('persistence:question-survives-reload', 1);
  }, 600000);

  it('3.2 Compose Test form — marks logic, question picker, publish, preview, withdraw', async () => {
    await asTeacher('Physics');
    viewRef.current = 'teacher-create-test';

    // publish one question first so the picker is not empty
    await goTo('teacher-create-question');
    const qText = fieldByLabel(/Question Text/i) as HTMLTextAreaElement | null;
    if (qText) fireEvent.change(qText, { target: { value: 'Test-picker question A' } });
    // Chapter is REQUIRED (validate.ts:194) since M4 removed the hardcoded
    // 'Ray Optics & Optical Instruments' pre-fill and M8 made the field
    // mandatory. Without it publishing correctly refuses, so the picker below
    // would be empty for a reason that has nothing to do with the picker — the
    // same phantom-finding trap phase 7 documents. This probe used to get away
    // with omitting it only because the boot effect preserved whatever was
    // already in memory (`setQuestions(prev => …)`), so a question from an
    // earlier test leaked into this one; NC2 now reloads each account from its
    // own bucket, which is correct and exposed the gap.
    const chap = fieldByLabel(/Chapter Name/i) as HTMLInputElement | null;
    if (chap) fireEvent.change(chap, { target: { value: 'Laws of Motion' } });
    for (let i = 1; i <= 4; i++) {
      const o = fieldByLabel(new RegExp(`^Option ${i}$`)) as HTMLInputElement | null;
      if (o) fireEvent.change(o, { target: { value: 'opt' + i } });
    }
    await act(async () => { await new Promise((r) => setTimeout(r, 160)); });
    fireEvent.click(screen.getByRole('button', { name: /Publish to Question Bank/i }));
    await act(async () => { await new Promise((r) => setTimeout(r, 700)); });
    // Fail loudly rather than cascading: if the bank is still empty the five
    // downstream checks (picker, My Published Tests, storage, Preview, withdraw)
    // would all report phantoms blamed on the test flow instead of this step.
    if (!/Question Bank\s*[1-9]/.test((document.body.textContent || '').replace(/\s+/g, ' '))) {
      record({
        severity: 'critical', area: 'probe', view: 'teacher-create-question',
        title: 'PROBE SETUP FAILED: the question this test needs was not published',
        detail: 'Everything downstream in 3.2 depends on one question existing. The banner said: ' +
          ((document.body.textContent || '').replace(/\s+/g, ' ').match(/⚠[^A-Z]{0,120}/) || ['(none)'])[0],
      });
      return;
    }
    count('probe:3.2-question-published', 1);

    await goTo('teacher-create-test');
    auditLabelAssociation('teacher-create-test');

    // ---- submit with no title ----
    await submitPublish(/Publish Test to Test Series/i, 400);
    if (!/Enter a title|⚠/i.test((document.body.textContent || '').replace(/\s+/g, ' '))) {
      record({ severity: 'major', area: 'validation', view: 'teacher-create-test', title: 'Publishing a test with no title/questions gave no on-screen error', detail: 'Expected the "⚠️ Enter a title and select at least 1 question." banner.' });
    } else count('validation:test-empty', 1);

    // ---- duration/marks boxes cannot be cleared ----
    // Set once this phase actually types a non-zero Negative marks value, so the
    // m7 check downstream only fires on a paper the teacher asked to penalise.
    let auditNegativeMarksSet = false;
    const dur = fieldByLabel(/Duration/i) as HTMLInputElement | null;
    if (dur) {
      fireEvent.change(dur, { target: { value: '' } });
      await act(async () => { await new Promise((r) => setTimeout(r, 120)); });
      if (dur.value === '60') {
        record({ severity: 'major', area: 'unfillable-box', view: 'teacher-create-test', title: 'The "Duration (minutes)" box snaps back to 60 the moment you clear it', detail: 'onChange does `Number(e.target.value) || 60`, so you cannot select-all-and-retype: deleting the digits instantly restores 60. To set 45 the teacher has to fiddle with the spinner.', evidence: 'Number(e.target.value) || 60', expected: 'allow an empty box while typing', actual: 'forced back to 60' });
      }
      // FIX(M6/M7): clearing the box no longer snaps back to 60 (checked above),
      // and handleCreateTest() now validates the duration for real instead of
      // relying on the `min` attribute. Typing "1" must stay possible — the check
      // that matters is that PUBLISHING it is refused. That needs a full form
      // submit, and jsdom will not run implicit submission for a framer-motion
      // AnimatedButton, so the behavioural proof lives in
      // teacherFixVerification.test.tsx (M5/M6/M7/m7), which dispatches the
      // submit event on the owning form.
      fireEvent.change(dur, { target: { value: '1' } });
      await act(async () => { await new Promise((r) => setTimeout(r, 120)); });
      if (dur.value !== '1') {
        record({ severity: 'major', area: 'unfillable-box', view: 'teacher-create-test', title: 'M6 REGRESSION: the Duration box will not hold what you type', detail: `typed 1, the box shows "${dur.value}"`, expected: '1', actual: dur.value });
      } else count('m6:duration-holds-typed-value', 1);
      fireEvent.change(dur, { target: { value: '60' } });
    }
    // FIX(m7): there is a Negative marks control now, but this phase never used
    // it — so the "hardcodes negativeMarks=0" finding kept firing on a paper the
    // audit itself left at zero. Type a real value and let the stored paper be
    // judged against it.
    const negBox = fieldByLabel(/Negative marks/i) as HTMLInputElement | null;
    if (!negBox) {
      record({ severity: 'major', area: 'form', view: 'teacher-create-test', title: 'm7 REGRESSION: the Negative marks control is gone', detail: 'Labels present: ' + Array.from(document.querySelectorAll('main label')).map((l) => l.textContent?.trim()).filter(Boolean).join(' | '), expected: 'a "Negative marks" box', actual: 'not found' });
    } else {
      fireEvent.change(negBox, { target: { value: '1' } });
      await act(async () => { await new Promise((r) => setTimeout(r, 120)); });
      if (negBox.value !== '1') {
        record({ severity: 'major', area: 'unfillable-box', view: 'teacher-create-test', title: 'The Negative marks box does not hold what you type', detail: `typed 1, got "${negBox.value}"`, expected: '1', actual: negBox.value });
      } else {
        auditNegativeMarksSet = true;
        count('m7:negative-marks-entered', 1);
      }
    }
    const marks = fieldByLabel(/Total Marks/i) as HTMLInputElement | null;
    if (marks) {
      fireEvent.change(marks, { target: { value: '' } });
      await act(async () => { await new Promise((r) => setTimeout(r, 120)); });
      if (marks.value === '100') {
        record({ severity: 'major', area: 'unfillable-box', view: 'teacher-create-test', title: 'The "Total Marks" box snaps back to 100 the moment you clear it', detail: 'Same `Number(...) || 100` pattern — the box cannot be emptied to retype.', evidence: 'Number(e.target.value) || 100' });
      }
      fireEvent.change(marks, { target: { value: '500' } });
      await act(async () => { await new Promise((r) => setTimeout(r, 120)); });
    }

    // ---- title + pick a question ----
    const title = fieldByLabel(/Test Title/i) as HTMLInputElement | null;
    if (!title) record({ severity: 'critical', area: 'form', view: 'teacher-create-test', title: 'The "Test Title" box could not be found', detail: 'Labels: ' + Array.from(document.querySelectorAll('label')).map((l) => l.textContent?.trim()).join(' | ') });
    if (title) fireEvent.change(title, { target: { value: 'Audit Chapter Test 1' } });
    const boxes = Array.from(document.querySelectorAll('input[type=checkbox]'));
    count('test-picker:checkboxes', boxes.length);
    if (boxes.length === 0) {
      record({ severity: 'critical', area: 'crud-create', view: 'teacher-create-test', title: 'The question picker shows NO questions to choose from', detail: 'Even after publishing a question, the picker rendered zero checkboxes — a teacher cannot compose a test.', evidence: (document.body.textContent || '').replace(/\s+/g, ' ').slice(0, 300) });
    } else {
      fireEvent.click(boxes[0]);
      await act(async () => { await new Promise((r) => setTimeout(r, 250)); });
      if (!(boxes[0] as HTMLInputElement).checked) {
        record({ severity: 'critical', area: 'unfillable-box', view: 'teacher-create-test', title: 'Question-picker checkbox does not stay ticked when clicked', detail: 'toggleQuestionSelection did not change the checked state.' });
      } else count('crud:test-question-selected', 1);
      const selInfo = (document.body.textContent || '').match(/(\d+) question\(s\) selected/);
      if (selInfo && selInfo[1] === '0') record({ severity: 'major', area: 'crud-create', view: 'teacher-create-test', title: 'The "N question(s) selected" counter stayed at 0 after ticking a question', detail: 'Counter does not reflect the selection.' });
    }

    // FIX: this used fireEvent.click on the publish button. That button is a
    // framer-motion AnimatedButton (motion.button) and jsdom does not run
    // implicit form submission for it, so onSubmit never ran — every create-test
    // CRUD assertion downstream was measuring a form that had not been submitted
    // at all (which is why "no on-screen error" and "1-minute duration accepted"
    // both kept firing). In a browser type="submit" reaches the DOM node and
    // submits normally, so dispatch the submit event on the owning form instead.
    await submitPublish(/Publish Test to Test Series/i);
    const afterPublish = (document.body.textContent || '').replace(/\s+/g, ' ');
    if (!/published/i.test(afterPublish)) {
      record({ severity: 'critical', area: 'crud-create', view: 'teacher-create-test', title: 'Publishing the test showed no confirmation', detail: afterPublish.slice(0, 300) });
    } else count('crud:test-success-msg', 1);
    if (!/Audit Chapter Test 1/.test(afterPublish)) {
      record({ severity: 'critical', area: 'crud-create', view: 'teacher-create-test', title: 'The test just published does not appear under "My Published Tests"', detail: afterPublish.slice(0, 400) });
    } else count('crud:test-listed', 1);

    // ---- marks coherence ----
    const uid = JSON.parse(localStorage.getItem('sc_currentUser') || '{}').id;
    const testsRaw = localStorage.getItem(`sc_tests_${uid}`) || localStorage.getItem('sc_tests') || '[]';
    const tests = JSON.parse(testsRaw);
    const mine = (Array.isArray(tests) ? tests : []).filter((t: any) => /Audit Chapter Test 1/.test(t.title || ''));
    if (mine.length) {
      const t = mine[0];
      const computed = (t.questions?.length || 0) * (t.marksPerQuestion || 0);
      if (t.totalMarks && computed && t.totalMarks !== computed) {
        record({
          severity: 'major', area: 'data-integrity', view: 'teacher-create-test',
          title: `Published test says Total Marks = ${t.totalMarks} but its ${t.questions?.length} question(s) × ${t.marksPerQuestion} marks = ${computed}`,
          detail: 'The Total Marks box is free text and is never reconciled with the questions actually picked, so the paper\'s declared total is wrong. The score/percentage shown to students is computed from one of the two numbers.',
          evidence: JSON.stringify({ totalMarks: t.totalMarks, questions: t.questions?.length, marksPerQuestion: t.marksPerQuestion, computed }),
          expected: 'totalMarks derived from (or validated against) questions × marksPerQuestion',
          actual: `totalMarks=${t.totalMarks}`,
        });
      }
      // FIX(m7): there IS a Negative marks control now and the printed
      // instruction follows it. This loop walks EVERY test in the bank, which
      // includes the seeded fixtures — those legitimately carry negativeMarks=0,
      // so the old check kept firing on data the teacher never created. Only the
      // test this audit just published proves anything.
      const isNewlyPublished = t.title === 'Audit Chapter Test 1';
      // m7 only means something if the teacher actually ASKED for negative
      // marking — with the box left at its default 0, negativeMarks=0 and a "No
      // negative marking" instruction are both correct. `auditNegativeMarksSet`
      // is set below when this phase types a non-zero value.
      if (isNewlyPublished && auditNegativeMarksSet && t.negativeMarks === 0 && Array.isArray(t.instructions) && t.instructions.some((i: string) => /No negative marking/i.test(i))) {
        record({ severity: 'minor', area: 'data-integrity', view: 'teacher-create-test', title: 'm7 REGRESSION: the test just published ignored the Negative marks control', detail: 'The teacher set a value but the stored paper still says negativeMarks=0 with the hardcoded instruction.', evidence: JSON.stringify(t.instructions) });
      }
      if (t.marksPerQuestion === 4 && Number(marks?.value || 0) > 0) count('crud:test-marks-mismatch', t.totalMarks !== (t.questions?.length || 0) * 4 ? 1 : 0);
    } else {
      record({ severity: 'critical', area: 'crud-create', view: 'teacher-create-test', title: 'The published test was not written to storage', detail: testsRaw.slice(0, 300) });
    }

    // ---- Preview button ----
    const preview = Array.from(document.querySelectorAll('button')).find((b) => /^Preview$/.test((b.textContent || '').trim()));
    if (!preview) {
      record({ severity: 'major', area: 'crud-read', view: 'teacher-create-test', title: 'No "Preview" button on a published test', detail: 'A teacher cannot see their own paper as a student would.' });
    } else {
      const attemptsBefore = JSON.parse(localStorage.getItem(`sc_testAttempts_${uid}`) || localStorage.getItem('sc_testAttempts') || '[]').length;
      fireEvent.click(preview);
      await act(async () => { await new Promise((r) => setTimeout(r, 1200)); });
      const attemptsAfter = JSON.parse(localStorage.getItem(`sc_testAttempts_${uid}`) || localStorage.getItem('sc_testAttempts') || '[]').length;
      count('crud:preview-clicked', 1);
      if (attemptsAfter > attemptsBefore) {
        record({ severity: 'major', area: 'data-integrity', view: 'cbt-preview', title: 'Pressing "Preview" on your own test creates a REAL test attempt', detail: `Attempts went ${attemptsBefore} → ${attemptsAfter}. A teacher previewing a paper pollutes the attempt history/analytics that students and institutions read.`, expected: 'a preview that records nothing', actual: 'an attempt row was written' });
      }
      // come back
      await goTo('teacher-create-test');
    }

    // ---- Withdraw (delete) with Confirm/Cancel ----
    const del = Array.from(document.querySelectorAll('button')).find((b) => /^Delete$/.test((b.textContent || '').trim()));
    if (!del) {
      record({ severity: 'major', area: 'crud-delete', view: 'teacher-create-test', title: 'No "Delete"/withdraw control on a test the teacher authored', detail: 'The author cannot remove their own published test.' });
    } else {
      fireEvent.click(del);
      await act(async () => { await new Promise((r) => setTimeout(r, 250)); });
      const confirm = Array.from(document.querySelectorAll('button')).find((b) => /^Confirm$/.test((b.textContent || '').trim()));
      const cancel = Array.from(document.querySelectorAll('button')).find((b) => /^Cancel$/.test((b.textContent || '').trim()));
      if (!confirm || !cancel) {
        record({ severity: 'major', area: 'crud-delete', view: 'teacher-create-test', title: 'Withdrawing a test does not offer a proper Confirm/Cancel pair', detail: `Confirm found: ${!!confirm}, Cancel found: ${!!cancel}` });
      } else {
        fireEvent.click(cancel);
        await act(async () => { await new Promise((r) => setTimeout(r, 250)); });
        if (!/Audit Chapter Test 1/.test((document.body.textContent || ''))) {
          record({ severity: 'critical', area: 'crud-delete', view: 'teacher-create-test', title: 'Pressing "Cancel" still removed the test', detail: 'Cancel must be a no-op.' });
        } else count('crud:cancel-works', 1);
        const del2 = Array.from(document.querySelectorAll('button')).find((b) => /^Delete$/.test((b.textContent || '').trim()));
        if (del2) {
          fireEvent.click(del2);
          await act(async () => { await new Promise((r) => setTimeout(r, 200)); });
          const c2 = Array.from(document.querySelectorAll('button')).find((b) => /^Confirm$/.test((b.textContent || '').trim()));
          if (c2) { fireEvent.click(c2); await act(async () => { await new Promise((r) => setTimeout(r, 600)); }); }
          const stillThere = /Audit Chapter Test 1/.test((document.body.textContent || '').replace(/\s+/g, ' '));
          if (stillThere) record({ severity: 'critical', area: 'crud-delete', view: 'teacher-create-test', title: 'Confirming the withdrawal did NOT remove the test', detail: 'The test is still listed after Delete → Confirm.' });
          else count('crud:test-deleted', 1);
          if (!/withdrawn/i.test((document.body.textContent || '').replace(/\s+/g, ' '))) {
            record({ severity: 'minor', area: 'crud-delete', view: 'teacher-create-test', title: 'No confirmation message after withdrawing a test', detail: 'The row just disappears with no feedback.' });
          }
        }
      }
    }
    expect(true).toBe(true);
  }, 600000);

  it('3.3 Content Marketplace — add resource, silent validation failure, remove without confirm', async () => {
    await asTeacher('Mathematics');
    viewRef.current = 'teacher-marketplace';
    await goTo('teacher-marketplace');
    auditLabelAssociation('teacher-marketplace');

    const addBtn = Array.from(document.querySelectorAll('button')).find((b) => /\+ Add New Resource/i.test(b.textContent || ''));
    if (!addBtn) { record({ severity: 'critical', area: 'crud-create', view: 'teacher-marketplace', title: 'No "+ Add New Resource" button in the Content Marketplace', detail: 'A teacher cannot list anything.' }); return; }
    fireEvent.click(addBtn);
    await act(async () => { await new Promise((r) => setTimeout(r, 350)); });
    const titleBox = fieldByLabel(/Resource Title/i) as HTMLInputElement | null;
    if (!titleBox) { record({ severity: 'critical', area: 'crud-create', view: 'teacher-marketplace', title: 'The Add Resource form did not open (no "Resource Title" box)', detail: (document.body.textContent || '').replace(/\s+/g, ' ').slice(0, 300) }); return; }
    count('marketplace:form-opened', 1);

    // ---- invalid URL must produce a VISIBLE error ----
    fireEvent.change(titleBox, { target: { value: 'Audit Formula Sheet' } });
    const urlBox = fieldByLabel(/link URL|File \/ link/i) as HTMLInputElement | null;
    if (urlBox) fireEvent.change(urlBox, { target: { value: 'javascript:alert(1)' } });
    await act(async () => { await new Promise((r) => setTimeout(r, 150)); });
    const beforeBad = domFingerprint();
    fireEvent.click(screen.getByRole('button', { name: /Publish Resource/i }));
    await act(async () => { await new Promise((r) => setTimeout(r, 600)); });
    const afterBadText = (document.body.textContent || '').replace(/\s+/g, ' ');
    const formStillOpen = !!fieldByLabel(/Resource Title/i);
    if (!/must start with http|only web links|invalid/i.test(afterBadText)) {
      record({
        severity: 'critical', area: 'silent-failure', view: 'teacher-marketplace',
        title: 'An invalid resource link is rejected with NO message at all — the Publish button looks dead',
        detail: `handleAddResource calls setSavedMsg(check.message), but savedMsg is only rendered inside the "create-question" tab. On the marketplace tab the teacher sees nothing: the form stays open (or silently does nothing) with no explanation. formStillOpen=${formStillOpen}`,
        evidence: 'src/components/dashboard/TeacherDashboard.tsx — `{savedMsg && …}` block lives only under `activeTab === "create-question"`',
        expected: 'A visible "The link must start with http:// or https://" error on the marketplace tab',
        actual: 'no error rendered anywhere',
      });
    } else count('marketplace:url-validation-visible', 1);
    void beforeBad;

    // ---- valid publish ----
    if (urlBox) fireEvent.change(urlBox, { target: { value: 'https://example.com/notes.pdf' } });
    const priceBox = fieldByLabel(/^Price$/i) as HTMLInputElement | null;
    if (priceBox) {
      fireEvent.change(priceBox, { target: { value: 'abc' } });
      await act(async () => { await new Promise((r) => setTimeout(r, 120)); });
      fireEvent.click(screen.getByRole('button', { name: /Publish Resource/i }));
      await act(async () => { await new Promise((r) => setTimeout(r, 600)); });
      const uid = JSON.parse(localStorage.getItem('sc_currentUser') || '{}').id;
      const items = JSON.parse(localStorage.getItem(`sc_marketplaceItems_${uid}`) || localStorage.getItem('sc_marketplaceItems') || '[]');
      const bad = (Array.isArray(items) ? items : []).find((i: any) => /Audit Formula Sheet/.test(i.title || ''));
      if (bad) {
        record({ severity: 'major', area: 'validation', view: 'teacher-marketplace', title: `Price "abc" was accepted and saved as "${bad.price}"`, detail: 'Price is a free-text box with no currency/number validation, so nonsense prices reach students.', evidence: JSON.stringify(bad).slice(0, 250) });
      }
      // FIX: this "cleaned it out" by typing the literal string 'Free' — which is
      // exactly the value parsePrice() rejects by design (it returns -1), and the
      // very default that made Publish silently dead in the first place (C4). So
      // the next step's "valid publish" was publishing an INVALID price and then
      // reporting the (correct) refusal as "a valid resource was not listed",
      // which in turn hid the Remove control (it only renders on your own
      // listings). Empty is the supported way to say free.
      if (priceBox) fireEvent.change(priceBox, { target: { value: '' } });
    }

    const fpBefore = domFingerprint();
    fireEvent.click(screen.getByRole('button', { name: /Publish Resource/i }));
    await act(async () => { await new Promise((r) => setTimeout(r, 800)); });
    const afterGood = (document.body.textContent || '').replace(/\s+/g, ' ');
    if (!/Audit Formula Sheet/.test(afterGood)) {
      record({ severity: 'critical', area: 'crud-create', view: 'teacher-marketplace', title: 'A valid resource was not listed after pressing Publish Resource', detail: afterGood.slice(0, 400) });
    } else {
      count('crud:resource-created', 1);
      if (!/published|added|success|✅/i.test(afterGood)) {
        record({ severity: 'minor', area: 'feedback', view: 'teacher-marketplace', title: 'Publishing a resource gives NO success message', detail: 'The form just closes. handleAddResource sets no confirmation text.', expected: 'a "Resource published" toast/banner', actual: 'silent' });
      }
    }
    void fpBefore;

    // ---- Remove without confirmation ----
    const remove = Array.from(document.querySelectorAll('button')).find((b) => /^Remove$/.test((b.textContent || '').trim()));
    if (!remove) {
      record({ severity: 'major', area: 'crud-delete', view: 'teacher-marketplace', title: 'No "Remove" control on the teacher’s own listing', detail: 'The author cannot unlist their resource.' });
    } else {
      const fp = domFingerprint();
      fireEvent.click(remove);
      await act(async () => { await new Promise((r) => setTimeout(r, 500)); });
      const gone = !/Audit Formula Sheet/.test((document.body.textContent || '').replace(/\s+/g, ' '));
      if (gone) {
        record({ severity: 'major', area: 'destructive-no-confirm', view: 'teacher-marketplace', title: '"Remove" deletes the listing on a single click — no confirmation', detail: 'Withdrawing a test asks Confirm/Cancel; unlisting a paid resource (which students may already have bought/downloaded) does not. One misclick destroys it.', evidence: 'onClick={() => removeMarketplaceItem(item.id)}', expected: 'a Confirm step like the test-withdrawal flow', actual: 'immediate permanent removal' });
        count('crud:resource-removed-noconfirm', 1);
      } else if (fp === domFingerprint()) {
        record({ severity: 'critical', area: 'crud-delete', view: 'teacher-marketplace', title: 'The "Remove" button did nothing', detail: 'Listing still present and the DOM did not change.' });
      }
    }

    // ---- fake stats on the cards ----
    // FIX(m8): the banner used to hardcode "New ★" and "0 Verified Student
    // Reviews". It now derives both from myReviewCount / myAvgRating, so a
    // brand-new teacher legitimately reads "New" and "0 Verified Student
    // Reviews" — that is honest data, not the hardcoded string. The old
    // heuristic (both substrings present) cannot tell the two apart, so it kept
    // firing on a correct zero. Check the SOURCE contract instead: the strings
    // must be interpolated, not literal.
    const dashSrc = readFileSync(path.resolve(__dirname, '../../components/dashboard/TeacherDashboard.tsx'), 'utf8');
    if (/">0 Verified Student Reviews<|>New ★</.test(dashSrc) || /\{0\} Verified/.test(dashSrc)) {
      record({ severity: 'minor', area: 'hardcoded-data', view: 'teacher-portal', title: 'm8 REGRESSION: the faculty banner hardcodes its rating block again', detail: 'The banner must derive from myReviewCount / myAvgRating, not print literal strings.', evidence: (dashSrc.match(/.{0,80}Verified Student Review.{0,40}/) || [''])[0] });
    } else if (!/\{myReviewCount\} Verified Student Review/.test(dashSrc)) {
      record({ severity: 'minor', area: 'hardcoded-data', view: 'teacher-portal', title: 'm8 REGRESSION: the review count is no longer interpolated', detail: 'Expected `{myReviewCount} Verified Student Review{s}` in the faculty banner.' });
    } else count('m8:banner-derived-from-real-count', 1);
    expect(true).toBe(true);
  }, 600000);

  it('3.4 Batches tab — the two action buttons actually do something', async () => {
    await asTeacher('Physics');
    viewRef.current = 'teacher-batches';
    await goTo('teacher-batches');
    const text = (document.body.textContent || '').replace(/\s+/g, ' ');
    if (/No batches assigned yet/i.test(text)) {
      // The old note here claimed the sidebar badge counts `channels` while the
      // page counts `institution.batches`, so the two could disagree. That was
      // fixed by m9 (Sidebar now counts `institution.batches`, the same array
      // this page renders) — the note was stale, so it is gone.
      //
      // What is left to check is whether the empty state is a DEAD END: an
      // independent teacher cannot self-assign a batch (that portal is
      // role-gated to institution admins), so the panel owes them a next step.
      const cta = Array.from(document.querySelectorAll('main button')).find((b) =>
        /Message a student or parent by ID/i.test((b.textContent || '').replace(/\s+/g, ' '))
      );
      count('batches:empty-state-has-action', cta ? 1 : 0);
      if (!cta) {
        record({ severity: 'info', area: 'empty-state', view: 'teacher-batches', title: 'An independent teacher sees "No batches assigned yet" with nothing to do next', detail: 'Honest, but batches can only be assigned by an institution admin, so a teacher without one is left with no action at all on this screen.', evidence: text.slice(0, 200) });
      }
    }
    const roster = Array.from(document.querySelectorAll('button')).find((b) => /^Student Roster$/.test((b.textContent || '').trim()));
    if (roster) {
      const fp = domFingerprint();
      fireEvent.click(roster);
      await act(async () => { await new Promise((r) => setTimeout(r, 500)); });
      if (fp === domFingerprint()) {
        record({
          severity: 'major', area: 'no-op-button', view: 'teacher-batches',
          title: 'The "Student Roster" button does nothing',
          detail: 'Its handler is `setCurrentView("teacher-batches")` — but the button only exists ON the batches screen, so it navigates to the page you are already on. Nothing happens, no roster opens.',
          evidence: 'onClick={() => setCurrentView(\'teacher-batches\')}',
          location: 'src/components/dashboard/TeacherDashboard.tsx — batch card actions',
          expected: 'open the roster for THAT batch (students, attendance, scores)',
          actual: 'no-op',
        });
      }
    }
    const drill = Array.from(document.querySelectorAll('button')).find((b) => /Assign Practice Drill/i.test(b.textContent || ''));
    if (drill) {
      fireEvent.click(drill);
      await act(async () => { await new Promise((r) => setTimeout(r, 500)); });
      const t2 = (document.body.textContent || '').replace(/\s+/g, ' ');
      if (!/Compose a Test from the Question Bank/i.test(t2)) {
        record({ severity: 'major', area: 'navigation', view: 'teacher-batches', title: '"Assign Practice Drill" did not take the teacher to the Compose Test tab', detail: t2.slice(0, 250) });
      } else {
        count('batches:drill-navigates', 1);
        const titleBox = fieldByLabel(/Test Title/i) as HTMLInputElement | null;
        if (titleBox && !/Practice Drill/.test(titleBox.value)) {
          record({ severity: 'minor', area: 'form-logic', view: 'teacher-create-test', title: '"Assign Practice Drill" did not pre-fill the test title with the batch name', detail: `Title box shows "${titleBox.value}"`, expected: '"<Batch> — Practice Drill"', actual: titleBox.value });
        }
      }
    }
    expect(true).toBe(true);
  }, 400000);

  it('3.5 Doubt queue — empty state, and replying opens the right thread', async () => {
    await asTeacher('Physics');
    viewRef.current = 'teacher-doubts';
    await goTo('teacher-doubts');
    const text = (document.body.textContent || '').replace(/\s+/g, ' ');
    if (/No open doubts/i.test(text)) {
      count('doubts:empty-state-honest', 1);
      if (!/When a student sends you a doubt/i.test(text)) {
        record({ severity: 'minor', area: 'empty-state', view: 'teacher-doubts', title: 'The empty doubt queue does not tell the teacher how doubts arrive', detail: text.slice(0, 250) });
      }
    }
    const reply = Array.from(document.querySelectorAll('button')).find((b) => /Reply/i.test(b.textContent || ''));
    if (reply) {
      fireEvent.click(reply);
      await act(async () => { await new Promise((r) => setTimeout(r, 700)); });
      const v = new URLSearchParams(window.location.search).get('view');
      if (v !== 'doubt-chat') record({ severity: 'major', area: 'navigation', view: 'teacher-doubts', title: `"Reply in Doubt Chat" did not open the chat (still on ?view=${v})`, detail: 'setActiveChannelId + setCurrentView("doubt-chat") did not take effect.' });
      else count('doubts:reply-navigates', 1);
    }
    // A teacher with no doubts has NO way to start one — is that stated?
    if (!reply) count('doubts:no-threads', 1);
    expect(true).toBe(true);
  }, 400000);

  it('3.6 Chat as a teacher — can the teacher actually type and send?', async () => {
    await asTeacher('Physics');
    viewRef.current = 'doubt-chat';
    await goTo('doubt-chat');
    auditLabelAssociation('doubt-chat');
    const inv = inventory('doubt-chat');
    const composers = inv.filter((c) => (c.kind === 'textarea' || (c.kind === 'input' && c.type !== 'hidden')) && c.visible);
    count('chat:composer-fields', composers.length);
    for (const c of composers) {
      if (!c.wired) {
        record({ severity: 'critical', area: 'unfillable-box', view: 'doubt-chat', title: `The chat composer box cannot be typed into (${c.notes.join('; ') || c.wiring})`, detail: `${c.kind} placeholder="${c.placeholder}"`, evidence: c.selector });
      }
    }
    // FIX: this read `aria-label || textContent` only, so an icon-only Send
    // button named via `title` looked absent — the same blind spot that hid the
    // "Add Student" control below. Resolve the accessible name the way an AT
    // would: aria-label, then aria-labelledby, then text, then title.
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
    const sendBtn = Array.from(document.querySelectorAll('button')).find((b) =>
      /Send|➤|↑/i.test(accName(b))
    );
    if (!sendBtn) {
      // The composer (and therefore Send) only renders once a conversation is
      // OPEN — with zero threads there is nothing to send to, which is correct.
      // What must not happen is a dead end: the empty state has to offer a way
      // in. M15 added those, so check for them before calling this a defect.
      const empty = (document.querySelector('main')?.textContent || '').replace(/\s+/g, ' ');
      const offersWayIn = /Add a Student by Unique ID|Message a Parent|Select a Conversation/i.test(empty);
      const noThreadOpen = /Select a Conversation|No chats found/i.test(empty);
      if (noThreadOpen && offersWayIn) {
        count('chat:no-composer-until-thread-open-but-way-in-offered', 1);
      } else {
        record({ severity: 'major', area: 'chat', view: 'doubt-chat', title: 'No Send control and no way to open a conversation', detail: `noThreadOpen=${noThreadOpen} offersWayIn=${offersWayIn}. Either a thread was open and the composer/Send was missing, or the empty state is a dead end.`, evidence: empty.slice(0, 300) });
      }
    } else if ((sendBtn as HTMLButtonElement).disabled) {
      count('chat:send-disabled-empty', 1);
    } else {
      const fp = domFingerprint();
      fireEvent.click(sendBtn);
      await act(async () => { await new Promise((r) => setTimeout(r, 400)); });
      if (fp === domFingerprint()) {
        record({ severity: 'minor', area: 'chat', view: 'doubt-chat', title: 'Pressing Send with an empty composer gives no feedback', detail: 'No "type a message first" hint.' });
      }
    }
    // FIX: the regex listed every OTHER role's add button but not the teacher's
    // own — "Add Student", which is what M15 added and which is icon-only, so it
    // carries an aria-label rather than text. The detector therefore kept
    // reporting "a teacher has no way to START a conversation" on the very screen
    // whose dead end it was written to catch.
    const addTeacher = Array.from(document.querySelectorAll('button')).find((b) =>
      /Add Student|Add Teacher|Add Parent|New Chat|Start/i.test(accName(b))
    );
    count('chat:start-conversation-cta', addTeacher ? 1 : 0);
    if (!addTeacher) {
      record({ severity: 'major', area: 'chat', view: 'doubt-chat', title: 'A teacher has no way to START a conversation', detail: 'With zero threads the chat screen offers no "Add student / New chat" action, so the Doubt Queue can never fill up from the teacher side.', evidence: (document.body.textContent || '').replace(/\s+/g, ' ').slice(0, 400) });
    }
    expect(true).toBe(true);
  }, 400000);

  it('3.7 AI Tools as a teacher — derived Subject/Level selects are not empty', async () => {
    await asTeacher('Physics');
    viewRef.current = 'ai-tools';
    await goTo('ai-tools');
    auditLabelAssociation('ai-tools');
    const selects = Array.from(document.querySelectorAll('select'));
    count('ai-tools:selects', selects.length);
    for (const s of selects) {
      const opts = s.querySelectorAll('option').length;
      const nm = (s.getAttribute('aria-label') || s.closest('label')?.textContent?.trim() || document.querySelector(`label[for="${s.id}"]`)?.textContent?.trim() || s.previousElementSibling?.textContent?.trim() || 'select').slice(0, 40);
      if (opts === 0) {
        record({ severity: 'critical', area: 'empty-dropdown', view: 'ai-tools', title: `AI Tools dropdown "${nm}" has ZERO options for a teacher`, detail: 'Subject/Level are derived from the student profile (subjects, standardClass, targetExam). A teacher profile has no standardClass, so the derived list can come out empty and the tool cannot be used.', evidence: `${opts} options`, location: 'src/lib/studyToolOptions.ts + AIStudyTools' });
      } else if (opts === 1) {
        record({ severity: 'minor', area: 'single-option-dropdown', view: 'ai-tools', title: `AI Tools dropdown "${nm}" offers only 1 choice for a teacher`, detail: `options: ${Array.from(s.querySelectorAll('option')).map((o) => o.textContent?.trim()).join(', ')}` });
      }
    }
    // FIX: this located the box by placeholder/aria-label only. The AI Tools
    // prompt field has a real <label htmlFor="ai-study-topic">Topic / Question</label>
    // and a per-tool dynamic placeholder ("e.g. …"), so the regex missed it and
    // reported "no topic input box" while the box was on screen. Resolve it the
    // way a screen reader would: label first, then id, then the old heuristic.
    const topic =
      (document.getElementById('ai-study-topic') as HTMLTextAreaElement | null) ||
      (() => {
        const lbl = Array.from(document.querySelectorAll('label')).find((l) =>
          /topic|question/i.test((l.textContent || '').trim())
        );
        const forId = lbl?.getAttribute('for');
        return (forId ? (document.getElementById(forId) as HTMLElement | null) : null);
      })() ||
      Array.from(document.querySelectorAll('textarea,input[type=text]')).find((t) =>
        /topic|subject|chapter/i.test((t.getAttribute('placeholder') || '') + (t.getAttribute('aria-label') || ''))
      );
    if (topic) {
      fireEvent.change(topic, { target: { value: 'Rotational motion' } });
      await act(async () => { await new Promise((r) => setTimeout(r, 200)); });
      if ((topic as HTMLInputElement).value !== 'Rotational motion') {
        record({ severity: 'critical', area: 'unfillable-box', view: 'ai-tools', title: 'The AI Tools topic box will not take text', detail: `typed value not retained: "${(topic as HTMLInputElement).value}"` });
      } else count('ai-tools:topic-fillable', 1);
    } else {
      record({ severity: 'major', area: 'ai-tools', view: 'ai-tools', title: 'No topic input box found on AI Tools for a teacher', detail: 'The tool picker rendered but the free-text topic field did not.', evidence: (document.body.textContent || '').replace(/\s+/g, ' ').slice(0, 300) });
    }
    expect(true).toBe(true);
  }, 400000);

  it('3.8 Forum & Study Groups — a teacher can create, and forms are fillable', async () => {
    await asTeacher('Physics');
    for (const view of ['forum', 'study-groups'] as AppView[]) {
      viewRef.current = view;
      await goTo(view);
      auditLabelAssociation(view);
      const main = document.querySelector('main') || document.body;
      const inv = inventory(view, main);
      // SCOPE TO <main>: the sidebar also contains "+ Add Question / PYQ" and
      // "+ Compose Test", which an unscoped search matches first — that made an
      // earlier run report TeacherDashboard's Year box as a Forum field.
      const mainButtons = Array.from(main.querySelectorAll('button'));
      const createBtn = mainButtons.find((b) => /Create|New |\+ |Start|Ask|Post/i.test((b.textContent || b.getAttribute('aria-label') || '').trim()));
      count(`${view}:main-buttons`, mainButtons.length);
      if (mainButtons.length === 0) {
        record({ severity: 'critical', area: 'blank-screen', view, title: `${view} renders an EMPTY main area for a teacher — no buttons, no content`, detail: `main text: "${(main.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 250)}"`, expected: 'the screen\'s real UI', actual: 'blank' });
        continue;
      }
      if (!createBtn) {
        record({ severity: 'major', area: 'crud-create', view, title: `No create/new action on ${view} for a teacher`, detail: `main buttons: ${mainButtons.map((b) => (b.textContent || '').trim()).filter(Boolean).slice(0, 25).join(' | ')}` });
        continue;
      }
      fireEvent.click(createBtn);
      await act(async () => { await new Promise((r) => setTimeout(r, 700)); });
      const dialogFields = Array.from(document.querySelectorAll('[role="dialog"] input,[role="dialog"] textarea,[role="dialog"] select'));
      const pageFields = Array.from(main.querySelectorAll('input,textarea,select')).filter((f) => !f.closest('[role="dialog"]'));
      const fields = dialogFields.length ? dialogFields : pageFields;
      count(`${view}:fields-after-create`, fields.length);
      count(`${view}:create-label`, 1);
      if (fields.length === 0) {
        record({ severity: 'critical', area: 'unfillable-box', view, title: `Pressing "${(createBtn.textContent || '').trim().slice(0, 30)}" opened a form with NO input boxes`, detail: 'Nothing can be typed, so nothing can be created.', evidence: (document.body.textContent || '').replace(/\s+/g, ' ').slice(0, 300) });
      }
      for (const f of fields) {
        void inv;
        const el = f as HTMLInputElement;
        // jsdom forbids setting a filename programmatically — the file picker is
        // driven by a real button click, so only report on it, never type into it.
        if (el.type === 'file') {
          if (el.readOnly || el.disabled) record({ severity: 'major', area: 'unfillable-box', view, title: `A file picker in the ${view} create form is ${el.disabled ? 'disabled' : 'read-only'}`, detail: el.outerHTML.slice(0, 160) });
          continue;
        }
        if (el.readOnly || el.disabled) {
          record({ severity: 'major', area: 'unfillable-box', view, title: `A field in the ${view} create form is ${el.disabled ? 'disabled' : 'read-only'}`, detail: `placeholder="${el.placeholder}" name="${el.name}"`, evidence: el.outerHTML.slice(0, 160) });
          continue;
        }
        const probe = el.tagName === 'SELECT' ? (el.querySelector('option')?.getAttribute('value') || '') : 'Audit text 123';
        fireEvent.change(el, { target: { value: probe } });
        await act(async () => { await new Promise((r) => setTimeout(r, 60)); });
        // FIX: this compared the typed probe to the box value byte-for-byte, so
        // any field that legitimately NORMALIZES input looked "unfillable". The
        // study-groups join-code box is `maxLength={6}` + `.toUpperCase()` (its own
        // help text says "Codes are 6 characters"), so typing "Audit text 123"
        // correctly lands as "AUDIT ". Accept the value when the box holds a
        // normalization of the probe; a truly dead box (controlled, no onChange)
        // still holds "" and fails.
        const norm = (v: string) => v.toUpperCase().replace(/[^A-Z0-9]/g, '');
        const accepted = el.value.length > 0 && norm(probe).startsWith(norm(el.value));
        if (el.tagName !== 'SELECT' && !accepted) {
          record({ severity: 'critical', area: 'unfillable-box', view, title: `Box "${el.placeholder || el.name || el.id || el.tagName}" on ${view} will not accept typed text`, detail: `typed "${probe}", the box still shows "${el.value}" — the value prop is controlled with no onChange, so keystrokes are discarded.`, evidence: el.outerHTML.slice(0, 200), expected: 'typed text appears', actual: el.value || '(empty)' });
        }
      }
      fireEvent.keyDown(window, { key: 'Escape' });
      await act(async () => { await new Promise((r) => setTimeout(r, 200)); });
    }
    expect(true).toBe(true);
  }, 500000);
});
