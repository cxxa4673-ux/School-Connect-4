/**
 * @vitest-environment jsdom
 *
 * DEMO LENS REGRESSION — the bug that kept coming back.
 *
 * "Demo account load ho raha hai, par jo bhi profile kholo: Something went
 * wrong." The demo stores its rows exactly like Postgres (snake_case) while the
 * real read path ends with `dbToRow()` (camelCase). The demo branch returned the
 * raw rows, so every screen read `duration_minutes` where it expected
 * `durationMinutes` and the ErrorBoundary caught the rest.
 *
 * This suite pins every half of the contract:
 *   1. a demo read returns the same shape a real read does;
 *   2. a demo write lands in Postgres shape, so the classroom readers still
 *      find `batch_id` / `class_date`;
 *   3. each of the four lenses boots and renders EVERY screen its role may
 *      open, without the error boundary and without leaking another role's home;
 *   4. the sidebar card loads the school and the demo strip switches through
 *      all four lenses — from INSIDE the campus console, where the shared
 *      chrome (and with it the old strip) no longer exists — and "Exit demo"
 *      returns to the visitor's own account;
 *   5. a roster row opens a real student profile;
 *   6. signing out clears the in-browser school, so the next account on the
 *      same tab cannot read the previous visitor's fake data.
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { waitFor, cleanup, act, fireEvent, within } from '@testing-library/react';

vi.mock('../../services/analytics', () => ({ trackEvent: vi.fn(), initAnalytics: vi.fn() }));

vi.stubEnv('VITE_SUPABASE_URL', '');
vi.stubEnv('VITE_SUPABASE_ANON_KEY', '');

import { boot, signupConfirmed, goToView, assertCleanScreen, ROLE_MARKER } from './sweepUtils';
import { markOnboardingComplete } from '../../context/AppContext';
import { ensureDemoStore, clearDemoStore, readDemoTable, writeDemoTable } from '../demoLocalStore';
import { writeDemoSession, type DemoLens } from '../demoSession';
import { listLocalProfilesByRole } from '../../services/authService';
import { fetchCollection } from '../../services/dataService';
import type { AppView } from '../../context/AppContext';
import { VIEW_ROLES } from '../viewRoute';

const OWNER_EMAIL = 'demo.owner@example.com';

/** Text that proves the lens is really on screen (its own home). */
const LENS_MARKER: Record<DemoLens, RegExp> = {
  admin: /Campus dashboard|at a glance|Invite a student/i,
  teacher: /Faculty Dashboard|Faculty Overview|My Batches/i,
  student: /Welcome back|Launch Live CBT Mock Test|Solve PYQs|Daily Prep Streak/i,
  parent: /Child Live Overview|Link child to view details/i,
};

/** The role a persona wears inside each lens. */
const LENS_ROLE: Record<DemoLens, 'institution_admin' | 'teacher' | 'student' | 'parent'> = {
  admin: 'institution_admin',
  teacher: 'teacher',
  student: 'student',
  parent: 'parent',
};

/**
 * Views that are only meaningful with a record id in the URL (`?id=…`) or that
 * start live work on load. They are covered by their own focused suites; a bare
 * navigation here would measure the empty state, not the lens.
 */
const NEEDS_A_RECORD = new Set<AppView>(['test-result', 'cbt-live', 'institute-profile']);

/**
 * EVERY screen the persona's role may open — taken from the app's own router
 * table, so a new view is swept automatically instead of being forgotten here.
 */
