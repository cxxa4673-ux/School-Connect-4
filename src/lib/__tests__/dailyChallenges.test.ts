/**
 * @vitest-environment jsdom
 */
/**
 * Daily challenges — two real defects found in the pass-5 whole-app audit:
 *
 *  1. TIMEZONE. `todayKey()` was `new Date().toISOString().slice(0, 10)` — the
 *     UTC date. For India (UTC+5:30) that means the "daily" challenge set and
 *     the XP reset flip at 5:30 AM IST instead of midnight, and between
 *     00:00–05:30 IST the Pomodoro lookup (StudyTimer stores its stats under a
 *     LOCAL day key) always missed, so a student who focused at 1 AM could
 *     never complete "Deep Focus".
 *
 *  2. XP RESET. The saved state was thrown away whenever the stored date did
 *     not match today, but the widget renders the returned values as
 *     "total XP / coins" — so every student's balance visibly dropped to 0 at
 *     midnight. Lifetime totals now survive the rollover.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  evaluateChallenges,
  getTodaysChallenges,
  resetDailyChallenges,
} from '../dailyChallenges';
import {
  DAILY_CHALLENGES_KEY,
  POMODORO_STATS_KEY,
  accountScopedKey,
} from '../accountScopedStorage';

/** Pin "now" to a local wall-clock date (jsdom runs in the sandbox TZ). */
function setNow(isoLocal: string) {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(isoLocal));
}

const day = (n: number) => String(n).padStart(2, '0');

const localToday = (): string => {
  const d = new Date();
  return `${d.getFullYear()}-${day(d.getMonth() + 1)}-${day(d.getDate())}`;
};

/**
 * StudyTimer stores its stats under a LOCAL day key, which is exactly what the
 * module must read back. Seed it so the focus/early-bird challenges can be met
 * (the tests pin the clock before 9 AM so `early_bird` is eligible too).
 */
function seedPomodoro(minutes: number) {
  localStorage.setItem(
    accountScopedKey(POMODORO_STATS_KEY),
    JSON.stringify({ [localToday()]: { pomodoros: 2, minutes } })
  );
}

function seedEarlyBird(minutes: number, firstHour: number) {
  localStorage.setItem(
    accountScopedKey(POMODORO_STATS_KEY),
    JSON.stringify({ [localToday()]: { pomodoros: 2, minutes, firstHour } })
  );
}

/** Every challenge type is satisfiable with these numbers. */
const ALL_DONE = { goalsDoneToday: 5, testsToday: 5, bestAccuracyToday: 95, streakDays: 9 };
const NOTHING_DONE = { goalsDoneToday: 0, testsToday: 0, bestAccuracyToday: 0, streakDays: 0 };

