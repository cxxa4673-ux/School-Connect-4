/**
 * The PYQ archive normaliser behind `scripts/import-pyq-archive.mjs`.
 *
 * What it has to get right, because a mistake here is invisible:
 * - an unreadable answer key must REJECT the row, never quietly mean "option A"
 *   (on a 15 000-question import that is a bank full of wrong keys);
 * - a blank option column must not shift the key one option to the left;
 * - shift labels must match the ones the shipped bank already uses, or the same
 *   paper lands twice under two spellings;
 * - ids must equal the hash `src/server/platformContent.ts` computes, or a
 *   re-import duplicates the paper instead of updating it;
 * - `"(A) and (B) only"` must survive option-letter stripping.
 */
import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
// Plain .mjs helper shared with the import script, so it carries no types.
import * as pyq from '../../../scripts/lib/pyq-normalize.mjs';

type Draft = {
  questionText: string;
  options: string[];
  correctOptionIndex?: number;
  numericalAnswer?: number;
  numericalTolerance?: number;
  questionType: string;
  subject: string;
  chapter: string;
  examType: string;
  year?: number;
  shiftOrSet?: string;
  explanation?: string;
  formulaUsed?: string;
  keyConcept?: string;
  tags?: string[];
  difficulty?: string;
};
type Ctx = Record<string, unknown>;

const lib = pyq as unknown as {
  canonicalShift: (p: Record<string, unknown>) => string;
  parsePaperLabel: (s: string) => Record<string, unknown>;
  detectShape: (p: unknown) => string;
  cleanRichText: (s: unknown, o?: Ctx) => { text: string; figures: string[] };
  mathmlToText: (s: string) => string;
  normalizeSubject: (s: unknown) => string | null;
  normalizeDifficulty: (s: unknown) => string;
  parseNumericAnswer: (s: unknown) => { value: number; tolerance: number } | null;
  resolveOptionIndex: (raw: unknown, options: string[]) => number | null;
  zeroBasedIndex: (raw: unknown, options: string[]) => number | null;
  stableQuestionId: (h: typeof createHash, p: Record<string, unknown>) => string;
  patternSubject: (p: string | null, n: number) => string | null;
  patternIsNumerical: (p: string | null, n: number) => boolean;
  toDraft: (q: unknown, ctx?: Ctx) => { draft?: Draft; error?: string; figures?: string[] };
};

describe('paper identity', () => {
  it('parses the free-text labels archives use', () => {
    expect(lib.parsePaperLabel('JEE Main 2023 (31 Jan Shift 1)')).toMatchObject({
      examType: 'JEE Main', year: 2023, month: 'Jan', day: 31, shift: 1,
    });
    expect(lib.parsePaperLabel('JEE Main 2019 (9 April Morning Slot)')).toMatchObject({
      year: 2019, month: 'Apr', day: 9, shift: 1,
    });
    expect(lib.parsePaperLabel('JEE Main 2022 (29 Jun Evening Shift)')).toMatchObject({ shift: 2 });
    expect(lib.parsePaperLabel('AIEEE 2004 (Offline)')).toMatchObject({
      examType: 'AIEEE', year: 2004, shift: null, label: 'Offline',
    });
  });

  it('parses filenames from both archive conventions', () => {
    expect(lib.parsePaperLabel('JEE_Main_2023_01_Feb_Shift_1.json')).toMatchObject({
      examType: 'JEE Main', year: 2023, month: 'Feb', day: 1, shift: 1,
    });
    expect(lib.parsePaperLabel('jeeMain_2025_22Jan_shift1.json')).toMatchObject({
      examType: 'JEE Main', year: 2025, month: 'Jan', day: 22, shift: 1,
    });
  });

  it('emits the shift label the shipped bank already uses', () => {
    // data/question-banks/jee-main-pyq.json spells it exactly like this.
    expect(lib.canonicalShift({ year: 2025, month: 'Jan', day: 22, shift: 1 })).toBe('2025 Jan 22 Shift 1');
    expect(lib.canonicalShift({ year: 2026, month: 'Apr', day: 2, shift: 1 })).toBe('2026 Apr 02 Shift 1');
  });

  it('degrades instead of inventing a date it does not have', () => {
    expect(lib.canonicalShift({ year: 2012, label: 'Offline' })).toBe('2012 Offline');
    expect(lib.canonicalShift({ year: 2010 })).toBe('2010');
  });
});

