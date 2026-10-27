/**
 * Writing a bucket the browser may refuse.
 *
 * `localStorage` is ~5 MB for the whole origin, shared by every `sc_*` key this
 * app writes. Two buckets grow without a natural ceiling — `questions_<uid>`
 * (an installed bank is thousands of rows with options + explanations) and
 * `testAttempts_<uid>` (every attempt carries per-question responses) — and both
 * were written through a `saveLocal` that swallowed the quota error. Once the
 * ceiling is hit, `setItem` throws, the throw is eaten, and from that moment the
 * syllabus ticks, bookmarks, goals and the chat transcript stop being persisted
 * too, silently, while the UI keeps looking fine until the next reload.
 *
 * So the big buckets are written in decreasing shapes and the caller is told
 * which one landed. Dropping the oldest questions is a real loss, but it is a
 * bounded, explainable one — and it is the only way the rest of the account's
 * data still survives.
 */

export interface StorageVariant<T> {
  /** Human label for the log line, e.g. "newest 300 questions". */
  label: string;
  value: T;
}

export interface StorageWriteResult {
  /** The variant that was written, or null when nothing fit. */
  written: string | null;
  /** True when a smaller variant had to be used (or nothing fit). */
  trimmed: boolean;
}

/**
 * Try each variant in order until one is accepted.
 *
 * Order matters: callers pass biggest → smallest. A `write` that does not throw
 * counts as success — the browser is the only judge of the quota, so there is
 * nothing to verify here.
 */
export function writeWithinBudget<T>(
  write: (json: string) => void,
  variants: ReadonlyArray<StorageVariant<T>>,
): StorageWriteResult {
  for (let index = 0; index < variants.length; index += 1) {
    try {
      write(JSON.stringify(variants[index].value));
      return { written: variants[index].label, trimmed: index > 0 };
    } catch {
      /* try the next, smaller shape */
    }
  }
  return { written: null, trimmed: true };
}

/**
 * Variants for a list that grows over time: everything, then the newest N.
 *
 * `keep` is ordered biggest → smallest and de-duplicated, so a list that is
 * already short does not cost repeated writes of the same shape.
 */
export function newestFirstVariants<T>(
  list: T[],
  keep: ReadonlyArray<number>,
): StorageVariant<T[]>[] {
  const items = Array.isArray(list) ? list : [];
  const seen = new Set<number>();
  const variants: StorageVariant<T[]>[] = [
    { label: `all ${items.length}`, value: items },
  ];
  for (const raw of keep) {
    const limit = Math.max(1, Math.floor(raw));
    if (limit >= items.length || seen.has(limit)) continue;
    seen.add(limit);
    variants.push({
      label: `newest ${limit} of ${items.length}`,
      value: items.slice(0, limit),
    });
  }
  return variants;
}
