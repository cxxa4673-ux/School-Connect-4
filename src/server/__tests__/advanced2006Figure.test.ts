import { describe, expect, it } from 'vitest';
import { existsSync } from 'node:fs';
import { loadQuestionBank } from '../questionBanks';

describe('IIT-JEE 2006 field-line reproduction', () => {
  it('ships the reproduced closed-loop diagram and preserves the A,C key', async () => {
    const bank = (await loadQuestionBank('jee-advanced-pyq-1978-2025'))!;
    const q = bank.questions.find(question => question.id === 'jee-adv-iit-jee-2006-009')!;
    expect(q.questionType).toBe('multi_correct');
    expect(q.correctOptionIndices).toEqual([0, 2]);
    expect(q.questionText).toContain('/question-assets/jee-advanced-pyq/republished-2006/field-line.png');
    expect(existsSync('public/question-assets/jee-advanced-pyq/republished-2006/field-line.png')).toBe(true);
    expect(q.explanation).toContain('not an independently verified official paper');
    for (const [suffix, name] of [['015', 'potential.png'], ['018', 'lens-graph.png'], ['026', 'wire-loop.png']]) {
      const question = bank.questions.find(item => item.id === `jee-adv-iit-jee-2006-${suffix}`)!;
      expect(question.questionText).toContain(`/question-assets/jee-advanced-pyq/republished-2006/${name}`);
      expect(existsSync(`public/question-assets/jee-advanced-pyq/republished-2006/${name}`)).toBe(true);
    }
    const paper = bank.tests.find(t => t.id === 'jee-adv-iit-jee-2006')!;
    expect(paper.instructions?.join(' ')).not.toContain('CBT');
  });
});
