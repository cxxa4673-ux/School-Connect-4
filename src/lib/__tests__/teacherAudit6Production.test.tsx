/**
 * @vitest-environment jsdom
 *
 * TEACHER ACCOUNT — FULL AUDIT, PHASE 6: PRODUCTION-MODE content audit.
 *
 * Every other phase runs in a dev build, where `isDevPanelEnabled()` is true and
 * the app deliberately shows owner/deployer detail. This phase closes that gate
 * so the screens are captured exactly as a real teacher on the live site sees
 * them, then reads the full text of every teacher screen looking for:
 *
 *   • developer / vendor / deployment copy that escaped the gate
 *   • `undefined`, `NaN`, `[object Object]`, raw error strings
 *   • data that belongs to another role or to nobody
 *   • screens that are blank or stuck on a spinner
 *   • dropdowns with no choices
 *
 * Navigation is by URL (?view=…) because back-to-back sidebar clicks in jsdom
 * can leave AnimatePresence mid-exit; that separate symptom is recorded in
 * phase 7 with an explicit "needs a real browser" caveat.
 */
import { describe, it, expect, vi, beforeAll, beforeEach, afterEach } from 'vitest';
import { screen, fireEvent, waitFor, act, cleanup } from '@testing-library/react';

vi.mock('../../services/analytics', () => ({ trackEvent: vi.fn(), initAnalytics: vi.fn() }));
vi.stubEnv('VITE_SUPABASE_URL', '');
vi.stubEnv('VITE_SUPABASE_ANON_KEY', '');
// PRODUCTION: the dev/owner panel is CLOSED for every screen in this phase.
vi.mock('../../lib/devPanel', () => ({
  isDevPanelEnabled: () => false,
  devPanelKey: () => '',
  enableDevPanel: () => {},
  disableDevPanel: () => {},
  resetDevPanelCache: () => {},
  syncDevPanelFromUrl: () => {},
}));

import { record, count } from './auditRecorder';
import { inventory, startConsoleCapture, type CapturedError } from './auditInventory';
import { boot, signupConfirmed, cleanPdfArtifacts, waitForViewSettled } from './sweepUtils';
import type { AppView } from '../../context/AppContext';

const EMAIL = 'audit.teacher6@example.com';
const NAME = 'Rahul Faculty';
const errors: CapturedError[] = [];
const viewRef = { current: 'prod' };
const actionRef = { current: 'boot' };
let stopCapture = () => {};

beforeAll(() => { stopCapture = startConsoleCapture(errors, viewRef, actionRef); });
beforeEach(() => {
  localStorage.clear(); sessionStorage.clear();
  window.history.replaceState({}, '', '/');
  cleanPdfArtifacts(); errors.length = 0;
});
afterEach(() => { cleanup(); vi.clearAllMocks(); cleanPdfArtifacts(); });

async function goTo(view: AppView, settle = 2500) {
  await act(async () => {
    window.history.pushState({}, '', `/?view=${view}`);
    window.dispatchEvent(new PopStateEvent('popstate'));
    await new Promise((r) => setTimeout(r, 400));
  });
  // FIX: replaced the fixed `settle` sleep with waitForViewSettled() — a lazy
  // chunk can take longer than any constant we pick, and inspecting the spinner
  // instead of the view produced phantom "control is missing" findings.
  await waitForViewSettled();
  if (settle) {
    await act(async () => { await new Promise((r) => setTimeout(r, settle)); });
  }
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
  if (sel) fireEvent.change(sel, { target: { value: subject } });
  fireEvent.change(screen.getByLabelText('Qualifications'), { target: { value: 'M.Sc ' + subject + ', B.Ed' } });
  fireEvent.change(screen.getByLabelText('Experience'), { target: { value: '6 years teaching ' + subject } });
  fireEvent.click(screen.getByRole('button', { name: /Next/ }));
  fireEvent.click(await screen.findByRole('button', { name: /Continue to/i }, { timeout: 20000 }));
  await waitFor(() => expect(document.body.textContent).toMatch(/Faculty Dashboard|Faculty Overview|My Batches|Faculty & Content Creator Portal|Compose Test/i), { timeout: 60000 });
  await act(async () => { await new Promise((r) => setTimeout(r, 800)); });
}

