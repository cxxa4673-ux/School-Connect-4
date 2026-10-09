/**
 * The retired NEET practice set ("NEET UG Practice – NCERT sets") must never be
 * shown or written back, but a student's own history must survive.
 */
import { describe, it, expect } from 'vitest';
import { dropRetiredRecords, isRetiredNeetPracticeRecord } from '../retiredContent';
import { stripDemoRecords } from '../userScope';

describe('retired NEET practice content', () => {
  it('matches the retired papers and questions, and no real PYQ', () => {
    expect(isRetiredNeetPracticeRecord({ id: 'neet-practice-sc-set-1' })).toBe(true);
    expect(isRetiredNeetPracticeRecord({ id: 'neet-practice-community-sample' })).toBe(true);
    expect(isRetiredNeetPracticeRecord({ id: 'neet-sc-phy-001', testId: 'neet-practice-sc-set-1' })).toBe(true);
    expect(isRetiredNeetPracticeRecord({ id: 'neet-cbt-zoo-016' })).toBe(true);
    // A PYQ stub (id + tags only) carrying the retired shift label.
    expect(
      isRetiredNeetPracticeRecord({ id: 'stub-1', examType: 'NEET UG', shiftOrSet: 'Community Sample Set' })
    ).toBe(true);

    expect(
      isRetiredNeetPracticeRecord({
        id: 'neet-pyq-2013-05-05-neet-ug-main-001',
        examType: 'NEET UG',
        shiftOrSet: '2013-05-05 | NEET-UG | Main',
      })
    ).toBe(false);
    expect(isRetiredNeetPracticeRecord({ id: 'jee-eg-4607', examType: 'JEE Main', shiftOrSet: 'Community Sample Set' })).toBe(false);
    expect(isRetiredNeetPracticeRecord(null)).toBe(false);
    expect(isRetiredNeetPracticeRecord({ id: 42 })).toBe(false);
  });

  it('never drops a student record that merely references a retired test', () => {
    const attempt = { id: 'att_1', userId: 'user_x', testId: 'neet-practice-sc-set-1', score: 40 };
    expect(isRetiredNeetPracticeRecord(attempt)).toBe(false);
    expect(dropRetiredRecords([attempt])).toEqual([attempt]);
  });

  it('is applied by stripDemoRecords for real accounts and for demo logins', () => {
    const rows = [{ id: 'neet-practice-sc-set-1' }, { id: 'real_test' }];
    expect(stripDemoRecords(rows, { id: 'user_new_1', role: 'student' })).toEqual([{ id: 'real_test' }]);
    expect(stripDemoRecords(rows, { id: 'user_stu_1', role: 'student' })).toEqual([{ id: 'real_test' }]);
  });

  it('handles empty and nullish input', () => {
    expect(dropRetiredRecords(undefined)).toEqual([]);
    expect(dropRetiredRecords(null)).toEqual([]);
    expect(dropRetiredRecords([])).toEqual([]);
  });
});