describe('answer keys', () => {
  const options = ['30', '32', '34', '36'];

  it('reads letters, 1-based numbers and option text', () => {
    expect(lib.resolveOptionIndex('c', options)).toBe(2);
    expect(lib.resolveOptionIndex('(D)', options)).toBe(3);
    expect(lib.resolveOptionIndex('3', options)).toBe(2);
    expect(lib.resolveOptionIndex('34', options)).toBe(2);
  });

  it('returns null rather than defaulting to option A', () => {
    expect(lib.resolveOptionIndex('', options)).toBeNull();
    expect(lib.resolveOptionIndex(null, options)).toBeNull();
    expect(lib.resolveOptionIndex('Z', options)).toBeNull();
    expect(lib.resolveOptionIndex('9', options)).toBeNull();
    expect(lib.resolveOptionIndex('not an option', options)).toBeNull();
  });

  it('rejects a letter that points at a blank column', () => {
    expect(lib.resolveOptionIndex('b', ['30', '', '34', '36'])).toBeNull();
  });
});

describe('toDraft', () => {
  const base = {
    question_number: 3,
    question_text: 'A block of mass 2 kg slides down a frictionless incline of 30 degrees. Find its acceleration.',
    options: { a: '2.5', b: '4.9', c: '9.8', d: '1.2' },
    correct_answer: 'b',
    subject: 'Physics',
  };
  const defaults = { examType: 'JEE Main', year: 2025, month: 'Jan', day: 22, shift: 1 };

  it('produces a draft the admin bulk importer accepts', () => {
    const { draft, error } = lib.toDraft(base, { defaults });
    expect(error).toBeUndefined();
    expect(draft).toMatchObject({
      examType: 'JEE Main',
      year: 2025,
      shiftOrSet: '2025 Jan 22 Shift 1',
      subject: 'Physics',
      questionType: 'single_correct',
      correctOptionIndex: 1,
    });
    expect(draft!.options).toEqual(['2.5', '4.9', '9.8', '1.2']);
  });

  it('refuses a row whose answer key cannot be read', () => {
    const { draft, error } = lib.toDraft({ ...base, correct_answer: '' }, { defaults });
    expect(draft).toBeUndefined();
    expect(error).toMatch(/answer key unreadable/);
  });

  it('refuses a row with no subject unless a paper pattern is chosen', () => {
    const { error } = lib.toDraft({ ...base, subject: null }, { defaults });
    expect(error).toMatch(/subject missing/);
    const withPattern = lib.toDraft({ ...base, subject: null }, { defaults, pattern: 'jee-main-75' });
    // Question 3 of a 75-question NTA paper is Mathematics.
    expect(withPattern.draft?.subject).toBe('Mathematics');
  });

  it('keeps the key aligned when an option column is blank', () => {
    const { draft } = lib.toDraft(
      { ...base, options: { a: '2.5', b: '', c: '9.8', d: '1.2' }, correct_answer: 'c' },
      { defaults },
    );
    // "C" is the third COLUMN; after dropping the blank it is the second option.
    expect(draft!.options).toEqual(['2.5', '9.8', '1.2']);
    expect(draft!.options[draft!.correctOptionIndex!]).toBe('9.8');
  });

  it('turns a Section-B question into a numerical with the keyed value', () => {
    const { draft } = lib.toDraft(
      { ...base, question_number: 21, options: { a: '30', b: '32', c: '34', d: '36' }, correct_answer: 'c' },
      { defaults, pattern: 'jee-main-75' },
    );
    expect(draft).toMatchObject({ questionType: 'numerical', numericalAnswer: 34, numericalTolerance: 0 });
  });

  it('does not apply a paper pattern that was not asked for', () => {
    const { draft } = lib.toDraft({ ...base, question_number: 21 }, { defaults });
    expect(draft!.questionType).toBe('single_correct');
  });

  it('will not place a question it cannot date', () => {
    const { draft } = lib.toDraft(base, { defaults: { examType: 'JEE Main' } });
    expect(draft!.shiftOrSet).toBeUndefined();
  });

  it('keeps an explicit numerical tolerance of 0', () => {
    const { draft } = lib.toDraft(
      { ...base, question_type: 'numerical', numerical_answer: '3.5', tolerance: 0, options: {} },
      { defaults },
    );
    expect(draft).toMatchObject({ numericalAnswer: 3.5, numericalTolerance: 0 });
  });
});

