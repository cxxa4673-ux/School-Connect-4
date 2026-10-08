/**
 * Retired platform content.
 *
 * The bundled "NEET UG Practice – NCERT sets" bank (School-Connect's own 80
 * questions plus the 64 neet-cbt sample questions) was installed as if it were
 * NEET PYQ. Its two papers carried year 2026 and the labels "School-Connect
 * Practice Set 1" / "Community Sample Set", so the PYQ Explorer showed a fake
 * "2026 · 2 papers" section. The bank is removed from the repo. Copies that an
 * earlier install already wrote (Supabase rows, or a device's local cache) are
 * hidden by this guard and soft-deleted by migration 20261008090000.
 *
 * Only the retired rows themselves are matched. Attempts, bookmarks and other
 * records that merely reference a retired test are never dropped, because they
 * are the student's own history.
 */

/** Test ids of the retired practice papers. */
export const RETIRED_NEET_PRACTICE_TEST_IDS: ReadonlySet<string> = new Set([
  'neet-practice-sc-set-1',
  'neet-practice-community-sample',
]);

/** Question ids of the retired practice bank: `neet-sc-*` and `neet-cbt-*`. */
const RETIRED_NEET_PRACTICE_QUESTION_ID = /^neet-(?:sc|cbt)-/;

/** Shift/set labels the retired practice questions were stored under. */
const RETIRED_NEET_PRACTICE_LABELS: ReadonlySet<string> = new Set([
  'School-Connect Practice Set 1',
  'Community Sample Set',
]);

/**
 * True when the row IS a retired NEET practice paper or question. Accepts a
 * Test, a Question, or a PYQ stub (id + tags only).
 */
export function isRetiredNeetPracticeRecord(row: unknown): boolean {
  if (!row || typeof row !== 'object') return false;
  const record = row as { id?: unknown; examType?: unknown; shiftOrSet?: unknown };
  if (typeof record.id !== 'string') return false;
  if (RETIRED_NEET_PRACTICE_TEST_IDS.has(record.id)) return true;
  if (RETIRED_NEET_PRACTICE_QUESTION_ID.test(record.id)) return true;
  return (
    record.examType === 'NEET UG' &&
    typeof record.shiftOrSet === 'string' &&
    RETIRED_NEET_PRACTICE_LABELS.has(record.shiftOrSet)
  );
}

/** Drop retired practice rows. Non-retired rows are returned untouched. */
export function dropRetiredRecords<T>(rows: readonly T[] | null | undefined): T[] {
  if (!Array.isArray(rows) || rows.length === 0) return [];
  return rows.filter((row) => !isRetiredNeetPracticeRecord(row));
}
