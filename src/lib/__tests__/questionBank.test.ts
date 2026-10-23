import { describe, expect, it } from 'vitest';
import type { Question, SyllabusChapter } from '../../types';
import {
  ASSERTION_OPTIONS,
  autoPaper,
  blankDraft,
  buildChapterClassIndex,
  buildQuestion,
  facetCounts,
  filterQuestions,
  findDuplicate,
  normaliseKey,
  pickRandom,
  questionFingerprint,
  stemSimilarity,
  validateQuestionDraft,
  type QuestionDraft,
} from '../questionBank';

const q = (over: Partial<Question>): Question =>
  ({
    id: 'q',
    subject: 'Physics',
    chapter: 'Ray Optics',
    topic: 'Refraction',
    examType: 'JEE Main',
    year: 2024,
    questionText: 'A ray of light passes through a glass slab.',
    questionType: 'single_correct',
    options: ['A', 'B', 'C', 'D'],
    correctOptionIndex: 1,
    explanation: '',
    difficulty: 'Medium',
    tags: [],
    ...over,
  }) as Question;

const syllabus = [
  { id: 'c1', name: 'Ray Optics', subject: 'Physics', standardClass: 'Class 12', topics: [] },
  { id: 'c2', name: 'Laws of Motion', subject: 'Physics', standardClass: 'Class 11', topics: [] },
  { id: 'c3', name: 'ray-optics', subject: 'Physics', standardClass: 'Class 10', topics: [] },
] as unknown as SyllabusChapter[];

describe('normaliseKey', () => {
  it('collapses case, punctuation and spacing to one comparison form', () => {
    expect(normaliseKey('  Ray-Optics!! ')).toBe('ray optics');
    expect(normaliseKey('RAY  optics')).toBe('ray optics');
  });
});

describe('class filtering goes through the syllabus, not the chapter name', () => {
  const index = buildChapterClassIndex(syllabus);

  it('finds a chapter taught in one class', () => {
    const rows = [q({ id: 'a' }), q({ id: 'b', chapter: 'Laws of Motion' })];
    expect(filterQuestions(rows, { classes: ['Class 11'] }, index).map((r) => r.id)).toEqual(['b']);
  });

  it('matches the chapter even when the bank spells it differently', () => {
    const rows = [q({ id: 'a', chapter: 'ray-optics' })];
    expect(filterQuestions(rows, { classes: ['Class 12'] }, index).map((r) => r.id)).toEqual(['a']);
  });

  it('keeps every class a chapter is taught in', () => {
    const index2 = buildChapterClassIndex([
      ...syllabus,
      { id: 'x', name: 'Ray Optics', subject: 'Physics', standardClass: 'Class 12', topics: [] } as unknown as SyllabusChapter,
    ]);
    const rows = [q({ id: 'a' })];
    expect(filterQuestions(rows, { classes: ['Class 10', 'Class 12'] }, index2)).toHaveLength(1);
  });

  it('drops a question whose chapter the syllabus does not place in that class', () => {
    const rows = [q({ id: 'a', chapter: 'Something Unlisted' })];
    expect(filterQuestions(rows, { classes: ['Class 12'] }, index)).toEqual([]);
  });

  it('honours an explicit class on the question over the syllabus', () => {
    const rows = [q({ id: 'a', standardClass: 'Class 9' } as Partial<Question>)];
    expect(filterQuestions(rows, { classes: ['Class 9'] }, index)).toHaveLength(1);
    expect(filterQuestions(rows, { classes: ['Class 12'] }, index)).toEqual([]);
  });
});