describe('option-letter stripping', () => {
  const q = (options: string[]) => ({
    question_text: 'Which of the statements given below are correct for the reaction shown?',
    options,
    correct_answer: 'a',
    subject: 'Chemistry',
  });

  it('is off by default', () => {
    const { draft } = lib.toDraft(q(['(a) Bulk modulus', '(b) Compressibility', '(c) Energy density', '(d) Rigidity']));
    expect(draft!.options[0]).toBe('(a) Bulk modulus');
  });

  it('strips positional letters when asked', () => {
    const { draft } = lib.toDraft(
      q(['(a) Bulk modulus', '(b) Compressibility', '(c) Energy density', '(d) Rigidity']),
      { stripOptionLetters: true },
    );
    expect(draft!.options).toEqual(['Bulk modulus', 'Compressibility', 'Energy density', 'Rigidity']);
  });

  it('leaves real option text alone', () => {
    // A JEE staple: the leading "(A)" is part of the answer, not a column label.
    const { draft } = lib.toDraft(
      q(['(A) and (B) only', '(B) and (C) only', '(A) and (C) only', '(A), (B) and (C)']),
      { stripOptionLetters: true },
    );
    expect(draft!.options[0]).toBe('(A) and (B) only');
  });
});

describe('markup cleaning', () => {
  it('converts MathML to readable text instead of broken LaTeX', () => {
    const out = lib.mathmlToText('<math xmlns="http://www.w3.org/1998/Math/MathML"><mo>-</mo><msub><mi>NH</mi><mn>2</mn></msub></math>');
    expect(out).toContain('NH₂');
    expect(out).not.toContain('<m');
    // A stray `$` would break the whole KaTeX question card.
    expect(out).not.toContain('$');
  });

  it('pulls images out into a [Figure: … — url] reference', () => {
    const { text, figures } = lib.cleanRichText(
      '<p>See the circuit</p><p><img src="assets/q12.png" alt="circuit" /></p>',
      { assetBase: 'https://cdn.example.com/pyq' },
    );
    expect(figures).toEqual(['https://cdn.example.com/pyq/assets/q12.png']);
    expect(text).toContain('[Figure: circuit — https://cdn.example.com/pyq/assets/q12.png]');
    expect(text).not.toContain('<img');
  });

  it('never emits a relative image path as a usable URL', () => {
    const { text, figures } = lib.cleanRichText('<img src="assets\\q12.png" />');
    expect(figures).toEqual([]);
    expect(text).toContain('not exported');
  });

  it('leaves maths that merely looks like HTML alone', () => {
    expect(lib.cleanRichText('If $x<1$ and $a^2>b$ then').text).toBe('If $x<1$ and $a^2>b$ then');
  });

  it('tags a figure question so it can be found later', () => {
    const { draft } = lib.toDraft({
      question_text: 'Find the current in the circuit shown <img src="https://x.test/c.png" alt="circuit">',
      options: ['1 A', '2 A', '3 A', '4 A'],
      correct_answer: 'a',
      subject: 'Physics',
    });
    expect(draft!.tags).toContain('Figure-based');
  });
});

