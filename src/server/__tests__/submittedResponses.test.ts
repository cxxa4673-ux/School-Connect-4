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

  it('snapshots the figure the student answered with, and omits it when there is none', () => {
    const withFigure = [
      { ...questions[0], image_url: 'https://drive.google.com/uc?export=view&id=abc123' },
      // A project that has not applied 20261005120000 returns no such column at
      // all, and an admin who cleared the field stores NULL — neither may turn
      // into a fake empty string in a snapshot that outlives the question row.
      questions[1],
      { ...questions[1], id: 'q3', image_url: null },
    ];
    const rows = submittedResponses(
      withFigure,
      {},
      { q1: { isCorrect: true }, q2: { isCorrect: false }, q3: { isCorrect: false } }
    );
    expect(rows.q1.questionSnapshot?.imageUrl).toBe('https://drive.google.com/uc?export=view&id=abc123');
    expect(rows.q2.questionSnapshot?.imageUrl).toBeUndefined();
    // …and it stays absent through the jsonb round-trip that persists the
    // attempt, so the stored snapshot never grows a fake empty-string figure.
    expect(JSON.parse(JSON.stringify(rows.q2.questionSnapshot))).not.toHaveProperty('imageUrl');
    expect(rows.q3.questionSnapshot?.imageUrl).toBeUndefined();
  });
});
