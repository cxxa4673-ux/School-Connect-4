/**
 * Readiness ka hisaab — "Exam readiness overview" aur Study Analytics ka
 * ek hi source.
 *
 * Ye test uski honesty pin karta hai (jo pehle bhi vaada tha):
 *   • koi answer check na hua ho to accuracy `null` → UI "—" dikhata hai, "0%" nahi,
 *   • coverage sirf tumhare bank ke against,
 *   • chapters lowest-accuracy-first, sirf jinka koi attempt hua,
 *   • next action teen hi case me se ek — aur wahi view (pyq / test-series).
 */
import { describe, it, expect } from 'vitest';
import { computeReadiness, periodLabel, READINESS_PERIODS } from '../readiness';
import type { Question, TestAttempt } from '../../types';

const now = Date.now();
const daysAgo = (n: number) => new Date(now - n * 86_400_000).toISOString();

const q = (over: Partial<Question>): Question =>
  ({
    id: 'q',
    subject: 'Physics',
    chapter: 'Ray Optics',
    topic: 'Lens',
    examType: 'JEE Main',
    year: 2024,
    questionText: 'x',
    questionType: 'single_correct',
    options: ['a', 'b'],
    correctOptionIndex: 0,
    explanation: '',
    difficulty: 'Easy',
    tags: [],
    ...over,
  }) as Question;

const attempt = (over: Partial<TestAttempt> = {}): TestAttempt =>
  ({
    id: 'a1',
    userId: 'u1',
    targetExam: 'JEE Main',
    isSample: false,
    completedAt: daysAgo(2),
    attemptedQuestions: 20,
    timeSpentSeconds: 1800,
    questionResponses: {},
    accuracy: 50,
    ...over,
  }) as unknown as TestAttempt;

const event = (over: Partial<ReturnType<typeof baseEvent>> = {}) => ({ ...baseEvent(), ...over });
const baseEvent = () => ({
  questionId: 'q1',
  exam: 'JEE Main',
  subject: 'Physics',
  chapter: 'Ray Optics',
  topic: 'Lens',
  correct: true,
  answer: 0,
  at: daysAgo(1),
});

describe('readiness periods', () => {
  it('labels wahi hain jo selector dikhata hai', () => {
    expect([...READINESS_PERIODS]).toEqual([7, 30, 90]);
    expect(periodLabel(7)).toBe('Last 7 days');
    expect(periodLabel(30)).toBe('Last 30 days');
    expect(periodLabel(90)).toBe('Last 90 days');
  });
});

