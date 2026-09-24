import express, { Request, Response, NextFunction } from 'express';
import crypto from 'crypto';

/**
 * Book Store ke payment endpoints — gateway-agnostic rakhe gaye hain.
 *
 * Aaj kuch bhi configure na ho to bhi ye routes khali nahi girte: woh saaf
 * saaf bata dete hain ki kaunsa gateway configured hai aur kaunsa nahi
 * (`GET /api/payments/status`), aur baaki endpoints ke liye ek documented
 * "gateway_not_configured" jawab dete hain.
 *
 * RAZORPAY on karne ke liye bas 3 env keys daalni hain —
 *   RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, VITE_RAZORPAY_KEY_ID
 * — uske baad checkout, signature verification aur refund ka poora server
 * side yahin se chalne lagega, bina kisi code change ke.
 *
 * Naya gateway (Stripe/Cashfree…) jodne ke liye yahan ek chhota block add
 * karna hai; client side adapter `src/services/payments/` me hai.
 */

export interface PaymentRouteDeps {
  /** Auth guard (server.ts ka requireAppAuth). */
  requireAuth: (req: Request, res: Response, next: NextFunction) => void;
  /** Rate limiter (server.ts ka makeLimiter se bana hua). */
  limiter: (req: Request, res: Response, next: NextFunction) => void;
  env: (name: string) => string;
  /**
   * Upstream HTTP (Razorpay) — inject kiya ja sakta hai. Isse test me global
   * fetch ko mock karne ki zarurat nahi padti (warna test ke apne requests bhi
   * mock ho jate hain).
   */
  fetchImpl?: typeof fetch;
}

type RazorpayCredentials = { keyId: string; keySecret: string };

const razorpayCreds = (env: (n: string) => string): RazorpayCredentials | null => {
  const keyId = (env('RAZORPAY_KEY_ID') || env('VITE_RAZORPAY_KEY_ID') || '').trim();
  const keySecret = (env('RAZORPAY_KEY_SECRET') || '').trim();
  if (!keyId || !keySecret) return null;
  return { keyId, keySecret };
};

/** Amount paise me, valid integer, 1 se 10 lakh rupaye tak. */
const sanitizeAmount = (value: unknown): number | null => {
  const n = Number(value);
  if (!Number.isFinite(n)) return null;
  const paise = Math.round(n);
  if (paise < 0 || paise > 100_000_000) return null;
  return paise;
};

