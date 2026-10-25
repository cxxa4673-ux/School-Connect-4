/**
 * @vitest-environment jsdom
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * `processQueue()` reads the queue ONCE, at the top of a pass, and `queue()`
 * only asked for a pass when nothing was running. So an action queued while a
 * pass was in flight (a slow insert is enough — a message sent while the queue
 * is draining) was never seen by that pass and nothing asked for another one:
 * the row sat in IndexedDB until some unrelated `online` flap or a later queue
 * write happened to poke the service. The user saw a message "sending" that had
 * in fact stopped.
 */
const store = vi.hoisted(() => ({
  rows: new Map<string, Record<string, unknown>>(),
  inserts: [] as Record<string, unknown>[],
  /** Lets the test hold the FIRST insert open while a second action is queued. */
  gate: null as { wait: Promise<void>; release: () => void } | null,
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
      insert: async (payload: Record<string, unknown>) => {
        store.inserts.push(payload);
        if (store.inserts.length === 1 && store.gate) await store.gate.wait;
        return { error: null };
      },
    }),
  }),
}));

import { offlineSync } from '../offlineSync';

const action = (id: string) => ({
  type: 'send-message',
  data: { id, text: `hello ${id}` },
});

beforeEach(async () => {
  store.rows = new Map();
  store.inserts = [];
  let release = () => {};
  const wait = new Promise<void>((resolve) => {
    release = resolve;
  });
  store.gate = { wait, release };
});

describe('offlineSync — an action queued during a pass is not stranded', () => {
  it('drains an action queued while the first insert is still in flight', async () => {
    const first = offlineSync.queue(action('msg_1'));
    // Wait until the first insert is actually running (held open by the gate).
    await vi.waitFor(() => expect(store.inserts).toHaveLength(1));

    // The pass is mid-flight; this queue write used to be dropped on the floor.
    const second = offlineSync.queue(action('msg_2'));
    await second;

    store.gate?.release();
    await first;

    await vi.waitFor(() => {
      expect(store.inserts.map((row) => row.id)).toEqual(['msg_1', 'msg_2']);
    });

    // Both delivered → both gone from the queue.
    await vi.waitFor(async () => {
      expect(await offlineSync.getQueue()).toEqual([]);
    });
    expect((await offlineSync.getStatus()).queueLength).toBe(0);
  });
});
