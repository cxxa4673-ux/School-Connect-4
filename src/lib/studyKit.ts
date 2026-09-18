/**
 * Pure helpers behind the study-layer features (flashcards SRS, heatmap
 * calendar, time tracking, study-pattern analysis, friends, groups, forum).
 *
 * Everything here is side-effect free and takes dates as parameters, so the
 * behaviour is unit-testable without a clock or a DOM.
 */

import type {
  Flashcard,
  ForumReply,
  ForumThread,
  ReviewGrade,
  StudySession,
  TestAttempt,
} from '../types';

/* ------------------------------------------------------------------ *
 * Dates
 * ------------------------------------------------------------------ */

/** Local calendar day as `YYYY-MM-DD` (never UTC — a 22:00 session must not roll over). */
export function dayKey(d: Date = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/** Parse `YYYY-MM-DD` as a LOCAL midnight. `new Date('2026-01-05')` would be UTC. */
export function parseDayKey(key: string): Date {
  const [y, m, d] = String(key).split('-').map(Number);
  return new Date(y || 1970, (m || 1) - 1, d || 1);
}

/** Whole days from `a` to `b` (`b - a`); negative when `b` is in the past. */
export function daysBetween(a: Date | string, b: Date | string): number {
  const toDay = (v: Date | string) => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? parseDayKey(v) : new Date(v));
  const ms = toDay(b).setHours(0, 0, 0, 0) - toDay(a).setHours(0, 0, 0, 0);
  return Math.round(ms / 86_400_000);
}

