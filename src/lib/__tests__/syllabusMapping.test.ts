import { describe, expect, it } from 'vitest';
import {
  buildMappingReport,
  chapterSimilarity,
  copyOnWriteChapter,
  isChapterVisibleTo,
  mappingPatch,
  mappingProgress,
  normaliseChapterName,
  suggestChapter,
  visibleSyllabus,
} from '../syllabusMapping';
import type { Question, SyllabusChapter } from '../../types';

const chapter = (over: Partial<SyllabusChapter> & Record<string, unknown> = {}): SyllabusChapter =>
  ({
    id: 'ch-1',
    subject: 'Physics',
    name: 'Ray Optics',
    standardClass: 'Class 12',
    topics: [],
    weightagePercent: 8,
    status: 'Not Started',
    isHighYield: false,
    formulaSheetAvailable: false,
    ...over,
  }) as SyllabusChapter;

const q = (over: Partial<Question> & Record<string, unknown> = {}): Question =>
  ({
    id: 'q1',
    subject: 'Physics',
    chapter: 'Ray Optics',
    topic: 'Refraction',
    examType: 'JEE Main',
    year: 2025,
    questionText: 'A glass slab is placed on a page. Find the shift.',
    questionType: 'single_correct',
    options: ['0', '2 cm'],
    correctOptionIndex: 1,
    explanation: '',
    difficulty: 'Medium',
    tags: [],
    authorId: 't-1',
    ...over,
  }) as Question;

describe('names', () => {
  it('normalises case, punctuation and &', () => {
    expect(normaliseChapterName('Ray-Optics & Instruments')).toBe('ray optics and instruments');
    expect(normaliseChapterName('  RAY   OPTICS ')).toBe('ray optics');
  });

  it('scores the same chapter written two ways as identical', () => {
    expect(chapterSimilarity('ray optics', 'Ray Optics')).toBe(1);
  });

  it('scores the long official title above the suggestion threshold', () => {
    expect(chapterSimilarity('Ray Optics', 'Ray Optics and Optical Instruments')).toBeGreaterThanOrEqual(0.6);
  });

  it('does not match unrelated chapters', () => {
    expect(chapterSimilarity('Thermodynamics', 'Ray Optics')).toBeLessThan(0.3);
    expect(chapterSimilarity('', 'Ray Optics')).toBe(0);
  });
});

describe('suggesting a chapter', () => {
  const pool = [
    chapter({ id: 'ch-ray', name: 'Ray Optics' }),
    chapter({ id: 'ch-lom', name: 'Laws of Motion' }),
  ];

  it('returns an exact hit without asking for confirmation', () => {
    const suggestion = suggestChapter('ray-optics', pool);
    expect(suggestion.exact).toBe(true);
    expect(suggestion.chapter?.id).toBe('ch-ray');
  });

  it('suggests the long-form title for the short name', () => {
    const suggestion = suggestChapter('Ray Optics', [chapter({ id: 'ch-long', name: 'Ray Optics and Optical Instruments' })]);
    expect(suggestion.chapter?.id).toBe('ch-long');
    expect(suggestion.score).toBeGreaterThanOrEqual(0.6);
  });

  it('returns null but still shows the closest alternative for a bad name', () => {
    const suggestion = suggestChapter('Quantum Field Theory', pool);
    expect(suggestion.chapter).toBeNull();
    expect(suggestion.alternatives.length).toBeGreaterThan(0);
  });

  it('never suggests another school’s private copy', () => {
    const otherSchool = chapter({ id: 'ch-x', name: 'Ray Optics', institutionId: 'inst-b' } as never);
    const suggestion = suggestChapter('Ray Optics', [otherSchool], { institutionId: 'inst-a' });
    expect(suggestion.chapter).toBeNull();
    expect(suggestion.alternatives).toHaveLength(0);
  });
});

describe('the mapping report', () => {
  const chapters = [
    chapter({ id: 'ch-ray', name: 'Ray Optics' }),
    chapter({ id: 'ch-lom', name: 'Laws of Motion' }),
  ];

  it('groups questions by normalised text and counts them', () => {
    const rows = buildMappingReport(
      [
        q({ id: '1', chapter: 'Ray Optics' }),
        q({ id: '2', chapter: 'ray optics' }),
        q({ id: '3', chapter: 'Laws of Motion' }),
      ],
      chapters,
    );
    const ray = rows.find((row) => row.text.toLowerCase() === 'ray optics');
    expect(ray?.count).toBe(2);
    expect(rows[0].count).toBe(2); // biggest group first
  });

  it('marks an already-mapped group and does not re-suggest it', () => {
    const rows = buildMappingReport([q({ chapterId: 'ch-ray' })], chapters);
    expect(rows[0].status).toBe('already_mapped');
    expect(rows[0].target?.id).toBe('ch-ray');
  });

  it('reports a suggestion differently from an exact match', () => {
    const rows = buildMappingReport(
      [q({ chapter: 'Ray Optics and Optical Instruments' })],
      [chapter({ id: 'ch-short', name: 'Ray Optics' })],
    );
    expect(rows[0].status).toBe('suggested');
    expect(rows[0].target?.id).toBe('ch-short');
  });

  it('counts progress over rows and questions', () => {
    const rows = buildMappingReport(
      [
        q({ id: '1', chapter: 'Ray Optics', chapterId: 'ch-ray' } as never),
        q({ id: '2', chapter: 'Optics (old)' }),
      ],
      chapters,
    );
    const progress = mappingProgress(rows);
    expect(progress.total).toBe(2);
    expect(progress.mapped).toBe(1);
    expect(progress.questionsTotal).toBe(2);
    expect(progress.questionsCovered).toBe(1);
  });

  it('builds the patch that rewrites the display text and the id together', () => {
    const rows = buildMappingReport([q({ chapter: 'ray optics' })], chapters);
    const patch = mappingPatch(rows[0], chapters[0]);
    expect(patch).toEqual({
      chapter: 'Ray Optics',
      chapterId: 'ch-ray',
      subject: 'Physics',
      standardClass: 'Class 12',
    });
  });
});

describe('copy-on-write syllabus', () => {
  const platform = chapter({
    topics: [{ id: 't1', name: 'Refraction', completed: true }],
  });

  it('creates a school-owned copy with a fresh id and no inherited progress', () => {
    const copy = copyOnWriteChapter(platform, 'inst-a', { id: 'ch-copy' });
    expect(copy.id).toBe('ch-copy');
    expect(copy.institutionId).toBe('inst-a');
    expect(copy.sourceChapterId).toBe('ch-1');
    expect(copy.status).toBe('Not Started');
    expect(copy.topics[0].completed).toBe(false);
  });

  it('leaves the platform row untouched', () => {
    copyOnWriteChapter(platform, 'inst-a', { id: 'ch-copy' });
    expect(platform.topics[0].completed).toBe(true);
    expect((platform as never as { institutionId?: string }).institutionId).toBeUndefined();
  });

  it('shows a school the defaults plus its own copies, and nothing of another school', () => {
    const mine = copyOnWriteChapter(platform, 'inst-a', { id: 'ch-mine' });
    const theirs = copyOnWriteChapter(platform, 'inst-b', { id: 'ch-theirs' });
    const visible = visibleSyllabus([platform, mine as SyllabusChapter, theirs as SyllabusChapter], 'inst-a');
    expect(visible.map((row) => row.id).sort()).toEqual(['ch-1', 'ch-mine']);
    expect(isChapterVisibleTo(theirs as SyllabusChapter, 'inst-a')).toBe(false);
  });
});
