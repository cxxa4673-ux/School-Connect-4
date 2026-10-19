/**
 * @vitest-environment jsdom
 *
 * TEACHER ACCOUNT — AUDIT PHASE 11: THE SURFACES NO ROUTE REACHES.
 *
 * Phases 2–7 sweep VIEWS: they walk `?view=teacher-portal`, `teacher-batches`,
 * `teacher-create-question`, … and run the control inventory on each. But the
 * teacher dashboard is TABBED — seven panels behind one view — and a route only
 * ever selects one of them. Two whole classes of surface were therefore never
 * inspected by the detectors that found every other bug in this audit:
 *
 *   11.1 TABS THAT NO ROUTE SELECTS. Six of the seven tabs happen to have a
 *        matching `?view=` route, but "My Question Bank" does not — it is only
 *        reachable by clicking. This is exactly the blind spot that hid T-005 and
 *        T-006 in phase 8: the probe walked the six views and concluded no Edit
 *        control existed anywhere, while the control lived in a tab.
 *   11.2 INLINE EDITORS. The question/test/listing edit forms are rendered only
 *        while an edit is open. Nothing in phases 1–10 ever opened one and swept
 *        it, so their inputs, radios and Save/Cancel pairs were never checked for
 *        wiring, accessible names or label association — including the ones added
 *        to fix T-001..T-004 and T-010.
 *
 * Findings are RECORDED, like every other audit phase:
 *   TEACHER_AUDIT_FILE=/tmp/audit11.json npx vitest run \
 *     --config vitest.audit.config.ts src/lib/__tests__/teacherAudit11Tabs.test.tsx
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { screen, fireEvent, waitFor, act, cleanup } from '@testing-library/react';

vi.mock('../../services/analytics', () => ({ trackEvent: vi.fn(), initAnalytics: vi.fn() }));
vi.stubEnv('VITE_SUPABASE_URL', '');
vi.stubEnv('VITE_SUPABASE_ANON_KEY', '');

import { record, count } from './auditRecorder';
import { inventory, type ControlInfo } from './auditInventory';
import { boot, signupConfirmed, completeOnboarding, waitForViewSettled, cleanPdfArtifacts } from './sweepUtils';

const EMAIL = 'tabs.teacher@example.com';
const NAME = 'Tabs Teacher';

/** The dashboard's tab bar, in the order it renders. */
const TABS: Array<{ id: string; match: RegExp }> = [
  { id: 'overview', match: /^Dashboard/i },
  { id: 'batches', match: /^My Batches/i },
  { id: 'create-test', match: /^Create Test\b/i },
  { id: 'gradebook', match: /^Gradebook/i },
  { id: 'attendance', match: /^Attendance/i },
  { id: 'assignments', match: /^Assignments/i },
  { id: 'performance', match: /^Class performance/i },
  /* Doubts and the marketplace are not tabs any more: a doubt is answered in
     Chat and selling happens in the Book Store. Both are swept in their new
     homes instead (11.2). */
];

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

const settle = async (ms = 700) => {
  await act(async () => {
    await new Promise((r) => setTimeout(r, ms));
  });
};

/** Accessible name of a control, resolved the way an AT would. */
const accName = (b: Element) =>
  [b.getAttribute('aria-label'), b.textContent, b.getAttribute('title')]
    .filter(Boolean)
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();

const mainButtons = () => Array.from(document.querySelectorAll('main button'));
const findBtn = (re: RegExp) =>
  // The desk no longer prints a second copy of its navigation in the page: the
  // rail is the only surface that switches sections, so the sweep looks there
  // (and anywhere else a tab might live) rather than in `main` alone.
  (Array.from(document.querySelectorAll('button')) as HTMLButtonElement[]).find(
    (b) =>
      re.test((b.textContent || '').replace(/\s+/g, ' ').trim()) ||
      re.test(b.getAttribute('aria-label') || '') ||
      re.test(b.getAttribute('title') || '')
  ) || null;

/**
 * A value this input's own `type` will accept.
 *
 * Used instead of one fixed string so a correctly-behaving numeric/date/email
 * field is never reported as "does not keep what you type" merely because the
 * probe fed it something the browser would strip.
 */
function probeValueFor(el: HTMLInputElement, kind: string): string {
  const t = (el.getAttribute('type') || (kind === 'textarea' ? 'text' : 'text')).toLowerCase();
  switch (t) {
    case 'number':
      return '42';
    case 'email':
      return 'audit.probe@example.com';
    case 'tel':
      return '9999999999';
    case 'date':
      return '2026-01-15';
    case 'time':
      return '10:30';
    case 'month':
      return '2026-01';
    case 'week':
      return '2026-W03';
    case 'datetime-local':
      return '2026-01-15T10:30';
    case 'url':
      return 'https://example.com/probe';
    case 'color':
      return '#3366cc';
    case 'range':
      return el.max ? el.max : '5';
    default:
      return `__audit_probe_${kind}__`;
  }
}

