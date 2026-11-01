/**
 * batchPromiseIsolation — one failing item in a Promise.all batch must not take
 * the other items (and the loading flag) down with it.
 *
 * Two live cases:
 *   • the mind-map list resolved every file URL with `Promise.all`; one throw
 *     skipped `setResolving(false)`, leaving the list on its spinner forever.
 *   • the chat unread counter had the same shape, and worse: the failed channel
 *     stayed in the "already counted" set, so its badge never refreshed again
 *     for that session.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const read = (p: string) => readFileSync(resolve(process.cwd(), p), 'utf8');

describe('Promise.all batches', () => {
  it('mind maps resolve each link independently and always stop loading', () => {
    const src = read('src/components/mindmap/MindMapView.tsx');
    const start = src.indexOf('shownMaps.map(async');
    expect(start).toBeGreaterThan(-1);
    const body = src.slice(start, start + 500);
    expect(body).toMatch(/catch \{/);
    expect(src.slice(start, start + 900)).toMatch(/finally \{/);
  });

  it('an unread count that fails is retried instead of being marked done', () => {
    const src = read('src/context/AppContext.tsx');
    const start = src.indexOf('const count = await countUnreadSince(');
    expect(start).toBeGreaterThan(-1);
    const body = src.slice(start, start + 900);
    expect(body).toMatch(/catch \{/);
    expect(body).toMatch(/counted\.delete\(String\(channel\.id\)\)/);
  });
});
