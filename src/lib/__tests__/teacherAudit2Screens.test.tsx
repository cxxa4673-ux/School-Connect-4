/**
 * @vitest-environment jsdom
 *
 * TEACHER ACCOUNT — FULL AUDIT, PHASE 2: every screen a teacher can reach.
 *
 * For each view: inventory EVERY interactive control from React's own props
 * (wired vs not), then click every enabled button and record what happened
 * (console error / dead-end copy / DOM did not move at all / crash boundary).
 * Then deliberately open the views that belong to OTHER roles to see whether a
 * teacher is shown someone else's data or a broken screen.
 *
 * Everything is RECORDED into /tmp/teacher-audit.json — never asserted — so the
 * sweep always finishes and the list is complete.
 */
import { describe, it, expect, vi, beforeAll, beforeEach, afterEach } from 'vitest';
import { screen, fireEvent, waitFor, act, cleanup } from '@testing-library/react';

vi.mock('../../services/analytics', () => ({ trackEvent: vi.fn(), initAnalytics: vi.fn() }));
vi.stubEnv('VITE_SUPABASE_URL', '');
vi.stubEnv('VITE_SUPABASE_ANON_KEY', '');

import { record, count } from './auditRecorder';
import { inventory, startConsoleCapture, domFingerprint, type CapturedError } from './auditInventory';
import { boot, signupConfirmed, completeOnboarding, cleanPdfArtifacts, DEAD_END_TEXT, PASSWORD, waitForViewSettled } from './sweepUtils';
import { ALL_APP_VIEWS, homeViewForRole } from '../viewRoute';
import type { UserRole } from '../../types';

/** This whole suite audits the TEACHER account, so the home-view check below is
 *  always resolved against the teacher's portal. */
const AUDIT_ROLE: UserRole = 'teacher';
import type { AppView } from '../../context/AppContext';

const EMAIL = 'audit.teacher2@example.com';
const NAME = 'Rahul Faculty';

const errors: CapturedError[] = [];
const viewRef = { current: 'boot' };
const actionRef = { current: 'boot' };
let stopCapture = () => {};

/** Views the teacher sidebar actually offers. */
const TEACHER_VIEWS: AppView[] = [
  'teacher-portal', 'doubt-chat', 'syllabus', 'teacher-batches', 'teacher-doubts',
  'teacher-create-question', 'teacher-create-test', 'teacher-marketplace',
  'study-groups', 'forum', 'ai-tools',
];
/** Views that belong to other roles / the student portal. */
const OTHER_VIEWS: AppView[] = (ALL_APP_VIEWS as readonly AppView[]).filter(
  (v) => !TEACHER_VIEWS.includes(v) && v !== 'tos' && v !== 'privacy'
) as AppView[];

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

