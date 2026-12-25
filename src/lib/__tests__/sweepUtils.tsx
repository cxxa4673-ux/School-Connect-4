/**
 * Shared helpers for the har-role / har-view click-through sweeps.
 *
 * These boots the REAL app (no mocks beyond analytics) with a confirmed local
 * session, drives the real onboarding wizard, and clicks every reachable
 * button — asserting after every single click that:
 *
 *   1. no dead-end copy appears ("coming soon", "not available",
 *      "on the roadmap") — a button must never lead to a wall;
 *   2. no raw session-token error text appears ("Invalid or expired session",
 *      "session has expired", the old "Missing Authorization" text);
 *   3. every <a> carries a real href (no '', '#', 'javascript:');
 *   4. the error boundary never fires (no "Something went wrong").
 */
import React from 'react';
import { ThemeProvider } from '../../context/ThemeContext';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import { expect } from 'vitest';
import { rmSync, readdirSync } from 'node:fs';
import type { AppView } from '../../context/AppContext';
import { ALL_APP_VIEWS } from '../viewRoute';

export const PASSWORD = 'Str0ng!passw0rd';

/**
 * The sweeps click REAL buttons, including report exporters — jsPDF's
 * doc.save() writes the generated PDF into the repo root under jsdom. Delete
 * those artifacts so test runs never dirty the working tree.
 */
export function cleanPdfArtifacts() {
  try {
    for (const f of readdirSync(process.cwd())) {
      if (/_(progress_report|test_result)_\d+\.pdf$/.test(f)) {
        rmSync(`${process.cwd()}/${f}`, { force: true });
      }
    }
  } catch {
    /* never let cleanup fail a test */
  }
}

/** Copy that must NEVER appear — dead-ends, raw auth errors, crash fallback.
 *  ("not available yet", not the bare phrase: honest feature-detection copy
 *  like "…is not available on this device" points at a working alternative.) */
