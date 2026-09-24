/**
 * READY-MADE RAZORPAY ADAPTER (template — copy karke `razorpay.ts` banao)
 * =======================================================================
 * Store ka poora code isse pehle se taiyar hai — sirf:
 *
 *   1. Ye file `razorpay.ts` naam se save karo (Template suffix hata do).
 *   2. `src/services/payments/index.ts` me do line:
 *        import { razorpayGateway } from './adapters/razorpay';
 *        registerPaymentGateway(razorpayGateway);
 *   3. Env me keys daalo (Vercel → Settings → Environment Variables):
 *        VITE_RAZORPAY_KEY_ID=rzp_live_xxx
 *   4. Server par 2 endpoint banao (niche comment me skeleton hai):
 *        POST /api/payments/razorpay/order   → gateway order banata hai
 *        POST /api/payments/razorpay/verify  → signature verify karta hai
 *
 * Bas. Uske baad har paid book ka checkout Razorpay se chalega, order
 * `paid` hote hi student ko access mil jayega aur seller panel me earning
 * dikhne lagegi — store ka baaki code bilkul nahi badlega.
 */

import type {
  PaymentGateway,
  PaymentIntentRequest,
  PaymentIntentResult,
  PaymentVerifyRequest,
  VerifyResult,
  RefundResult,
} from '../types';

const KEY_ID = String(import.meta.env?.VITE_RAZORPAY_KEY_ID || '').trim();
/** Order banane ke liye secret server par hi rahega — browser me kabhi nahi. */
const ORDER_ENDPOINT = '/api/payments/razorpay/order';
const VERIFY_ENDPOINT = '/api/payments/razorpay/verify';
const REFUND_ENDPOINT = '/api/payments/razorpay/refund';

export const razorpayGateway: PaymentGateway = {
  id: 'razorpay',
  label: 'Razorpay (UPI / Card / Netbanking)',

  isConfigured: () => KEY_ID.length > 0,

  createIntent: async (req: PaymentIntentRequest): Promise<PaymentIntentResult> => {
    // Order server par banta hai (secret wahan hai), paisa paise me hi bhejte hain.
    const res = await fetch(ORDER_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        orderId: req.orderId,
        amountPaise: req.amountPaise,
        currency: req.currency,
        itemTitle: req.itemTitle,
        buyerId: req.buyerId,
        sellerId: req.sellerId,
      }),
    });
    if (!res.ok) throw new Error('Payment gateway order nahi ban paya');
    const data = (await res.json()) as { id: string; amount: number; currency: string };

    return {
      gateway: 'razorpay',
      gatewayOrderId: data.id,
      checkout: {
        provider: 'razorpay',
        payload: {
          key: KEY_ID,
          order_id: data.id,
          amount: data.amount,
          currency: data.currency,
          name: 'School Connect',
          description: req.itemTitle,
          prefill: { name: req.buyerName, email: req.buyerEmail || '' },
        },
      },
    };
  },

  verifyPayment: async (req: PaymentVerifyRequest): Promise<VerifyResult> => {
    const res = await fetch(VERIFY_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        orderId: req.orderId,
        razorpayOrderId: req.gatewayOrderId,
        ...(req.payload || {}), // razorpay_payment_id / razorpay_signature
      }),
    });
    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      paymentId?: string;
      error?: string;
    };
    return {
      ok: Boolean(data.ok),
      paymentId: data.paymentId,
      error: data.error,
    };
  },

  refund: async (orderId: string, amountPaise: number): Promise<RefundResult> => {
    const res = await fetch(REFUND_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ orderId, amountPaise }),
    });
    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      refundId?: string;
      error?: string;
    };
    return { ok: Boolean(data.ok), refundId: data.refundId, error: data.error };
  },
};

/**
 * SERVER SIDE (server.ts) — secret sirf yahan:
 *
 *   app.post('/api/payments/razorpay/order', requireAuth, async (req, res) => {
 *     const auth = Buffer.from(`${KEY_ID}:${KEY_SECRET}`).toString('base64');
 *     const r = await fetch('https://api.razorpay.com/v1/orders', {
 *       method: 'POST',
 *       headers: { Authorization: `Basic ${auth}`, 'Content-Type': 'application/json' },
 *       body: JSON.stringify({
 *         amount: req.body.amountPaise,      // paise
 *         currency: req.body.currency || 'INR',
 *         receipt: req.body.orderId,
 *         notes: { buyerId: req.body.buyerId, sellerId: req.body.sellerId },
 *       }),
 *     });
 *     res.status(r.status).json(await r.json());
 *   });
 *
 *   // verify: HMAC-SHA256(order_id + "|" + payment_id, KEY_SECRET) === signature
 *   // sahi hone par order status 'paid' karo (service role se).
 */