beforeEach(() => {
  localStorage.clear();
  resetDailyChallenges();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('daily challenges — day boundary', () => {
  it('uses the LOCAL date, not the UTC one', () => {
    // 01:00 local on the 15th is still the 14th in UTC for any timezone that is
    // behind UTC — and, more importantly for IST, 01:00 IST on the 15th is
    // 19:30 UTC on the 14th. Either way the challenge id must say the 15th.
    setNow(`2026-09-15T01:00:00`);
    const local = localToday();
    const { challenges } = evaluateChallenges(NOTHING_DONE);
    expect(local).toBe('2026-09-15');
    expect(challenges[0].id.startsWith('2026-09-15')).toBe(true);
  });

  it('still rotates the set deterministically per date', () => {
    const a = getTodaysChallenges(new Date(2026, 8, 15, 10)).map((c) => c.type);
    const b = getTodaysChallenges(new Date(2026, 8, 15, 22)).map((c) => c.type);
    const c = getTodaysChallenges(new Date(2026, 8, 16, 10)).map((c) => c.type);
    expect(a).toEqual(b);
    expect(a).not.toEqual(c);
    expect(new Set(a).size).toBe(a.length); // no duplicates on the same day
  });
});

describe('daily challenges — XP/coins', () => {
  it('awards a completed challenge only once', () => {
    setNow('2026-09-15T08:00:00');
    seedPomodoro(60);
    const first = evaluateChallenges(ALL_DONE);
    const second = evaluateChallenges(ALL_DONE);
    expect(second.xp).toBe(first.xp);
    expect(second.coins).toBe(first.coins);
    expect(first.xp).toBeGreaterThan(0);
  });

  it('carries the lifetime balance across a day rollover instead of zeroing it', () => {
    setNow('2026-09-15T08:00:00');
    seedPomodoro(60);
    const today = evaluateChallenges(ALL_DONE);
    const earnedXp = today.xp;
    const earnedCoins = today.coins;
    expect(earnedXp).toBeGreaterThan(0);
    expect(today.totalXp).toBe(earnedXp);

    // Next day, nothing done yet: the day counters restart, the lifetime
    // balance must not.
    setNow('2026-09-16T08:00:00');
    const next = evaluateChallenges(NOTHING_DONE);
    expect(next.xp).toBe(0);
    expect(next.totalXp).toBe(earnedXp);
    expect(next.totalCoins).toBe(earnedCoins);
    expect(next.challenges.every((c) => !c.isCompleted)).toBe(true);
  });

  it('survives a corrupt / partial saved state', () => {
    localStorage.setItem(
      accountScopedKey(DAILY_CHALLENGES_KEY),
      JSON.stringify({ date: 'not-a-date', xp: 'lots', coins: null, completed: 7 })
    );
    setNow('2026-09-15T08:00:00');
    const res = evaluateChallenges(NOTHING_DONE);
    expect(Number.isFinite(res.totalXp)).toBe(true);
    expect(res.totalXp).toBe(0);
  });
});

describe('daily challenges — early bird is judged by the session, not by now', () => {
  it('still credits a student who studied at 7 AM but opened the app at 11 AM', () => {
    setNow('2026-09-15T11:00:00');
    seedEarlyBird(30, 7);
    const res = evaluateChallenges(ALL_DONE);
    const early = res.challenges.find((c) => c.type === 'early_bird');
    // Only asserted when the day's rotation actually contains early_bird.
    if (early) expect(early.isCompleted).toBe(true);
    // And the guarantee that matters regardless of rotation: a 7 AM session
    // must be worth exactly 1, and a 10 PM session exactly 0.
    expect(earlyBirdProgress(7)).toBe(1);
    expect(earlyBirdProgress(22)).toBe(0);
  });
});

/** Progress value the module derives for `early_bird`, whatever the rotation. */
function earlyBirdProgress(firstHour: number): number {
  localStorage.setItem(
    accountScopedKey(POMODORO_STATS_KEY),
    JSON.stringify({ [localToday()]: { pomodoros: 1, minutes: 25, firstHour } })
  );
  const res = evaluateChallenges(NOTHING_DONE);
  const early = res.challenges.find((c) => c.type === 'early_bird');
  return early ? early.current : -1;
}

/**
 * Shared device (parent + child, siblings, a coaching-lab machine): XP, coins
 * and focus minutes lived under device-global keys, so the second account to
 * sign in opened the dashboard on somebody else's totals and got credit for
 * their Pomodoro sessions.
 */
describe('daily challenges are per account, not per device', () => {
  it('does not show one account the other account\'s XP and focus minutes', () => {
    setNow('2026-09-15T11:00:00');

    // Student A studies 60 minutes and finishes everything.
    localStorage.setItem(
      accountScopedKey(POMODORO_STATS_KEY, 'user_a'),
      JSON.stringify({ [localToday()]: { pomodoros: 3, minutes: 60, firstHour: 7 } })
    );
    const a = evaluateChallenges({ ...ALL_DONE, userId: 'user_a' });
    expect(a.totalXp).toBeGreaterThan(0);

    // Student B signs in on the same browser: clean slate.
    const b = evaluateChallenges({ ...NOTHING_DONE, userId: 'user_b' });
    expect(b.totalXp).toBe(0);
    expect(b.totalCoins).toBe(0);
    expect(b.challenges.every((c) => !c.isCompleted)).toBe(true);
    const focus = b.challenges.find((c) => c.type === 'study_time');
    if (focus) expect(focus.current).toBe(0);

    // ...and A's own totals survive B's visit.
    const againA = evaluateChallenges({ ...ALL_DONE, userId: 'user_a' });
    expect(againA.totalXp).toBe(a.totalXp);
  });

  it('adopts a legacy unscoped state once, then keeps it off the next account', () => {
    setNow('2026-09-15T11:00:00');
    localStorage.setItem(
      'sc_pomodoro_stats',
      JSON.stringify({ [localToday()]: { pomodoros: 2, minutes: 50, firstHour: 7 } })
    );

    // First account to look adopts the pre-scoping value...
    const first = evaluateChallenges({ ...NOTHING_DONE, userId: 'user_a' });
    const firstFocus = first.challenges.find((c) => c.type === 'study_time');
    if (firstFocus) expect(firstFocus.current).toBe(50);
    expect(localStorage.getItem('sc_pomodoro_stats')).toBeNull();

    // ...and the next one does not inherit it.
    const second = evaluateChallenges({ ...NOTHING_DONE, userId: 'user_b' });
    const secondFocus = second.challenges.find((c) => c.type === 'study_time');
    if (secondFocus) expect(secondFocus.current).toBe(0);
  });
});
