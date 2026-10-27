/**
 * The server-side unread count has to name a column that EXISTS.
 *
 * `countUnreadSince()` asks PostgREST for `chat_messages` rows newer than my
 * marker. It used to filter on `created_at`, a column this schema never had
 * (`chat_messages` stores the send time in `timestamp`). PostgREST answers such
 * a query with `42703 column chat_messages.created_at does not exist`, the
 * helper swallows the error and returns `null` — so the exact badge never
 * arrived and a device signing in for the first time showed 0 unread while
 * messages were waiting. This test pins the filter to the real column.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const calls: Array<{ column: string; value: string }> = [];

const builder = {
  select: () => builder,
  eq: () => builder,
  neq: () => builder,
  gt: (column: string, value: string) => {
    calls.push({ column, value });
    return builder;
  },
  // A PostgREST builder is awaited directly.
  then: (resolve: (value: unknown) => unknown) =>
    Promise.resolve({ count: 4, error: null }).then(resolve),
};

vi.mock('../../lib/config', () => ({ getStorageMode: () => 'supabase' }));
vi.mock('../../lib/supabase', () => ({
  getSupabase: () => ({ from: () => builder }),
}));

const { countUnreadSince } = await import('../chatReadService');

describe('unread count query', () => {
  beforeEach(() => {
    calls.length = 0;
  });

  it('filters on chat_messages.timestamp, the column the schema really has', async () => {
    const count = await countUnreadSince('c1', '2026-10-27T10:00:00.000Z', 'me');
    expect(count).toBe(4);
    expect(calls.map((c) => c.column)).toEqual(['timestamp']);
    expect(calls[0].value).toBe('2026-10-27T10:00:00.000Z');
  });

  it('never asks for a column outside the schema', async () => {
    await countUnreadSince('c1', '2026-10-27T10:00:00.000Z', 'me');
    expect(calls.some((c) => c.column === 'created_at')).toBe(false);
  });

  it('skips the time filter when the marker is not a date', async () => {
    await countUnreadSince('c1', 'not-a-date', 'me');
    expect(calls).toHaveLength(0);
  });
});
