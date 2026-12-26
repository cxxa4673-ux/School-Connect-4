// @vitest-environment jsdom
import React from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const app = vi.hoisted(() => ({
  activeTest: null as any,
  submitTestAttempt: vi.fn(),
  pausePaper: vi.fn(),
  currentUser: { id: 'stu-1', role: 'student', name: 'Student' },
  setCurrentView: vi.fn(),
  childDisplayName: '',
  testPaperLoading: false,
}));
vi.mock('../../../context/AppContext', () => ({ useApp: () => app }));
vi.mock('../../mobile/useIsMobileViewport', () => ({ useIsMobileViewport: () => true }));
import { CBTTestEngine } from '../CBTTestEngine';

const paper = (extra = {}) => ({
  id: 'p1', title: 'Practice', durationMinutes: 10, totalMarks: 4, targetExam: 'JEE Main', testType: 'Topic Test', instructions: [],
  questions: [{ id: 'q1', subject: 'Physics', chapter: 'Optics', topic: 'Lens', questionText: 'What is 1+1?', options: ['1', '2'], correctOptionIndex: 1 }],
  ...extra,
});
const saved = () => JSON.parse(localStorage.getItem('sc_active_test_p1') || '{}');

describe('pausing a paper on the phone', () => {
  beforeEach(() => { localStorage.clear(); vi.clearAllMocks(); });
  afterEach(() => { cleanup(); vi.useRealTimers(); });

  it('stops the clock of a practice paper and restores the same time left', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.setSystemTime(new Date('2026-12-23T10:00:00Z'));
    app.activeTest = paper();
    render(<CBTTestEngine />);
    vi.setSystemTime(new Date('2026-12-23T10:04:00Z'));
    fireEvent.click(await screen.findByRole('button', { name: 'Pause' }));
    fireEvent.click(screen.getByRole('button', { name: 'Pause & exit' }));
    expect(app.pausePaper).toHaveBeenCalledTimes(1);
    expect(saved().pausedAt).toBeGreaterThan(0);
    cleanup();

    vi.setSystemTime(new Date('2026-12-23T12:00:00Z'));
    render(<CBTTestEngine />);
    expect(app.submitTestAttempt).not.toHaveBeenCalled();
    expect(screen.getAllByText(/0?[56]:\d\d$/).length).toBeGreaterThan(0);
    expect(saved().pausedAt).toBeUndefined();
  });

  it('never stops the clock of a paper a teacher or institute set', async () => {
    app.activeTest = paper({ batchIds: ['b1'], authorId: 'teacher-1' });
    render(<CBTTestEngine />);
    fireEvent.click(await screen.findByRole('button', { name: 'Pause' }));
    expect(screen.getByText(/clock keeps running/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Save & exit' }));
    expect(saved().pausedAt).toBeUndefined();
    expect(app.pausePaper).toHaveBeenCalledTimes(1);
  });
});
