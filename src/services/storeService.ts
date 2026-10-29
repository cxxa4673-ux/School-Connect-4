import { fetchCollection, upsertCollection, upsertCollectionResult } from './dataService';
import { getStorageMode } from '../lib/config';
import { authorizedFetch } from './serverAuth';
import {
  PLATFORM_FEE_PCT,
  parsePriceToPaise,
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
/**
 * Device-level order log.
 *
 * Supabase mode me seller apne orders cloud se padhta hai (RLS). Local/demo
 * mode me koi server nahi hota — agar order sirf buyer ki key me likha jaye to
 * seller panel hamesha khali dikhta hai aur "Payment received" ka koi rasta hi
 * nahi bachta. Isliye har order ek shared log me bhi jata hai, aur dono taraf
 * (buyer + seller) wahi log padhte hain.
 */
const ALL_ORDERS_KEY = 'sc_store_orders_v1_all';
const reviewKey = (uid: string) => `sc_store_reviews_v1_${uid}`;
/** Reviews bhi device log me — warna kisi student ki rating sirf usi ke phone
 *  par rehti aur store me koi doosra use dekh hi nahi sakta. */
const ALL_REVIEWS_KEY = 'sc_store_reviews_v1_all';
const payoutKey = (uid: string) => `sc_store_payouts_v1_${uid}`;

/**
 * Order/review/payout id — inme se ek ('req_...') seedha UPI payment ke
 * 'note'/reference tak jaata hai (`src/services/payments/adapters/upi.ts`
 * ka `noteFor`), jise seller ka phone-automation webhook wapas padh kar
 * "yahi order paid hua" decide karta hai. Isliye ye id guessable NAHI honi
 * chahiye — pehle sirf `Math.random()` (non-cryptographic, predictable)
 * + public timestamp istemal hota tha, jisse kisi aur ka pending order ka
 * note guess/brute-force karna easier tha. `crypto.randomUUID()` (har modern
 * browser me hai) se cryptographically strong id milti hai.
 */
const newId = (prefix: string): string => {
  const c = (globalThis as { crypto?: Crypto }).crypto;
  if (c && typeof c.randomUUID === 'function') {
    return `${prefix}_${c.randomUUID().replace(/-/g, '')}`;
  }
  // Bahut purana browser jahan Web Crypto na ho — kai random chunks jod kar
  // entropy badhayi, akele ek `Math.random()` jitni predictable nahi.
  const rand = () => Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now().toString(36)}${rand()}${rand()}${rand()}`;
};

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

/** Is device par likhe gaye saare orders (buyer aur seller dono ke liye). */
export const loadAllOrders = (): StoreOrder[] => {
  try {
    const raw = localStorage.getItem(ALL_ORDERS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as StoreOrder[]) : [];
  } catch {
    return [];
  }
};

/**
 * Ek hi order ki do copies ho sakti hain (buyer ki cache + device log). Jeetne
 * wali **jo baad me update hui** wo hai (`updatedAt`), warna aakhri copy — warna
 * purana 'pending' naya 'paid' ko dhak deta hai aur student ko access nahi milta.
 */
const mergeOrders = (a: StoreOrder[], b: StoreOrder[]): StoreOrder[] => {
  const byId = new Map<string, StoreOrder>();
  for (const o of [...a, ...b]) {
    const prev = byId.get(o.id);
    if (!prev) {
      byId.set(o.id, o);
      continue;
    }
    const prevAt = String(prev.updatedAt || prev.createdAt || '');
    const nextAt = String(o.updatedAt || o.createdAt || '');
    // Barabar waqt par PEHLI copy jeetati hai (caller jo upar rakhta hai wahi).
    byId.set(o.id, nextAt > prevAt ? { ...prev, ...o } : prev);
  }
  return [...byId.values()];
};

/** Device log me orders likho (seller ke status-update ke liye). */
export const saveDeviceOrders = (rows: StoreOrder[]): void => persistAllOrders(rows);

const persistAllOrders = (rows: StoreOrder[]): void => {
  try {
    localStorage.setItem(ALL_ORDERS_KEY, JSON.stringify(mergeOrders(loadAllOrders(), rows)));
  } catch {
    /* storage full/private — cloud hi source of truth rahega */
  }
};

/**
 * Apne orders: buyer ke apne (per-uid cache) + device log jisme wo buyer hai
 * (isi se seller ka "paid" mark karte hi buyer ki list apne aap update hoti hai).
 */
export const loadOrders = (uid: string): StoreOrder[] =>
  mergeOrders(
    readCache<StoreOrder>(orderKey(uid), uid),
    loadAllOrders().filter((o) => o.buyerId === uid),
  );

/**
 * Order list save karo. Cloud write me sirf **apne** (buyer) orders jate hain —
 * RLS insert sirf buyer ko deta hai, aur seller ke order uske buyer ne banaye
 * hote hain. Seller ki taraf ka status change server endpoint se hota hai
 * (`/api/payments/store/orders/mark-paid`), isliye `cloud: false` pass hota hai.
 */
export const saveOrders = (
  uid: string,
  rows: StoreOrder[],
  opts: { cloud?: boolean } = {},
): void => {
  writeCache(orderKey(uid), uid, rows);
  // Device log har baar update hota hai (seller panel isi se chalta hai).
  persistAllOrders(rows);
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

/* --------------------------------------------------------- entitlements */

/** Jin items ka access mil gaya (free turant, paid payment ke baad). */
export const entitledItemIds = (orders: StoreOrder[]): string[] =>
  Array.from(
    new Set(orders.filter((o) => o.status === 'paid').map((o) => o.itemId)),
  );

export const ownsItem = (orders: StoreOrder[], itemId: string): boolean =>
  orders.some((o) => o.itemId === itemId && o.status === 'paid');

/**
 * Jin items ka right khatam ho gaya — refund settle, order cancel, payment fail.
 *
 * `refund_review` jaan-boojh kar chhoda hai: gateway ka jawab atka hua hai, paisa
 * abhi seller ke paas hai, isliye buyer ko tab tak access se lock nahi karte.
 */
const REVOKING_ORDER_STATUSES: ReadonlyArray<StoreOrder['status']> = ['refunded', 'cancelled', 'failed'];

export const revokedItemIds = (orders: StoreOrder[]): string[] =>
  Array.from(
    new Set(
      orders
        .filter((o) => REVOKING_ORDER_STATUSES.includes(o.status))
        // Ek hi item ke do order ho sakte hain: refund wala purana, dobara kharida
        // naya. Paid order ho to right zinda hai.
        .filter((o) => !orders.some((other) => other.itemId === o.itemId && other.status === 'paid'))
        .map((o) => o.itemId),
    ),
  );

/**
 * "Mere paas hai" ka single sach.
 *
 * Profile ka `purchasedItems` array append-only hai — kharidne par judta hai,
 * refund par kabhi nahi hatte — isliye refund ke baad bhi book grid me "Owned"
 * dikhti rehti thi, Meri Study me ginti me bani rehti thi, aur file khulti rehti
 * thi. Yahan refunded `purchasedItems` ko order status se kaat dete hain.
 */
export const ownedItemIds = (
  purchasedItems: ReadonlyArray<string> | undefined,
  orders: StoreOrder[],
): string[] => {
  const revoked = new Set(revokedItemIds(orders));
  return Array.from(
    new Set([...entitledItemIds(orders), ...(purchasedItems || [])].filter((id) => !revoked.has(id))),
  );
};

export const pendingOrderFor = (
  orders: StoreOrder[],
  itemId: string,
): StoreOrder | undefined =>
  orders.find((o) => o.itemId === itemId && (o.status === 'pending' || o.status === 'created'));

/**
 * Jis item ka sabse naya order cancel ho gaya ho use lauta do.
 *
 * Isse pata chalta hai ki student ko dobara kharidne dena hai: cancel ke baad
 * "payment pending" ka pehra hat jata hai, warna ek baar cancel hone par item
 * hamesha ke liye atak jata (na access, na dobara kharidne ka rasta).
 */
export const cancelledOrderFor = (
  orders: StoreOrder[],
  itemId: string,
  buyerId: string,
): StoreOrder | undefined => {
  const mine = orders
    .filter((o) => o.itemId === itemId && (!buyerId || o.buyerId === buyerId))
    .sort(
      (a, b) =>
        Date.parse(String(b.updatedAt || b.createdAt || '')) -
        Date.parse(String(a.updatedAt || a.createdAt || '')),
    );
  return mine[0]?.status === 'cancelled' ? mine[0] : undefined;
};

/**
 * Seller pending order cancel karta hai (paisa aaya hi nahi).
 *
 * `updatedAt` ko purane waqt se aage badhate hain — mergeOrders isi par
 * jeetne wali copy chunta hai, warna purana 'pending' record wapas zinda ho
 * sakta hai. Paid/failed order par koi asar nahi (cancel sirf awaiting
 * payment par chalta hai), isliye entitlement kabhi nahi tootta.
 */
export const cancelOrder = (
  orders: StoreOrder[],
  orderId: string,
  now: string = new Date().toISOString(),
): StoreOrder[] =>
  orders.map((o) => {
    if (o.id !== orderId) return o;
    if (o.status !== 'pending' && o.status !== 'created') return o;
    const prev = Date.parse(String(o.updatedAt || o.createdAt || ''));
    const stamp = Date.parse(now);
    const at = Number.isFinite(prev) && Number.isFinite(stamp) && stamp <= prev
      ? new Date(prev + 1).toISOString()
      : now;
    return { ...o, status: 'cancelled' as OrderStatus, updatedAt: at };
  });

/**
 * Kitni der tak bina payment ke 'pending'/'created' order pada rehta hai
 * uske baad buyer khud use expire kar sakta hai (server route:
 * `/api/payments/store/orders/expire`, jo age dobara check karta hai —
 * yahan sirf UI ke liye hai).
 */
export const PENDING_ORDER_EXPIRY_HOURS = 48;

/** Kya ye pending order itna purana ho gaya ki buyer use khud expire kar sake? */
export const isExpiredPending = (
  order: Pick<StoreOrder, 'status' | 'createdAt'>,
  now: string = new Date().toISOString(),
): boolean => {
  if (order.status !== 'pending' && order.status !== 'created') return false;
  const createdAt = Date.parse(order.createdAt || '');
  const stamp = Date.parse(now);
  if (!Number.isFinite(createdAt) || !Number.isFinite(stamp)) return false;
  return (stamp - createdAt) / 3_600_000 >= PENDING_ORDER_EXPIRY_HOURS;
};

/** Refund ke baad local state turant update (server call caller karta hai). */
export const refundOrderLocal = (
  orders: StoreOrder[],
  orderId: string,
  now: string = new Date().toISOString(),
): StoreOrder[] =>
  orders.map((o) =>
    o.id === orderId ? { ...o, status: 'refunded' as OrderStatus, refundedAt: now, updatedAt: now } : o,
  );

/** Buyer ne "problem hai" report kiya — local state turant update. */
export const raiseOrderIssueLocal = (
  orders: StoreOrder[],
  orderId: string,
  note: string,
  now: string = new Date().toISOString(),
): StoreOrder[] =>
  orders.map((o) =>
    o.id === orderId
      ? { ...o, supportStatus: 'open' as const, supportNote: note, supportResolution: undefined, updatedAt: now }
      : o,
  );

/** Seller/admin ne resolve kar diya — local state turant update. */
export const resolveOrderIssueLocal = (
  orders: StoreOrder[],
  orderId: string,
  resolution: string,
  now: string = new Date().toISOString(),
): StoreOrder[] =>
  orders.map((o) =>
    o.id === orderId
      ? { ...o, supportStatus: 'resolved' as const, supportResolution: resolution, updatedAt: now }
      : o,
  );

/* ----------------------------------------------------- paid file (private) */

/**
 * Paid/school material ka file URL `store_content` me rehta hai, kyunki
 * `marketplace_items.url` har signed-in user ko dikhta hai (store catalog) —
 * usme rakhne ka matlab tha "bina kharide bhi link mil gaya". RLS sirf
 * kharidne wale / author / us school ko ye row deta hai.
 *
 * Local/demo mode me cloud nahi hota, isliye wahan item.url hi file hai.
 */
export type StoreContentRow = { itemId: string; url: string };

/** Kya file URL chhupana chahiye? (cloud par paid/school material ke liye haan) */
export const usesPrivateContent = (opts: {
  cloud?: boolean;
  price?: string;
  audience?: string;
} = {}): boolean => {
  const cloud = opts.cloud ?? getStorageMode() === 'supabase';
  if (!cloud) return false;
  const paid = !isFreePrice(opts.price);
  const school = String(opts.audience || '') === 'school';
  return paid || school;
};

const isFreePrice = (price?: string): boolean => {
  // Same parser the checkout charges with. A local digit-stripper disagreed with
  // it on text like "Free for class 9" (digits "9" → "paid"), which hid a free
  // item's file behind the paid-material gate.
  return parsePriceToPaise(price) === 0;
};

/** Apne material ka file URL (owner) private table me likho. */
export const saveItemContent = async (itemId: string, url: string): Promise<boolean> => {
  if (!itemId || !url) return false;
  if (getStorageMode() !== 'supabase') return false;
  const res = await upsertCollectionResult('storeContent', [
    { itemId, url, updatedAt: new Date().toISOString() },
  ]);
  return res.ok;
};

/** Jis item ka URL is caller ko dekhne ka haq hai — nahi to null. */
export const fetchItemContentUrl = async (itemId: string): Promise<string | null> => {
  if (!itemId || getStorageMode() !== 'supabase') return null;
  try {
    const rows = await fetchCollection<StoreContentRow>('storeContent');
    const hit = rows.find((r) => String(r.itemId) === itemId);
    return hit?.url ? String(hit.url) : null;
  } catch {
    return null;
  }
};

/**
 * Fresh download link from the server, or null if this deployment cannot give
 * one.
 *
 * The URL saved on a listing is a *stored* signed link. That was fine when the
 * backend was Supabase (a link can be signed for a year), but an S3-compatible
 * bucket caps a presigned URL at 7 days — and a book bought last year must
 * still open. Asking the server re-signs on demand AND re-checks that this
 * account is entitled, which a stored URL can never do.
 *
 * Every failure path returns null on purpose: the caller then falls back to the
 * stored URL, so an older deployment (no /api/storage/link route) or a local
 * mode still opens files exactly as before.
 */
export const fetchFreshContentUrl = async (itemId: string): Promise<string | null> => {
  if (!itemId || getStorageMode() !== 'supabase') return null;
  try {
    const res = await authorizedFetch(
      `/api/storage/link?listingId=${encodeURIComponent(itemId)}`,
    );
    if (!res.ok) return null;
    const body = (await res.json().catch(() => null)) as { url?: string } | null;
    return body?.url ? String(body.url) : null;
  } catch {
    return null;
  }
};

/**
 * Item kholne ka URL: fresh link pehle, phir private content, warna listing ka
 * url. UI ko sirf yahi call karna hai — kahin bhi seedha `item.url` use na ho.
 */
export const contentUrlFor = async (item: {
  id: string;
  url?: string;
}): Promise<string | null> => {
  const fresh = await fetchFreshContentUrl(item.id);
  if (fresh) return fresh;
  const privateUrl = await fetchItemContentUrl(item.id);
  if (privateUrl) return privateUrl;
  const inline = String(item.url || '').trim();
  return inline || null;
};

/* ----------------------------------------------------------------- reviews */

export const loadReviews = (uid: string): StoreReview[] =>
  readCache(reviewKey(uid), uid);

/** Is device par likhi gayi saari ratings (sabhi students ki). */
export const loadAllReviews = (): StoreReview[] => {
  try {
    const raw = localStorage.getItem(ALL_REVIEWS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as StoreReview[]) : [];
  } catch {
    return [];
  }
};

const persistAllReviews = (rows: StoreReview[]): void => {
  try {
    // Ek review ek hi baar — pehli copy pakki (review badalta nahi).
    const byId = new Map<string, StoreReview>();
    for (const r of [...loadAllReviews(), ...rows]) if (!byId.has(r.id)) byId.set(r.id, r);
    localStorage.setItem(ALL_REVIEWS_KEY, JSON.stringify([...byId.values()]));
  } catch {
    /* storage band — cloud hi source of truth */
  }
};

/** Device log me reviews likho (test/seed ke liye). */
export const saveDeviceReviews = (rows: StoreReview[]): void => persistAllReviews(rows);

/** Item par sabki ratings: apni cache ∪ device log (duplicate id ek baar). */
export const reviewsForItem = (uid: string, itemId: string): StoreReview[] => {
  const byId = new Map<string, StoreReview>();
  for (const r of [...loadReviews(uid), ...loadAllReviews()]) {
    if (r.itemId === itemId && !byId.has(r.id)) byId.set(r.id, r);
  }
  return [...byId.values()].sort(
    (a, b) => Date.parse(String(b.createdAt || '')) - Date.parse(String(a.createdAt || '')),
  );
};

export const saveReviews = (uid: string, rows: StoreReview[]): void => {
  writeCache(reviewKey(uid), uid, rows);
  persistAllReviews(rows);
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
 * Seller ka payout hisaab — aur uska ulta bhi.
 *
 * `available = max(0, earned − claimed)` par rukna aadha sach tha: agar seller
 * ka payout pehle ho chuka ho aur baad me wahi order refund ho jaye, to earned
 * gir jata hai, claimed wahi rehta hai, aur farq `max(0, …)` me gayab ho jata
 * tha — platform ne jitna zyada diya, wo kahin dikhta hi nahi tha. Isliye ab
 * `debtPaise` bhi lautate hain, aur seller ko app me dikhta hai.
 */
export const payoutPosition = (
  orders: StoreOrder[],
  payouts: StorePayout[],
  sellerId: string,
): { earnedPaise: number; claimedPaise: number; availablePaise: number; debtPaise: number } => {
  const earnedPaise = computeSellerStats(orders, [], sellerId).netPaise;
  const claimedPaise = payouts
    .filter((p) => p.sellerId === sellerId)
    // `pending` bhi "claimed" hai: wo paisa maanga ja chuka hai, dobara nahi
    // maanga ja sakta — warna ek hi kamai par do payout requests ban jatin.
    .reduce((acc, p) => acc + p.amountPaise, 0);
  const diff = earnedPaise - claimedPaise;
  return {
    earnedPaise,
    claimedPaise,
    availablePaise: Math.max(0, diff),
    debtPaise: Math.max(0, -diff),
  };
};

/** Kitna paisa payout ke liye taiyar hai (kabhi negative nahi). */
export const availableForPayout = (
  orders: StoreOrder[],
  payouts: StorePayout[],
  sellerId: string,
): number => payoutPosition(orders, payouts, sellerId).availablePaise;

export const payoutSummary = (payouts: StorePayout[]) => ({
  pendingPaise: payouts
    .filter((p) => p.status === 'pending')
    .reduce((a, p) => a + p.amountPaise, 0),
  paidPaise: payouts
    .filter((p) => p.status === 'paid')
    .reduce((a, p) => a + p.amountPaise, 0),
});