beforeAll(() => {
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

/** Boot the real app as a confirmed, fully onboarded teacher. */
async function asTeacher() {
  await signupConfirmed('teacher', EMAIL, NAME);
  await boot();
  await completeOnboarding('teacher');
  await waitFor(() => expect(document.body.textContent).toMatch(/Faculty Dashboard|Faculty Overview|My Batches|Faculty & Content Creator Portal|Compose Test/i), { timeout: 60000 });
  await act(async () => { await new Promise((r) => setTimeout(r, 600)); });
}

function auditControlInventory(view: string, root: ParentNode = document) {
  const inv = inventory(view, root);
  count('controls:total', inv.length);
  const seen = new Set<string>();
  for (const c of inv) {
    if (!c.visible) continue;
    const key = `${c.kind}|${c.name}|${c.selector}`;
    if (seen.has(key)) continue;
    seen.add(key);

    if (c.kind === 'button' || c.kind === 'submit') {
      count('buttons:total', 1);
      if (!c.wired) {
        count('buttons:unwired', 1);
        record({
          severity: 'critical',
          area: 'unwired-button',
          view,
          title: `Button "${c.name}" does nothing — no click handler`,
          detail: `Rendered on ${view}. React props carry ${c.wiring}. ${c.notes.join('; ')}`,
          evidence: c.selector,
          location: c.owner.slice(0, 3).join(' > '),
          expected: 'Pressing it performs an action',
          actual: 'No handler attached anywhere on the element or its ancestors',
        });
      }
      if (c.disabled) {
        count('buttons:disabled', 1);
        // FIX: this flagged EVERY disabled button as a defect. The audit runs on
        // a brand-new account with no bookmarks, no logged study minutes and
        // nothing to export, so buttons gated on that data are disabled
        // CORRECTLY — that is the honest state, not a dead control. Only a
        // button that can never be enabled is a real finding, so downgrade the
        // data-gated case to info and keep minor for the rest.
        // SECOND FIX: the keyword list below is NOT a definition of
        // "legitimately disabled" — it is a guess inferred from label text. A
        // heatmap cell for a day that has not happened yet is disabled for an
        // obvious reason, but the moment its label stopped reading "0 minutes" it
        // fell out of this list and was escalated to MINOR — i.e. improving the
        // copy made the audit look worse. The real question is whether the
        // control EXPLAINS ITSELF to the person staring at a greyed-out button.
        // One that does is counted and dropped; a silent one is still reported,
        // so this refinement cannot hide a genuinely dead control.
        const disabledExplanation = `${c.name} ${c.description}`;
        const explainsItself =
          /\bdisabled\b|not selectable yet|future date|\bno\b[^.]*\byet\b|payout ke liye kuch pending nahi|pehle .+(?:daalein|likhein).+(?:active|enable)|kam se kam \d+ characters/i.test(disabledExplanation);
        if (explainsItself) {
          count('buttons:disabled-explained', 1);
        } else {
          const screen = (document.querySelector('main')?.textContent || '').replace(/\s+/g, ' ');
          const dataGated =
            /0 minutes|No bookmarks|nothing bookmarked|bookmarked|no data|No sessions|No tests yet|empty|nothing to export|no flashcards/i.test(
              `${c.name} ${screen}`
            );
          if (dataGated) count('buttons:disabled-data-gated', 1);
          record({
            severity: dataGated ? 'info' : 'minor',
            area: 'disabled-button',
            view,
            title: `Button "${c.name}" is rendered disabled${dataGated ? ' (data-gated: this account has nothing for it to act on yet)' : ''} and does not say why`,
            detail: dataGated
              ? `On ${view} — disabled because a fresh account has no data for this action, but nothing on the control tells the user that or what would enable it. Worth a look only if it stays disabled once data exists.`
              : `On ${view} — check whether the user can ever satisfy the condition that enables it, and say so on the control.`,
            evidence: c.selector,
          });
        }
      }
      if (c.notes.includes('BUTTON-HAS-NO-ACCESSIBLE-NAME')) {
        record({ severity: 'minor', area: 'a11y', view, title: `Icon button with no accessible name: ${c.selector}`, detail: 'Screen readers announce nothing; also untestable by label.', evidence: c.selector });
      }
    }

    if (['input', 'select', 'textarea', 'checkbox', 'radio', 'file'].includes(c.kind)) {
      count('fields:total', 1);
      if (!c.wired) {
        count('fields:unwired', 1);
        record({
          severity: 'major',
          area: 'unfillable-box',
          view,
          title: `Box "${c.label || c.name}" has no way to enter data (${c.notes.join('; ') || c.wiring})`,
          detail: `${c.kind} type=${c.type || 'text'} on ${view}. placeholder="${c.placeholder || ''}" value="${c.value}"`,
          evidence: c.selector,
          location: c.owner.slice(0, 3).join(' > '),
          expected: 'The user can type/select and the app reads the value',
          actual: 'No onChange and no uncontrolled read path',
        });
      }
      if (c.kind === 'select') {
        count('selects:total', 1);
        if (c.options === 0) {
          record({ severity: 'critical', area: 'empty-dropdown', view, title: `Dropdown "${c.label || c.name}" has ZERO options`, detail: 'Nothing can be chosen.', evidence: c.selector });
        } else if (c.options === 1) {
          record({ severity: 'minor', area: 'single-option-dropdown', view, title: `Dropdown "${c.label || c.name}" has only 1 option`, detail: 'A select with one choice is not a choice.', evidence: c.selector });
        }
      }
      if (c.readOnly) {
        record({ severity: 'minor', area: 'readonly-field', view, title: `Field "${c.label || c.name}" is read-only`, detail: `On ${view} — if this is meant to be editable it cannot be filled.`, evidence: c.selector });
      }
      if (c.kind === 'file') {
        record({ severity: 'info', area: 'file-input', view, title: `File input present: "${c.label || c.name}"`, detail: `wired=${c.wired} (${c.wiring}) — checked separately for upload handling.`, evidence: c.selector });
      }
      // FIX: `c.label` is only a programmatically tied <label>, so a field named
      // with aria-label or title (PYQExplorer's Exam/Year/Difficulty selects, for
      // instance) was reported as having "no label and no placeholder". `c.name`
      // is the resolved accessible name — require all three to be missing.
      if (!c.label && !c.placeholder && (!c.name || c.name === '(unnamed)')) {
        record({ severity: 'minor', area: 'a11y', view, title: `Field with no label and no placeholder: ${c.selector}`, detail: 'The user cannot tell what to type in this box.', evidence: c.selector });
      }
    }

    if (c.kind === 'anchor') {
      count('links:total', 1);
      const bad = c.notes.find((n) => /DEAD-HREF|ANCHOR-NO-HREF|JAVASCRIPT-HREF|anchor target missing/.test(n));
      if (bad) {
        record({ severity: 'major', area: 'dead-link', view, title: `Dead link "${c.name}" (${bad})`, detail: `On ${view}. href=${JSON.stringify(c.href)}`, evidence: c.selector });
      }
    }
  }
  return inv;
}

/** Click every enabled button once; report anything that goes wrong. */
async function clickSweep(view: string, budget = 220) {
  const clicked = new Set<string>();
  const noopButtons: string[] = [];

  // FIX: the sweep clicked EVERY button in the document, which includes two
  // global overlays that are not part of the view under test:
  //   • AuthCard's "Send reset code"  (src/components/auth/AuthCard.tsx) — the
  //     forgot-password flow. In a test environment there is no mail/SMS
  //     backend, so it cannot visibly do anything.
  //   • GoogleLoginDoctor's "Re-check" (src/components/auth/GoogleLoginDoctor.tsx)
  //     — a DEV diagnostic panel, gated behind the dev panel.
  // Both are mounted on every screen, so all eleven "N buttons changed NOTHING"
  // findings were the same two controls reported once per view — not dead
  // buttons on the teacher's screens at all. Skip them by name, with the reason
  // recorded here, and keep the check live for everything else.
  // Persona-switching controls deliberately replace the whole demo session.
  // This sweep is auditing a TEACHER session, not the preview switcher itself;
  // clicking one of these controls changed the acting user mid-sweep and then
  // produced false “teacher view not found” reports for the next route. The
  // dedicated profile audit verifies that preview flow separately.
  const OUT_OF_SCOPE_CONTROLS =
    /^(Send reset code|Re-check|Switch to .+ (role|persona)|Preview .+ persona)$/i;
  // A refresh can legitimately re-fetch identical data. It remains covered for
  // exceptions/console errors, but unlike a navigation or modal action it is
  // not required to alter the rendered DOM when the server state is unchanged.
  const DOM_OPTIONAL_ACTIONS = /^(Refresh status|Print report)$/i;

  // The Navbar's home/logo control ("Go to Teacher Faculty Portal" and its
  // per-role siblings) calls setCurrentView(roleHomeView). When the view under
  // test IS that role's home, clicking it correctly changes nothing — reporting
  // that as a dead button blames a working home button for already being home.
  const roleHomeTitle = {
    teacher: 'Go to Teacher Faculty Portal',
    parent: 'Go to Parent Dashboard',
    institution_admin: 'Go to Campus Dashboard',
    student: 'Go to Student Dashboard',
  } as const;
  const homeTitleHere =
    view === homeViewForRole(AUDIT_ROLE) ? roleHomeTitle[AUDIT_ROLE] : null;

  // The shell is persistent and has its own dedicated inventory/navigation
  // coverage below (2.4/2.5). Re-clicking every navbar/sidebar control for
  // every content screen both bloated this run past its 15-minute budget and
  // let a demo persona preview replace the teacher under audit. Sweep only the
  // current view's <main>; dialogs opened by those controls are still checked.
  //
  // PROBE FIX: this used to be captured ONCE. A click that navigates to another
  // view (the marketplace's "publish a book" row opens the Library) unmounts
  // that <main>, and every later click was then dispatched on a DETACHED node —
  // React never sees it, so working buttons were reported as "changed NOTHING".
  // Re-resolve the root each pass; a real no-op on the CURRENT screen is still
  // caught, because the click and the fingerprint both happen against it.
  const currentRoot = () => document.querySelector('main') || document;

  let guard = 0;
  while (guard++ < budget) {
    const viewRoot = currentRoot();
    const btns = Array.from(viewRoot.querySelectorAll('button')).filter((b) => {
      if ((b as HTMLButtonElement).disabled) return false;
      const nm = (b.getAttribute('aria-label') || b.getAttribute('title') || b.textContent?.trim() || '').trim();
      if (OUT_OF_SCOPE_CONTROLS.test(nm)) return false;
      if (homeTitleHere && nm === homeTitleHere) return false; // already home
      // Re-clicking an active tab/filter is supposed to be idempotent. The
      // inactive peers still receive coverage below, and their aria state is
      // included in domFingerprint(), so a real state transition is observed.
      if (
        b.getAttribute('aria-pressed') === 'true' ||
        b.getAttribute('aria-current') === 'page' ||
        b.getAttribute('aria-current') === 'true' ||
        b.getAttribute('aria-selected') === 'true'
      ) {
        return false;
      }
      return true;
    });
    const next = btns.find((b) => {
      const k = b.getAttribute('aria-label') || b.getAttribute('title') || b.textContent?.trim().slice(0, 60) || 'btn';
      return !clicked.has(k);
    });
    if (!next) break;
    const key = next.getAttribute('aria-label') || next.getAttribute('title') || next.textContent?.trim().slice(0, 60) || 'btn';
    clicked.add(key);

    const before = domFingerprint();
    errors.length = 0;
    actionRef.current = `click:${key}`;
    try {
      fireEvent.click(next);
      await act(async () => { await new Promise((r) => setTimeout(r, 700)); });
    } catch (e: any) {
      record({ severity: 'critical', area: 'click-throws', view, title: `Clicking "${key}" threw: ${e?.message?.slice(0, 160)}`, detail: `On ${view}.`, evidence: String(e?.stack || '').slice(0, 400) });
    }

    const after = domFingerprint();
    const bodyText = (document.body.textContent || '').replace(/\s+/g, ' ');

    if (DEAD_END_TEXT.test(bodyText)) {
      const m = bodyText.match(DEAD_END_TEXT);
      record({ severity: 'major', area: 'dead-end', view, title: `Button "${key}" leads to a dead end ("${m?.[0]}")`, detail: `On ${view}. Screen copy: ${bodyText.slice(Math.max(0, (m?.index || 0) - 120), (m?.index || 0) + 200)}`, evidence: key });
    }
    for (const e of errors.filter((x) => x.level === 'error')) {
      // React's own act() noise and jsdom's "Not implemented: navigation" are
      // environment artifacts, not app bugs — filter them out honestly.
      if (/not wrapped in act|The current testing environment|Not implemented: (navigation|window\.scrollTo)|Error: Could not parse CSS|downloadable font/i.test(e.message)) continue;
      record({ severity: 'major', area: 'console-error', view, title: `Console error after clicking "${key}"`, detail: e.message, evidence: `${view}/${e.action}` });
    }
    if (before === after && !DOM_OPTIONAL_ACTIONS.test(key)) noopButtons.push(key);

    // Whatever the click OPENED is part of the screen under test — inventory it
    // (the marketplace "+ Add New Resource" form, ProfileModal, role sheet…).
    const opened = document.querySelectorAll('[role="dialog"],[role="alertdialog"],[role="menu"],[role="listbox"]');
    if (opened.length) {
      count(`dialogs:${view}`, opened.length);
      for (const d of Array.from(opened)) auditControlInventory(`${view}::dialog`, d);
    }

    // close whatever opened so the sweep can continue
    fireEvent.keyDown(window, { key: 'Escape' });
    await act(async () => { await new Promise((r) => setTimeout(r, 60)); });
    // If a modal/sheet is still open, try its Close/× and any Cancel
    const stillOpen = Array.from(document.querySelectorAll('[role="dialog"]'));
    if (stillOpen.length) {
      const closeBtn = Array.from(document.querySelectorAll('button')).find((b) => {
        const l = (b.getAttribute('aria-label') || b.textContent || '').trim().toLowerCase();
        return l === 'close' || l === '×' || l === 'x' || l === 'cancel';
      });
      if (closeBtn) {
        fireEvent.click(closeBtn);
        await act(async () => { await new Promise((r) => setTimeout(r, 80)); });
      }
    }
    // If the click navigated away from the view under test, come back.
    const params = new URLSearchParams(window.location.search).get('view');
    if (params && params !== view && TEACHER_VIEWS.includes(params as AppView)) {
      // navigation is a legitimate outcome; re-anchor to the view under test
      await goTo(view as AppView);
    }
  }
  count(`clicks:${view}`, clicked.size);
  if (noopButtons.length) {
    count(`noop:${view}`, noopButtons.length);
    record({
      severity: 'major',
      area: 'no-op-click',
      view,
      title: `${noopButtons.length} button(s) on ${view} changed NOTHING when clicked`,
      detail: `Buttons: ${noopButtons.join(' | ')}`,
      evidence: noopButtons.join(' | '),
      expected: 'Every visible button either acts, navigates, opens something or shows feedback',
      actual: 'Click produced zero DOM change',
    });
  }
  return { clicked: clicked.size, noops: noopButtons };
}

describe('Teacher account — Phase 2: every reachable screen', () => {
  it('2.1 every teacher sidebar view: inventory + click sweep', async () => {
    await asTeacher();
    for (const view of TEACHER_VIEWS) {
      viewRef.current = view;
      actionRef.current = `navigate:${view}`;
      errors.length = 0;
      await goTo(view);
      const bodyText = (document.body.textContent || '').replace(/\s+/g, ' ');

      if (/Something went wrong/i.test(bodyText)) {
        record({ severity: 'critical', area: 'crash', view, title: `${view} renders the error boundary`, detail: bodyText.slice(0, 300) });
        continue;
      }
      if (/Page not found|doesn['’]t exist|NotFound/i.test(bodyText)) {
        record({ severity: 'critical', area: 'missing-view', view, title: `${view} shows "not found" for a signed-in teacher`, detail: bodyText.slice(0, 300) });
      }
      for (const e of errors.filter((x) => x.level === 'error')) {
        if (/not wrapped in act|The current testing environment|Not implemented|Could not parse CSS/i.test(e.message)) continue;
        record({ severity: 'major', area: 'console-error', view, title: `Console error while rendering ${view}`, detail: e.message });
      }
      auditControlInventory(view);
      await clickSweep(view);
    }
    expect(true).toBe(true);
  }, 900000);

  it('2.2 a teacher opening OTHER roles’ views: no leaked data, no crash', async () => {
    await asTeacher();
    for (const view of OTHER_VIEWS) {
      viewRef.current = `other:${view}`;
      actionRef.current = `navigate:${view}`;
      errors.length = 0;
      await goTo(view);
      const bodyText = (document.body.textContent || '').replace(/\s+/g, ' ');
      if (/Something went wrong/i.test(bodyText)) {
        record({ severity: 'critical', area: 'crash', view: `other:${view}`, title: `Teacher opening "${view}" hits the error boundary`, detail: bodyText.slice(0, 300) });
      }
      // A teacher must not be shown a CHILD's private parent dashboard data
      const leak = (re: RegExp, whose: string) => {
        const m = bodyText.match(re);
        if (!m) return;
        const at = m.index || 0;
        record({
          severity: 'critical',
          area: 'role-leak',
          view: `other:${view}`,
          title: `A TEACHER can open the ${whose} screen "${view}" — no role guard on the route`,
          detail: `Opening /?view=${view} while signed in as role=teacher renders the ${whose} portal. Matched copy: "…${bodyText.slice(Math.max(0, at - 80), at + 160)}…"`,
          evidence: `/?view=${view}`,
          location: 'src/App.tsx useActiveViewElement() maps ?view= straight to the component with no role check',
          expected: `A teacher must be redirected to teacher-portal (or shown "not available for your role")`,
          actual: `${whose} UI rendered`,
        });
      };
      if (/^parent-/.test(view) && !/no child|link a child|not linked|no linked child/i.test(bodyText)) leak(/Child Live Overview|Linked Child|Child Report|AI Progress Guard/i, 'PARENT');
      if (/^institution-/.test(view)) leak(/Campus dashboard|Invite a student|Admin Activity Log|Enrolled Students|Campus Overview|Faculty Showcase|Create New Batch/i, 'INSTITUTION-ADMIN');
      for (const e of errors.filter((x) => x.level === 'error')) {
        if (/not wrapped in act|The current testing environment|Not implemented|Could not parse CSS/i.test(e.message)) continue;
        record({ severity: 'major', area: 'console-error', view: `other:${view}`, title: `Console error when a teacher opens ${view}`, detail: e.message });
      }
      auditControlInventory(`other:${view}`);
      count('other-views:visited', 1);
    }
    expect(true).toBe(true);
  }, 900000);

  it('2.3 legal pages + an unknown ?view= are handled for a signed-in teacher', async () => {
    await asTeacher();
    for (const v of ['tos', 'privacy'] as AppView[]) {
      viewRef.current = v;
      await goTo(v);
      const t = (document.body.textContent || '').replace(/\s+/g, ' ');
      if (t.length < 400) record({ severity: 'major', area: 'legal', view: v, title: `${v} page renders almost no content for a signed-in teacher`, detail: t.slice(0, 200) });
      auditControlInventory(v);
    }
    viewRef.current = 'bogus';
    await act(async () => {
      window.history.pushState({}, '', '/?view=definitely-not-a-view');
      window.dispatchEvent(new PopStateEvent('popstate'));
      await new Promise((r) => setTimeout(r, 200));
    });
    await act(async () => { await new Promise((r) => setTimeout(r, 300)); });
    const t = (document.body.textContent || '').replace(/\s+/g, ' ');
    if (/Something went wrong/i.test(t)) record({ severity: 'major', area: 'routing', view: 'bogus', title: 'An invalid ?view= crashes the app', detail: t.slice(0, 200) });
    count('routing:bogus-handled', 1);
    expect(true).toBe(true);
  }, 300000);

  it('2.4 navbar / mobile-nav / sidebar controls are all wired for a teacher', async () => {
    await asTeacher();
    viewRef.current = 'chrome';
    // Sidebar + navbar are always on screen; inventory them from the portal.
    await goTo('teacher-portal');
    const inv = auditControlInventory('app-chrome');
    const chromeNames = inv.map((c) => c.name);
    for (const must of [/Profile/i, /Logout|Sign out/i]) {
      if (!chromeNames.some((n) => must.test(n))) {
        record({ severity: 'major', area: 'app-chrome', view: 'app-chrome', title: `No "${must}" control in the navbar/sidebar for a teacher`, detail: `Controls found: ${chromeNames.slice(0, 60).join(' | ')}` });
      }
    }
    // Mobile bottom nav
    const mbn = document.querySelectorAll('nav a, nav button');
    count('chrome:nav-controls', mbn.length);
    expect(inv.length).toBeGreaterThan(0);
  }, 300000);
});

describe('Teacher account — Phase 2b: navigation itself', () => {
  it('2.5 every teacher sidebar entry actually navigates (and the URL follows)', async () => {
    await asTeacher();
    // 2026-10-02: the six same-page entries (Faculty Overview, My Batches,
    // Doubt Resolution Queue, + Add Question / PYQ, + Compose Test, Content
    // Marketplace) were consolidated into ONE "Faculty & Content Creator
    // Portal" item — they are tabs of that page now. The tour covers the rail
    // as it exists.
    //
    // 2026-10-18 (Gradebook redesign): the rail was renamed with the template
    // and split into Teaching / Classroom / Publishing / Community groups. The
    // two legacy labels this list used to look for are now "Dashboard" and
    // "Syllabus tracker"; the other destinations are unchanged. The assertion
    // is the same — every entry must exist and must navigate — only the words
    // on the button changed, so the list follows the rail the screenshot shows.
    //
    // 2026-10-18 (scope): a teacher's audience is their own school batches, so
    // the learner-facing PYQ bank and the student mock catalogue left the rail.
    // Classroom Tests became "My Tests" (the teacher's own composer), and the
    // syllabus screen is the batch tracker. Nothing a school teacher actually
    // does was dropped.
    const items = [
      'Dashboard', 'My Batches', 'Create Test',
      'Gradebook', 'Attendance', 'Assignments',
      'Chat', 'My Tests', 'Syllabus tracker', 'Library',
      'Meri Books / Bikri', 'Book Store',
      'Study Groups', 'Discussion Forum', 'AI Tools',
    ];
    for (const label of items) {
      viewRef.current = `nav:${label}`;
      actionRef.current = `sidebar-click:${label}`;
      // Start from a DIFFERENT screen, otherwise a portal tab clicked while
      // already on its own panel is a legitimate no-op and would be misreported.
      // Portal tabs live inside the portal shell, so the opening screen has to
      // be another portal view; everything else starts from the dashboard.
      const startView: AppView =
        label === 'My Batches' ? 'teacher-portal' : 'teacher-batches';
      const isPortalTab = [
        'Dashboard', 'My Batches', 'Create Test',
        'Gradebook', 'Attendance', 'Assignments',
      ].includes(label);
      await goTo(isPortalTab ? startView : 'teacher-portal');
      errors.length = 0;
      const before = domFingerprint();
      const el = Array.from(document.querySelectorAll('button,a')).find(
        (b) => (b.textContent || '').replace(/\s+/g, ' ').trim().startsWith(label)
      );
      if (!el) {
        record({ severity: 'major', area: 'navigation', view: 'sidebar', title: `Sidebar entry "${label}" is not present for a teacher`, detail: 'The menu item the role is supposed to have cannot be found in the DOM.', evidence: label });
        continue;
      }
      fireEvent.click(el);
      await act(async () => { await new Promise((r) => setTimeout(r, 350)); });
      const after = domFingerprint();
      const urlView = new URLSearchParams(window.location.search).get('view');
      if (before === after) {
        record({ severity: 'critical', area: 'navigation', view: 'sidebar', title: `Sidebar entry "${label}" does nothing when clicked`, detail: 'No DOM change, no navigation.', evidence: label, expected: `navigates and sets ?view=…`, actual: `url ?view=${urlView}` });
      } else if (!urlView) {
        record({ severity: 'minor', area: 'navigation', view: 'sidebar', title: `Clicking "${label}" navigated but the address bar was not updated (?view= missing)`, detail: 'Back/Forward and refresh will not restore this screen.', evidence: label });
      } else {
        count('nav:ok', 1);
      }
      for (const e of errors.filter((x) => x.level === 'error')) {
        if (/not wrapped in act|The current testing environment|Not implemented|Could not parse CSS/i.test(e.message)) continue;
        record({ severity: 'major', area: 'console-error', view: `nav:${label}`, title: `Console error navigating to "${label}"`, detail: e.message });
      }
    }
    expect(true).toBe(true);
  }, 600000);

  it('2.6 browser Back returns the teacher to the previous screen', async () => {
    await asTeacher();
    viewRef.current = 'back-button';
    // Any second screen works; the marketplace tab no longer exists, so use a
    // destination that does (the store is where selling lives now).
    await goTo('book-store');
    await act(async () => { await new Promise((r) => setTimeout(r, 300)); });
    window.history.back();
    await act(async () => {
      window.dispatchEvent(new PopStateEvent('popstate'));
      await new Promise((r) => setTimeout(r, 600));
    });
    const v = new URLSearchParams(window.location.search).get('view');
    const t = (document.body.textContent || '').replace(/\s+/g, ' ');
    if (!v) {
      record({ severity: 'major', area: 'routing', view: 'back-button', title: 'Browser Back loses the ?view= parameter', detail: `After Back the URL is ${window.location.pathname}${window.location.search}`, actual: window.location.search });
    }
    if (/Page not found|doesn['’]t exist/i.test(t)) {
      record({ severity: 'critical', area: 'routing', view: 'back-button', title: 'Browser Back lands the teacher on a "not found" screen', detail: t.slice(0, 200) });
    }
    count('routing:back-exercised', 1);
    expect(true).toBe(true);
  }, 300000);
});
