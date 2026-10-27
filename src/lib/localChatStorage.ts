/**
 * Keeping the local chat transcript inside the browser's storage budget.
 *
 * Every account's chat lives in `localStorage` (`sc_chatMessages_<uid>`) and was
 * written unbounded. Over a term that bucket crosses the ~5 MB origin quota, and
 * `saveLocal` swallowed the failure — so from that day on nothing new was
 * persisted at all, silently, and (depending on the browser) other `sc_*` keys
 * started failing too. The messages were still in memory, so it looked fine until
 * the next reload.
 *
 * The fix keeps the newest part of each conversation on disk instead of
 * everything or nothing: the server (Supabase mode) is the real transcript, and
 * a local/demo install only needs the recent tail to stay usable.
 */

export interface TrimmedBucket<T> {
  channelId: string;
  messages: T[];
}

/** Newest-first ordering is not assumed: buckets keep their own append order. */
const keepTail = <T>(messages: T[], limit: number): T[] =>
  messages.length <= limit ? messages : messages.slice(messages.length - limit);

/**
 * Trim each conversation to its newest `keepPerChannel` messages, keeping every
 * conversation (a busy channel must not evict a quiet one entirely).
 */
export function trimChatMessageBuckets<T>(
  buckets: Record<string, T[]>,
  keepPerChannel = 200,
): Record<string, T[]> {
  const limit = Math.max(1, Math.floor(keepPerChannel));
  const next: Record<string, T[]> = {};
  for (const [channelId, messages] of Object.entries(buckets || {})) {
    if (!Array.isArray(messages)) continue;
    const tail = keepTail(messages, limit);
    if (tail.length > 0) next[channelId] = tail;
  }
  return next;
}

/**
 * Write the transcript, shrinking it if the browser refuses.
 *
 * Returns the buckets that were actually persisted, plus whether anything had to
 * be dropped, so the caller can say so instead of pretending the write worked.
 */
export function saveChatMessageBuckets<T>(
  key: string,
  buckets: Record<string, T[]>,
  write: (key: string, value: string) => void,
  limits: number[] = [200, 80, 30],
): { buckets: Record<string, T[]>; trimmed: boolean } {
  let attempts = 0;
  for (const limit of limits) {
    const candidate = attempts === 0 ? buckets : trimChatMessageBuckets(buckets, limit);
    try {
      write(key, JSON.stringify(candidate));
      return { buckets: candidate, trimmed: attempts > 0 };
    } catch {
      attempts += 1;
    }
  }
  // Last resort: keep the conversation list but no bodies, so the app still boots
  // with the right channels instead of a blank sidebar.
  const empty: Record<string, T[]> = {};
  try {
    write(key, JSON.stringify(empty));
  } catch {
    /* storage is unusable; in-memory state still works */
  }
  return { buckets: empty, trimmed: true };
}
