/** @vitest-environment jsdom */
/**
 * A buyer's order list may never contain another buyer's order.
 *
 * On a shared device the order log (`sc_store_orders_v1_all`) holds every buyer
 * who ever checked out. `syncAfterVerified()`'s local fallback used to load that
 * whole log into the component's `orders` state, which did two visible things:
 *
 *   1. "My orders" / the refund panel listed other students' purchases, and
 *   2. `revokedItemIds()` ran over their rows, so a refund by buyer B could take
 *      buyer A's book out of "Meri Study".
 *
 * Every order is created while signed in (`handleGet` returns without a user),
 * so `loadOrders(uid)` already finds all of this buyer's rows.
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import type { StoreOrder } from '../../types.store';
import {
  loadOrders,
  ownedItemIds,
  revokedItemIds,
  saveOrders,
} from '../../services/storeService';

const ROOT = path.resolve(__dirname, '../../..');
const read = (rel: string) => readFileSync(path.join(ROOT, rel), 'utf8');

const order = (patch: Partial<StoreOrder>): StoreOrder =>
  ({
    id: 'o1',
    itemId: 'book-1',
    itemTitle: 'Book',
    buyerId: 'stu-1',
    buyerName: 'A',
    sellerId: 'tea-1',
    sellerName: 'T',
    status: 'pending',
    amountPaise: 29900,
    platformFeePaise: 0,
    sellerEarningPaise: 29900,
    createdAt: '2026-10-01T00:00:00.000Z',
    updatedAt: '2026-10-01T00:00:00.000Z',
    ...patch,
  }) as StoreOrder;

describe('buyer order scoping on a shared device', () => {
  beforeEach(() => localStorage.clear());

  it('loadOrders returns only the calling buyer', () => {
    saveOrders('stu-1', [order({ id: 'o1', buyerId: 'stu-1', status: 'paid' })]);
    saveOrders('stu-2', [order({ id: 'o2', buyerId: 'stu-2', itemId: 'book-2', status: 'paid' })]);

    expect(loadOrders('stu-1').map((o) => o.id)).toEqual(['o1']);
    expect(loadOrders('stu-2').map((o) => o.id)).toEqual(['o2']);
  });

  it("another buyer's refund cannot revoke my book", () => {
    const mine = [order({ id: 'o1', buyerId: 'stu-1', itemId: 'book-1', status: 'paid' })];
    const theirs = [
      order({ id: 'o2', buyerId: 'stu-2', itemId: 'book-2', status: 'paid' }),
      order({ id: 'o3', buyerId: 'stu-2', itemId: 'book-3', status: 'refunded' }),
      order({ id: 'o4', buyerId: 'stu-2', itemId: 'book-4', status: 'paid' }),
      order({ id: 'o5', buyerId: 'stu-2', itemId: 'book-4', status: 'refunded' }),
    ];
    // Scoped to my own rows, my shelf is untouched by anything they did.
    expect(ownedItemIds(['book-1'], mine)).toEqual(['book-1']);
    expect(revokedItemIds(mine)).toEqual([]);
    // Their log revokes THEIR items (book-4 stays alive: it was bought again).
    expect(revokedItemIds(theirs)).toEqual(['book-3']);
  });

  it('neither store screen adopts the device-wide log', () => {
    const stripComments = (src: string) =>
      src
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .split('\n')
        .map((line) => line.replace(/\/\/.*$/, ''))
        .join('\n');
    for (const file of [
      'src/components/store/BookStore.tsx',
      'src/components/store/BookStoreDesk.tsx',
    ]) {
      const src = stripComments(read(file));
      expect(src, `${file} must not call loadAllOrders()`).not.toMatch(/loadAllOrders/);
      expect(src, `${file} must scope the fallback by buyer`).toMatch(/loadOrders\(uid\)/);
    }
  });
});
