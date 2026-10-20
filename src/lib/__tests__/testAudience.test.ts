import { describe, expect, it } from 'vitest';
import {
  attemptsLabel,
  attemptsLeft,
  audienceLabel,
  audienceReasonText,
  filterForAudience,
  isPaperStaff,
  resolveAudience,
  paperStatus,
  type AudiencePaper,
  type AudienceViewer,
} from '../testAudience';

const NOW = Date.parse('2026-10-20T09:00:00.000Z');

const schoolPaper = (over: Partial<AudiencePaper> = {}): AudiencePaper => ({
  institutionId: 'inst-1',
  authorId: 'teacher-1',
  status: 'published',
  ...over,
});

const student = (over: Partial<AudienceViewer> = {}): AudienceViewer => ({
  id: 'stu-1',
  role: 'student',
  institutionId: 'inst-1',
  standardClass: 'Class 11',
  batchIds: ['b-12a'],
  ...over,
});

describe('testAudience — the school gate', () => {
  it('shows a paper from the same school', () => {
    const verdict = resolveAudience({ paper: schoolPaper(), viewer: student(), now: NOW });
    expect(verdict.visible).toBe(true);
    expect(verdict.reason).toBe('visible');
  });

  it('hides another school’s paper from a student', () => {
    const verdict = resolveAudience({
      paper: schoolPaper({ institutionId: 'inst-2' }),
      viewer: student(),
      now: NOW,
    });
    expect(verdict.visible).toBe(false);
    expect(verdict.reason).toBe('other-school');
    expect(verdict.startable).toBe(false);
  });

  it('shows a public platform paper (no institution) to everyone', () => {
    const verdict = resolveAudience({
      paper: { isPublic: true, authorId: 'platform', status: 'published' },
      viewer: student({ institutionId: 'inst-1' }),
      now: NOW,
    });
    expect(verdict.visible).toBe(true);
  });

  it('never shows an unowned, unpublic paper to a student', () => {
    const verdict = resolveAudience({
      paper: { authorId: 'someone', status: 'published' },
      viewer: student(),
      now: NOW,
    });
    expect(verdict.reason).toBe('other-school');
  });

  it('reads snake_case rows from the database too', () => {
    const verdict = resolveAudience({
      paper: {
        institution_id: 'inst-1',
        standard_class: 'Class 11',
        batch_ids: ['b-12a'],
        status: 'published',
      },
      viewer: { id: 'stu-1', role: 'student', institution_id: 'inst-1', standard_class: 'Class 11', batch_ids: ['b-12a'] },
      now: NOW,
    });
    expect(verdict.visible).toBe(true);
  });
});

describe('testAudience — status', () => {
  it('hides a draft from students', () => {
    const verdict = resolveAudience({ paper: schoolPaper({ status: 'draft' }), viewer: student(), now: NOW });
    expect(verdict.visible).toBe(false);
    expect(verdict.reason).toBe('draft');
  });

  it('shows a draft to its author (teacher preview)', () => {
    const verdict = resolveAudience({
      paper: schoolPaper({ status: 'draft', authorId: 'teacher-1' }),
      viewer: { id: 'teacher-1', role: 'teacher' },
      now: NOW,
    });
    expect(verdict.visible).toBe(true);
    // A preview is for checking the paper, not for recording an attempt.
    expect(verdict.startable).toBe(false);
  });

  it('shows a draft to campus staff who did not write it', () => {
    const verdict = resolveAudience({
      paper: schoolPaper({ status: 'draft' }),
      viewer: { id: 'admin-1', role: 'institution_admin', institutionId: 'inst-1' },
      now: NOW,
    });
    expect(verdict.visible).toBe(true);
  });

  it('hides a draft from a teacher of another school', () => {
    const verdict = resolveAudience({
      paper: schoolPaper({ status: 'draft', institutionId: 'inst-2' }),
      viewer: { id: 'teacher-9', role: 'teacher', institutionId: 'inst-1' },
      now: NOW,
    });
    expect(verdict.visible).toBe(false);
    expect(verdict.reason).toBe('other-school');
  });

  it('keeps a closed paper out of a student feed and marks it closed', () => {
    const verdict = resolveAudience({ paper: schoolPaper({ status: 'closed' }), viewer: student(), now: NOW });
    expect(verdict.visible).toBe(false);
    expect(verdict.reason).toBe('closed');
  });
});