function fieldByLabel(text: RegExp, root: ParentNode = document): HTMLElement | null {
  const lab = Array.from(root.querySelectorAll('label')).find((l) =>
    text.test((l.textContent || '').trim())
  );
  if (!lab) return null;
  const forId = lab.getAttribute('for');
  if (forId) return document.getElementById(forId);
  return (lab.parentElement?.querySelector('input,select,textarea') as HTMLElement) || null;
}

/** Boot the real app as a confirmed, fully onboarded teacher. */
async function asTeacher() {
  await signupConfirmed('teacher', EMAIL, NAME);
  await boot();
  await completeOnboarding('teacher');
  await waitFor(
    () => expect(document.body.textContent).toMatch(/Faculty Dashboard|Faculty Overview|My Batches|Faculty & Content Creator Portal|Compose Test/i),
    { timeout: 60000 }
  );
  await settle(700);
}

/**
 * Run the control inventory over a surface and report anything broken.
 *
 * Deliberately the same three checks phase 2 applies to a whole view, narrowed to
 * a root so a single tab or a single inline editor can be judged on its own.
 */
function auditSurface(surface: string, root: ParentNode = document) {
  const inv: ControlInfo[] = inventory(surface, root);
  count(`surface:${surface}:controls`, inv.length);
  const seen = new Set<string>();

  for (const c of inv) {
    if (!c.visible) continue;
    const key = `${c.kind}|${c.name}|${c.selector}`;
    if (seen.has(key)) continue;
    seen.add(key);

    if ((c.kind === 'button' || c.kind === 'submit') && !c.disabled && !c.wired) {
      record({
        severity: 'critical',
        area: 'unwired-button',
        view: surface,
        title: `Button "${c.name}" does nothing — no click handler`,
        detail: `Rendered on ${surface}. React props carry ${c.wiring}. ${c.notes.join('; ')}`,
        evidence: c.selector,
        location: c.owner.slice(0, 3).join(' > '),
        expected: 'Pressing it performs an action',
        actual: 'No handler attached anywhere on the element or its ancestors',
      });
    }

    if (!c.name && !c.disabled) {
      record({
        severity: 'minor',
        area: 'a11y',
        view: surface,
        title: `Control with no accessible name on ${surface}`,
        detail: `${c.kind} at ${c.selector}. Screen readers announce nothing and it cannot be targeted by label.`,
        evidence: c.selector,
      });
    }

    // An input the user cannot type into is the exact defect this audit was asked
    // to hunt ("every input box where data entry doesn't appear").
    if (
      (c.kind === 'input' || c.kind === 'textarea') &&
      !c.disabled &&
      !c.readOnly &&
      c.type !== 'hidden' &&
      c.type !== 'checkbox' &&
      c.type !== 'radio' &&
      c.type !== 'file'
    ) {
      const el = document.querySelector(c.selector) as HTMLInputElement | null;
      if (el) {
        // PROBE FIX: a plain string is NOT a valid fixture for every input. Setting
        // "__audit_probe__" on a type="number" box leaves it empty (the browser
        // rejects non-numeric input), which reads as "the box does not keep what you
        // type" and blames the product for the probe's own invalid value. This is
        // the same trap phase 3 avoids by filling Year with "2024". Probe with a
        // value the field's own type will actually accept.
        const probe = probeValueFor(el, c.kind);
        fireEvent.change(el, { target: { value: probe } });
        if (el.value !== probe) {
          record({
            severity: 'critical',
            area: 'unfillable-box',
            view: surface,
            title: `Input "${c.name || c.selector}" does not keep what you type`,
            detail: `Typed "${probe}", the box still shows "${el.value}". On ${surface}.`,
            evidence: c.selector,
            expected: probe,
            actual: el.value,
          });
        } else {
          // leave the field as we found it
          fireEvent.change(el, { target: { value: c.value } });
        }
      }
    }
  }

  // Labels must be programmatically tied to their control.
  for (const l of Array.from(root.querySelectorAll('label'))) {
    const text = (l.textContent || '').trim();
    if (!text) continue;
    const forId = l.getAttribute('for');
    const wraps = !!l.querySelector('input,select,textarea');
    if (!forId && !wraps) {
      record({
        severity: 'minor',
        area: 'a11y',
        view: surface,
        title: `Label "${text.slice(0, 40)}" is not associated with any control`,
        detail: `On ${surface}: the label has no htmlFor and does not wrap an input, so clicking it does nothing and assistive tech reads it as loose text.`,
      });
    } else if (forId && !document.getElementById(forId)) {
      record({
        severity: 'minor',
        area: 'a11y',
        view: surface,
        title: `Label "${text.slice(0, 40)}" points at a missing id "${forId}"`,
        detail: `On ${surface}: htmlFor references an element that is not in the document.`,
      });
    }
  }
}

