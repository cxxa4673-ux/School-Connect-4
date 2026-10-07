/**
 * Soft-delete filter vs. read views.
 *
 * Regression test for the banner users saw:
 *
 *     Sync issue: questions — column questions_safe.deleted_at does not exist
 *
 * `fetchCollection('questions')` reads the `questions_safe` view (migration
 * 004/016 restricts SELECT on the `questions` table, so the client reads the
 * view) but — because `questions` is in SOFT_DELETE_TABLES — also appended
 * `deleted_at IS NULL`. A view that does not expose that column makes Postgres
 * reject the ENTIRE request, so the question bank came back empty and the sync
 * banner stayed pinned forever.
 *
 * These cases pin the three behaviours the fix has to keep:
 *   1. a missing-column error is retried WITHOUT the filter, so rows still load
 *      and the collection error is cleared (banner goes away);
 *   2. the caller's own filters survive the retry;
 *   3. real tables (`tests`, …) still filter soft-deleted rows.
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  client: null as unknown,
  calls: [] as Array<{
    source: string;
    columns: string;
    filters: Array<{ op: string; col: string; value: unknown }>;
    range: [number, number] | null;
    order?: { col: string; ascending: boolean };
  }>,
  rows: [] as Record<string, unknown>[],
  missingColumnSources: [] as string[],
  /** Default is PostgREST's wording (what the browser banner showed). */
  errorText: 'column questions_safe.deleted_at does not exist',
}));

vi.mock('../../lib/config', () => ({
  getStorageMode: () => 'supabase' as const,
}));

vi.mock('../../lib/supabase', () => ({
  getSupabase: () => mocks.client,
}));

import {
  fetchCollection,
  fetchQuestionsByTest,
  fetchQuestionsSafe,
  isMissingColumnError,
  getCollectionError,
  clearAllCollectionErrors,
  __resetSoftDeleteProbeForTests,
} from '../../services/dataService';

/** A thenable query builder, the way supabase-js chains .select().is().eq(). */
function makeBuilder(
  state: (typeof mocks.calls)[number],
): Record<string, (...args: any[]) => unknown> {
  const builder: Record<string, (...args: any[]) => unknown> = {};
  builder.order = (col: string, opts?: Record<string, unknown>) => {
    state.order = { col, ascending: opts?.ascending !== false };
    return builder;
  };
  builder.range = (from: number, to: number) => {
    state.range = [from, to];
    return builder;
  };
  builder.is = (col: string, value: unknown) => {
    state.filters.push({ op: 'is', col, value });
    return builder;
  };
  builder.eq = (col: string, value: unknown) => {
    state.filters.push({ op: 'eq', col, value });
    return builder;
  };
  builder.then = (resolve: (v: unknown) => void) => {
    mocks.calls.push(state);
    const wantsDeletedAt = state.filters.some((f) => f.op === 'is' && f.col === 'deleted_at');
    if (wantsDeletedAt && mocks.missingColumnSources.includes(state.source)) {
      // Exactly what PostgREST reports today for the un-migrated view.
      resolve({
        data: null,
        error: { message: mocks.errorText },
      });
      return;
    }
    resolve({ data: mocks.rows, error: null });
  };
  return builder;
}

function installClient() {
  mocks.client = {
    from: (source: string) => ({
      select: (columns: string) =>
        makeBuilder({ source, columns, filters: [], range: null }),
    }),
  };
}

const deletedAtFilters = (i: number) =>
  mocks.calls[i].filters.filter((f) => f.col === 'deleted_at');

beforeEach(() => {
  mocks.calls = [];
  mocks.rows = [
    {
      id: 'q1',
      test_id: 't1',
      subject: 'Physics',
      question_text: 'Ray optics Q1',
      question_type: 'mcq',
      options: ['a', 'b', 'c', 'd'],
      difficulty: 'Medium',
      deleted_at: null,
    },
  ];
  mocks.missingColumnSources = [];
  mocks.errorText = 'column questions_safe.deleted_at does not exist';
  __resetSoftDeleteProbeForTests();
  clearAllCollectionErrors();
  installClient();
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});

