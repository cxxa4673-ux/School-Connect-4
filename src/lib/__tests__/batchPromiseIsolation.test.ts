/**
 * batchPromiseIsolation — one failing item in a Promise.all batch must not take
 * the other items (and the loading flag) down with it.
 *
 * The live case:
 *   • the chat unread counter had the same shape, and worse: the failed channel
 *     stayed in the "already counted" set, so its badge never refreshed again
 *     for that session.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const read = (p: string) => readFileSync(resolve(process.cwd(), p), 'utf8');

describe('Promise.all batches', () => {
  it('an unread count that fails is retried instead of being marked done', () => {
    const src = read('src/context/AppContext.tsx');
    const start = src.indexOf('const count = await countUnreadSince(');
    expect(start).toBeGreaterThan(-1);
    const body = src.slice(start, start + 900);
    expect(body).toMatch(/catch \{/);
    expect(body).toMatch(/counted\.delete\(String\(channel\.id\)\)/);
  });
});
