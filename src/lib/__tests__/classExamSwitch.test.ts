import { describe, expect, it } from 'vitest';
import { effectiveExamFor, canSelectExam } from '../trackRules';
import { subjectScope, juniorClassNumber } from '../subjectScope';
import { examMatches } from '../pyqExamMatch';
import { examsCompatible } from '../examCatalog';
import { defaultKnowledgeClass, knowledgeClassOptions, knowledgeExamFilter } from '../knowledgeScope';
import { examChapterScope } from '../examChapterScope';
import { readWeakPack } from '../weakTopics';

describe('class → exam track (effectiveExamFor)', () => {
  it('Class 1–8 always resolves to Boards, even with a stale JEE Main on the profile', () => {
    expect(canSelectExam('Class 8')).toBe(false);
    expect(effectiveExamFor({ standardClass: 'Class 8', targetExam: 'JEE Main' })).toBe('Boards');
    expect(effectiveExamFor({ standardClass: 'Class 3' })).toBe('Boards');
  });
  it('Class 9–12 / Dropper keep the chosen exam; none chosen → Boards', () => {
    expect(effectiveExamFor({ standardClass: 'Class 12', targetExam: 'NEET UG' })).toBe('NEET UG');
    expect(effectiveExamFor({ standardClass: 'Dropper Batch', targetExam: 'JEE Advanced' })).toBe('JEE Advanced');
    expect(effectiveExamFor({ standardClass: 'Class 10' })).toBe('Boards');
  });
  it('no class, no exam → undefined (caller decides the fallback)', () => {
    expect(effectiveExamFor({})).toBeUndefined();
    expect(effectiveExamFor(null)).toBeUndefined();
  });
});

describe('subjectScope is class-aware', () => {
  it('Class 1–10 students get Science + Mathematics regardless of exam label', () => {
    expect(juniorClassNumber('Class 6')).toBe(6);
    expect(juniorClassNumber('Class 11')).toBeNull();
    expect(juniorClassNumber('Dropper Batch')).toBeNull();
    const scope = subjectScope({ role: 'student', standardClass: 'Class 6' } as never, null, 'Boards');
    expect(scope.subjects).toEqual(['Science', 'Mathematics']);
    expect(scope.label).toBe('Class 6 subjects');
  });
  it('Class 11/12 students keep the exam subject set', () => {
    const scope = subjectScope({ role: 'student', standardClass: 'Class 12' } as never, null, 'NEET UG');
    expect(scope.subjects).toEqual(['Physics', 'Chemistry', 'Biology']);
  });
});

describe('one exam matcher for every screen', () => {
  it('Boards family matches across legacy CBSE labels', () => {
    expect(examMatches('CBSE Class 12', 'Boards')).toBe(true);
    expect(examMatches('CBSE Class 10', 'Boards')).toBe(true);
    expect(examMatches('Boards', 'CBSE Class 11')).toBe(true);
    expect(examMatches('CBSE Class 12', 'NEET UG')).toBe(false);
    expect(examMatches('JEE Main', 'Boards')).toBe(false);
  });
  it('examsCompatible agrees with examMatches on aliases', () => {
    expect(examsCompatible('NEET', 'NEET UG')).toBe(true);
    expect(examsCompatible('JEE Mains', 'JEE Main')).toBe(true);
    expect(examsCompatible('CBSE Class 12', 'Boards')).toBe(true);
    expect(examsCompatible('JEE Main', 'NEET UG')).toBe(false);
  });
});

describe('chapter-knowledge class/exam scope', () => {
  const items = [
    { id: 'a', classLevel: 'Class 11', exams: ['JEE Main', 'NEET UG'] },
    { id: 'b', classLevel: 'Class 12', exams: ['JEE Main'] },
    { id: 'c', classLevel: 'Class 12', exams: ['NEET UG'] },
    { id: 'd', classLevel: 'Class 12' },
  ];
  it('defaults to the student class only when the bundle has it', () => {
    expect(defaultKnowledgeClass('Class 12', items)).toBe('Class 12');
    expect(defaultKnowledgeClass('Class 9', items)).toBe('All');
    expect(defaultKnowledgeClass(undefined, items)).toBe('All');
    expect(knowledgeClassOptions(items)).toEqual(['All', 'Class 11', 'Class 12']);
  });
  it('filters by the current exam when the bundle covers it, keeps untagged records', () => {
    const neet = knowledgeExamFilter(items, 'NEET UG');
    expect(neet.covered).toBe(true);
    expect(items.filter(neet.matches).map((k) => k.id)).toEqual(['a', 'c', 'd']);
    const jee = knowledgeExamFilter(items, 'JEE Mains');
    expect(items.filter(jee.matches).map((k) => k.id)).toEqual(['a', 'b', 'd']);
  });
  it('does not blank the page for an exam the bundle has no chapters for', () => {
    const wb = knowledgeExamFilter(items, 'WBJEE');
    expect(wb.covered).toBe(false);
    expect(items.filter(wb.matches)).toHaveLength(4);
  });
});

