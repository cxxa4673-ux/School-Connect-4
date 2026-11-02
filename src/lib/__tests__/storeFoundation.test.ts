/** @vitest-environment jsdom */
import { describe, expect, it, beforeEach } from 'vitest';
import {
  cancelOrder,
  loadAllReviews,
  reviewsForItem,
  saveDeviceReviews,
  saveReviews,
  cancelledOrderFor,
  loadAllOrders,
  loadOrders,
  saveDeviceOrders,
  saveOrders,
  updateOrderStatus,
  buildOrder,
  buildPayout,
  buildReview,
  canReview,
  computeSellerStats,
  entitledItemIds,
  ownsItem,
  payoutPosition,
  payoutSummary,
  ratingForItem,
  sellerOrders,
  sellerItems,
  splitAmount,
} from '../../services/storeService';
import {
  PLATFORM_FEE_PCT,
  formatPrice,
  isFreeItem,
  parsePriceToPaise,
  paiseToRupees,
} from '../../types.store';
import {
  clearPaymentGateways,
  getActiveGateway,
  listPaymentGateways,
  registerPaymentGateway,
  manualGateway,
} from '../../services/payments';
import type { StoreOrder, StoreReview } from '../../types.store';
import type { CreateOrderInput, PaymentIntentResult } from '../../services/payments';

const input: CreateOrderInput = {
  itemId: 'book-1',
  itemTitle: 'Organic Chemistry Deep Dive',
  buyerId: 'stu-1',
  buyerName: 'Aarav',
  sellerId: 'tea-1',
  amountPaise: 29900,
};

const intent = (patch: Partial<PaymentIntentResult> = {}): PaymentIntentResult => ({
  gateway: 'manual',
  gatewayOrderId: 'manual_req',
  ...patch,
});

const order = (patch: Partial<StoreOrder> = {}): StoreOrder => ({
  id: 'ord-1',
  itemId: 'book-1',
  itemTitle: 'Organic Chemistry Deep Dive',
  buyerId: 'stu-1',
  buyerName: 'Aarav',
  sellerId: 'tea-1',
  amountPaise: 29900,
  currency: 'INR',
  status: 'paid',
  gateway: 'manual',
  platformFeePaise: 4485,
  sellerEarningPaise: 25415,
  createdAt: '2026-09-24T00:00:00.000Z',
  updatedAt: '2026-09-24T00:00:00.000Z',
  ...patch,
});

describe('paisa ka hisaab (float ki galti na ho)', () => {
  it('rupee se paise', () => {
    expect(parsePriceToPaise('₹299')).toBe(29900);
    expect(parsePriceToPaise('299')).toBe(29900);
    expect(parsePriceToPaise('Rs 1,499')).toBe(149900);
    // A range is "starting at": the first figure is the price. Gluing the two
    // halves together used to turn this into a ₹2,99,499 order.
    expect(parsePriceToPaise('₹299 – ₹499')).toBe(29900);
    expect(parsePriceToPaise('₹1,499 - ₹1,999')).toBe(149900);
    expect(parsePriceToPaise('Free')).toBe(0);
    expect(parsePriceToPaise('')).toBe(0);
    expect(parsePriceToPaise(null)).toBe(0);
  });

  it('display aur free check', () => {
    expect(formatPrice('Free')).toBe('Free');
    expect(formatPrice('₹0')).toBe('Free');
    expect(formatPrice('₹299')).toBe('₹299');
    expect(isFreeItem({ price: 'Free' })).toBe(true);
    expect(isFreeItem({ price: '₹99' })).toBe(false);
    expect(paiseToRupees(29900)).toBe(299);
  });

  it('commission split — 15% platform, baaki seller', () => {
    expect(PLATFORM_FEE_PCT).toBe(15);
    const { platformFeePaise, sellerEarningPaise } = splitAmount(29900);
    expect(platformFeePaise).toBe(4485);
    expect(sellerEarningPaise).toBe(25415);
    expect(platformFeePaise + sellerEarningPaise).toBe(29900);
  });

  it('free item par commission 0', () => {
    expect(splitAmount(0)).toEqual({ platformFeePaise: 0, sellerEarningPaise: 0 });
  });
});

