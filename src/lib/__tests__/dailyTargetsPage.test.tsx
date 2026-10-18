/**
 * @vitest-environment jsdom
 *
 * "Automatic daily targets" aur "Daily Study Goals & Streak" pehle do alag
 * designs/pages lagte the. Ab ek hi page, ek hi card, ek hi row/progress
 * design — farq sirf itna ki kaun ginta hai (app ya student).
 *
 * Ye test us merge ko pin karta hai:
 *   • dono sections ek hi card me (`#daily-targets-card`) aur ek hi hero,
 *   • ek hi overall progress (auto + manual milake),
 *   • manual goals ka tick/delete/AI-free behaviour jaisa tha waisa hi,
 *   • streak `lib/dailyGoals` se (dashboard ke saath ek hi sach).
 */
import React from 'react';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PreparationProvider } from '../../context/PreparationContext';
import { localDayKey } from '../../lib/dailyGoals';
import { DailyGoalsTracker } from '../../components/goals/DailyGoalsTracker';
import type { DailyGoal } from '../../types';

const state = vi.hoisted(() => ({
  currentUser: { id: 'student-a', name: 'A', role: 'student' },
  currentExam: 'JEE Main',
  dailyGoals: [] as any[],
  testAttempts: [] as any[],
  toggleGoal: vi.fn(),
  addDailyGoal: vi.fn(),
  deleteDailyGoal: vi.fn(),
}));

vi.mock('../../context/AppContext', () => ({ useApp: () => state }));
vi.mock('../../lib/config', () => ({
  getStorageMode: () => 'local',
  serverDataPlaneAvailable: () => false,
}));

const goal = (over: Partial<DailyGoal> = {}): DailyGoal =>
  ({
    id: `g_${Math.random().toString(36).slice(2)}`,
    userId: 'student-a',
    title: 'Solve 20 PYQs',
    targetCount: 20,
    completedCount: 0,
    unit: 'Questions',
    category: 'PYQs',
    isDone: false,
    date: localDayKey(),
    ...over,
  }) as DailyGoal;

const mount = () =>
  render(
    <PreparationProvider>
      <DailyGoalsTracker />
    </PreparationProvider>,
  );

beforeEach(() => {
  localStorage.clear();
  state.currentUser = { id: 'student-a', name: 'A', role: 'student' };
  state.currentExam = 'JEE Main';
  state.dailyGoals = [];
  state.testAttempts = [];
  state.toggleGoal = vi.fn();
  state.addDailyGoal = vi.fn();
  state.deleteDailyGoal = vi.fn();
});

afterEach(cleanup);

describe('Daily Targets page — auto + manual ek jagah', () => {
  it('ek hi hero: title, aaj ka din, exam aur combined progress', () => {
    mount();
    expect(screen.getByText(/Daily Targets & Streak/)).toBeTruthy();
    expect(screen.getByText(localDayKey())).toBeTruthy();
    expect(screen.getByText('JEE Main')).toBeTruthy();
    // Ek hi overall progress — auto + manual dono ka jod. (Progress is a
    // progressbar now that the template draws it, not the old radial dial.)
    expect(screen.getByRole('progressbar', { name: /Aaj ka overall target .* pura/ })).toBeTruthy();
  });

  it('dono sections ek hi card me hain (do page jaisa nahi lagta)', () => {
    mount();
    const card = document.getElementById('daily-targets-card')!;
    expect(card).toBeTruthy();
    // Auto targets (app ginta hai) + manual goals (tum tick karte ho) — ek card.
    expect(within(card).getByText('Automatic targets')).toBeTruthy();
    expect(within(card).getByText('Mere daily goals')).toBeTruthy();
    expect(within(card).getByRole('button', { name: /Naya goal/ })).toBeTruthy();
    // Sync ki halat aur heatmap bhi isi page par hain.
    expect(screen.getByTestId('preparation-storage-status')).toBeTruthy();
    expect(screen.getByText('Consistency')).toBeTruthy();
  });

  it('overall % auto targets aur manual goals dono se banta hai', () => {
    state.dailyGoals = [goal({ id: 'done-1', isDone: true }), goal({ id: 'open-1' })];
    mount();
    // Sirf manual goals hain → 1/2, aadha.
    expect(screen.getByText('1/2')).toBeTruthy();
    expect(screen.getByText(/1 \/ 2 target items complete/)).toBeTruthy();
    expect(screen.getByText('50%')).toBeTruthy();

    // Ab auto targets set karo (questions/day = 5 + tests/day = 1 default),
    // aur koi question/test abhi nahi kiya.
    fireEvent.change(screen.getByLabelText('Questions per day'), { target: { value: '5' } });
    fireEvent.click(screen.getByText('Save automatic targets'));

    // Wahi ek hero-progress ab chaar items ka: 1 manual done + 0/2 auto.
    expect(screen.getByText(/1 \/ 4 target items complete/)).toBeTruthy();
    expect(screen.getByText('25%')).toBeTruthy();
    expect(screen.getByText('1/2')).toBeTruthy(); // manual tile wahi
    expect(screen.getByText('0/2')).toBeTruthy(); // auto tile (do targets)
  });

  it('manual goal tick hone par toggle + confetti path chalta hai', () => {
    state.dailyGoals = [goal({ id: 'g1', title: 'Revise optics' })];
    mount();
    fireEvent.click(screen.getByText('Revise optics'));
    expect(state.toggleGoal).toHaveBeenCalledWith('g1');
  });

  it('goal delete button row ke tick ko trigger nahi karta', () => {
    state.dailyGoals = [goal({ id: 'g2', title: 'Revise thermo' })];
    mount();
    fireEvent.click(screen.getByRole('button', { name: 'Delete goal Revise thermo' }));
    expect(state.deleteDailyGoal).toHaveBeenCalledWith('g2');
    expect(state.toggleGoal).not.toHaveBeenCalled();
  });

  it('naya goal aaj ke local din ke saath save hota hai (kal nahi)', () => {
    mount();
    fireEvent.click(screen.getByRole('button', { name: /Naya goal/ }));
    fireEvent.change(screen.getByLabelText('Goal description'), {
      target: { value: '2 chapters NCERT reading' },
    });
    fireEvent.change(screen.getByLabelText('Target quantity'), { target: { value: '2' } });
    fireEvent.change(screen.getByLabelText('Category'), { target: { value: 'NCERT Reading' } });
    fireEvent.click(screen.getByRole('button', { name: 'Goal save karo' }));
    expect(state.addDailyGoal).toHaveBeenCalledTimes(1);
    const saved = state.addDailyGoal.mock.calls[0][0] as DailyGoal;
    expect(saved).toMatchObject({
      title: '2 chapters NCERT reading',
      targetCount: 2,
      category: 'NCERT Reading',
      userId: 'student-a',
      date: localDayKey(),
      isDone: false,
    });
  });

  it('khali list par bhi page toot ta nahi — hint dikhta hai', () => {
    mount();
    expect(screen.getByText(/Aaj koi manual goal nahi hai/)).toBeTruthy();
    expect(screen.getByText(/Aaj koi target set nahi hai/)).toBeTruthy();
  });

  it('kal ke adhoore goals aaj ka hisaab neeche nahi kheenchte', () => {
    state.dailyGoals = [
      goal({ id: 'today', date: localDayKey(), isDone: true }),
      goal({ id: 'stale', date: '2020-01-01', isDone: false }),
    ];
    mount();
    // Sirf aaj ka goal gine — purana wala list/progress me nahi.
    expect(screen.getByText('1/1')).toBeTruthy();
    expect(screen.queryByText(/stale/i)).toBeNull();
  });
});