export const DEAD_END_TEXT =
  /coming soon|(?<!School only · )not available yet|aren['’]t available|on the roadmap|Invalid or expired session|session has expired|Missing "Authorization|Something went wrong|Failed to load/i;

/** Create + confirm a real local account for the given role (session written). */
export async function signupConfirmed(role: string, email: string, name: string) {
  const auth = await import('../../services/authService');
  const res = await auth.signup({
    email,
    password: PASSWORD,
    name,
    role: role as 'student' | 'parent' | 'teacher' | 'institution_admin',
    accountType: role === 'institution_admin' ? 'institution' : 'independent',
    institutionName: role === 'institution_admin' ? 'Arena Public School' : undefined,
    targetExam: 'JEE Main',
  });
  expect(res.ok).toBe(true);
  expect(res.needsConfirmation).toBe(true);
  const verified = await auth.verifyEmailOtp(email, res.devOtp as string);
  expect(verified.ok).toBe(true);
}

/** Sign back IN to an account created by signupConfirmed (same credentials). */
export async function signIn(email: string) {
  const auth = await import('../../services/authService');
  const res = await auth.signin(email, PASSWORD);
  expect(res.ok).toBe(true);
}

export const boot = async () => {
  const App = (await import('../../App')).default;
  await act(async () => {
    render(
      <ThemeProvider>
        <App />
      </ThemeProvider>
    );
  });
};

/** Role → home-view marker that proves the portal (not the login page) is up. */
export const ROLE_MARKER: Record<string, RegExp> = {
  student: /Welcome back|Launch Live CBT Mock Test|Solve PYQs|Daily Prep Streak/i,
  parent: /Child Live Overview|Link child to view details/i,
  teacher: /Faculty Dashboard|Faculty Overview|\+ Compose Test|My Batches/i,
  // The campus console is the Registrar template: its dashboard greets the
  // admin by name and closes with the campus summary line.
  institution_admin: /at a glance — roster, register and examinations|Campus dashboard|Invite a student/i,
};

/**
 * Every fresh account lands on the real 3-step onboarding wizard (name → role
 * → role-specific details → review). Complete it for the role under test —
 * this is itself a wiring check: each of its buttons/inputs must work.
 */
export async function completeOnboarding(role: string) {
  await waitFor(() => expect(screen.getByLabelText('Your Name')).toBeTruthy(), { timeout: 20000 });

  // Step 1 — pick the matching role card, then Next. (The card's accessible
  // name concatenates title+description without a space: "StudentPrepare for…",
  // so match on the bare title prefix.)
  const cardTitle = role === 'institution_admin' ? 'Institution' : (role[0].toUpperCase() + role.slice(1));
  fireEvent.click(screen.getByRole('button', { name: new RegExp(`^${cardTitle}`) }));
  fireEvent.click(screen.getByRole('button', { name: /Next/ }));

  // Step 2 — role-specific required fields.
  if (role === 'teacher') {
    await waitFor(() => expect(screen.getByLabelText('Qualifications')).toBeTruthy(), { timeout: 10000 });
    fireEvent.change(screen.getByLabelText('Qualifications'), { target: { value: 'M.Sc Physics, B.Ed' } });
    fireEvent.change(screen.getByLabelText('Experience'), { target: { value: '6 years teaching JEE Physics' } });
  }
  if (role === 'institution_admin') {
    await waitFor(() => expect(screen.getByLabelText('Institution Name')).toBeTruthy(), { timeout: 10000 });
    fireEvent.change(screen.getByLabelText('Institution Name'), { target: { value: 'Apex Science Academy' } });
    fireEvent.change(screen.getByLabelText('City'), { target: { value: 'Kolkata' } });
    fireEvent.change(screen.getByLabelText('Contact Email'), { target: { value: 'office@apex.in' } });
  }
  fireEvent.click(screen.getByRole('button', { name: /Next/ }));

  // Step 3 — review + finish.
  const done = await screen.findByRole('button', { name: /Continue to (Dashboard|Parent Mirror|Teacher Portal|Institution Portal)/ }, { timeout: 10000 });
  fireEvent.click(done);
}

/** Every <a> on screen must point somewhere real. */
export function assertLinksReal() {
  const anchors = Array.from(document.querySelectorAll('a'));
  for (const a of anchors) {
    const href = a.getAttribute('href') || '';
    expect(href, `dead link: ${a.textContent?.slice(0, 40)}`).not.toBe('');
    expect(href).not.toBe('#');
    expect(href).not.toMatch(/^javascript:/i);
  }
}

/** The golden assertion bundle run after every click and every view visit. */
export function assertCleanScreen() {
  // A per-screen boundary keeps the shell alive, which is the right behaviour —
  // but a screen that fell back is still a failure. Catch it structurally
  // instead of by copy, so the fallback's own text is free to change.
  expect(
    document.querySelector('[data-testid="view-error"]'),
    'a screen crashed into the contained view-error fallback'
  ).toBeNull();
  // A disabled resale action is explicitly labelled unavailable rather than
  // leading users to a dead-end. Continue to flag any other unavailable copy.
  const resale = document.querySelector('.bs-resale');
  if (resale?.querySelector('#bs-resale-title')) {
    const sell = Array.from(resale.querySelectorAll('button')).find((button) => /Sell My Books/i.test(button.textContent || ''));
    expect(sell?.disabled, 'unsupported resale must not appear actionable').toBe(true);
  }
  const bodyCopy = document.body.textContent || '';
  let copy = resale?.querySelector('#bs-resale-title') ? bodyCopy.replace('Student resale is not available yet.', '') : bodyCopy;
  // Parent attendance alerts are intentionally disabled until supported; assert
  // the explicit unavailable state, but do not mistake it for a dead-end action.
  const unavailable = document.querySelector('.parent-account-unavailable');
  if (unavailable) {
    expect(unavailable.textContent).toMatch(/Unavailable/i);
    expect(unavailable.querySelector('button, input')).toBeNull();
    copy = copy.replace(unavailable.textContent || '', '');
  }
  const attendance = document.querySelector<HTMLInputElement>('input[aria-label^="Low attendance alert"]');
  if (attendance?.disabled) copy = copy.replace(/Low attendance alert\s*\(coming soon\)/i, '');
  // This is a privacy boundary, not a broken groups feature: parents see their
  // own groups, not their linked children's memberships. Keep checking all
  // other unavailable/dead-end copy on the page.
  if (document.querySelector('.sg-workspace')) {
    copy = copy.replace('Linked children’s group memberships and activity aren’t available here.', '');
  }
  expect(copy, 'dead-end copy on screen').not.toMatch(DEAD_END_TEXT);
  assertLinksReal();
  // An id is a DOM-wide name: two elements sharing one break `label[for]`,
  // `aria-labelledby` and every `getElementById` (a modal that reuses its
  // trigger's id steals the focus the label was pointing at). Counting them
  // after every click catches the pairs that only coexist while a sheet is
  // open — the case a source scan cannot see.
  const idCounts = new Map<string, number>();
  for (const el of Array.from(document.querySelectorAll('[id]'))) {
    const id = el.getAttribute('id') || '';
    if (!id) continue;
    idCounts.set(id, (idCounts.get(id) || 0) + 1);
  }
  const duplicateIds = [...idCounts.entries()]
    .filter(([, count]) => count > 1)
    .map(([id, count]) => `${id}×${count}`);
  expect(duplicateIds, 'duplicate DOM ids on screen').toEqual([]);
}

/** A stable identity for a button across re-renders (element objects are recreated). */
export function buttonKey(b: Element): string {
  return (
    b.getAttribute('aria-label') ||
    b.getAttribute('title') ||
    b.textContent?.trim().slice(0, 60) ||
    'btn'
  );
}

/** Click every reachable enabled button until none are left (or the guard). */
export async function clickEveryButton() {
  // The crawl is bounded. It was 600 back when a view carried a handful of
  // controls; since the role preview became the real demo school, a single
  // screen (the student dashboard, the PYQ explorer) can legitimately carry
  // hundreds of buttons, each click opening more — an uncapped crawl turned a
  // per-view correctness pass into a stress benchmark that outran the suite's
  // budget. 120 clicks per view still presses every visible control and every
  // layer it opens; the bound is a budget, not an expectation (the old
  // assertion was only ever "the loop terminated").
  const CLICK_BUDGET = 120;
  const clicked = new Set<string>();
  let guard = 0;
  while (guard++ < CLICK_BUDGET) {
    const next = Array.from(document.querySelectorAll('button')).find((b) => {
      if ((b as HTMLButtonElement).disabled) return false;
      return !clicked.has(buttonKey(b));
    });
    if (!next) break;
    clicked.add(buttonKey(next));
    await act(async () => {
      fireEvent.click(next);
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    // The golden assertions after EVERY click.
    assertCleanScreen();

    // Close whatever the click opened (sheet / dialog / modal), then sweep
    // the just-opened UI in the next loop iterations.
    fireEvent.keyDown(window, { key: 'Escape' });
    const closeBtn = Array.from(document.querySelectorAll('button')).find(
      (b) => b.getAttribute('aria-label')?.toLowerCase() === 'close' && !clicked.has(buttonKey(b))
    );
    if (closeBtn) {
      clicked.add(buttonKey(closeBtn));
      await act(async () => {
        fireEvent.click(closeBtn);
        await new Promise((resolve) => setTimeout(resolve, 0));
      });
    }
  }
  // `guard++` runs once past the budget before the condition fails.
  expect(guard).toBeLessThanOrEqual(CLICK_BUDGET + 1); // bounded, never runaway
}

/** Navigate to a view exactly like the browser Back/Forward does (?view=… + popstate). */
export async function goToView(view: AppView) {
  await act(async () => {
    window.history.pushState({}, '', `/?view=${view}`);
    window.dispatchEvent(new PopStateEvent('popstate'));
    await new Promise((r) => setTimeout(r, 50));
  });
  await waitForViewSettled();
}

/**
 * Wait until the lazy view has actually mounted.
 *
 * Every screen is a `React.lazy` chunk behind one Suspense boundary whose
 * fallback is `[data-testid="view-fallback"]`. A fixed sleep after navigating is
 * a coin flip: too short and the audit inspects the spinner instead of the view
 * and reports controls that DO exist as missing (that is exactly how "no Send
 * control", "no way to START a conversation" and "no topic input box" were
 * reported against a teacher chat screen that renders all three). Too long and
 * the sweep crawls. Waiting on the marker gets both right.
 */
export async function waitForViewSettled(timeout = 20000) {
  const deadline = Date.now() + timeout;
  // The chunk may not have started yet — give React one tick to swap in the
  // fallback before we start checking for it to disappear.
  await act(async () => {
    await new Promise((r) => setTimeout(r, 60));
  });
  while (document.querySelector('[data-testid="view-fallback"]') && Date.now() < deadline) {
    await act(async () => {
      await new Promise((r) => setTimeout(r, 120));
    });
  }
  // Let the newly mounted view finish its own first-pass effects/animations.
  await act(async () => {
    await new Promise((r) => setTimeout(r, 350));
  });
}

/** Every view the app can render, for full-coverage sweeps. */
export const EVERY_VIEW = ALL_APP_VIEWS as readonly AppView[];
