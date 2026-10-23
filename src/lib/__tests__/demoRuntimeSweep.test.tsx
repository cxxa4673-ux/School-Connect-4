/** @vitest-environment jsdom */
/**
 * DEMO RUNTIME SWEEP — every lens, every screen, with the console watched.
 *
 * The other sweeps assert what is VISIBLE (no dead-ends, no crash card, real
 * hrefs). They are blind to the things a screen says to the console while it
 * renders: a list without keys, a state update during render, an effect that
 * re-renders itself, a NaN in a style, a nested <form>. Those are real defects
 * even when the pixels look fine — and the user reported exactly the class of
 * bug that hides there ("bar bar mera account refresh ho jata hai").
 *
 * This suite boots a real demo school for each lens, walks the screens that
 * lens owns, and fails on any console error that is not in the known-benign
 * list (jsdom limitations, act() noise, font/network) — quoting the screen.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, screen, waitFor } from '@testing-library/react';

vi.mock('../../services/analytics', () => ({ trackEvent: vi.fn(), initAnalytics: vi.fn() }));
vi.stubEnv('VITE_SUPABASE_URL', '');
vi.stubEnv('VITE_SUPABASE_ANON_KEY', '');

import { boot, goToView } from './sweepUtils';
import { markOnboardingComplete } from '../../context/AppContext';
import { clearDemoStore, ensureDemoStore } from '../demoLocalStore';
import { writeDemoSession, type DemoLens } from '../demoSession';
import { listLocalProfilesByRole } from '../../services/authService';

/**
 * Lines the ENVIRONMENT prints, not the app. Anything else is a defect.
 * Keep this list short and specific — a broad pattern here is how a real
 * warning gets silenced forever.
 */
const BENIGN: RegExp[] = [
  /Not implemented:/,
  /Not implemented: navigation/,
  /Not implemented: Window's scrollTo/,
  /Please use the `legacy` build/,
  /not wrapped in act\(/,
  /Failed to load resource/,
  /Cross origin|CORS/i,
  /ECONNREFUSED|fetch failed|NetworkError/i,
  /ResizeObserver loop/i,
  /Could not parse CSS/i,
  /React Router|useLayoutEffect does nothing on the server/,
  /Error: Uncaught \[TypeError: .*matchMedia/,
];

const isBenign = (line: string) => BENIGN.some((re) => re.test(line));

/** Screens each lens actually owns. The rest are another role's portal. */
const SCREENS: Record<DemoLens, string[]> = {
  admin: [
    'institution-portal',
    'institution-students',
    'institution-faculty',
    'institution-batches',
    'institution-tests',
    'institution-attendance',
    'institution-timetable',
    'institution-audit',
    'institution-settings',
  ],
  teacher: [
    'teacher-portal',
    'teacher-batches',
    'teacher-create-test',
    'teacher-gradebook',
    'teacher-attendance',
    'teacher-assignments',
    'teacher-plans',
    'teacher-performance',
  ],
  student: ['dashboard', 'study', 'revise', 'pyq', 'test-series', 'book-store', 'syllabus', 'ncert'],
  parent: ['parent-mirror', 'dashboard'],
};

async function bootDemo(lens: DemoLens) {
  const auth = await import('../../services/authService');
  const role = lens === 'teacher' ? 'teacher' : lens === 'admin' ? 'institution_admin' : 'student';
  const email = `sweep.${lens}@example.com`;
  const res = await auth.signup({
    email,
    password: 'Str0ng!passw0rd',
    name: 'Sweep Demo',
    role,
    accountType: role === 'institution_admin' ? 'institution' : 'independent',
    institutionName: role === 'institution_admin' ? 'Sweep Academy' : undefined,
    targetExam: 'JEE Main',
  });
  await auth.verifyEmailOtp(email, res.devOtp as string);
  const ownerId = listLocalProfilesByRole(role)[0].id;
  markOnboardingComplete(ownerId);
  localStorage.setItem(`sc_demo_allowed_${ownerId}`, '1');
  clearDemoStore();
  const school = ensureDemoStore(ownerId);
  writeDemoSession({
    lens,
    ownerId,
    institutionCode: school.institutionCode,
    schoolName: school.schoolName,
    personaId: school.personas[lens].id,
  });
  await boot();
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 2500));
  });
}

let captured: string[] = [];
let restoreError: (() => void) | null = null;

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  window.history.replaceState({}, '', '/');
  captured = [];
  const original = console.error;
  console.error = (...args: unknown[]) => {
    captured.push(args.map((a) => (a instanceof Error ? `${a.name}: ${a.message}` : String(a))).join(' '));
    original(...(args as []));
  };
  restoreError = () => {
    console.error = original;
  };
});

afterEach(() => {
  restoreError?.();
  cleanup();
  vi.clearAllMocks();
});

describe('demo lenses render without console errors', () => {
  for (const lens of ['admin', 'teacher', 'student', 'parent'] as DemoLens[]) {
    it(`${lens}: every owned screen renders quietly`, async () => {
      await bootDemo(lens);
      const problems: string[] = [];

      for (const view of SCREENS[lens]) {
        captured = [];
        await goToView(view as never);
        await act(async () => {
          await new Promise((resolve) => setTimeout(resolve, 220));
        });
        // One more tick: effects that schedule state land here.
        await act(async () => {
          await new Promise((resolve) => setTimeout(resolve, 120));
        });

        const bad = captured
          .join('\n')
          .split('\n')
          .map((line) => line.trim())
          .filter((line) => line && !isBenign(line));
        if (bad.length) problems.push(`\n[${lens} → ${view}]\n  ${bad.join('\n  ')}`);

        // The lens itself must still be on screen after the trip: the role
        // switcher and its way out are part of the strip, whatever the screen.
        // Exactly ONE strip: the card's own lens picker carries a different
        // accessible name, so two "Demo role" groups on one screen is a
        // duplicate-announcement bug, not a layout variant.
        expect(
          document.querySelectorAll('[aria-label="Demo role"]').length,
          `${lens} → ${view}: expected exactly one demo strip`,
        ).toBe(1);
        expect(screen.queryByRole('button', { name: /Exit demo/i })).toBeTruthy();

        // A crashed screen still counts as a failure even without console noise.
        expect(
          document.querySelector('[data-testid="view-error"]'),
          `${lens} crashed into the view-error card on ${view}`,
        ).toBeNull();

        // Values a person must never read. Every one of these is a formatting
        // bug that ships silently: NaN in a score, "undefined" in a name,
        // "[object Object]" in a label, an Invalid Date in a register.
        const visible = (document.body.textContent || '').replace(/\s+/g, ' ');
        for (const bad of [/\bNaN\b/, /\bundefined\b/, /\[object Object\]/, /Invalid Date/]) {
          expect(visible, `${lens} → ${view} shows ${bad}`).not.toMatch(bad);
        }
      }

      expect(problems.join('\n'), 'console errors while rendering').toBe('');
    }, 300_000);
  }
});
