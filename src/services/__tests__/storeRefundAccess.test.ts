/**
 * A refund must actually take the book back.
 *
 * Two things kept a refunded purchase alive in the UI:
 *
 *  1. the `entitlements` row was written once, when the order turned paid, and
 *     every refund path changed only `store_orders` — nothing ever revoked it
 *     (the server now does, see `revokeEntitlement` in paymentRoutes.ts);
 *  2. the profile's `purchasedItems` array is append-only, so the store grid,
 *     "Meri Study" and the dashboard counter kept a refunded item forever.
 *
 * `ownedItemIds` is the single answer to "what do I own" and must subtract items
 * whose only orders ended in a settled refund / cancel / failure.
 */
import { describe, it, expect } from 'vitest';
import { ownedItemIds, revokedItemIds } from '../storeService';
import type { StoreOrder } from '../../types.store';

const order = (over: Partial<StoreOrder>): StoreOrder =>
  ({
    id: 'ord-1',
    itemId: 'book-1',
    itemTitle: 'Ray Optics',
    buyerId: 'buyer-1',
    buyerName: 'Buyer',
    sellerId: 'seller-1',
    amountPaise: 10000,
    currency: 'INR',
    status: 'paid',
    createdAt: '2026-01-01T00:00:00Z',
    ...over,
  }) as StoreOrder;

describe('owned items after a refund', () => {
  it('counts a paid order as owned', () => {
    expect(ownedItemIds([], [order({})])).toEqual(['book-1']);
  });

  it('drops a refunded item from the owned list', () => {
    expect(revokedItemIds([order({ status: 'refunded' })])).toEqual(['book-1']);
    expect(ownedItemIds([], [order({ status: 'refunded' })])).toEqual([]);
  });

  it('prunes a stale purchasedItems entry the refund left behind', () => {
    // The killer case: the profile array still says "I bought this".
    const owned = ownedItemIds(['book-1', 'book-2'], [
      order({ id: 'ord-1', itemId: 'book-1', status: 'refunded' }),
      order({ id: 'ord-2', itemId: 'book-2', status: 'paid' }),
    ]);
    expect(owned).toEqual(['book-2']);
  });

  it('treats cancelled and failed payments as no access', () => {
    expect(ownedItemIds(['book-1'], [order({ status: 'cancelled' })])).toEqual([]);
    expect(ownedItemIds(['book-1'], [order({ status: 'failed' })])).toEqual([]);
  });

  it('keeps access while a gateway refund outcome is under review', () => {
    // Money may still be with the seller — never lock a buyer out on a maybe.
    expect(ownedItemIds(['book-1'], [order({ status: 'refund_review' })])).toEqual(['book-1']);
  });

  it('keeps access when the item was rebought after the refund', () => {
    const owned = ownedItemIds(['book-1'], [
      order({ id: 'ord-1', status: 'refunded' }),
      order({ id: 'ord-2', status: 'paid' }),
    ]);
    expect(owned).toEqual(['book-1']);
    expect(revokedItemIds([
      order({ id: 'ord-1', status: 'refunded' }),
      order({ id: 'ord-2', status: 'paid' }),
    ])).toEqual([]);
  });

  it('does not lose legacy purchases that have no order at all', () => {
    expect(ownedItemIds(['legacy-book'], [])).toEqual(['legacy-book']);
  });

  it('lists each item once', () => {
    expect(ownedItemIds(['book-1'], [order({}), order({ id: 'ord-9' })])).toEqual(['book-1']);
  });
});
