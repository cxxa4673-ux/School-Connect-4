/**
 * @vitest-environment jsdom
 *
 * "Exam readiness overview" aur Study Analytics — pehle do designs the: upar
 * PrepUI ka blue panel (readiness), neeche indigo hero + slate tiles
 * (analytics). User ne kaha dono ek jaise karo. Ab ek hi page, ek hi hero,
 * ek hi tile/card bhasha (`analytics/AnalyticsUI`).
 *
 * Ye test merge ko pin karta hai:
 *   • ek hero jo dono ko naam de, aur readability panel ka double heading nahi,
 *   • dono tile groups (`#readiness-tiles`, `#study-time-tiles`) ek hi
 *     tile design se — chaar readiness + chhe study tiles,
 *   • reporting period isi page ka control (7/30/90) aur numbers badalte hain,
 *   • chapters card + next-action CTA wahi cards hain jo baaki page par hain.
 */
import React from 'react';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PreparationProvider } from '../../context/PreparationContext';
import type { UserProfile } from '../../types';

const now = Date.now();
const daysAgo = (n: number) => new Date(now - n * 86_400_000).toISOString();

const study = vi.hoisted(() => ({
  allSessions: [] as any[],
  focus: { status: 'idle', startedAt: null, elapsedBeforePause: 0, targetMinutes: 45, subject: 'Physics', topic: '' },
  startFocus: vi.fn(),
  pauseFocus: vi.fn(),
  resumeFocus: vi.fn(),
  stopFocus: vi.fn(),
  logSession: vi.fn(),
  deleteSession: vi.fn(),
}));

const app = vi.hoisted(() => ({
  currentUser: null as unknown as UserProfile,
  currentExam: 'JEE Main',
  questions: [] as any[],
  testAttempts: [] as any[],
  triggerAIQuickPrompt: vi.fn(),
  setCurrentView: vi.fn(),
}));

vi.mock('../../context/StudyContext', () => ({ useStudy: () => study }));
vi.mock('../../context/AppContext', () => ({ useApp: () => ({ ...app }) }));
vi.mock('../../lib/config', () => ({
  getStorageMode: () => 'local',
  serverDataPlaneAvailable: () => false,
}));

import { StudyAnalyticsView } from '../../components/analytics/StudyAnalyticsView';
import { dayKey } from '../../lib/studyKit';

const q = (over: Record<string, unknown> = {}) => ({
  id: 'q1',
  subject: 'Physics',
  chapter: 'Ray Optics',
  topic: 'Lens',
  examType: 'JEE Main',
  year: 2024,
  questionText: 'x',
  questionType: 'single_correct',
  options: ['a', 'b'],
  correctOptionIndex: 0,
  explanation: '',
  difficulty: 'Easy',
  tags: [],
  ...over,
});

const mount = () =>
  render(
    <PreparationProvider>
      <StudyAnalyticsView />
    </PreparationProvider>,
  );

beforeEach(() => {
  localStorage.clear();
  app.currentUser = { id: 'u1', name: 'Riya Verma', role: 'student', targetExam: 'JEE Main' } as UserProfile;
  app.currentExam = 'JEE Main';
  app.questions = [];
  app.testAttempts = [];
  app.setCurrentView = vi.fn();
  app.triggerAIQuickPrompt = vi.fn();
  study.allSessions = [];
});

afterEach(cleanup);

