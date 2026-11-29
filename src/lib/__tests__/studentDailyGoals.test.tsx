/** @vitest-environment jsdom */
import React from 'react';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { StudentDailyGoals } from '../../components/goals/StudentDailyGoals';
import { PreparationProvider } from '../../context/PreparationContext';
import { localDayKey } from '../dailyGoals';

const state = vi.hoisted(() => ({
  currentUser: { id: 'student-a', name: 'A', role: 'student' },
  currentExam: 'JEE Main', dailyGoals: [] as any[], testAttempts: [] as any[],
  toggleGoal: vi.fn(), addDailyGoal: vi.fn(), deleteDailyGoal: vi.fn(),
  setCurrentView: vi.fn(), setIsProfileModalOpen: vi.fn(),
}));
vi.mock('../../context/AppContext', () => ({ useApp: () => state }));
vi.mock('../config', () => ({ getStorageMode: () => 'local', serverDataPlaneAvailable: () => false }));
const goal = (over: Record<string, unknown> = {}) => ({ id: 'g1', userId: 'student-a', title: 'Practice optics', date: localDayKey(), targetCount: 20, completedCount: 0, unit: 'Questions', category: 'PYQs', isDone: false, ...over });
const mount = () => render(<PreparationProvider><StudentDailyGoals /></PreparationProvider>);
beforeEach(() => { localStorage.clear(); state.currentUser = { id: 'student-a', name: 'A', role: 'student' }; state.currentExam = 'JEE Main'; state.dailyGoals = []; state.testAttempts = []; vi.clearAllMocks(); });
afterEach(() => { cleanup(); vi.useRealTimers(); vi.restoreAllMocks(); });

