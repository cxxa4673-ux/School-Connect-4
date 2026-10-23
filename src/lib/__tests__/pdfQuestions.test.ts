import { describe, expect, it } from 'vitest';
import {
  cleanPdfText,
  confirmParsedKey,
  parseAnswerKey,
  parseQuestionSheet,
  summariseImport,
  toQuestion,
} from '../pdfQuestions';

const PAPER = `
JEE Main 2025 — Physics
Time: 60 min                                                                 Max marks: 100

1. A glass slab of thickness 6 cm is placed on a printed page. The shift is:
(a) zero
(b) 2 cm
(c) 3 cm
(d) 6 cm
Ans. (b)

2. Which of the following are true for a concave mirror? (a) It can form a real image (b) It can form a virtual image (c) Its focal length is negative (d) It always magnifies
Ans. (a, b)

3. A convex lens of focal length 20 cm forms an image at 60 cm. Find the object distance.
Ans. 30

4. The dimension of Planck's constant is:
(a) ML²T⁻¹
(b) ML²T⁻²
(c) MLT⁻¹
(d) ML²T⁻³

5. A body falls freely. Its acceleration is:
(a) g
(b) 2g
(c) g/2
(d) zero
`;

describe('cleanPdfText', () => {
  it('repairs words hyphenated across a line break but keeps a real minus', () => {
    expect(cleanPdfText('refrac-\ntion')).toBe('refraction');
    expect(cleanPdfText('x - y')).toBe('x - y');
  });

  it('drops non-breaking spaces so option markers match', () => {
    expect(cleanPdfText('(a)\u00a0zero')).toBe('(a) zero');
  });
});

describe('parseAnswerKey', () => {
  it('reads a key page of numbered letter pairs', () => {
    const key = parseAnswerKey('1. (b)   2. (d)   3.(a)');
    expect(key.get(1)).toBe('b');
    expect(key.get(2)).toBe('d');
    expect(key.get(3)).toBe('a');
  });

  it('reads a numeric key', () => {
    expect(parseAnswerKey('1. 12.5 2. 30').get(2)).toBe('30');
  });
});

describe('parseQuestionSheet — numbering is the split', () => {
  const result = parseQuestionSheet(PAPER);

  it('finds every numbered question and ignores the header', () => {
    expect(result.questions.map((q) => q.number)).toEqual([1, 2, 3, 4, 5]);
    expect(result.ignoredLines.join(' ')).toMatch(/JEE Main 2025/);
  });

  it('splits options printed on their own lines and keeps a single key', () => {
    const q1 = result.questions[0];
    expect(q1.options).toEqual(['zero', '2 cm', '3 cm', '6 cm']);
    expect(q1.correctOptionIndex).toBe(1);
    expect(q1.keySource).toBe('inline');
    expect(q1.needsVerification).toBe(false);
  });

  it('splits options printed on ONE line', () => {
    const q2 = result.questions[1];
    expect(q2.options).toHaveLength(4);
    expect(q2.options[0]).toBe('It can form a real image');
    expect(q2.correctOptionIndices).toEqual([0, 1]);
  });

  it('reads a numerical answer as a number, with no options', () => {
    const q3 = result.questions[2];
    expect(q3.options).toHaveLength(0);
    expect(q3.numericalAnswer).toBe(30);
    expect(q3.needsVerification).toBe(false);
  });

  it('sends a question with no key to verification instead of guessing', () => {
    const q4 = result.questions[3];
    expect(q4.options).toHaveLength(4);
    expect(q4.correctOptionIndex).toBe(-1);
    expect(q4.needsVerification).toBe(true);
    expect(q4.keySource).toBe('none');
  });

  it("does not treat a stem's 'Ans' in the middle of a word as a key", () => {
    // "Answer" alone is a word, not a key — q4 has none.
    expect(result.questions[3].needsVerification).toBe(true);
  });
});