/** Consecutive days (ending today or yesterday) that carry at least one session. */
export function computeStreak(sessions: StudySession[], today: Date = new Date()): number {
  const days = new Set(sessions.map((s) => s.day));
  if (days.size === 0) return 0;
  const cursor = new Date(today);
  cursor.setHours(0, 0, 0, 0);
  if (!days.has(dayKey(cursor))) cursor.setDate(cursor.getDate() - 1); // today may simply not be over yet
  let streak = 0;
  while (days.has(dayKey(cursor))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

/* ------------------------------------------------------------------ *
 * Spaced repetition (an SM-2 lite — the Anki mental model)
 * ------------------------------------------------------------------ */

export const MIN_EASE = 1.3;
export const MAX_EASE = 3.0;
const DEFAULT_EASE = 2.5;

export interface SrsState {
  intervalDays: number;
  repetitions: number;
  ease: number;
  lapses: number;
  dueAt: string; // ISO
  lastReviewedAt: string;
  mastered: boolean;
}

/**
 * Grade a card and return its next scheduling state.
 *
 * again → re-learn today (10 min), interval resets, lapse counted
 * hard  → ×1.2 interval, ease −0.15
 * good  → ×ease interval
 * easy  → ×ease×1.3 interval, ease +0.15
 *
 * A card becomes `mastered` at 3 clean repetitions with a ≥7-day interval,
 * which is what keeps the "Mastered" badge from lighting up on day one.
 */
export function scheduleCard(
  card: Pick<Flashcard, 'intervalDays' | 'repetitions' | 'ease' | 'lapses'>,
  grade: ReviewGrade,
  now: Date = new Date()
): SrsState {
  const ease0 = clampNumber(card.ease || DEFAULT_EASE, MIN_EASE, MAX_EASE);
  const interval0 = Math.max(0, card.intervalDays || 0);
  const reps0 = Math.max(0, card.repetitions || 0);
  const lapses0 = Math.max(0, card.lapses || 0);

  let ease = ease0;
  let interval = interval0;
  let reps = reps0;
  let lapses = lapses0;

  if (grade === 'again') {
    ease = clampNumber(ease0 - 0.2, MIN_EASE, MAX_EASE);
    interval = 0;
    reps = 0;
    lapses = lapses0 + 1;
  } else if (grade === 'hard') {
    ease = clampNumber(ease0 - 0.15, MIN_EASE, MAX_EASE);
    interval = Math.max(1, Math.round((interval0 || 0.5) * 1.2));
    reps = reps0 + 1;
  } else if (grade === 'good') {
    interval = reps0 === 0 ? 1 : reps0 === 1 ? 3 : Math.round(interval0 * ease0);
    reps = reps0 + 1;
  } else {
    ease = clampNumber(ease0 + 0.15, MIN_EASE, MAX_EASE);
    interval = reps0 === 0 ? 3 : Math.round(interval0 * ease0 * 1.3);
    reps = reps0 + 1;
  }

  const due = new Date(now.getTime() + (grade === 'again' ? 10 : interval * 1440) * 60_000);

  return {
    intervalDays: interval,
    repetitions: reps,
    ease: Number(ease.toFixed(2)),
    lapses,
    dueAt: due.toISOString(),
    lastReviewedAt: now.toISOString(),
    mastered: reps >= 3 && interval >= 7,
  };
}

/**
 * True when a card belongs in today's study queue.
 * Mastered cards are never due — marking mastered is an explicit "done with this"
 * signal and must drop the card from the queue and the due counters immediately.
 */
export function isDue(card: Pick<Flashcard, 'dueAt' | 'mastered'>, now: Date = new Date()): boolean {
  if (card.mastered) return false;
  if (!card.dueAt) return true;
  const t = new Date(card.dueAt).getTime();
  return Number.isNaN(t) ? true : t <= now.getTime();
}

/**
 * Clear a card's review history without immediately putting it back in the due
 * queue. A reset is an administrative action, not a review: the clean card gets
 * its first fresh session tomorrow. This distinction is important in the UI —
 * after pressing "Reset schedule" the selected deck must truthfully show
 * `0 due`, rather than claiming every reset card is overdue in the same tick.
 */
export function resetCardSchedule<T extends Flashcard>(card: T, now: Date = new Date()): T {
  return {
    ...card,
    dueAt: new Date(now.getTime() + 86_400_000).toISOString(),
    intervalDays: 0,
    repetitions: 0,
    ease: DEFAULT_EASE,
    lapses: 0,
    mastered: false,
    lastReviewedAt: undefined,
  };
}

/** Split a deck into what is studyable now vs. what is scheduled for later. */
export function partitionDeck<T extends Pick<Flashcard, 'dueAt' | 'mastered'>>(cards: T[], now: Date = new Date()) {
  const due: T[] = [];
  const later: T[] = [];
  for (const c of cards) (isDue(c, now) ? due : later).push(c);
  return { due, later };
}

/**
 * A deterministic starter order: brand-new cards first (they teach nothing to
 * wait for), then by soonest due date. Mastered cards are excluded.
 */
export function studyQueue<T extends Pick<Flashcard, 'dueAt' | 'createdAt' | 'mastered'>>(cards: T[], now: Date = new Date()): T[] {
  const studyable = cards.filter((c) => !c.mastered);
  const fresh = studyable.filter((c) => !c.dueAt);
  const review = studyable
    .filter((c) => !!c.dueAt)
    .sort((a, b) => new Date(a.dueAt!).getTime() - new Date(b.dueAt!).getTime());
  void now;
  return [...fresh, ...review];
}

/* ------------------------------------------------------------------ *
 * Sessions, heatmap, patterns
 * ------------------------------------------------------------------ */

/** Turn a finished CBT attempt into a trackable study block. */
export function sessionFromAttempt(attempt: TestAttempt, now: Date = new Date()): StudySession | null {
  const minutes = Math.round((attempt.timeSpentSeconds || 0) / 60);
  if (minutes < 1) return null;
  return {
    id: `ss_${attempt.id}`,
    userId: attempt.userId,
    day: dayKey(new Date(attempt.startedAt || now)),
    startHour: safeHour(attempt.startedAt || now.toISOString()),
    weekday: safeWeekday(attempt.startedAt || now),
    minutes,
    subject: 'General',
    topic: attempt.testTitle,
    source: 'cbt-test',
    startedAt: attempt.startedAt || now.toISOString(),
  };
}

/** Minutes studied grouped by local calendar day — the heatmap's input. */
export function minutesByDay(sessions: StudySession[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const s of sessions) out[s.day] = (out[s.day] || 0) + Math.max(0, Math.round(s.minutes || 0));
  return out;
}

export interface HeatCell {
  day: string;
  date: Date;
  minutes: number;
  level: 0 | 1 | 2 | 3 | 4;
  inFuture: boolean;
}

/**
 * GitHub-style contribution grid: whole weeks, Sunday-first columns, padded so
 * the first column lines up with the weekday header row.
 */
export function buildHeatmapDays(
  minutes: Record<string, number>,
  weeks: number,
  today: Date = new Date()
): HeatCell[][] {
  const end = new Date(today);
  end.setHours(0, 0, 0, 0);
  // Walk back to the Sunday of the current week, then `weeks - 1` more weeks.
  const start = new Date(end);
  start.setDate(start.getDate() - end.getDay() - (weeks - 1) * 7);

  const max = Math.max(1, ...Object.values(minutes || {}));
  const columns: HeatCell[][] = [];
  const cursor = new Date(start);
  let col: HeatCell[] = [];

  for (let i = 0; i < weeks * 7; i++) {
    const key = dayKey(cursor);
    const m = minutes[key] || 0;
    col.push({
      day: key,
      date: new Date(cursor),
      minutes: m,
      level: levelFor(m, max),
      inFuture: cursor.getTime() > end.getTime(),
    });
    if (cursor.getDay() === 6) {
      columns.push(col);
      col = [];
    }
    cursor.setDate(cursor.getDate() + 1);
  }
  if (col.length) columns.push(col);
  return columns;
}

/** Five intensity buckets scaled to the user's own best day. */
export function levelFor(minutes: number, max: number): 0 | 1 | 2 | 3 | 4 {
  if (minutes <= 0) return 0;
  const ratio = minutes / Math.max(1, max);
  if (ratio > 0.66) return 4;
  if (ratio > 0.33) return 3;
  if (ratio > 0.12) return 2;
  return 1;
}

export interface PatternInsights {
  totalMinutes: number;
  activeDays: number;
  avgMinutesPerActiveDay: number;
  bestDay: { weekday: number; minutes: number } | null;
  bestHour: { hour: number; minutes: number } | null;
  grid: number[][]; // [weekday][hour] → minutes
  subjectMinutes: { subject: string; minutes: number; pct: number }[];
  consistency: number; // 0-100, share of the last 14 days with any activity
  lateNightPct: number; // % of minutes after 22:00 or before 05:00
  longestSessionMinutes: number;
  perDay: { day: string; minutes: number }[]; // last 14 days, zeros included
  verdict: string;
  suggestions: string[];
}

const WEEKDAY_LABELS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

/**
 * Reads the study log the way a tutor would: when you actually work, when you
 * claim to, and the two or three changes worth making.
 */
export function analyzeStudyPatterns(
  sessions: StudySession[],
  opts: { today?: Date; windowDays?: number } = {}
): PatternInsights {
  const today = opts.today || new Date();
  const windowDays = opts.windowDays ?? 120;
  const from = new Date(today);
  from.setHours(0, 0, 0, 0);
  from.setDate(from.getDate() - (windowDays - 1));

  const rows = (sessions || []).filter((s) => {
    const d = parseDayKey(s.day);
    return d.getTime() >= from.getTime() && d.getTime() <= today.getTime() + 86_400_000;
  });

  const grid: number[][] = Array.from({ length: 7 }, () => Array(24).fill(0));
  const bySubject: Record<string, number> = {};
  const byDay: Record<string, number> = {};
  let totalMinutes = 0;
  let lateNight = 0;
  let longest = 0;

  for (const s of rows) {
    const minutes = Math.max(0, Math.round(s.minutes || 0));
    if (minutes === 0) continue;
    const weekday = clampNumber(s.weekday ?? 0, 0, 6) | 0;
    const hour = clampNumber(s.startHour ?? 0, 0, 23) | 0;
    grid[weekday][hour] += minutes;
    totalMinutes += minutes;
    if (hour >= 22 || hour < 5) lateNight += minutes;
    longest = Math.max(longest, minutes);
    const subj = s.subject || 'General';
    bySubject[subj] = (bySubject[subj] || 0) + minutes;
    byDay[s.day] = (byDay[s.day] || 0) + minutes;
  }

  let bestDay: PatternInsights['bestDay'] = null;
  let bestHour: PatternInsights['bestHour'] = null;
  for (let d = 0; d < 7; d++) {
    const sum = grid[d].reduce((a, b) => a + b, 0);
    if (!bestDay || sum > bestDay.minutes) bestDay = { weekday: d, minutes: sum };
    for (let h = 0; h < 24; h++) {
      const v = grid[d][h];
      if (v > 0 && (!bestHour || v > bestHour.minutes)) bestHour = { hour: h, minutes: v };
    }
  }

  const activeDays = Object.keys(byDay).length;
  const perDay: { day: string; minutes: number }[] = [];
  for (let i = 13; i >= 0; i--) {
    const d = new Date(today);
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - i);
    const key = dayKey(d);
    perDay.push({ day: key, minutes: byDay[key] || 0 });
  }
  const activeInWindow = perDay.filter((p) => p.minutes > 0).length;
  const consistency = Math.round((activeInWindow / 14) * 100);
  const lateNightPct = totalMinutes ? Math.round((lateNight / totalMinutes) * 100) : 0;

  const subjectMinutes = Object.entries(bySubject)
    .map(([subject, minutes]) => ({
      subject,
      minutes,
      pct: totalMinutes ? Math.round((minutes / totalMinutes) * 100) : 0,
    }))
    .sort((a, b) => b.minutes - a.minutes);

  const suggestions: string[] = [];
  if (totalMinutes === 0) {
    suggestions.push('No study time logged yet — start a Focus Timer session or finish one CBT attempt and this page fills itself in.');
  } else {
    if (consistency < 45) suggestions.push(`You studied on ${activeInWindow} of the last 14 days. Two short daily blocks beat one marathon — set a 25-minute daily floor.`);
    if (bestDay && bestDay.minutes > 0 && bestDay.weekday === 0) suggestions.push('Most of your hours land on Sunday. Move one block to Wednesday to stop the weekend-only pattern.');
    if (lateNightPct > 35) suggestions.push(`${lateNightPct}% of your study time is after 22:00 or before 05:00. JEE/NEET papers run 09:00–17:30 — shift at least one block into exam hours.`);
    if (bestHour) suggestions.push(`Your peak hour is ${formatHour(bestHour.hour)} — schedule the hardest subject there and keep the easy revision for your dips.`);
    const top = subjectMinutes[0];
    const weakest = [...subjectMinutes].reverse().find((s) => s.subject !== 'General');
    if (top && weakest && top.subject !== weakest.subject && top.pct > 60) {
      suggestions.push(`${top.pct}% of your time goes to ${top.subject}. Cap it and give ${weakest.subject} a fixed slot, or the subject-wise percentile will not move.`);
    }
    if (longest > 150) suggestions.push(`Your longest block is ${longest} min without a logged break. Try 50/10 cycles — recall after a break beats hour five.`);
  }

  const verdict =
    totalMinutes === 0
      ? 'Not enough data yet'
      : consistency >= 75 && lateNightPct <= 25
      ? 'Consistent, well-timed schedule — protect it.'
      : consistency >= 45
      ? 'Solid effort, uneven rhythm — tighten the daily slot.'
      : 'Sporadic studying — the analytics will improve fast once you log a week.';

  return {
    totalMinutes,
    activeDays,
    avgMinutesPerActiveDay: activeDays ? Math.round(totalMinutes / activeDays) : 0,
    bestDay: bestDay && bestDay.minutes > 0 ? bestDay : null,
    bestHour,
    grid,
    subjectMinutes,
    consistency,
    lateNightPct,
    longestSessionMinutes: longest,
    perDay,
    verdict,
    suggestions,
  };
}

/* ------------------------------------------------------------------ *
 * AI context, derived instead of invented
 * ------------------------------------------------------------------ */

export interface LearnerAiContext {
  attemptsCount: number;
  /** Mean of the recorded accuracies, or null when nothing has been attempted. */
  avgAccuracyPct: number | null;
  /** Latest attempt as a percentage of its maximum, or null. */
  lastScorePct: number | null;
  /** Subjects with >= 3 attempted questions and under 60% correct. */
  weakSubjects: string[];
  /** Topics the AI analysis already flagged on a past attempt. */
  weakTopics: string[];
}

/**
 * Summarise what this account has ACTUALLY done, for the AI tutor's context.
 *
 * The assistant used to send a hardcoded `accuracy: '80%'` and a fixed weak-topic
 * list for every user, and — worse — print invented scores ("their mock score is
 * 240/300") whenever a request failed. Everything here is computed from stored
 * attempts, and anything unknown stays null so the caller can say "no data yet".
 */
export function learnerAiContext(attempts: TestAttempt[] = []): LearnerAiContext {
  const rows = (Array.isArray(attempts) ? attempts : []).filter((a) => a && typeof a === 'object');
  if (rows.length === 0) {
    return { attemptsCount: 0, avgAccuracyPct: null, lastScorePct: null, weakSubjects: [], weakTopics: [] };
  }

  const accuracies = rows.map((a) => Number(a.accuracy)).filter((n) => Number.isFinite(n) && n >= 0);
  const stamp = (a: TestAttempt) =>
    new Date((a as any).completedAt || (a as any).createdAt || 0).getTime() || 0;
  const newest = [...rows].sort((a, b) => stamp(b) - stamp(a))[0];
  const lastScorePct =
    newest && Number(newest.maxScore) > 0
      ? Math.round((Number(newest.score) / Number(newest.maxScore)) * 100)
      : null;

  const bySubject = new Map<string, { attempted: number; correct: number }>();
  for (const a of rows) {
    for (const [subject, row] of Object.entries(a.subjectScores || {})) {
      const cur = bySubject.get(subject) || { attempted: 0, correct: 0 };
      cur.attempted += Number((row as any)?.attempted) || 0;
      cur.correct += Number((row as any)?.correct) || 0;
      bySubject.set(subject, cur);
    }
  }
  const weakSubjects = Array.from(bySubject.entries())
    .filter(([, v]) => v.attempted >= 3 && v.correct / v.attempted < 0.6)
    .sort((a, b) => a[1].correct / a[1].attempted - b[1].correct / b[1].attempted)
    .map(([subject]) => subject);

  // Count the questions that were actually got wrong, by chapter/topic.
  const tally = new Map<string, number>();
  for (const a of rows) {
    for (const row of ((a as any).incorrectDetails || []) as Array<Record<string, unknown>>) {
      if (!row || typeof row !== 'object') continue;
      const named =
        [row.chapter, row.topic].filter(Boolean).join(' · ') || 'Unlabelled questions';
      const label = `${row.subject ? `${row.subject} — ` : ''}${named}`;
      tally.set(label, (tally.get(label) || 0) + 1);
    }
  }
  const counted = Array.from(tally.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([label, n]) => `${label} (${n} wrong)`);
  const weakTopics = (counted.length
    ? counted
    : Array.from(new Set(rows.flatMap((a) => a.aiAnalysis?.weakTopics || [])))
  ).slice(0, 6);

  return {
    attemptsCount: rows.length,
    avgAccuracyPct: accuracies.length
      ? Math.round(accuracies.reduce((x, y) => x + y, 0) / accuracies.length)
      : null,
    lastScorePct,
    weakSubjects,
    weakTopics,
  };
}

/**
 * The student's recorded wrong answers, newest first — the raw material for the AI's
 * "from your own mistakes" line. Two sources are merged because only one of them
 * survives a reload: `incorrectDetails` rides with a fresh attempt, while a
 * Supabase-restored one only has `questionResponses` (whose wrong rows carry
 * chapter/topic/snippet since the engine wrote them there too).
 *
 * Capped hard: this goes into a prompt, and the tail is only ever 2 lines long, so
 * 120 rows of history would be pure waste. Newest-first means the cap keeps what the
 * student did RECENTLY, which is what a "you keep missing this" claim should be about.
 */
export function recentMistakes(
  attempts: TestAttempt[] = [],
  limit = 25
): Array<{ subject?: string; chapter?: string; topic?: string; snippet?: string; source?: string; at?: string }> {
  const rows = (Array.isArray(attempts) ? attempts : []).filter((a) => a && typeof a === 'object');
  const out: Array<{ subject?: string; chapter?: string; topic?: string; snippet?: string; source?: string; at?: string }> = [];
  const seen = new Set<string>();
  const stamp = (a: TestAttempt) =>
    new Date((a as any).completedAt || (a as any).createdAt || 0).getTime() || 0;
  for (const a of [...rows].sort((x, y) => stamp(y) - stamp(x))) {
    const from = a.testTitle ? `mock: ${a.testTitle}` : undefined;
    const at = (a as any).completedAt || (a as any).createdAt || undefined;
    for (const row of ((a as any).incorrectDetails || []) as Array<Record<string, unknown>>) {
      if (!row || typeof row !== 'object') continue;
      const key = `${row.chapter || ''}|${row.topic || ''}|${row.snippet || ''}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({
        subject: typeof row.subject === 'string' ? row.subject : undefined,
        chapter: typeof row.chapter === 'string' ? row.chapter : undefined,
        topic: typeof row.topic === 'string' ? row.topic : undefined,
        snippet: typeof row.snippet === 'string' ? row.snippet : undefined,
        source: from,
        at: typeof at === 'string' ? at : undefined,
      });
      if (out.length >= limit) return out;
    }
    for (const resp of Object.values(a.questionResponses || {})) {
      if (!resp || resp.isCorrect !== false) continue;
      const r = resp as { chapter?: string; topic?: string; snippet?: string };
      if (!r.chapter && !r.topic) continue;
      const key = `${r.chapter || ''}|${r.topic || ''}|${r.snippet || ''}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({ subject: undefined, chapter: r.chapter, topic: r.topic, snippet: r.snippet, source: from, at });
      if (out.length >= limit) return out;
    }
  }
  return out;
}

export function formatHour(hour: number): string {
  const h = ((hour % 24) + 24) % 24;
  const suffix = h < 12 ? 'AM' : 'PM';
  const base = h % 12 === 0 ? 12 : h % 12;
  return `${base}:00 ${suffix}`;
}

export function weekdayLabel(d: number): string {
  return WEEKDAY_LABELS[clampNumber(d, 0, 6) | 0] ?? 'Sunday';
}

export function formatMinutes(mins: number): string {
  const m = Math.max(0, Math.round(mins || 0));
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  const rest = m % 60;
  return rest ? `${h}h ${rest}m` : `${h}h`;
}

/* ------------------------------------------------------------------ *
 * Friends / groups / forum
 * ------------------------------------------------------------------ */

/** Deterministic, unambiguous join code (no 0/O/1/I). */
export function makeJoinCode(seed: string): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  let out = '';
  for (let i = 0; i < 6; i++) {
    h = Math.imul(h ^ (h >>> 13), 16777619);
    out += alphabet[Math.abs(h) % alphabet.length];
  }
  return out;
}

