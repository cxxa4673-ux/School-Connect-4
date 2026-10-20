/**
 * Campus curriculum numbers — the rules the institution console will render.
 *
 * The screen is going to be re-skinned with the campus template, so these tests
 * pin the LOGIC rather than the markup: what counts as the school's, what must
 * never be counted as theirs, and which chapters the school actually sees.
 *
 * The one that matters most: `questions` in context is the union of the
 * platform bank and every school's rows. Showing `questions.length` as "your
 * bank" is the single most flattering (and most wrong) number a campus admin
 * could be given, because a campus seat does not buy the platform catalogue.
 */
import { describe, expect, it } from 'vitest';
import {
  curriculumHeadline,
  curriculumStats,
  institutionBankTotals,
  visibleChaptersForSchool,
} from '../institutionCurriculum';
import type { Question, SyllabusChapter } from '../../types';

const question = (over: Partial<Question>): Question =>
  ({
    id: 'q',
    subject: 'Physics',
    chapter: 'Ray Optics',
    topic: 'Lenses',
    examType: 'JEE Main',
    questionText: 'stem',
    options: ['a', 'b', 'c', 'd'],
    correctOptionIndex: 0,
    difficulty: 'Medium',
    marks: 4,
    negativeMarks: 1,
    ...over,
  }) as Question;

const chapter = (over: Partial<SyllabusChapter>): SyllabusChapter =>
  ({
    id: 'ch_1',
    subject: 'Physics',
    name: 'Ray Optics',
    standardClass: 'Class 12',
    targetExam: 'JEE Main',
    exams: ['JEE Main'],
    topics: [],
    status: 'Not Started',
    ...over,
  }) as SyllabusChapter;

const viewer = { id: 'admin_1', institutionId: 'ins_a', role: 'institution_admin' };

describe('institutionBankTotals', () => {
  it('never folds the platform bank into the school’s own count', () => {
    const totals = institutionBankTotals(
      [
        question({ id: 'p1', ownerScope: 'platform' }),
        question({ id: 'p2', ownerScope: 'platform' }),
        question({ id: 'i1', ownerScope: 'institution', institutionId: 'ins_a' }),
        question({ id: 't1', ownerScope: 'teacher', ownerId: 't_1' }),
      ],
      'ins_a',
    );

    expect(totals).toEqual({ platform: 2, institution: 1, teacher: 1, mine: 1 });
    // The number a campus screen prints as "ours" must not include platform rows.
    expect(totals.mine).not.toBe(4);
  });

  it('does not count another school’s rows as mine', () => {
    const totals = institutionBankTotals(
      [
        question({ id: 'a', ownerScope: 'institution', institutionId: 'ins_a' }),
        question({ id: 'b', ownerScope: 'institution', institutionId: 'ins_b' }),
      ],
      'ins_a',
    );
    expect(totals.institution).toBe(2);
    expect(totals.mine).toBe(1);
  });

  it('treats a legacy row with an institution id as institution-owned', () => {
    // No ownerScope column on rows written before migration 20261021150000.
    const totals = institutionBankTotals(
      [question({ id: 'legacy', institutionId: 'ins_a' })],
      'ins_a',
    );
    expect(totals.institution).toBe(1);
    expect(totals.mine).toBe(1);
  });

  it('reports zero for a school that has authored nothing', () => {
    const totals = institutionBankTotals([question({ ownerScope: 'platform' })], 'ins_new');
    expect(totals.mine).toBe(0);
    expect(totals.platform).toBe(1);
  });
});

describe('visibleChaptersForSchool', () => {
  it('hides a platform default once the school has its own copy', () => {
    const visible = visibleChaptersForSchool(
      [
        chapter({ id: 'ch_default' }),
        chapter({
          id: 'ch_copy',
          institutionId: 'ins_a',
          sourceChapterId: 'ch_default',
        } as Partial<SyllabusChapter>),
      ],
      'ins_a',
    );

    expect(visible.map((row) => row.id)).toEqual(['ch_copy']);
  });

  it('hides another school’s chapters entirely', () => {
    const visible = visibleChaptersForSchool(
      [
        chapter({ id: 'ch_default' }),
        chapter({ id: 'ch_other', institutionId: 'ins_b' } as Partial<SyllabusChapter>),
      ],
      'ins_a',
    );
    expect(visible.map((row) => row.id)).toEqual(['ch_default']);
  });
});

describe('curriculumStats', () => {
  it('counts covered and empty chapters against what the school sees', () => {
    const stats = curriculumStats(
      [
        question({ id: 'q1', ownerScope: 'institution', institutionId: 'ins_a', chapter: 'Ray Optics' }),
      ],
      [chapter({ id: 'ch_1', name: 'Ray Optics' }), chapter({ id: 'ch_2', name: 'Wave Optics' })],
      viewer,
    );

    expect(stats.chapterCount).toBe(2);
    expect(stats.coveredChapters).toBe(1);
    expect(stats.emptyChapters).toEqual(['Wave Optics']);
  });

  it('headline never claims the platform catalogue as the school’s', () => {
    const stats = curriculumStats(
      [question({ ownerScope: 'platform' })],
      [chapter({ id: 'ch_1', name: 'Ray Optics' })],
      viewer,
    );
    expect(curriculumHeadline(stats)).toBe('None of your 1 chapters have questions yet.');
  });

  it('says so when the school has no syllabus at all', () => {
    const stats = curriculumStats([], [], viewer);
    expect(curriculumHeadline(stats)).toBe('No syllabus mapped for this school yet.');
  });
});
