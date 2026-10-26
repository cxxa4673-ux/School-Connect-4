import { beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * Cache metadata lives in its own store (`cacheMeta`, keyed `meta_<store>_<key>`)
 * and nothing but `invalidate()` ever deleted one. `clearAll()` cleared the data
 * store and left every metadata row behind, so a browser that cleared its cache
 * kept one orphan row per key forever — growing on every refresh, and read by
 * nothing. The quota auto-cleanup had the same leak: it deleted the entry it
 * evicted but not the row describing it.
 */
const db = vi.hoisted(() => ({
  rows: new Map<string, Map<string, Record<string, unknown>>>(),
  quota: 0,
}));

const table = (store: string) => {
  if (!db.rows.has(store)) db.rows.set(store, new Map());
  return db.rows.get(store) as Map<string, Record<string, unknown>>;
};

vi.mock('../storage', () => ({
  STORES: {
    QUESTIONS: 'questions',
    TESTS: 'tests',
    PROGRESS: 'progress',
    CACHE_META: 'cacheMeta',
  },
  get: async (store: string, key: string) => table(store).get(key) ?? null,
  put: async (store: string, data: { id?: string; key?: string }) => {
    table(store).set(String(data.id ?? data.key), data);
    return true;
  },
  getStorageInfo: async () => (db.quota ? { quota: db.quota } : null),
  storage: {
    getAll: async (store: string) => [...table(store).values()],
    del: async (store: string, key: string) => {
      table(store).delete(key);
    },
    clear: async (store: string) => {
      table(store).clear();
    },
  },
}));

import { CacheManager } from '../cacheManager';

beforeEach(() => {
  db.rows = new Map();
  db.quota = 0;
});

describe('CacheManager metadata', () => {
  it('clearAll() drops the metadata rows too, not just the data', async () => {
    const cache = new CacheManager('tests' as never, 60_000);
    await cache.set('paper_1', { id: 'paper_1' });
    await cache.set('paper_2', { id: 'paper_2' });

    expect(table('cacheMeta').size).toBe(2);

    await cache.clearAll();

    expect(table('tests').size).toBe(0);
    expect([...table('cacheMeta').keys()]).toEqual([]);
  });

  it('leaves the metadata of OTHER caches alone', async () => {
    const tests = new CacheManager('tests' as never, 60_000);
    const questions = new CacheManager('questions' as never, 60_000);
    await tests.set('paper_1', { id: 'paper_1' });
    await questions.set('q_1', { id: 'q_1' });

    await tests.clearAll();

    expect([...table('cacheMeta').keys()]).toEqual(['meta_questions_q_1']);
  });

  it('auto-cleanup evicts the evicted entry metadata with it', async () => {
    // A quota small enough that the second entry pushes usage past the 90%
    // cleanup threshold.
    db.quota = 200;
    const cache = new CacheManager('tests' as never, 60_000);
    await cache.set('old', { blob: 'x'.repeat(120) });
    const before = [...table('cacheMeta').keys()];
    expect(before).toEqual(['meta_tests_old']);

    await cache.set('new', { blob: 'y'.repeat(120) });

    // The old entry was evicted, so it must not leave a metadata row behind.
    expect(table('tests').has('old')).toBe(false);
    expect(table('cacheMeta').has('meta_tests_old')).toBe(false);
  });
});
