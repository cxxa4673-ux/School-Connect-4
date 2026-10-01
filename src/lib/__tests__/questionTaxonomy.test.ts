/**
 * The taxonomy module is the single place both the browser and the server
 * decide what a question's difficulty, year, exam and marking scheme mean.
 * These tests pin the contracts that the Admin Console bugs came from:
 * a second vocabulary, an unvalidated year, a hardcoded +4/-1, and a closed
 * exam list.
 */
import { describe, it, expect } from 'vitest';
import {
  QUESTION_DIFFICULTIES,
  TEST_DIFFICULTIES,
  normalizeQuestionDifficulty,
  normalizeTestDifficulty,
  mergeExamChoices,
  DEFAULT_EXAMS,
  isValidQuestionYear,
  sanitizeQuestionYear,
  questionYearChoices,
  markingFor,
  clampMarking,
  markingSchemeLine,
  questionFingerprint,
} from '../questionTaxonomy';

describe('question difficulty vocabulary', () => {
  it('is the scale the student UI reads (Easy/Medium/Hard)', () => {
    expect([...QUESTION_DIFFICULTIES]).toEqual(['Easy', 'Medium', 'Hard']);
  });

  it('maps the Admin Console legacy words onto it', () => {
    // These three are exactly what the old upload form wrote.
    expect(normalizeQuestionDifficulty('Easy')).toBe('Easy');
    expect(normalizeQuestionDifficulty('Moderate')).toBe('Medium');
    expect(normalizeQuestionDifficulty('Tough')).toBe('Hard');
  });

  it('absorbs spreadsheet casing and spacing', () => {
    expect(normalizeQuestionDifficulty('  hARD ')).toBe('Hard');
    expect(normalizeQuestionDifficulty('DIFFICULT')).toBe('Hard');
    expect(normalizeQuestionDifficulty('average')).toBe('Medium');
  });

  it('never invents a value outside the scale', () => {
    for (const input of ['', null, undefined, 'spicy', 42, {}]) {
      expect(QUESTION_DIFFICULTIES).toContain(normalizeQuestionDifficulty(input));
    }
  });
});

describe('test difficulty vocabulary', () => {
  it('is a DIFFERENT, pre-existing scale and stays that way', () => {
    expect([...TEST_DIFFICULTIES]).toEqual(['Easy', 'Moderate', 'Challenging']);
  });

  it('turns the composer\'s old "Tough" into a value the Test type allows', () => {
    expect(normalizeTestDifficulty('Tough')).toBe('Challenging');
    expect(normalizeTestDifficulty('Hard')).toBe('Challenging');
    // "Medium" is a question word; on a test it means Moderate.
    expect(normalizeTestDifficulty('Medium')).toBe('Moderate');
  });
});

describe('exam choices', () => {
  it('keeps the shipped defaults', () => {
    expect(mergeExamChoices()).toEqual([...DEFAULT_EXAMS]);
  });

  it('adds exams that only exist in the bank (CSV imports)', () => {
    const merged = mergeExamChoices(['WBJEE', 'JEE Main']);
    expect(merged).toContain('WBJEE');
    // …without duplicating one that is already a default.
    expect(merged.filter((e) => e === 'JEE Main')).toHaveLength(1);
  });

  it('always includes the current value so a form cannot show a blank select', () => {
    expect(mergeExamChoices([], 'BITSAT')).toContain('BITSAT');
  });

  it('ignores blanks and whitespace-only entries', () => {
    expect(mergeExamChoices(['', '   '])).toEqual([...DEFAULT_EXAMS]);
  });
});

describe('question year', () => {
  const now = new Date('2026-10-01T00:00:00Z');

  it('rejects the typo the free-text field used to accept', () => {
    expect(isValidQuestionYear(20233, now)).toBe(false);
    expect(sanitizeQuestionYear(20233, now)).toBeNull();
  });

  it('accepts a real PYQ year and next year', () => {
    expect(isValidQuestionYear(2023, now)).toBe(true);
    expect(isValidQuestionYear(2027, now)).toBe(true);
    expect(isValidQuestionYear(2028, now)).toBe(false);
  });

  it('rejects anything before the archive starts', () => {
    expect(isValidQuestionYear(1989, now)).toBe(false);
    expect(isValidQuestionYear(1990, now)).toBe(true);
  });

  it('offers newest-first choices that are all valid', () => {
    const choices = questionYearChoices(now);
    expect(choices[0]).toBe(2027);
    expect(choices[choices.length - 1]).toBe(1990);
    expect(choices.every((y) => isValidQuestionYear(y, now))).toBe(true);
  });
});

describe('marking schemes', () => {
  it('uses each exam\'s published paper, not a global +4/-1', () => {
    expect(markingFor('JEE Main')).toEqual({ marksPerQuestion: 4, negativeMarks: 1 });
    expect(markingFor('SSC CGL')).toEqual({ marksPerQuestion: 2, negativeMarks: 0.5 });
    expect(markingFor('UPSC CSE')).toEqual({ marksPerQuestion: 2, negativeMarks: 0.66 });
    expect(markingFor('CBSE Class 12')).toEqual({ marksPerQuestion: 1, negativeMarks: 0 });
  });

  it('falls back for exams with no single published scheme', () => {
    expect(markingFor('JEE Advanced')).toEqual({ marksPerQuestion: 4, negativeMarks: 1 });
    expect(markingFor('Imported Exam')).toEqual({ marksPerQuestion: 4, negativeMarks: 1 });
  });

  it('clamps hand-typed values into something scorable', () => {
    expect(clampMarking({ marksPerQuestion: 0, negativeMarks: 0 }).marksPerQuestion).toBe(4);
    expect(clampMarking({ marksPerQuestion: 999, negativeMarks: 0 }).marksPerQuestion).toBe(100);
    // A penalty larger than the reward is never a real paper.
    expect(clampMarking({ marksPerQuestion: 2, negativeMarks: 9 }).negativeMarks).toBe(2);
    expect(clampMarking({ marksPerQuestion: 4, negativeMarks: -3 }).negativeMarks).toBe(0);
  });

  it('writes the instructions line from the real numbers', () => {
    expect(markingSchemeLine({ marksPerQuestion: 2, negativeMarks: 0.5 }))
      .toBe('Marking Scheme: +2 for Correct, -0.5 for Incorrect, 0 for Unattempted.');
  });

  it('says "no negative marking" instead of "-0 for Incorrect"', () => {
    expect(markingSchemeLine({ marksPerQuestion: 1, negativeMarks: 0 }))
      .toBe('Marking Scheme: +1 for Correct, no negative marking, 0 for Unattempted.');
  });
});

describe('duplicate fingerprint', () => {
  it('sees through the drift between two exports of one question', () => {
    const a = questionFingerprint('JEE Main', 'What is the  value of g?');
    const b = questionFingerprint('jee main', 'what is the value of G?!');
    expect(a).toBe(b);
  });

  it('keeps the same statement separate across exams', () => {
    expect(questionFingerprint('NEET UG', 'Define osmosis.'))
      .not.toBe(questionFingerprint('CBSE Class 12', 'Define osmosis.'));
  });

  it('does not collapse two genuinely different questions', () => {
    expect(questionFingerprint('JEE Main', 'Find x when x+1=3'))
      .not.toBe(questionFingerprint('JEE Main', 'Find x when x+1=4'));
  });
});
