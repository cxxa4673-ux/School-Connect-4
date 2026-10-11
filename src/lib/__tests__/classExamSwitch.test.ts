import { describe, expect, it } from 'vitest';
import { effectiveExamFor, canSelectExam } from '../trackRules';
import { subjectScope, juniorClassNumber } from '../subjectScope';
import { examMatches } from '../pyqExamMatch';
import { examsCompatible } from '../examCatalog';
import { defaultKnowledgeClass, knowledgeClassOptions, knowledgeExamFilter } from '../knowledgeScope';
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

describe('weak pack is exam-scoped', () => {
  const rows = [{ kind: 'weakpack', id: 'u1:latest', data: { version: 1, exam: 'JEE Main', items: [] } }];
  it('reads the pack for its own exam and hides it for another', () => {
    expect(readWeakPack(rows as never, 'JEE Main')).not.toBeNull();
    expect(readWeakPack(rows as never, 'JEE Mains')).not.toBeNull();
    expect(readWeakPack(rows as never, 'NEET UG')).toBeNull();
    expect(readWeakPack(rows as never)).not.toBeNull();
  });
});
