/** @vitest-environment jsdom */
import React from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SAMPLE_SCORECARD_ATTEMPT } from '../../../data/sampleScorecard';

const state = vi.hoisted(() => ({ setCurrentView: vi.fn(), startCBTTest: vi.fn() }));
vi.mock('../../../context/AppContext', () => ({ useApp: () => ({
  currentUser: { id:'parent', name:'Parent', role:'parent' }, currentAttempt: SAMPLE_SCORECARD_ATTEMPT,
  testAttempts: [], tests: [], startCBTTest: state.startCBTTest, setCurrentView: state.setCurrentView,
  viewAttemptResult: vi.fn(), triggerAIQuickPrompt: vi.fn(), openChatWithTeacher: vi.fn(), openDirectChat: vi.fn(),
}) }));
vi.mock('../../../utils/pdfExport', () => ({ exportTestResults: vi.fn() }));
vi.mock('../../../utils/whatsappShare', () => ({ shareToWhatsApp: vi.fn() }));
vi.mock('../../../services/platformContentService', () => ({ fetchOptionStats: vi.fn().mockResolvedValue({ ok:false }) }));
import { exportTestResults } from '../../../utils/pdfExport';
import { shareToWhatsApp } from '../../../utils/whatsappShare';
import { TestResultView } from '../../test-engine/TestResultView';

afterEach(() => { cleanup(); vi.clearAllMocks(); });
describe('parent scorecard integration', () => {
  it('keeps the shared analytics, solutions and working actions while hiding student-only practice', () => {
    render(<TestResultView />);
    expect(screen.getByTestId('parent-scorecard-detail')).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Completed-Test Analytics Summary' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: /Question-by-Question Detailed Review/ })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Start Targeted Practice/ })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Download Scorecard PDF/ }));
    expect(exportTestResults).toHaveBeenCalledWith(SAMPLE_SCORECARD_ATTEMPT, SAMPLE_SCORECARD_ATTEMPT.userName);
    fireEvent.click(screen.getByRole('button', { name:'Share' }));
    expect(shareToWhatsApp).toHaveBeenCalledWith(expect.objectContaining({ type:'test_result', studentName:SAMPLE_SCORECARD_ATTEMPT.userName }));
    fireEvent.click(screen.getByRole('button', { name:'Back to Dashboard' }));
    expect(state.setCurrentView).toHaveBeenCalledWith('parent-mirror');
  });
});
