/**
 * @vitest-environment jsdom
 *
 * SYSTEM-WIDE proof for the school / prep track split (design 2026-10-15).
 *
 * The user's complaint was not "the PYQ screen is wrong" — it was "a student who
 * studies only for school must not be shown exam content ANYWHERE". So this
 * boots the REAL app (real providers, real lazy views, real router guard) as a
 * school-only student and walks the shell: dashboard, sidebar, navbar, mobile
 * tab, and two forced URLs. A unit test on `trackRules` cannot prove the shell
 * actually hides these; this can.
 *
 * The second half pins the other half of the design: the exam SWITCH is a view
 * switch and must never rewrite the profile, while "Add another exam" is the one
 * explicit enrolment action and must ADD to the prep list instead of replacing.
 */
import React from 'react';
import { ThemeProvider } from '../../context/ThemeContext';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  render,
  screen,
  waitFor,
  cleanup,
  act,
  fireEvent,
  within,
} from '@testing-library/react';

vi.mock('../../services/analytics', () => ({ trackEvent: vi.fn(), initAnalytics: vi.fn() }));
vi.stubEnv('VITE_SUPABASE_URL', '');
vi.stubEnv('VITE_SUPABASE_ANON_KEY', '');

/** Class 12, enrolled in NOTHING: the "sirf class padhta hoon" account. */
const SCHOOL_ONLY = {
  id: 'user_school_only_e2e',
  name: 'School Only Riya',
  email: 'school.only@example.com',
  role: 'student' as const,
  accountType: 'independent' as const,
  standardClass: 'Class 12',
  targetExam: 'Boards' as const,
  enrolledExams: [] as const,
};

/** Two exams on the track — the plural prep track, not a single slot. */
const PREP_STUDENT = {
  id: 'user_prep_e2e',
  name: 'Prep Track Aarav',
  email: 'prep.track@example.com',
  role: 'student' as const,
  accountType: 'independent' as const,
  standardClass: 'Class 12',
  targetExam: 'JEE Main' as const,
  enrolledExams: ['JEE Main', 'NEET UG'] as const,
};

const boot = async (
  user: typeof SCHOOL_ONLY | typeof PREP_STUDENT,
  view = 'dashboard',
) => {
  window.history.replaceState({}, '', `/?view=${view}`);
  const { createLocalDevSession } = await import('../../services/authService');
  createLocalDevSession({ ...user } as never);
  const { markOnboardingComplete } = await import('../../context/AppContext');
  markOnboardingComplete(user.id);
  localStorage.setItem('sc_exams', JSON.stringify(['JEE Main', 'NEET UG', 'WBJEE']));
  const App = (await import('../../App')).default;
  await act(async () => {
    render(
      <ThemeProvider>
        <App />
      </ThemeProvider>,
    );
  });
};

const settle = async (ms = 900) => {
  await act(async () => {
    await new Promise((r) => setTimeout(r, ms));
  });
};

const text = () => (document.body.textContent || '').replace(/\s+/g, ' ');
const savedProfile = () =>
  JSON.parse(localStorage.getItem('sc_currentUser') || '{}') as {
    targetExam?: string;
    enrolledExams?: string[];
  };

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  window.history.replaceState({}, '', '/');
});

afterEach(() => cleanup());

