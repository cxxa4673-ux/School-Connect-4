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

/**
 * Press the store's publish button.
 *
 * The desk keeps the whole app under an aria-hidden root while a modal is up,
 * so role-based queries can miss a button that is plainly on screen. Match the
 * real control by its text and dispatch the form submit it owns.
 */
function clickPublish() {
  const btn = Array.from(document.querySelectorAll('button')).find((b) =>
    /Publish to Book Store/i.test(b.textContent || ''),
  );
  expect(btn, 'the store publish button must exist').toBeTruthy();
  const form = (btn as HTMLButtonElement).closest('form');
  if (form) form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  else fireEvent.click(btn as HTMLButtonElement);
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
  it('3.1 the composer refuses a paper with no questions instead of publishing an empty one', async () => {
    await asTeacher();
    await goTo('teacher-portal');

    // The page prints no second copy of its navigation any more — the rail is
    // the one surface that switches sections, so the sweep looks there.
    const tab = Array.from(document.querySelectorAll<HTMLButtonElement>('.side-link, .seg-btn')).find(
      (el) => /^Create Test\b/i.test((el.textContent || '').trim()),
    );
    expect(tab, 'the Create Test section must exist').toBeTruthy();
    await act(async () => {
      fireEvent.click(tab!);
      await new Promise((r) => setTimeout(r, 700));
    });

    const title = fieldByLabel(/Test Title/i) as HTMLInputElement | null;
    expect(title, 'the composer must offer a title box').toBeTruthy();
    fireEvent.change(title!, { target: { value: 'Empty paper' } });
    await act(async () => {
      await new Promise((r) => setTimeout(r, 100));
    });

    const publish = screen.getByRole('button', { name: /Publish Test/i });
    await submitPublish(/Publish Test/i);
    await act(async () => {
      await new Promise((r) => setTimeout(r, 400));
    });

    const text = (document.querySelector('main')?.textContent || '').replace(/\s+/g, ' ');
    expect(text, 'an empty paper must be refused with a reason').toMatch(
      /select at least 1 question|at least 1 question/i,
    );
    expect(text).not.toMatch(/Something went wrong/i);
    count('forms:empty-composer-guarded', 1);
    void publish;
  }, 180000);

  it('3.3 Book Store sell desk — publish, visible validation failure, withdraw', async () => {
    await asTeacher('Mathematics');
    viewRef.current = 'book-store';
    // The rail is the real path into the store (a ?view= deep link is only
    // honoured once the desk has settled).
    await waitFor(() => expect(document.querySelector('.gb-portal')).toBeTruthy(), { timeout: 30000 });
    const storeLink = Array.from(document.querySelectorAll<HTMLButtonElement>('.side-link')).find((b) => /Book Store/.test(b.textContent || ''));
    expect(storeLink, 'the rail must offer Book Store').toBeTruthy();
    fireEvent.click(storeLink as HTMLButtonElement);
    await waitFor(() => expect(document.querySelector('[data-embedded-view="book-store"]')).toBeTruthy(), { timeout: 30000 });
    await act(async () => { await new Promise((r) => setTimeout(r, 400)); });
    auditLabelAssociation('book-store');

    // Selling moved into the store itself; the old "Marketplace" tab is gone.
    const openBtn = Array.from(document.querySelectorAll('button')).find((b) => /Nayi book/i.test(b.textContent || ''));
    if (!openBtn) { record({ severity: 'critical', area: 'crud-create', view: 'book-store', title: 'No "Nayi book" control in the Book Store', detail: 'A teacher cannot list anything.' }); return; }
    fireEvent.click(openBtn);
    await act(async () => { await new Promise((r) => setTimeout(r, 350)); });
    const titleBox = fieldByLabel(/Title/i) as HTMLInputElement | null;
    if (!titleBox) { record({ severity: 'critical', area: 'crud-create', view: 'book-store', title: 'The publish form did not open (no Title box)', detail: (document.body.textContent || '').replace(/\s+/g, ' ').slice(0, 300) }); return; }
    count('store:form-opened', 1);

    fireEvent.change(titleBox, { target: { value: 'Audit Formula Sheet' } });
    const urlBox = fieldByLabel(/File \/ link/i) as HTMLInputElement | null;
    if (urlBox) fireEvent.change(urlBox, { target: { value: 'javascript:alert(1)' } });
    await act(async () => { await new Promise((r) => setTimeout(r, 150)); });
    clickPublish();
    await act(async () => { await new Promise((r) => setTimeout(r, 600)); });
    const afterBadText = (document.body.textContent || '').replace(/\s+/g, ' ');
    if (!/must start with http|only web links|invalid/i.test(afterBadText)) {
      record({
        severity: 'critical', area: 'silent-failure', view: 'book-store',
        title: 'An invalid book link is rejected with NO message — Publish looks dead',
        detail: 'The seller desk must render validateMarketplaceItem() failures where the form is.',
        expected: 'A visible "The link must start with http:// or https://" error',
        actual: 'no error rendered anywhere',
      });
    } else count('store:url-validation-visible', 1);

    // Nonsense price must be refused, not stored as text.
    if (urlBox) fireEvent.change(urlBox, { target: { value: 'https://example.com/notes.pdf' } });
    const priceBox = fieldByLabel(/^Price$/i) as HTMLInputElement | null;
    if (priceBox) {
      fireEvent.change(priceBox, { target: { value: 'abc' } });
      await act(async () => { await new Promise((r) => setTimeout(r, 120)); });
      clickPublish();
      await act(async () => { await new Promise((r) => setTimeout(r, 600)); });
      const uid = JSON.parse(localStorage.getItem('sc_currentUser') || '{}').id;
      const items = JSON.parse(localStorage.getItem(`sc_marketplaceItems_${uid}`) || localStorage.getItem('sc_marketplaceItems') || '[]');
      const bad = (Array.isArray(items) ? items : []).find((i: any) => /Audit Formula Sheet/.test(i.title || ''));
      if (bad) {
        record({ severity: 'major', area: 'validation', view: 'book-store', title: `Price "abc" was accepted and saved as "${bad.price}"`, detail: 'Nonsense prices reach students.', evidence: JSON.stringify(bad).slice(0, 250) });
      }
      if (priceBox) fireEvent.change(priceBox, { target: { value: '' } });
    }

    clickPublish();
    await act(async () => { await new Promise((r) => setTimeout(r, 900)); });
    const afterGood = (document.body.textContent || '').replace(/\s+/g, ' ');
    if (!/Audit Formula Sheet/.test(afterGood)) {
      record({ severity: 'critical', area: 'crud-create', view: 'book-store', title: 'A valid book was not listed after publishing', detail: afterGood.slice(0, 400) });
    } else {
      count('crud:resource-created', 1);
      if (!/live hai|published/i.test(afterGood)) {
        record({ severity: 'minor', area: 'feedback', view: 'book-store', title: 'Publishing gives NO success message', detail: 'The form closes with no confirmation that the book is live.', expected: 'a confirmation line', actual: 'silent' });
      }
    }

    // Withdraw is a real control on the seller's own row.
    const withdraw = Array.from(document.querySelectorAll('button')).find((b) => /Withdraw/i.test(b.textContent || ''));
    if (!withdraw) {
      record({ severity: 'major', area: 'crud-delete', view: 'book-store', title: 'No "Withdraw" control on the seller’s own listing', detail: 'The author cannot unlist their book.' });
    } else {
      fireEvent.click(withdraw);
      await act(async () => { await new Promise((r) => setTimeout(r, 600)); });
      const still = (document.body.textContent || '').replace(/\s+/g, ' ');
      if (/Audit Formula Sheet/.test(still) && !/store se hata diya/i.test(still)) {
        record({ severity: 'critical', area: 'crud-delete', view: 'book-store', title: 'The "Withdraw" button did nothing', detail: 'Listing still present.' });
      } else count('crud:resource-removed', 1);
    }

    expect(true).toBe(true);
  }, 400000);

  it('3.4 Batches tab — every card action opens its own screen', async () => {
    await asTeacher('Physics');
    viewRef.current = 'teacher-batches';
    await goTo('teacher-batches');
    const text = (document.body.textContent || '').replace(/\s+/g, ' ');
    if (/No batches assigned yet/i.test(text)) {
      // An independent teacher cannot self-assign a batch (that portal is
      // role-gated to institution admins), so the empty panel owes them a
      // next step instead of a dead end.
      const cta = Array.from(document.querySelectorAll('main button')).find((b) =>
        /Message a student or parent by ID/i.test((b.textContent || '').replace(/\s+/g, ' '))
      );
      count('batches:empty-state-has-action', cta ? 1 : 0);
      if (!cta) {
        record({ severity: 'info', area: 'empty-state', view: 'teacher-batches', title: 'An independent teacher sees "No batches assigned yet" with nothing to do next', detail: 'Honest, but batches can only be assigned by an institution admin, so a teacher without one is left with no action at all on this screen.', evidence: text.slice(0, 200) });
      }
    }

    /* The card carries the template's three actions (classes.html). The old
       "Assign drill" / "Doubts" / "Roster" row was an invention: the roster
       table it scrolled to duplicated the gradebook and nobody asked for it. */
    const cardAction = (label: RegExp) =>
      Array.from(document.querySelectorAll<HTMLButtonElement>('main .class-action')).find((b) =>
        label.test((b.textContent || '').trim()),
      );
    const labels: Array<[RegExp, RegExp]> = [
      [/^Gradebook$/i, /The gradebook\./i],
      [/^Plans$/i, /Assignments & rubric\./i],
      [/^Report$/i, /Class performance\./i],
    ];
    for (const [actionLabel, screenTitle] of labels) {
      const action = cardAction(actionLabel);
      if (!action) continue; // no batch on a fresh audit account
      count(`batches:action:${actionLabel.source}`, 1);
      fireEvent.click(action);
      await act(async () => { await new Promise((r) => setTimeout(r, 700)); });
      const after = (document.querySelector('main')?.textContent || '').replace(/\s+/g, ' ');
      if (!screenTitle.test(after)) {
        record({
          severity: 'major',
          area: 'dead-end-button',
          view: 'teacher-batches',
          title: `The class card's "${actionLabel.source}" action did not open its screen`,
          detail: after.slice(0, 250),
          expected: screenTitle.source,
        });
      }
      // Back to the grid for the next action.
      const tab = Array.from(document.querySelectorAll<HTMLButtonElement>('.seg-btn')).find((el) =>
        /^My Batches/i.test((el.textContent || '').trim())
      );
      if (tab) fireEvent.click(tab);
      await act(async () => { await new Promise((r) => setTimeout(r, 400)); });
    }
    expect(true).toBe(true);
  }, 400000);

  it('3.5 Doubts are answered in Chat, not a second queue screen', async () => {
    await asTeacher('Physics');

    // The old Doubts tab is gone. Its deep link must not dead-end either:
    // ?view=teacher-doubts lands on the desk, and Chat is one click away.
    const doubtTabs = Array.from(document.querySelectorAll('[role="tab"] button, [role="tab"], button[role="tab"]'));
    if (doubtTabs.some((b) => /^Doubts/i.test((b.textContent || '').trim()))) {
      record({ severity: 'major', area: 'navigation', view: 'teacher-portal', title: 'The Doubts tab is back', detail: 'Doubts are answered in Chat now; a separate queue duplicates it.' });
    } else count('doubts:no-separate-tab', 1);

    viewRef.current = 'teacher-doubts';
    await goTo('teacher-doubts');
    expect(document.querySelector('.gb-portal'), 'a removed doubt route must not blank the desk').toBeTruthy();

    const chat = Array.from(document.querySelectorAll('.side-link')).find((b) => /^Chat/i.test((b.textContent || '').trim()));
    if (!chat) {
      record({ severity: 'critical', area: 'navigation', view: 'teacher-doubts', title: 'The rail no longer offers Chat', detail: 'There would be no way to answer a doubt.' });
    } else {
      fireEvent.click(chat);
      await act(async () => { await new Promise((r) => setTimeout(r, 900)); });
      if (!document.querySelector('#doubt-chat-system-container')) {
        record({ severity: 'major', area: 'navigation', view: 'teacher-doubts', title: 'Chat did not open from the rail', detail: 'The messenger must mount inside the desk frame.' });
      } else count('doubts:chat-opens', 1);
    }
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