describe('order banane ka flow', () => {
  it('free book turant paid ho jati hai', () => {
    const free = buildOrder(
      { ...input, amountPaise: 0 },
      intent({ settled: true }),
      '2026-09-24T00:00:00.000Z',
    );
    expect(free.status).toBe('paid');
    expect(free.platformFeePaise).toBe(0);
    expect(free.gateway).toBe('manual');
  });

  it('paid book pending rehti hai jab tak paisa confirm na ho', () => {
    const paid = buildOrder(input, intent({ settled: false }), '2026-09-24T00:00:00.000Z');
    expect(paid.status).toBe('pending');
    expect(paid.sellerEarningPaise).toBe(25415);
  });

  it('order ka gateway record hota hai (baad me gateway badalne par purana hisaab safe)', () => {
    const paid = buildOrder(
      input,
      intent({ gateway: 'razorpay', gatewayOrderId: 'order_XYZ' }),
      '2026-09-24T00:00:00.000Z',
    );
    expect(paid.gateway).toBe('razorpay');
    expect(paid.gatewayOrderId).toBe('order_XYZ');
  });
});

describe('entitlement — paisa dene par hi access', () => {
  it('sirf paid orders access dete hain', () => {
    const orders = [
      order({ id: 'o1', itemId: 'book-1', status: 'paid' }),
      order({ id: 'o2', itemId: 'book-2', status: 'pending' }),
    ];
    expect(entitledItemIds(orders)).toEqual(['book-1']);
    expect(ownsItem(orders, 'book-1')).toBe(true);
    expect(ownsItem(orders, 'book-2')).toBe(false);
  });
});

describe('rating — sirf kharidne wala', () => {
  const orders = [order({ id: 'o1', status: 'paid' })];

  it('paid order par rating de sakta hai, doosri baar nahi', () => {
    expect(canReview(orders, [], 'book-1', 'stu-1')).toBe(true);
    const rev = buildReview(orders[0], 5, 'Bahut badhiya', '2026-09-24T00:00:00.000Z');
    expect(canReview(orders, [rev], 'book-1', 'stu-1')).toBe(false);
  });

  it('bina kharide rating nahi', () => {
    expect(canReview([order({ status: 'pending' })], [], 'book-1', 'stu-1')).toBe(false);
    expect(canReview(orders, [], 'book-9', 'stu-1')).toBe(false);
  });

  it('rating value 1..5 me clamp hoti hai', () => {
    expect(buildReview(orders[0], 9, '', 'now').rating).toBe(5);
    expect(buildReview(orders[0], 0, '', 'now').rating).toBe(1);
  });

  it('item ka average nikalta hai', () => {
    const reviews: StoreReview[] = [
      { ...buildReview(orders[0], 5, '', 'now'), userId: 'a' },
      { ...buildReview(orders[0], 4, '', 'now'), userId: 'b' },
    ];
    expect(ratingForItem(reviews, 'book-1')).toEqual({ rating: 4.5, count: 2 });
    expect(ratingForItem(reviews, 'book-9')).toEqual({ rating: 0, count: 0 });
  });
});