describe('fetchCollection — soft-delete filter against read views', () => {
  it('retries without deleted_at when the read view lacks the column', async () => {
    mocks.missingColumnSources = ['questions_safe'];

    const rows = await fetchCollection('questions');

    // Reads go through the safe view, not the restricted base table.
    expect(mocks.calls[0].source).toBe('questions_safe');
    // First attempt still asks for deleted_at …
    expect(deletedAtFilters(0)).toHaveLength(1);
    // … and the retry drops it instead of returning [].
    expect(mocks.calls).toHaveLength(2);
    expect(deletedAtFilters(1)).toHaveLength(0);
    expect(rows).toHaveLength(1);
    expect((rows[0] as any).questionText).toBe('Ray optics Q1');
    expect((rows[0] as any).testId).toBe('t1');
  });

  it('clears the sync-banner error once the retry succeeds', async () => {
    mocks.missingColumnSources = ['questions_safe'];

    await fetchCollection('questions');

    expect(getCollectionError('questions')).toBeNull();
  });

  it('keeps the caller filter across the retry (fetchQuestionsByTest)', async () => {
    mocks.missingColumnSources = ['questions_safe'];

    const rows = await fetchQuestionsByTest('t1');

    const testIdFilter = mocks.calls[1].filters.find((f) => f.col === 'test_id');
    expect(testIdFilter).toEqual({ op: 'eq', col: 'test_id', value: 't1' });
    expect(rows).toHaveLength(1);
  });

  it('loads a complete NEET-only filter directory through the keyless view', async () => {
    const rows = await fetchQuestionsSafe('NEET UG');
    expect(mocks.calls[0].source).toBe('questions_safe');
    expect(mocks.calls[0].filters).toContainEqual({ op: 'eq', col: 'exam_type', value: 'NEET UG' });
    expect(rows).toHaveLength(1);
    expect(rows[0]).not.toHaveProperty('correctOptionIndex');
    expect(rows[0]).not.toHaveProperty('explanation');
  });

  it('remembers the probe — the next read does not send deleted_at at all', async () => {
    mocks.missingColumnSources = ['questions_safe'];

    await fetchCollection('questions');
    expect(mocks.calls).toHaveLength(2);

    mocks.calls = [];
    await fetchCollection('questions');

    expect(mocks.calls).toHaveLength(1);
    expect(deletedAtFilters(0)).toHaveLength(0);
  });

  it('still filters soft-deleted rows on tables that really have the column', async () => {
    await fetchCollection('tests');

    expect(mocks.calls).toHaveLength(1);
    // Migration 043 moved the client's read to `tests_readable` (same row, no
    // `questions` column, so a scheduled paper cannot be read early) — the
    // view still exposes `deleted_at`, so the soft-delete filter must survive
    // the move.
    expect(mocks.calls[0].source).toBe('tests_readable');
    expect(deletedAtFilters(0)).toEqual([{ op: 'is', col: 'deleted_at', value: null }]);
  });

  it('does not filter deleted_at on collections without soft delete', async () => {
    await fetchCollection('dailyGoals');

    expect(mocks.calls).toHaveLength(1);
    expect(deletedAtFilters(0)).toHaveLength(0);
  });

  it('also recovers from raw Postgres wording (no relation prefix)', async () => {
    // Captured from a live Postgres run of migration 019's reproduction.
    mocks.missingColumnSources = ['questions_safe'];
    mocks.errorText = 'column "deleted_at" does not exist';

    const rows = await fetchCollection('questions');

    expect(mocks.calls).toHaveLength(2);
    expect(rows).toHaveLength(1);
    expect(getCollectionError('questions')).toBeNull();
  });

  it('detects both server wordings and ignores unrelated errors', () => {
    expect(isMissingColumnError('column questions_safe.deleted_at does not exist', 'deleted_at')).toBe(true);
    expect(isMissingColumnError('column "deleted_at" does not exist', 'deleted_at')).toBe(true);
    expect(isMissingColumnError('permission denied for table questions_safe', 'deleted_at')).toBe(false);
    expect(isMissingColumnError('relation "questions_safe" does not exist', 'deleted_at')).toBe(false);
  });

  it('keeps reporting genuine failures instead of masking them', async () => {
    mocks.client = {
      from: () => ({
        select: () => ({
          order: () => ({
          range: () => ({
            is: () => ({
              then: (resolve: (v: unknown) => void) =>
                resolve({ data: null, error: { message: 'permission denied for table tests' } }),
            }),
          }),
          }),
        }),
      }),
    };

    const rows = await fetchCollection('tests');

    expect(rows).toEqual([]);
    expect(getCollectionError('tests')?.message).toBe('permission denied for table tests');
  });
});
