/**
 * Daily challenges — local-first, date-seeded so every student sees the same
 * challenge on a given day, rotating automatically. Progress is derived from the
 * student's REAL activity (goals completed, tests taken, streak, Pomodoro focus
 * minutes) rather than self-reported ticks, so XP/coins can't be farmed without
 * doing the work. State is persisted in localStorage (Supabase sync optional).
 */

import {
  DAILY_CHALLENGES_KEY,
  POMODORO_STATS_KEY,
  readAccountScoped,
  writeAccountScoped,
} from './accountScopedStorage';
export type ChallengeType =
  | 'goal'
  | 'test'
  | 'study_time'
  | 'streak'
  | 'early_bird'
  | 'perfect_score';

export interface ChallengeDef {
  type: ChallengeType;
  title: string;
  description: string;
  requirement: number;
  xp: number;
  coins: number;
  icon: string;
}

export interface ChallengeProgress extends ChallengeDef {
  current: number;
  isCompleted: boolean;
  id: string;
}

const STATE_KEY = DAILY_CHALLENGES_KEY;

interface SavedState {
  date: string;
  xp: number;
  coins: number;
  completed: Record<string, boolean>;
  /** Lifetime totals, carried across day rollovers. Optional: states written
   *  before this existed only tracked the current day. */
  lifetimeXp?: number;
  lifetimeCoins?: number;
}

/**
 * LOCAL day key (YYYY-MM-DD), not `toISOString()`.
 *
 * `toISOString().slice(0, 10)` is the UTC date, so east-of-Greenwich users
 * (India is UTC+5:30) had their "daily" challenges flip at 5:30 AM — and the
 * Pomodoro stats this module reads are stored by `StudyTimer` under a LOCAL day
 * key, so between midnight and 5:30 AM the focus-minutes lookup always missed
 * and "Deep Focus" could never be completed.
 */
const todayKey = (d: Date = new Date()): string => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

/** Stored numbers are user-editable, so never trust their shape. */
const int = (v: unknown, fallback = 0): number =>
  typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.floor(v) : fallback;

/** Deterministic rotation: same seed (date) → same 3 challenges for everyone. */
function seedFromDate(d: Date): number {
  const key = todayKey(d).replace(/-/g, '');
  let h = 0;
  for (let i = 0; i < key.length; i++) h = (Math.imul(31, h) + key.charCodeAt(i)) | 0;
  return Math.abs(h);
}

const POOL: ChallengeDef[] = [
  { type: 'goal', title: 'Goal Getter', description: 'Complete today’s daily goals', requirement: 2, xp: 60, coins: 15, icon: '✅' },
  { type: 'test', title: 'Test Taker', description: 'Finish a CBT mock test', requirement: 1, xp: 100, coins: 25, icon: '📝' },
  { type: 'study_time', title: 'Deep Focus', description: 'Focus with the Pomodoro timer', requirement: 50, xp: 70, coins: 18, icon: '⏰' },
  { type: 'streak', title: 'Streak Keeper', description: 'Keep a study streak going', requirement: 2, xp: 80, coins: 20, icon: '🔥' },
  { type: 'early_bird', title: 'Early Bird', description: 'Study before 9 AM', requirement: 1, xp: 50, coins: 12, icon: '🌅' },
  { type: 'perfect_score', title: 'Sharpshooter', description: 'Score 80%+ on any test', requirement: 1, xp: 120, coins: 30, icon: '🎯' },
];

/** The 3 challenges active today. */
export function getTodaysChallenges(date = new Date()): ChallengeDef[] {
  const seed = seedFromDate(date);
  const result: ChallengeDef[] = [];
  const used = new Set<number>();
  for (let i = 0; i < 3; i++) {
    let idx = (seed + i * 7) % POOL.length;
    while (used.has(idx)) idx = (idx + 1) % POOL.length;
    used.add(idx);
    result.push(POOL[idx]);
  }
  return result;
}

function loadState(userId?: string): SavedState {
  try {
    const raw = readAccountScoped(STATE_KEY, userId);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<SavedState> | null;
      if (parsed && typeof parsed === 'object') {
        const state: SavedState = {
          date: typeof parsed.date === 'string' ? parsed.date : todayKey(),
          xp: int(parsed.xp),
          coins: int(parsed.coins),
          completed: parsed.completed && typeof parsed.completed === 'object' ? parsed.completed : {},
          lifetimeXp: int(parsed.lifetimeXp, int(parsed.xp)),
          lifetimeCoins: int(parsed.lifetimeCoins, int(parsed.coins)),
        };
        if (state.date === todayKey()) return state;
        // New day: bank yesterday's earnings into the lifetime totals instead of
        // throwing them away. The widget labels these "total XP / coins", so
        // losing them every midnight read as "my balance reset itself".
        return {
          date: todayKey(),
          xp: 0,
          coins: 0,
          completed: {},
          lifetimeXp: (state.lifetimeXp || 0) + state.xp,
          lifetimeCoins: (state.lifetimeCoins || 0) + state.coins,
        };
      }
    }
  } catch {
    /* ignore */
  }
  return { date: todayKey(), xp: 0, coins: 0, completed: {}, lifetimeXp: 0, lifetimeCoins: 0 };
}

function saveState(state: SavedState, userId?: string): void {
  writeAccountScoped(STATE_KEY, userId, JSON.stringify(state));
}

