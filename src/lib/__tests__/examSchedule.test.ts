import { describe, it, expect } from 'vitest';
import { nextExamDate, daysUntilExam, examTargetLabel } from '../examSchedule';

/**
 * Regression tests for the shared exam-window helper.
 *
 * The navbar, Revision Hub and Syllabus Tracker used to hardcode "2026" — the
 * countdown froze at 0 days once a window passed, and the labels went stale.
 * These tests pin the roll-forward behaviour.
 */
describe('examSchedule', () => {
  it('rolls a passed window forward to next year', () => {
    // JEE Main window is Jan 20; from March the next occurrence is next year.
    const march = new Date(2026, 2, 10, 9, 0, 0);
    const d = nextExamDate('JEE Main', march)!;
    expect(d.getFullYear()).toBe(2027);
    expect(d.getMonth()).toBe(0);
    expect(d.getDate()).toBe(20);
  });

  it('keeps an upcoming window in the current year', () => {
    const january = new Date(2027, 0, 2, 9, 0, 0);
    const d = nextExamDate('JEE Main', january)!;
    expect(d.getFullYear()).toBe(2027);
  });

  it('anchors at local noon so day counts are timezone-stable', () => {
    const d = nextExamDate('NEET UG', new Date(2026, 0, 1))!;
    expect(d.getHours()).toBe(12);
  });

  it('never reports negative days remaining', () => {
    const days = daysUntilExam('NEET UG', new Date(2026, 0, 1));
    expect(days).not.toBeNull();
    expect(days!).toBeGreaterThan(0);
  });

  it('returns null / bare label for exams without a known window', () => {
    expect(nextExamDate('UPSC CSE')).toBeNull();
    expect(daysUntilExam('UPSC CSE')).toBeNull();
    // No invented year for an unknown window.
    expect(examTargetLabel('UPSC CSE')).toBe('UPSC CSE');
  });

  it('labels the target with the real next-window year', () => {
    expect(examTargetLabel('JEE Main', new Date(2026, 2, 10))).toBe('JEE Main 2027');
    expect(examTargetLabel('JEE Main', new Date(2027, 0, 2))).toBe('JEE Main 2027');
  });
});
