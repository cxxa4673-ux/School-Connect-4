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

      // Signature sahi hai — ab order ko **server par** paid karo.
      //
      // Pehle client khud apne order ko 'paid' mark karta tha, matlab browser
      // console se koi bhi bina paise ke access le sakta tha aur seller ki
      // kamai bhi jhoothi ban jati thi. RLS bhi ab buyer ko 'paid' nahi likhne
      // deta, isliye sirf yahi (service-role) rasta bacha hai.
      const orderKey = String(body.orderId || '').trim();
      const callerId = String((req as Request & { user?: { id?: string } }).user?.id || '').trim();
      const url = (env('SUPABASE_URL') || env('VITE_SUPABASE_URL') || '').replace(/\/$/, '');
      const serviceKey = env('SUPABASE_SERVICE_ROLE_KEY');
      if (!url || !serviceKey) {
        // Cloud band hai: local/demo mode me client apni cache me mark karta hai.
        return res.json({
          ok: true,
          paymentId,
          gatewayOrderId: orderId,
          cloudUpdated: false,
        });
      }

      const headers = { apikey: serviceKey, Authorization: `Bearer ${serviceKey}` };
      const select = async (path: string) => {
        const r = await fetch(`${url}/rest/v1/${path}`, { headers });
        if (!r.ok) return null;
        const rows = (await r.json().catch(() => [])) as Record<string, unknown>[];
        return Array.isArray(rows) ? rows : null;
      };

      // Order dhundo: pehle hamara orderId (client ne bheja), warna gateway
      // order id se — dono me se jo mile.
      const filter = orderKey
        ? `or=(id.eq.${encodeURIComponent(orderKey)},gateway_order_id.eq.${encodeURIComponent(orderKey)})`
        : `gateway_order_id=eq.${encodeURIComponent(orderId)}`;
      const found = await select(
        `store_orders?${filter}&select=id,status,buyer_id&limit=1`,
      );
      const order = found?.[0];
      if (!order) {
        // Signature sahi par order nahi mila — paisa aaya hai, order record
        // cloud par nahi. Client ko batao taaki wo local cache se access de.
        return res.json({ ok: true, paymentId, gatewayOrderId: orderId, cloudUpdated: false });
      }
      if (callerId && String(order.buyer_id || '') !== callerId) {
        // Kisi aur ke order par verify nahi chala sakte.
        return res.status(403).json({ ok: false, error: 'not_your_order' });
      }
      if (String(order.status || '') === 'paid') {
        return res.json({ ok: true, paymentId, gatewayOrderId: orderId, cloudUpdated: true, status: 'paid' });
      }

      const patch = await fetch(
        `${url}/rest/v1/store_orders?id=eq.${encodeURIComponent(String(order.id))}`,
        {
          method: 'PATCH',
          headers: { ...headers, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
          body: JSON.stringify({
            status: 'paid',
            gateway: 'razorpay',
            gateway_order_id: orderId,
            gateway_payment_id: paymentId,
            updated_at: new Date().toISOString(),
          }),
        },
      );
      if (!patch.ok) {
        return res.status(502).json({
          ok: false,
          error: 'update_failed',
          message: `Payment verify hua par order cloud par save nahi hua (HTTP ${patch.status}) — dobara koshish karo.`,
        });
      }

      return res.json({
        ok: true,
        paymentId,
        gatewayOrderId: orderId,
        orderId: String(order.id),
        cloudUpdated: true,
        status: 'paid',
      });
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

  // ------------------------------------------------- seller marks payment paid
  // Manual/offline (UPI, cash) settlement: order ko 'paid' karna ek aisa kaam
  // hai jo buyer apne aap nahi kar sakta, warna bina paise ke access mil jata.
  // Isliye ye server par hota hai: caller us item ka seller hona chahiye.
  router.post(
    '/store/orders/mark-paid',
    requireAuth,
    limiter,
    async (req: Request, res: Response) => {
      const url = (env('SUPABASE_URL') || env('VITE_SUPABASE_URL') || '').replace(/\/$/, '');
      const key = env('SUPABASE_SERVICE_ROLE_KEY');
      if (!url || !key) {
        return res.status(503).json({
          ok: false,
          error: 'service_unavailable',
          // User-facing copy: koi env-var naam ya vendor naam nahi (devTextHidden sweep).
          message:
            'Payment confirm karne ki suvidha abhi server par on nahi hai — admin se kehna padega.',
        });
      }

      const orderId = String((req.body || {}).orderId || '').trim();
      const callerId = String(
        (req as Request & { user?: { id?: string } }).user?.id || '',
      ).trim();
      if (!orderId || !callerId) {
        return res.status(400).json({ ok: false, error: 'missing_order_or_user' });
      }

      const headers = { apikey: key, Authorization: `Bearer ${key}` };
      const select = async (path: string) => {
        const r = await fetch(`${url}/rest/v1/${path}`, { headers });
        if (!r.ok) return null;
        const rows = (await r.json().catch(() => [])) as Record<string, unknown>[];
        return Array.isArray(rows) ? rows : null;
      };

      const orders = await select(
        `store_orders?id=eq.${encodeURIComponent(orderId)}&select=id,item_id,seller_id,status`,
      );
      const order = orders?.[0];
      if (!order) {
        return res.status(404).json({ ok: false, error: 'order_not_found' });
      }
      // Seller sirf apni book ka order confirm kar sakta hai (ya jo already
      // seller_id usi ka ho).
      if (String(order.seller_id || '') !== callerId) {
        const items = await select(
          `marketplace_items?id=eq.${encodeURIComponent(String(order.item_id || ''))}&select=id,author_id`,
        );
        const authorId = String(items?.[0]?.author_id || '');
        if (authorId !== callerId) {
          return res.status(403).json({ ok: false, error: 'not_your_book' });
        }
      }

      const update = await fetch(
        `${url}/rest/v1/store_orders?id=eq.${encodeURIComponent(orderId)}`,
        {
          method: 'PATCH',
          headers: { ...headers, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
          body: JSON.stringify({
            status: 'paid',
            gateway: String((req.body || {}).gateway || 'manual'),
            updated_at: new Date().toISOString(),
          }),
        },
      );
      if (!update.ok) {
        return res.status(502).json({
          ok: false,
          error: 'update_failed',
          message: `Cloud save accept nahi hua (HTTP ${update.status}) — dobara try karo.`,
        });
      }
      return res.json({ ok: true, orderId, status: 'paid' });
    },
  );

  // ------------------------------------------------- seller cancels the order
  // Paisa aaya hi nahi (student ne pay nahi kiya / offline transfer nahi hua):
  // seller order cancel karta hai. Ye bhi server par hota hai kyunki buyer ki
  // row ko sirf service-role chhoo sakta hai. Cancel ka matlab sirf itna hai ki
  // "isk bharose mat baitho" — access to paid par hi milta hai aur paid order
  // (ya refund) yahan se cancel nahi ho sakta.
  router.post(
    '/store/orders/cancel',
    requireAuth,
    limiter,
    async (req: Request, res: Response) => {
      const url = (env('SUPABASE_URL') || env('VITE_SUPABASE_URL') || '').replace(/\/$/, '');
      const key = env('SUPABASE_SERVICE_ROLE_KEY');
      if (!url || !key) {
        return res.status(503).json({
          ok: false,
          error: 'service_unavailable',
          message:
            'Order cancel karne ki suvidha abhi server par on nahi hai — admin se kehna padega.',
        });
      }

      const orderId = String((req.body || {}).orderId || '').trim();
      const callerId = String(
        (req as Request & { user?: { id?: string } }).user?.id || '',
      ).trim();
      if (!orderId || !callerId) {
        return res.status(400).json({ ok: false, error: 'missing_order_or_user' });
      }

      const headers = { apikey: key, Authorization: `Bearer ${key}` };
      const select = async (path: string) => {
        const r = await fetch(`${url}/rest/v1/${path}`, { headers });
        if (!r.ok) return null;
        const rows = (await r.json().catch(() => [])) as Record<string, unknown>[];
        return Array.isArray(rows) ? rows : null;
      };

      const orders = await select(
        `store_orders?id=eq.${encodeURIComponent(orderId)}&select=id,item_id,seller_id,status`,
      );
      const order = orders?.[0];
      if (!order) {
        return res.status(404).json({ ok: false, error: 'order_not_found' });
      }
      if (String(order.seller_id || '') !== callerId) {
        const items = await select(
          `marketplace_items?id=eq.${encodeURIComponent(String(order.item_id || ''))}&select=id,author_id`,
        );
        const authorId = String(items?.[0]?.author_id || '');
        if (authorId !== callerId) {
          return res.status(403).json({ ok: false, error: 'not_your_book' });
        }
      }
      if (order.status !== 'pending' && order.status !== 'created') {
        return res.status(409).json({ ok: false, error: 'not_cancellable' });
      }

      const update = await fetch(
        `${url}/rest/v1/store_orders?id=eq.${encodeURIComponent(orderId)}`,
        {
          method: 'PATCH',
          headers: { ...headers, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
          body: JSON.stringify({ status: 'cancelled', updated_at: new Date().toISOString() }),
        },
      );
      if (!update.ok) {
        return res.status(502).json({
          ok: false,
          error: 'update_failed',
          message: `Cloud save accept nahi hua (HTTP ${update.status}) — dobara try karo.`,
        });
      }
      return res.json({ ok: true, orderId, status: 'cancelled' });
    },
  );

  return router;
};