/** Copy that must never reach an end user, even with the dev gate closed.
 *  Deliberately wider than the repo's own devTextHidden MARKERS, which omit the
 *  AI vendors entirely. */
const PROD_LEAK: Array<[string, RegExp]> = [
  ['vendor / model name', /\b(free\.ai|qwen7b|qwen|NVIDIA|build\.nvidia\.com|Gemini|Supabase|Firebase|Brevo|Twilio|Vercel|PostgREST|reCAPTCHA)\b/i],
  ['env / config talk', /(\.env\b|env var|environment variable|API key|apikey|service[ _-]role|anon key|server restart|redeploy|npm run|localhost|127\.0\.0\.1)/i],
  ['internal plumbing', /(\/api\/[a-z0-9_\-/]+|storage mode|LOCAL mode|Supabase mode|raw verdict|demo inbox|demo mode|demo account|redirect_uri|callback URL|client secret)/i],
  // NOTE: ordinary Hinglish product copy ("Generate dabao", "topic likho") is
  // NOT dev text and must not be flagged. Only owner/deployer phrasing is.
  ['dev-facing owner copy', /(key server par|surakshit hai|browser me kabhi nahi jati|\.env me set karke|server restart karna|admin ko|API key)/i],
];

const RAW_VALUES = /(undefined|NaN|\[object Object\]|null,|,null|Infinity)/;

function auditScreenText(view: string, text: string) {
  for (const [label, re] of PROD_LEAK) {
    const m = text.match(re);
    if (m) {
      const at = m.index || 0;
      record({
        severity: label === 'vendor / model name' || label === 'dev-facing Hinglish' ? 'major' : 'critical',
        area: 'dev-text-leak', view,
        title: `${view} shows end users ${label}: "${m[0]}"`,
        detail: `With the dev panel CLOSED (production behaviour) this copy still renders. Context: "…${text.slice(Math.max(0, at - 110), at + 170).trim()}…"`,
        evidence: m[0],
        expected: 'user-facing product copy only; owner/deployer detail behind isDevPanelEnabled()',
        actual: text.slice(Math.max(0, at - 60), at + 120).trim(),
      });
    }
  }
  const raw = text.match(RAW_VALUES);
  if (raw) {
    const at = raw.index || 0;
    record({ severity: 'major', area: 'raw-value', view, title: `${view} renders a raw "${raw[0]}"`, detail: `Context: "…${text.slice(Math.max(0, at - 110), at + 150).trim()}…"`, evidence: raw[0], expected: 'a real value or an honest empty state', actual: raw[0] });
  }
}

const TEACHER_VIEWS: AppView[] = ['teacher-portal', 'teacher-batches', 'teacher-doubts', 'teacher-create-question',
  'teacher-create-test', 'teacher-marketplace', 'doubt-chat', 'syllabus', 'study-groups', 'forum', 'ai-tools'];