describe('seller panel — bikri aur earning', () => {
  const orders = [
    order({ id: 'o1', amountPaise: 29900, platformFeePaise: 4485, sellerEarningPaise: 25415 }),
    order({ id: 'o2', itemId: 'book-2', amountPaise: 10000, platformFeePaise: 1500, sellerEarningPaise: 8500 }),
    order({ id: 'o3', itemId: 'book-3', status: 'pending', amountPaise: 5000, sellerEarningPaise: 4250 }),
    order({ id: 'o4', itemId: 'book-4', sellerId: 'tea-2', status: 'paid' }),
  ];

  it('gross / commission / net sahi', () => {
    const stats = computeSellerStats(orders, [], 'tea-1');
    expect(stats.grossPaise).toBe(39900);
    expect(stats.platformFeePaise).toBe(5985);
    expect(stats.netPaise).toBe(33915);
    expect(stats.paidOrders).toBe(2); // pending count nahi hota
    expect(stats.booksSold).toBe(2);
  });

  it('dusre seller ka order nahi ginte', () => {
    expect(sellerOrders(orders, 'tea-1')).toHaveLength(3);
    expect(computeSellerStats(orders, [], 'tea-2').grossPaise).toBe(29900);
  });

  it('average rating sirf apni books ki', () => {
    const reviews = [
      { ...buildReview(order({ id: 'o1' }), 5, '', 'now'), itemId: 'book-1', userId: 'a' },
      { ...buildReview(order({ id: 'o4' }), 3, '', 'now'), itemId: 'book-4', userId: 'b' },
    ];
    const stats = computeSellerStats(orders, reviews, 'tea-1');
    expect(stats.avgRating).toBe(5);
    expect(stats.ratingCount).toBe(1);
  });

  it('seller ki books filter hoti hain', () => {
    const items = [
      { id: 'book-1', authorId: 'tea-1' },
      { id: 'book-2', sellerId: 'tea-2' },
    ];
    expect(sellerItems(items, 'tea-1').map((i) => i.id)).toEqual(['book-1']);
  });

  it('refund ke baad ka debt chhupta nahi (payout ho chuka, kamai gir gayi)', () => {
    // Seller ko 25415 diya ja chuka, phir wahi order refund ho gaya. Earned = 0.
    // `availableForPayout` ka purana max(0, …) ye farq chup kar jata tha.
    const refunded = [order({ id: 'o1', status: 'refunded', sellerEarningPaise: 25415 })];
    const paidOut = [{ ...buildPayout('tea-1', 25415, '2026-09-01', '2026-09-15', 'now'), status: 'paid' as const }];
    const standing = payoutPosition(refunded, paidOut, 'tea-1');
    expect(standing.earnedPaise).toBe(0);
    expect(standing.claimedPaise).toBe(25415);
    expect(standing.availablePaise).toBe(0);
    expect(standing.debtPaise).toBe(25415);
  });

  it('pending payout dobara claim nahi hota, aur debt sirf zyada dene par banta hai', () => {
    const paid = [order({ id: 'o1', sellerEarningPaise: 10000 })];
    const pending = [buildPayout('tea-1', 6000, '2026-09-01', '2026-09-15', 'now')];
    const standing = payoutPosition(paid, pending, 'tea-1');
    expect(standing.claimedPaise).toBe(6000);
    expect(standing.availablePaise).toBe(4000);
    expect(standing.debtPaise).toBe(0);
  });

  it('dusre seller ka payout mere hisaab me nahi aata', () => {
    const paid = [order({ id: 'o1', sellerEarningPaise: 10000 })];
    const other = [buildPayout('tea-2', 9000, '2026-09-01', '2026-09-15', 'now')];
    expect(payoutPosition(paid, other, 'tea-1')).toMatchObject({
      claimedPaise: 0,
      availablePaise: 10000,
      debtPaise: 0,
    });
  });

  it('payout summary', () => {
    const payouts = [
      buildPayout('tea-1', 20000, '2026-09-01', '2026-09-15', 'now'),
      { ...buildPayout('tea-1', 5000, '2026-09-16', '2026-09-30', 'now'), status: 'paid' as const },
    ];
    expect(payoutSummary(payouts)).toEqual({ pendingPaise: 20000, paidPaise: 5000 });
  });
});

