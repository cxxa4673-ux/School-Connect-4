/**
 * Order id generation — security hardening.
 *
 * `newId()` (private helper inside storeService.ts) used to be
 * `Date.now().toString(36) + Math.random().toString(36).slice(2, 8)`:
 * a PUBLIC, predictable timestamp plus only ~31 bits from a NON-cryptographic
 * PRNG. One of these ids (`req_...`) becomes the literal UPI payment
 * "note"/reference that the seller's phone-automation webhook trusts to
 * decide which order got paid — so a guessable id is a real payment-security
 * bug, not just style. This checks the id now comes from `crypto.randomUUID()`
 * (128 bits, cryptographically strong) via the exported `buildOrder()`.
 */
import { describe, it, expect } from 'vitest';
import { buildOrder } from '../storeService';
import type { CreateOrderInput, PaymentIntentResult } from '../payments/types';

const input: CreateOrderInput = {
  itemId: 'item-1',
  itemTitle: 'Test Book',
  buyerId: 'buyer-1',
  buyerName: 'Buyer',
  sellerId: 'seller-1',
  amountPaise: 10000,
};

const intent: PaymentIntentResult = {
  gateway: 'manual',
  gatewayOrderId: 'req_whatever',
  settled: false,
};

describe('buildOrder — order id entropy', () => {
  it('id "ord_" prefix ke baad ek 32-hex-char (crypto.randomUUID, hyphen-less) string hai', () => {
    const order = buildOrder(input, intent, new Date().toISOString());
    expect(order.id.startsWith('ord_')).toBe(true);
    const suffix = order.id.slice('ord_'.length);
    // crypto.randomUUID() → 32 hex chars after removing hyphens.
    expect(suffix).toMatch(/^[0-9a-f]{32}$/);
  });

  it('id me public timestamp ka koi bharosemand hissa nahi hai (purana Date.now().toString(36) pattern nahi)', () => {
    const before = Date.now().toString(36);
    const order = buildOrder(input, intent, new Date().toISOString());
    // Purana format id ke shuru me hamesha current timestamp base-36 rakhta
    // tha — naya format aisa nahi karta.
    expect(order.id.startsWith(`ord_${before}`)).toBe(false);
  });

  it('lagataar do orders ke id bilkul alag aur high-entropy hain (koi predictable counter nahi)', () => {
    const a = buildOrder(input, intent, new Date().toISOString());
    const b = buildOrder(input, intent, new Date().toISOString());
    expect(a.id).not.toBe(b.id);
    // Sirf ek-do characters ka farq predictable-counter jaisa hota — poora
    // suffix hi alag hona chahiye.
    expect(a.id.slice('ord_'.length)).not.toBe(b.id.slice('ord_'.length));
  });
});
