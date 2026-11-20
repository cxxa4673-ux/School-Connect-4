import { describe, expect, it } from 'vitest';
import { evaluateObjectiveAnswer } from '../../lib/multiCorrect';
import { communityOptionAlternatives, advancedNumericalAlternatives, advancedNumericalAlternativeRanges, communityAlternativeQuestionIds } from '../communityAnswerAlternatives';
import { SERVER_CHECK_COMMUNITY_IDS } from '../../lib/requiresServerAnswerCheck';
import { loadQuestionBank } from '../questionBanks';
import { submittedResponses } from '../submittedResponses';
import { isOfficialBonus } from '../../lib/officialBonus';

const choices = [
  ['bitsat-pyq-2009-2025', 'bitsat-2021-013', 2, 3],
  ['bitsat-pyq-2009-2025', 'bitsat-2021-125', 0, 1],
  ['mht-cet-pyq-2019-2025', 'mht-cet-2019-2nd-may-evening-shift-068', 1, 3],
  ['mht-cet-pyq-2019-2025', 'mht-cet-2023-10th-may-morning-shift-069', 1, 3],
  ['mht-cet-pyq-2019-2025', 'mht-cet-2025-21st-april-morning-shift-116', 1, 2],
] as const;
const numbers = [
  ['jee-adv-jee-advanced-2014-paper-1-offline-011', 2, [8]],
  ['jee-adv-jee-advanced-2021-paper-1-online-020', 8, [12]],
  ['jee-adv-jee-advanced-2023-paper-1-online-008', 80, [150, 220]],
  ['jee-adv-jee-advanced-2024-paper-2-online-019', 2, [6, 12]],
  ['jee-adv-jee-advanced-2024-paper-2-online-025', 4, [5]],
  ['jee-adv-jee-advanced-2024-paper-2-online-030', 3, [2]],
  ['jee-adv-jee-advanced-2025-paper-1-online-008', 0.5, [0.75]],
  ['jee-adv-jee-advanced-2025-paper-1-online-032', -29.875, [29.875]],
] as const;

