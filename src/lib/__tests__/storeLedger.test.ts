import { describe, expect, it } from 'vitest';
import { applyStoreLedger, storeLedgerFromRows } from '../storeLedger';
import type { PlatformEarningsSummary } from '../monetization';

/**
 * The Earnings tab used to net book-store money out of a browser's
 * `localStorage` order log — a view, not the record. `/api/platform-admin/
 * commerce/summary` now answers from `store_orders`; these pin the arithmetic
 * that folds it in.
 */

const baseSummary = (over: Partial<PlatformEarningsSummary> = {}): PlatformEarningsSummary => ({
  totalRevenueInr: 1000,
  grossRevenueInr: 1000,
  refundsInr: 0,
  planRefundsInr: 0,
  storeRefundsInr: 0,
  planRevenueInr: 700,
  storeRevenueInr: 200,
  seatRevenueInr: 100,
  boosterRevenueInr: 0,
  topPlans: [],
  monthlyTrend: [],
  ...over,
});

describe('storeLedgerFromRows', () => {
  it('counts only collected and refunded orders, in rupees', () => {
    const totals = storeLedgerFromRows([
      { status: 'paid', amount_paise: 49900 },
      { status: 'succeeded', amount_paise: 10000 },
      { status: 'refunded', amount_paise: 49900 },
      { status: 'pending', amount_paise: 99900 },
      { status: 'created', amount_paise: 99900 },
      { status: 'refund_review', amount_paise: 25000 },
      { status: 'failed', amount_paise: 30000 },
    ]);

    expect(totals.grossInr).toBe(599); // 499 + 100
    expect(totals.refundedInr).toBe(499);
    expect(totals.paidOrders).toBe(2);
    expect(totals.refundedOrders).toBe(1);
    // An unresolved refund is neither collected nor returned — it is held.
    expect(totals.refundReviewOrders).toBe(1);
  });

  it('never counts an abandoned checkout or a failed payment as revenue', () => {
    const totals = storeLedgerFromRows([
      { status: 'pending', amount_paise: 100000 },
      { status: 'failed', amount_paise: 100000 },
      { status: 'created', amount_paise: 100000 },
    ]);
    expect(totals.grossInr).toBe(0);
    expect(totals.refundedInr).toBe(0);
    expect(totals.paidOrders).toBe(0);
  });

  it('survives junk rows and a missing body', () => {
    for (const input of [null, undefined, 'nope', 42, {}]) {
      const totals = storeLedgerFromRows(input);
      expect(totals.grossInr).toBe(0);
      expect(totals.refundedInr).toBe(0);
    }
    const totals = storeLedgerFromRows([
      null,
      { status: 'paid', amount_paise: 'not-a-number' },
      { status: 'paid', amount_paise: -500 },
      { status: 'paid', amount_paise: 2500 },
    ]);
    expect(totals.grossInr).toBe(25);
    expect(totals.paidOrders).toBe(3); // rows are counted, money is not invented
  });

  it('carries the truncation flag through', () => {
    expect(storeLedgerFromRows([], true).truncated).toBe(true);
    expect(storeLedgerFromRows([], false).truncated).toBe(false);
  });
});

describe('applyStoreLedger', () => {
  it('replaces the device’s store figures with the record and re-nets the total', () => {
    const merged = applyStoreLedger(baseSummary(), {
      grossInr: 900,
      refundedInr: 400,
      paidOrders: 3,
      refundedOrders: 1,
      refundReviewOrders: 0,
      truncated: false,
    });

    expect(merged.storeRevenueInr).toBe(900);
    expect(merged.storeRefundsInr).toBe(400);
    // 700 plan + 900 store + 100 seats + 0 booster
    expect(merged.grossRevenueInr).toBe(1700);
    expect(merged.refundsInr).toBe(400);
    expect(merged.totalRevenueInr).toBe(1300);
    // Untouched sources stay exactly as they were.
    expect(merged.planRevenueInr).toBe(700);
    expect(merged.seatRevenueInr).toBe(100);
  });

  it('adds plan refunds to store refunds instead of overwriting them', () => {
    const merged = applyStoreLedger(
      baseSummary({ planRefundsInr: 250, refundsInr: 250 }),
      { grossInr: 500, refundedInr: 100, paidOrders: 1, refundedOrders: 1, refundReviewOrders: 0, truncated: false },
    );
    expect(merged.refundsInr).toBe(350);
  });

  it('never shows a negative net when refunds exceed collections', () => {
    const merged = applyStoreLedger(
      baseSummary({ planRevenueInr: 0, seatRevenueInr: 0, boosterRevenueInr: 0 }),
      { grossInr: 100, refundedInr: 500, paidOrders: 1, refundedOrders: 5, refundReviewOrders: 0, truncated: false },
    );
    expect(merged.grossRevenueInr).toBe(100);
    expect(merged.totalRevenueInr).toBe(0);
  });

  it('leaves the local summary alone when the server ledger is unavailable', () => {
    const local = baseSummary({ storeRevenueInr: 200, totalRevenueInr: 1000 });
    expect(applyStoreLedger(local, null)).toBe(local);
    expect(applyStoreLedger(local, undefined)).toBe(local);
  });
});