describe('gateway registry — koi bhi gateway kabhi bhi', () => {
  beforeEach(() => clearPaymentGateways());

  it('default me manual gateway active hota hai', () => {
    expect(getActiveGateway().id).toBe('manual');
    expect(listPaymentGateways().map((g) => g.id)).toEqual(['manual']);
  });

  it('naya gateway register karte hi wahi active ho jata hai', () => {
    registerPaymentGateway({
      id: 'razorpay',
      label: 'Razorpay',
      isConfigured: () => true,
      createIntent: async () => ({ gateway: 'razorpay', gatewayOrderId: 'order_1' }),
    });
    expect(getActiveGateway().id).toBe('razorpay');
    expect(listPaymentGateways()).toHaveLength(2);
  });

  it('keys na hone par configure-na-hua gateway skip ho jata hai', () => {
    registerPaymentGateway({
      id: 'stripe',
      label: 'Stripe',
      isConfigured: () => false,
      createIntent: async () => ({ gateway: 'stripe', gatewayOrderId: 'nope' }),
    });
    expect(getActiveGateway().id).toBe('manual');
  });

  it('manual gateway free item ko settle kar deta hai', async () => {
    const res = await manualGateway.createIntent({
      orderId: 'req1',
      amountPaise: 0,
      currency: 'INR',
      itemTitle: 'Free notes',
      buyerId: 'stu-1',
      buyerName: 'Aarav',
      sellerId: 'tea-1',
    });
    expect(res.settled).toBe(true);
    expect(res.gatewayOrderId).toBe('manual_req1');
  });

  it('manual gateway paid item ko pending rakhta hai (offline settle)', async () => {
    const res = await manualGateway.createIntent({
      orderId: 'req2',
      amountPaise: 29900,
      currency: 'INR',
      itemTitle: 'Book',
      buyerId: 'stu-1',
      buyerName: 'Aarav',
      sellerId: 'tea-1',
    });
    expect(res.settled).toBe(false);
  });
});

describe('device order log — buyer aur seller ek doosre ko dekhte hain', () => {
  const mk = (patch: Partial<StoreOrder>): StoreOrder => ({
    ...order({}),
    ...patch,
  });

  beforeEach(() => {
    localStorage.clear();
  });

  it('order device log me jata hai, aur buyer/seller dono ke load me aata hai', () => {
    const o1 = mk({ id: 'o1', buyerId: 'stu-1', sellerId: 'tea-1', status: 'pending' });
    saveOrders('stu-1', [o1]);

    expect(loadAllOrders().map((o) => o.id)).toEqual(['o1']);
    expect(loadOrders('stu-1').map((o) => o.id)).toEqual(['o1']);
    // Seller khud buyer nahi hai — phir bhi usko device log se order milta hai.
    expect(loadOrders('tea-1')).toEqual([]);
    expect(sellerOrders(loadAllOrders(), 'tea-1').map((o) => o.id)).toEqual(['o1']);
  });

  it('seller paid mark kare to buyer ki list me naya status dikhta hai', () => {
    const pending = mk({ id: 'o1', buyerId: 'stu-1', sellerId: 'tea-1', status: 'pending' });
    saveOrders('stu-1', [pending]);

    const paid = updateOrderStatus(loadAllOrders(), 'o1', 'paid', '2026-09-25T00:00:00.000Z');
    saveDeviceOrders(paid);

    const buyerSees = loadOrders('stu-1');
    expect(buyerSees).toHaveLength(1);
    expect(buyerSees[0].status).toBe('paid');
    expect(entitledItemIds(buyerSees)).toEqual(['book-1']);
  });

  it('purani copy naye status ko override nahi karti (updatedAt jeetta hai)', () => {
    const fresh = mk({
      id: 'o1',
      buyerId: 'stu-1',
      status: 'paid',
      updatedAt: '2026-09-26T00:00:00.000Z',
    });
    saveOrders('stu-1', [fresh]);
    const stale = mk({
      id: 'o1',
      buyerId: 'stu-1',
      status: 'pending',
      updatedAt: '2026-09-24T00:00:00.000Z',
    });
    saveDeviceOrders([stale]);
    expect(loadOrders('stu-1')[0].status).toBe('paid');
  });
});

