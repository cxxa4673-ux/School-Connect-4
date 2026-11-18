import { describe, expect, it } from 'vitest';
import { evaluateObjectiveAnswer } from '../../lib/multiCorrect';
import { jeeNumericalAlternatives } from '../jeeNumericalAlternatives';
import { loadQuestionBank } from '../questionBanks';

const cases = [
  ['chemistry', 'jee-eg-1l56yxdpa', 51, 103],
  ['chemistry', 'jee-eg-m6rp5ou4', 8, 6],
  ['mathematics', 'jee-eg-m9gxgbx3', 38, -38],
  ['mathematics', 'jee-eg-1ldu63yht', 6860, 3],
  ['physics', 'jee-eg-1l6p5woub', 15, 75],
  ['physics', 'jee-eg-m9ghxmzt', 4, 3.5],
  ['physics', 'jee-eg-1lgyfr0p4', 30, 60],
] as const;

describe('source-listed JEE Main numerical alternatives', () => {
  it('grades both discrete alternatives, not numbers in between, with server-only keys', async () => {
    for (const [subject, id, primary, alternate] of cases) {
      const bank = await loadQuestionBank(`jee-main-pyq-eg-${subject}`);
      const q = bank!.questions.find((row) => row.id === id)!;
      expect(q.questionType, id).toBe('numerical');
      expect(q.numericalAnswer, id).toBe(primary);
      const score = (answer: number) => evaluateObjectiveAnswer({ ...q, numericalAlternatives: jeeNumericalAlternatives(id, q.numericalAnswer) }, { numericalAnswer: answer }, { full: 4, negative: 1 });
      expect(score(primary).outcome, id).toBe('correct');
      expect(score(alternate).outcome, id).toBe('correct');
      expect(score((primary + alternate) / 2).outcome, id).toBe('wrong');
      expect(q.explanation).toContain('Source-listed accepted answers:');
      expect(q.explanation).not.toContain('the checker uses');
    }
  }, 30000);
  it('does not apply the override to other or re-keyed questions', () => {
    expect(jeeNumericalAlternatives('other', 51)).toEqual([]);
    expect(jeeNumericalAlternatives('jee-eg-1l56yxdpa', 52)).toEqual([]);
    expect(jeeNumericalAlternatives('jee-eg-1l56yxdpa', null)).toEqual([]);
    expect(evaluateObjectiveAnswer({ questionType: 'numerical', numericalAnswer: null }, { numericalAnswer: 0 }, { full: 1 }).outcome).toBe('wrong');
  });
});