export const createPaymentRouter = (deps: PaymentRouteDeps): express.Router => {
  const router = express.Router();
  const { requireAuth, limiter, env } = deps;
  const httpFetch: typeof fetch = deps.fetchImpl || fetch;

  // ---------------------------------------------------------------- status
  // Kaunsa gateway live hai — client isse pata karta hai ki checkout dikhaye
  // ya "seller se contact" wala manual flow. Koi secret yahan se nahi jata.
  router.get('/status', (_req: Request, res: Response) => {
    const razorpay = razorpayCreds(env);
    res.json({
      ok: true,
      active: razorpay ? 'razorpay' : 'manual',
      gateways: [
        {
          id: 'manual',
          label: 'Offline / manual settlement',
          configured: true,
        },
        {
          id: 'razorpay',
          label: 'Razorpay (UPI / Card / Netbanking)',
          configured: Boolean(razorpay),
          // Publishable key id client checkout ke liye zaroori hai (public hota hai).
          publicKey: razorpay ? razorpay.keyId : undefined,
        },
      ],
    });
  });

  // ---------------------------------------------------------- create order
  router.post(
    '/razorpay/order',
    requireAuth,
    limiter,
    async (req: Request, res: Response) => {
      const creds = razorpayCreds(env);
      if (!creds) {
        return res.status(501).json({
          ok: false,
          error: 'gateway_not_configured',
          message:
            'Razorpay keys set nahi hain. RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET add karo, ya manual (offline) settlement use karo.',
        });
      }

      const body = (req.body || {}) as Record<string, unknown>;
      const amount = sanitizeAmount(body.amountPaise);
      if (amount === null || amount <= 0) {
        return res.status(400).json({ ok: false, error: 'invalid_amount' });
      }
      const receipt = String(body.orderId || '').slice(0, 40) || `rcpt_${Date.now()}`;
      const currency = String(body.currency || 'INR').toUpperCase().slice(0, 3);

      try {
        const auth = Buffer.from(`${creds.keyId}:${creds.keySecret}`).toString('base64');
        const upstream = await httpFetch('https://api.razorpay.com/v1/orders', {
          method: 'POST',
          headers: {
            Authorization: `Basic ${auth}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            amount,
            currency,
            receipt,
            notes: {
              buyerId: String(body.buyerId || '').slice(0, 60),
              sellerId: String(body.sellerId || '').slice(0, 60),
              itemTitle: String(body.itemTitle || '').slice(0, 120),
            },
          }),
          signal: AbortSignal.timeout(15000),
        });
        const data = (await upstream.json().catch(() => ({}))) as Record<string, unknown>;
        if (!upstream.ok) {
          return res.status(upstream.status === 401 ? 502 : upstream.status).json({
            ok: false,
            error: 'gateway_error',
            message: String((data.error as { description?: string })?.description || 'Razorpay order failed'),
          });
        }
        return res.json({
          ok: true,
          id: data.id,
          amount: data.amount,
          currency: data.currency,
          keyId: creds.keyId,
        });
      } catch (err) {
        return res.status(502).json({
          ok: false,
          error: 'gateway_unreachable',
          message: err instanceof Error ? err.message : 'Razorpay tak nahi pahunch paye',
        });
      }
    },
  );

  // ---------------------------------------------------------- verify payment
  router.post(
    '/razorpay/verify',
    requireAuth,
    limiter,
    async (req: Request, res: Response) => {
      const creds = razorpayCreds(env);
      if (!creds) {
        return res.status(501).json({ ok: false, error: 'gateway_not_configured' });
      }
      const body = (req.body || {}) as Record<string, unknown>;
      const paymentId = String(body.razorpay_payment_id || body.paymentId || '').trim();
      const signature = String(body.razorpay_signature || body.signature || '').trim();
      const orderId = String(body.razorpay_order_id || body.gatewayOrderId || '').trim();
      if (!paymentId || !signature || !orderId) {
        return res.status(400).json({ ok: false, error: 'missing_signature_fields' });
      }

      // Razorpay rule: HMAC_SHA256(order_id + "|" + payment_id, key_secret).
      const expected = crypto
        .createHmac('sha256', creds.keySecret)
        .update(`${orderId}|${paymentId}`)
        .digest('hex');
      const a = Buffer.from(expected);
      const b = Buffer.from(signature);
      const valid = a.length === b.length && crypto.timingSafeEqual(a, b);

      if (!valid) {
        return res.status(400).json({ ok: false, error: 'signature_mismatch' });
      }
      return res.json({ ok: true, paymentId, gatewayOrderId: orderId });
    },
  );

  // ----------------------------------------------------------------- refund
  router.post(
    '/razorpay/refund',
    requireAuth,
    limiter,
    async (req: Request, res: Response) => {
      const creds = razorpayCreds(env);
      if (!creds) {
        return res.status(501).json({ ok: false, error: 'gateway_not_configured' });
      }
      const body = (req.body || {}) as Record<string, unknown>;
      const paymentId = String(body.paymentId || '').trim();
      const amount = sanitizeAmount(body.amountPaise);
      if (!paymentId || amount === null || amount <= 0) {
        return res.status(400).json({ ok: false, error: 'invalid_refund_request' });
      }
      try {
        const auth = Buffer.from(`${creds.keyId}:${creds.keySecret}`).toString('base64');
        const upstream = await httpFetch(
          `https://api.razorpay.com/v1/payments/${encodeURIComponent(paymentId)}/refund`,
          {
            method: 'POST',
            headers: { Authorization: `Basic ${auth}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({ amount, speed: 'normal' }),
            signal: AbortSignal.timeout(15000),
          },
        );
        const data = (await upstream.json().catch(() => ({}))) as Record<string, unknown>;
        if (!upstream.ok) {
          return res.status(upstream.status).json({
            ok: false,
            error: 'refund_failed',
            message: String((data.error as { description?: string })?.description || 'Refund failed'),
          });
        }
        return res.json({ ok: true, refundId: data.id, status: data.status });
      } catch (err) {
        return res.status(502).json({
          ok: false,
          error: 'gateway_unreachable',
          message: err instanceof Error ? err.message : 'Refund ke liye Razorpay tak nahi pahunch paye',
        });
      }
    },
  );

  return router;
};
