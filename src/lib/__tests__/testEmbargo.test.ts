import { describe, expect, it } from 'vitest';
import {
  canPreviewEmbargo,
  embargoCountdown,
  embargoMessage,
  embargoOpensAt,
  isTestEmbargoed,
  parseLockedUntil,
} from '../testEmbargo';

/**
 * `scheduledAt` was decoration: the dashboard printed it and the list sorted by
 * it, but nothing stopped a student from starting Sunday's mock on Friday —
 * and the paper (which questions were picked) travelled with the test row, so
 * it could be read out of the API days early. Migration 043 locks the column
 * and the RPC; these cases pin the client half of the same rule.
 */
const NOW = Date.parse('2026-09-26T10:00:00Z');
const student = { id: 'stu_1', role: 'student' };
const teacher = { id: 'tea_1', role: 'teacher' };
const admin = { id: 'adm_1', role: 'institution_admin' };
const future = { id: 't1', title: 'Sunday mock', scheduledAt: '2026-09-28T04:30:00Z', authorId: 'tea_1' };
const past = { id: 't2', title: 'Last week', scheduledAt: '2026-09-20T04:30:00Z', authorId: 'tea_1' };
const unscheduled = { id: 't3', title: 'Practice', authorId: 'tea_1' };

describe('scheduled paper embargo', () => {
  it('locks a future paper for a student', () => {
    expect(isTestEmbargoed(future, student, NOW)).toBe(true);
  });

  it('opens it the moment the schedule passes', () => {
    const opensAt = embargoOpensAt(future)!;
    expect(isTestEmbargoed(future, student, opensAt - 1)).toBe(true);
    expect(isTestEmbargoed(future, student, opensAt)).toBe(false);
    expect(isTestEmbargoed(future, student, opensAt + 1)).toBe(false);
  });

  it('never locks a paper that has no schedule, or one already past', () => {
    expect(isTestEmbargoed(unscheduled, student, NOW)).toBe(false);
    expect(isTestEmbargoed(past, student, NOW)).toBe(false);
    // Garbage in the column must not lock the paper forever.
    expect(isTestEmbargoed({ id: 'x', scheduledAt: 'not-a-date' }, student, NOW)).toBe(false);
    expect(isTestEmbargoed(null, student, NOW)).toBe(false);
  });

  it('lets the author and staff preview, but not another student', () => {
    expect(canPreviewEmbargo(future, teacher)).toBe(true);
    expect(canPreviewEmbargo(future, admin)).toBe(true);
    expect(canPreviewEmbargo(future, { id: 'tea_1', role: 'student' })).toBe(true); // own paper
    expect(canPreviewEmbargo(future, student)).toBe(false);
    expect(isTestEmbargoed(future, teacher, NOW)).toBe(false);
    expect(isTestEmbargoed(future, student, NOW)).toBe(true);
  });

  it('says when it opens, in words', () => {
    const opensAt = embargoOpensAt(future)!;
    expect(embargoCountdown(opensAt, opensAt - 4 * 60 * 1000)).toBe('opens in 4 min');
    expect(embargoCountdown(opensAt, opensAt - 3 * 60 * 60 * 1000)).toBe('opens in 3h');
    expect(embargoCountdown(opensAt, opensAt - (3 * 60 + 20) * 60 * 1000)).toBe('opens in 3h 20m');
    expect(embargoCountdown(opensAt, opensAt - 48 * 60 * 60 * 1000)).toBe('opens in 2 days');
    expect(embargoCountdown(opensAt, opensAt + 5)).toBe('opening now');
    expect(embargoMessage(future, NOW)).toContain('Sunday mock');
    expect(embargoMessage(unscheduled, NOW)).toBe('');
  });

  it('understands the database error and turns it back into a time', () => {
    expect(parseLockedUntil('paper_locked_until 2026-09-28T04:30:00Z')).toBe(
      Date.parse('2026-09-28T04:30:00Z')
    );
    expect(parseLockedUntil('permission denied for table tests')).toBeNull();
    expect(parseLockedUntil(undefined)).toBeNull();
  });
});