/** Read focus minutes / early-bird from the Pomodoro widget's stats. */
function pomodoroToday(userId?: string): { minutes: number; earlyBird: boolean } {
  try {
    // Per account: on a shared device the previous user's focus minutes used
    // to complete THIS user's "Deep Focus" challenge.
    const raw = readAccountScoped(POMODORO_STATS_KEY, userId);
    if (!raw) return { minutes: 0, earlyBird: false };
    const stats = JSON.parse(raw) as Record<
      string,
      { pomodoros?: number; minutes?: number; firstHour?: number }
    >;
    const today = stats[todayKey()];
    const minutes =
      typeof today?.minutes === 'number' && Number.isFinite(today.minutes) ? today.minutes : 0;
    // Judged by WHEN the session happened (StudyTimer stores the hour of the
    // day's first completed pomodoro), not by the hour the widget happens to be
    // rendered — otherwise the reward silently vanished after 9 AM.
    const firstHour = today?.firstHour;
    const earlyBird =
      minutes > 0 &&
      typeof firstHour === 'number' &&
      Number.isFinite(firstHour) &&
      firstHour >= 0 &&
      firstHour < 9;
    return { minutes, earlyBird };
  } catch {
    return { minutes: 0, earlyBird: false };
  }
}

export interface ChallengeContextInput {
  /**
   * Whose XP/coins these are. Device-global state meant a second account on
   * the same browser opened the dashboard on somebody else's totals.
   */
  userId?: string;
  goalsDoneToday: number;
  testsToday: number;
  bestAccuracyToday: number; // 0-100
  streakDays: number;
}

/** Compute current progress for each challenge from real activity. */
export function evaluateChallenges(input: ChallengeContextInput): {
  challenges: ChallengeProgress[];
  xp: number;
  coins: number;
  totalXp: number;
  totalCoins: number;
} {
  const defs = getTodaysChallenges();
  const state = loadState(input.userId);
  const pomo = pomodoroToday(input.userId);
  let xp = state.xp;
  let coins = state.coins;
  const carriedXp = state.lifetimeXp || 0;
  const carriedCoins = state.lifetimeCoins || 0;

  const challenges: ChallengeProgress[] = defs.map((def, i) => {
    const id = `${state.date}-${def.type}-${i}`;
    let current = 0;
    switch (def.type) {
      case 'goal':
        current = input.goalsDoneToday;
        break;
      case 'test':
        current = input.testsToday;
        break;
      case 'study_time':
        current = pomo.minutes;
        break;
      case 'streak':
        current = input.streakDays;
        break;
      case 'early_bird':
        current = pomo.earlyBird ? 1 : 0;
        break;
      case 'perfect_score':
        current = input.bestAccuracyToday >= 80 ? 1 : 0;
        break;
    }
    const met = current >= def.requirement;
    const already = !!state.completed[id];

    // Award once when a challenge is newly completed.
    if (met && !already) {
      xp += def.xp;
      coins += def.coins;
      state.completed[id] = true;
      // The running totals were only ever kept in the local `xp`/`coins`
      // variables and `saveState(state)` wrote the UNCHANGED `state.xp`, so
      // nothing was ever persisted: the widget showed the earned XP for the
      // one render that awarded it and 0 from the next render onwards.
      state.xp = xp;
      state.coins = coins;
    }

    return {
      ...def,
      id,
      current: Math.min(current, def.requirement),
      isCompleted: met,
    };
  });

  // One write for the whole pass (the per-challenge `saveState` above was
  // stringifying the entire state up to three times per render).
  saveState(state, input.userId);

  return {
    challenges,
    xp,
    coins,
    totalXp: carriedXp + xp,
    totalCoins: carriedCoins + coins,
  };
}

/** Reset today's state (utility). */
export function resetDailyChallenges(userId?: string): void {
  try {
    localStorage.removeItem(`${STATE_KEY}_${String(userId || '').trim() || 'guest'}`);
    localStorage.removeItem(STATE_KEY); // legacy, pre-scoping
  } catch {
    /* ignore */
  }
}

/**
 * THE DAILY CONCEPT QUIZ — one MCQ a day, worth +50 XP.
 *
 * The dashboard's design carries a single-question "Daily Challenge" card
 * (question of the day, four options, Live → Claimed ✓, +50 XP on a correct
 * answer). The rotating challenges above measure activity; this one is a
 * manual answer, so it needs its own once-a-day award: state lives in the
 * same account-scoped bucket, the completion is keyed `concept_quiz` for
 * today's date, and a second call on the same day changes nothing.
 */
const CONCEPT_QUIZ_XP = 50;
const CONCEPT_QUIZ_COINS = 10;

export function conceptQuizState(userId?: string): { answered: boolean } {
  const state = loadState(userId);
  return { answered: state.completed[`${state.date}-concept_quiz`] === true };
}

export function claimConceptQuiz(userId: string | undefined, correct: boolean): { xp: number; coins: number } {
  const state = loadState(userId);
  const key = `${state.date}-concept_quiz`;
  if (state.completed[key]) return { xp: 0, coins: 0 };
  state.completed[key] = true;
  if (correct) {
    state.xp += CONCEPT_QUIZ_XP;
    state.coins += CONCEPT_QUIZ_COINS;
  }
  saveState(state, userId);
  return correct ? { xp: CONCEPT_QUIZ_XP, coins: CONCEPT_QUIZ_COINS } : { xp: 0, coins: 0 };
}
