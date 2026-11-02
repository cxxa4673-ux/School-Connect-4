/**
 * "Aaj" — which calendar day is it, for the product?
 *
 * WHY THIS MODULE EXISTS
 * ----------------------
 * `new Date().toISOString().slice(0, 10)` is the **UTC** date. In India
 * (UTC+05:30) it is still "yesterday" until 05:30 every morning, so:
 *
 *   • the campus register opened on yesterday's date at 01:00,
 *   • `sensibleDate()` refused a teacher's "today" as a FUTURE date,
 *   • an assignment set before dawn was stamped with yesterday,
 *   • a due-today assignment showed as overdue.
 *
 * The rest of the repo already knew this — `teacherRecords.todayKey()` adjusts
 * for the device clock and `dailyGoals.ts` says in as many words that the UTC
 * form "rolls over at the wrong time". The fix is not to repeat that reasoning
 * at every call site; it is one answered question.
 *
 * The answer: **the product's day is Asia/Kolkata**, because the product is
 * Indian (₹, CBSE, JEE/NEET, IST timetables). A browser in another timezone
 * still sees the school's day, which is what a school record has to mean — a
 * register is not "per viewer", it is a fact about the campus.
 *
 * Pure, dependency-free and deterministic: `Intl` only, no `Date.now()` unless
 * the caller leaves the argument out, so every case below is testable.
 */

/** The calendar the product records in. One place, so screens cannot disagree. */
export const APP_TIME_ZONE = 'Asia/Kolkata';

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * `formatToParts` instead of `format`: the string `en-CA` returns is
 * `YYYY-MM-DD` in every runtime we ship on, but the *parts* are guaranteed by
 * the spec, and a locale-data change cannot silently hand back `21/10/2026`.
 */
const partsFormatter = new Intl.DateTimeFormat('en-GB', {
  timeZone: APP_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/**
 * The product's calendar date for a moment in time — `YYYY-MM-DD`.
 *
 * 2026-10-21T19:00Z is 00:30 on the 22nd in Kolkata, so this returns
 * `2026-10-22` (the UTC slice would say `2026-10-21`).
 */
export function dateInAppZone(date: Date = new Date()): string {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) return '';
  const parts = partsFormatter.formatToParts(date);
  const pick = (type: Intl.DateTimeFormatPartTypes): string =>
    parts.find((part) => part.type === type)?.value || '';
  const year = pick('year');
  const month = pick('month');
  const day = pick('day');
  return year && month && day ? `${year}-${month}-${day}` : '';
}

const clockFormatter = new Intl.DateTimeFormat('en-GB', {
  timeZone: APP_TIME_ZONE,
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});

/**
 * Minutes since midnight *in the school's day* — 0…1439.
 *
 * A timetable slot is a wall-clock fact about the campus ("Period 3 starts at
 * 11:00"), so "is 11:00 still ahead of us?" has to be asked on the school's
 * clock. `now.getHours()` asks the DEVICE's clock: a student in Dubai at 10:00
 * local was told an 11:00 IST class was still to come when it had already
 * started, and one in London was pushed a day ahead.
 *
 * Returns 0 for an invalid date rather than `NaN` (which would make every
 * comparison false and hide the whole day's timetable).
 */
export function minutesInAppZone(date: Date = new Date()): number {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) return 0;
  const parts = clockFormatter.formatToParts(date);
  const pick = (type: Intl.DateTimeFormatPartTypes): number => {
    const raw = parts.find((part) => part.type === type)?.value || '';
    const n = Number(raw);
    return Number.isFinite(n) ? n : 0;
  };
  // `hour12: false` can render midnight as "24" in some ICU versions.
  const hours = pick('hour') % 24;
  return hours * 60 + pick('minute');
}

/** Today, as the school records it. */
export function appToday(): string {
  return dateInAppZone(new Date());
}

/**
 * The school's calendar date for a stored timestamp.
 *
 * Order rows, purchase history and admin payment rows all carry a full ISO
 * instant (`2026-10-29T21:30:00.000Z`), and screens printed
 * `value.slice(0, 10)` — the **UTC** day. A purchase made at 03:00 IST was
 * therefore shown (and in the seller's ledger, dated) as the previous day.
 * Anything already in `YYYY-MM-DD` form is returned untouched, so callers that
 * hold a plain calendar date keep their meaning.
 */
export function dateInAppZoneFromIso(value: string | null | undefined): string {
  const raw = String(value ?? '').trim();
  if (!raw) return '';
  if (ISO_DATE.test(raw)) return raw;
  const stamp = Date.parse(raw);
  if (!Number.isFinite(stamp)) return '';
  return dateInAppZone(new Date(stamp));
}

/** True for a real `YYYY-MM-DD` string (the shape the database stores). */
export function isIsoDate(value: unknown): value is string {
  return typeof value === 'string' && ISO_DATE.test(value);
}

