/** @vitest-environment jsdom */
import React from 'react';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { DailyGoal, Flashcard, SyllabusChapter, Test, TestAttempt } from '../../../types';
import { localDayKey } from '../../../lib/dailyGoals';

/**
 * The supplied mobile dashboard (student/mobile/StudentDashboard.tsx) must keep
 * the mockup's shape while reading only REAL state. These assertions pin the
 * three things that would silently regress:
 *
 *   1. the design's sections exist on a phone (greeting, streak, continue
 *      learning ring, 3-up stats, upcoming test, goals, 48-day heat map);
 *   2. every number comes from the student's own rows — no sample data;
 *   3. the design's chrome is wired to the app: hamburger opens the shared
 *      navigation, goals toggle through `toggleGoal`, tabs route via
 *      `setCurrentView`.
 */
const state = vi.hoisted(() => ({
  currentUser: {
    id: 'student',
    name: 'Aarav Sharma',
    role: 'student',
    accountType: 'independent',
    standardClass: 'Class 12',
    targetExam: 'JEE Main',
    schoolConnectId: 'SC-STU-4821',
    institutionName: 'Delhi Public School',
  },
  institution: null as null | { name: string },
  currentExam: 'JEE Main',
  availableExams: ['JEE Main', 'NEET UG'],
  setCurrentExam: vi.fn(),
  enrollExam: vi.fn(),
  tests: [] as Test[],
  testAttempts: [] as TestAttempt[],
  syllabus: [] as SyllabusChapter[],
  studentSyllabusRecords: [],
  dailyGoals: [] as DailyGoal[],
  channels: [],
  setCurrentView: vi.fn(),
  setIsProfileModalOpen: vi.fn(),
  setIsAIAssistantOpen: vi.fn(),
  toggleGoal: vi.fn(),
  openParentChat: vi.fn(async () => ({ message: 'opened' })),
  openChatWithTeacher: vi.fn(async () => ({ message: 'opened' })),
  isSidebarOpen: false,
  toggleSidebar: vi.fn(),
  setIsSidebarOpen: vi.fn(),
}));
const study = vi.hoisted(() => ({
  flashcards: [] as Flashcard[],
  allSessions: [] as Array<{ id: string; userId: string; day: string; minutes: number }>,
}));
const prep = vi.hoisted(() => ({ events: [] as Array<{ questionId: string; exam: string }> }));

vi.mock('../../../context/AppContext', () => ({ useApp: () => state }));
vi.mock('../../../context/StudyContext', () => ({ useStudy: () => study }));
vi.mock('../../../context/PreparationContext', () => ({ usePreparation: () => prep }));
vi.mock('../../../context/ThemeContext', () => ({ useOptionalTheme: () => undefined }));
vi.mock('../../../lib/studyHandoff', () => ({ requestPyqOpen: vi.fn() }));

import { StudentDashboardMobile } from '../StudentDashboardMobile';

const attempt = (id: string, accuracy: number, daysAgo: number, isSample = false) =>
  ({
    id,
    userId: 'student',
    completedAt: new Date(Date.now() - daysAgo * 86400000).toISOString(),
    attemptedQuestions: 10,
    accuracy,
    isSample,
  }) as TestAttempt;

const chapter = (over: Partial<SyllabusChapter> = {}): SyllabusChapter =>
  ({
    id: 'ch-motion',
    name: 'Rotational Motion',
    subject: 'Physics',
    standardClass: 'Class 12',
    status: 'In Progress',
    weightagePercent: 0,
    isHighYield: false,
    formulaSheetAvailable: false,
    topics: [
      { id: 't1', name: 'Moment of inertia', completed: true },
      { id: 't2', name: 'Torque', completed: false },
    ],
    ...over,
  }) as SyllabusChapter;

beforeEach(() => {
  vi.clearAllMocks();
  // Phone viewport for this suite only. The shared hook reads matchMedia, so
  // every other suite (where jsdom has none) keeps the desktop branch.
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    writable: true,
    value: (query: string) => ({
      matches: query.includes('max-width: 767px'),
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }),
  });
  state.tests = [];
  state.testAttempts = [];
  state.syllabus = [];
  state.studentSyllabusRecords = [];
  state.dailyGoals = [];
  state.channels = [];
  study.flashcards = [];
  study.allSessions = [];
  prep.events = [];
});

afterEach(() => {
  cleanup();
  // Remove the stub so later files in the same worker get jsdom's default.
  delete (window as unknown as { matchMedia?: unknown }).matchMedia;
});