describe('a school-only student is never shown exam content (real app)', () => {
  it('a graduate student never gets a fabricated school or Boards dashboard', async () => {
    await boot({ ...SCHOOL_ONLY, standardClass: 'Graduate / Other' });
    await waitFor(() => expect(text()).toMatch(/School Only Riya/), { timeout: 30000 });
    await settle(1400);
    expect(screen.getByRole('heading', { name: 'Student Dashboard' })).toBeTruthy();
    expect(screen.getByTitle(/Study track: Independent study/)).toBeTruthy();
    expect(text()).not.toMatch(/School track|School \/ class study|Boards Prep Dashboard|Class 1–8 ka scope/);
    expect(text()).toMatch(/Independent study/);
  }, 60000);

  it('dashboard, sidebar, navbar and mobile nav all stay on the school track', async () => {
    await boot(SCHOOL_ONLY);
    await waitFor(() => expect(text()).toMatch(/School Only Riya/), { timeout: 30000 });
    // The wizard/first paint settles a beat after the identity appears.
    await settle(1400);

    // ── Dashboard ──────────────────────────────────────────────────────────
    expect(screen.queryByText(/Solve PYQs/)).toBeNull();
    expect(screen.queryByText(/High-Yield PYQs Explorer/)).toBeNull();
    expect(screen.queryByText('Solved Papers')).toBeNull();
    expect(text()).toMatch(/Class study/);
    // …and the school-side work they DO have is on screen.
    expect(text()).toMatch(/Syllabus Tracker/);
    expect(text()).toMatch(/Study chapters/);

    // ── Sidebar (absence is proven against a rail that IS rendering) ───────
    expect(text()).toMatch(/Mind Map & Flashcards/);
    expect(text()).not.toMatch(/Previous Year Questions \(PYQs\)/);
    // No school linked yet → no Classroom Tests entry either.
    expect(text()).not.toMatch(/Classroom Tests/);

    // ── Navbar ────────────────────────────────────────────────────────────
    expect(screen.queryByTitle('Change Target Exam')).toBeNull();
    expect(screen.getByTitle(/Study track: Class study/)).toBeTruthy();
  }, 60000);

  it('a forced ?view=pyq is refused with the TRACK reason, not an exam', async () => {
    await boot(SCHOOL_ONLY);
    await waitFor(() => expect(text()).toMatch(/School Only Riya/), { timeout: 30000 });
    await settle(1400);

    const { goToView } = await import('./sweepUtils');
    await goToView('pyq' as never);
    await settle(600);

    // Landed on their own home, URL corrected…
    expect(window.location.search).toBe('?view=dashboard');
    const banner = document.querySelector('[data-blocked-view]');
    expect(banner).toBeTruthy();
    expect(banner?.getAttribute('data-blocked-view')).toBe('pyq');
    // …and told WHY, in track terms, instead of the generic role wording.
    expect(banner?.textContent).toMatch(/belongs to the exam-prep track/i);
    expect(banner?.textContent).not.toMatch(/stayed locked for your student account/i);
  }, 60000);

  it('the Test Series screen serves the SCHOOL feed — not another exam’s papers', async () => {
    await boot(SCHOOL_ONLY);
    await waitFor(() => expect(text()).toMatch(/School Only Riya/), { timeout: 30000 });
    await settle(1400);

    const { goToView } = await import('./sweepUtils');
    await goToView('test-series' as never);
    await waitFor(() => expect(text()).toMatch(/Classroom Tests/), { timeout: 20000 });

    // The school-side heading for an account with no institution…
    expect(text()).toMatch(/Your class & board practice papers/);
    // …and none of the prep-side machinery (mock builder, exam collections).
    expect(text()).not.toMatch(/Mock Tests & Series/);
    expect(text()).not.toMatch(/Standard Mock Tests & AI Boosters/);
    expect(text()).not.toMatch(/Explore test collections/);
    // Their own scorecards/history stay reachable.
    expect(text()).toMatch(/Practice papers|Launch a School Paper/);
  }, 60000);
});

describe('the exam switch is a VIEW switch; only “Add another exam” enrols', () => {
  it('looking at another exam leaves the profile untouched', async () => {
    await boot(PREP_STUDENT);
    await waitFor(() => expect(text()).toMatch(/Prep Track Aarav/), { timeout: 30000 });
    await settle(1400);

    expect(savedProfile().enrolledExams).toEqual(['JEE Main', 'NEET UG']);
    expect(savedProfile().targetExam).toBe('JEE Main');

    fireEvent.click(await screen.findByTitle('Change Target Exam'));
    const dropdown = (await screen.findByText('Your exams')).parentElement as HTMLElement;
    fireEvent.click(within(dropdown).getByRole('button', { name: 'NEET UG' }));
    await settle(500);

    // The VIEW moved — the per-account device key is written by AppContext's
    // save effect (JSON, because every `saveLocal` value is stringified), which
    // is what keeps the view across a refresh WITHOUT touching the profile.
    expect(
      JSON.parse(localStorage.getItem(`sc_currentExam_${PREP_STUDENT.id}`) || 'null'),
    ).toBe('NEET UG');
    expect(await screen.findByTitle('Change Target Exam')).toBeTruthy();
    // …and the prep track is exactly what it was: nothing added, nothing
    // replaced. (This is the bug the old single-field design had — looking at an
    // exam used to overwrite `targetExam`, and the first cut of this change
    // enrolled the student in whatever they merely viewed.)
    expect(savedProfile().enrolledExams).toEqual(['JEE Main', 'NEET UG']);
    expect(savedProfile().targetExam).toBe('JEE Main');
  }, 60000);

  it('“Add another exam” ADDS to the list and keeps both previous exams', async () => {
    await boot(PREP_STUDENT);
    await waitFor(() => expect(text()).toMatch(/Prep Track Aarav/), { timeout: 30000 });
    await settle(1400);

    fireEvent.click(await screen.findByTitle('Change Target Exam'));
    const dropdown = (await screen.findByText('Add another exam')).parentElement as HTMLElement;
    fireEvent.click(within(dropdown).getByRole('button', { name: 'WBJEE' }));
    await settle(600);

    // The new exam leads (it is the one being prepared for now) and the other
    // two are still there — REPLACING them is exactly what used to happen.
    expect(savedProfile().enrolledExams).toEqual(['WBJEE', 'JEE Main', 'NEET UG']);
    expect(savedProfile().targetExam).toBe('WBJEE');
  }, 60000);
});