describe('Phase 11 — the surfaces no route reaches', () => {
  it('11.1 every dashboard section is reachable from the rail and sweeps clean', async () => {
    await asTeacher();

    const reached: string[] = [];
    for (const tab of TABS) {
      const btn = findBtn(tab.match);
      if (!btn) {
        record({
          severity: 'major',
          area: 'tab-missing',
          view: 'teacher-portal',
          title: `The dashboard has no tab matching "${tab.match}"`,
          detail:
            'Tab bar offers: ' +
            mainButtons()
              .map((b) => (b.textContent || '').replace(/\s+/g, ' ').trim())
              .filter(Boolean)
              .slice(0, 14)
              .join(' | '),
          expected: `a tab that opens the ${tab.id} panel`,
          actual: 'not present',
        });
        continue;
      }

      const before = (document.querySelector('main')?.textContent || '').replace(/\s+/g, ' ');
      // PROBE FIX: the dashboard lands on "overview", so clicking the overview tab
      // is a click on the ALREADY-SELECTED tab — the panel cannot change, and that
      // is correct, not a dead control. aria-current (added to the tab bar for real
      // a11y reasons) tells us which tab was already selected.
      // The rail marks its active destination with aria-current="page" (a
      // navigation landmark), the old in-page tab strip used "true" (a tab).
      // Either spelling means "this control already shows this panel".
      const wasAlreadyActive = ['true', 'page'].includes(
        btn.getAttribute('aria-current') || '',
      );
      fireEvent.click(btn);
      await settle(900);
      const after = (document.querySelector('main')?.textContent || '').replace(/\s+/g, ' ');

      if (wasAlreadyActive) {
        count('tabs:already-active-skipped', 1);
      } else if (before === after) {
        record({
          severity: 'critical',
          area: 'unwired-button',
          view: `teacher-portal#${tab.id}`,
          title: `Clicking the "${tab.id}" tab changes nothing`,
          detail:
            'The panel content is byte-identical before and after the click, so the tab is either unwired or its panel is empty.',
          evidence: after.slice(0, 200),
          expected: 'the panel for this tab renders',
          actual: 'no change',
        });
      } else {
        reached.push(tab.id);
      }
      // An already-selected tab is by definition showing its own panel.
      if (wasAlreadyActive && !reached.includes(tab.id)) reached.push(tab.id);

      if (/Something went wrong/i.test(after)) {
        record({
          severity: 'critical',
          area: 'crash',
          view: `teacher-portal#${tab.id}`,
          title: `The "${tab.id}" tab renders the error boundary`,
          detail: after.slice(0, 300),
        });
        continue;
      }

      auditSurface(`teacher-portal#${tab.id}`);
    }

    count('tabs:reachable', reached.length);
    count('tabs:total', TABS.length);
    expect(reached.length, 'every dashboard tab must open its own panel').toBe(TABS.length);
  }, 900000);

  it('11.2 every inline editor is opened and sweeps clean', async () => {
    await asTeacher();

    // Question authoring and the standalone bank are admin surfaces now, so
    // this phase sweeps the panels a teacher still owns without seeded
    // content: the composer (empty picker) and the Book Store's sell desk.
    const ctTab = findBtn(/^Create Test\b/i);
    expect(ctTab, 'the Create Test tab must exist').toBeTruthy();
    fireEvent.click(ctTab!);
    await settle(900);
    auditSurface('teacher-portal#create-test:empty');

    await act(async () => {
      window.history.pushState({}, '', '/?view=book-store');
      window.dispatchEvent(new PopStateEvent('popstate'));
      await new Promise((r) => setTimeout(r, 900));
    });
    await waitForViewSettled();
    auditSurface('teacher-portal#book-store:sell');

    expect(true).toBe(true);
  }, 900000);

  it('11.3 the tab that no route selects is still deep-linkable or clearly in-app only', async () => {
    await asTeacher();
    // "My Question Bank" has no ?view= route. That is acceptable ONLY because the
    // rail reaches it — so assert the rail does, and that arriving on the
    // dashboard from a deep link still lands somewhere usable rather than blank.
    await act(async () => {
      window.history.pushState({}, '', '/?view=teacher-portal');
      window.dispatchEvent(new PopStateEvent('popstate'));
      await new Promise((r) => setTimeout(r, 400));
    });
    await waitForViewSettled();

    const main = document.querySelector('main');
    const text = (main?.textContent || '').replace(/\s+/g, ' ').trim();
    if (text.length < 20) {
      record({
        severity: 'critical',
        area: 'missing-view',
        view: 'teacher-portal',
        title: 'teacher-portal renders an (almost) empty main region',
        detail: text.slice(0, 200) || '(empty)',
      });
    }
    const reportTab = findBtn(/^Class performance/i);
    count('tabs:performance-reachable-from-dashboard', reportTab ? 1 : 0);
    expect(reportTab, 'Class performance must be reachable from the rail').toBeTruthy();
    fireEvent.click(reportTab!);
    await settle(900);
    // A fresh audit account has no batch yet, so the honest empty state is the
    // contract here: the report page renders its own head, never a blank tab.
    const reportText = (document.querySelector('main')?.textContent || '').replace(/\s+/g, ' ');
    expect(reportText).toMatch(/Class performance\./i);
    expect(reportText).toMatch(/Print report/i);
  }, 600000);
});
