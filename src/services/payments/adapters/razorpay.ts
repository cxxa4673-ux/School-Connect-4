/**
 * RAZORPAY ADAPTER — activated
 * =======================================================================
 * Registered in `src/services/payments/index.ts`. Server routes
 * (`src/server/paymentRoutes.ts`) already exist and are wired in
 * `server.ts`. To go live, only env vars are needed (no code change):
 *
 *   RAZORPAY_KEY_ID=rzp_live_xxx        (server — order creation)
 *   RAZORPAY_KEY_SECRET=xxxxxxxxxxxxx   (server — never sent to browser)
 *   VITE_RAZORPAY_KEY_ID=rzp_live_xxx   (client — same as RAZORPAY_KEY_ID)
 *
 * Without these env vars, `isConfigured()` returns false and the app
 * automatically falls back to the free manual/offline gateway — nothing
 * breaks either way.
 */

import type {
  PaymentGateway,
  PaymentIntentRequest,
  PaymentIntentResult,
  PaymentVerifyRequest,
  VerifyResult,
} from '../types';

const KEY_ID = String(import.meta.env?.VITE_RAZORPAY_KEY_ID || '').trim();
/** Order banane ke liye secret server par hi rahega — browser me kabhi nahi. */
const ORDER_ENDPOINT = '/api/payments/razorpay/order';
const VERIFY_ENDPOINT = '/api/payments/razorpay/verify';
// Refund ab gateway-agnostic hai: seller panel `/api/payments/store/orders/refund`
// call karta hai (order ownership check + manual/UPI/Razorpay teeno sambhalta
// hai) — is adapter ko alag `refund()` implement karne ki zaroorat nahi.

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
    // NOTE: server (`src/server/paymentRoutes.ts` POST /razorpay/verify)
    // reads `razorpay_order_id` (snake_case, Razorpay checkout's own field
    // name) or `gatewayOrderId` — NOT `razorpayOrderId`. This used to send
    // `razorpayOrderId`, a key the server never looks at, so it silently did
    // nothing; the real value only got through because Razorpay's own
    // checkout callback (`req.payload`) already includes `razorpay_order_id`
    // and gets spread in below. Named correctly now so this also works
    // stand-alone (e.g. a retry path with no fresh checkout payload).
    const res = await fetch(VERIFY_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        orderId: req.orderId,
        razorpay_order_id: req.gatewayOrderId,
        ...(req.payload || {}), // razorpay_payment_id / razorpay_signature (overrides the line above if present)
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