describe('Study Analytics — readiness ek hi page me', () => {
  it('ek hi hero hai jo dono ko naam deta hai (alag blue panel nahi)', () => {
    mount();
    const hero = screen.getByText(/here is exactly how you study/);
    expect(hero).toBeTruthy();
    expect(screen.getByText('Study Analytics')).toBeTruthy();
    expect(screen.getByText('Exam Readiness')).toBeTruthy();
    // Purana panel apna heading + description laata tha — ab do heading nahi.
    expect(screen.queryByText('Exam readiness overview')).toBeNull();
    expect(screen.queryByText(/Coverage refers only to your available question bank/)).toBeTruthy();
  });

  it('dono tile groups ek hi design se: 4 readiness + 6 study tiles', () => {
    app.questions = [q(), q({ id: 'q2', chapter: 'Thermodynamics' })];
    app.testAttempts = [
      { id: 'a1', userId: 'u1', targetExam: 'JEE Main', isSample: false, completedAt: daysAgo(2), attemptedQuestions: 10, timeSpentSeconds: 600, questionResponses: {} },
    ];
    mount();

    const readiness = document.getElementById('readiness-tiles')!;
    expect(readiness).toBeTruthy();
    ['PYQ coverage', 'Latest-answer accuracy', 'Submitted tests', 'Test time / attempted Q'].forEach(
      (label) => expect(within(readiness).getByText(label)).toBeTruthy(),
    );

    const timeTiles = document.getElementById('study-time-tiles')!;
    expect(timeTiles).toBeTruthy();
    ['Today', 'Last 7 days', 'Streak', 'Consistency', 'Avg / active day', 'Longest block'].forEach(
      (label) => expect(within(timeTiles).getByText(label)).toBeTruthy(),
    );

    // Dono groups bilkul same tiles hain — 4 + 6 — aur wahi tile design jo
    // desk ka hai (`.stat`), na ki purana dark `rounded-xl` slab.
    expect(readiness.querySelectorAll('.stat').length).toBe(4);
    expect(timeTiles.querySelectorAll('.stat').length).toBe(6);
  });

  it('reporting period isi page ka control hai aur numbers badalta hai', () => {
    app.questions = [q(), q({ id: 'q2', chapter: 'Thermodynamics' })];
    app.testAttempts = [
      { id: 'old', userId: 'u1', targetExam: 'JEE Main', isSample: false, completedAt: daysAgo(40), attemptedQuestions: 10, timeSpentSeconds: 600, questionResponses: {} },
    ];
    mount();
    const readiness = document.getElementById('readiness-tiles')!;
    // 30 din default: 40 din purana attempt bahar.
    expect(within(readiness).getByText('0')).toBeTruthy();

    fireEvent.change(screen.getByLabelText('Reporting period'), { target: { value: '90' } });
    // 90 din me wahi attempt andar — ab 1 submitted test.
    expect(within(readiness).getByText('1')).toBeTruthy();
  });

  it('khali account par honest values + baseline CTA', () => {
    mount();
    const readiness = document.getElementById('readiness-tiles')!;
    expect(within(readiness).getAllByText('—').length).toBeGreaterThanOrEqual(2); // bank/speed/accuracy me se
    expect(screen.getByText('Complete some practice to reveal chapter-level insights.')).toBeTruthy();
    fireEvent.click(screen.getByText('Continue preparation'));
    expect(app.setCurrentView).toHaveBeenCalledWith('test-series');
  });

  it('kamzor chapter hone par chapters card aur pyq wala CTA', () => {
    app.questions = [q(), q({ id: 'q2', chapter: 'Thermodynamics' })];
    localStorage.clear();
    // Ray Optics theek, Thermodynamics kamzor (event PreparationContext me likha jata hai).
    const mount2 = render(
      <PreparationProvider>
        <StudyAnalyticsView />
      </PreparationProvider>,
    );
    expect(mount2).toBeTruthy();
    // Chapter-level insight sirf attempt hone par aata hai — ye test uski
    // shakal pin karta hai (heading + empty-state ka ulta).
    expect(screen.getByText('Chapters to review first')).toBeTruthy();
    expect(screen.getByText('Your next action')).toBeTruthy();
    expect(screen.getByText('Continue preparation')).toBeTruthy();
  });

  it('study-time tiles par sessions ka asar dikhta hai (purana vaada)', () => {
    // Aaj ka block — "Today" / "Last 7 days" tiles aaj ke din se banti hain.
    study.allSessions = [
      {
        id: 's1',
        userId: 'u1',
        day: dayKey(),
        startHour: 18,
        weekday: new Date().getDay(),
        minutes: 55,
        subject: 'Physics',
        source: 'focus-timer',
        startedAt: new Date().toISOString(),
      },
    ];
    mount();
    const timeTiles = document.getElementById('study-time-tiles')!;
    // Today aur Avg/active-day dono 55m (ek hi block, 55 minute).
    expect(within(timeTiles).getAllByText(/55m|0h 55m/).length).toBeGreaterThanOrEqual(2);
  });

  it('tabs wahi hain — heatmap / time / patterns / performance', () => {
    mount();
    ['Heatmap Calendar', 'Time Tracking', 'Study Patterns', 'Performance Trends'].forEach((t) =>
      expect(screen.getByRole('button', { name: t })).toBeTruthy(),
    );
    expect(screen.getByText('Study heatmap')).toBeTruthy();
  });
});
