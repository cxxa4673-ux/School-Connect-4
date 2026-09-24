import { fetchCollection, upsertCollection } from './dataService';
import { getStorageMode } from '../lib/config';
import {
  PLATFORM_FEE_PCT,
  type OrderStatus,
  type SellerStats,
  type StoreOrder,
  type StorePayout,
  type StoreReview,
} from '../types.store';
import type { CreateOrderInput, PaymentIntentResult } from './payments';
import { getActiveGateway } from './payments';

/**
 * Store service — Book Store ka poora backend logic.
 *
 * Data app ke baaki hisson ki tarah ek hi store me jata hai (`store_orders`,
 * `store_reviews`, `store_payouts`) aur offline/mock mode me localStorage me
 * cache hota hai. UI ko sirf yahi functions call karne hain.
 */

const orderKey = (uid: string) => `sc_store_orders_v1_${uid}`;
const reviewKey = (uid: string) => `sc_store_reviews_v1_${uid}`;
const payoutKey = (uid: string) => `sc_store_payouts_v1_${uid}`;

const newId = (prefix: string): string =>
  `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;

const readCache = <T>(key: string, uid: string): T[] => {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
};

const writeCache = <T>(key: string, uid: string, rows: T[]): void => {
  try {
    localStorage.setItem(key, JSON.stringify(rows));
  } catch {
    /* storage full/private — Supabase hi source of truth rehta hai */
  }
};

/* ------------------------------------------------------------------ orders */

export const loadOrders = (uid: string): StoreOrder[] => readCache(orderKey(uid), uid);

/**
 * Order list save karo. Cloud write me sirf **apne** (buyer) orders jate hain —
 * RLS insert sirf buyer ko deta hai, aur seller ke order uske buyer ne banaye
 * hote hain. Seller ki taraf ka status change server endpoint se hota hai
 * (`/api/store/orders/mark-paid`), isliye `cloud: false` pass hota hai.
 */
export const saveOrders = (
  uid: string,
  rows: StoreOrder[],
  opts: { cloud?: boolean } = {},
): void => {
  writeCache(orderKey(uid), uid, rows);
  if (opts.cloud === false) return;
  const mine = rows.filter((o) => o.buyerId === uid);
  if (mine.length === 0) return;
  void upsertCollection('storeOrders', mine as unknown as Record<string, unknown>[]);
};

export const fetchOrders = async (): Promise<StoreOrder[]> => {
  if (getStorageMode() !== 'supabase') return [];
  return fetchCollection<StoreOrder>('storeOrders');
};

/** Commission aur seller earning ek hi jagah calculate hote hain. */
export const splitAmount = (
  amountPaise: number,
): { platformFeePaise: number; sellerEarningPaise: number } => {
  const fee = Math.round((amountPaise * PLATFORM_FEE_PCT) / 100);
  return { platformFeePaise: fee, sellerEarningPaise: amountPaise - fee };
};

export const buildOrder = (
  input: CreateOrderInput,
  intent: PaymentIntentResult,
  now: string,
): StoreOrder => {
  const { platformFeePaise, sellerEarningPaise } = splitAmount(input.amountPaise);
  return {
    id: newId('ord'),
    itemId: input.itemId,
    itemTitle: input.itemTitle,
    buyerId: input.buyerId,
    buyerName: input.buyerName,
    sellerId: input.sellerId,
    amountPaise: input.amountPaise,
    currency: input.currency || 'INR',
    status: intent.settled ? 'paid' : 'pending',
    gateway: intent.gateway,
    gatewayOrderId: intent.gatewayOrderId,
    platformFeePaise,
    sellerEarningPaise,
    createdAt: now,
    updatedAt: now,
  };
};

/**
 * Naya order: intent banao → order record banao → save karo.
 * Free item turant `paid` ho jata hai, paid item `pending` rehta hai.
 */
export const createOrder = async (
  input: CreateOrderInput,
  now: string,
): Promise<{ order: StoreOrder; checkout?: PaymentIntentResult['checkout'] }> => {
  const gateway = getActiveGateway();
  const intent = await gateway.createIntent({
    orderId: newId('req'),
    amountPaise: input.amountPaise,
    currency: input.currency || 'INR',
    itemTitle: input.itemTitle,
    buyerId: input.buyerId,
    buyerName: input.buyerName,
    buyerEmail: input.buyerEmail,
    sellerId: input.sellerId,
  });
  return { order: buildOrder(input, intent, now), checkout: intent.checkout };
};

export const updateOrderStatus = (
  orders: StoreOrder[],
  orderId: string,
  status: OrderStatus,
  now: string,
  patch: Partial<StoreOrder> = {},
): StoreOrder[] =>
  orders.map((o) =>
    o.id === orderId ? { ...o, ...patch, status, updatedAt: now } : o,
  );

/** Gateway checkout se aaya payload verify karo (manual me always ok). */
export const verifyOrderPayment = async (
  order: StoreOrder,
  payload?: Record<string, unknown>,
): Promise<{ ok: boolean; paymentId?: string; error?: string }> => {
  const gateway = getActiveGateway();
  if (order.amountPaise === 0) return { ok: true, paymentId: `free_${order.id}` };
  if (!gateway.verifyPayment) return { ok: true };
  return gateway.verifyPayment({
    orderId: order.id,
    gatewayOrderId: order.gatewayOrderId,
    payload,
  });
};

/* --------------------------------------------------------- entitlements */

/** Jin items ka access mil gaya (free turant, paid payment ke baad). */
export const entitledItemIds = (orders: StoreOrder[]): string[] =>
  Array.from(
    new Set(orders.filter((o) => o.status === 'paid').map((o) => o.itemId)),
  );

export const ownsItem = (orders: StoreOrder[], itemId: string): boolean =>
  orders.some((o) => o.itemId === itemId && o.status === 'paid');

export const pendingOrderFor = (
  orders: StoreOrder[],
  itemId: string,
): StoreOrder | undefined =>
  orders.find((o) => o.itemId === itemId && (o.status === 'pending' || o.status === 'created'));

/* ----------------------------------------------------------------- reviews */

export const loadReviews = (uid: string): StoreReview[] =>
  readCache(reviewKey(uid), uid);

export const saveReviews = (uid: string, rows: StoreReview[]): void => {
  writeCache(reviewKey(uid), uid, rows);
  void upsertCollection('storeReviews', rows as unknown as Record<string, unknown>[]);
};

export const fetchReviews = async (): Promise<StoreReview[]> => {
  if (getStorageMode() !== 'supabase') return [];
  return fetchCollection<StoreReview>('storeReviews');
};

/** Rating sirf wahi de sakta hai jiska paid order ho — ek order, ek rating. */
export const canReview = (
  orders: StoreOrder[],
  reviews: StoreReview[],
  itemId: string,
  userId: string,
): boolean =>
  orders.some((o) => o.itemId === itemId && o.buyerId === userId && o.status === 'paid') &&
  !reviews.some((r) => r.itemId === itemId && r.userId === userId);

export const buildReview = (
  order: StoreOrder,
  rating: number,
  text: string,
  now: string,
): StoreReview => ({
  id: newId('rev'),
  itemId: order.itemId,
  orderId: order.id,
  userId: order.buyerId,
  userName: order.buyerName,
  rating: Math.min(5, Math.max(1, Math.round(rating))),
  text: text.trim() || undefined,
  createdAt: now,
});

export const ratingForItem = (
  reviews: StoreReview[],
  itemId: string,
): { rating: number; count: number } => {
  const mine = reviews.filter((r) => r.itemId === itemId);
  if (mine.length === 0) return { rating: 0, count: 0 };
  const sum = mine.reduce((acc, r) => acc + r.rating, 0);
  return { rating: Math.round((sum / mine.length) * 10) / 10, count: mine.length };
};

/* ------------------------------------------------------- seller dashboard */

export const computeSellerStats = (
  orders: StoreOrder[],
  reviews: StoreReview[],
  sellerId: string,
): SellerStats => {
  const mine = orders.filter((o) => o.sellerId === sellerId);
  const paid = mine.filter((o) => o.status === 'paid');
  const grossPaise = paid.reduce((acc, o) => acc + o.amountPaise, 0);
  const platformFeePaise = paid.reduce((acc, o) => acc + o.platformFeePaise, 0);
  const netPaise = paid.reduce((acc, o) => acc + o.sellerEarningPaise, 0);
  const itemIds = new Set(mine.map((o) => o.itemId));
  const itemReviews = reviews.filter((r) => itemIds.has(r.itemId));
  const ratingSum = itemReviews.reduce((acc, r) => acc + r.rating, 0);
  return {
    grossPaise,
    platformFeePaise,
    netPaise,
    paidOrders: paid.length,
    booksSold: new Set(paid.map((o) => o.itemId)).size,
    avgRating:
      itemReviews.length > 0
        ? Math.round((ratingSum / itemReviews.length) * 10) / 10
        : 0,
    ratingCount: itemReviews.length,
  };
};

/** Seller ke apne books (store ki list se) — panel me "Meri books" ke liye. */
export const sellerItems = <T extends { authorId?: string; sellerId?: string }>(
  items: T[],
  sellerId: string,
): T[] => items.filter((i) => (i.authorId || i.sellerId) === sellerId);

/** Seller ka apna order list (uski books ke orders). */
export const sellerOrders = (orders: StoreOrder[], sellerId: string): StoreOrder[] =>
  orders.filter((o) => o.sellerId === sellerId);

/* ---------------------------------------------------------------- payouts */

export const loadPayouts = (uid: string): StorePayout[] => readCache(payoutKey(uid), uid);

export const savePayouts = (
  uid: string,
  rows: StorePayout[],
  opts: { cloud?: boolean } = {},
): void => {
  writeCache(payoutKey(uid), uid, rows);
  if (opts.cloud === false) return;
  // RLS insert sirf apne payout ka deta hai — doosre seller ke rows cloud par
  // nahi bhejte (warna poora batch reject ho jata).
  const mine = rows.filter((p) => p.sellerId === uid);
  if (mine.length === 0) return;
  void upsertCollection('storePayouts', mine as unknown as Record<string, unknown>[]);
};

export const fetchPayouts = async (): Promise<StorePayout[]> => {
  if (getStorageMode() !== 'supabase') return [];
  return fetchCollection<StorePayout>('storePayouts');
};

export const buildPayout = (
  sellerId: string,
  amountPaise: number,
  from: string,
  to: string,
  now: string,
): StorePayout => ({
  id: newId('po'),
  sellerId,
  amountPaise,
  status: 'pending',
  periodFrom: from,
  periodTo: to,
  createdAt: now,
});

/**
 * Kitna paisa payout ke liye taiyar hai = kamai (net) − jo pehle se maanga/
 * bheja gaya. Kabhi negative nahi — paisa aage nahi khinch sakte.
 */
export const availableForPayout = (
  orders: StoreOrder[],
  payouts: StorePayout[],
  sellerId: string,
): number => {
  const net = computeSellerStats(orders, [], sellerId).netPaise;
  const claimed = payouts
    .filter((p) => p.sellerId === sellerId)
    .reduce((acc, p) => acc + p.amountPaise, 0);
  return Math.max(0, net - claimed);
};

export const payoutSummary = (payouts: StorePayout[]) => ({
  pendingPaise: payouts
    .filter((p) => p.status === 'pending')
    .reduce((a, p) => a + p.amountPaise, 0),
  paidPaise: payouts
    .filter((p) => p.status === 'paid')
    .reduce((a, p) => a + p.amountPaise, 0),
});
