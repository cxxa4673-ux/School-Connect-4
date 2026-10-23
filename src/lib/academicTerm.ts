/**
 * The term card in the campus rail.
 *
 * The Registrar pack puts "TERM 1 · 2026–27 / Week 6 of 15 / 8 Sep to 18 Dec ·
 * 45 school days left" at the bottom of the sidebar. That is the one piece of
 * the template the console had no data for, so it showed the signed-in person
 * instead. This module answers it from the calendar every Indian school
 * already runs on — the academic year starts in April:
 *
 *   Term 1   1 Apr – 30 Sep
 *   Term 2   1 Oct – 31 Mar (the following year)
 *
 * Pure and deterministic: the caller passes the day, so the card is testable
 * and cannot drift from the register's own "today".
 */
import { dateInAppZone } from './appDate';

export interface TermProgress {
  /** "Term 2 · 2026–27" */
  label: string;
  /** 1-based week inside the term. */
  week: number;
  /** How many weeks the term spans. */
  weeks: number;
  /** Week as a percentage of the term, for the sidebar meter. */
  pct: number;
  /** "1 Oct to 31 Mar" */
  dates: string;
  /** Working days left in the term, today included. */
  daysLeft: number;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const DAY = 86_400_000;

const parse = (iso: string): number => Date.parse(`${iso}T00:00:00Z`);

const isoOf = (value: number): string => new Date(value).toISOString().slice(0, 10);

const shortDate = (iso: string): string => {
  const [, month, day] = iso.split('-').map(Number);
  return `${Number(day)} ${MONTHS[(month || 1) - 1]}`;
};

/** Monday–Friday between two ISO days, both ends included. */
export function schoolDaysBetween(fromIso: string, toIso: string): number {
  const from = parse(fromIso);
  const to = parse(toIso);
  if (!Number.isFinite(from) || !Number.isFinite(to) || to < from) return 0;
  let count = 0;
  for (let cursor = from; cursor <= to; cursor += DAY) {
    const day = new Date(cursor).getUTCDay();
    if (day !== 0 && day !== 6) count += 1;
  }
  return count;
}

/**
 * Term boundaries for the day that was passed.
 *
 * April–September is Term 1 of the academic year that started that April;
 * October–March is Term 2 of the year that started the previous April.
 */
export function termBounds(todayIso: string): { term: 1 | 2; start: string; end: string; year: number } {
  const [year, month] = todayIso.split('-').map(Number);
  if (month >= 4 && month <= 9) {
    return { term: 1, start: isoOf(Date.UTC(year, 3, 1)), end: isoOf(Date.UTC(year, 8, 30)), year };
  }
  if (month >= 10) {
    return { term: 2, start: isoOf(Date.UTC(year, 9, 1)), end: isoOf(Date.UTC(year + 1, 2, 31)), year };
  }
  return { term: 2, start: isoOf(Date.UTC(year - 1, 9, 1)), end: isoOf(Date.UTC(year, 2, 31)), year: year - 1 };
}

export function termProgress(todayIso = dateInAppZone()): TermProgress {
  const iso = /^\d{4}-\d{2}-\d{2}$/.test(todayIso) ? todayIso : dateInAppZone();
  const { term, start, end, year } = termBounds(iso);
  const totalDays = Math.max(1, Math.round((parse(end) - parse(start)) / DAY) + 1);
  const weeks = Math.max(1, Math.round(totalDays / 7));
  const elapsed = Math.max(0, Math.round((parse(iso) - parse(start)) / DAY));
  const week = Math.min(weeks, Math.max(1, Math.floor(elapsed / 7) + 1));
  return {
    label: `Term ${term} · ${year}–${String((year + 1) % 100).padStart(2, '0')}`,
    week,
    weeks,
    pct: Math.round((week / weeks) * 100),
    dates: `${shortDate(start)} to ${shortDate(end)}`,
    daysLeft: schoolDaysBetween(iso, end),
  };
}

/** "Thu 23 Oct 2026", the chip in the template's topbar. */
export function chipDate(todayIso = dateInAppZone()): string {
  const iso = /^\d{4}-\d{2}-\d{2}$/.test(todayIso) ? todayIso : dateInAppZone();
  const date = new Date(parse(iso));
  const weekday = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][date.getUTCDay()];
  const [, month, day] = iso.split('-').map(Number);
  return `${weekday} ${day} ${MONTHS[(month || 1) - 1]} ${date.getUTCFullYear()}`;
}
