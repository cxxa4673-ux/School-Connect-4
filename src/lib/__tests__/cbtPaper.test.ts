import { describe, expect, it } from 'vitest';
import { buildCbtPaper, cbtPreflight, type CbtPaperInput } from '../cbtPaper';
import type { Question } from '../../types';

const question = (id: string, over: Partial<Question> = {}): Question =>
  ({
    id,
    subject: 'Physics',
    chapter: 'Rotational Motion',
    questionText: 'A wheel spins at 3 rad/s…',
    ...over,
  }) as Question;

const form = (over: Partial<CbtPaperInput> = {}): CbtPaperInput => ({
  id: 'test-1',
  title: '  Rotational motion — chapter test  ',
  subject: 'Physics',
  standardClass: 'Class 11',
  batchIds: [],
  targetExam: 'JEE Main',
  testType: 'Chapter Test',
  durationMinutes: 60,
  marksPerQuestion: 4,
  negativeMarks: 0,
  maxAttempts: 1,
  questions: [question('q1'), question('q2'), question('q3')],
  authorId: 'teacher-1',
  authorName: 'Dr. Vandana Rao',
  institutionId: 'inst-1',
  ...over,
});

describe('buildCbtPaper — the scoping actually survives', () => {
  it('writes the class the composer collected', () => {
    expect(buildCbtPaper(form()).standardClass).toBe('Class 11');
    expect(buildCbtPaper(form()).classLevel).toBe('Class 11');
  });

  it('keeps an empty batch list as "the whole class"', () => {
    expect(buildCbtPaper(form({ batchIds: [] })).batchIds).toEqual([]);
  });

  it('keeps specific batches (12A, not 12B)', () => {
    expect(buildCbtPaper(form({ batchIds: ['b-12a'] })).batchIds).toEqual(['b-12a']);
  });

  it('does not share the batch array with the caller (no later mutation leaks)', () => {
    const batches = ['b-12a'];
    const paper = buildCbtPaper(form({ batchIds: batches }));
    batches.push('b-12b');
    expect(paper.batchIds).toEqual(['b-12a']);
  });

  it('defaults to published and honours a draft', () => {
    expect(buildCbtPaper(form()).status).toBe('published');
    expect(buildCbtPaper(form({ status: 'draft' })).status).toBe('draft');
  });

  it('carries the window and the attempt cap', () => {
    const paper = buildCbtPaper(
      form({
        opensAt: '2026-10-21T03:30:00.000Z',
        closesAt: '2026-10-22T03:30:00.000Z',
        maxAttempts: 2,
      }),
    );
    expect(paper.scheduledAt).toBe('2026-10-21T03:30:00.000Z');
    expect(paper.closesAt).toBe('2026-10-22T03:30:00.000Z');
    expect(paper.maxAttempts).toBe(2);
  });

  it('treats an empty window as "no window", not as an invalid date', () => {
    const paper = buildCbtPaper(form());
    expect(paper.scheduledAt).toBeUndefined();
    expect(paper.closesAt).toBeUndefined();
  });

  it('derives the total from the real paper instead of a typed number', () => {
    expect(buildCbtPaper(form()).totalMarks).toBe(12);
    expect(buildCbtPaper(form({ marksPerQuestion: 2.5 })).totalMarks).toBe(7.5);
  });

  it('trims the title', () => {
    expect(buildCbtPaper(form()).title).toBe('Rotational motion — chapter test');
  });

  it('writes the marking scheme into the instructions', () => {
    const paper = buildCbtPaper(form({ marksPerQuestion: 4, negativeMarks: 1 }));
    const text = paper.instructions.join(' ');
    expect(text).toMatch(/carries 4 marks/);
    expect(text).toMatch(/deducts 1 mark/);
    expect(text).toMatch(/3 questions · 12 marks · 60 minutes/);
  });

  it('says so when there is no negative marking', () => {
    expect(buildCbtPaper(form({ negativeMarks: 0 })).instructions.join(' ')).toMatch(/no negative marking/i);
  });

  it('uses the teacher’s own instructions when they wrote any', () => {
    const paper = buildCbtPaper(form({ instructions: 'No calculator.\nWrite units.' }));
    expect(paper.instructions).toEqual(['No calculator.', 'Write units.']);
  });

  it('keeps the school stamp only when the paper is school-scoped', () => {
    expect(buildCbtPaper(form()).institutionId).toBe('inst-1');
    expect(buildCbtPaper(form({ institutionId: undefined })).institutionId).toBeUndefined();
  });

  it('keeps the author so the composer can list its own papers', () => {
    const paper = buildCbtPaper(form());
    expect(paper.authorId).toBe('teacher-1');
    expect(paper.authorName).toBe('Dr. Vandana Rao');
  });
});

describe('cbtPreflight — what blocks publishing', () => {
  const base = {
    title: 'Chapter test',
    standardClass: 'Class 11',
    questionCount: 10,
    durationMinutes: 60,
    marksPerQuestion: 4,
    maxAttempts: 1,
  };

  it('passes a complete paper', () => {
    expect(cbtPreflight(base)).toEqual([]);
  });

  it('refuses a paper with no class — the scoping would be lost', () => {
    expect(cbtPreflight({ ...base, standardClass: '' }).join(' ')).toMatch(/class/i);
  });

  it('refuses an empty paper', () => {
    expect(cbtPreflight({ ...base, questionCount: 0 }).join(' ')).toMatch(/at least one question/i);
  });

  it('refuses a one-minute paper', () => {
    expect(cbtPreflight({ ...base, durationMinutes: 1 }).join(' ')).toMatch(/5 minutes/i);
  });

  it('refuses zero marks per question', () => {
    expect(cbtPreflight({ ...base, marksPerQuestion: 0 }).join(' ')).toMatch(/positive/i);
  });

  it('refuses a window that closes before it opens', () => {
    const problems = cbtPreflight({
      ...base,
      opensAt: '2026-10-22T09:00:00.000Z',
      closesAt: '2026-10-21T09:00:00.000Z',
    });
    expect(problems.join(' ')).toMatch(/closing time must be after/i);
  });

  it('accepts a window of zero length? No — equal timestamps are refused too', () => {
    const same = '2026-10-22T09:00:00.000Z';
    expect(cbtPreflight({ ...base, opensAt: same, closesAt: same }).length).toBeGreaterThan(0);
  });

  it('refuses a negative attempt count', () => {
    expect(cbtPreflight({ ...base, maxAttempts: -1 }).join(' ')).toMatch(/attempts/i);
  });

  it('allows 0 attempts (unlimited) — that is the pre-migration behaviour', () => {
    expect(cbtPreflight({ ...base, maxAttempts: 0 })).toEqual([]);
  });
});