/**
 * `iso` shifted by whole days. Parsed as UTC midnight so the arithmetic can
 * never be dragged across a DST boundary — these are calendar dates, not
 * instants.
 */
export function addDaysIso(iso: string, days: number): string {
  if (!isIsoDate(iso) || !Number.isFinite(days)) return '';
  const base = Date.parse(`${iso}T00:00:00Z`);
  if (!Number.isFinite(base)) return '';
  return new Date(base + Math.trunc(days) * 86_400_000).toISOString().slice(0, 10);
}

/** Whole days from `from` to `to` (both `YYYY-MM-DD`). Negative = in the past. */
export function daysBetweenIso(from: string, to: string): number | null {
  if (!isIsoDate(from) || !isIsoDate(to)) return null;
  const a = Date.parse(`${from}T00:00:00Z`);
  const b = Date.parse(`${to}T00:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  return Math.round((b - a) / 86_400_000);
}

/**
 * Weekday of a calendar date — 0 = Sunday … 6 = Saturday.
 *
 * Parsed as UTC midnight on purpose: the weekday of `2026-10-27` is a property
 * of the date, not of the device. `new Date('2026-10-27T00:00:00').getDay()`
 * reads the browser's local date, so a laptop in Auckland or Los Angeles
 * answered a different weekday for the same school date — and the lesson-plan
 * board then started its week on a Sunday.
 *
 * Returns null for anything that is not a real `YYYY-MM-DD`.
 */
export function weekdayOfIso(iso: string): number | null {
  if (!isIsoDate(iso)) return null;
  const stamp = Date.parse(`${iso}T00:00:00Z`);
  if (!Number.isFinite(stamp)) return null;
  return new Date(stamp).getUTCDay();
}

/**
 * The Monday of the week containing `iso` (a school week runs Mon–Fri).
 *
 * Uses `weekdayOfIso` + `addDaysIso` so the answer depends only on the date.
 */
export function mondayOfIso(iso: string): string {
  const weekday = weekdayOfIso(iso);
  if (weekday === null) return '';
  const backToMonday = weekday === 0 ? 6 : weekday - 1;
  return addDaysIso(iso, -backToMonday);
}

/** The last `count` calendar dates ending today (school days, oldest first). */
export function recentDays(count: number, today = appToday()): string[] {
  if (!isIsoDate(today) || !Number.isFinite(count) || count <= 0) return [];
  return Array.from({ length: Math.trunc(count) }, (_, index) =>
    addDaysIso(today, -(Math.trunc(count) - 1 - index))
  ).filter(Boolean);
}

/**
 * A stored timestamp as a short, human date — or an em dash when it is not one.
 *
 * `new Date(row.createdAt).toLocaleDateString()` on an unparseable value renders
 * the literal string **"Invalid Date"** into the page. That happens for real:
 * `createdAt` arrives from JSONB columns, restored localStorage buckets and
 * hand-edited rows, and the parent dashboard, audit log, review list, store
 * order history and result card all printed it as-is. A date we cannot read is
 * missing information, not a crash and not garbage for the reader.
 *
 * The day is the product's day (Asia/Kolkata), for the same reason every other
 * date in this module is.
 */
export function formatAppDate(value: string | number | Date | null | undefined, empty = '—'): string {
  if (value === null || value === undefined || value === '') return empty;
  const stamp =
    value instanceof Date ? value.getTime() : typeof value === 'number' ? value : Date.parse(String(value).trim());
  if (!Number.isFinite(stamp)) return empty;
  try {
    return new Intl.DateTimeFormat('en-IN', {
      timeZone: APP_TIME_ZONE,
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }).format(new Date(stamp));
  } catch {
    return empty;
  }
}

/** Same, with the time of day — for audit rows and payment ledgers. */
export function formatAppDateTime(value: string | number | Date | null | undefined, empty = '—'): string {
  if (value === null || value === undefined || value === '') return empty;
  const stamp =
    value instanceof Date ? value.getTime() : typeof value === 'number' ? value : Date.parse(String(value).trim());
  if (!Number.isFinite(stamp)) return empty;
  try {
    return new Intl.DateTimeFormat('en-IN', {
      timeZone: APP_TIME_ZONE,
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(stamp));
  } catch {
    return empty;
  }
}

/** Clock-only, for message/attempt rows: `09:05 pm`, or `—`. */
export function formatAppTime(value: string | number | Date | null | undefined, empty = '—'): string {
  if (value === null || value === undefined || value === '') return empty;
  const stamp =
    value instanceof Date ? value.getTime() : typeof value === 'number' ? value : Date.parse(String(value).trim());
  if (!Number.isFinite(stamp)) return empty;
  try {
    return new Intl.DateTimeFormat('en-IN', {
      timeZone: APP_TIME_ZONE,
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(stamp));
  } catch {
    return empty;
  }
}
