/**
 * Per-account localStorage keys for the two widgets that were still writing to
 * device-global ones.
 *
 * Everything else the app caches is already namespaced (`sc_<collection>_<uid>`,
 * `sc_aiChat_<uid>`, `sc_institution_<uid>`, …) and wiped on sign-out. Two
 * personal counters were not:
 *
 *   `sc_pomodoro_stats`   — focus minutes + "first hour studied", per day
 *   `sc_daily_challenges` — today's XP/coins AND the lifetime totals
 *
 * On a shared device — a parent and a child, two siblings, a coaching-centre
 * lab machine — the second account inherited the first one's focus minutes and
 * opened the dashboard showing somebody else's XP, coins and "Deep Focus"
 * completion. Deleting an account left both behind too.
 *
 * Migration rule: the FIRST account to read a legacy unscoped value adopts it
 * (it was almost certainly theirs — they were the one using this browser) and
 * the legacy key is removed, so the next account on the same device starts
 * from zero instead of inheriting a stranger's totals.
 */

/** Focus-timer day stats. Read by StudyTimer and by the challenge widget. */
export const POMODORO_STATS_KEY = 'sc_pomodoro_stats';
/** Daily-challenge XP / coins / completion state. */
export const DAILY_CHALLENGES_KEY = 'sc_daily_challenges';

/** Signed-out / demo visitors still get a stable bucket of their own. */
const GUEST = 'guest';

/** `sc_pomodoro_stats` + `u_123` → `sc_pomodoro_stats_u_123`. */
export function accountScopedKey(baseKey: string, userId?: string | null): string {
  const uid = String(userId || '').trim();
  return `${baseKey}_${uid || GUEST}`;
}

/**
 * Read a scoped JSON value, adopting (and clearing) a legacy unscoped one the
 * first time this account looks.
 */
export function readAccountScoped(baseKey: string, userId?: string | null): string | null {
  try {
    const key = accountScopedKey(baseKey, userId);
    const own = localStorage.getItem(key);
    if (own !== null) return own;

    const legacy = localStorage.getItem(baseKey);
    if (legacy === null) return null;
    // Adopt once, then remove — a second account must not inherit it.
    localStorage.setItem(key, legacy);
    localStorage.removeItem(baseKey);
    return legacy;
  } catch {
    // Private mode / storage disabled — the caller falls back to defaults.
    return null;
  }
}

/** Write a scoped value. Never throws (quota / private mode). */
export function writeAccountScoped(baseKey: string, userId: string | null | undefined, value: string): void {
  try {
    localStorage.setItem(accountScopedKey(baseKey, userId), value);
  } catch {
    /* ignore — these are convenience counters, not durable records */
  }
}

/**
 * Every scoped key an account wipe has to remove for this user.
 *
 * Kept as base keys (not literals) so the delete-account purge and the code
 * that writes them cannot drift apart. The teacher desk's keys are spelled
 * here rather than imported to avoid a cycle (teacherRecords imports this
 * module); the names match `src/lib/teacherRecords.ts` and
 * `TeacherPortalShell.tsx`.
 */
export function accountScopedKeysFor(userId: string): string[] {
  const bases = [
    POMODORO_STATS_KEY,
    DAILY_CHALLENGES_KEY,
    // Attendance + assignments cache (server copy lives in teacher_* tables).
    'sc_teacher_records',
    // Which portal notification the account has already seen.
    'sc_teacher_notif_seen',
    // The AI assistant's history was namespaced but never purged.
    'sc_aiChatHistory',
  ];
  return bases.map((base) => accountScopedKey(base, userId));
}
