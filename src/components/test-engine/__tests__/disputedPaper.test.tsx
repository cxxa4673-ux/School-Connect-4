// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { CBTTestEngine } from '../CBTTestEngine';

const submit = vi.fn();
const setView = vi.fn();
vi.mock('../../../context/AppContext', () => ({
  useApp: () => ({
    activeTest: { id: 'disputed-paper', title: 'Example', durationMinutes: 180,
      questions: [{ id: 'jee-adv-iit-jee-2006-039', questionType: 'multi_correct' }] },
    currentUser: { id: 'student', role: 'student' }, submitTestAttempt: submit,
    setCurrentView: setView, testPaperLoading: false,
  }),
}));
vi.mock('../../../services/serverAuth', () => ({ authorizedFetch: vi.fn(), explainAuthFailure: vi.fn() }));
vi.mock('../../../utils/mathRenderer', () => ({ RichText: () => null }));
afterEach(() => { cleanup(); localStorage.clear(); vi.clearAllMocks(); });

describe('paper with a disputed question', () => {
  it('blocks before starting a timer or saving an attempt', () => {
    localStorage.clear();
    render(<CBTTestEngine />);
    expect(screen.getByText('This paper needs review')).toBeTruthy();
    expect(screen.getByText(/No new attempt was started/)).toBeTruthy();
    expect(localStorage.getItem('sc_active_test_disputed-paper')).toBeNull();
    expect(submit).not.toHaveBeenCalled();
  });
});
