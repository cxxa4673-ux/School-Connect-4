/**
 * Regression: a freshly uploaded PYQ was visible in the admin panel but never
 * in the student PYQ section, and the console repeated:
 *
 *   [dataService] Upsert to tests rejected: 83 rows would each need their own
 *   request (ON CONFLICT is refused on this table …) — write the changed rows
 *   only. Nothing was sent.
 *
 * Two distinct defects, both pinned here:
 *
 *  1. AppContext re-pushes an ENTIRE collection on every change, so editing one
 *     test resent all 83 rows. `tests` cannot take an ON CONFLICT (column-level
 *     grants), so the row-by-row path refused the oversized batch and NOTHING
 *     synced — forever. Only genuinely changed rows are sent now.
 *
 *  2. Paged reads had no ORDER BY. PostgREST range paging without an order is
 *     undefined, so pages could overlap and the newest rows could be missing —
 *     exactly the rows an admin had just uploaded.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

interface WriteCall {
  table: string;
  op: 'upsert' | 'update' | 'insert';
  payload: Record<string, unknown>[] | Record<string, unknown>;
}

const mock = vi.hoisted(() => ({
  writes: [] as WriteCall[],
  reads: [] as { source: string; order: { col: string; ascending: boolean } | null; range: [number, number] | null }[],
  rows: [] as Record<string, unknown>[],
}));

vi.mock('../config', () => ({ getStorageMode: () => 'supabase' as const }));

vi.mock('../supabase', () => ({
  getSupabase: () => ({
    from: (table: string) => ({
      upsert: (payload: Record<string, unknown>[]) => {
        mock.writes.push({ table, op: 'upsert', payload });
        return Promise.resolve({ data: null, error: null });
      },
      update: (payload: Record<string, unknown>) => {
        const builder: Record<string, unknown> = {};
        builder.eq = () => builder;
        builder.then = (resolve: (v: unknown) => void) => {
          mock.writes.push({ table, op: 'update', payload });
          resolve({ data: null, error: null, count: 1 });
        };
        return builder;
      },
      insert: (payload: Record<string, unknown>) => {
        mock.writes.push({ table, op: 'insert', payload });
        return Promise.resolve({ data: null, error: null });
      },
      select: () => {
        const state = {
          source: table,
          order: null as null | { col: string; ascending: boolean },
          range: null as null | [number, number],
        };
        const builder: Record<string, unknown> = {};
        builder.order = (col: string, opts?: { ascending?: boolean }) => {
          state.order = { col, ascending: opts?.ascending !== false };
          return builder;
        };
        builder.range = (from: number, to: number) => {
          state.range = [from, to];
          return builder;
        };
        builder.is = () => builder;
        builder.eq = () => builder;
        builder.then = (resolve: (v: unknown) => void) => {
          mock.reads.push(state);
          resolve({ data: mock.rows, error: null });
        };
        return builder;
      },
    }),
    auth: { getSession: async () => ({ data: { session: { user: { id: 'u1' } } } }) },
  }),
}));

import {
  __resetNoUpsertProbeForTests,
  __resetUnsupportedColumnsForTests,
  __resetSyncedSignaturesForTests,
  fetchCollection,
  upsertCollectionResult,
} from '../../services/dataService';

const makeTests = (n: number) =>
  Array.from({ length: n }, (_, i) => ({ id: `t${i}`, title: `Paper ${i}` }));

beforeEach(() => {
  mock.writes = [];
  mock.reads = [];
  mock.rows = [];
  __resetNoUpsertProbeForTests();
  __resetUnsupportedColumnsForTests();
  __resetSyncedSignaturesForTests();
});

describe('only changed rows are written', () => {
  it('re-pushing an unchanged collection sends nothing at all', async () => {
    const rows = makeTests(3);
    const first = await upsertCollectionResult('tests', rows);
    expect(first.ok).toBe(true);
    expect(mock.writes.length).toBeGreaterThan(0);

    mock.writes = [];
    const second = await upsertCollectionResult('tests', rows.map((r) => ({ ...r })));
    expect(second.ok).toBe(true);
    expect(mock.writes).toHaveLength(0);
  });

  it('a one-row edit in an 83-row collection is no longer refused', async () => {
    const rows = makeTests(83);
    // Pretend they all came off the server (what hydration does on boot).
    mock.rows = rows;
    await fetchCollection('tests');

    const edited = rows.map((r) => (r.id === 't7' ? { ...r, title: 'Edited paper' } : r));
    const result = await upsertCollectionResult('tests', edited);

    expect(result.ok).toBe(true);
    expect(result.error).toBeUndefined();
    const written = mock.writes.flatMap((c) =>
      Array.isArray(c.payload) ? c.payload : [c.payload]
    );
    expect(written.every((row) => row.id === undefined || row.id === 't7')).toBe(true);
  });
});

describe('paged reads are deterministic', () => {
  it('orders every page by the row key so no row can be skipped', async () => {
    mock.rows = makeTests(2);
    await fetchCollection('tests');
    expect(mock.reads).toHaveLength(1);
    expect(mock.reads[0].order).toEqual({ col: 'id', ascending: true });
    expect(mock.reads[0].range).toEqual([0, 999]);
  });
});
