/**
 * The changed-rows filter behind the `questions` / `tests` write-through.
 *
 * The bug it fixes: those two tables are written one row per request, and that
 * path refuses any batch over 50 rows. The effects handed it the whole
 * collection, so a teacher whose bank passed 50 questions had EVERY later save
 * refused in full — their uploads stayed on one device with nothing but a sync
 * banner to show for it.
 */
import { describe, expect, it } from 'vitest';
import { changedRows, mergeFingerprint, seedFingerprint } from '../syncDiff';

const q = (id: string, text: string, extra: Record<string, unknown> = {}) => ({
  id,
  questionText: text,
  options: ['a', 'b'],
  ...extra,
});

describe('changedRows', () => {
  it('sends nothing when nothing changed, however large the bank is', () => {
    const bank = Array.from({ length: 500 }, (_, i) => q(`q${i}`, `Question ${i}`));
    const seeded = seedFingerprint(bank);

    const { changed } = changedRows(bank, seeded);

    expect(changed).toEqual([]);
  });

  it('sends only the edited row out of a 500-question bank', () => {
    const bank = Array.from({ length: 500 }, (_, i) => q(`q${i}`, `Question ${i}`));
    const seeded = seedFingerprint(bank);
    const edited = bank.map((row) => (row.id === 'q300' ? { ...row, questionText: 'corrected' } : row));

    const { changed } = changedRows(edited, seeded);

    // One request, not 500 — this is the whole point.
    expect(changed).toHaveLength(1);
    expect(changed[0].id).toBe('q300');
  });

  it('sends a freshly imported batch, and only that batch', () => {
    const existing = Array.from({ length: 60 }, (_, i) => q(`old${i}`, `Old ${i}`));
    const seeded = seedFingerprint(existing);
    const imported = [...Array.from({ length: 3 }, (_, i) => q(`new${i}`, `New ${i}`)), ...existing];

    const { changed } = changedRows(imported, seeded);

    expect(changed.map((r) => r.id)).toEqual(['new0', 'new1', 'new2']);
  });

  it('does not mistake key order for a change', () => {
    const before = [{ id: 'q1', a: 1, b: 2 }];
    const after = [{ b: 2, id: 'q1', a: 1 }];

    expect(changedRows(after, seedFingerprint(before)).changed).toEqual([]);
  });

  it('notices a deep change inside options or tags', () => {
    const before = [q('q1', 'Text', { tags: ['PYQ'] })];
    const seeded = seedFingerprint(before);

    expect(changedRows([q('q1', 'Text', { tags: ['PYQ', 'Figure-based'] })], seeded).changed).toHaveLength(1);
    expect(changedRows([{ ...q('q1', 'Text', { tags: ['PYQ'] }), options: ['a', 'c'] }], seeded).changed).toHaveLength(1);
  });

  it('re-sends a row that comes back after being removed', () => {
    const row = q('q1', 'Text');
    const seeded = seedFingerprint([row]);

    const afterDelete = changedRows([], seeded);
    expect(afterDelete.changed).toEqual([]);
    expect(afterDelete.next.size).toBe(0);

    expect(changedRows([row], afterDelete.next).changed).toHaveLength(1);
  });

  it('ignores rows with no id instead of trying to write them', () => {
    const { changed, next } = changedRows([{ id: '', questionText: 'orphan' }], new Map());

    expect(changed).toEqual([]);
    expect(next.size).toBe(0);
  });

  /**
   * A cold start must not re-upload the bank it just downloaded: on the first
   * pass everything is "new" against an empty fingerprint, which is exactly
   * the oversized batch the row-by-row path refuses.
   */
  it('seedFingerprint treats what is already loaded as synced', () => {
    const bank = Array.from({ length: 80 }, (_, i) => q(`q${i}`, `Question ${i}`));

    expect(changedRows(bank, seedFingerprint(bank)).changed).toEqual([]);
    expect(changedRows(bank, new Map()).changed).toHaveLength(80);
  });
});

describe('mergeFingerprint', () => {
  const q = (id: string, text: string) => ({ id, questionText: text });

  /**
   * Installing a question bank writes 370 rows server-side and then
   * re-hydrates. Those rows must not come back out as "local changes".
   */
  it('treats a bank that arrived from the backend as already synced', () => {
    const mine = [q('mine1', 'My question')];
    let print = seedFingerprint(mine);

    const installed = Array.from({ length: 370 }, (_, i) => q(`bank${i}`, `Bank ${i}`));
    print = mergeFingerprint(print, installed);

    expect(changedRows([...mine, ...installed], print).changed).toEqual([]);
  });

  it('keeps a local edit that was still pending when the hydration landed', () => {
    const original = [q('q1', 'Original')];
    const print = seedFingerprint(original);
    const edited = [q('q1', 'Edited locally')];

    // Hydration brings unrelated rows; the pending edit must survive it.
    const merged = mergeFingerprint(print, [q('bank1', 'Bank row')]);

    expect(changedRows([...edited, q('bank1', 'Bank row')], merged).changed).toEqual([q('q1', 'Edited locally')]);
  });

  it('accepts the backend copy as the new truth when it differs', () => {
    const print = seedFingerprint([q('q1', 'Stale local copy')]);
    const fromBackend = [q('q1', 'Server copy')];

    expect(changedRows(fromBackend, mergeFingerprint(print, fromBackend)).changed).toEqual([]);
  });
});
