import { describe, expect, it } from 'vitest';
import {
  activeEntitlements,
  entitledItemIds,
  isEntitled,
  mergeWithOrders,
  pinnedVersionFor,
  shouldRefundOnRemoval,
  splitShelf,
  type Entitlement,
} from '../entitlements';

const row = (over: Partial<Entitlement> = {}): Entitlement => ({
  itemId: 'book-1',
  versionPinned: 1,
  itemTitle: 'Ray Optics Notes',
  sellerName: 'R. Sen',
  ...over,
});

describe('what a buyer may open', () => {
  it('lists an item once even if two rows somehow exist', () => {
    expect(entitledItemIds([row(), row({ id: 'second' })])).toEqual(['book-1']);
  });

  it('ignores a revoked right', () => {
    const revoked = row({ revokedAt: '2026-01-01T00:00:00Z' });
    expect(isEntitled([revoked], 'book-1')).toBe(false);
    expect(activeEntitlements([revoked])).toHaveLength(0);
  });

  it('pins the version that was bought', () => {
    expect(pinnedVersionFor([row({ versionPinned: 3 })], 'book-1')).toBe(3);
    expect(pinnedVersionFor([row()], 'book-2')).toBeNull();
  });

  it('treats a missing version as version 1, not version 0', () => {
    expect(pinnedVersionFor([row({ versionPinned: 0 })], 'book-1')).toBe(1);
  });
});

describe('merging old orders', () => {
  it('reads a paid order as a right when no entitlement row exists yet', () => {
    const merged = mergeWithOrders([], [
      { id: 'ord-1', itemId: 'book-9', itemTitle: 'Old purchase', status: 'paid', createdAt: '2025-01-01' },
    ]);
    expect(merged).toHaveLength(1);
    expect(merged[0].versionPinned).toBe(1);
    expect(merged[0].itemTitle).toBe('Old purchase');
  });

  it('does not grant anything for a pending or refunded order', () => {
    expect(mergeWithOrders([], [{ itemId: 'book-9', status: 'pending' }])).toHaveLength(0);
    expect(mergeWithOrders([], [{ itemId: 'book-9', status: 'refunded' }])).toHaveLength(0);
  });

  it('lets the entitlement win on version but keeps the order’s title snapshot', () => {
    const merged = mergeWithOrders(
      [row({ versionPinned: 2, itemTitle: '' })],
      [{ itemId: 'book-1', itemTitle: 'Title from the order', status: 'paid' }],
    );
    expect(merged[0].versionPinned).toBe(2);
    expect(merged[0].itemTitle).toBe('Title from the order');
  });
});

describe('a refund takes the right back', () => {
  // The entitlement row is written once, when the order turns paid, and a refund
  // used to leave it alone — so a fully refunded book stayed on the shelf. The
  // order's current status must win over a stale "active" row.
  const active = row({ itemId: 'book-1', orderId: 'ord-1' });

  it('drops an entitlement whose order was refunded', () => {
    const merged = mergeWithOrders([active], [
      { id: 'ord-1', itemId: 'book-1', status: 'refunded' },
    ]);
    expect(merged).toHaveLength(0);
    expect(isEntitled(merged, 'book-1')).toBe(false);
  });

  it('drops it for a cancelled or failed order too', () => {
    expect(mergeWithOrders([active], [{ id: 'ord-1', status: 'cancelled' }])).toHaveLength(0);
    expect(mergeWithOrders([active], [{ id: 'ord-1', status: 'failed' }])).toHaveLength(0);
  });

  it('keeps access while a gateway refund outcome is still under review', () => {
    // Money may still be with the seller; locking a paying buyer out would be the
    // worse mistake, so only a settled refund revokes.
    const merged = mergeWithOrders([active], [{ id: 'ord-1', status: 'refund_review' }]);
    expect(merged).toHaveLength(1);
  });

  it('keeps access when the order is not in the list at all (partial cache)', () => {
    const merged = mergeWithOrders([active], []);
    expect(merged).toHaveLength(1);
  });

  it('keeps the book when it was bought again after the refund', () => {
    const merged = mergeWithOrders([active], [
      { id: 'ord-1', itemId: 'book-1', status: 'refunded' },
      { id: 'ord-2', itemId: 'book-1', status: 'paid' },
    ]);
    expect(merged).toHaveLength(1);
    expect(merged[0].itemId).toBe('book-1');
  });
});

describe('the shelf after the listing is deleted', () => {
  it('separates books still in the catalogue from books that vanished', () => {
    const shelf = splitShelf(
      [row({ itemId: 'still-there' }), row({ itemId: 'deleted-listing', itemTitle: 'Deleted Book' })],
      ['still-there', 'unrelated'],
    );
    expect(shelf.listed.map((entry) => entry.itemId)).toEqual(['still-there']);
    expect(shelf.delisted.map((entry) => entry.itemId)).toEqual(['deleted-listing']);
    expect(shelf.delisted[0].itemTitle).toBe('Deleted Book');
  });

  it('does not show a revoked right on the shelf', () => {
    const shelf = splitShelf([row({ itemId: 'gone', revokedAt: '2026-01-01' })], []);
    expect(shelf.delisted).toHaveLength(0);
  });
});

describe('refund policy (decision #5)', () => {
  it('refuses a refund when the file could be retained', () => {
    expect(shouldRefundOnRemoval({ hasPaidBuyers: true, retentionPossible: true })).toBe(false);
  });

  it('refunds only when retention is impossible', () => {
    expect(shouldRefundOnRemoval({ hasPaidBuyers: true, retentionPossible: false })).toBe(true);
    expect(shouldRefundOnRemoval({ hasPaidBuyers: false, retentionPossible: false })).toBe(false);
  });
});
