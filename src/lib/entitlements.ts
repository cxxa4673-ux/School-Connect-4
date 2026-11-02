/**
 * What a buyer may open — the right, not the transaction.
 *
 * "Buyer keeps access even if the teacher deletes the listing" needs a record
 * that does not point at the listing. An ORDER is a payment event; an
 * ENTITLEMENT is the resulting right, and it carries the two things the shelf
 * needs after the catalogue row is gone: a title snapshot and the version that
 * was bought.
 *
 * Rendering the library from this (rather than from `marketplace_items`) is the
 * single change that makes the promise true. It also makes "an update is a new
 * version, buyers keep the one they paid for" expressible: the pinned version is
 * on the row.
 *
 * Pure helpers — the Supabase read lives in services/entitlementService.ts.
 */

export interface Entitlement {
  id?: string;
  userId?: string;
  /** The listing the right came from. May no longer exist. */
  itemId: string;
  orderId?: string | null;
  /** 1-based version of the file this buyer may open. */
  versionPinned: number;
  itemTitle: string;
  sellerName: string;
  grantedAt?: string;
  revokedAt?: string | null;
  revokeReason?: string | null;
}

/** An order as the store already loads it, for legacy rows without an entitlement. */
export interface OrderLike {
  id?: string;
  itemId?: string;
  itemTitle?: string;
  status?: string;
  createdAt?: string;
}

export function isEntitlementActive(row: Entitlement): boolean {
  return !row.revokedAt;
}

export function activeEntitlements(rows: Entitlement[]): Entitlement[] {
  return rows.filter(isEntitlementActive);
}

/** Item ids the caller may open. Feed this into the store's "owned" check. */
export function entitledItemIds(rows: Entitlement[]): string[] {
  return Array.from(new Set(activeEntitlements(rows).map((row) => String(row.itemId || '')).filter(Boolean)));
}

export function isEntitled(rows: Entitlement[], itemId: string): boolean {
  return activeEntitlements(rows).some((row) => row.itemId === itemId);
}

/** The version a buyer may open. `null` when they have no right to the file. */
export function pinnedVersionFor(rows: Entitlement[], itemId: string): number | null {
  const hit = activeEntitlements(rows).find((row) => row.itemId === itemId);
  if (!hit) return null;
  return Math.max(1, Number(hit.versionPinned) || 1);
}

/**
 * Order statuses that end the right. `refund_review` is deliberately absent: a
 * gateway refund whose outcome is unknown must not lock a paying buyer out of a
 * book while the money is still with the seller. Only a settled refund (or a
 * cancelled/failed payment) takes access away.
 */
const REVOKING_ORDER_STATUS = new Set(['refunded', 'cancelled', 'failed']);

/**
 * Older purchases predate the entitlement table. A paid order still grants the
 * right, so it is folded in — but an explicit entitlement always wins, because
 * only it knows the version and the title snapshot.
 *
 * The order's CURRENT status still decides, though. The entitlement row is
 * written once, when the order becomes paid, and a refund used to leave it
 * untouched — so the shelf kept serving a book the buyer no longer owns. An
 * entitlement whose own order was refunded is dropped here, on the client too,
 * so a stale row (or one written before the server began revoking) can never
 * re-open the file.
 */
export function mergeWithOrders(rows: Entitlement[], orders: OrderLike[]): Entitlement[] {
  const statusById = new Map<string, string>();
  for (const order of orders) {
    const id = String(order.id || '');
    if (id) statusById.set(id, String(order.status || '').toLowerCase());
  }
  const paidItemIds = new Set<string>();
  for (const order of orders) {
    const itemId = String(order.itemId || '');
    if (itemId && String(order.status || '').toLowerCase() === 'paid') paidItemIds.add(itemId);
  }
  const isRevokedByOrder = (row: Entitlement): boolean => {
    const orderId = String(row.orderId || '');
    if (!orderId) return false;
    // Refunded once and bought again: the newer paid order is the live right, even
    // if the entitlement row still points at the old one.
    if (paidItemIds.has(String(row.itemId || ''))) return false;
    return REVOKING_ORDER_STATUS.has(statusById.get(orderId) || '');
  };
  const merged = new Map<string, Entitlement>();
  for (const order of orders) {
    if (String(order.status || '').toLowerCase() !== 'paid') continue;
    const itemId = String(order.itemId || '');
    if (!itemId) continue;
    merged.set(itemId, {
      itemId,
      orderId: order.id ?? null,
      versionPinned: 1,
      itemTitle: String(order.itemTitle || ''),
      sellerName: '',
      grantedAt: order.createdAt,
    });
  }
  for (const row of rows) {
    const itemId = String(row.itemId || '');
    if (!itemId) continue;
    // A settled refund beats the entitlement row, even when it still says active.
    if (isRevokedByOrder(row)) {
      merged.delete(itemId);
      continue;
    }
    const previous = merged.get(itemId);
    merged.set(itemId, {
      ...previous,
      ...row,
      // A snapshot must never be blanked by an older order's empty title.
      itemTitle: row.itemTitle || previous?.itemTitle || '',
      sellerName: row.sellerName || previous?.sellerName || '',
    });
  }
  return activeEntitlements(Array.from(merged.values()));
}

export interface ShelfSplit {
  /** Entitlements whose listing is still in the catalogue. */
  listed: Entitlement[];
  /** Entitlements whose listing is gone — the shelf must still render these. */
  delisted: Entitlement[];
}

/**
 * Which purchased items the catalogue can no longer show.
 *
 * Exactly the rows that vanished from the buyer's shelf in the old build: the
 * order survived, the listing did not, and nothing else knew the title.
 */
export function splitShelf(rows: Entitlement[], catalogueIds: Iterable<string>): ShelfSplit {
  const catalogue = new Set(Array.from(catalogueIds).map(String));
  const listed: Entitlement[] = [];
  const delisted: Entitlement[] = [];
  for (const row of activeEntitlements(rows)) {
    (catalogue.has(row.itemId) ? listed : delisted).push(row);
  }
  return { listed, delisted };
}

/**
 * A refund is only legitimate when retention is impossible (decision #5 in the
 * plan). Deleting a listing is not such a case, so this returns false there —
 * the shelf keeps the book and the platform absorbs the storage.
 */
export function shouldRefundOnRemoval(options: {
  hasPaidBuyers: boolean;
  retentionPossible: boolean;
}): boolean {
  return options.hasPaidBuyers && !options.retentionPossible;
}
