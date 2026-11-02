/**
 * chatHistoryWindow — the "recent messages" reader must return the NEWEST
 * messages, not the first page the channel ever had.
 *
 * `fetchRecentChannelMessages` asked PostgREST for
 * `.order('timestamp', ascending: true).limit(200)`, i.e. the OLDEST 200 rows.
 * Opening a channel with more than 200 messages therefore showed the beginning
 * of the conversation forever, and the background catch-up poll re-fetched that
 * same window — so anything missed while the tab was closed never appeared.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const source = readFileSync(
  resolve(process.cwd(), 'src/services/dataService.ts'),
  'utf8',
);

describe('fetchRecentChannelMessages', () => {
  const start = source.indexOf('export async function fetchRecentChannelMessages');
  const body = source.slice(start, start + 2600);

  it('reads from the tail of the conversation', () => {
    expect(body).toMatch(/\.order\('timestamp', \{ ascending: false \}\)/);
    expect(body).toMatch(/\.limit\(limit\)/);
  });

  it('hands the caller a chronological thread', () => {
    expect(body).toMatch(/\.reverse\(\)/);
    // The reverse must happen after mapping, so it is the returned array order.
    expect(body.indexOf('.reverse()')).toBeGreaterThan(body.indexOf('toDisplayClock'));
  });
});
