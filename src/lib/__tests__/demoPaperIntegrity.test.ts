/**
 * Every demo paper must be SITTABLE.
 *
 * Bug this pins: the demo built `tests` with `questions: []` but published them
 * with `questionCount: 10`. In demo mode `hydrateTestPaper()` is a no-op (no
 * server to ask), so "Start CBT Test" opened the engine on an empty paper and
 * the screen told the visitor to run migration 013 — in the middle of the demo.
 * A paper with no questions is not a paper; either it ships questions or it is
 * not published.
 */
import { describe, expect, it } from 'vitest';
import { buildDemoSchool } from '../demoSchool';
import { dateInAppZone } from '../appDate';

const school = buildDemoSchool({
  ownerId: 'user_demo_owner',
  schoolName: 'Sunrise Public School',
  today: dateInAppZone(),
});

const tests = school.study.tests as unknown as Array<{
  id: string;
  title: string;
  subject?: string;
  status?: string;
  totalMarks?: number;
  questionCount?: number;
  scheduledAt?: string;
  closesAt?: string;
  questions: Array<{
    id: string;
    subject?: string;
    options?: string[];
    correctOptionIndex?: number;
    questionText?: string;
  }>;
}>;

describe('demo papers are complete', () => {
  it('includes the full paper lifecycle for teacher and student views', () => {
    expect(tests.length).toBeGreaterThanOrEqual(11);
    expect(tests.some((t) => t.title.includes('JEE Main Mock'))).toBe(true);
    expect(tests.some((test) => test.status === 'draft')).toBe(true);
    expect(tests.some((test) => test.status === 'closed')).toBe(true);
    const upcoming = tests.find((test) => test.title.includes('Opens Tomorrow'));
    expect(upcoming?.status).toBe('published');
    expect(Date.parse(String(upcoming?.scheduledAt))).toBeGreaterThan(Date.now());
    const closed = tests.find((test) => test.status === 'closed');
    expect(Date.parse(String(closed?.closesAt))).toBeLessThan(Date.now());
  });

  it('gives EVERY published paper a full question set with a usable key', () => {
    for (const test of tests) {
      if (test.status !== 'published') continue;
      expect(test.questions.length, `${test.title} has no questions`).toBeGreaterThan(0);
      expect(test.questionCount, `${test.title} questionCount drifts from questions`).toBe(
        test.questions.length,
      );
      const ids = new Set<string>();
      for (const question of test.questions) {
        expect(question.id, `${test.title}: question without id`).toBeTruthy();
        expect(ids.has(question.id), `${test.title}: duplicate question ${question.id}`).toBe(false);
        ids.add(question.id);
        expect(question.questionText, `${test.title}: blank question`).toBeTruthy();
        expect(question.options?.length, `${test.title}: ${question.id} needs four options`).toBe(4);
        expect(
          Number.isInteger(question.correctOptionIndex) &&
            (question.correctOptionIndex as number) >= 0 &&
            (question.correctOptionIndex as number) < (question.options?.length || 0),
          `${test.title}: ${question.id} answer key out of range`,
        ).toBe(true);
      }
    }
  });

  it('only uses subjects the demo question bank can fill', () => {
    const bankSubjects = new Set(
      school.study.tests.flatMap((test) => (test.questions || []).map((q) => q.subject)),
    );
    for (const test of tests) {
      if (test.status !== 'published') continue;
      if (test.subject && test.subject !== 'All') {
        expect(bankSubjects.has(test.subject as never), `${test.title}: subject ${test.subject}`).toBe(
          true,
        );
      }
    }
  });

  it('keeps each paper’s questions in its own subject (or a full-syllabus mix)', () => {
    for (const test of tests) {
      if (test.subject === 'All' || !test.subject) continue;
      for (const question of test.questions) {
        expect(question.subject, `${test.title}: ${question.id} is another subject`).toBe(test.subject);
      }
    }
  });
});
