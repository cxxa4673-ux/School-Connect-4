/**
 * @vitest-environment jsdom
 *
 * THE LEARNER LENSES — pinned end to end.
 *
 * The demo's admin and teacher consoles were always full: 349 profiles, a
 * register, assignments, a gradebook. The two LEARNER lenses were the ones that
 * kept opening empty, because everything a learner reads (scorecards, syllabus
 * ticks, bookmarks, goals, flashcards, friends, groups, forum, book store,
 * mind maps, chat) comes from a different, quieter set of collections that the
 * demo builder had never filled.
 *
 * This suite boots the REAL app in each learner lens and checks the screens a
 * parent/student actually opens, from the rendered text — not from the store —
 * so a regression in the read path (RLS-shaped filtering, scoping helpers,
 * camelCase conversion, role tabs) fails here.
 */
import { describe, expect, it, beforeEach, afterEach, vi } from 'vitest';
import { act, cleanup, fireEvent, screen } from '@testing-library/react';

vi.mock('../../services/analytics', () => ({ trackEvent: vi.fn(), initAnalytics: vi.fn() }));

vi.stubEnv('VITE_SUPABASE_URL', '');
vi.stubEnv('VITE_SUPABASE_ANON_KEY', '');

import { boot, goToView, assertCleanScreen } from './sweepUtils';
import { markOnboardingComplete } from '../../context/AppContext';
import { ensureDemoStore, clearDemoStore, currentDemoSchool } from '../demoLocalStore';
import { demoInstituteFaculty, demoInstituteListings } from '../demoInstitutes';
import { buildDemoProgressReport } from '../demoParentReport';
import { writeDemoSession, type DemoLens } from '../demoSession';
import { listLocalProfilesByRole } from '../../services/authService';

const mainText = (): string => (document.querySelector('main')?.textContent || '').replace(/\s+/g, ' ');

type LearnerLens = Extract<DemoLens, 'student' | 'parent'>;