describe('0-based vs 1-based answer fields', () => {
  const options = ['2 m', '4 m', '6 m', '8 m'];
  const stem = {
    question_text: 'A particle moves with constant velocity. How far does it travel in two seconds?',
    options,
    subject: 'Physics',
  };

  /**
   * The bug this pins: a dataset that exports `correct_option_index: 2`
   * (0-based, our own field name) was read through the 1-based "Option 3"
   * rule, so every key moved one option to the left — silently.
   */
  it('reads correct_option_index strictly 0-based', () => {
    const { draft } = lib.toDraft({ ...stem, correct_option_index: 2 });
    expect(draft!.options[draft!.correctOptionIndex!]).toBe('6 m');
  });

  it('still reads an ambiguous answer column 1-based', () => {
    const { draft } = lib.toDraft({ ...stem, correct_answer: '3' });
    expect(draft!.options[draft!.correctOptionIndex!]).toBe('6 m');
  });

  it('refuses an out-of-range 0-based index instead of falling back', () => {
    const { error } = lib.toDraft({ ...stem, correctOptionIndex: 9 });
    expect(error).toMatch(/answer key unreadable/);
    expect(lib.zeroBasedIndex(0, options)).toBe(0);
    expect(lib.zeroBasedIndex(4, options)).toBeNull();
    expect(lib.zeroBasedIndex('not a number', options)).toBeNull();
  });
});

describe('questions with no date or shift', () => {
  const q = {
    question_text: 'Which of these has the dimensions of energy per unit volume?',
    options: ['Pressure', 'Force', 'Momentum', 'Power'],
    correct_answer: 'a',
    subject: 'Physics',
    year: 2019,
  };

  /**
   * A bank of ~16 000 PYQs always has stragglers whose source only knows the
   * year. Filing them as "2019" would create a paper that never happened and
   * put it in the PYQ explorer next to the real sittings.
   */
  it('parks them in a clearly-labelled shift instead of inventing a paper', () => {
    const { draft } = lib.toDraft(q, { defaults: { examType: 'JEE Main' } });
    expect(draft!.shiftOrSet).toBe('2019 Shift unknown');
    expect(draft!.tags).toContain('Shift unknown');
  });

  it('does not tag a paper that really has a date', () => {
    const { draft } = lib.toDraft(q, { defaults: { examType: 'JEE Main', month: 'Apr', day: 9, shift: 1 } });
    expect(draft!.shiftOrSet).toBe('2019 Apr 09 Shift 1');
    expect(draft!.tags ?? []).not.toContain('Shift unknown');
  });
});

describe('ExamSIDE-style exports', () => {
  const payload = {
    index: 56,
    type: 'numerical',
    difficulty: 3,
    pyq_info: 'JEE Main 2023 (31 Jan Shift 1)',
    tags: { exam_name: 'JEE Main', subject_name: 'Chemistry', chapter_name: 'Amines', year: '2023', shift: 'shift_1' },
    question: { text: '<p>How many of the transformations below give aromatic amines?</p>' },
    options: [],
    correct_answer: '3',
    solution: { text: '<p>Hoffmann bromamide converts <math><mo>-</mo><msub><mi>CONH</mi><mn>2</mn></msub></math> into an amine.</p>' },
  };

  it('unwraps {text: …} fields instead of stringifying the object', () => {
    const { draft } = lib.toDraft(payload);
    expect(draft!.questionText).toBe('How many of the transformations below give aromatic amines?');
    // The bug this pins: `String({text})` produced a literal "[object Object]"
    // as the solution of every imported question.
    expect(draft!.explanation).not.toContain('[object Object]');
    expect(draft!.explanation).toContain('CONH₂');
  });

  it('reads the paper identity out of the free-text pyq_info', () => {
    const { draft } = lib.toDraft(payload);
    expect(draft).toMatchObject({
      examType: 'JEE Main', year: 2023, shiftOrSet: '2023 Jan 31 Shift 1',
      subject: 'Chemistry', chapter: 'Amines', questionType: 'numerical', numericalAnswer: 3,
    });
  });
});