describe('order cancel — seller pending saaf karta hai, student dobara kharid sakta hai', () => {
  const mk = (patch: Partial<StoreOrder>): StoreOrder => ({ ...order({}), ...patch });

  beforeEach(() => {
    localStorage.clear();
  });

  it('pending order cancel hota hai aur updatedAt aage badhta hai (purana pending wapas zinda na ho)', () => {
    const pending = mk({
      id: 'o1',
      buyerId: 'stu-1',
      sellerId: 'tea-1',
      status: 'pending',
      updatedAt: '2026-09-24T00:00:00.000Z',
    });
    const next = cancelOrder([pending], 'o1', '2026-09-24T10:00:00.000Z');
    expect(next[0].status).toBe('cancelled');
    expect(Date.parse(next[0].updatedAt)).toBeGreaterThan(Date.parse(pending.updatedAt));

    // Device log: cancel ke baad purani pending copy bhi override nahi kar sakti.
    saveOrders('stu-1', [pending]);
    saveDeviceOrders(next);
    expect(loadOrders('stu-1')[0].status).toBe('cancelled');
  });

  it('paid order cancel nahi hota — access kabhi nahi tootta', () => {
    const paid = mk({ id: 'o1', buyerId: 'stu-1', status: 'paid' });
    const next = cancelOrder([paid], 'o1', '2026-09-24T10:00:00.000Z');
    expect(next[0].status).toBe('paid');
    expect(entitledItemIds(next)).toEqual([paid.itemId]);
  });

  it('cancelledOrderFor sirf usi buyer ka aakhri cancelled order batata hai', () => {
    const rows = [
      mk({
        id: 'old',
        buyerId: 'stu-1',
        itemId: 'book-1',
        status: 'cancelled',
        updatedAt: '2026-09-20T00:00:00.000Z',
      }),
      mk({
        id: 'new',
        buyerId: 'stu-1',
        itemId: 'book-1',
        status: 'pending',
        updatedAt: '2026-09-24T00:00:00.000Z',
      }),
      mk({
        id: 'other',
        buyerId: 'stu-2',
        itemId: 'book-1',
        status: 'cancelled',
        updatedAt: '2026-09-25T00:00:00.000Z',
      }),
    ];
    // stu-1 ka aakhri order pending hai → cancel ka note nahi.
    expect(cancelledOrderFor(rows, 'book-1', 'stu-1')).toBeUndefined();
    // stu-2 ka aakhri cancelled hai → milta hai.
    expect(cancelledOrderFor(rows, 'book-1', 'stu-2')?.id).toBe('other');
  });

  it('cancel ke baad naya order ban sakta hai aur wahi access deta hai', () => {
    const cancelled = mk({
      id: 'o1',
      buyerId: 'stu-1',
      status: 'cancelled',
      updatedAt: '2026-09-24T10:00:00.000Z',
    });
    const fresh = mk({
      id: 'o2',
      buyerId: 'stu-1',
      status: 'paid',
      updatedAt: '2026-09-24T11:00:00.000Z',
    });
    const rows = [cancelled, fresh];
    expect(entitledItemIds(rows)).toEqual([fresh.itemId]);
    expect(cancelledOrderFor(rows, fresh.itemId, 'stu-1')).toBeUndefined();
  });
});

describe('rating sabke liye dikhti hai (device log)', () => {
  const review = (patch: Partial<StoreReview>): StoreReview => ({
    id: 'r1',
    itemId: 'book-1',
    orderId: 'o1',
    userId: 'stu-1',
    userName: 'Aarav',
    rating: 5,
    text: 'Bahut kaam ki hai',
    createdAt: '2026-09-24T00:00:00.000Z',
    ...patch,
  });

  beforeEach(() => {
    localStorage.clear();
  });

  it('likhi hui rating device log me jati hai (doosre student bhi padh sakein)', () => {
    saveReviews('stu-1', [review({})]);
    expect(loadAllReviews().map((r) => r.id)).toEqual(['r1']);
  });

  it('reviewsForItem apni cache + device log jodta hai, dup id ek baar, nayi pehle', () => {
    saveReviews('stu-1', [review({ id: 'own', userName: 'Main' })]);
    saveDeviceReviews([
      review({ id: 'old', userId: 'stu-2', userName: 'Diya', createdAt: '2026-09-20T00:00:00.000Z' }),
      review({ id: 'new', userId: 'stu-3', userName: 'Kabir', createdAt: '2026-09-26T00:00:00.000Z' }),
      review({ id: 'own', userName: 'Main' }), // duplicate — ek hi baar
    ]);
    const rows = reviewsForItem('stu-1', 'book-1');
    expect(rows.map((r) => r.id)).toEqual(['new', 'own', 'old']);
    expect(rows.every((r) => r.itemId === 'book-1')).toBe(true);
  });

  it('doosre item ki rating mix nahi hoti', () => {
    saveDeviceReviews([review({ id: 'x', itemId: 'book-2' })]);
    expect(reviewsForItem('stu-1', 'book-1')).toHaveLength(0);
  });
});