describe('exam → chapter scope (Revision Studio)', () => {
  const bundle = [
    { id: 'ray', subject: 'Physics', chapter: 'Ray Optics and Optical Instruments', exams: ['JEE Main', 'NEET UG'] },
    { id: 'quad', subject: 'Mathematics', chapter: 'Quadratic Equations', exams: ['JEE Main'] },
    { id: 'bio', subject: 'Biology', chapter: 'Cell: The Unit of Life', exams: ['NEET UG'] },
  ] as never[];

  it('bundle-covered exams keep the bundled filter (no extra notice)', () => {
    const jee = examChapterScope(bundle, 'JEE Main');
    expect(jee.source).toBe('bundle');
    expect(jee.covered).toBe(true);
    expect(jee.note).toBe('');
    expect(bundle.filter((k) => jee.matches(k as never)).map((k) => (k as { id: string }).id)).toEqual(['ray', 'quad']);
  });

  it('an exam with its own question bank shows only its own chapters', () => {
    const scope = examChapterScope(bundle, 'WBJEE', {
      questions: [
        { examType: 'WBJEE', subject: 'Physics', chapter: 'Ray Optics' },
        { examType: 'WBJEE', subject: 'Physics', chapter: 'Semiconductors' },
        { examType: 'JEE Main', subject: 'Mathematics', chapter: 'Quadratic Equation' },
      ],
    });
    expect(scope.covered).toBe(true);
    expect(scope.source).toBe('bank');
    expect(scope.withRecords).toBe(1);
    expect(scope.chapters.map((c) => c.chapter)).toEqual(['Ray Optics', 'Semiconductors']);
    expect(bundle.filter((k) => scope.matches(k as never)).map((k) => (k as { id: string }).id)).toEqual(['ray']);
    expect(scope.note).toContain('WBJEE question bank');
  });

  it('an exam with a published syllabus falls back to the syllabus chapters', () => {
    const scope = examChapterScope(bundle, 'IIT JAM', {
      syllabus: [{ subject: 'Biology', name: 'Cell: The Unit of Life', targetExam: 'IIT JAM' }],
    });
    expect(scope.covered).toBe(true);
    expect(scope.source).toBe('syllabus');
    expect(bundle.filter((k) => scope.matches(k as never)).map((k) => (k as { id: string }).id)).toEqual(['bio']);
  });

  it('an admin-added exam with no content matches nothing — and never re-serves another exam\'s chapters', () => {
    const scope = examChapterScope(bundle, 'IIT JAM');
    expect(scope.covered).toBe(false);
    expect(scope.source).toBe('none');
    expect(bundle.filter((k) => scope.matches(k as never))).toHaveLength(0);
    // The explicit opt-in is the only way to the general (JEE/NEET) chapters.
    expect(bundle.filter((k) => scope.general(k as never))).toHaveLength(3);
    expect(scope.note).toContain('IIT JAM');
  });

  it('names the unmapped bank chapters instead of pretending they have sheets', () => {
    const scope = examChapterScope(bundle, 'SSC CGL', {
      questions: [{ examType: 'SSC CGL', subject: 'Physics', chapter: 'Everyday Science' }],
    });
    expect(scope.covered).toBe(false);
    expect(scope.source).toBe('bank');
    expect(scope.chapters).toEqual([{ subject: 'Physics', chapter: 'Everyday Science' }]);
    expect(scope.note).toContain('none of them has a bundled');
  });

  it('scopes a content ROW (guide / notes / formula sheet) the same way', () => {
    // Generated editorial rows carry the knowledge id in their own id.
    const jee = examChapterScope(bundle, 'JEE Main');
    expect(jee.chapterInScope({ id: 'sc_ray_formulas' })).toBe(true);
    expect(jee.chapterInScope({ id: 'sc_bio_notes' })).toBe(false); // NEET-only chapter
    // Hand-written rows carry subject + chapter.
    expect(jee.chapterInScope({ subject: 'Mathematics', chapter: 'Quadratic Equations' })).toBe(true);
    // A row with no chapter (whole-subject material) is not chapter-specific.
    expect(jee.chapterInScope({ subject: 'Physics' })).toBe(true);
    // An explicit tag for THIS exam always pulls the row in.
    expect(jee.chapterInScope({ id: 'repo_x', exams: ['JEE Main'] })).toBe(true);
  });

  it('a bank-covered exam scopes rows by its own chapters', () => {
    const scope = examChapterScope(bundle, 'WBJEE', {
      questions: [
        { examType: 'WBJEE', subject: 'Physics', chapter: 'Ray Optics' },
        { examType: 'WBJEE', subject: 'Physics', chapter: 'Semiconductors' },
      ],
    });
    expect(scope.chapterInScope({ subject: 'Physics', chapter: 'Ray Optics' })).toBe(true);
    expect(scope.chapterInScope({ subject: 'Physics', chapter: 'Semiconductors' })).toBe(true); // bank names it
    expect(scope.chapterInScope({ subject: 'Mathematics', chapter: 'Quadratic Equations' })).toBe(false);
    // Nothing at all for a student on an exam with neither tag nor bank.
    const none = examChapterScope(bundle, 'IIT JAM');
    expect(none.chapterInScope({ id: 'sc_ray_formulas' })).toBe(false);
    expect(none.chapterInScope({ subject: 'Physics', chapter: 'Ray Optics' })).toBe(false);
  });

  it('an unloaded bundle is never reported as "no content for this exam"', () => {
    const scope = examChapterScope([], 'IIT JAM');
    expect(scope.covered).toBe(true);
    expect(scope.source).toBe('all');
  });

  it('an untagged / All exam never hides anything', () => {
    for (const exam of ['', 'All', null, undefined]) {
      const scope = examChapterScope(bundle, exam);
      expect(scope.covered).toBe(true);
      expect(bundle.filter((k) => scope.matches(k as never))).toHaveLength(3);
    }
  });
});

describe('weak pack is exam-scoped', () => {
  const rows = [{ kind: 'weakpack', id: 'u1:latest', data: { version: 1, exam: 'JEE Main', items: [] } }];
  it('reads the pack for its own exam and hides it for another', () => {
    expect(readWeakPack(rows as never, 'JEE Main')).not.toBeNull();
    expect(readWeakPack(rows as never, 'JEE Mains')).not.toBeNull();
    expect(readWeakPack(rows as never, 'NEET UG')).toBeNull();
    expect(readWeakPack(rows as never)).not.toBeNull();
  });
});
