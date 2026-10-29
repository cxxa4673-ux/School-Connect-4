/**
 * pagedOffsetGuard — a crafted `?offset=` must not become a silent, empty page.
 *
 * `Number('1e12')` is finite, and `Math.max(0, …)` keeps it, so `?offset=1e12`
 * reached `.range(1000000000000, …)`: PostgREST answered with an empty set (or
 * 416) and the console printed "Bank load nahi hua" / an empty bank with no
 * explanation. The list endpoints now clamp or reject, and a junk `?year=`
 * (`20233`, `1e400`) is treated as "no year filter" instead of a query that
 * makes PostgREST return 500.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { readQuestionBankFilters } from '../../server/platformContent';

const read = (p: string) => readFileSync(resolve(process.cwd(), p), 'utf8');

describe('list endpoints clamp the client offset', () => {
  const files = [
    'src/server/platformSafety.ts',
    'src/server/platformNotifications.ts',
    'src/server/platformCommerce.ts',
    'src/server/platformAdminAudit.ts',
    'src/server/platformContent.ts',
  ];
  for (const file of files) {
    it(`${file} never passes a raw offset into .range()`, () => {
      const src = read(file);
      expect(src).toMatch(/Number\.isFinite\(rawOffset\)|MAX_OFFSET|BAD_OFFSET/);
      expect(src).not.toMatch(/\.range\(\s*Number\(/);
    });
  }

  it('the question bank refuses an absurd offset instead of serving an empty page', () => {
    const src = read('src/server/platformContent.ts');
    expect(src).toMatch(/'BAD_OFFSET'/);
    expect(src).toMatch(/MAX_OFFSET/);
  });
});

describe('question bank filters survive junk input', () => {
  it('a year no paper can have is not a filter', () => {
    expect(readQuestionBankFilters({ year: '20233' }).year).toBe(0);
    expect(readQuestionBankFilters({ year: '1e400' }).year).toBe(0);
    expect(readQuestionBankFilters({ year: 'abc' }).year).toBe(0);
  });

  it('a real year still filters', () => {
    expect(readQuestionBankFilters({ year: '2024' }).year).toBe(2024);
  });
});
