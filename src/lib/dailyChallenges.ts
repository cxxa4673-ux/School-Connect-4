/**
 * Daily challenges — local-first, date-seeded so every student sees the same
 * challenge on a given day, rotating automatically. Progress is derived from the
 * student's REAL activity (goals completed, tests taken, streak, Pomodoro focus
 * minutes) rather than self-reported ticks, so XP/coins can't be farmed without
 * doing the work. State is persisted in localStorage (Supabase sync optional).
 */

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

const STATE_KEY = 'sc_daily_challenges';

interface SavedState {
  date: string;
  xp: number;
  coins: number;
  completed: Record<string, boolean>;
}

function todayKey(d = new Date()): string {
  return d.toISOString().slice(0, 10);
}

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

function loadState(): SavedState {
  try {
    const raw = localStorage.getItem(STATE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as SavedState;
      if (parsed.date === todayKey()) return parsed;
    }
  } catch {
    /* ignore */
  }
  return { date: todayKey(), xp: 0, coins: 0, completed: {} };
}

function saveState(state: SavedState): void {
  try {
    localStorage.setItem(STATE_KEY, JSON.stringify(state));
  } catch {
    /* ignore */
  }
}

/** Read focus minutes / early-bird from the Pomodoro widget's stats. */
function pomodoroToday(): { minutes: number; earlyBird: boolean } {
  try {
    const raw = localStorage.getItem('sc_pomodoro_stats');
    if (!raw) return { minutes: 0, earlyBird: false };
    const stats = JSON.parse(raw) as Record<string, { pomodoros: number; minutes: number }>;
    const today = stats[todayKey()];
    return { minutes: today?.minutes || 0, earlyBird: (today?.minutes || 0) > 0 && new Date().getHours() < 9 };
  } catch {
    return { minutes: 0, earlyBird: false };
  }
}

export interface ChallengeContextInput {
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
  const state = loadState();
  const pomo = pomodoroToday();
  let xp = state.xp;
  let coins = state.coins;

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
      saveState(state);
    }

    return {
      ...def,
      id,
      current: Math.min(current, def.requirement),
      isCompleted: met,
    };
  });

  return { challenges, xp, coins, totalXp: xp, totalCoins: coins };
}

/** Reset today's state (utility). */
export function resetDailyChallenges(): void {
  try {
    localStorage.removeItem(STATE_KEY);
  } catch {
    /* ignore */
  }
}