describe('filterQuestions', () => {
  const rows = [
    q({ id: 'a', subject: 'Physics', chapter: 'Ray Optics', topic: 'Refraction', difficulty: 'Easy' }),
    q({ id: 'b', subject: 'Chemistry', chapter: 'Thermodynamics', topic: 'Entropy', difficulty: 'Hard', questionType: 'numerical' }),
    q({ id: 'c', subject: 'Physics', chapter: 'Laws of Motion', topic: 'Friction', difficulty: 'Hard', questionType: 'multi_correct' }),
  ];

  it('filters by subject, chapter, topic, difficulty and type together', () => {
    expect(filterQuestions(rows, { subject: 'Physics' }).map((r) => r.id)).toEqual(['a', 'c']);
    expect(filterQuestions(rows, { chapters: ['ray optics'] }).map((r) => r.id)).toEqual(['a']);
    expect(filterQuestions(rows, { topics: ['Friction'] }).map((r) => r.id)).toEqual(['c']);
    expect(filterQuestions(rows, { difficulty: 'Hard' }).map((r) => r.id)).toEqual(['b', 'c']);
    expect(filterQuestions(rows, { types: ['numerical'] }).map((r) => r.id)).toEqual(['b']);
  });

  it('searches stem, chapter, topic and year', () => {
    expect(filterQuestions(rows, { search: 'glass slab' })).toHaveLength(3);
    expect(filterQuestions(rows, { search: 'entropy' }).map((r) => r.id)).toEqual(['b']);
    expect(filterQuestions(rows, { search: '2024' })).toHaveLength(3);
  });

  it('treats an empty filter as "everything"', () => {
    expect(filterQuestions(rows, {})).toHaveLength(3);
  });

  it('never returns a question with no text (a hydrated stub)', () => {
    expect(filterQuestions([...rows, q({ id: 'd', questionText: '' })], {})).toHaveLength(3);
  });
});

describe('facetCounts — a count ignores its own filter', () => {
  const rows = [
    q({ id: 'a', chapter: 'Ray Optics' }),
    q({ id: 'b', chapter: 'Ray Optics' }),
    q({ id: 'c', chapter: 'Laws of Motion' }),
  ];

  it('keeps every chapter visible while one chapter is selected', () => {
    const facets = facetCounts(rows, { chapters: ['Ray Optics'] });
    expect(facets.total).toBe(2);
    // The list the teacher picked from must not collapse to the single pick.
    expect(facets.chapters).toEqual([
      { value: 'Ray Optics', count: 2 },
      { value: 'Laws of Motion', count: 1 },
    ]);
  });

  it('ignores only its OWN filter — the subject list still sees the chapter filter', () => {
    const facets = facetCounts(rows, { chapters: ['Laws of Motion'] });
    expect(facets.subjects).toEqual([{ value: 'Physics', count: 1 }]);
    expect(facets.total).toBe(1);
  });

  it('keeps the other subjects countable while one subject is chosen', () => {
    const mixed = [
      ...rows,
      q({ id: 'd', subject: 'Chemistry', chapter: 'Thermodynamics' }),
      q({ id: 'e', subject: 'Chemistry', chapter: 'Thermodynamics' }),
    ];
    const facets = facetCounts(mixed, { subject: 'Physics' });
    expect(facets.total).toBe(3);
    expect(facets.subjects).toEqual([
      { value: 'Physics', count: 3 },
      { value: 'Chemistry', count: 2 },
    ]);
  });

  it('reports zero chapters for an empty bank without throwing', () => {
    expect(facetCounts([], {})).toEqual({
      total: 0,
      subjects: [],
      chapters: [],
      topics: [],
      difficulties: [],
      types: [],
    });
  });
});

describe('pickRandom', () => {
  const pool = Array.from({ length: 10 }, (_, i) => i);

  it('returns the requested count, never more than the pool', () => {
    expect(pickRandom(pool, 3, () => 0.5)).toHaveLength(3);
    expect(pickRandom(pool, 99, () => 0.5)).toHaveLength(10);
    expect(pickRandom(pool, 0)).toHaveLength(0);
    expect(pickRandom(pool, -5)).toHaveLength(0);
  });

  it('does not mutate the caller’s array', () => {
    const before = [...pool];
    pickRandom(pool, 5, () => 0.3);
    expect(pool).toEqual(before);
  });

  it('is deterministic for a given RNG', () => {
    const rng = () => 0.42;
    expect(pickRandom(pool, 4, rng)).toEqual(pickRandom(pool, 4, rng));
  });
});

