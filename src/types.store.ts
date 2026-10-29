import type { ResourceItem } from './types';

/**
 * Book Store ka poora backend contract.
 *
 * Paise hamesha **paise (integer)** me rakhe gaye hain (₹299 = 29900) — float
 * se paisa kabhi galti nahi karega. Gateway badalna ho to sirf
 * `src/services/payments/` me ek naya adapter file add karna hai; order,
 * entitlement, review aur seller earnings ka code wahi ka wahi rahega.
 */

export type OrderStatus =
  | 'created' // order record ban gaya, gateway ko bheja nahi gaya
  | 'pending' // gateway order ban gaya, payment ka intezaar
  | 'paid' // paisa mil gaya — student ko access milta hai
  | 'failed'
  | 'refund_review' // gateway result unclear — access is paused until a verified reconciliation
  | 'refunded'
  | 'cancelled';

export interface StoreOrder {
  id: string;
  itemId: string;
  itemTitle: string;
  buyerId: string;
  buyerName: string;
  sellerId: string;
  /** 0 ka matlab free material. */
  amountPaise: number;
  currency: string;
  status: OrderStatus;
  /** Kaunse gateway se payment hua ('manual', 'razorpay', 'stripe' …) */
  gateway: string;
  gatewayOrderId?: string;
  gatewayPaymentId?: string;
  /** Server-written provider refund reference; its presence alone is not a processed status. */
  refundReference?: string;
  /** Platform commission (PLATFORM_FEE_PCT) — seller earning isse kam hoti hai. */
  platformFeePaise: number;
  sellerEarningPaise: number;
  createdAt: string;
  updatedAt: string;
  /** Buyer ne "problem hai" report kiya? ('none' default — kabhi issue hi nahi hua) */
  supportStatus?: 'none' | 'open' | 'resolved';
  /** Buyer ka complaint text (jab supportStatus 'open'/'resolved' ho). */
  supportNote?: string;
  /** Seller/admin ne kya kiya/bola — buyer ko yahi dikhta hai. */
  supportResolution?: string;
  /** Refund kab process hua — sirf status 'refunded' hone par set. */
  refundedAt?: string;
  /** Provider-confirmed failure text saved by the server, never client supplied. */
  paymentFailureReason?: string;
}

/** Sirf wahi log rating de sakte hain jinhone book li hai (paid order). */
export interface StoreReview {
  id: string;
  itemId: string;
  orderId: string;
  userId: string;
  userName: string;
  rating: number; // 1..5
  text?: string;
  createdAt: string;
}

export type PayoutStatus = 'pending' | 'paid';

export interface StorePayout {
  id: string;
  sellerId: string;
  amountPaise: number;
  status: PayoutStatus;
  periodFrom: string;
  periodTo: string;
  createdAt: string;
}

export type SellerStats = {
  /** Kul bikri (gross) */
  grossPaise: number;
  /** Platform commission */
  platformFeePaise: number;
  /** Seller ke account me jaane wali rakam */
  netPaise: number;
  paidOrders: number;
  booksSold: number;
  avgRating: number;
  ratingCount: number;
};

/** Store item = wahi ResourceItem, bas store ke liye kuch extra flags. */
export type StoreItem = ResourceItem & {
  /** Auto-checklist ke baad hi global store me dikhta hai. */
  approvalStatus?: 'draft' | 'approved' | 'rejected';
  /** false = sirf school library me, global store me nahi. */
  storeVisible?: boolean;
};

/**
 * Platform commission — abhi ek jagah defined hai, baad me admin setting ban
 * sakti hai. Badalne se purane orders ka hisaab nahi badalta (wo apne waqt ka
 * fee store karte hain).
 */
export const PLATFORM_FEE_PCT = 15;

export const paiseToRupees = (paise: number): number => Math.round(paise) / 100;

/** 'Free' / '₹299' / '299' sabko paise me badalta hai. */
export const parsePriceToPaise = (price?: string | number | null): number => {
  if (typeof price === 'number') return Number.isFinite(price) ? Math.round(price) : 0;
  const raw = String(price ?? '').trim().toLowerCase();
  if (!raw || raw === 'free' || raw === '0') return 0;
  // FIRST number only. Stripping every non-digit used to glue the two halves of
  // a range together: a seller typing "₹299 – ₹499" had a ₹2,99,499 order
  // created for it (and the rail's earnings badge showed the same invention).
  // A range means "starting at", so the first figure is the asking price.
  const match = raw.replace(/,/g, '').match(/\d+(?:\.\d+)?/);
  if (!match) return 0;
  const num = Number(match[0]);
  if (!Number.isFinite(num) || num <= 0) return 0;
  return Math.round(num * 100);
};

/**
 * Item ka price label. String ('₹299' / 'Free') ya **paise** (number) dono chalte
 * hain. Paise ko seedha label me badalna ho (earning, refund) to `formatPaise`.
 */
export const formatPrice = (price?: string | number | null): string => {
  const paise = parsePriceToPaise(price);
  return paise === 0 ? 'Free' : formatPaise(paise);
};

/** Paise → '₹254.15' (paise ho to), warna '₹254'. */
export const formatPaise = (paise: number): string => {
  const value = Number.isFinite(paise) ? paise / 100 : 0;
  const rounded = Math.round(value * 100) / 100;
  const text = Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(2);
  return `₹${text}`;
};

export const isFreeItem = (item: Pick<ResourceItem, 'price'>): boolean =>
  parsePriceToPaise(item.price) === 0;