async function bootLens(lens: LearnerLens) {
  const auth = await import('../../services/authService');
  const email = 'learner.probe@example.com';
  const res = await auth.signup({
    email,
    password: 'Str0ng!passw0rd',
    name: 'Learner Probe',
    role: lens,
    accountType: 'independent',
    targetExam: 'JEE Main',
  });
  await auth.verifyEmailOtp(email, res.devOtp as string);
  const ownerId = listLocalProfilesByRole(lens as 'student' | 'parent')[0].id;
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
  return { ownerId, school };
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

describe('demo student lens — every learner screen has real rows', () => {
  it('opens on a full dashboard, a book store with stock and a chat with threads', async () => {
    await bootLens('student');
    const dash = mainText();
    expect(dash, 'dashboard did not render').toMatch(/Welcome back|Prep Dashboard|Daily Prep Streak/i);
    // A demo dashboard with 0% and 0/490 was the visible symptom.
    expect(dash).not.toMatch(/Syllabus Completion0%0\s*\/\s*490/);
    assertCleanScreen();

    // Book Store: the browse rule needs storeVisible + approved, which the demo
    // marketplace rows did not carry — the page said "0 materials".
    await goToView('book-store' as never);
    const store = mainText();
    expect(store).not.toMatch(/0 materials/i);
    expect(store).toMatch(/materials/i);

    // Chat: category tabs are only populated by channels that carry the
    // student's ACCOUNT id in participant_ids (not their School-Connect code).
    await goToView('chat' as never);
    const chat = mainText();
    expect(chat).toMatch(/Class Group/i);
    expect(chat).toMatch(/doubt/i);
  }, 180_000);

  it('shows the upcoming test while hiding staff-only draft and closed papers', async () => {
    await bootLens('student');
    await goToView('test-series' as never);
    const series = mainText();
    expect(series).toMatch(/Physics Unit Test 3 — Opens Tomorrow/);
    expect(series).not.toMatch(/Chemistry Pre-Board — Draft for Review/);
    expect(series).not.toMatch(/Mathematics Unit Test 1 — Closed/);
  }, 180_000);

  it('opens AI Tools with saved demo flashcards and quiz history', async () => {
    await bootLens('student');
    await goToView('ai-tools' as never);
    const tools = mainText();
    expect(tools).toMatch(/AI Tools/i);
    expect(tools).toMatch(/Current Electricity — Kirchhoff laws/);
    expect(tools).toMatch(/Electrochemistry — Nernst equation/);
    expect(tools).not.toMatch(/No history yet|No recent/i);
  }, 180_000);

  it('has chapter mind maps, a real question bank and a non-empty directory', async () => {
    await bootLens('student');

    await goToView('mind-maps' as never);
    const maps = mainText();
    expect(maps).not.toMatch(/No mind map yet/i);

    // PYQ analytics used to read "0% of 7 questions" because the only bank the
    // demo had was the seven sample rows.
    await goToView('analytics' as never);
    const analytics = mainText();
    expect(analytics).toMatch(/Question bank coverage|PYQ coverage/i);
    expect(analytics).not.toMatch(/PYQ coverage0%of 7/i);

    // The PYQ explorer used to open on an empty bank: the demo shipped only the
    // seven sample questions the app already had.
    await goToView('pyq' as never);
    expect(mainText()).toMatch(/Physics.*Chapters/i);
    fireEvent.click(screen.getAllByRole('button', { name: /Explore Chapters/i })[0]);
    expect(mainText()).toMatch(/Ray Optics|Current Electricity|Integrals|Solutions/i);

    await goToView('institutes' as never);
    const directory = mainText();
    expect(directory).not.toMatch(/Directory abhi available nahi hai/i);
    expect(directory).toMatch(/institutes/i);
  }, 180_000);
});

describe('demo parent lens — the child is linked and named', () => {
  it('shows the child by name, with scorecards and a ready progress report', async () => {
    await bootLens('parent');
    const mirror = mainText();
    expect(mirror).toMatch(/Child Live Overview/i);
    // "No child linked yet" was a real regression: a link poll that began on the
    // owner account wrote its (empty) list over the persona's children.
    expect(mirror).not.toMatch(/No child linked yet/i);
    // The SC code is a fallback only. The demo roster knows the name.
    expect(mirror).not.toMatch(/SC-STU-\d+’s learning overview/i);

    await goToView('parent-reports' as never);
    const reports = mainText();
    // The report is pre-built from the child's own rows and tagged honestly.
    expect(reports).toMatch(/Progress Guard/);
    expect(reports).toMatch(/Offline estimate|AI-written/);

    await goToView('parent-tests' as never);
    expect(mainText()).toMatch(/Scorecard|accuracy|Test/i);

    await goToView('chat' as never);
    const chat = mainText();
    expect(chat).toMatch(/class teacher|Maths teacher/i);
  }, 180_000);
});

describe('demo parent report — derived, never invented', () => {
  it('counts the syllabus ticks and names the weakest subject', () => {
    const report = buildDemoProgressReport({
      studentName: 'Aarav Sharma',
      today: '2026-10-22',
      attempts: [
        {
          id: 'a1',
          testId: 't1',
          testTitle: 'Physics Mock',
          userId: 'u1',
          userName: 'Aarav Sharma',
          targetExam: 'JEE Main',
          startedAt: '2026-10-10T09:00:00.000Z',
          completedAt: '2026-10-10T10:00:00.000Z',
          totalQuestions: 30,
          attemptedQuestions: 30,
          correctAnswers: 24,
          incorrectAnswers: 6,
          unattempted: 0,
          score: 96,
          maxScore: 120,
          accuracy: 80,
          percentile: null,
          timeSpentSeconds: 3600,
          subjectScores: {
            Physics: { attempted: 30, correct: 24, score: 96, total: 120 },
            Mathematics: { attempted: 20, correct: 8, score: 32, total: 80 },
          },
        },
      ] as never,
      syllabus: [
        { id: 'c1', subject: 'Physics', name: 'Optics', standardClass: 'Class 11', weightagePercent: 6, status: 'In Progress', isHighYield: true, formulaSheetAvailable: true, expectedQuestions: 3, targetExam: 'CBSE', exams: [], institutionId: 'x', topics: [{ id: 't1', name: 'Lens', completed: true }, { id: 't2', name: 'Mirror', completed: false }] },
        { id: 'c2', subject: 'Mathematics', name: 'Integrals', standardClass: 'Class 11', weightagePercent: 6, status: 'Not Started', isHighYield: false, formulaSheetAvailable: true, expectedQuestions: 3, targetExam: 'CBSE', exams: [], institutionId: 'x', topics: [{ id: 't3', name: 'Parts', completed: false }, { id: 't4', name: 'Substitution', completed: false }] },
      ] as never,
    });

    expect(report.source).toBe('local');
    expect(report.generatedDate).toMatch(/2026/);
    expect(report.executiveSummary).toMatch(/Aarav Sharma/);
    expect(report.executiveSummary).toMatch(/1 test attempt/);
    expect(report.executiveSummary).toMatch(/1\/4 topics/);
    expect(report.syllabusDone).toBe(1);
    expect(report.syllabusTotal).toBe(4);
    // Strengths and gaps are the real per-subject splits, not prose.
    expect(report.keyStrengths.join(' ')).toMatch(/Physics: 24\/30/);
    expect(report.areasNeedingSupport.join(' ')).toMatch(/Mathematics: 8\/20/);
    expect(report.note).toMatch(/computed on this device/i);
  });

  it('says so honestly when there is no data yet', () => {
    const report = buildDemoProgressReport({
      studentName: 'No child linked yet',
      attempts: [],
      syllabus: [],
      today: '2026-10-22',
    });
    expect(report.executiveSummary).toMatch(/no test attempts/i);
    expect(report.syllabusDone).toBe(0);
    expect(report.syllabusNote).toMatch(/no chapters/i);
  });
});

describe('demo institute directory', () => {
  it('is empty without a demo school and complete with one', () => {
    clearDemoStore();
    expect(demoInstituteListings()).toBeNull();
    expect(demoInstituteFaculty('demo_ins_bengal_science')).toBeNull();
    ensureDemoStore('directory-owner');
    const listings = demoInstituteListings();
    expect(listings).not.toBeNull();
    expect(listings!.length).toBeGreaterThanOrEqual(3);
    const school = currentDemoSchool();
    expect(listings![0].name).toBe(school?.schoolName);
    // Both badge states are visible, so the difference is demonstrable.
    expect(listings!.some((l) => l.verified)).toBe(true);
    expect(listings!.some((l) => !l.verified)).toBe(true);
    expect(listings!.every((l) => l.batches.length > 0)).toBe(true);
    expect(demoInstituteFaculty('demo_ins_bengal_science')?.length).toBe(6);
    expect(demoInstituteFaculty('real-institution')).toEqual([]);
  });
});
