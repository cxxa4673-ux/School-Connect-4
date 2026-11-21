import type { PracticeEvent, PrepRecord } from './preparation';
import type { Question, TestAttempt } from '../types';

/* Scope statistics for the ExamGoal-style subject/chapter pages ------------ *
 * All helpers are pure and reset-aware: a `reset` preparation row stamps an
 * `at`; anything recorded before it is ignored (progress "start over")
 * without deleting history. */

export const scopeKey = (parts: (string | number)[]) => parts.join('::');

/** A parseable instant. Untimed rows are skipped, never treated as "the oldest". */
const isTimestamp = (value: unknown): value is string =>
  typeof value === 'string' && Number.isFinite(Date.parse(value));

export function resetAtFor(
  rows: PrepRecord[],
  key: string,
): string | null {
  const row = rows.find((r) => r.kind === 'reset' && r.id.endsWith(`:${key}`));
  const at = (row?.data as { at?: string } | undefined)?.at;
  return typeof at === 'string' ? at : null;
}

/** Per-question latest verdict inside a scope (reset-aware). */
export function latestVerdicts(
  qs: Question[],
  events: PracticeEvent[],
  attempts: TestAttempt[],
  resetAt: string | null,
): Map<string, { correct: boolean; at: string }> {
  const ids = new Set(qs.map((q) => q.id));
  const latest = new Map<string, { correct: boolean; at: string }>();
  const put = (id: string, correct: boolean, at: string) => {
    if (!ids.has(id) || (resetAt && at <= resetAt)) return;
    if (!latest.has(id) || at > latest.get(id)!.at)
      latest.set(id, { correct, at });
  };
  for (const e of events) put(e.questionId, e.correct, e.at);
  for (const a of attempts) {
    // A row without a timestamp cannot be ordered against anything: `at > undefined`
    // is always false, so a single untimed attempt would pin the verdict forever
    // and later, real answers would never replace it.
    if (!isTimestamp(a.completedAt)) continue;
    for (const [id, r] of Object.entries(a.questionResponses || {})) {
      if (
        typeof r.isCorrect === 'boolean' &&
        (typeof r.selectedOption === 'number' ||
          (Array.isArray(r.selectedOptions) && r.selectedOptions.length > 0) ||
          typeof r.numericalAnswer === 'number')
      )
        put(id, r.isCorrect, a.completedAt);
    }
  }
  return latest;
}

/** Seconds spent answering the scope's questions across recorded attempts. */
export function timeSpentSeconds(
  qs: Question[],
  attempts: TestAttempt[],
  resetAt: string | null,
): number {
  const ids = new Set(qs.map((q) => q.id));
  let total = 0;
  for (const a of attempts) {
    if (!isTimestamp(a.completedAt)) continue;
    if (resetAt && a.completedAt <= resetAt) continue;
    for (const [id, r] of Object.entries(a.questionResponses || {})) {
      if (!ids.has(id)) continue;
      if (
        typeof r.selectedOption === 'number' ||
        (Array.isArray(r.selectedOptions) && r.selectedOptions.length > 0) ||
        typeof r.numericalAnswer === 'number'
      )
        total += r.timeSpentSeconds || 0;
    }
  }
  return total;
}

/**
 * Seconds → "1 h 4 m 9 s".
 *
 * Rounding has to happen ONCE, on the total: rounding the leftover seconds of a
 * fractional value produced "59 m 60 s" (119.7 s) and "0 m 60 s" (59.6 s) — a
 * number the student reads as a stopped clock. `timeSpentSeconds()` sums
 * per-question floats, so fractional input is the normal case, not an edge one.
 */
export const formatDuration = (secs: number): string => {
  const total = Number.isFinite(secs) ? Math.max(0, Math.round(secs)) : 0;
  if (total <= 0) return '0 m 0 s';
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return h > 0 ? `${h} h ${m} m ${s} s` : `${m} m ${s} s`;
};