describe('testAudience — class', () => {
  it('shows a class-tagged paper to a student of that class', () => {
    const verdict = resolveAudience({ paper: schoolPaper({ standardClass: 'Class 11' }), viewer: student(), now: NOW });
    expect(verdict.visible).toBe(true);
  });

  it('hides it from another class', () => {
    const verdict = resolveAudience({
      paper: schoolPaper({ standardClass: 'Class 12' }),
      viewer: student({ standardClass: 'Class 11' }),
      now: NOW,
    });
    expect(verdict.reason).toBe('other-class');
  });

  it('hides it from a student whose class is unknown rather than guessing', () => {
    const verdict = resolveAudience({
      paper: schoolPaper({ standardClass: 'Class 11' }),
      viewer: student({ standardClass: '' }),
      now: NOW,
    });
    expect(verdict.visible).toBe(false);
    expect(verdict.reason).toBe('other-class');
  });
});

describe('testAudience — batches', () => {
  it('treats an empty batch list as the whole class', () => {
    const verdict = resolveAudience({ paper: schoolPaper({ batchIds: [] }), viewer: student(), now: NOW });
    expect(verdict.visible).toBe(true);
  });

  it('shows a batch-scoped paper to a student in that batch', () => {
    const verdict = resolveAudience({
      paper: schoolPaper({ batchIds: ['b-12a', 'b-12b'] }),
      viewer: student({ batchIds: ['b-12b'] }),
      now: NOW,
    });
    expect(verdict.visible).toBe(true);
  });

  it('hides it from a classmate in a different batch — the 12A/12B case', () => {
    const verdict = resolveAudience({
      paper: schoolPaper({ batchIds: ['b-12a'] }),
      viewer: student({ batchIds: ['b-12b'] }),
      now: NOW,
    });
    expect(verdict.visible).toBe(false);
    expect(verdict.reason).toBe('other-batch');
  });

  it('honours a batch the institution admin assigned', () => {
    const verdict = resolveAudience({
      paper: schoolPaper({ batchIds: ['b-12a'] }),
      viewer: student({ batchIds: ['b-12b'] }),
      assignedBatchIds: ['b-12b'],
      now: NOW,
    });
    expect(verdict.visible).toBe(true);
  });

  it('hides it from a student with no batch at all', () => {
    const verdict = resolveAudience({
      paper: schoolPaper({ batchIds: ['b-12a'] }),
      viewer: student({ batchIds: [] }),
      now: NOW,
    });
    expect(verdict.reason).toBe('other-batch');
  });

  it('does not batch-filter staff', () => {
    const verdict = resolveAudience({
      paper: schoolPaper({ batchIds: ['b-12a'] }),
      viewer: { id: 'admin-1', role: 'institution_admin', institutionId: 'inst-1' },
      now: NOW,
    });
    expect(verdict.visible).toBe(true);
  });
});