describe('Student daily goals', () => {
  it('shows honest empty states, navigation, sync and 24-week calendar', () => {
    const {container} = mount();
    expect(screen.getByRole('heading', {name:'Daily Goals & Targets'})).toBeTruthy();
    expect(screen.getByText('No targets set today')).toBeTruthy();
    expect(screen.getByText(/No personal goals for today/)).toBeTruthy();
    expect(screen.getByText('Not configured')).toBeTruthy();
    expect(screen.getByTestId('preparation-storage-status')).toBeTruthy();
    expect(container.querySelectorAll('.dg-week')).toHaveLength(24);
    fireEvent.click(screen.getByRole('button', {name:'Study Groups'}));
    expect(state.setCurrentView).toHaveBeenCalledWith('study-groups');
    fireEvent.click(screen.getByRole('button', {name:'Open profile'}));
    expect(state.setIsProfileModalOpen).toHaveBeenCalledWith(true);
  });
  it('combines only own current-day goals with configured automatic targets', () => {
    state.dailyGoals = [goal({isDone:true}), goal({id:'g2',title:'Read biology'}), goal({id:'old', date:'2020-01-01'}), goal({id:'other', userId:'other',title:'Other user'})];
    mount();
    expect(screen.getByRole('img',{name:"50% of today's targets completed"})).toBeTruthy();
    expect(screen.queryByText('Other user')).toBeNull();
    fireEvent.click(screen.getByRole('button',{name:'✎ Edit'}));
    fireEvent.change(screen.getByLabelText('Questions per day'),{target:{value:'5'}});
    fireEvent.click(screen.getByRole('button',{name:'Save targets'}));
    expect(screen.getByRole('img',{name:"25% of today's targets completed"})).toBeTruthy();
    expect(JSON.parse(localStorage.getItem('sc_preparation_v1_student-a')!).rows[0].data).toMatchObject({exam:'JEE Main',questions:5,tests:1});
  });
  it('counts unique questions and submitted tests only for the selected exam and user', () => {
    const now = new Date().toISOString();
    const row = (id: string, kind: string, data: object) => ({id, kind, data, userId:'student-a', updatedAt:now});
    localStorage.setItem('sc_preparation_v1_student-a', JSON.stringify({ rows: [
      row('target','goal',{exam:'JEE Main',questions:2,tests:1}),
      row('q1','practice',{exam:'JEE Main',questionId:'q1',at:now}),
      row('q1-again','practice',{exam:'JEE Main',questionId:'q1',at:now}),
      row('other-exam','practice',{exam:'NEET',questionId:'q2',at:now}),
    ], dirty:[] }));
    state.testAttempts = [
      {id:'test-a', userId:'student-a',targetExam:'JEE Main',completedAt:now,questionResponses:{q1:{selectedOption:0},q3:{selectedOption:1}}},
      {id:'test-b', userId:'student-a',targetExam:'NEET',completedAt:now,questionResponses:{q4:{selectedOption:0}}},
      {id:'test-c', userId:'other',targetExam:'JEE Main',completedAt:now},
      {id:'sample', userId:'student-a',targetExam:'JEE Main',completedAt:now,isSample:true},
    ];
    const {container}=mount();
    expect(screen.getByRole('img',{name:"100% of today's targets completed"})).toBeTruthy();
    expect(container.querySelector('.dg-auto-row.questions p')?.textContent).toMatch(/2\s*\/\s*2/);
    expect(container.querySelector('.dg-auto-row.tests p')?.textContent).toMatch(/1\s*\/\s*1/);
  });
  it('adds, toggles and deletes goals without mixing row actions', () => {
    state.dailyGoals = [goal()]; mount();
    fireEvent.click(screen.getByRole('button',{name:'Mark complete: Practice optics'}));
    expect(state.toggleGoal).toHaveBeenCalledWith('g1');
    vi.spyOn(window,'confirm').mockReturnValue(true);
    fireEvent.click(screen.getByRole('button',{name:'Delete goal Practice optics'}));
    expect(state.deleteDailyGoal).toHaveBeenCalledWith('g1');
    expect(state.toggleGoal).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button',{name:'New Goal'}));
    const dialog=screen.getByRole('dialog');
    fireEvent.change(within(dialog).getByLabelText('Goal description'),{target:{value:'Read NCERT'}});
    fireEvent.change(within(dialog).getByLabelText('Target quantity'),{target:{value:'2'}});
    fireEvent.click(within(dialog).getByRole('button',{name:'Save Goal'}));
    expect(state.addDailyGoal).toHaveBeenCalledWith(expect.objectContaining({title:'Read NCERT',targetCount:2,date:localDayKey(),isDone:false}));
  });
  it('rolls over on the local day and stamps a goal at submission, even before the timer runs', () => {
    vi.useFakeTimers(); vi.setSystemTime(new Date(2026,0,1,23,59,55));
    state.dailyGoals = [goal({title:'Yesterday',date:localDayKey()})]; mount();
    fireEvent.click(screen.getByRole('button',{name:'New Goal'}));
    fireEvent.change(screen.getByLabelText('Goal description'),{target:{value:'New day'}});
    vi.setSystemTime(new Date(2026,0,2,0,0,1));
    fireEvent.click(screen.getByRole('button',{name:'Save Goal'}));
    expect(state.addDailyGoal).toHaveBeenCalledWith(expect.objectContaining({date:'2026-01-02'}));
    act(()=>vi.advanceTimersByTime(30000));
    expect(screen.queryByText('Yesterday')).toBeNull();
  });
  it('heatmap counts only completed, non-sample attempts belonging to this user', () => {
    const today = new Date().toISOString();
    state.testAttempts = [{id:'a',userId:'student-a',completedAt:today},{id:'b',userId:'student-a',startedAt:today},{id:'c',userId:'other',completedAt:today},{id:'d',userId:'student-a',completedAt:today,isSample:true}];
    mount();
    expect(screen.getByLabelText(`${localDayKey()}: 0 completed goals, 1 submitted tests`)).toBeTruthy();
  });
});