describe('community-source alternative keys (server only)', () => {
  it('keeps the client server-check list in sync without exposing keys', () => {
    expect([...SERVER_CHECK_COMMUNITY_IDS].sort()).toEqual([...communityAlternativeQuestionIds].sort());
  });
  it('accepts either source-listed single choice without converting to multi-select', async () => {
    for (const [bankId, id, primary, alternate] of choices) {
      const q = (await loadQuestionBank(bankId))!.questions.find((item) => item.id === id)!;
      expect(q.questionType).toBe('single_correct');
      expect(q.correctOptionIndex).toBe(primary);
      const grading = { ...q, singleChoiceAlternatives: communityOptionAlternatives(id, primary) };
      for (const selection of [primary, alternate]) expect(evaluateObjectiveAnswer(grading, { selectedOption: selection }, { full: 1 }).outcome).toBe('correct');
      const wrong = [0, 1, 2, 3].find((option) => option !== primary && option !== alternate)!;
      expect(evaluateObjectiveAnswer(grading, { selectedOption: wrong }, { full: 1 }).outcome).toBe('wrong');
      expect(communityOptionAlternatives(id, primary + 5)).toEqual([]);
    }
  }, 30000);
  it('accepts all source-listed advanced numerical values but not arbitrary values between them', async () => {
    const bank = await loadQuestionBank('jee-advanced-pyq-1978-2025');
    for (const [id, primary, alternatives] of numbers) {
      const q = bank!.questions.find((item) => item.id === id)!;
      expect(q.numericalAnswer).toBe(primary);
      const grading = { ...q, numericalAlternatives: advancedNumericalAlternatives(id, primary) };
      for (const answer of [primary, ...alternatives]) expect(evaluateObjectiveAnswer(grading, { numericalAnswer: answer }, { full: 1 }).outcome).toBe('correct');
      expect(evaluateObjectiveAnswer(grading, { numericalAnswer: (primary + alternatives[0]) / 2 }, { full: 1 }).outcome).toBe('wrong');
      expect(advancedNumericalAlternatives(id, primary + 100)).toEqual([]);
      if (id === 'jee-adv-jee-advanced-2025-paper-1-online-032') {
        for (const edge of [-29.95, -29.8, 29.8, 29.95]) expect(evaluateObjectiveAnswer(grading, { numericalAnswer: edge }, { full: 1 }).outcome).toBe('correct');
        expect(evaluateObjectiveAnswer(grading, { numericalAnswer: 29.951 }, { full: 1 }).outcome).toBe('wrong');
      }
    }
  }, 30000);
  it('accepts both official 2025 diffraction ranges without accepting the gap', async () => {
    const id = 'jee-adv-jee-advanced-2025-paper-1-online-015';
    const q = (await loadQuestionBank('jee-advanced-pyq-1978-2025'))!.questions.find((item) => item.id === id)!;
    expect(q.numericalAnswer).toBe(77);
    expect(q.numericalTolerance).toBe(2);
    const grading = { ...q, numericalAlternativeRanges: advancedNumericalAlternativeRanges(id, q.numericalAnswer, q.numericalTolerance) };
    for (const answer of [75, 77, 79, 94, 94.5, 95]) expect(evaluateObjectiveAnswer(grading, { numericalAnswer: answer }, { full: 1 }).outcome).toBe('correct');
    for (const answer of [74.99, 79.01, 90, 93.99, 95.01]) expect(evaluateObjectiveAnswer(grading, { numericalAnswer: answer }, { full: 1 }).outcome).toBe('wrong');
    expect(advancedNumericalAlternativeRanges(id, 77, 1)).toEqual([]);
    expect(advancedNumericalAlternativeRanges(id, 78, 2)).toEqual([]);
  }, 30000);
  it('preserves official multi-select format even when only one option is keyed', async () => {
    const bank = await loadQuestionBank('jee-advanced-pyq-1978-2025');
    for (const [id, key] of [
      ['jee-adv-jee-advanced-2025-paper-1-online-014', 3],
      ['jee-adv-jee-advanced-2025-paper-1-online-024', 1],
      ['jee-adv-jee-advanced-2025-paper-2-online-004', 0],
    ] as const) {
      const q = bank!.questions.find(item => item.id === id)!;
      expect(q.questionType).toBe('multi_correct');
      expect(q.correctOptionIndices).toEqual([key]);
      expect(evaluateObjectiveAnswer(q, { selectedOptions: [key] }, { full: 4 }).outcome).toBe('correct');
      expect(evaluateObjectiveAnswer(q, { selectedOptions: [key, (key + 1) % 4] }, { full: 4 }).outcome).toBe('wrong');
    }
  }, 30000);
  it('checks official Paper 2 chemistry corrections and inclusive decimal endpoints', async () => {
    const bank = await loadQuestionBank('jee-advanced-pyq-1978-2025');
    const q7 = bank!.questions.find(q => q.id === 'jee-adv-jee-advanced-2025-paper-2-online-023')!;
    expect(q7.correctOptionIndices).toEqual([0, 2]);
    expect(evaluateObjectiveAnswer(q7, { selectedOptions: [0, 2] }, { full: 4 }).outcome).toBe('correct');
    expect(evaluateObjectiveAnswer(q7, { selectedOptions: [0, 1, 2] }, { full: 4 }).outcome).toBe('wrong');
    const q11 = bank!.questions.find(q => q.id === 'jee-adv-jee-advanced-2025-paper-2-online-032')!;
    for (const answer of [15.5, 15.7, 16, 16.5]) expect(evaluateObjectiveAnswer(q11, { numericalAnswer: answer }, { full: 4 }).outcome).toBe('correct');
    for (const answer of [15.49, 16.51]) expect(evaluateObjectiveAnswer(q11, { numericalAnswer: answer }, { full: 4 }).outcome).toBe('wrong');
    const decimal = { questionType: 'numerical', numericalAnswer: 1.66, numericalTolerance: 0.01 };
    for (const answer of [1.65, 1.67]) expect(evaluateObjectiveAnswer(decimal, { numericalAnswer: answer }, { full: 4 }).outcome).toBe('correct');
  }, 30000);
  it('guards and records the official marks-to-all question', () => {
    const id = 'jee-adv-jee-advanced-2025-paper-2-online-006';
    expect(isOfficialBonus(id, 'single_correct', 1)).toBe(true);
    expect(isOfficialBonus(id, 'single_correct', 0)).toBe(false);
    expect(isOfficialBonus(id, 'multi_correct', 1)).toBe(false);
    const response = submittedResponses([{ id, question_type: 'single_correct', correct_option_index: 1, options: ['a','b','c','d'] }], {}, { [id]: { isCorrect: false, bonus: true, awarded: 3 } });
    expect(response[id].bonus).toBe(true);
    expect(response[id].awarded).toBe(3);
    expect(response[id].status).toBe('not_answered');
  });
  it('records alternate single-choice keys in the post-submit review snapshot', () => {
    const id = 'bitsat-2021-013';
    const response = submittedResponses([{ id, question_type: 'single_correct', correct_option_index: 2, options: ['a','b','c','d'] }], { [id]: { selectedOption: 3 } }, { [id]: { isCorrect: true } });
    expect(response[id].isCorrect).toBe(true);
    expect(response[id].correctOptionIndices).toEqual([2, 3]);
  });
});
