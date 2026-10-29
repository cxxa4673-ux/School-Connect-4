/**
 * planAnalyticsNormalize — a malformed analytics row must never print "₹NaN".
 *
 * The earnings tab sums `revenueInr` / `purchases` / `refundsInr` straight off
 * stored rows and buckets months with `e.date.slice(0, 7)`. Rows arrive from
 * localStorage, the config blob and the server copy of that blob, and none of
 * them were normalized: one row written before a field existed (or edited by
 * hand) turned every total into NaN, and a row with no `date` threw inside the
 * monthly trend — which is where the whole tab renders.
 */
import { describe, expect, it } from 'vitest';
import { normalizePlanAnalyticsEntry } from '../../services/monetizationService';

describe('normalizePlanAnalyticsEntry', () => {
  it('fills missing money fields with 0, not NaN', () => {
    const row = normalizePlanAnalyticsEntry({ planId: 'pro_monthly' } as never);
    expect(row.revenueInr).toBe(0);
    expect(row.purchases).toBe(0);
    expect(row.refundsInr).toBe(0);
    expect(row.freeUsersSeen).toBe(0);
    expect(Number.isNaN(row.revenueInr + row.refundsInr)).toBe(false);
  });

  it('rejects junk numbers, negatives and strings', () => {
    const row = normalizePlanAnalyticsEntry({
      planId: 'pro_monthly',
      date: '2026-10-01',
      revenueInr: 'lots',
      purchases: -5,
      refundsInr: Infinity,
      upgradesFromFree: '3' as never,
    } as never);
    expect(row.revenueInr).toBe(0);
    expect(row.purchases).toBe(0);
    expect(row.refundsInr).toBe(0);
    // A numeric string is real data; it is coerced, not thrown away.
    expect(row.upgradesFromFree).toBe(3);
  });

  it('keeps a real date and blanks an unusable one', () => {
    expect(normalizePlanAnalyticsEntry({ date: '2026-10-01' } as never).date).toBe('2026-10-01');
    expect(normalizePlanAnalyticsEntry({ date: 'sometime' } as never).date).toBe('');
    expect(normalizePlanAnalyticsEntry({} as never).date).toBe('');
    expect(normalizePlanAnalyticsEntry(null).date).toBe('');
  });
});
