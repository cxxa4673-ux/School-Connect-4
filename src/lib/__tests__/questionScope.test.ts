import { describe, expect, it } from 'vitest';
import {
  canManageQuestion,
  canTeacherUse,
  chapterCoverage,
  emptyChapters,
  isPlatformQuestion,
  pickerQuestions,
  questionScopeOf,
  sameQuestion,
  scopeQuestion,
} from '../questionScope';
import type { Question, SyllabusChapter } from '../../types';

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
    options: ['0', '2 cm', '3 cm', '6 cm'],
    correctOptionIndex: 1,
    explanation: '',
    difficulty: 'Medium',
    tags: [],
    authorId: 'teacher-1',
    ...over,
  }) as Question;

const teacher = { id: 'teacher-1', institutionId: 'inst-a', role: 'teacher' };
const otherSchoolTeacher = { id: 'teacher-2', institutionId: 'inst-b', role: 'teacher' };
const independentTeacher = { id: 'solo-1', institutionId: null, role: 'teacher' };

describe('scope of a row', () => {
  it('reads the explicit scope when present', () => {
    expect(questionScopeOf(q({ ownerScope: 'platform' }))).toBe('platform');
    expect(questionScopeOf(q({ ownerScope: 'institution' }))).toBe('institution');
    expect(questionScopeOf(q({ ownerScope: 'teacher' }))).toBe('teacher');
  });

  it('judges a legacy row by its author, never as platform', () => {
    expect(questionScopeOf(q())).toBe('teacher');
    expect(questionScopeOf(q({ institutionId: 'inst-a' }))).toBe('institution');
    expect(questionScopeOf(q({ authorId: undefined, teacherId: undefined }))).toBe('platform');
  });

  it('flags the platform bank, which is where the paid questions live', () => {
    expect(isPlatformQuestion(q({ ownerScope: 'platform' }))).toBe(true);
    expect(isPlatformQuestion(q({ ownerScope: 'institution' }))).toBe(false);
  });
});

describe('who may use a question', () => {
  it('never gives the platform bank to a school — the standing constraint', () => {
    const platformRow = q({ ownerScope: 'platform', institutionId: undefined });
    expect(canTeacherUse(platformRow, teacher)).toBe(false);
    expect(canTeacherUse(platformRow, otherSchoolTeacher)).toBe(false);
    expect(canTeacherUse(platformRow, { id: 'admin', role: 'institution_admin', institutionId: 'inst-a' })).toBe(false);
  });

  it('shares a school’s rows with that school’s faculty only', () => {
    const schoolRow = q({ ownerScope: 'institution', institutionId: 'inst-a', authorId: 'colleague-9' });
    expect(canTeacherUse(schoolRow, teacher)).toBe(true);
    expect(canTeacherUse(schoolRow, otherSchoolTeacher)).toBe(false);
  });

  it('keeps an independent teacher’s rows private', () => {
    const soloRow = q({ ownerScope: 'teacher', authorId: 'solo-1' });
    expect(canTeacherUse(soloRow, independentTeacher)).toBe(true);
    expect(canTeacherUse(soloRow, teacher)).toBe(false);
  });

  it('lets an author use their own row even when the scope says otherwise', () => {
    const row = q({ ownerScope: 'institution', institutionId: 'inst-b', authorId: 'teacher-1' });
    expect(canTeacherUse(row, teacher)).toBe(true);
  });
});

describe('the picker list', () => {
  const bank = [
    q({ id: 'mine', ownerScope: 'teacher', authorId: 'teacher-1' }),
    q({ id: 'shared', ownerScope: 'institution', institutionId: 'inst-a', authorId: 'c-1' }),
    q({ id: 'other-school', ownerScope: 'institution', institutionId: 'inst-b', authorId: 'c-2' }),
    q({ id: 'paid', ownerScope: 'platform', authorId: undefined, institutionId: undefined }),
  ];

  it('contains own + school rows and nothing else', () => {
    expect(pickerQuestions(bank, teacher).map((row) => row.id)).toEqual(['mine', 'shared']);
  });

  it('gives an independent teacher only their own rows', () => {
    const soloBank = [q({ id: 'solo', ownerScope: 'teacher', authorId: 'solo-1' }), ...bank];
    expect(pickerQuestions(soloBank, independentTeacher).map((row) => row.id)).toEqual(['solo']);
  });
});