describe('student dashboard — supplied mobile design', () => {
  it('renders the mockup sections with the learner’s own numbers', () => {
    state.syllabus = [chapter()];
    state.dailyGoals = [
      {
        id: 'g1', userId: 'student', date: localDayKey(), title: 'Finish Rotational Motion notes',
        category: 'Revision', targetCount: 1, completedCount: 1, isDone: true, unit: 'chapter',
      } as DailyGoal,
    ];
    state.testAttempts = [attempt('1', 80, 1), attempt('2', 76, 9)];
    study.allSessions = [{ id: 's1', userId: 'student', day: localDayKey(), minutes: 55 }];

    render(<StudentDashboardMobile />);

    // Greeting + streak pill (design: "Hi, Aarav" / "12d streak").
    expect(screen.getByText('Hi, Aarav')).toBeTruthy();
    expect(screen.getByText('1d streak')).toBeTruthy();
    expect(screen.getByText('Class 12 · Delhi Public School')).toBeTruthy();

    // Continue learning binds the in-progress chapter + real topic counts.
    expect(screen.getByText('Rotational Motion')).toBeTruthy();
    expect(screen.getByText('Physics · Class 12 · 1 of 2 topics done')).toBeTruthy();
    expect(screen.getByText('50%')).toBeTruthy(); // 1/2 topics in the ring
    expect(screen.getByRole('button', { name: 'Resume Chapter' })).toBeTruthy();

    // Stats: latest accuracy and the week-over-week delta (both real attempts).
    expect(screen.getByText('80%')).toBeTruthy();
    expect(screen.getByText('+4% wk')).toBeTruthy();

    // Goals are today's own goals, toggled through the app handler.
    fireEvent.click(screen.getByRole('button', { name: 'Mark incomplete: Finish Rotational Motion notes' }));
    expect(state.toggleGoal).toHaveBeenCalledWith('g1');

    // Heat map: 48 cells, the recorded day carries its minutes.
    expect(screen.getByLabelText('Daily study activity for the last 48 days').children).toHaveLength(48);
    expect(document.querySelector(`[aria-label="${localDayKey()}: 55 study minutes"]`)).toBeTruthy();
  });

  it('shows honest empty states instead of fabricated data', () => {
    render(<StudentDashboardMobile />);
    expect(screen.getByText('Start your first chapter')).toBeTruthy();
    expect(screen.getByText('No goals for today. Add one from Daily Goals.')).toBeTruthy();
    expect(screen.getByText('Nothing scheduled — browse the test series.')).toBeTruthy();
    expect(screen.getByText('No tests yet')).toBeTruthy();
    expect(screen.getByText('Start Studying')).toBeTruthy();
  });

  it('keeps the design chrome wired to the real navigation', () => {
    state.syllabus = [chapter()];
    render(<StudentDashboardMobile />);

    // Hamburger → the shared drawer state (app sidebar), not a second router.
    fireEvent.click(screen.getByRole('button', { name: 'Open navigation' }));
    expect(state.toggleSidebar).toHaveBeenCalled();
    const drawer = screen.getByRole('dialog', { name: 'Student navigation' });
    expect(within(drawer).getByText(/Core learning/)).toBeTruthy();
    expect(within(drawer).queryByRole('button', { name: /Previous Year Questions/ })).toBeTruthy();
    fireEvent.click(within(drawer).getByRole('button', { name: /Daily Goals/ }));
    expect(state.setCurrentView).toHaveBeenCalledWith('daily-goals');

    // Bottom tabs: design's five destinations, Home is the current page.
    const tabs = screen.getByRole('navigation', { name: 'Student mobile navigation' });
    expect(within(tabs).getByRole('button', { name: 'Home' }).getAttribute('aria-current')).toBe('page');
    fireEvent.click(within(tabs).getByRole('button', { name: 'Messages' }));
    expect(state.setCurrentView).toHaveBeenCalledWith('doubt-chat');
    fireEvent.click(within(tabs).getByRole('button', { name: 'Open Connect AI Mentor' }));
    expect(state.setIsAIAssistantOpen).toHaveBeenCalledWith(true);

    // Manage goals + resume chapter route to the existing views.
    fireEvent.click(screen.getByRole('button', { name: /Manage goals/ }));
    expect(state.setCurrentView).toHaveBeenCalledWith('daily-goals');
    fireEvent.click(screen.getByRole('button', { name: 'Resume Chapter' }));
    expect(state.setCurrentView).toHaveBeenCalledWith('syllabus');

    // Profile opens the app's one profile modal.
    fireEvent.click(screen.getAllByRole('button', { name: 'Open profile' })[0]);
    expect(state.setIsProfileModalOpen).toHaveBeenCalledWith(true);
  });

  it('closes the drawer from the scrim and from Escape', () => {
    state.isSidebarOpen = true;
    render(<StudentDashboardMobile />);
    fireEvent.click(screen.getByRole('button', { name: 'Open navigation' }));
    fireEvent.click(screen.getByRole('button', { name: 'Close navigation' }));
    expect(screen.queryByRole('dialog', { name: 'Student navigation' })).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Open navigation' }));
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('dialog', { name: 'Student navigation' })).toBeNull();
    expect(state.setIsSidebarOpen).toHaveBeenCalledWith(false);
  });
});