export function makeFriendRowId(me: string, them: string): string {
  return `${me}--${them}`;
}

/** Sort friends: accepted first, then by study minutes today, then name. */
export function sortFriends<T extends { status: string; todayMinutes?: number; friendName: string }>(rows: T[]): T[] {
  return [...rows].sort((a, b) => {
    const aF = a.status === 'friends' ? 1 : 0;
    const bF = b.status === 'friends' ? 1 : 0;
    if (aF !== bF) return bF - aF;
    const m = (b.todayMinutes || 0) - (a.todayMinutes || 0);
    if (m !== 0) return m;
    return a.friendName.localeCompare(b.friendName);
  });
}

export type ForumSort = 'recent' | 'top' | 'unanswered' | 'active';

/** Thread list ordering used by the forum. */
export function sortThreads<T extends ForumThread>(threads: T[], sort: ForumSort, viewerId?: string): T[] {
  const voted = (t: T) => t.upvotes.length + (viewerId && t.upvotes.includes(viewerId) ? 0 : 0);
  const list = [...threads];
  switch (sort) {
    case 'top':
      list.sort((a, b) => voted(b) - voted(a) || b.replies.length - a.replies.length);
      break;
    case 'unanswered': {
      // The tab is called "Unanswered", so anything already marked resolved does
      // not belong in it — sorting alone used to leave resolved threads on top.
      const open = list.filter((t) => !t.isResolved);
      open.sort((a, b) => a.replies.length - b.replies.length || new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      return open.sort((a, b) => Number(Boolean(b.isPinned)) - Number(Boolean(a.isPinned)));
    }
    case 'active':
      list.sort((a, b) => lastActivity(b) - lastActivity(a));
      break;
    case 'recent':
    default:
      list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }
  // Pinned questions always float to the top of whichever ordering is chosen.
  return list.sort((a, b) => Number(Boolean(b.isPinned)) - Number(Boolean(a.isPinned)));
}

function lastActivity(t: ForumThread): number {
  const replies = t.replies?.length ? Math.max(...t.replies.map((r) => new Date(r.createdAt).getTime())) : 0;
  return Math.max(new Date(t.createdAt).getTime(), replies);
}

/** Toggle an upvote for `userId`, for threads and replies alike. */
export function toggleUpvote<T extends { upvotes: string[] }>(row: T, userId: string): T {
  const has = row.upvotes.includes(userId);
  return { ...row, upvotes: has ? row.upvotes.filter((u) => u !== userId) : [...row.upvotes, userId] };
}

/** Only the thread author may mark an answer as accepted. */
export function canAcceptAnswer(thread: ForumThread, userId: string): boolean {
  return thread.userId === userId && !thread.replies.some((r) => r.isAcceptedAnswer);
}

export function replyCount(thread: ForumThread): number {
  return (thread.replies || []).length;
}

export function acceptReply(replies: ForumReply[], replyId: string): ForumReply[] {
  return replies.map((r) => ({ ...r, isAcceptedAnswer: r.id === replyId ? !r.isAcceptedAnswer : false }));
}

/* ------------------------------------------------------------------ *
 * misc
 * ------------------------------------------------------------------ */

export function clampNumber(v: number, min: number, max: number): number {
  const n = Number(v);
  if (Number.isNaN(n)) return min;
  return Math.min(max, Math.max(min, n));
}

function safeHour(iso: string): number {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? new Date().getHours() : d.getHours();
}

function safeWeekday(iso: string | Date): number {
  const d = typeof iso === 'string' ? new Date(iso) : iso;
  return Number.isNaN(d.getTime()) ? d?.getDay?.() ?? 0 : d.getDay();
}

/** Compact relative time for chat/forum timestamps ("2h ago"). */
export function timeAgo(input: string | number | Date, now: Date = new Date()): string {
  const t = typeof input === 'number' || input instanceof Date ? new Date(input).getTime() : new Date(input).getTime();
  if (Number.isNaN(t)) return 'just now';
  const diff = Math.floor((now.getTime() - t) / 1000);
  if (diff < 45) return 'just now';
  if (diff < 3600) return `${Math.max(1, Math.round(diff / 60))}m ago`;
  if (diff < 86_400) return `${Math.round(diff / 3600)}h ago`;
  if (diff < 604_800) return `${Math.round(diff / 86_400)}d ago`;
  const d = new Date(t);
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}