describe('stable ids', () => {
  const parts = {
    examType: 'JEE Main', year: 2025, shift: '2025 Jan 22 Shift 1',
    text: 'Find the acceleration', options: ['1', '2', '3', '4'],
  };

  it('matches the hash the server computes, so a re-import updates', () => {
    // Same formula as stableQuestionId in src/server/platformContent.ts.
    const seed = ['jee main', 2025, '2025 jan 22 shift 1', 'find the acceleration', '1|2|3|4'].join('~');
    const expected = `q_pf_${createHash('sha1').update(seed).digest('hex').slice(0, 24)}`;
    expect(lib.stableQuestionId(createHash, parts)).toBe(expected);
  });

  it('ignores whitespace and case differences between exports', () => {
    const a = lib.stableQuestionId(createHash, parts);
    const b = lib.stableQuestionId(createHash, { ...parts, text: '  Find   the\nAcceleration  ' });
    expect(a).toBe(b);
  });

  it('separates two shifts that share a question text', () => {
    const a = lib.stableQuestionId(createHash, parts);
    const b = lib.stableQuestionId(createHash, { ...parts, shift: '2025 Jan 22 Shift 2' });
    expect(a).not.toBe(b);
  });
});

describe('shape detection', () => {
  it('recognises the archive layouts the importer supports', () => {
    expect(lib.detectShape([{ question_number: 1, options: { a: '1' }, correct_answer: 'a' }])).toBe('examoven');
    expect(lib.detectShape({ pyq_info: 'JEE Main 2023 (31 Jan Shift 1)', question: { text: 'x' } })).toBe('examside');
    expect(lib.detectShape([{ questionText: 'x', options: ['a', 'b'] }])).toBe('flat');
    expect(lib.detectShape([])).toBe('unknown');
    expect(lib.detectShape({ nope: true })).toBe('unknown');
  });
});

describe('field normalisers', () => {
  it('maps subject aliases the way the rest of the app expects', () => {
    expect(lib.normalizeSubject('maths')).toBe('Mathematics');
    expect(lib.normalizeSubject('Botany')).toBe('Biology');
    expect(lib.normalizeSubject('history')).toBeNull();
  });

  it('accepts both word and numeric difficulty scales', () => {
    expect(lib.normalizeDifficulty('easy')).toBe('Easy');
    expect(lib.normalizeDifficulty(3)).toBe('Hard');
    expect(lib.normalizeDifficulty('')).toBe('Medium');
  });

  it('derives a sane tolerance from the precision printed in the source', () => {
    expect(lib.parseNumericAnswer('34')).toEqual({ value: 34, tolerance: 0 });
    expect(lib.parseNumericAnswer('1.25')).toEqual({ value: 1.25, tolerance: 0.005 });
    expect(lib.parseNumericAnswer('−3')).toEqual({ value: -3, tolerance: 0 });
    expect(lib.parseNumericAnswer('about 5')).toBeNull();
  });

  it('knows which questions are Section B in each NTA pattern', () => {
    expect(lib.patternIsNumerical('jee-main-75', 21)).toBe(true);
    expect(lib.patternIsNumerical('jee-main-75', 20)).toBe(false);
    expect(lib.patternIsNumerical('jee-main-90', 55)).toBe(true);
    expect(lib.patternSubject('jee-main-90', 61)).toBe('Chemistry');
    expect(lib.patternIsNumerical(null, 21)).toBe(false);
  });
});
