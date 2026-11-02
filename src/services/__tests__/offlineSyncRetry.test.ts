/**
 * @vitest-environment jsdom
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * `offlineSync.retry()` ran the action but never wrote the outcome back to the
 * queue. A retry that SUCCEEDED left the action in the queue, so the pending
 * badge never cleared and the next pass re-sent the very same row — which the
 * database rejects on the primary key, turning a delivered message into a
 * "failed after 5 attempts" warning. A retry that FAILED left `attempts = 0`
 * in memory only, which also disabled the exponential backoff.
 */
const store = vi.hoisted(() => ({
  rows: new Map<string, Record<string, unknown>>(),
  inserts: [] as unknown[],
  insertOk: true,
  insertError: null as null | { code?: string; message?: string },
}));

vi.mock('../../lib/storage', () => ({
  STORES: { DRAFTS: 'drafts' },
  storage: {
    getAll: async () => [...store.rows.values()],
    put: async (_s: string, row: Record<string, unknown>) => {
      store.rows.set(String(row.id), row);
    },
    del: async (_s: string, id: string) => {
      store.rows.delete(id);
    },
  },
}));

vi.mock('../../lib/supabase', () => ({
  getSupabase: () => ({
    from: () => ({
      insert: async (payload: unknown) => {
        store.inserts.push(payload);
        if (!store.insertOk) return { error: store.insertError || { message: 'offline' } };
        return { error: null };
      },
    }),
  }),
}));

import { offlineSync, isDuplicateRowError } from '../offlineSync';

const queued = (id: string) => ({
  id,
  type: 'sync-action',
  userId: 'system',
  data: { id, type: 'send-message', data: { id: 'msg_1', text: 'hi' }, timestamp: 1, attempts: 3, lastAttempt: 1 },
  createdAt: 1,
  updatedAt: 1,
});

beforeEach(() => {
  store.rows = new Map([['act_1', queued('act_1')]]);
  store.inserts = [];
  store.insertOk = true;
  store.insertError = null;
});

describe('offlineSync.retry', () => {
  it('removes the action once it finally goes through', async () => {
    const ok = await offlineSync.retry('act_1');

    expect(ok).toBe(true);
    expect(store.inserts).toHaveLength(1);
    // The important part: it is gone from the queue, so nothing re-sends it.
    expect((await offlineSync.getQueue()).map((a) => a.id)).toEqual([]);
    expect((await offlineSync.getStatus()).queueLength).toBe(0);
  });

  it('keeps a failed retry queued, counted as one attempt (backoff stays on)', async () => {
    store.insertOk = false;

    const ok = await offlineSync.retry('act_1');

    expect(ok).toBe(false);
    const queue = await offlineSync.getQueue();
    expect(queue).toHaveLength(1);
    expect(queue[0].attempts).toBe(1);
    expect(queue[0].lastAttempt).toBeGreaterThan(0);
  });

  it('answers false for an action that is no longer queued', async () => {
    expect(await offlineSync.retry('nope')).toBe(false);
    expect(store.inserts).toHaveLength(0);
  });
});

describe('a row that already exists is not a lost write', () => {
  it('recognises a unique violation by code or message', () => {
    expect(isDuplicateRowError({ code: '23505', message: 'duplicate key value' })).toBe(true);
    expect(isDuplicateRowError({ message: 'duplicate key value violates unique constraint' })).toBe(true);
    expect(isDuplicateRowError({ code: '23503', message: 'foreign key violation' })).toBe(false);
    expect(isDuplicateRowError(null)).toBe(false);
    expect(isDuplicateRowError('boom')).toBe(false);
  });

  it('clears the queued message instead of warning after five "failures"', async () => {
    // The live path (or another tab) delivered this row first. The old code saw
    // the primary-key rejection as a failure, retried it five times and then told
    // the user their message had not been saved — while it was in the chat.
    store.insertOk = false;
    store.insertError = { code: '23505', message: 'duplicate key value violates unique constraint' };

    const ok = await offlineSync.retry('act_1');

    expect(ok).toBe(true);
    expect(await offlineSync.getQueue()).toHaveLength(0);
  });

  it('still keeps a genuine failure queued', async () => {
    store.insertOk = false;
    store.insertError = { code: '08006', message: 'connection failure' };

    expect(await offlineSync.retry('act_1')).toBe(false);
    expect(await offlineSync.getQueue()).toHaveLength(1);
  });
});