describe('testAudience — the window', () => {
  it('keeps a scheduled paper visible but locked, with its open time', () => {
    const opens = new Date(NOW + 3600_000).toISOString();
    const verdict = resolveAudience({ paper: schoolPaper({ scheduledAt: opens }), viewer: student(), now: NOW });
    expect(verdict.visible).toBe(true);
    expect(verdict.startable).toBe(false);
    expect(verdict.opensAt).toBe(NOW + 3600_000);
  });

  it('makes a paper startable once the schedule has passed', () => {
    const verdict = resolveAudience({
      paper: schoolPaper({ scheduledAt: new Date(NOW - 1000).toISOString() }),
      viewer: student(),
      now: NOW,
    });
    expect(verdict.startable).toBe(true);
    expect(verdict.opensAt).toBeNull();
  });

  it('closes a paper after closesAt', () => {
    const verdict = resolveAudience({
      paper: schoolPaper({ closesAt: new Date(NOW - 60_000).toISOString() }),
      viewer: student(),
      now: NOW,
    });
    expect(verdict.visible).toBe(false);
    expect(verdict.reason).toBe('closed');
  });

  it('keeps an open window startable', () => {
    const verdict = resolveAudience({
      paper: schoolPaper({ closesAt: new Date(NOW + 60_000).toISOString() }),
      viewer: student(),
      now: NOW,
    });
    expect(verdict.startable).toBe(true);
    expect(verdict.closesAt).toBe(NOW + 60_000);
  });

  it('never lets a parent sit a paper', () => {
    const verdict = resolveAudience({
      paper: schoolPaper(),
      viewer: { id: 'p-1', role: 'parent', institutionId: 'inst-1' },
      now: NOW,
    });
    expect(verdict.startable).toBe(false);
  });

  it('ignores an unparseable date instead of locking forever', () => {
    const verdict = resolveAudience({ paper: schoolPaper({ closesAt: 'not-a-date' }), viewer: student(), now: NOW });
    expect(verdict.visible).toBe(true);
    expect(verdict.closesAt).toBeNull();
  });
});

describe('testAudience — helpers', () => {
  it('filters a feed in one pass', () => {
    const papers: AudiencePaper[] = [
      schoolPaper({ batchIds: ['b-12a'] }),
      schoolPaper({ batchIds: ['b-12b'] }),
      schoolPaper({ status: 'draft' }),
      schoolPaper({ institutionId: 'inst-2' }),
    ];
    expect(filterForAudience(papers, { viewer: student(), now: NOW })).toHaveLength(1);
  });

  it('caps attempts and reports what is left', () => {
    expect(attemptsLeft(0, 3)).toBeNull();
    expect(attemptsLeft(1, 0)).toBe(1);
    expect(attemptsLeft(2, 1)).toBe(1);
    expect(attemptsLeft(2, 5)).toBe(0);
    expect(attemptsLabel(0, 0)).toBe('');
    expect(attemptsLabel(0, 1)).toBe('Attempt 2');
    expect(attemptsLabel(1, 0)).toBe('Attempt 1 of 1');
    expect(attemptsLabel(2, 1)).toBe('Attempt 2 of 2');
    expect(attemptsLabel(2, 2)).toBe('2 of 2 attempts used');
  });

  it('labels a paper with its class and batch names', () => {
    const names: Record<string, string> = { 'b-12a': '12A', 'b-12b': '12B' };
    expect(
      audienceLabel(schoolPaper({ standardClass: 'Class 11', batchIds: ['b-12a', 'b-12b'] }), (id) => names[id]),
    ).toBe('Class 11 · 12A, 12B');
    expect(audienceLabel(schoolPaper({ standardClass: 'Class 11' }))).toBe('Class 11');
    expect(audienceLabel(schoolPaper({ batchIds: ['unresolved'] }))).toBe('');
    expect(audienceLabel({})).toBe('');
  });

  it('explains every reason a card can be missing or locked', () => {
    for (const reason of ['draft', 'other-school', 'other-class', 'other-batch', 'closed'] as const) {
      expect(audienceReasonText(reason).length).toBeGreaterThan(0);
    }
    expect(audienceReasonText('visible')).toBe('');
  });

  it('treats a pre-migration row (no status) as published', () => {
    expect(paperStatus({})).toBe('published');
    expect(paperStatus({ status: 'weird' })).toBe('published');
  });

  it('recognises the author by uid or School-Connect id', () => {
    const paper = schoolPaper({ authorId: 'SC-TCH-3120' });
    expect(isPaperStaff(paper, { id: 'u-1', role: 'teacher', schoolConnectId: 'SC-TCH-3120' })).toBe(true);
    expect(isPaperStaff(paper, { id: 'u-2', role: 'teacher', schoolConnectId: 'SC-TCH-9' })).toBe(false);
  });
});