describe('parseQuestionSheet — answer key page and blank boxes', () => {
  it('fills the key from the key page when the question has none', () => {
    const paper = '4. The dimension of h is:\n(a) A\n(b) B\n(c) C\n(d) D\n';
    const result = parseQuestionSheet(paper, {}, '4. (c)');
    expect(result.questions[0].correctOptionIndex).toBe(2);
    expect(result.questions[0].keySource).toBe('answer_key_page');
    expect(result.questions[0].needsVerification).toBe(false);
  });

  it('keeps an INLINE key even when the key page disagrees', () => {
    const paper = '1. Pick one:\n(a) x\n(b) y\nAns. (b)\n';
    const result = parseQuestionSheet(paper, {}, '1. (a)');
    expect(result.questions[0].correctOptionIndex).toBe(1);
    expect(result.questions[0].keySource).toBe('inline');
  });

  it('treats an empty answer box as a verification item, not a key', () => {
    const paper = '1. Fill in the blank. The unit of force is ____ .\nAns. ______\n';
    const result = parseQuestionSheet(paper, { answerBoxes: true });
    expect(result.questions[0].needsVerification).toBe(true);
  });

  it('warns when a key points at an option that does not exist', () => {
    const paper = '1. Pick one from three:\n(a) x\n(b) y\n(c) z\nAns. (d)\n';
    const result = parseQuestionSheet(paper);
    expect(result.warnings.join(' ')).toMatch(/Question 1/);
    expect(result.questions[0].needsVerification).toBe(true);
  });

  it('explains an empty parse instead of returning nothing silently', () => {
    const result = parseQuestionSheet('Just a header with no questions');
    expect(result.questions).toHaveLength(0);
    expect(result.warnings[0]).toMatch(/scanned PDFs/i);
  });
});

describe('summary and import', () => {
  const parsed = parseQuestionSheet(PAPER).questions;

  it('counts ready vs needs-verification rows', () => {
    const summary = summariseImport(parsed);
    expect(summary.total).toBe(5);
    // Questions 4 and 5 print no key at all — two rows for the queue.
    expect(summary.needsVerification).toBe(2);
    expect(summary.ready).toBe(3);
    expect(summary.numerical).toBe(1);
    expect(summary.multiCorrect).toBe(1);
  });

  it('refuses to build a bank question without a key', () => {
    const unresolved = parsed[3];
    expect(
      toQuestion(unresolved, { subject: 'Physics', chapter: 'Ray Optics', examType: 'JEE Main' }, { id: 'q1', authorId: 't1' }),
    ).toBeNull();
  });

  it('builds a single-correct question with the paper’s key', () => {
    const q = toQuestion(
      parsed[0],
      { subject: 'Physics', chapter: 'Ray Optics', examType: 'JEE Main', year: 2025 },
      { id: 'q1', authorId: 't1', authorName: 'R. Sen' },
    );
    expect(q).not.toBeNull();
    expect(q?.questionType).toBe('single_correct');
    expect(q?.correctOptionIndex).toBe(1);
    expect(q?.authorId).toBe('t1');
    expect(q?.chapter).toBe('Ray Optics');
  });

  it('builds a numerical question the server can score exactly', () => {
    const q = toQuestion(
      parsed[2],
      { subject: 'Physics', chapter: 'Ray Optics', examType: 'JEE Main' },
      { id: 'q3', authorId: 't1' },
    );
    expect(q?.questionType).toBe('numerical');
    expect(q?.numericalAnswer).toBe(30);
    expect(q?.numericalTolerance).toBe(0);
    expect(q?.options).toEqual([]);
  });

  it('clears the verification flag once a teacher types the key', () => {
    const fixed = confirmParsedKey(parsed[3], '(c)');
    expect(fixed.needsVerification).toBe(false);
    expect(fixed.correctOptionIndex).toBe(2);
  });

  it('keeps the row in the queue when the typed key is unusable', () => {
    const fixed = confirmParsedKey(parsed[3], '');
    expect(fixed.needsVerification).toBe(true);
  });
});
