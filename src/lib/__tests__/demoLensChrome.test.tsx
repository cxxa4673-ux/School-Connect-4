/**
 * @vitest-environment jsdom
 *
 * THE DEMO'S CHROME — "am I in the demo, and can I get anywhere?"
 *
 * Two complaints from a real walk-through, both about the frame rather than the
 * data:
 *
 *   1. The Student and Parent lenses did not look like the demo. The strip said
 *      "Demo", but the workspace under it carried the persona's name, ID and
 *      exam target, which reads as *your own account* — so the strip now names
 *      the persona and says the real account is untouched.
 *   2. The sidebar showed no links. The rail is a flex column: the nav scrolls,
 *      the footer does not — and in demo mode the footer carried the full demo
 *      card (four counts + four role buttons + Exit/Remove). On a 700px window
 *      that left the nav ~150px, so a learner saw the heading and then the
 *      footer. The teacher and principal desks have their own rail, which is
 *      why only the learner lenses looked broken.
 *
 * These tests boot the real app in each lens and read the rendered rail.
 */
import { describe, expect, it, beforeEach, afterEach, vi } from 'vitest';
import { act, cleanup } from '@testing-library/react';

vi.mock('../../services/analytics', () => ({ trackEvent: vi.fn(), initAnalytics: vi.fn() }));
vi.stubEnv('VITE_SUPABASE_URL', '');
vi.stubEnv('VITE_SUPABASE_ANON_KEY', '');

import { boot } from './sweepUtils';
import { markOnboardingComplete } from '../../context/AppContext';
import { ensureDemoStore, clearDemoStore } from '../demoLocalStore';
import { writeDemoSession, type DemoLens } from '../demoSession';
import { listLocalProfilesByRole } from '../../services/authService';

const sidebarText = (): string =>
  (document.querySelector('#core-navigation-sidebar')?.textContent || '').replace(/\s+/g, ' ');

const barText = (): string => {
  // The strip is the only element whose accessible name group is "Demo role".
  const group = document.querySelector('[aria-label="Demo role"]');
  // The strip is found by its own hook, not by a palette class: its colours
  // are fixed hex values now so it reads the same inside a dark desk.
  return (group?.closest('[data-demo-lens-bar]')?.textContent || '').replace(/\s+/g, ' ');
};

async function bootLens(lens: DemoLens) {
  const auth = await import('../../services/authService');
  const role = lens === 'parent' ? 'parent' : lens === 'teacher' ? 'teacher' : 'student';
  const email = `chrome.${lens}@example.com`;
  const res = await auth.signup({
    email,
    password: 'Str0ng!passw0rd',
    name: 'Chrome Probe',
    role,
    accountType: 'independent',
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
  return school;
}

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

describe('demo chrome — the rail stays usable inside a lens', () => {
  it('keeps the student’s full navigation in the sidebar', async () => {
    const school = await bootLens('student');
    const rail = sidebarText();

    // The heading alone is not navigation — these are the destinations.
    expect(rail).toContain('Core Navigation');
    expect(rail).toContain('Dashboard');
    expect(rail).toContain('Syllabus Tracker');
    expect(rail).toContain('Book Store');
    expect(rail).toContain('Tools & Performance');
    expect(rail).toContain('Community');

    // …and the demo card did not push them out: inside a lens it is one line.
    expect(rail).toContain('Demo school');
    expect(rail).toContain(school.schoolName);
    expect(rail).not.toContain('Principal (office)');
  });

  it('keeps the parent’s full navigation in the sidebar', async () => {
    await bootLens('parent');
    const rail = sidebarText();

    expect(rail).toContain('Parental Guard Portal');
    expect(rail).toContain('Child Live Overview');
    expect(rail).toContain('AI Progress Guard Reports');
    expect(rail).toMatch(/CBT Test Scorecards/);
    expect(rail).toContain('Demo school');
  });

  it('names the persona in the demo strip so it cannot be read as your account', async () => {
    const school = await bootLens('student');
    const bar = barText();

    expect(bar).toContain('Demo');
    expect(bar).toContain(school.schoolName);
    expect(bar).toContain(school.personas.student.name);
    // The promise the strip has to make — and the button that keeps it.
    expect(bar).toContain('your own account is untouched');
    expect(bar).toContain('Exit demo');
  });

  it('shows the learner their own syllabus percentage, not the empty catalogue', async () => {
    const school = await bootLens('student');
    const rail = sidebarText();
    const match = rail.match(/Syllabus Tracker(\d+)%/);
    expect(match, 'the sidebar has no syllabus badge').toBeTruthy();
    const percent = Number(match![1]);
    // 0% is the bug this test exists for: the shared catalogue carries no ticks.
    expect(percent).toBeGreaterThan(0);
    expect(percent).toBeLessThan(100);

    // …and it is the student's own record being counted.
    const record = school.study.studentSyllabusRecords.find(
      (row) => row.studentId === school.personas.student.id,
    )!;
    const done = record.chapters.reduce((n, ch) => n + ch.topics.filter((t) => t.completed).length, 0);
    const total = record.chapters.reduce((n, ch) => n + ch.topics.length, 0);
    expect(percent).toBe(Math.round((done / total) * 100));
  });
});