const LENS_VIEWS: Record<DemoLens, AppView[]> = {
  admin: VIEW_ROLES.institution_admin.filter((v) => !NEEDS_A_RECORD.has(v)),
  teacher: VIEW_ROLES.teacher.filter((v) => !NEEDS_A_RECORD.has(v)),
  student: VIEW_ROLES.student.filter((v) => !NEEDS_A_RECORD.has(v)),
  parent: VIEW_ROLES.parent.filter((v) => !NEEDS_A_RECORD.has(v)),
};

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  clearDemoStore();
  window.history.replaceState({}, '', '/');
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('demo school — every lens renders like a real portal', () => {
  it('a demo read comes back in the same shape as a real read', async () => {
    ensureDemoStore('shape-owner');
    // Stored rows are Postgres-shaped…
    const raw = readDemoTable('tests') || [];
    expect(raw.length).toBeGreaterThan(0);
    expect(Object.keys(raw[0])).toContain('duration_minutes');
    expect(Object.keys(raw[0])).not.toContain('durationMinutes');

    // …and the data layer hands the UI camelCase, exactly like Supabase.
    const tests = await fetchCollection<Record<string, unknown>>('tests');
    expect(tests.length).toBeGreaterThan(0);
    expect(tests[0].durationMinutes).toBeDefined();
    expect(tests[0].duration_minutes).toBeUndefined();

    const attempts = await fetchCollection<Record<string, unknown>>('testAttempts');
    expect(attempts[0].userId).toBeDefined();
    expect(attempts[0].questionResponses).toBeDefined();

    const institution = await fetchCollection<Record<string, unknown>>('institution');
    expect(institution).toHaveLength(1);
    expect(institution[0].schoolConnectId).toBeDefined();
    expect(institution[0].enrolledStudents).toBeDefined();
  });

  it('a write keeps the stored row Postgres-shaped (filters still match)', async () => {
    const school = ensureDemoStore('write-owner');
    const channelId = school.channels[0]?.id;
    expect(channelId).toBeTruthy();

    const { writeDemoTable } = await import('../demoLocalStore');
    const written = writeDemoTable('chat_messages', [
      { id: 'demo_local_m1', channelId, senderId: 'x', senderName: 'X', text: 'hello', timestamp: '10:00 AM' },
    ]);
    expect(written).toBe(true);

    // A snake_case filter must still find the row written from camelCase state.
    const found = readDemoTable('chat_messages', { channel_id: channelId }) || [];
    expect(found.some((row) => row.id === 'demo_local_m1')).toBe(true);
  });

  it('loads the school from the sidebar card and switches through every lens', async () => {
    await signupConfirmed('student', OWNER_EMAIL, 'Demo Owner');
    const ownerId = listLocalProfilesByRole('student')[0].id;
    markOnboardingComplete(ownerId);
    localStorage.setItem(`sc_demo_allowed_${ownerId}`, '1');

    await boot();

    // 1. The card the visitor actually sees, and the button they click.
    const card = await waitFor(() => {
      const el = document.querySelector('[aria-label="Demo school"]');
      expect(el).not.toBeNull();
      return el as HTMLElement;
    }, { timeout: 30000 });
    fireEvent.click(within(card).getByRole('button', { name: /load demo school/i }));

    // 2. The Principal lens must open (its console replaces the whole shell).
    await waitFor(() => expect(document.body.textContent).toMatch(LENS_MARKER.admin), { timeout: 40000 });
    assertCleanScreen();

    // 3. The demo strip must survive INTO the console. It used to exist only in
    //    the shared shell, which the campus/faculty consoles replace — so the
    //    Principal lens was a one-way door with no way to try another role.
    const stripInConsole = document.querySelector('[aria-label="Demo role"]');
    expect(stripInConsole, 'no demo strip inside the institution console').not.toBeNull();

    // 4. Every other lens, by clicking the strip — the user's exact flow.
    for (const lens of ['teacher', 'student', 'parent', 'admin'] as DemoLens[]) {
      const strip = await waitFor(() => {
        const el = document.querySelector('[aria-label="Demo role"]');
        expect(el).not.toBeNull();
        return el as HTMLElement;
      }, { timeout: 20000 });
      const label = { admin: 'Principal (office)', teacher: 'Teacher', student: 'Student', parent: 'Parent' }[lens];
      fireEvent.click(within(strip).getByTitle(`View the demo as ${label}`));
      await waitFor(() => expect(document.body.textContent).toMatch(LENS_MARKER[lens]), { timeout: 30000 });
      // The switched-to lens' own home, not a leftover of the previous one.
      assertCleanScreen();
      expect(document.querySelector('[aria-label="Demo role"]')).not.toBeNull();
    }

    // 5. And the way OUT must work from inside a console: the visitor's own
    //    account, their own home, no "that screen stayed locked" notice left
    //    behind by the persona's URL.
    const strip = document.querySelector('[aria-label="Demo role"]') as HTMLElement;
    fireEvent.click(within(strip).getByRole('button', { name: /exit demo/i }));
    await waitFor(() => expect(document.querySelector('[aria-label="Demo role"]')).toBeNull(), { timeout: 20000 });
    await waitFor(() => expect(document.body.textContent).toMatch(/dashboard|study|Launch Live|Solve PYQs/i), { timeout: 20000 });
    expect(document.body.textContent).not.toMatch(/stayed locked/i);
    assertCleanScreen();
  }, 180_000);

  it('signs out of a demo lens without leaving the fake school in memory', async () => {
    await signupConfirmed('student', OWNER_EMAIL, 'Demo Owner');
    const ownerId = listLocalProfilesByRole('student')[0].id;
    markOnboardingComplete(ownerId);
    localStorage.setItem(`sc_demo_allowed_${ownerId}`, '1');
    const school = ensureDemoStore(ownerId);
    writeDemoSession({
      lens: 'admin',
      ownerId,
      institutionCode: school.institutionCode,
      schoolName: school.schoolName,
      personaId: school.personas.admin.id,
    });

    await boot();
    await waitFor(() => expect(document.body.textContent).toMatch(LENS_MARKER.admin), { timeout: 40000 });
    expect(readDemoTable('profiles')?.length || 0).toBeGreaterThan(0);

    // The console's own Sign out — the exit a real visitor uses.
    const signOut = Array.from(document.querySelectorAll('button')).find((b) =>
      /^(Sign out|Sign Out|Logout|Log out)$/i.test((b.textContent || '').trim())
    );
    expect(signOut, 'no Sign out control in the demo console').toBeTruthy();
    await act(async () => {
      fireEvent.click(signOut as HTMLElement);
      await new Promise((r) => setTimeout(r, 1500));
    });

    // The store is module-level, not React state: without an explicit teardown
    // the NEXT account on this tab read the previous visitor's fake school.
    expect(readDemoTable('profiles')).toBeNull();
    expect(document.body.textContent).not.toMatch(LENS_MARKER.admin);
  }, 120_000);

  it('opens a student profile from the Principal lens roster', async () => {
    await signupConfirmed('student', OWNER_EMAIL, 'Demo Owner');
    const ownerId = listLocalProfilesByRole('student')[0].id;
    markOnboardingComplete(ownerId);
    localStorage.setItem(`sc_demo_allowed_${ownerId}`, '1');
    const school = ensureDemoStore(ownerId);
    writeDemoSession({
      lens: 'admin',
      ownerId,
      institutionCode: school.institutionCode,
      schoolName: school.schoolName,
      personaId: school.personas.admin.id,
    });

    await boot();
    await waitFor(() => expect(document.body.textContent).toMatch(LENS_MARKER.admin), { timeout: 40000 });

    await goToView('institution-students');
    assertCleanScreen();

    // "jo bhi profile kholo": the roster's own Open action renders a real
    // student record — attendance heat map, campus record, marks — from the
    // in-browser demo tables.
    const open = Array.from(document.querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === 'Open'
    );
    expect(open, 'the roster rendered no Open action').toBeTruthy();
    await act(async () => {
      fireEvent.click(open as HTMLElement);
      await new Promise((r) => setTimeout(r, 250));
    });
    await waitFor(() => expect(document.querySelector('#inst-student-title')).not.toBeNull(), { timeout: 20000 });
    expect(document.body.textContent).toMatch(/Attendance/i);
    expect(document.body.textContent).toMatch(/Campus record|Papers taken/i);
    assertCleanScreen();
  }, 120_000);

  it('all four lenses boot, render their screens, and never hit the error boundary', async () => {
    await signupConfirmed('student', OWNER_EMAIL, 'Demo Owner');
    const ownerId = listLocalProfilesByRole('student')[0].id;
    expect(ownerId).toBeTruthy();
    markOnboardingComplete(ownerId);
    localStorage.setItem(`sc_demo_allowed_${ownerId}`, '1');

    for (const lens of ['admin', 'teacher', 'student', 'parent'] as DemoLens[]) {
      // Each lens boots exactly like a returning visitor: the session remembers
      // the lens, the school is rebuilt in the browser, the app restores it.
      cleanup();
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
      await waitFor(() => expect(document.body.textContent).toMatch(LENS_MARKER[lens]), { timeout: 30000 });
      assertCleanScreen();

      for (const view of LENS_VIEWS[lens]) {
        await goToView(view);
        assertCleanScreen();
      }
    }
  }, 240_000);
});
