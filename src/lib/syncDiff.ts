/**
 * "Sirf jo badla hai wahi bhejo" — the changed-rows filter for write-through.
 *
 * Why this exists: `questions` and `tests` cannot be written with
 * `ON CONFLICT` (see `UPSERT_BLOCKED_TABLES` in dataService — migration 043
 * took the `questions` jsonb away from the client, so the read that
 * `ON CONFLICT DO UPDATE` performs is refused). Those tables are therefore
 * written one row per request, and that path refuses any batch larger than
 * `ROW_BY_ROW_MAX_ROWS` (50) with "…write the changed rows only. Nothing was
 * sent."
 *
 * The write-through effects, however, passed the WHOLE in-memory collection on
 * every change. So the moment a teacher's bank grew past 50 questions — which
 * is the first bulk upload — every later save was refused in full and their
 * questions stopped reaching Supabase entirely: perfect on their own device,
 * invisible everywhere else, with only a sync banner to show for it.
 *
 * Keeping a fingerprint of what was last accepted turns that same effect into
 * a one-or-two-row write, which the row-by-row path handles happily.
 */

export type SyncFingerprint = Map<string, string>;

/** Stable stringify — key order must not make an unchanged row look changed. */
function fingerprintOf(row: Record<string, unknown>): string {
  const keys = Object.keys(row).sort();
  const parts: string[] = [];
  for (const k of keys) {
    const v = (row as Record<string, unknown>)[k];
    parts.push(`${k}:${v === undefined ? '' : JSON.stringify(v)}`);
  }
  return parts.join('|');
}

export interface ChangedRows<RowType> {
  /** Rows to send: new ones plus the ones whose content actually differs. */
  changed: RowType[];
  /** Fingerprint to remember once the write is accepted. */
  next: SyncFingerprint;
}

/**
 * @param rows      the full collection as it is in memory
 * @param previous  fingerprint of the last ACCEPTED write (empty on first run)
 * @param idOf      row identity (defaults to `row.id`)
 *
 * A deleted row is not returned (there is nothing to write for it) but it does
 * leave `next`, so re-adding the same row later counts as a change again.
 */
export function changedRows<RowType extends Record<string, unknown>>(
  rows: RowType[],
  previous: SyncFingerprint,
  idOf: (row: RowType) => string = (row) => String(row.id ?? '')
): ChangedRows<RowType> {
  const next: SyncFingerprint = new Map();
  const changed: RowType[] = [];

  for (const row of rows) {
    const id = idOf(row);
    if (!id) continue; // a row with no identity cannot be written or tracked
    const print = fingerprintOf(row);
    next.set(id, print);
    if (previous.get(id) !== print) changed.push(row);
  }

  return { changed, next };
}

/**
 * First run has no fingerprint, so EVERYTHING looks changed — which is exactly
 * the oversized batch we are trying to avoid. On a cold start the rows in
 * memory came from the backend a moment ago, so treat them as already synced
 * and only write what the user changes afterwards.
 */
export function seedFingerprint<RowType extends Record<string, unknown>>(
  rows: RowType[],
  idOf: (row: RowType) => string = (row) => String(row.id ?? '')
): SyncFingerprint {
  return changedRows(rows, new Map(), idOf).next;
}

/**
 * Same idea as `seedFingerprint`, but for rows that arrive from the backend
 * LATER — a staff member installing a question bank, or the re-hydration that
 * follows a sync retry. Those rows are already in the database; treating them
 * as local edits would push a whole bank straight back at the server (and the
 * row-by-row path refuses anything over 50 rows, so the push fails as a
 * block). Everything already tracked is kept, so genuine local edits made
 * before the hydration are still pending.
 */
export function mergeFingerprint<RowType extends Record<string, unknown>>(
  previous: SyncFingerprint,
  rows: RowType[],
  idOf: (row: RowType) => string = (row) => String(row.id ?? '')
): SyncFingerprint {
  const merged = new Map(previous);
  seedFingerprint(rows, idOf).forEach((print, id) => merged.set(id, print));
  return merged;
}