describe('autoPaper — an even spread, not whatever sorted first', () => {
  const build = () => [
    ...Array.from({ length: 6 }, (_, i) => q({ id: `ro${i}`, chapter: 'Ray Optics' })),
    ...Array.from({ length: 6 }, (_, i) => q({ id: `lm${i}`, chapter: 'Laws of Motion' })),
    ...Array.from({ length: 6 }, (_, i) => q({ id: `th${i}`, chapter: 'Thermodynamics', subject: 'Chemistry' })),
  ];

  it('takes a balanced share from each chapter', () => {
    const picked = autoPaper(build(), { total: 6 });
    const counts = picked.reduce<Record<string, number>>((acc, row) => {
      acc[row.chapter] = (acc[row.chapter] || 0) + 1;
      return acc;
    }, {});
    expect(counts).toEqual({ 'Ray Optics': 2, 'Laws of Motion': 2, Thermodynamics: 2 });
  });

  it('stops at the pool size when asked for more', () => {
    expect(autoPaper(build(), { total: 99 })).toHaveLength(18);
  });

  it('prefers the requested difficulty without dropping the rest', () => {
    const pool = [
      q({ id: 'e1', chapter: 'A', difficulty: 'Easy' }),
      q({ id: 'h1', chapter: 'A', difficulty: 'Hard' }),
      q({ id: 'h2', chapter: 'B', difficulty: 'Hard' }),
      q({ id: 'e2', chapter: 'B', difficulty: 'Easy' }),
    ];
    const picked = autoPaper(pool, { total: 4, preferDifficulty: 'Hard' });
    expect(picked.slice(0, 2).every((row) => row.difficulty === 'Hard')).toBe(true);
    expect(picked).toHaveLength(4);
  });

  it('returns nothing for a zero request or an empty pool', () => {
    expect(autoPaper(build(), { total: 0 })).toEqual([]);
    expect(autoPaper([], { total: 5 })).toEqual([]);
  });
});

describe('validateQuestionDraft', () => {
  const base = (over: Partial<QuestionDraft>): QuestionDraft => ({
    ...blankDraft('Physics'),
    chapter: 'Ray Optics',
    questionText: 'A ray passes through a slab. Find the emergent shift.',
    options: ['1 cm', '2 cm', '3 cm', '4 cm'],
    correctOptionIndex: 1,
    ...over,
  });

  it('accepts a complete single-correct question and trims its text', () => {
    const result = validateQuestionDraft(base({ questionText: '  What is the shift?  ' }));
    expect(result.ok).toBe(true);
    expect(result.clean?.questionText).toBe('What is the shift?');
    expect(result.clean?.correctOptionIndex).toBe(1);
  });

  it('rejects a missing stem and a missing chapter', () => {
    expect(validateQuestionDraft(base({ questionText: '  ' })).errors).toContain(
      'Write the question (at least 5 characters).',
    );
    expect(validateQuestionDraft(base({ chapter: '' })).errors).toContain('Choose or type a chapter.');
  });

  it('rejects gaps and duplicate options', () => {
    expect(validateQuestionDraft(base({ options: ['1 cm', '', '3 cm', '4 cm'] })).ok).toBe(false);
    expect(
      validateQuestionDraft(base({ options: ['1 cm', '1 cm', '3 cm', '4 cm'] })).errors,
    ).toContain('Two options are identical.');
  });

  it('requires a chosen correct option for single-correct', () => {
    expect(validateQuestionDraft(base({ correctOptionIndex: -1 })).errors).toContain(
      'Choose the correct option.',
    );
  });

  it('requires at least one key for multi-correct and derives the scalar key', () => {
    const none = validateQuestionDraft(base({ questionType: 'multi_correct', correctOptionIndices: [] }));
    expect(none.errors).toContain('Tick at least one correct option.');

    const ok = validateQuestionDraft(
      base({ questionType: 'multi_correct', correctOptionIndices: [3, 1, 1] }),
    );
    expect(ok.ok).toBe(true);
    // Sorted, de-duplicated, and the scalar key is the first of the list.
    expect(ok.clean?.correctOptionIndices).toEqual([1, 3]);
    expect(ok.clean?.correctOptionIndex).toBe(1);
  });

  it('gives assertion–reason its four fixed choices', () => {
    const draft = base({
      questionType: 'assertion_reason',
      options: ['', '', '', ''],
      correctOptionIndex: 0,
    });
    const result = validateQuestionDraft(draft);
    expect(result.ok).toBe(true);
    expect(result.clean?.options).toEqual(ASSERTION_OPTIONS);
  });

  it('accepts a numerical answer with an optional tolerance', () => {
    const ok = validateQuestionDraft(
      base({ questionType: 'numerical', numericalAnswer: '12.5', numericalTolerance: '0.1' }),
    );
    expect(ok.ok).toBe(true);
    expect(ok.clean?.numericalAnswer).toBe(12.5);
    expect(ok.clean?.numericalTolerance).toBe(0.1);

    const noTolerance = validateQuestionDraft(
      base({ questionType: 'numerical', numericalAnswer: '7' }),
    );
    expect(noTolerance.clean?.numericalTolerance).toBe(0);
  });

  it('rejects a numerical without an answer, or with junk or a negative tolerance', () => {
    expect(
      validateQuestionDraft(base({ questionType: 'numerical', numericalAnswer: '' })).errors,
    ).toContain('Enter the correct numerical answer.');
    expect(
      validateQuestionDraft(base({ questionType: 'numerical', numericalAnswer: 'abc' })).ok,
    ).toBe(false);
    expect(
      validateQuestionDraft(
        base({ questionType: 'numerical', numericalAnswer: '5', numericalTolerance: '-1' }),
      ).errors,
    ).toContain('Tolerance must be 0 or a positive number.');
  });
});

