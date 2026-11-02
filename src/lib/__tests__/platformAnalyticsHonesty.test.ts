/**
 * platformAnalyticsHonesty — the admin analytics endpoints must not describe an
 * arbitrary slice of a table as if it were the whole table.
 *
 * PostgREST returns at most 1000 rows for a plain SELECT. `/analytics` read the
 * three attempt aggregates straight off `db.from('test_attempts').select(…)`,
 * so "Top tests" and the activity buckets were computed from the FIRST ~1000
 * attempts (double-paged results also have no stable order, so "first" is not
 * even the oldest). The response now states how many rows the scan covered and
 * whether that is all of them, and the console prints it.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const read = (p: string) => readFileSync(resolve(process.cwd(), p), 'utf8');

describe('platform analytics', () => {
  const server = read('src/server/platformContent.ts');
  const ui = read('src/components/admin/AdminAnalyticsPanel.tsx');
  const service = read('src/services/platformContentService.ts');

  it('pages the attempt scan instead of trusting a single capped select', () => {
    expect(server).toMatch(/readAttempts/);
    expect(server).toMatch(/\.range\(offset, offset \+ ATTEMPT_PAGE - 1\)/);
    expect(server).toMatch(/ATTEMPT_SCAN_CAP/);
  });

  it('reports how much of the table the aggregates describe', () => {
    expect(server).toMatch(/attemptsScanned/);
    expect(server).toMatch(/attemptsTruncated/);
    expect(service).toMatch(/attemptsScanned: number/);
    expect(service).toMatch(/attemptsTruncated: boolean/);
  });

  it('the console says so on screen rather than printing a bare number', () => {
    expect(ui).toMatch(/attemptsTruncated &&/);
    expect(ui).toMatch(/attemptsScanned\.toLocaleString\(\)/);
  });

  it('the downloads total is summed across pages, not one capped response', () => {
    expect(server).toMatch(/marketplace_items'\)\s*\n?\s*\.select\('downloads'\)\s*\n?\s*\.range\(offset, offset \+ 999\)/);
  });

  it('"no attempts yet" is derived from students, not from attempt rows', () => {
    // A bucket counted from users who by definition have attempts can only ever
    // be 0 — the tile said "0 students have no attempts" forever.
    expect(server).toMatch(/students - Object\.keys\(perUser\)\.length/);
    expect(server).toMatch(/bucket\.zero = null/);
  });
});
