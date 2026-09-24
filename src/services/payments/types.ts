/**
 * Payment gateway adapter contract.
 *
 * Naya gateway jodna ho (Razorpay / Stripe / Cashfree / PayU…) to bas yahan
 * ka interface implement karke `registerPaymentGateway()` call kar dena —
 * order, entitlement, review aur seller-earnings ka code bilkul nahi badlega.
 * Kabhi bhi gateway badla ja sakta hai, ya ek saath do chal sakte hain.
 */

export interface PaymentIntentRequest {
  orderId: string;
  amountPaise: number;
  currency: string;
  itemTitle: string;
  buyerId: string;
  buyerName: string;
  buyerEmail?: string;
  sellerId: string;
}

export interface PaymentIntentResult {
  gateway: string;
  gatewayOrderId: string;
  /** Client checkout ke liye data (Razorpay: key + options; Stripe: session id). */
  checkout?: { provider: string; payload: Record<string, unknown> };
  /** true = paisa is waqt hi confirm ho gaya (free item / offline settle). */
  settled?: boolean;
}

export interface PaymentVerifyRequest {
  orderId: string;
  gatewayOrderId?: string;
  /** Gateway ke checkout se aaya payload (signature etc.) — jaisa aaya waisa. */
  payload?: Record<string, unknown>;
}

export interface VerifyResult {
  ok: boolean;
  paymentId?: string;
  error?: string;
}

export interface RefundResult {
  ok: boolean;
  refundId?: string;
  error?: string;
}

export interface PaymentGateway {
  id: string;
  label: string;
  /** Env keys mil gayi hain? (false = is gateway ko skip karo) */
  isConfigured(): boolean;
  createIntent(req: PaymentIntentRequest): Promise<PaymentIntentResult>;
  /** Checkout ke baad signature/paisa verify — na ho to undefined. */
  verifyPayment?(req: PaymentVerifyRequest): Promise<VerifyResult>;
  refund?(orderId: string, amountPaise: number): Promise<RefundResult>;
}

/**
 * Order banane ke liye chhota request — `store.createOrder()` isko banata hai
 * aur active gateway ko de deta hai.
 */
export type CreateOrderInput = {
  itemId: string;
  itemTitle: string;
  buyerId: string;
  buyerName: string;
  buyerEmail?: string;
  sellerId: string;
  amountPaise: number;
  currency?: string;
};