describe('computeReadiness', () => {
  it('khali account par jhooth nahi bolta: coverage 0, accuracy —, tests 0', () => {
    const r = computeReadiness({
      questions: [],
      events: [],
      attempts: [],
      exam: 'JEE Main',
      userId: 'u1',
      days: 30,
    });
    expect(r.bankSize).toBe(0);
    expect(r.accuracyPct).toBeNull();
    expect(r.submittedTests).toBe(0);
    expect(r.secondsPerQuestion).toBeNull();
    expect(r.chapters).toEqual([]);
    // Kuch attempt nahi hua → baseline banao, test do.
    expect(r.nextAction.view).toBe('test-series');
    expect(r.nextAction.text).toMatch(/timed test/i);
  });

  it('coverage bank ke against + accuracy latest verdict se', () => {
    const questions = [q({ id: 'q1' }), q({ id: 'q2' }), q({ id: 'q3' }), q({ id: 'q4' })];
    const r = computeReadiness({
      questions,
      events: [event({ questionId: 'q1', correct: true }), event({ questionId: 'q2', correct: false })],
      attempts: [attempt({ timeSpentSeconds: 600, attemptedQuestions: 2 })],
      exam: 'JEE Main',
      userId: 'u1',
      days: 30,
    });
    expect(r.bankSize).toBe(4);
    expect(r.coveragePct).toBe(50); // 2 of 4
    expect(r.accuracyPct).toBe(50); // 1 of 2 correct
    expect(r.secondsPerQuestion).toBe(300); // 600s / 2 attempted
  });

  it('sirf apne attempts aur is exam ke — dusre student/exam mix nahi hote', () => {
    const r = computeReadiness({
      questions: [q({ id: 'q1' })],
      events: [],
      attempts: [
        attempt({ id: 'mine' }),
        attempt({ id: 'other-user', userId: 'u2' }),
        attempt({ id: 'other-exam', targetExam: 'NEET' as never }),
        attempt({ id: 'sample', isSample: true }),
      ],
      exam: 'JEE Main',
      userId: 'u1',
      days: 30,
    });
    expect(r.submittedTests).toBe(1);
  });

  it('purana period bahar: 7 din me 40 din purana attempt nahi ginta', () => {
    const attempts = [attempt({ completedAt: daysAgo(40) })];
    const week = computeReadiness({
      questions: [q({ id: 'q1' })],
      events: [],
      attempts,
      exam: 'JEE Main',
      userId: 'u1',
      days: 7,
    });
    const quarter = computeReadiness({
      questions: [q({ id: 'q1' })],
      events: [],
      attempts,
      exam: 'JEE Main',
      userId: 'u1',
      days: 90,
    });
    expect(week.submittedTests).toBe(0);
    expect(quarter.submittedTests).toBe(1);
  });

  it('chapters kamzor se strong, aur sirf jinme kuch attempt hua', () => {
    const questions = [
      q({ id: 'o1', chapter: 'Ray Optics' }),
      q({ id: 'o2', chapter: 'Ray Optics' }),
      q({ id: 'k1', chapter: 'Thermodynamics' }),
      q({ id: 'untouched', chapter: 'Electrostatics' }),
    ];
    const r = computeReadiness({
      questions,
      events: [
        event({ questionId: 'o1', chapter: 'Ray Optics', correct: true }),
        event({ questionId: 'o2', chapter: 'Ray Optics', correct: true }),
        event({ questionId: 'k1', chapter: 'Thermodynamics', correct: false }),
      ],
      attempts: [],
      exam: 'JEE Main',
      userId: 'u1',
      days: 30,
    });
    expect(r.chapters.map((c) => c.chapter)).toEqual(['Thermodynamics', 'Ray Optics']);
    expect(r.chapters[0].accuracy).toBe(0);
    expect(r.chapters[1].accuracy).toBe(100);
    // Sabse kamzor chapter < 60% → seedha usi par practice.
    expect(r.nextAction.view).toBe('pyq');
    expect(r.nextAction.text).toContain('Thermodynamics');
    expect(r.weakestAccuracy).toBe(0);
  });

  it('sab chapters theek hain to naya chapter test banao', () => {
    const r = computeReadiness({
      questions: [q({ id: 'q1' }), q({ id: 'q2', chapter: 'Thermodynamics' })],
      events: [event({ questionId: 'q1', correct: true })],
      attempts: [attempt()],
      exam: 'JEE Main',
      userId: 'u1',
      days: 30,
    });
    expect(r.weakestAccuracy).toBeNull();
    expect(r.nextAction.view).toBe('test-series');
    expect(r.nextAction.text).toMatch(/not attempted yet/i);
  });

  it('CTA ka label dono case me ek hi rehta hai (button text kabhi na badle)', () => {
    const a = computeReadiness({
      questions: [q({ id: 'q1' })],
      events: [],
      attempts: [],
      exam: 'JEE Main',
      userId: 'u1',
      days: 30,
    });
    const b = computeReadiness({
      questions: [q({ id: 'q1' })],
      events: [event({ questionId: 'q1', correct: false })],
      attempts: [],
      exam: 'JEE Main',
      userId: 'u1',
      days: 30,
    });
    expect(a.nextAction.label).toBe('Continue preparation');
    expect(b.nextAction.label).toBe('Continue preparation');
  });
});