describe('buildQuestion', () => {
  it('carries attribution, type-specific fields and skips empty ones', () => {
    const draft: QuestionDraft = {
      ...blankDraft('Chemistry'),
      chapter: 'Thermodynamics',
      topic: 'Entropy',
      questionText: 'Find the change in entropy.',
      questionType: 'numerical',
      numericalAnswer: '3.5',
      numericalTolerance: '0.05',
      standardClass: 'Class 11',
    };
    const built = buildQuestion(draft, {
      id: 'new-1',
      authorId: 'u1',
      authorName: 'Tanay',
      examType: 'JEE Main',
    });
    expect(built).not.toBeNull();
    expect(built).toMatchObject({
      id: 'new-1',
      authorId: 'u1',
      teacherId: 'u1',
      questionType: 'numerical',
      numericalAnswer: 3.5,
      numericalTolerance: 0.05,
      standardClass: 'Class 11',
    });
    expect(built?.correctOptionIndices).toBeUndefined();
  });

  it('returns null rather than a broken question', () => {
    expect(
      buildQuestion(blankDraft(), { id: 'x', authorId: 'u1', examType: 'JEE Main' }),
    ).toBeNull();
  });
});

describe('duplicates', () => {
  it('fingerprints the same question identically regardless of spacing or option order', () => {
    const a = q({ questionText: 'Find <b>the</b> shift.', options: ['1', '2', '3', '4'] });
    const b = q({ questionText: 'find the   SHIFT', options: ['4', '3', '2', '1'] });
    expect(questionFingerprint(a)).toBe(questionFingerprint(b));
  });

  it('flags an exact duplicate in the bank', () => {
    const existing = [q({ id: 'dup', questionText: 'Find the emergent shift.' })];
    const hit = findDuplicate(
      { questionText: 'find the emergent   shift', options: ['A', 'B', 'C', 'D'], questionType: 'single_correct' },
      existing,
    );
    expect(hit).toMatchObject({ exact: true, similarity: 1 });
    expect(hit?.question.id).toBe('dup');
  });

  it('does NOT warn on unrelated questions', () => {
    const existing = [q({ id: 'other', questionText: 'State the laws of thermodynamics.' })];
    expect(
      findDuplicate(
        { questionText: 'A ray passes through a glass slab.', options: [], questionType: 'single_correct' },
        existing,
      ),
    ).toBeNull();
  });

  it('similarity is 1 for identical text and 0 for disjoint text', () => {
    expect(stemSimilarity('find the emergent shift', 'find the emergent shift')).toBe(1);
    expect(stemSimilarity('refraction glass slab', 'entropy thermodynamics')).toBe(0);
  });
});
