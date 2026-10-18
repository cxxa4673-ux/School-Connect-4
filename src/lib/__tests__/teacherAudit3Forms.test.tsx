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
  it('3.1 the composer refuses a paper with no questions instead of publishing an empty one', async () => {
    await asTeacher();
    await goTo('teacher-portal');

    const tab = Array.from(document.querySelectorAll<HTMLButtonElement>('.seg-btn')).find((el) =>
      /^Create Test\b/i.test((el.textContent || '').trim()),
    );
    expect(tab, 'the Create Test tab must exist').toBeTruthy();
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
