/**
 * Readiness ka poora hisaab — ek jagah, taaki page aur test dono ek hi sach dekhein.
 *
 * "Exam readiness overview" ka matlab pehle sirf ek panel tha jo Study Analytics
 * ke upar chipka hua tha (alag design). Ab uska data yahan se aata hai aur UI
 * Study Analytics ke apne cards/tiles me baithta hai — do design nahi, ek.
 *
 * Honesty rules (jaisa pehle tha, waisa hi):
 *   • coverage sirf **tumhare available question bank** ke against hai,
 *   • accuracy "latest answer" wali hai (ek question ka sabse naya verdict),
 *   • koi predicted percentile / rank / readiness score nahi banaya jaata.
 */
import type { Question, TestAttempt } from '../types';
import { chapterKey, ownAttempts, questionStats, type PracticeEvent } from './preparation';
import { examMatches } from './pyqExamMatch';

export const READINESS_PERIODS = [7, 30, 90] as const;
export type ReadinessPeriod = (typeof READINESS_PERIODS)[number];

/** Selector ke liye labels — ek jagah, taaki dono page par same rahein. */
export const periodLabel = (days: number): string =>
  days === 7 ? 'Last 7 days' : days === 90 ? 'Last 90 days' : 'Last 30 days';

export type ReadinessChapter = {
  key: string;
  name: string;
  subject: string;
  chapter: string;
  accuracy: number | null;
  attempted: number;
  total: number;
};

/**
 * Where the recommendation sends the student. `syllabus` is in the union because
 * a SCHOOL-ONLY student (`trackRules.seesPYQ` false) has no PYQ view to send
 * them to — the caller swaps `pyq` for their class/board scope rather than
 * bouncing them off a locked screen.
 */
export type ReadinessNextAction = {
  text: string;
  /** Jahan bhejna hai — `pyq`, `test-series`, ya school track ka syllabus. */
  view: 'pyq' | 'test-series' | 'syllabus';
  label: string;
};

export type Readiness = {
  days: number;
  periodLabel: string;
  /** Bank me is exam ke kitne question hain (0 = coverage batana bekaar). */
  bankSize: number;
  coveragePct: number;
  /** `null` jab tak koi answer check na hua ho — "0%" jhooth hoga. */
  accuracyPct: number | null;
  submittedTests: number;
  attemptedQuestions: number;
  /** Sekend per attempted question (test ke andar) — `null` jab data na ho. */
  secondsPerQuestion: number | null;
  /** Sabse kam accuracy wale chapters pehle (max 5). */
  chapters: ReadinessChapter[];
  weakestAccuracy: number | null;
  nextAction: ReadinessNextAction;
};

export function computeReadiness(args: {
  questions: Question[];
  events: PracticeEvent[];
  attempts: TestAttempt[];
  exam: string;
  userId: string;
  days: number;
}): Readiness {
  const { questions, events, exam, userId, days } = args;
  const cutoff = new Date(Date.now() - days * 86_400_000).toISOString();

  const attempts = ownAttempts(args.attempts, userId, exam).filter((a) => a.completedAt >= cutoff);
  const recent = events.filter((e) => examMatches(e.exam, exam) && e.at >= cutoff);
  const bank = questions.filter((q) => examMatches(q.examType, exam));
  const stats = questionStats(bank, recent, attempts);

  const attemptedQuestions = attempts.reduce((n, a) => n + (a.attemptedQuestions || 0), 0);
  const seconds = attempts.reduce((n, a) => n + (a.timeSpentSeconds || 0), 0);

  const chapters: ReadinessChapter[] = [
    ...new Set(bank.map((q) => chapterKey(exam, q.subject, q.chapter))),
  ]
    .map((key) => {
      const qs = bank.filter((q) => chapterKey(exam, q.subject, q.chapter) === key);
      const s = questionStats(qs, recent, attempts);
      return {
        key,
        name: `${qs[0].subject} · ${qs[0].chapter}`,
        subject: qs[0].subject,
        chapter: qs[0].chapter,
        accuracy: s.accuracy,
        attempted: s.attempted,
        total: s.total,
      };
    })
    .filter((c) => c.attempted > 0)
    .sort((a, b) => (a.accuracy ?? 100) - (b.accuracy ?? 100))
    .slice(0, 5);

  const weakest = chapters.find((c) => (c.accuracy ?? 100) < 60) || null;

  // Ek hi jagah se "aage kya karo" — page aur card kabhi alag baat na kahein.
  const nextAction: ReadinessNextAction = weakest
    ? {
        text: `Review ${weakest.name}, then try a targeted practice set.`,
        view: 'pyq',
        label: 'Continue preparation',
      }
    : !attempts.length
      ? {
          text: 'Take a timed test to establish your speed and accuracy baseline.',
          view: 'test-series',
          label: 'Continue preparation',
        }
      : {
          text: 'Build a test from chapters you have not attempted yet.',
          view: 'test-series',
          label: 'Continue preparation',
        };

  return {
    days,
    periodLabel: periodLabel(days),
    bankSize: bank.length,
    coveragePct: stats.coverage,
    accuracyPct: stats.accuracy,
    submittedTests: attempts.length,
    attemptedQuestions,
    secondsPerQuestion: attemptedQuestions ? Math.round(seconds / attemptedQuestions) : null,
    chapters,
    weakestAccuracy: weakest?.accuracy ?? null,
    nextAction,
  };
}
