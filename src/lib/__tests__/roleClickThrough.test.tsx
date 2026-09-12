/**
 * @vitest-environment jsdom
 *
 * Har-role click-through: boot the REAL app with a confirmed local session for
 * each of the four roles (student, parent, teacher, institution_admin), then
 * click every enabled button the role can reach and assert:
 *
 *   1. no dead-end copy ever appears ("coming soon", "not available",
 *      "on the roadmap") — a button must never lead to a wall;
 *   2. no raw session-token error text ever appears ("Invalid or expired
 *      session", "session has expired") — the core user complaint;
 *   3. every <a> carries a real href (no '#', no 'javascript:').
 *
 * The loop presses Escape and clicks any visible Close after each click so
 * modals close and the next button stays reachable.
 */
import React from 'react';
import { ThemeProvider } from '../../context/ThemeContext';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor, act, cleanup } from '@testing-library/react';

vi.mock('../../services/analytics', () => ({ trackEvent: vi.fn(), initAnalytics: vi.fn() }));

vi.stubEnv('VITE_SUPABASE_URL', '');
vi.stubEnv('VITE_SUPABASE_ANON_KEY', '');

const PASSWORD = 'Str0ng!passw0rd';

/** Copy that must NEVER appear — dead-ends and raw auth errors. */
const DEAD_END_TEXT =
  /coming soon|not available|aren['’]t available|on the roadmap|Invalid or expired session|session has expired|Missing "Authorization/i;

/** Create + confirm a real local account for the given role (session written). */
async function signupConfirmed(role: string, email: string, name: string) {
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

const boot = async () => {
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
const ROLE_MARKER: Record<string, RegExp> = {
  student: /Launch Live CBT Mock Test|Solve PYQs|Daily Prep Streak/i,
  parent: /Child Live Overview|Link child to view details/i,
  teacher: /Faculty Overview|\+ Compose Test|My Batches & Students/i,
  institution_admin: /Admin Activity Log|Add Student by Unique School-Connect ID/i,
};

/**
 * Every fresh account lands on the real 3-step onboarding wizard (name → role
 * → role-specific details → review). Complete it for the role under test —
 * this is itself a wiring check: each of its buttons/inputs must work.
 */
async function completeOnboarding(role: string) {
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
function assertLinksReal() {
  const anchors = Array.from(document.querySelectorAll('a'));
  for (const a of anchors) {
    const href = a.getAttribute('href') || '';
    expect(href, `dead link: ${a.textContent?.slice(0, 40)}`).not.toBe('');
    expect(href).not.toBe('#');
    expect(href).not.toMatch(/^javascript:/i);
  }
}

/** Click every reachable enabled button until none are left (or the guard). */
async function clickEveryButton() {
  const clicked = new WeakSet<Element>();
  let guard = 0;
  while (guard++ < 300) {
    const next = Array.from(document.querySelectorAll('button')).find((b) => {
      if ((b as HTMLButtonElement).disabled) return false;
      if (clicked.has(b)) return false;
      return true;
    });
    if (!next) break;
    clicked.add(next);
    fireEvent.click(next);

    // The golden assertions after EVERY click.
    expect(document.body.textContent, 'dead-end copy after a click').not.toMatch(DEAD_END_TEXT);
    assertLinksReal();

    // Close whatever the click opened (sheet / dialog / modal), then sweep
    // the just-opened UI in the next loop iterations.
    fireEvent.keyDown(window, { key: 'Escape' });
    const closeBtn = Array.from(document.querySelectorAll('button')).find(
      (b) => b.getAttribute('aria-label')?.toLowerCase() === 'close' && !clicked.has(b)
    );
    if (closeBtn) fireEvent.click(closeBtn);
  }
  expect(guard).toBeLessThan(300); // loop terminated because buttons ran out
}

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  window.history.replaceState({}, '', '/');
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('every role — every button clicks through to something real', () => {
  const roles = [
    { role: 'student', email: 'sweep.student@example.com', name: 'Aarav Student' },
    { role: 'parent', email: 'sweep.parent@example.com', name: 'Meera Parent' },
    { role: 'teacher', email: 'sweep.teacher@example.com', name: 'Rahul Teacher' },
    { role: 'institution_admin', email: 'sweep.admin@example.com', name: 'Anita Admin' },
  ];

  for (const { role, email, name } of roles) {
    it(`${role}: boots the real portal, no dead buttons, no session-token errors`, async () => {
      await signupConfirmed(role, email, name);
      await boot();

      // New accounts land on the 3-step onboarding wizard — drive it (it is
      // part of the real, wired journey) and land on the role's own portal.
      await completeOnboarding(role);

      // Auth gate passed → the role's own portal is on screen.
      await waitFor(() => expect(document.body.textContent).toMatch(ROLE_MARKER[role]), {
        timeout: 20000,
      });
      // Login card is gone.
      expect(screen.queryByRole('button', { name: /Create Account/i })).toBeNull();

      await act(async () => {
        await clickEveryButton();
      });

      // A full sweep finished without tripping any golden assertion.
      expect(true).toBe(true);
    }, 90000);
  }
});
