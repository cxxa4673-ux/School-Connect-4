/**
 * Recurring annual exam windows (month/day), rolled forward to the next
 * occurrence. Centralised here so the navbar countdown, the Revision Hub
 * banner and the Syllabus Tracker all agree on the same target year —
 * previously each screen hardcoded "2026", which went stale the moment the
 * window passed.
 *
 * These are tentative windows; the exact NTA / CBSE schedule should come from
 * institution settings when available.
 */
export const EXAM_WINDOWS: Record<string, { month: number; day: number }> = {
  'Boards': { month: 1, day: 15 },
  'JEE Main': { month: 0, day: 20 },
  'JEE Advanced': { month: 4, day: 25 },
  'NEET UG': { month: 4, day: 2 },
  'CBSE Class 12': { month: 1, day: 15 },
  'CBSE Class 11': { month: 1, day: 15 },
  'CBSE Class 10': { month: 1, day: 15 },
};

/**
 * The next occurrence of the exam's annual window, anchored at LOCAL noon
 * (not UTC midnight) so the day count is stable in every timezone.
 * Returns null when the exam has no known window.
 */
export function nextExamDate(exam: string, now: Date = new Date()): Date | null {
  const w = EXAM_WINDOWS[exam];
  if (!w) return null;
  let d = new Date(now.getFullYear(), w.month, w.day, 12, 0, 0, 0);
  // Roll forward only once the window's DAY is over — comparing against the
  // instant meant that at 12:01 on exam day the noon anchor was already in the
  // past, so the navbar jumped from "today" straight to next year's date while
  // the student was sitting the paper.
  const windowDayEnd = new Date(now.getFullYear(), w.month, w.day, 23, 59, 59, 999);
  if (windowDayEnd.getTime() < now.getTime()) {
    d = new Date(now.getFullYear() + 1, w.month, w.day, 12, 0, 0, 0);
  }
  return d;
}

/**
 * Whole DAYS remaining until the exam window, or null when unknown.
 *
 * Calendar days, not a millisecond division: the window is anchored at noon, so
 * dividing an instant difference reported "1 day left" at 09:00 on exam day and
 * would report "0" only after lunch. Both ends are normalised to midnight before
 * subtracting, so exam day reads 0 all day and yesterday's window reads 0, never
 * a negative.
 */
export function daysUntilExam(exam: string, now: Date = new Date()): number | null {
  const d = nextExamDate(exam, now);
  if (!d) return null;
  const todayUtc = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const windowUtc = Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
  return Math.max(0, Math.round((windowUtc - todayUtc) / 86_400_000));
}

/**
 * "JEE Main 2027" style label. Falls back to the bare exam name when the
 * window (and therefore the target year) is unknown — never invents a year.
 */
export function examTargetLabel(exam: string, now: Date = new Date()): string {
  const d = nextExamDate(exam, now);
  return d ? `${exam} ${d.getFullYear()}` : exam;
}
