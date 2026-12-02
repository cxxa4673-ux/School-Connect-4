import { describe, it, expect } from 'vitest';
import { parentSubjectProgress } from '../parentSubjectProgress';
import type { SyllabusChapter, TestAttempt } from '../../types';

describe('parent subject measures', () => {
  it('aggregates real correct/attempted counts and topic ticks, ignoring incomplete or invalid splits', () => {
    const attempts = [
      { subjectScores: { Physics: { attempted: 10, correct: 7 }, Chemistry: { attempted: 4, correct: 2 } } },
      { subjectScores: { Physics: { attempted: 2, correct: 1 }, Chemistry: { attempted: 2, correct: 4 }, Maths: { attempted: 1 } } },
    ] as unknown as TestAttempt[];
    const chapters = [{ subject: 'Physics', status: 'Needs Revision', topics: [{ completed: true }, { completed: false }] }, { subject: 'Biology', status: 'Not Started', topics: [] }] as SyllabusChapter[];
    const rows = parentSubjectProgress(attempts, chapters);
    expect(rows.map(r => r.subject)).toEqual(['Biology', 'Chemistry', 'Maths', 'Physics']);
    expect(rows.find(r => r.subject === 'Physics')).toMatchObject({ attempted: 12, correct: 8, tests: 2, topics: 2, completed: 1, revision: 1 });
    expect(rows.find(r => r.subject === 'Chemistry')).toMatchObject({ attempted: 4, correct: 2, tests: 1 });
    expect(rows.find(r => r.subject === 'Maths')).toMatchObject({ attempted: 0, tests: 0 });
    expect(parentSubjectProgress([], [])).toEqual([]);
  });
});