/** Attempt counts bucketed for the Analytics tabs (honest zeros included). */
export function bucketSeries(
  qs: Question[],
  events: PracticeEvent[],
  attempts: TestAttempt[],
  mode: 'daily' | 'weekly' | 'monthly',
  resetAt: string | null,
): { label: string; count: number }[] {
  const ids = new Set(qs.map((q) => q.id));
  // Anchored at the START of today, not at the current clock time. Keeping the
  // time of day made every bucket a rolling 24-hour window wearing a date label:
  // an attempt at 09:00 today fell into yesterday's bucket (measured from
  // yesterday 15:00), so the chart said "kal" for practice done this morning.
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  const buckets: { label: string; from: Date; to: Date; count: number }[] = [];
  const push = (label: string, from: Date, to: Date) =>
    buckets.push({ label, from, to, count: 0 });
  if (mode === 'daily') {
    for (let i = 13; i >= 0; i--) {
      const from = new Date(now);
      from.setDate(now.getDate() - i);
      const to = new Date(now);
      to.setDate(now.getDate() - i + 1);
      push(`${from.getDate()}/${from.getMonth() + 1}`, from, to);
    }
  } else if (mode === 'weekly') {
    for (let i = 7; i >= 0; i--) {
      const from = new Date(now);
      from.setDate(now.getDate() - i * 7 - 6);
      const to = new Date(now);
      to.setDate(now.getDate() - i * 7 + 1);
      push(`W-${i}`, from, to);
    }
  } else {
    for (let i = 5; i >= 0; i--) {
      const from = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const to = new Date(now.getFullYear(), now.getMonth() - i + 1, 1);
      push(
        from.toLocaleString('en', { month: 'short' }),
        from,
        to,
      );
    }
  }
  const add = (at: string) => {
    if (!isTimestamp(at)) return;
    const t = new Date(at);
    if (resetAt && at <= resetAt) return;
    const b = buckets.find((x) => t >= x.from && t < x.to);
    if (b) b.count++;
  };
  for (const e of events) if (ids.has(e.questionId)) add(e.at);
  for (const a of attempts)
    for (const [id, r] of Object.entries(a.questionResponses || {})) {
      if (!isTimestamp(a.completedAt)) continue;
      if (
        !ids.has(id) ||
        (typeof r.selectedOption !== 'number' &&
          !(Array.isArray(r.selectedOptions) && r.selectedOptions.length > 0) &&
          typeof r.numericalAnswer !== 'number')
      )
        continue;
      add(a.completedAt);
    }
  return buckets.map(({ label, count }) => ({ label, count }));
}

/**
 * Formats a PYQ shift/paper label cleanly for card headers:
 *   "2026 Apr 02 Shift 1" -> "2026 Apr 02 · Shift 1"
 *   "2024 paper"          -> "2024 Paper"
 */
export function formatPaperTitle(label: string): string {
  const trimmed = String(label || '').trim();
  if (!trimmed) return 'Practice Paper';
  if (/^\d{4}\s+paper$/i.test(trimmed)) {
    return trimmed.replace(/paper$/i, 'Paper');
  }
  if (/[·•—]/.test(trimmed)) return trimmed;
  return trimmed.replace(
    /\s+(Shift\s*\d+|Session\s*\d+|Morning(?:\s+Shift)?|Evening(?:\s+Shift)?|Afternoon(?:\s+Shift)?|Set\s*[A-Z0-9]+)$/i,
    ' · $1',
  );
}

/** Derives the Morning / Evening / Official shift tag shown beside a paper title. */
export function paperShiftBadge(
  label: string,
  shift?: string,
): { text: string; kind: 'morning' | 'evening' | 'paper' } | null {
  const raw = String(label || '').trim();
  if (!raw) return null;
  if (/\bshift\s*1\b|\bmorning\b/i.test(raw)) {
    return { text: 'Morning Shift', kind: 'morning' };
  }
  if (/\bshift\s*2\b|\bevening\b|\bafternoon\b/i.test(raw)) {
    return { text: 'Evening Shift', kind: 'evening' };
  }
  if (shift && !/^\d{4}\s+paper$/i.test(raw)) {
    return { text: 'Official Paper', kind: 'paper' };
  }
  return null;
}

/** Compact display name so 3 subject count pills sit cleanly on one row. */
export function shortPaperSubjectLabel(subject: string): string {
  switch (subject) {
    case 'Mathematics':
      return 'Maths';
    case 'Computer Science':
      return 'CS';
    case 'English Proficiency':
      return 'English';
    case 'Logical Reasoning':
      return 'Reasoning';
    default:
      return subject;
  }
}

/**
 * Single-pass latest verdicts across any set of questions while respecting
 * per-subject progress resets (`reset` rows keyed by `subject::<SubjectName>`).
 */
export function subjectScopedVerdicts(
  qs: Pick<Question, 'id' | 'subject'>[],
  events: PracticeEvent[],
  attempts: TestAttempt[],
  rows: PrepRecord[],
): Map<string, { correct: boolean; at: string }> {
  const subjectByQ = new Map<string, string>();
  const subjects = new Set<string>();
  for (const q of qs) {
    subjectByQ.set(q.id, q.subject);
    subjects.add(q.subject);
  }
  const resetBySubject = new Map<string, string | null>();
  for (const s of subjects) {
    resetBySubject.set(s, resetAtFor(rows, scopeKey(['subject', s])));
  }

  const latest = new Map<string, { correct: boolean; at: string }>();
  const put = (id: string, correct: boolean, at: string) => {
    const subj = subjectByQ.get(id);
    if (!subj || !isTimestamp(at)) return;
    const resetAt = resetBySubject.get(subj);
    if (resetAt && at <= resetAt) return;
    const prev = latest.get(id);
    if (!prev || at > prev.at) latest.set(id, { correct, at });
  };

  for (const e of events) put(e.questionId, e.correct, e.at);
  for (const a of attempts) {
    if (!isTimestamp(a.completedAt)) continue;
    for (const [id, r] of Object.entries(a.questionResponses || {})) {
      if (
        typeof r.isCorrect === 'boolean' &&
        (typeof r.selectedOption === 'number' ||
          (Array.isArray(r.selectedOptions) && r.selectedOptions.length > 0) ||
          typeof r.numericalAnswer === 'number')
      ) {
        put(id, r.isCorrect, a.completedAt);
      }
    }
  }
  return latest;
}
