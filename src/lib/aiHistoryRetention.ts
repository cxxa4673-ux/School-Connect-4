/** AI conversations and study results are browser-local, with a rolling 7-day TTL. */
export const AI_HISTORY_TTL_MS = 7 * 24 * 60 * 60 * 1000;
export const AI_HISTORY_SWEEP_MS = 60 * 1000;

export function isRecentAiHistory(value: unknown, now = Date.now()): boolean {
  const at = typeof value === 'number' ? value : typeof value === 'string' ? Date.parse(value) : NaN;
  return Number.isFinite(at) && at > now - AI_HISTORY_TTL_MS && at <= now;
}

export function pruneAiThreads<T extends { createdAt: number }>(threads: T[]): T[] {
  return threads.filter((thread) => thread && isRecentAiHistory(thread.createdAt));
}

export function pruneStudyHistory<T extends { at: string }>(entries: T[]): T[] {
  return entries.filter((entry) => entry && isRecentAiHistory(entry.at));
}

/** Also expire study results when the user hasn't opened the tools page. */
export function expireStoredStudyHistory(userId: string): void {
  try {
    const key = `sc_ai_study_history_${userId || 'anon'}`;
    const raw = localStorage.getItem(key);
    if (raw === null) return;
    const entries = JSON.parse(raw);
    localStorage.setItem(key, JSON.stringify(pruneStudyHistory(Array.isArray(entries) ? entries : [])));
  } catch {
    // Storage can be unavailable in private mode; chat must still work.
  }
}
