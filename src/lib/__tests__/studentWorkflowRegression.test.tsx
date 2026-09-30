/** @vitest-environment jsdom */
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { AppProvider, useApp } from '../../context/AppContext';
import { StudyProvider } from '../../context/StudyContext';
import { CBTTestEngine } from '../../components/test-engine/CBTTestEngine';
import { TestHistoryView } from '../../components/history/TestHistoryView';
import { TestResultView } from '../../components/test-engine/TestResultView';
import { StudyAnalyticsView } from '../../components/analytics/StudyAnalyticsView';
import { SAMPLE_SCORECARD_TEST } from '../../data/sampleScorecard';

vi.stubEnv('VITE_SUPABASE_URL', '');
vi.stubEnv('VITE_SUPABASE_ANON_KEY', '');
vi.mock('canvas-confetti', () => ({ default: vi.fn() }));
vi.mock('../../services/aiService', async (original) => ({
  ...await original<typeof import('../../services/aiService')>(),
  // Deliberately never answers: neither submission nor analytics may wait for it.
  getWeaknessAnalysis: vi.fn(() => new Promise(() => {})),
}));

beforeEach(() => {
  localStorage.clear(); sessionStorage.clear();
  sessionStorage.setItem('sc_dev_demo', '1');
  localStorage.setItem('sc_testAttempts', '[]');
});
afterEach(cleanup);

async function mount(child: React.ReactNode) {
  await act(async () => { render(<AppProvider><StudyProvider>{child}</StudyProvider></AppProvider>); });
}

function Flow() {
  const app = useApp();
  return <>
    <button onClick={() => app.startCBTTest({ ...SAMPLE_SCORECARD_TEST, id: 'local-practice', localOnly: true })}>Begin practice</button>
    <button onClick={() => app.setCurrentView('history')}>History route</button>
    <button onClick={() => app.setCurrentView('analytics')}>Analytics route</button>
    {app.currentView === 'cbt-engine' ? <CBTTestEngine /> : app.currentView === 'test-result' ? <TestResultView /> : app.currentView === 'analytics' ? <StudyAnalyticsView /> : <TestHistoryView />}
  </>;
}

describe('student workflow regressions', () => {
  it('completes CBT before AI, reloads history and opens solutions without the original test', async () => {
    await mount(<Flow />);
    fireEvent.click(screen.getByText('Begin practice'));
    fireEvent.click(screen.getByRole('button', { name: /Submit Test/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Yes, Submit Test Now' }));
    await waitFor(() => expect(screen.getByRole('heading', { name: 'Completed-Test Analytics Summary' })).toBeTruthy());
    const saved = JSON.parse(localStorage.getItem('sc_testAttempts') || '[]');
    expect(saved).toHaveLength(1);
    expect(saved[0].isSample).not.toBe(true);
    expect(Object.values(saved[0].questionResponses).every((r: any) => r.questionSnapshot)).toBe(true);
    cleanup();
    await mount(<Flow />);
    fireEvent.click(screen.getByText('History route'));
    expect(screen.queryByText('No completed tests yet')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /^Scorecard$/i }));
    fireEvent.click(screen.getAllByRole('button', { name: /View Step-by-Step Solution/ })[0]);
    expect(screen.getByText('Step-by-step Solution:')).toBeTruthy();
    fireEvent.click(screen.getByText('Analytics route'));
    expect(screen.getByText(/1 attempt •/)).toBeTruthy();
    expect(screen.getByText('Study Analytics')).toBeTruthy();
  });
});