describe('stamping a new row', () => {
  it('files a school teacher’s question under the school', () => {
    const scoped = scopeQuestion(q({ authorId: 'teacher-1' }), teacher);
    expect(scoped.ownerScope).toBe('institution');
    expect(scoped.ownerId).toBe('inst-a');
    expect(scoped.institutionId).toBe('inst-a');
  });

  it('keeps an independent teacher’s question on their own desk', () => {
    const scoped = scopeQuestion(q({ authorId: 'solo-1' }), independentTeacher);
    expect(scoped.ownerScope).toBe('teacher');
    expect(scoped.ownerId).toBe('solo-1');
    expect(scoped.institutionId).toBeUndefined();
  });
});

describe('management rights', () => {
  it('lets a teacher manage their own row', () => {
    expect(canManageQuestion(q({ ownerScope: 'teacher', authorId: 'teacher-1' }), teacher)).toBe(true);
  });

  it('lets a school admin manage the school’s rows but not another school’s', () => {
    const admin = { id: 'admin-1', institutionId: 'inst-a', role: 'institution_admin' };
    expect(canManageQuestion(q({ ownerScope: 'institution', institutionId: 'inst-a' }), admin)).toBe(true);
    expect(canManageQuestion(q({ ownerScope: 'institution', institutionId: 'inst-b' }), admin)).toBe(false);
  });

  it('never lets a school touch a platform row', () => {
    const admin = { id: 'admin-1', institutionId: 'inst-a', role: 'institution_admin' };
    expect(canManageQuestion(q({ ownerScope: 'platform' }), admin)).toBe(false);
  });
});

describe('literal duplicate check', () => {
  it('ignores case, HTML and punctuation', () => {
    expect(
      sameQuestion(
        { questionText: '<b>Find the   shift.</b>', options: ['0', '2 cm'] },
        { questionText: 'find the shift', options: ['0', '2 CM'] },
      ),
    ).toBe(true);
  });

  it('is not fooled by a different option order', () => {
    expect(
      sameQuestion({ questionText: 'Same?', options: ['a', 'b'] }, { questionText: 'Same?', options: ['b', 'a'] }),
    ).toBe(false);
  });
});

describe('chapter coverage', () => {
  const syllabus: SyllabusChapter[] = [
    { id: 's1', subject: 'Physics', name: 'Ray Optics', standardClass: 'Class 12', topics: [], weightagePercent: 8, status: 'Not Started', isHighYield: false, formulaSheetAvailable: false },
    { id: 's2', subject: 'Physics', name: 'Laws of Motion', standardClass: 'Class 11', topics: [], weightagePercent: 6, status: 'Not Started', isHighYield: false, formulaSheetAvailable: false },
    { id: 's3', subject: 'Physics', name: 'Thermodynamics', standardClass: 'Class 11', topics: [], weightagePercent: 5, status: 'Not Started', isHighYield: false, formulaSheetAvailable: false },
  ];

  const bank = [
    q({ id: 'a', chapter: 'Ray Optics', ownerScope: 'teacher', authorId: 'teacher-1' }),
    q({ id: 'b', chapter: 'ray optics', ownerScope: 'teacher', authorId: 'teacher-1' }),
    q({ id: 'c', chapter: 'Thermodynamics', ownerScope: 'teacher', authorId: 'teacher-1' }),
    q({ id: 'paid', chapter: 'Ray Optics', ownerScope: 'platform', authorId: undefined }),
  ];

  it('counts on the normalised name and ignores the platform bank', () => {
    const coverage = chapterCoverage(bank, syllabus, teacher);
    const ray = coverage.find((row) => row.chapter === 'Ray Optics');
    expect(ray?.count).toBe(2); // the platform row must not inflate a school's coverage
  });

  it('puts the empty chapters first — they are the to-do list', () => {
    const coverage = chapterCoverage(bank, syllabus, teacher);
    expect(coverage[0].chapter).toBe('Laws of Motion');
    expect(emptyChapters(coverage).map((row) => row.chapter)).toEqual(['Laws of Motion']);
  });

  it('keeps a chapter the teacher authored outside the syllabus', () => {
    const coverage = chapterCoverage([...bank, q({ id: 'x', chapter: 'Semiconductors', ownerScope: 'teacher', authorId: 'teacher-1' })], syllabus, teacher);
    expect(coverage.some((row) => row.chapter === 'Semiconductors' && row.count === 1)).toBe(true);
  });
});
