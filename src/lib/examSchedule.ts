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
  if (d.getTime() < now.getTime()) {
    d = new Date(now.getFullYear() + 1, w.month, w.day, 12, 0, 0, 0);
  }
  return d;
}

/** Whole days remaining until the exam window, or null when unknown. */
export function daysUntilExam(exam: string, now: Date = new Date()): number | null {
  const d = nextExamDate(exam, now);
  if (!d) return null;
  return Math.max(0, Math.ceil((d.getTime() - now.getTime()) / 86_400_000));
}

/**
 * "JEE Main 2027" style label. Falls back to the bare exam name when the
 * window (and therefore the target year) is unknown — never invents a year.
 */
export function examTargetLabel(exam: string, now: Date = new Date()): string {
  const d = nextExamDate(exam, now);
  return d ? `${exam} ${d.getFullYear()}` : exam;
}
