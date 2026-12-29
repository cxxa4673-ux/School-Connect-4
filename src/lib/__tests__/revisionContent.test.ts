import { describe, expect, it } from 'vitest';
import type { Question } from '../../types';
import type { PracticeEvent } from '../preparation';
import {
  answerLabel,
  chapterQuestionGroups,
  correctlyAnsweredIds,
  examStreamSubjects,
  latestWrongAnswers,
  pickDrillQuestions,
} from '../revisionContent';


const q = (id: string, over: Partial<Question> = {}): Question =>
  ({
    id,
    subject: 'Physics',
    chapter: 'Laws of Motion',
    topic: 'Friction',
    examType: 'JEE Main',
    year: 2024,
    questionText: `Question ${id}`,
    questionType: 'single_correct',
    options: ['1', '2', '3', '4'],
    correctOptionIndex: 2,
    explanation: 'Because.',
    difficulty: 'Medium',
    tags: [],
    ...over,
  }) as Question;

describe('examStreamSubjects', () => {
  it('maps exams to their subject streams', () => {
    expect(examStreamSubjects('NEET UG')).toEqual(['Physics', 'Chemistry', 'Biology']);
    expect(examStreamSubjects('JEE Main')).toEqual(['Physics', 'Chemistry', 'Mathematics']);
    expect(examStreamSubjects('SSC CGL')).toBeNull();
  });
});

describe('pickDrillQuestions', () => {
  const bank = [
    q('p1'),
    q('p2'),
    q('p3', { questionType: 'numerical', options: [] }),
    q('c1', { subject: 'Chemistry', chapter: 'Equilibrium' }),
    q('c2', { subject: 'Chemistry', chapter: 'Equilibrium' }),
    q('m1', { subject: 'Mathematics', chapter: 'Limits' }),
    q('b1', { subject: 'Biology', chapter: 'Cell', examType: 'NEET UG' }),
    q('n1', { examType: 'NEET UG' }),
  ];

  it('keeps the drill inside the exam and subject scope, MCQs only, spread across subjects', () => {
    const picked = pickDrillQuestions(bank, { exam: 'JEE Main', subjects: ['Physics', 'Chemistry', 'Mathematics'], count: 5, seed: 7 });
    expect(picked.length).toBe(5);
    expect(picked.every((x) => x.examType === 'JEE Main')).toBe(true);
    expect(picked.some((x) => x.questionType === 'numerical')).toBe(false);
    expect(new Set(picked.map((x) => x.subject)).size).toBe(3);
  });

  it('is stable for a seed and prefers questions not yet answered correctly', () => {
    const a = pickDrillQuestions(bank, { exam: 'JEE Main', count: 3, seed: 42 }).map((x) => x.id);
    const b = pickDrillQuestions(bank, { exam: 'JEE Main', count: 3, seed: 42 }).map((x) => x.id);
    expect(a).toEqual(b);
    const solved = new Set(['p1', 'c1', 'm1']);
    const fresh = pickDrillQuestions(bank, { exam: 'JEE Main', count: 3, seed: 1, answeredCorrectly: solved });
    expect(fresh.map((x) => x.id).sort()).toEqual(['c2', 'm1', 'p2']); // unsolved first, one solved question fills the last slot
    const fallback = pickDrillQuestions(bank, { exam: 'JEE Main', subject: 'Physics', count: 2, seed: 1, answeredCorrectly: new Set(['p1', 'p2']) });
    expect(fallback.length).toBe(2);
  });

  it('honours a chapter filter', () => {
    const picked = pickDrillQuestions(bank, { exam: 'JEE Main', chapter: 'Equilibrium', count: 5, seed: 3 });
    expect(picked.map((x) => x.chapter)).toEqual(['Equilibrium', 'Equilibrium']);
  });
});

describe('latestWrongAnswers / correctlyAnsweredIds', () => {
  const bank = [q('p1'), q('p2'), q('p3')];
  const ev = (questionId: string, correct: boolean, at: string, answer = 0): PracticeEvent => ({
    questionId,
    exam: 'JEE Main',
    subject: 'Physics',
    chapter: 'Laws of Motion',
    topic: 'Friction',
    correct,
    answer,
    at,
  });

  it('keeps only questions whose most recent answer was wrong, newest first', () => {
    const events = [
      ev('p1', false, '2026-09-01T10:00:00Z', 1),
      ev('p1', true, '2026-09-02T10:00:00Z', 2),
      ev('p2', true, '2026-09-01T10:00:00Z', 2),
      ev('p2', false, '2026-09-03T10:00:00Z', 0),
      ev('p3', false, '2026-09-04T10:00:00Z', 3),
      ev('zz', false, '2026-09-05T10:00:00Z', 3),
    ];
    const wrong = latestWrongAnswers(events, bank);
    expect(wrong.map((w) => w.question.id)).toEqual(['p3', 'p2']);
    expect(wrong[1].answer).toBe(0);
    expect(wrong[1].attempts).toBe(2);
    expect([...correctlyAnsweredIds(events)].sort()).toEqual(['p1', 'p2']);
  });
});

describe('chapterQuestionGroups / answerLabel', () => {
  it('groups bank questions per subject + chapter for one exam', () => {
    const groups = chapterQuestionGroups([q('a'), q('b'), q('c', { subject: 'Chemistry', chapter: 'Equilibrium', year: 2023 }), q('d', { examType: 'NEET UG' })], 'JEE Main', ['Physics', 'Chemistry']);
    expect(groups).toEqual([
      { subject: 'Chemistry', chapter: 'Equilibrium', count: 1, years: [2023] },
      { subject: 'Physics', chapter: 'Laws of Motion', count: 2, years: [2024] },
    ]);
  });

  it('labels answers for MCQ and numerical questions', () => {
    expect(answerLabel(q('a'))).toBe('(c) 3');
    expect(answerLabel(q('n', { questionType: 'numerical', options: [], numericalAnswer: 12.5 }))).toBe('12.5');
  });
});
