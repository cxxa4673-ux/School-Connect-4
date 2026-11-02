import type { PlatformEarningsSummary } from './monetization';

/**
 * Book-store money, from the record instead of from a device log.
 *
 * `getPlatformEarningsSummary()` builds the Earnings tab from whatever is on
 * THIS device: plan analytics live in the monetization config, and store sales
 * are read out of `localStorage`. That is a view, not a record — a book sold on
 * a student's phone never appears in the admin's browser, and a refund settled
 * in `store_orders` (the authoritative state: `status = 'refunded'` +
 * `refund_reference`) was only subtracted if the same device happened to keep
 * the local log of it.
 *
 * `/api/platform-admin/commerce/summary` answers the authoritative totals from
 * `store_orders`, and the helpers here fold them into the summary the tab
 * renders. Pure functions so the arithmetic is testable without a database.
 */

/** What the server ledger says about the book store, in rupees. */
export interface StoreLedgerTotals {
  /** Money actually collected (`paid` / `succeeded`). */
  grossInr: number;
  /** Money handed back (`refunded`). */
  refundedInr: number;
  paidOrders: number;
  refundedOrders: number;
  /** Orders whose refund outcome is unresolved — held, so not counted either way. */
  refundReviewOrders: number;
  /** True when the server hit its row cap; the totals are a lower bound. */
  truncated: boolean;
}

const toInr = (paise: unknown): number => {
  const n = Number(paise);
  return Number.isFinite(n) && n > 0 ? n / 100 : 0;
};

/**
 * Sum `store_orders` rows into totals.
 *
 * Deliberately ignores every other status: a `pending`/`created` checkout is an
 * intent, not revenue (the Payments tab already refuses to present it as money),
 * and `refund_review` is an unresolved refund — counting it as either collected
 * or refunded would be a guess.
 */
export function storeLedgerFromRows(rows: unknown, truncated = false): StoreLedgerTotals {
  const totals: StoreLedgerTotals = {
    grossInr: 0,
    refundedInr: 0,
    paidOrders: 0,
    refundedOrders: 0,
    refundReviewOrders: 0,
    truncated: truncated === true,
  };
  if (!Array.isArray(rows)) return totals;
  for (const row of rows) {
    if (!row || typeof row !== 'object') continue;
    const status = String((row as { status?: unknown }).status || '').toLowerCase();
    const amount = toInr((row as { amount_paise?: unknown }).amount_paise);
    if (status === 'paid' || status === 'succeeded') {
      totals.grossInr += amount;
      totals.paidOrders += 1;
    } else if (status === 'refunded') {
      totals.refundedInr += amount;
      totals.refundedOrders += 1;
    } else if (status === 'refund_review') {
      totals.refundReviewOrders += 1;
    }
  }
  return totals;
}

/**
 * Replace the local device's store figures with the server's.
 *
 * Only the three store-derived numbers change: plan revenue, seat payments and
 * boosters keep coming from the config/local analytics they already use, and the
 * grand totals are recomputed from the same formula the summary itself uses
 * (`gross − refunds`, floored at 0) so the tab cannot show two different nets.
 */
export function applyStoreLedger(
  summary: PlatformEarningsSummary,
  ledger: StoreLedgerTotals | null | undefined,
): PlatformEarningsSummary {
  if (!ledger) return summary;
  const storeRevenueInr = Math.max(0, Math.round(ledger.grossInr));
  const storeRefundsInr = Math.max(0, Math.round(ledger.refundedInr));
  const grossRevenueInr = summary.planRevenueInr + storeRevenueInr + summary.seatRevenueInr + summary.boosterRevenueInr;
  const refundsInr = summary.planRefundsInr + storeRefundsInr;
  return {
    ...summary,
    storeRevenueInr,
    storeRefundsInr,
    grossRevenueInr,
    refundsInr,
    totalRevenueInr: Math.max(0, grossRevenueInr - refundsInr),
  };
}
