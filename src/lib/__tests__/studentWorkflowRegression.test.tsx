/** @vitest-environment jsdom */
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { AppProvider, useApp } from '../../context/AppContext';
import { StudyProvider } from '../../context/StudyContext';
import { MindMapView } from '../../components/mindmap/MindMapView';
import { CBTTestEngine } from '../../components/test-engine/CBTTestEngine';
import { TestHistoryView } from '../../components/history/TestHistoryView';
import { TestResultView } from '../../components/test-engine/TestResultView';
import { StudyAnalyticsView } from '../../components/analytics/StudyAnalyticsView';
import { makeCompletedTest } from './helpers/completedAttempt';

vi.stubEnv('VITE_SUPABASE_URL', '');
vi.stubEnv('VITE_SUPABASE_ANON_KEY', '');
vi.mock('canvas-confetti', () => ({ default: vi.fn() }));
vi.mock('../../services/aiService', async (original) => ({
  ...await original<typeof import('../../services/aiService')>(),
  // Deliberately never answers: neither submission nor analytics may wait for it.
  getWeaknessAnalysis: vi.fn(() => new Promise(() => {})),
}));

/**
 * These flows used to run as the bundled demo student (`sc_dev_demo` +
 * `user_stu_1`), whose starter mind map the rename test edited. The app ships
 * no accounts and no starter content now, so each test signs up a real local
 * account and writes its own map into that account's own scoped key.
 */
let uid = '';

beforeEach(async () => {
  localStorage.clear(); sessionStorage.clear();

  const auth = await import('../../services/authService');
  const email = `workflow.${Date.now()}@local.test`;
  const res = await auth.signup({
    email, password: 'Str0ng!passw0rd', name: 'Workflow Student',
    role: 'student', accountType: 'independent', targetExam: 'JEE Main',
  });
  await auth.verifyEmailOtp(email, res.devOtp as string);
  uid = auth.restoreLocalSession()?.id || '';
  expect(uid).toBeTruthy();

  localStorage.setItem(`sc_testAttempts_${uid}`, '[]');
  localStorage.setItem(`sc_mindMaps_${uid}`, JSON.stringify([{
    id: 'rename-map', userId: uid, title: 'Test map', subject: 'Physics',
    createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
    nodes: [{ id: 'root', label: 'Root', parentId: null }, { id: 'branch', label: 'RenameTarget', parentId: 'root' }],
  }]));
});
afterEach(cleanup);

async function mount(child: React.ReactNode) {
  await act(async () => { render(<AppProvider><StudyProvider>{child}</StudyProvider></AppProvider>); });
}

function Flow() {
  const app = useApp();
  return <>
    <button onClick={() => app.startCBTTest({ ...makeCompletedTest(), id: 'local-practice', localOnly: true })}>Begin practice</button>
    <button onClick={() => app.setCurrentView('history')}>History route</button>
    <button onClick={() => app.setCurrentView('analytics')}>Analytics route</button>
    {app.currentView === 'cbt-engine' ? <CBTTestEngine /> : app.currentView === 'test-result' ? <TestResultView /> : app.currentView === 'analytics' ? <StudyAnalyticsView /> : <TestHistoryView />}
  </>;
}

describe('student workflow regressions', () => {
  it.each(['button', 'double-click'])('renames via %s, types spaces, saves notes, and survives remount', async (entry) => {
    await mount(<MindMapView />);
    // The account's own maps arrive once the stored session has been restored.
    fireEvent.click(await screen.findByTestId('mm-chip-branch'));
    if (entry === 'button') fireEvent.click(screen.getByTestId('mm-rename-btn'));
    else fireEvent.doubleClick(screen.getByTestId('mm-node-branch'));
    const input = screen.getByTestId('mm-rename-branch');
    const space = new KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true });
    fireEvent(input, space);
    expect(space.defaultPrevented).toBe(false);
    fireEvent.change(input, { target: { value: 'Updated branch' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(screen.queryByTestId('mm-rename-branch')).toBeNull();
    expect(screen.getByTestId('mm-selected-label').textContent).toBe('Updated branch');
    fireEvent.change(screen.getByTestId('mm-branch-details'), { target: { value: 'Saved detail' } });
    fireEvent.click(screen.getByTestId('mm-save-branch-details'));
    cleanup();
    await mount(<MindMapView />);
    fireEvent.click(await screen.findByTestId('mm-chip-branch'));
    expect(screen.getByTestId('mm-node-branch').getAttribute('data-mm-label')).toBe('Updated branch');
    expect((screen.getByTestId('mm-branch-details') as HTMLTextAreaElement).value).toBe('Saved detail');
  });

  it('completes CBT before AI, reloads history and opens solutions without the original test', async () => {
    await mount(<Flow />);
    fireEvent.click(screen.getByText('Begin practice'));
    fireEvent.click(screen.getByRole('button', { name: /Submit Test/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Yes, Submit Test Now' }));
    await waitFor(() => expect(screen.getByRole('heading', { name: 'Completed-Test Analytics Summary' })).toBeTruthy());
    const saved = JSON.parse(localStorage.getItem(`sc_testAttempts_${uid}`) || '[]');
    expect(saved).toHaveLength(1);
    expect(saved[0].userId).toBe(uid);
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