describe('Teacher account — Phase 6: production-mode content of every teacher screen', () => {
  it('6.1 no screen is blank, stuck, or leaking dev/vendor copy', async () => {
    await asTeacher('Physics');
    for (const view of TEACHER_VIEWS) {
      viewRef.current = view;
      errors.length = 0;
      await goTo(view);
      const main = document.querySelector('main');
      const text = (main?.textContent || '').replace(/\s+/g, ' ').trim();
      count(`prod:visited:${view}`, 1);

      if (!main || text.length === 0) {
        record({ severity: 'critical', area: 'blank-screen', view, title: `${view} renders a COMPLETELY BLANK main area`, detail: 'Nothing at all is shown to the teacher.', evidence: `main text length = ${text.length}` });
        continue;
      }
      if (main.querySelector('.animate-spin') && text.length < 40) {
        record({ severity: 'critical', area: 'stuck-spinner', view, title: `${view} is stuck on the loading spinner`, detail: `After 2.5s the only content is the spinner. Text: "${text}"`, evidence: text });
        continue;
      }
      if (/Something went wrong/i.test(text)) {
        record({ severity: 'critical', area: 'crash', view, title: `${view} hits the error boundary`, detail: text.slice(0, 300) });
        continue;
      }
      auditScreenText(view, text);
      // whole-document pass too (navbar, sidebar, overlays)
      auditScreenText(`${view}:chrome`, (document.body.textContent || '').replace(/\s+/g, ' '));

      for (const e of errors.filter((x) => x.level === 'error')) {
        if (/not wrapped in act|The current testing environment|Not implemented|Could not parse CSS/i.test(e.message)) continue;
        record({ severity: 'major', area: 'console-error', view, title: `Console error on ${view} in production mode`, detail: e.message });
      }

      // every dropdown on the screen must offer a real choice
      const inv = inventory(view, main);
      for (const c of inv.filter((x) => x.kind === 'select')) {
        if (c.options === 0) record({ severity: 'critical', area: 'empty-dropdown', view, title: `Dropdown "${c.label || c.name}" on ${view} has ZERO options`, detail: 'Nothing can be selected, so the form cannot be completed.', evidence: c.selector });
        else if (c.options === 1) record({ severity: 'minor', area: 'single-option-dropdown', view, title: `Dropdown "${c.label || c.name}" on ${view} has only one option`, detail: 'A one-item dropdown is not a choice.', evidence: c.selector });
        else count(`prod:select-ok:${view}`, 1);
      }
      for (const c of inv.filter((x) => ['input', 'textarea'].includes(x.kind))) {
        if (!c.wired) record({ severity: 'critical', area: 'unfillable-box', view, title: `Box "${c.label || c.name || c.placeholder || c.kind}" on ${view} cannot be filled (${c.wiring})`, detail: `${c.kind} type=${c.type || 'text'} placeholder="${c.placeholder || ''}" — ${c.notes.join('; ')}`, evidence: c.selector, location: c.owner.slice(0, 3).join(' > ') });
        else count(`prod:field-ok:${view}`, 1);
      }
      for (const c of inv.filter((x) => x.kind === 'button' || x.kind === 'submit')) {
        if (!c.wired) record({ severity: 'critical', area: 'unwired-button', view, title: `Button "${c.name}" on ${view} has no click handler`, detail: `${c.wiring}; ${c.notes.join('; ')}`, evidence: c.selector, location: c.owner.slice(0, 3).join(' > ') });
        else count(`prod:button-ok:${view}`, 1);
      }
    }
    expect(true).toBe(true);
  }, 900000);

  it('6.2 the Chat screen gives a teacher a way to reach someone', async () => {
    await asTeacher('Physics');
    viewRef.current = 'doubt-chat';
    await goTo('doubt-chat');
    const main = document.querySelector('main');
    const text = (main?.textContent || '').replace(/\s+/g, ' ').trim();
    const buttons = Array.from(main?.querySelectorAll('button') || []).map((b) => (b.getAttribute('aria-label') || b.textContent || '').replace(/\s+/g, ' ').trim()).filter(Boolean);
    count('chat:main-buttons', buttons.length);

    if (/No chats|No conversations|nothing here/i.test(text) && !buttons.some((b) => /Add|New|Start|Create/i.test(b))) {
      record({ severity: 'critical', area: 'dead-end', view: 'doubt-chat', title: 'A teacher with no conversations is stuck: the Chat screen offers no way to start one', detail: `Text: "${text.slice(0, 260)}" Buttons: ${buttons.join(' | ')}`, expected: 'an "Add student / Start chat" action', actual: 'empty list, no action' });
    }
    const addButtons = buttons.filter((b) => /^Add /i.test(b));
    if (addButtons.length && !addButtons.some((b) => /Student|Teacher/i.test(b))) {
      record({
        severity: 'major', area: 'role-fields', view: 'doubt-chat',
        title: `A teacher's Chat screen offers ${addButtons.map((b) => `"${b}"`).join(', ')} but no way to add a STUDENT`,
        detail: `The teacher's whole job on this screen is answering student doubts, and the Doubt Queue only fills from student threads — yet the only "Add" action is for a parent. Buttons on screen: ${buttons.join(' | ')}`,
        evidence: addButtons.join(' | '),
        expected: 'Add Student (and/or Add Teacher) for role=teacher',
        actual: addButtons.join(' | '),
      });
    }
    if (/Teaching Class/i.test(text) && /No batch assigned/i.test(text)) {
      // "Honest but with no action attached" used to be true: the trigger's title
      // promised "Switch teaching class batch" and opening it showed "0 Classes
      // Assigned" above a completely empty list. It now says who assigns batches
      // and points at Add Student / Add Parent, which work without one. Check
      // that, instead of recording the observation unconditionally.
      const trigger = Array.from(document.querySelectorAll('button')).find((b) =>
        /Teaching Class/i.test((b.textContent || '').replace(/\s+/g, ' '))
      );
      const explains = /institution admin/i.test(trigger?.getAttribute('title') || '');
      count('chat:batchless-trigger-explains', explains ? 1 : 0);
      if (!explains) {
        record({ severity: 'info', area: 'empty-state', view: 'doubt-chat', title: 'The Chat header shows "Teaching Class: No batch assigned" with no action or explanation', detail: 'Honest, but there is nothing attached to it — the teacher cannot assign themselves a class from here and is not told who can.', evidence: text.slice(0, 200) });
      }
    }
    // the composer
    const composer = Array.from(main?.querySelectorAll('textarea,input[type=text]') || []);
    count('chat:composer-count', composer.length);
    if (!/No chats|No conversations/i.test(text) && composer.length === 0) {
      record({ severity: 'critical', area: 'unfillable-box', view: 'doubt-chat', title: 'The Chat screen has a thread list but no message box', detail: `Fields in main: ${composer.length}. Buttons: ${buttons.join(' | ')}` });
    }
    expect(true).toBe(true);
  }, 300000);

  it('6.3 AI Tools for a teacher: the study-tool selects are usable and honest', async () => {
    await asTeacher('Physics');
    viewRef.current = 'ai-tools';
    await goTo('ai-tools', 3500);
    const main = document.querySelector('main');
    const text = (main?.textContent || '').replace(/\s+/g, ' ').trim();
    if (!/AI Study Tools|Study tools/i.test(text)) {
      record({ severity: 'major', area: 'missing-feature', view: 'ai-tools', title: 'The AI Study Tools section did not render for a teacher', detail: `Main text: "${text.slice(0, 300)}"`, expected: 'the tool picker + Subject/Level/Language + topic box documented in docs/AI_STUDY_TOOLS.md', actual: text.slice(0, 200) });
    }
    const selects = Array.from(main?.querySelectorAll('select') || []);
    count('ai:selects', selects.length);
    for (const s of selects) {
      const opts = Array.from(s.querySelectorAll('option')).map((o) => (o.textContent || '').trim());
      const nm = (s.getAttribute('aria-label') || document.querySelector(`label[for="${s.id}"]`)?.textContent?.trim() || s.closest('label')?.textContent?.trim() || s.previousElementSibling?.textContent?.trim() || 'select').slice(0, 40);
      if (opts.length === 0) {
        record({ severity: 'critical', area: 'empty-dropdown', view: 'ai-tools', title: `AI Tools dropdown "${nm}" is EMPTY for a teacher`, detail: 'Subject/Level are derived from the profile (subjects, standardClass, targetExam) and the syllabus. A teacher profile has no standardClass and (after the onboarding bug) may have no persisted subject, so the derived list can come out empty and the tool cannot be run.', evidence: `options: ${JSON.stringify(opts)}` });
      } else if (opts.length === 1) {
        record({ severity: 'minor', area: 'single-option-dropdown', view: 'ai-tools', title: `AI Tools dropdown "${nm}" offers a single option (${opts[0]})`, detail: 'Nothing to choose between.' });
      } else count('ai:select-ok', 1);
    }
    // The topic box's placeholder is per-tool and dynamic (`tool.placeholder`),
    // so it cannot be found by keyword — take the free-text field that belongs
    // to the same form/section as the Generate button.
    const genBtn = Array.from(main?.querySelectorAll('button') || []).find((b) => /^Generate/i.test((b.textContent || '').trim()));
    const genScope = (genBtn?.closest('form') || genBtn?.closest('div')?.parentElement || main) as ParentNode | null;
    const topic = (genScope ? Array.from(genScope.querySelectorAll('textarea,input[type=text]')) : []).pop()
      || Array.from(main?.querySelectorAll('textarea') || []).pop()
      || Array.from(main?.querySelectorAll('input[type=text]') || []).find((t) => !/computer science|class 9/i.test((t as HTMLInputElement).placeholder || ''));
    count('ai:generate-button', genBtn ? 1 : 0);
    if (!genBtn) record({ severity: 'major', area: 'missing-control', view: 'ai-tools', title: 'No "Generate" button on AI Tools for a teacher', detail: `Buttons: ${Array.from(main?.querySelectorAll('button') || []).map((b) => (b.textContent || '').trim()).filter(Boolean).slice(0, 25).join(' | ')}` });
    if (!topic) {
      record({ severity: 'major', area: 'unfillable-box', view: 'ai-tools', title: 'No topic box on AI Tools for a teacher', detail: `Fields in main: ${Array.from(main?.querySelectorAll('input,textarea,select') || []).length}. Text: "${text.slice(0, 300)}"` });
    } else {
      fireEvent.change(topic, { target: { value: 'Rotational motion' } });
      await act(async () => { await new Promise((r) => setTimeout(r, 250)); });
      if ((topic as HTMLInputElement).value !== 'Rotational motion') {
        record({ severity: 'critical', area: 'unfillable-box', view: 'ai-tools', title: 'The AI Tools topic box will not hold typed text', detail: `value after typing: "${(topic as HTMLInputElement).value}"`, expected: 'Rotational motion', actual: (topic as HTMLInputElement).value });
      } else count('ai:topic-fillable', 1);
    }
    auditScreenText('ai-tools', text);
    expect(true).toBe(true);
  }, 400000);

  it('6.4 Forum and Study Groups: the create flow inside <main> is fillable', async () => {
    await asTeacher('Physics');
    for (const view of ['forum', 'study-groups'] as AppView[]) {
      viewRef.current = view;
      await goTo(view, 3000);
      const main = document.querySelector('main');
      const text0 = (main?.textContent || '').replace(/\s+/g, ' ').trim();
      const mainButtons = Array.from(main?.querySelectorAll('button') || []);
      count(`${view}:main-buttons`, mainButtons.length);
      if (mainButtons.length === 0) {
        record({ severity: 'critical', area: 'blank-screen', view, title: `${view} shows no controls at all inside the content area`, detail: `Text: "${text0.slice(0, 250)}"` });
        continue;
      }
      const create = mainButtons.find((b) => /Create|New|Start|Ask|\+ /i.test((b.textContent || '').trim()));
      if (!create) {
        record({ severity: 'major', area: 'crud-create', view, title: `${view} has no create/new action for a teacher`, detail: `Buttons: ${mainButtons.map((b) => (b.textContent || '').trim()).filter(Boolean).slice(0, 20).join(' | ')}` });
        continue;
      }
      fireEvent.click(create);
      await act(async () => { await new Promise((r) => setTimeout(r, 900)); });
      const scope = document.querySelector('[role="dialog"]') || main!;
      const fields = Array.from(scope.querySelectorAll('input:not([type=file]):not([type=hidden]),textarea,select'));
      count(`${view}:create-fields`, fields.length);
      if (fields.length === 0) {
        record({ severity: 'critical', area: 'unfillable-box', view, title: `Pressing "${(create.textContent || '').trim().slice(0, 30)}" on ${view} produced a form with NO input boxes`, detail: `Text: "${(scope.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 250)}"`, expected: 'title/body fields', actual: 'none' });
      }
      for (const f of fields) {
        const el = f as HTMLInputElement;
        const nm = el.placeholder || el.getAttribute('aria-label') || document.querySelector(`label[for="${el.id}"]`)?.textContent?.trim() || el.closest('label')?.textContent?.trim() || el.tagName;
        if (el.readOnly) { record({ severity: 'major', area: 'unfillable-box', view, title: `${view} create form: "${nm}" is read-only`, detail: el.outerHTML.slice(0, 160) }); continue; }
        if (el.disabled) { record({ severity: 'minor', area: 'disabled-field', view, title: `${view} create form: "${nm}" is disabled`, detail: el.outerHTML.slice(0, 160) }); continue; }
        if (el.tagName === 'SELECT') {
          const n = el.querySelectorAll('option').length;
          if (n === 0) record({ severity: 'critical', area: 'empty-dropdown', view, title: `${view} create form: dropdown "${nm}" has no options`, detail: 'Nothing to choose.' });
          continue;
        }
        const probe = el.type === 'number' ? '12' : 'Audit sample text';
        fireEvent.change(el, { target: { value: probe } });
        await act(async () => { await new Promise((r) => setTimeout(r, 90)); });
        const got = el.value;
        // A join-code box legitimately upper-cases AND truncates what you type
        // (`maxLength={6}` + `.toUpperCase()` — its help text says "Codes are 6
        // characters"); that is a transform, not a rejection. Compare on the
        // normalized form so a constrained field is not reported as dead, while a
        // genuinely unwired box (controlled, no onChange) still holds "".
        const norm = (v: string) => v.toUpperCase().replace(/[^A-Z0-9]/g, '');
        const accepted = got.length > 0 && norm(probe).startsWith(norm(got));
        if (!accepted) {
          record({ severity: 'critical', area: 'unfillable-box', view, title: `${view} create form: the "${nm}" box will not accept typed text`, detail: `typed "${probe}", the box holds "${el.value}" — the input is controlled with no onChange, so keystrokes are discarded.`, evidence: el.outerHTML.slice(0, 200), expected: probe, actual: el.value || '(empty)' });
        } else count(`${view}:field-fillable`, 1);
      }
      // submit it
      const submit = Array.from(scope.querySelectorAll('button')).find((b) => /(Create|Post|Save|Publish|Submit|Start)/i.test((b.textContent || '').trim()));
      if (submit && !(submit as HTMLButtonElement).disabled) {
        errors.length = 0;
        fireEvent.click(submit);
        await act(async () => { await new Promise((r) => setTimeout(r, 1500)); });
        const after = ((document.querySelector('main')?.textContent) || '').replace(/\s+/g, ' ');
        if (!/Audit sample text/.test(after) && !/created|posted|saved|success/i.test(after)) {
          record({ severity: 'major', area: 'crud-create', view, title: `Submitting the ${view} create form produced neither the new item nor a confirmation`, detail: `Main text after submit: "${after.slice(0, 260)}"` });
        } else count(`${view}:created`, 1);
        for (const e of errors.filter((x) => x.level === 'error')) {
          if (/not wrapped in act|The current testing environment|Not implemented|Could not parse CSS/i.test(e.message)) continue;
          record({ severity: 'major', area: 'console-error', view, title: `Console error while creating on ${view}`, detail: e.message });
        }
      } else if (submit) {
        record({ severity: 'minor', area: 'crud-create', view, title: `The ${view} create submit button stayed disabled after every field was filled`, detail: `Filled ${fields.length} field(s); submit still disabled.` });
      }
      auditScreenText(view, ((document.querySelector('main')?.textContent) || '').replace(/\s+/g, ' '));
      fireEvent.keyDown(window, { key: 'Escape' });
      await act(async () => { await new Promise((r) => setTimeout(r, 300)); });
    }
    expect(true).toBe(true);
  }, 600000);

  it('6.5 the Syllabus Matrix subject for a teacher who teaches Chemistry', async () => {
    await asTeacher('Chemistry');
    viewRef.current = 'syllabus';
    await goTo('syllabus', 3000);
    const main = document.querySelector('main');
    const text = (main?.textContent || '').replace(/\s+/g, ' ').trim();
    const heading = text.match(/(Physics|Chemistry|Mathematics|Biology) Portal/);
    const prof = JSON.parse(localStorage.getItem('sc_currentUser') || '{}');
    if (heading && heading[1] !== 'Chemistry') {
      record({
        severity: 'major', area: 'wrong-data', view: 'syllabus',
        title: `A CHEMISTRY teacher's Syllabus Matrix opens on the "${heading[1]}" portal`,
        detail: `The teacher picked Chemistry in onboarding (profile.subject="${prof.subject}"), but this screen derives the subject from \`currentUser.department\` — which onboarding never writes — and otherwise falls back to the literal 'Physics'. Until the teacher separately sets "Department" in the Profile modal they are shown the wrong subject's roster and checklist.`,
        evidence: `heading="${heading[0]}" subject=${JSON.stringify(prof.subject)} department=${JSON.stringify(prof.department)}`,
        location: "src/components/syllabus/SyllabusTracker.tsx — `teacherSubjectPick || (deptValid ? currentUser.department : 'Physics')`",
        expected: 'Chemistry Portal',
        actual: `${heading[1]} Portal`,
      });
    } else if (heading) count('syllabus:subject-correct', 1);
    auditScreenText('syllabus', text);
    expect(true).toBe(true);
  }, 300000);

  it('6.6 navbar, sidebar and mobile nav carry no dead controls in production mode', async () => {
    await asTeacher('Physics');
    viewRef.current = 'chrome';
    await goTo('teacher-portal');
    const chrome = Array.from(document.querySelectorAll('nav, header, aside')).map((n) => n).filter(Boolean);
    const inv = inventory('app-chrome');
    const bad = inv.filter((c) => c.visible && !c.wired);
    count('chrome:controls', inv.filter((c) => c.visible).length);
    for (const c of bad) {
      record({ severity: 'critical', area: c.kind === 'anchor' ? 'dead-link' : 'unwired-button', view: 'app-chrome', title: `Chrome control "${c.name}" (${c.kind}) is not wired`, detail: `${c.wiring}; ${c.notes.join('; ')}`, evidence: c.selector, location: c.owner.slice(0, 3).join(' > ') });
    }
    for (const c of inv.filter((x) => x.kind === 'anchor')) {
      const bad2 = c.notes.find((n) => /DEAD-HREF|ANCHOR-NO-HREF|JAVASCRIPT-HREF/.test(n));
      if (bad2) record({ severity: 'major', area: 'dead-link', view: 'app-chrome', title: `Dead link "${c.name}" (${bad2})`, detail: `href=${JSON.stringify(c.href)}`, evidence: c.selector });
    }
    count('chrome:nav-nodes', chrome.length);
    // Terms / Privacy must actually open for a signed-in teacher
    for (const link of ['Terms', 'Privacy']) {
      const el = Array.from(document.querySelectorAll('a,button')).find((n) => (n.textContent || '').trim() === link);
      if (!el) { record({ severity: 'minor', area: 'legal', view: 'app-chrome', title: `No "${link}" link in the sidebar footer`, detail: 'Legal pages should be reachable from every screen.' }); continue; }
      fireEvent.click(el);
      await act(async () => { await new Promise((r) => setTimeout(r, 900)); });
      const t = (document.body.textContent || '').replace(/\s+/g, ' ');
      if (t.length < 800) record({ severity: 'major', area: 'legal', view: link, title: `The ${link} page renders almost no content`, detail: t.slice(0, 200) });
      else count(`legal:${link}-renders`, 1);
      await goTo('teacher-portal', 800);
    }
    expect(inv.length).toBeGreaterThan(0);
  }, 400000);
});
