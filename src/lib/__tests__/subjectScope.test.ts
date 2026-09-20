import { describe, it, expect } from 'vitest';
import { subjectsForExam, parseSubjects, subjectScope } from '../subjectScope';

describe('subjectScope', () => {
  it('maps exams to their subjects for independent candidates', () => {
    expect(subjectsForExam('JEE Main')).toEqual(['Physics', 'Chemistry', 'Mathematics']);
    expect(subjectsForExam('JEE Advanced')).toEqual(['Physics', 'Chemistry', 'Mathematics']);
    expect(subjectsForExam('NEET UG')).toEqual(['Physics', 'Chemistry', 'Biology']);
    expect(subjectsForExam('CBSE Class 12')).toEqual(['Physics', 'Chemistry', 'Mathematics', 'Biology']);
    expect(subjectsForExam('All')).toHaveLength(4);
  });

  it('reads roster subjects the way people type them', () => {
    expect(parseSubjects('Physics')).toEqual(['Physics']);
    expect(parseSubjects('Physics & Maths')).toEqual(['Physics', 'Mathematics']);
    expect(parseSubjects('PCB')).toEqual(['Physics', 'Chemistry', 'Biology']);
    expect(parseSubjects('Zoology')).toEqual(['Biology']);
    expect(parseSubjects('')).toEqual([]);
    expect(parseSubjects('History')).toEqual([]);
  });

  it('independent → exam subjects; institution → roster subjects; empty roster → every subject', () => {
    const indep = subjectScope({ accountType: 'independent', role: 'student' } as never, null, 'NEET UG');
    expect(indep).toMatchObject({ source: 'exam', subjects: ['Physics', 'Chemistry', 'Biology'] });

    const school = {
      name: 'DPS',
      enrolledTeachers: [
        { teacherId: 't1', teacherName: 'A', subject: 'Physics', addedAt: '' },
        { teacherId: 't2', teacherName: 'B', subject: 'Biology / Chemistry', addedAt: '' },
      ],
    };
    const inst = subjectScope({ accountType: 'institution', institutionId: 'i1', role: 'student' } as never, school as never, 'JEE Main');
    expect(inst).toMatchObject({ source: 'institution', subjects: ['Physics', 'Chemistry', 'Biology'] });
    expect(inst.label).toContain('DPS');

    const bare = subjectScope({ accountType: 'institution', institutionId: 'i1', role: 'student' } as never, { name: 'DPS', enrolledTeachers: [] } as never, 'JEE Main');
    expect(bare.subjects).toHaveLength(4);
  });
});
