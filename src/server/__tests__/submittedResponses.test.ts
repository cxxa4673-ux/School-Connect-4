import { describe, expect, it } from 'vitest';
import { submittedResponses } from '../submittedResponses';

const questions = [
  { id: 'q1', question_text: 'Original question?', options: ['A', 'B'], correct_option_index: 1, explanation: 'Because B.', subject: 'Physics', chapter: 'Optics' },
  { id: 'q2', question_text: 'Unvisited question?', options: [], question_type: 'numerical', numerical_answer: 12 },
];

describe('durable server scorecard responses', () => {
  it('uses server verdicts and snapshots, never browser-supplied correctness or explanations', () => {
    const rows = submittedResponses(questions, {
      q1: { selectedOption: 0, isCorrect: true, explanation: 'forged', questionSnapshot: { questionText: 'forged' } },
      stranger: { selectedOption: 0 },
    }, { q1: { isCorrect: false }, q2: { isCorrect: false } });
    expect(Object.keys(rows)).toEqual(['q1', 'q2']);
    expect(rows.q1.isCorrect).toBe(false);
    expect(rows.q1.explanation).toBe('Because B.');
    expect(rows.q1.questionSnapshot?.questionText).toBe('Original question?');
    expect(rows.q2.status).toBe('not_answered');
    expect(rows.q2.correctNumericalAnswer).toBe(12);
    expect(JSON.parse(JSON.stringify(rows)).q1.questionSnapshot.options).toEqual(['A', 'B']);
  });
});
