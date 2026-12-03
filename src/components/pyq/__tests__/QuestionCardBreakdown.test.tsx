// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { Question } from '../../../types';
import { QuestionCard } from '../QuestionCard';
const explain = vi.hoisted(() => vi.fn());
const quota = vi.hoisted(() => vi.fn(() => ({allowed:true,byokKey:'test-key'})));
const settle = vi.hoisted(() => vi.fn());
vi.mock('../../../services/monetizationService', () => ({ checkAndConsumeAiQuota: quota, aiQuotaPinFrom: vi.fn() }));
vi.mock('../../../services/byokKeyService', () => ({ settleAiReplyKeySource: settle }));
vi.mock('../../../services/aiService', () => ({ explainQuestionAI: explain }));
vi.mock('../../../context/AppContext', () => ({ useApp: () => ({ currentUser: { id:'student' }, toggleBookmark: vi.fn(), isBookmarked: () => false }) }));
vi.mock('../../../context/PreparationContext', () => ({ usePreparation: () => ({ recordAnswer: vi.fn() }) }));
vi.mock('../../../lib/config', () => ({ serverDataPlaneAvailable: () => false }));
vi.mock('../../../utils/mathRenderer', () => ({ RichText: ({ text }: { text:string }) => <span>{text}</span> }));
vi.mock('../../../utils/richBlocks', () => ({ AiAnswerBody: ({ text }: { text:string }) => <span>{text}</span> }));
const q = {id:'q1',examType:'JEE Main',year:2025,subject:'Physics',chapter:'Atomic Structure',questionText:'Find wavelength',questionType:'single_correct',options:['1000','100','4000','2000'],correctOptionIndex:-1,difficulty:'Medium',tags:[]} as unknown as Question;
beforeEach(() => { explain.mockReset(); quota.mockClear(); settle.mockClear(); });
afterEach(cleanup);
describe('question-specific AI breakdown', () => {
  it('shows every worked step and never passes the -1 placeholder as the answer key', async () => {
    explain.mockResolvedValue({ conceptTitle:'Hydrogen', intuition:'Use the hydrogenic relation', stepByStepSolution:['For the same transition wavelength varies as 1/Z².', 'Hydrogen wavelength is 400 nm = 4000 Å.'], shortcutTrick:'Use the ratio', commonPitfall:'Convert nm to Å' });
    render(<QuestionCard q={q} index={1} />);
    fireEvent.click(screen.getByRole('button', {name:'AI Step-by-Step Breakdown'}));
    await screen.findByText(/Hydrogen wavelength is 400/);
    expect(screen.getByText(/For the same transition/)).toBeTruthy();
    expect(screen.getByText(/Answer key unavailable/)).toBeTruthy();
    expect(explain.mock.calls[0][2]).toBeUndefined();
    expect(explain.mock.calls[0][5]).toBe('test-key');
    expect(quota).toHaveBeenCalledTimes(2);
  });
  it('allows a failed provider response to be retried, without presenting generic advice as a solution', async () => {
    explain.mockResolvedValueOnce({source:'fallback',note:'A worked AI solution is unavailable. Please retry.',intuition:'',stepByStepSolution:[],shortcutTrick:'',commonPitfall:''})
      .mockResolvedValueOnce({intuition:'Worked',stepByStepSolution:['First step','Second step'],shortcutTrick:'',commonPitfall:''});
    render(<QuestionCard q={q} index={1} />);
    fireEvent.click(screen.getByRole('button',{name:'AI Step-by-Step Breakdown'}));
    await screen.findByText(/A worked AI solution is unavailable/);
    expect(quota).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button',{name:'Retry AI Breakdown'}));
    await waitFor(() => expect(screen.getByText('Second step')).toBeTruthy());
    expect(explain).toHaveBeenCalledTimes(2);
  });
});
