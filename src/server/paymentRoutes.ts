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
  /** Platform owner allowlist; seller routes remain seller-scoped. */
  isPlatformAdminEmail?: (email: unknown) => boolean;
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

/**
 * Ids jo URL filter me jate hain (PostgREST `or=(...)`, `id=eq....`).
 *
 * `encodeURIComponent` brackets/dots ko escape NAHI karta, isliye bina safai ke
 * ek banaya hua orderId `or=(...)` expression ko tod kar apna filter ghusa
 * sakta tha. App ke saare ids `ord_…` / `pay_…` / uuid jaise hain, to safe
 * charset hi kaafi hai.
 */
const sanitizeId = (value: unknown, maxLength = 80): string =>
  String(value ?? '')
    .trim()
    .replace(/[^A-Za-z0-9_-]/g, '')
    .slice(0, maxLength);

/**
 * Item ke price label se paise — client ke `parsePriceToPaise`
 * (src/types.store.ts) ka hubahu server-side jodidar. Dono ka natija same hona
 * chahiye, warna asli keemat aur charge ki gayi rakam alag ho jayengi.
 */
const priceToPaise = (price: unknown): number => {
  if (typeof price === 'number') return Number.isFinite(price) ? Math.round(price) : 0;
  const raw = String(price ?? '').trim().toLowerCase();
  if (!raw || raw === 'free' || raw === '0') return 0;
  const num = Number(raw.replace(/[^0-9.]/g, ''));
  if (!Number.isFinite(num) || num <= 0) return 0;
  return Math.round(num * 100);
};

/** Amount paise me, valid integer, 1 se 10 lakh rupaye tak. */
const sanitizeAmount = (value: unknown): number | null => {
  const n = Number(value);
  if (!Number.isFinite(n)) return null;
  const paise = Math.round(n);
  if (paise < 0 || paise > 100_000_000) return null;
  return paise;
};

/**
 * Secret/signature compare jo TIMING SE bhi kuch leak na kare.
 *
 * `a.length === b.length && crypto.timingSafeEqual(a, b)` likhna kaafi nahi
 * hai: jab lambai alag ho to `&&` turant false ho jaata hai, bina
 * `timingSafeEqual` chalaye — matlab attacker ko chhota sa (network-noise se
 * dabi hui) sanket milta hai ki uski guess ki length sahi hai ya nahi. Dono
 * string ko pehle fixed-length hash me badal kar compare karne se ye farak
 * bhi mit jaata hai — chahe input kuch bhi ho, kaam hamesha same samay leta
 * hai.
 */
const safeEquals = (a: string, b: string): boolean => {
  const ha = crypto.createHash('sha256').update(a, 'utf8').digest();
  const hb = crypto.createHash('sha256').update(b, 'utf8').digest();
  return crypto.timingSafeEqual(ha, hb);
};

/**
 * Kitni der tak koi 'pending'/'created' order bina payment ke pada rehta hai
 * uske baad buyer khud usse expire (cancel) kar sakta hai — student customer
 * care ka intezaar kiye bina dobara try kar sake. Seller kabhi bhi turant
 * cancel kar sakta hai (upar wala `/store/orders/cancel`); ye sirf buyer ke
 * apne stuck order ke liye hai.
 */
export const PENDING_ORDER_EXPIRY_HOURS = 48;

export const createPaymentRouter = (deps: PaymentRouteDeps): express.Router => {

  const router = express.Router();
  const { requireAuth, limiter, env } = deps;
  const httpFetch: typeof fetch = deps.fetchImpl || fetch;

  // ---------------------------------------------------------------- status
  // Kaunsa gateway live hai — client isse pata karta hai ki checkout dikhaye
  // ya "seller se contact" wala manual flow. Koi secret yahan se nahi jata.
  router.get('/status', (_req: Request, res: Response) => {
    const razorpay = razorpayCreds(env);
    const upiVpa = (env('UPI_VPA') || env('VITE_UPI_VPA') || '').trim();
    res.json({
      ok: true,
      active: upiVpa ? 'upi' : razorpay ? 'razorpay' : 'manual',
      gateways: [
        {
          id: 'manual',
          label: 'Offline / manual settlement',
          configured: true,
        },
        {
          id: 'upi',
          label: 'Direct UPI (0% fee)',
          configured: Boolean(upiVpa),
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
      if (!safeEquals(expected, signature)) {
        return res.status(400).json({ ok: false, error: 'signature_mismatch' });
      }

      // Signature sirf itna sabit karta hai ki "is razorpay order ke against ye
      // payment hua". Kitna hua — ye wo NAHI batata, aur `/razorpay/order` ka
      // amount client se aata hai. Matlab bina is check ke: ₹1 ka apna order
      // banao, ₹1 do, aur verify me ₹500 wali book ka `orderId` bhej do →
      // access mil jata tha. Isliye asli payment gateway se poochte hain.
      const payment = await (async (): Promise<
        { ok: true; amount: number; currency: string; orderId: string; status: string; failureReason: string } | { ok: false; reason: string }
      > => {
        try {
          const auth = Buffer.from(`${creds.keyId}:${creds.keySecret}`).toString('base64');
          const upstream = await httpFetch(
            `https://api.razorpay.com/v1/payments/${encodeURIComponent(paymentId)}`,
            { headers: { Authorization: `Basic ${auth}` }, signal: AbortSignal.timeout(15000) },
          );
          if (!upstream.ok) return { ok: false, reason: `HTTP ${upstream.status}` };
          const data = (await upstream.json().catch(() => ({}))) as Record<string, unknown>;
          const amount = Number(data.amount);
          if (!Number.isFinite(amount)) return { ok: false, reason: 'no amount in response' };
          return {
            ok: true,
            amount,
            currency: String(data.currency || '').trim().toUpperCase(),
            orderId: String(data.order_id || ''),
            status: String(data.status || ''),
            failureReason: String(data.error_description || data.error_reason || '')
              .replace(/[\u0000-\u001f\u007f]/g, ' ')
              .trim()
              .slice(0, 240),
          };
        } catch (err) {
          return { ok: false, reason: err instanceof Error ? err.message : 'lookup failed' };
        }
      })();

      if (!payment.ok) {
        // Paisa shayad kat gaya ho — par bina tasdeek ke access dena isse bura
        // hai. Order 'pending' hi rehta hai, seller manually settle kar sakta
        // hai, aur client dobara verify kar sakta hai.
        return res.status(502).json({
          ok: false,
          error: 'verification_unavailable',
          message: `Payment abhi confirm nahi ho paya (${payment.reason}) — thodi der me dobara try karo.`,
        });
      }
      if (payment.orderId && payment.orderId !== orderId) {
        return res.status(400).json({ ok: false, error: 'order_mismatch' });
      }
      if (payment.currency && payment.currency !== 'INR') {
        return res.status(400).json({ ok: false, error: 'currency_mismatch' });
      }
      // Only a provider-confirmed `failed` result is persisted below, after
      // order ownership and amount checks. Uncaptured (`authorized`) and
      // unknown states must never settle an order as `paid`.
      if (payment.status && !['captured', 'failed'].includes(payment.status)) {
        return res.status(400).json({ ok: false, error: 'payment_not_captured', status: payment.status });
      }

      // Signature sahi hai — ab order ko **server par** paid karo.
      //
      // Pehle client khud apne order ko 'paid' mark karta tha, matlab browser
      // console se koi bhi bina paise ke access le sakta tha aur seller ki
      // kamai bhi jhoothi ban jati thi. RLS bhi ab buyer ko 'paid' nahi likhne
      // deta, isliye sirf yahi (service-role) rasta bacha hai.
      const orderKey = sanitizeId(body.orderId);
      const callerId = String((req as Request & { user?: { id?: string } }).user?.id || '').trim();
      const url = (env('SUPABASE_URL') || env('VITE_SUPABASE_URL') || '').replace(/\/$/, '');
      const serviceKey = env('SUPABASE_SERVICE_ROLE_KEY');
      if (!url || !serviceKey) {
        // Local/demo mode may reflect only a provider-confirmed failure. An
        // unverified lookup outage must remain pending, not turn into a false
        // failed-payment record.
        if (payment.status === 'failed') {
          return res.status(400).json({
            ok: false,
            error: 'payment_not_captured',
            status: 'failed',
            failureReason: payment.failureReason,
            cloudUpdated: false,
          });
        }
        return res.json({
          ok: true,
          paymentId,
          gatewayOrderId: orderId,
          cloudUpdated: false,
        });
      }

      const headers = { apikey: serviceKey, Authorization: `Bearer ${serviceKey}` };
      const select = async (path: string) => {
        try {
          const r = await fetch(`${url}/rest/v1/${path}`, { headers });
          if (!r.ok) return null;
          const rows = (await r.json().catch(() => null)) as Record<string, unknown>[] | null;
          return Array.isArray(rows) ? rows : null;
        } catch {
          return null;
        }
      };

      // Order dhundo: pehle hamara orderId (client ne bheja), warna gateway
      // order id se — dono me se jo mile.
      const filter = orderKey
        ? `or=(id.eq.${orderKey},gateway_order_id.eq.${orderKey})`
        : `gateway_order_id=eq.${sanitizeId(orderId)}`;
      const found = await select(
        `store_orders?${filter}&select=id,status,buyer_id,item_id,amount_paise,gateway_order_id&limit=1`,
      );
      const order = found?.[0];
      if (!order) {
        // Signature sahi par order nahi mila — paisa aaya hai, order record
        // cloud par nahi. Client ko batao taaki wo local cache se access de.
        return res.json({ ok: true, paymentId, gatewayOrderId: orderId, cloudUpdated: false });
      }
      // SECURITY — pehle ye check sirf `callerId &&` (truthy) hone par chalta
      // tha: agar `callerId` kisi wajah se khaali reh jaata (auth middleware
      // ka koi edge-case/misconfiguration jahan requireAuth pass ho jaye par
      // req.user set na ho), to ye poora ownership check CHUP-CHAAP SKIP ho
      // jaata — matlab bina kisi check ke kisi bhi order par verify chal
      // jaata. Baaki sab routes (mark-paid/cancel/refund/expire/support)
      // missing callerId ko turant 400/403 error maante hain, "check hi mat
      // karo" nahi. Ab yahan bhi wahi fail-closed rawaiya: callerId khaali ho
      // ya buyer match na kare, dono me 403 hi milta hai.
      if (!callerId || String(order.buyer_id || '') !== callerId) {
        // Kisi aur ke order par verify nahi chala sakte.
        return res.status(403).json({ ok: false, error: 'not_your_order' });
      }
      if (String(order.status || '') === 'paid') {
        // Retry of an already-confirmed payment: make sure the right exists
        // (a first attempt may have died between the order write and the grant).
        await grantEntitlement(url, headers, order);
        return res.json({ ok: true, paymentId, gatewayOrderId: orderId, cloudUpdated: true, status: 'paid' });
      }
      // Kisi aur razorpay order ka payment is order par nahi chipkaya ja sakta.
      const bookedGatewayOrder = String(order.gateway_order_id || '');
      if (bookedGatewayOrder && bookedGatewayOrder !== orderId) {
        return res.status(400).json({ ok: false, error: 'order_mismatch' });
      }

      // SECURITY (payment replay guard): ensure this Razorpay paymentId or
      // gateway orderId has NOT already been used to settle a different order.
      // Because buyers can insert pending `store_orders` rows with NULL
      // `gateway_order_id`, without this check one valid payment proof could
      // settle unlimited orders priced <= payment.amount.
      const orderRowId = sanitizeId(order.id);
      const safePaymentId = sanitizeId(paymentId);
      const safeGatewayOrderId = sanitizeId(orderId);
      if (safePaymentId || safeGatewayOrderId) {
        const dupParts: string[] = [];
        if (safePaymentId) dupParts.push(`gateway_payment_id.eq.${safePaymentId}`);
        if (safeGatewayOrderId) dupParts.push(`gateway_order_id.eq.${safeGatewayOrderId}`);
        const existingUsed = await select(
          `store_orders?id=neq.${orderRowId}&or=(${dupParts.join(',')})&select=id,status&limit=5`,
        );
        const otherOrderUsed = (existingUsed || []).filter((r) => {
          const rid = String(r.id || '');
          return rid && rid !== orderRowId;
        });
        if (otherOrderUsed.length > 0) {
          return res.status(409).json({
            ok: false,
            error: 'payment_already_used',
            message: 'Yeh payment pehle hi kisi doosre order me istemal ho chuka hai.',
          });
        }
      }

      // Kitna dena THA: asli keemat listing se aati hai, order row se nahi —
      // order row buyer ke browser se insert hoti hai, to usme likha
      // `amount_paise` khud bharosemand nahi.
      const items = await select(
        `marketplace_items?id=eq.${sanitizeId(order.item_id)}&select=id,price`,
      );
      const listedPaise = items?.[0] ? priceToPaise(items[0].price) : 0;
      const orderPaise = Number(order.amount_paise) || 0;
      const duePaise = Math.max(listedPaise, orderPaise);
      if (duePaise > 0 && payment.amount < duePaise) {
        return res.status(400).json({
          ok: false,
          error: 'amount_mismatch',
          message: 'Payment ki rakam book ki keemat se kam hai — order paid nahi kiya gaya.',
        });
      }

      if (payment.status === 'failed') {
        const failureReason = payment.failureReason || 'Razorpay confirmed that this payment failed.';
        const failureCas = await casUpdateOrder(url, headers, orderRowId, ['pending', 'created'], {
          status: 'failed',
          payment_failure_reason: failureReason,
          gateway: 'razorpay',
          gateway_order_id: orderId,
          gateway_payment_id: paymentId,
          updated_at: new Date().toISOString(),
        });
        if (!failureCas.ok) {
          const recheck = await select(`store_orders?id=eq.${orderRowId}&select=status`);
          const latestStatus = String(recheck?.[0]?.status || 'unknown');
          if (latestStatus === 'failed') {
            return res.status(400).json({
              ok: false,
              error: 'payment_not_captured',
              status: 'failed',
              failureReason,
              cloudUpdated: true,
            });
          }
          if (latestStatus === 'paid') {
            return res.json({ ok: true, paymentId, gatewayOrderId: orderId, orderId: String(order.id), cloudUpdated: true, status: 'paid' });
          }
          return res.status(409).json({ ok: false, error: 'order_not_payable', status: latestStatus });
        }
        return res.status(400).json({
          ok: false,
          error: 'payment_not_captured',
          status: 'failed',
          failureReason,
          cloudUpdated: true,
        });
      }

      // Atomic: PATCH sirf tab chale jab order ABHI BHI pending/created/failed
      // ho. An earlier provider-confirmed failure can be cleared only by a
      // later server-verified capture. Status khud filter ka hissa banane se
      // parallel verify calls me sirf EK transition jeetta hai.
      const cas = await casUpdateOrder(url, headers, orderRowId, ['pending', 'created', 'failed'], {
        status: 'paid',
        payment_failure_reason: null,
        gateway: 'razorpay',
        gateway_order_id: orderId,
        gateway_payment_id: paymentId,
        updated_at: new Date().toISOString(),
      });
      if (!cas.ok) {
        // Race ho gaya — dekho ab order kis haal me hai.
        const recheck = await select(`store_orders?id=eq.${orderRowId}&select=status`);
        if (String(recheck?.[0]?.status || '') === 'paid') {
          return res.json({
            ok: true,
            paymentId,
            gatewayOrderId: orderId,
            orderId: String(order.id),
            cloudUpdated: true,
            status: 'paid',
          });
        }
        return res.status(502).json({
          ok: false,
          error: 'update_failed',
          message: 'Payment verify hua par order cloud par save nahi hua — dobara koshish karo.',
        });
      }

      await grantEntitlement(url, headers, {
        ...order,
        id: order.id,
        buyer_id: order.buyer_id,
        item_id: order.item_id,
        item_title: order.item_title,
        amount_paise: order.amount_paise,
      });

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

  // NOTE: raw '/razorpay/refund' (paymentId + amountPaise, no order ownership
  // check) used to live here. It was never wired to any button and its
  // client caller sent the wrong body shape (`orderId` instead of
  // `paymentId`), so it always failed with `invalid_refund_request` — dead,
  // broken code. Removed in favour of the order-aware `/store/orders/refund`
  // below (ownership check + idempotent + handles manual/UPI too, not just
  // Razorpay).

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

      const orderId = sanitizeId((req.body || {}).orderId);
      const callerId = String(
        (req as Request & { user?: { id?: string } }).user?.id || '',
      ).trim();
      if (!orderId || !callerId) {
        return res.status(400).json({ ok: false, error: 'missing_order_or_user' });
      }
      // Sirf 'manual'/'upi' — 'razorpay' yahan se kabhi self-report nahi ho
      // sakta (uski apni cryptographic verify hai upar). Warna seller ek
      // offline order ko "gateway: razorpay" bata kar baad me refund/audit
      // logic ko confuse kar sakta tha (jaise gateway_payment_id na hote hue
      // bhi Razorpay refund path try hona).
      const requestedGateway = String((req.body || {}).gateway || 'manual').trim().toLowerCase();
      const gateway = requestedGateway === 'upi' ? 'upi' : 'manual';

      const headers = { apikey: key, Authorization: `Bearer ${key}` };
      const select = async (path: string) => {
        const r = await fetch(`${url}/rest/v1/${path}`, { headers });
        if (!r.ok) return null;
        const rows = (await r.json().catch(() => [])) as Record<string, unknown>[];
        return Array.isArray(rows) ? rows : null;
      };

      const found = await orderAndAuthorizeSeller(orderId, callerId, select);
      if ('error' in found) {
        const status = found.error === 'order_not_found' ? 404 : 403;
        return res.status(status).json({ ok: false, error: found.error });
      }
      const { order } = found;
      // Sirf wahi order paid ho sakta hai jo abhi payment ka intezaar kar raha
      // hai. Bina is guard ke seller ek REFUNDED order ko dobara 'paid' kar ke
      // buyer ko access wapas de sakta tha (paisa lautane ke baad bhi), aur
      // apni kamai ka hisaab bhi badal sakta tha. Pehle se paid order par ye
      // call chup-chaap kaamyab maani jati hai (idempotent retry).
      if (String(order.status || '') === 'paid') {
        await grantEntitlement(url, headers, order);
        return res.json({ ok: true, orderId, status: 'paid' });
      }
      if (order.status !== 'pending' && order.status !== 'created') {
        return res.status(409).json({ ok: false, error: 'not_payable', status: order.status });
      }

      // Atomic: sirf tab likho jab order ABHI BHI pending/created ho — upar
      // ke check aur is write ke beech koi doosra request (parallel click,
      // ya buyer khud isi waqt /expire maar de) status badal na sake bina
      // hume pata chale.
      const cas = await casUpdateOrder(url, headers, orderId, ['pending', 'created'], {
        status: 'paid',
        gateway,
        updated_at: new Date().toISOString(),
      });
      if (!cas.ok) {
        const recheck = await select(`store_orders?id=eq.${orderId}&select=status`);
        if (String(recheck?.[0]?.status || '') === 'paid') {
          return res.json({ ok: true, orderId, status: 'paid' }); // race — dusra request jeet gaya, dono ka natija same hai
        }
        return res.status(409).json({
          ok: false,
          error: 'not_payable',
          status: String(recheck?.[0]?.status || 'unknown'),
        });
      }
      await grantEntitlement(url, headers, order);
      return res.json({ ok: true, orderId, status: 'paid' });
    },
  );

  // --------------------------------------------- direct UPI auto-confirm
  // Free (0% fee) UPI settlement: paisa seedha seller/platform ke bank
  // account me jaata hai (koi aggregator beech me nahi), isliye koi
  // `verifyPayment` signature wapas nahi aata jaisa Razorpay deta hai.
  //
  // Ye endpoint isliye hai taaki aap chaaho to ek FREE phone automation app
  // (MacroDroid / Automate / Tasker) se apne UPI payment-in notification ko
  // pakad kar order khud-ba-khud 'paid' kar sako — seller ko har baar
  // manually "Payment received" click nahi karna padta.
  //
  // Auth session ke bajaye ek shared secret (`UPI_WEBHOOK_SECRET`) se check
  // hota hai kyunki automation app user session le kar login nahi kar sakta.
  // Secret set na ho to ye route hamesha band rehta hai (404) — safe default.
  router.post(
    '/store/orders/upi-webhook',
    limiter,
    async (req: Request, res: Response) => {
      const secret = env('UPI_WEBHOOK_SECRET');
      if (!secret) {
        return res.status(404).json({ ok: false, error: 'not_enabled' });
      }
      const given = String(req.header('x-upi-webhook-secret') || (req.body || {}).secret || '');
      if (!safeEquals(given, secret)) {
        return res.status(401).json({ ok: false, error: 'bad_secret' });
      }

      const url = (env('SUPABASE_URL') || env('VITE_SUPABASE_URL') || '').replace(/\/$/, '');
      const key = env('SUPABASE_SERVICE_ROLE_KEY');
      if (!url || !key) {
        return res.status(503).json({ ok: false, error: 'service_unavailable' });
      }

      const body = (req.body || {}) as Record<string, unknown>;
      const amountPaise = sanitizeAmount(body.amountPaise);
      const note = sanitizeId(body.note || body.orderId, 60); // e.g. "SC-req_..."
      if (amountPaise === null || amountPaise <= 0) {
        return res.status(400).json({ ok: false, error: 'invalid_amount' });
      }

      const headers = { apikey: key, Authorization: `Bearer ${key}` };
      const select = async (path: string) => {
        const r = await fetch(`${url}/rest/v1/${path}`, { headers });
        if (!r.ok) return null;
        const rows = (await r.json().catch(() => [])) as Record<string, unknown>[];
        return Array.isArray(rows) ? rows : null;
      };

      // Sirf itne (48h) purane pending order hi eligible hain — bahut purana
      // "bhula diya gaya" pending order (jo buyer ne kabhi pay hi nahi kiya)
      // kisi bilkul alag, baad me aaye asli payment se galti se match na ho
      // jaaye. (Genuinely purane order buyer/seller khud expire/cancel kar
      // sakte hain — /store/orders/expire, seller ka Cancel button.)
      const cutoff = new Date(Date.now() - PENDING_ORDER_EXPIRY_HOURS * 3_600_000).toISOString();

      // 1) Note/ref se exact match try karo (jab automation app usse nikaal
      //    paaye — kuch UPI apps SMS me custom note nahi bhejte, isliye best
      //    effort hai).
      let candidates: Record<string, unknown>[] | null = null;
      if (note) {
        candidates = await select(
          `store_orders?gateway=eq.upi&status=in.(pending,created)&gateway_order_id=eq.${note}` +
            `&created_at=gt.${encodeURIComponent(cutoff)}&select=id,amount_paise,created_at&order=created_at.asc&limit=2`,
        );
      }
      // 2) Fallback: sirf amount se match — sabse purana pending UPI order
      //    jiska amount bilkul same ho (isliye alag orders ke liye thode
      //    alag paise ka amount rakhna helpful hai, jaisa chhoti dukaanein
      //    real me karti hain).
      if (!candidates || candidates.length === 0) {
        candidates = await select(
          `store_orders?gateway=eq.upi&status=in.(pending,created)&amount_paise=eq.${amountPaise}` +
            `&created_at=gt.${encodeURIComponent(cutoff)}&select=id,amount_paise,created_at&order=created_at.asc&limit=2`,
        );
      }
      if (!candidates || candidates.length === 0) {
        return res.status(404).json({ ok: false, error: 'no_matching_order' });
      }
      // SAFETY (galat order ko paisa na chala jaaye): agar isi note/amount ke
      // 2+ pending order mile, to guess karna khatarnak hai — do alag
      // students ke orders mil kar ek-doosre ka payment "chura" sakte the
      // (jiska bhi order purana tha, wo galti se 'paid' ho jata, jabki asli
      // paisa kisi TEESRE item ke liye aaya tha). Aise me seller khud "Payment
      // received" dabaye SAHI order par — automation guess nahi karega.
      if (candidates.length > 1) {
        return res.status(409).json({
          ok: false,
          error: 'ambiguous_match',
          message:
            'Isi amount ke 2+ pending order mile — kisko match karein pata nahi. Seller Panel se sahi order par khud "Payment received" dabao.',
        });
      }
      const match = candidates[0];
      // SAFETY (kam paise me poora order 'paid' na ho jaaye): note-match ho
      // ya amount-match, dono me order ki ASLI keemat (amount_paise) wahi
      // honi chahiye jo webhook ne report kiya. Bina is check ke koi apna
      // note kisi mehenge order ka guess/copy kar ke, ₹1 pay karke, poora
      // order 'paid' marwa sakta tha (note-match amount check hi nahi karta
      // tha pehle).
      if (Number(match.amount_paise) !== amountPaise) {
        return res.status(409).json({ ok: false, error: 'amount_mismatch' });
      }
      const orderId = sanitizeId(match.id);

      // Atomic — do webhook calls (jaise phone automation retry) ek hi order
      // ko do baar na process karein.
      const cas = await casUpdateOrder(url, headers, orderId, ['pending', 'created'], {
        status: 'paid',
        gateway_payment_id: `upi_webhook_${Date.now()}`,
        updated_at: new Date().toISOString(),
      });
      if (!cas.ok) {
        const recheck = await select(`store_orders?id=eq.${orderId}&select=status`);
        if (String(recheck?.[0]?.status || '') === 'paid') {
          return res.json({ ok: true, orderId, status: 'paid' });
        }
        return res.status(409).json({ ok: false, error: 'update_failed' });
      }
      await grantEntitlement(url, headers, match);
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

      const orderId = sanitizeId((req.body || {}).orderId);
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

      const found = await orderAndAuthorizeSeller(orderId, callerId, select);
      if ('error' in found) {
        const status = found.error === 'order_not_found' ? 404 : 403;
        return res.status(status).json({ ok: false, error: found.error });
      }
      const { order } = found;
      if (String(order.status || '') === 'cancelled') {
        return res.json({ ok: true, orderId, status: 'cancelled' }); // idempotent retry
      }
      if (order.status !== 'pending' && order.status !== 'created') {
        return res.status(409).json({ ok: false, error: 'not_cancellable' });
      }

      // Atomic — buyer khud isi waqt /mark-paid ya /expire na maar de bina
      // hume pata chale (dono waqt sirf ek hi jeetta hai).
      const cas = await casUpdateOrder(url, headers, orderId, ['pending', 'created'], {
        status: 'cancelled',
        updated_at: new Date().toISOString(),
      });
      if (!cas.ok) {
        const recheck = await select(`store_orders?id=eq.${orderId}&select=status`);
        if (String(recheck?.[0]?.status || '') === 'cancelled') {
          return res.json({ ok: true, orderId, status: 'cancelled' });
        }
        return res.status(409).json({
          ok: false,
          error: 'not_cancellable',
          status: String(recheck?.[0]?.status || 'unknown'),
        });
      }
      return res.json({ ok: true, orderId, status: 'cancelled' });
    },
  );

  // Har naye route ko yahi "seller is order ka malik hai?" check chahiye —
  // ek jagah rakha taaki mark-paid/cancel wala hubahu logic dobara na likhna
  // pade. Service-role read hai, RLS yahan lagu nahi hoti.
  //
  // SECURITY — pehle ye pehle `order.seller_id` par bharosa karta tha (order
  // insert waqt buyer ke browser se aata hai), aur sirf jab wo match na kare
  // tab item ka asli `author_id` check hota tha. Matlab agar order.seller_id
  // kabhi galat set ho jaaye (20260930120000 dekho — pehle koi bhi apne order
  // par khud ka id seller_id likh sakta tha), to ye function usi galat value
  // par bharosa karke attacker ko "asli seller" maan leta.
  //
  // Ab ulta: agar item abhi bhi maujood hai, uska LIVE author_id/seller_id
  // hi faisla karta hai (chahe order.seller_id kuch bhi ho) — isse purani
  // (already-poisoned) rows bhi is check se aage safe rehti hain. `order.
  // seller_id` sirf tab bachaata hai jab item hi delete ho chuka ho (tab kuch
  // aur pata karne ka zariya nahi bacha).
  const orderAndAuthorizeSeller = async (
    orderId: string,
    callerId: string,
    select: (path: string) => Promise<Record<string, unknown>[] | null>,
  ): Promise<{ order: Record<string, unknown> } | { error: 'order_not_found' | 'not_your_book' }> => {
    const orders = await select(
      `store_orders?id=eq.${orderId}&select=id,item_id,seller_id,buyer_id,status,gateway,gateway_payment_id,amount_paise,support_status,created_at`,
    );
    const order = orders?.[0];
    if (!order) return { error: 'order_not_found' };
    const items = await select(
      `marketplace_items?id=eq.${sanitizeId(order.item_id)}&select=id,author_id,seller_id`,
    );
    const item = items?.[0];
    if (item) {
      const trueSeller =
        String(item.author_id || '').trim() || String(item.seller_id || '').trim() || 'school-connect';
      if (trueSeller !== callerId) return { error: 'not_your_book' };
    } else if (String(order.seller_id || '') !== callerId) {
      return { error: 'not_your_book' };
    }
    return { order };
  };


  /**
   * Atomic compare-and-swap: PATCH sirf tab chalta hai jab order ABHI BHI
   * expected status(es) me ho — status khud filter ka hissa hai, JS ke
   * "pehle padho, phir likho" ke beech ka race window band ho jaata hai.
   *
   * Bina isk ke: seller do baar "Refund"/"Payment received" jaldi-jaldi
   * dabaye (double-click), ya buyer + seller dono ek saath alag route hit
   * karein, to dono requests same "abhi paid hai" waala JS check paas kar
   * jaate the aur dono apna PATCH bhej dete the — matlab Razorpay refund do
   * baar call ho sakta tha (asli paisa do baar wapas), ya ek order do baar
   * alag-alag tareeke se badal sakta tha. `Prefer: return=representation` se
   * hume pata chalta hai ki PATCH ne WAKAI koi row chhuyi ya nahi (PostgREST
   * 0 match par bhi 200/204 hi deta hai — isliye khaali array ka matlab hai
   * "race ho gaya, kisi aur ne pehle badal diya").
   */
  const casUpdateOrder = async (
    url: string,
    headers: Record<string, string>,
    orderId: string,
    fromStatuses: string[],
    patch: Record<string, unknown>,
  ): Promise<{ ok: true; rows: Record<string, unknown>[] } | { ok: false }> => {
    const statusFilter = fromStatuses.join(',');
    let update: globalThis.Response;
    try {
      update = await fetch(
        `${url}/rest/v1/store_orders?id=eq.${orderId}&status=in.(${statusFilter})`,
        {
          method: 'PATCH',
          headers: { ...headers, 'Content-Type': 'application/json', Prefer: 'return=representation' },
          body: JSON.stringify(patch),
        },
      );
    } catch {
      return { ok: false };
    }
    if (!update.ok) return { ok: false };
    const rows = (await update.json().catch(() => [])) as Record<string, unknown>[];
    return Array.isArray(rows) && rows.length > 0 ? { ok: true, rows } : { ok: false };
  };

  /**
   * Grant the buyer's ENTITLEMENT the moment an order becomes paid.
   *
   * The order records that money moved; the entitlement records what the buyer
   * may now open. Meri Library reads the entitlement, so without this row a
   * fresh purchase would only appear on the shelf through the legacy order
   * fallback — and would lose its title the moment the seller deletes the
   * listing, which is exactly the promise decision #5 makes.
   *
   * `ignore-duplicates` makes this idempotent: two confirmations of the same
   * order cannot create a second right, and a retried webhook is a no-op.
   */
  const grantEntitlement = async (
    url: string,
    headers: Record<string, string>,
    order: Record<string, unknown>,
  ): Promise<void> => {
    const buyerId = String(order.buyer_id || order.buyerId || '').trim();
    const itemId = String(order.item_id || order.itemId || '').trim();
    if (!buyerId || !itemId) return;
    const row = {
      user_id: buyerId,
      item_id: itemId,
      order_id: order.id ? String(order.id) : null,
      item_title: String(order.item_title || order.itemTitle || ''),
      seller_name: String(order.seller_name || order.sellerName || ''),
      price_paid: order.amount_paise != null ? String(order.amount_paise) : null,
      version_pinned: 1,
    };
    try {
      // UPSERT on (user_id, item_id), not `ignore-duplicates`.
      //
      // A buyer who was refunded earlier still has their old row — with
      // `revoked_at` set and `order_id` pointing at the refunded order. Buying the
      // book again sent a fresh INSERT that the unique constraint invited PostgREST
      // to ignore, so the new payment granted NOTHING: the row stayed revoked
      // forever. Merging clears the revocation and re-points the row at the order
      // that just paid.
      await fetch(`${url}/rest/v1/entitlements?on_conflict=user_id,item_id`, {
        method: 'POST',
        headers: {
          ...headers,
          'Content-Type': 'application/json',
          // A missing table (migration not applied yet) must not fail the
          // payment confirmation — the legacy order path still grants access.
          Prefer: 'resolution=merge-duplicates,return=minimal',
        },
        body: JSON.stringify([
          {
            ...row,
            granted_at: new Date().toISOString(),
            revoked_at: null,
            revoke_reason: null,
          },
        ]),
      });
    } catch {
      /* best-effort: the paid order remains the source of truth */
    }
  };

  /**
   * A refund must take the right away, not just change the order.
   *
   * `grantEntitlement` created the buyer's row the moment an order became paid,
   * and NOTHING ever revoked it. The shelf (`PurchasedShelf` →
   * `mergeWithOrders`) renders every entitlement whose `revoked_at` is null, so a
   * fully refunded book stayed readable forever — and the delisted shelf kept
   * offering its file. The order comment "access turant chala jaata hai
   * (status !== 'paid')" was true only for the order-derived grant, not for the
   * entitlement it had just written.
   *
   * Best-effort, like the grant: a missing table (migration not applied) must not
   * fail the refund, and re-running a refund is idempotent because the filter is
   * `revoked_at=is.null`.
   */
  const revokeEntitlement = async (
    url: string,
    headers: Record<string, string>,
    orderId: string,
    reason: string,
  ): Promise<void> => {
    if (!orderId) return;
    try {
      await fetch(`${url}/rest/v1/entitlements?order_id=eq.${encodeURIComponent(orderId)}&revoked_at=is.null`, {
        method: 'PATCH',
        headers: { ...headers, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
        body: JSON.stringify({
          revoked_at: new Date().toISOString(),
          revoke_reason: reason.slice(0, 120),
        }),
      });
    } catch {
      /* best-effort: the order status is still the source of truth for the grid */
    }
  };

  // ------------------------------------------------------------- refund
  // Paid order wapas — Razorpay ho to gateway se asli refund (paisa buyer ke
  // card/UPI me wapas jaata hai); manual/UPI/kisi aur gateway ke liye online
  // API hi nahi hoti, isliye seller ke "maine paisa wapas kar diya (offline)"
  // confirmation par bharosa karke status 'refunded' kar dete hain — bilkul
  // waise hi jaise manual gateway ka 'paid' bhi seller ke confirm par chalta
  // hai. Dono cases me access turant chala jaata hai (status !== 'paid').
  router.post(
    '/store/orders/refund',
    requireAuth,
    limiter,
    async (req: Request, res: Response) => {
      const url = (env('SUPABASE_URL') || env('VITE_SUPABASE_URL') || '').replace(/\/$/, '');
      const key = env('SUPABASE_SERVICE_ROLE_KEY');
      if (!url || !key) {
        return res.status(503).json({ ok: false, error: 'service_unavailable' });
      }
      const orderId = sanitizeId((req.body || {}).orderId);
      const caller = (req as Request & { user?: { id?: string; email?: string } }).user;
      const callerId = String(caller?.id || '').trim();
      // The flag selects the Platform Admin workflow; it grants no capability
      // by itself. The configured email allowlist is still checked server-side.
      const isPlatformAdminAction =
        (req.body || {}).platformAdminAction === true &&
        Boolean(deps.isPlatformAdminEmail?.(caller?.email));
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

      const found = await orderAndAuthorizeSeller(orderId, callerId, select);
      let order: Record<string, unknown>;
      if ('error' in found) {
        if (found.error === 'order_not_found') {
          return res.status(404).json({ ok: false, error: found.error });
        }
        if (!isPlatformAdminAction) {
          return res.status(403).json({ ok: false, error: found.error });
        }
        // Admin access is deliberately isolated to the allowlisted, explicit
        // Platform Admin action. It does not weaken seller checks elsewhere.
        const adminRows = await select(
          `store_orders?id=eq.${orderId}&select=id,item_id,seller_id,buyer_id,status,gateway,gateway_payment_id,amount_paise,support_status,created_at`,
        );
        if (!adminRows?.[0]) return res.status(404).json({ ok: false, error: 'order_not_found' });
        order = adminRows[0];
      } else {
        order = found.order;
      }
      if (String(order.status || '') === 'refunded') {
        // Heal a refund recorded before entitlements were revoked.
        await revokeEntitlement(url, headers, orderId, 'order_refunded');
        return res.json({ ok: true, orderId, status: 'refunded', alreadyProcessed: true }); // idempotent retry
      }
      if (String(order.status || '') === 'refund_review') {
        return res.status(409).json({
          ok: false,
          error: 'refund_outcome_unknown',
          code: 'REFUND_OUTCOME_UNKNOWN',
          message: 'The gateway refund result is still under review. Do not retry until a Platform Admin verifies the gateway record.',
        });
      }
      if (String(order.status || '') !== 'paid') {
        return res.status(409).json({ ok: false, error: 'not_refundable', status: order.status });
      }

      const gateway = String(order.gateway || 'manual');
      const amountPaise = sanitizeAmount(order.amount_paise) ?? 0;
      const adminReason = String((req.body || {}).reason || '')
        .replace(/[\u0000-\u001f\u007f]/g, ' ')
        .trim()
        .slice(0, 500);
      const offlineRefundConfirmed = (req.body || {}).offlineRefundConfirmed === true;
      if (isPlatformAdminAction && adminReason.length < 3) {
        return res.status(400).json({ ok: false, error: 'refund_reason_required', message: 'Admin refunds need a reason (at least 3 characters).' });
      }
      if (isPlatformAdminAction && amountPaise > 0 && gateway !== 'razorpay' && !offlineRefundConfirmed) {
        return res.status(400).json({ ok: false, error: 'offline_confirmation_required', message: 'Confirm that the manual/offline refund was already sent outside School-Connect.' });
      }
      if (isPlatformAdminAction && amountPaise > 0 && gateway === 'razorpay') {
        const creds = razorpayCreds(env);
        const paymentId = String(order.gateway_payment_id || '').trim();
        if (!creds || !paymentId) {
          return res.status(409).json({ ok: false, error: 'refund_needs_gateway_payment_id', message: 'A verified Razorpay payment id and gateway credentials are required.' });
        }
      }

      const adminEmail = String(caller?.email || '').trim().toLowerCase();
      const adminAuditId = isPlatformAdminAction
        ? `com_${crypto.randomUUID().replace(/-/g, '')}`
        : '';
      let adminAuditStarted = false;
      if (isPlatformAdminAction) {
        let auditInsertOk = false;
        try {
          const auditInsert = await fetch(`${url}/rest/v1/platform_commerce_audit`, {
            method: 'POST',
            headers: { ...headers, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
            body: JSON.stringify({
              id: adminAuditId,
              actor_id: callerId,
              actor_email: adminEmail,
              action: 'refund',
              entity_id: orderId,
              reason: adminReason,
              payment_gateway: gateway,
              outcome: 'started',
              details: {
                amountPaise,
                offlineRefundConfirmed: amountPaise > 0 && gateway !== 'razorpay' ? offlineRefundConfirmed : false,
              },
            }),
          });
          auditInsertOk = auditInsert.ok;
        } catch {
          auditInsertOk = false;
        }
        if (!auditInsertOk) {
          return res.status(503).json({
            ok: false,
            error: 'audit_unavailable',
            code: 'MIGRATION_MISSING',
            message: 'Refund stopped because its audit record could not be created. Apply the platform commerce migration and retry.',
          });
        }
        adminAuditStarted = true;
      }
      const finishAdminAudit = async (
        outcome: 'succeeded' | 'failed' | 'conflict',
        details: Record<string, unknown> = {},
        externalReference?: string,
      ): Promise<boolean> => {
        if (!adminAuditStarted) return true;
        try {
          const auditUpdate = await fetch(
            `${url}/rest/v1/platform_commerce_audit?id=eq.${adminAuditId}`,
            {
              method: 'PATCH',
              headers: { ...headers, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
              body: JSON.stringify({
                outcome,
                details,
                ...(externalReference ? { external_reference: externalReference } : {}),
                updated_at: new Date().toISOString(),
              }),
            },
          );
          return auditUpdate.ok;
        } catch {
          return false;
        }
      };

      // Claim atomically before any external refund request so parallel clicks
      // cannot send two refunds. Gateway refunds start in `refund_review`, not
      // `refunded`: a timeout/5xx is ambiguous and must never invite a retry or
      // tell the buyer that money definitely returned. Offline/free refunds can
      // be recorded directly because no gateway request is made.
      const gatewayRefund = gateway.toLowerCase() === 'razorpay' && amountPaise > 0;
      const claimStatus = gatewayRefund ? 'refund_review' : 'refunded';
      const claimedAt = new Date().toISOString();
      const claim = await casUpdateOrder(url, headers, orderId, ['paid'], {
        status: claimStatus,
        refund_reference: null,
        refunded_at: gatewayRefund ? null : claimedAt,
        updated_at: claimedAt,
      });
      if (!claim.ok) {
        const recheck = await select(`store_orders?id=eq.${orderId}&select=status`);
        const latestStatus = String(recheck?.[0]?.status || 'unknown');
        if (latestStatus === 'refunded') {
          const auditRecorded = await finishAdminAudit('conflict', { result: 'already_refunded' });
          return res.json({ ok: true, orderId, status: 'refunded', alreadyProcessed: true, ...(isPlatformAdminAction ? { auditRecorded } : {}) });
        }
        if (latestStatus === 'refund_review') {
          const auditRecorded = await finishAdminAudit('conflict', { result: 'refund_outcome_in_review' });
          return res.status(409).json({
            ok: false,
            error: 'refund_outcome_unknown',
            code: 'REFUND_OUTCOME_UNKNOWN',
            message: 'A gateway refund is already being processed or needs review. Do not retry until its outcome is verified.',
            ...(isPlatformAdminAction ? { auditRecorded } : {}),
          });
        }
        await finishAdminAudit('conflict', { status: latestStatus });
        return res.status(409).json({
          ok: false,
          error: 'not_refundable',
          status: latestStatus,
        });
      }

      // Offline / free refunds are final right here (the gateway path finalizes
      // below), so the buyer's right goes with the money.
      if (!gatewayRefund) {
        await revokeEntitlement(url, headers, orderId, 'order_refunded');
      }

      let externalRefundReference = '';
      if (gatewayRefund) {
        const creds = razorpayCreds(env);
        const paymentId = String(order.gateway_payment_id || '').trim();
        if (!creds || !paymentId) {
          const restored = await casUpdateOrder(url, headers, orderId, ['refund_review'], {
            status: 'paid', refund_reference: null, refunded_at: null, updated_at: new Date().toISOString(),
          });
          if (!restored.ok) {
            const auditRecorded = await finishAdminAudit('conflict', { failure: 'missing_gateway_details_order_state_pending' });
            return res.status(409).json({
              ok: false,
              code: 'REFUND_STATUS_PENDING',
              message: 'No gateway request was made, but the order could not return to paid. Keep it in Refund review and reconcile its status.',
              ...(isPlatformAdminAction ? { auditRecorded } : {}),
            });
          }
          await finishAdminAudit('failed', { failure: 'missing_gateway_payment_details' });
          return res.status(409).json({ ok: false, error: 'refund_needs_gateway_payment_id' });
        }
        try {
          const auth = Buffer.from(`${creds.keyId}:${creds.keySecret}`).toString('base64');
          const upstream = await httpFetch(
            `https://api.razorpay.com/v1/payments/${encodeURIComponent(paymentId)}/refund`,
            {
              method: 'POST',
              headers: { Authorization: `Basic ${auth}`, 'Content-Type': 'application/json' },
              body: JSON.stringify({ amount: amountPaise, speed: 'normal' }),
              signal: AbortSignal.timeout(15000),
            },
          );
          const data = (await upstream.json().catch(() => ({}))) as Record<string, unknown>;
          if (!upstream.ok) {
            // A timeout/5xx can happen after the provider accepted the refund.
            // Keep the order held in review instead of allowing a duplicate.
            if (upstream.status === 408 || upstream.status >= 500) {
              const auditRecorded = await finishAdminAudit('conflict', {
                failure: 'gateway_outcome_unknown',
                httpStatus: upstream.status,
              });
              return res.status(409).json({
                ok: false,
                error: 'refund_outcome_unknown',
                code: 'REFUND_OUTCOME_UNKNOWN',
                message: 'The gateway did not give a definitive refund result. The order is held in Refund review; verify the provider record before retrying.',
                ...(isPlatformAdminAction ? { auditRecorded } : {}),
              });
            }
            const restored = await casUpdateOrder(url, headers, orderId, ['refund_review'], {
              status: 'paid', refund_reference: null, refunded_at: null, updated_at: new Date().toISOString(),
            });
            if (!restored.ok) {
              const auditRecorded = await finishAdminAudit('conflict', {
                failure: 'gateway_rejected_order_state_pending',
                httpStatus: upstream.status,
              });
              return res.status(409).json({
                ok: false,
                code: 'REFUND_STATUS_PENDING',
                message: 'The gateway rejected the refund, but the order could not return to paid. Keep it in Refund review and reconcile its status.',
                ...(isPlatformAdminAction ? { auditRecorded } : {}),
              });
            }
            await finishAdminAudit('failed', { failure: 'gateway_rejected', httpStatus: upstream.status });
            return res.status(502).json({
              ok: false,
              error: 'refund_failed',
              code: 'GATEWAY_REFUND_REJECTED',
              message: 'The gateway rejected the refund. The order remains paid and may be reviewed before a new attempt.',
            });
          }
          externalRefundReference = String(data.id || '')
            .replace(/[\u0000-\u001f\u007f]/g, '')
            .trim()
            .slice(0, 120);
          if (!externalRefundReference) {
            const auditRecorded = await finishAdminAudit('conflict', { failure: 'gateway_success_without_reference' });
            return res.status(409).json({
              ok: false,
              error: 'refund_outcome_unknown',
              code: 'REFUND_OUTCOME_UNKNOWN',
              message: 'The gateway response lacked a refund reference. The order is held in Refund review; verify the provider record before retrying.',
              ...(isPlatformAdminAction ? { auditRecorded } : {}),
            });
          }
          const providerStatus = String(data.status || '').trim().toLowerCase().slice(0, 32);
          const providerAmount = Number(data.amount);
          const providerPaymentId = String(data.payment_id || '').trim();
          const providerConfirmsRefund =
            providerStatus === 'processed' &&
            Number.isSafeInteger(providerAmount) &&
            providerAmount === amountPaise &&
            providerPaymentId === paymentId;
          if (!providerConfirmsRefund) {
            const referenceSaved = await casUpdateOrder(url, headers, orderId, ['refund_review'], {
              refund_reference: externalRefundReference,
              updated_at: new Date().toISOString(),
            });
            if (!referenceSaved.ok) {
              const auditRecorded = await finishAdminAudit('conflict', {
                failure: 'provider_reference_not_saved_order_still_requires_review',
                providerStatus: providerStatus || null,
                gatewayRefundReference: externalRefundReference,
              }, externalRefundReference);
              return res.status(409).json({
                ok: false,
                error: 'refund_outcome_unknown',
                code: 'REFUND_OUTCOME_UNKNOWN',
                message: 'The provider returned a refund reference, but the order could not save it. The order remains held; refresh and verify the provider record before any retry.',
                ...(isPlatformAdminAction ? { auditRecorded } : {}),
              });
            }
            const auditRecorded = await finishAdminAudit('conflict', {
              failure: 'gateway_refund_not_confirmed',
              providerStatus: providerStatus || null,
              amountMatches: providerAmount === amountPaise,
              paymentMatches: providerPaymentId === paymentId,
              gatewayRefundReference: externalRefundReference,
            }, externalRefundReference);
            return res.status(409).json({
              ok: false,
              error: 'refund_outcome_unknown',
              code: 'REFUND_OUTCOME_UNKNOWN',
              message: 'The gateway response does not confirm a processed refund for this payment and amount. The order remains in Refund review; verify the provider record before retrying.',
              ...(isPlatformAdminAction ? { auditRecorded } : {}),
            });
          }
        } catch {
          // A connection error or timeout does not prove the gateway did not
          // process the request. Preserve the review hold; never auto-retry.
          const auditRecorded = await finishAdminAudit('conflict', { failure: 'gateway_outcome_unknown' });
          return res.status(409).json({
            ok: false,
            error: 'refund_outcome_unknown',
            code: 'REFUND_OUTCOME_UNKNOWN',
            message: 'The gateway result could not be confirmed. The order is held in Refund review; verify the provider record before retrying.',
            ...(isPlatformAdminAction ? { auditRecorded } : {}),
          });
        }

        const finalizedAt = new Date().toISOString();
        const finalized = await casUpdateOrder(url, headers, orderId, ['refund_review'], {
          status: 'refunded', refund_reference: externalRefundReference, refunded_at: finalizedAt, updated_at: finalizedAt,
        });
        if (finalized.ok) {
          await revokeEntitlement(url, headers, orderId, 'order_refunded_gateway');
        }
        if (!finalized.ok) {
          const recheck = await select(`store_orders?id=eq.${orderId}&select=status`);
          if (String(recheck?.[0]?.status || '') !== 'refunded') {
            const auditRecorded = await finishAdminAudit('conflict', {
              failure: 'gateway_confirmed_local_status_pending',
              gatewayRefundReference: externalRefundReference,
            }, externalRefundReference);
            return res.status(409).json({
              ok: false,
              code: 'REFUND_STATUS_PENDING',
              message: 'The gateway confirmed the refund, but the order status is still under review. Do not submit another refund; refresh and reconcile the order.',
              ...(isPlatformAdminAction ? { auditRecorded } : {}),
            });
          }
        }
      }

      // Manual/UPI and unsupported gateways do not have a connected refund
      // API. Platform Admin must confirm the money was already returned
      // externally; this route only records the status and removes access.
      const auditRecorded = await finishAdminAudit(
        'succeeded',
        {
          offlineRefundConfirmed: amountPaise > 0 && gateway !== 'razorpay' ? offlineRefundConfirmed : false,
          providerStatus: gatewayRefund ? 'processed' : null,
        },
        externalRefundReference || undefined,
      );
      return res.json({
        ok: true,
        orderId,
        status: 'refunded',
        ...(isPlatformAdminAction ? { auditRecorded } : {}),
      });
    },
  );

  // Reconcile a gateway refund whose POST timed out or returned an ambiguous
  // server response. This action only records an outcome the allowlisted admin
  // has verified in the provider dashboard; it never sends a refund or transfer.
  router.post(
    '/store/orders/refund/reconcile',
    requireAuth,
    limiter,
    async (req: Request, res: Response) => {
      const caller = (req as Request & { user?: { id?: string; email?: string } }).user;
      const callerId = String(caller?.id || '').trim();
      const isPlatformAdminAction =
        (req.body || {}).platformAdminAction === true &&
        Boolean(deps.isPlatformAdminEmail?.(caller?.email));
      if (!callerId || !isPlatformAdminAction) {
        return res.status(403).json({ ok: false, code: 'NOT_PLATFORM_ADMIN', message: 'Only an explicitly configured Platform Admin can reconcile a refund.' });
      }

      const orderId = sanitizeId(req.body?.orderId);
      const providerOutcome = req.body?.providerOutcome === 'refunded'
        ? 'refunded'
        : req.body?.providerOutcome === 'not_refunded' ? 'not_refunded' : '';
      const reason = String(req.body?.reason || '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, 500);
      const externalReference = String(req.body?.externalReference || '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, 120);
      if (!orderId || !providerOutcome || reason.length < 3 || externalReference.length < 3) {
        return res.status(400).json({
          ok: false,
          code: 'REFUND_RECONCILIATION_DETAILS_REQUIRED',
          message: 'Order, verified provider outcome, external reference, and a reason are required.',
        });
      }
      if (req.body?.confirmProviderChecked !== true) {
        return res.status(400).json({
          ok: false,
          code: 'PROVIDER_CHECK_CONFIRMATION_REQUIRED',
          message: 'Confirm that the provider record was checked before reconciling this order.',
        });
      }

      const url = (env('SUPABASE_URL') || env('VITE_SUPABASE_URL') || '').replace(/\/$/, '');
      const key = env('SUPABASE_SERVICE_ROLE_KEY');
      if (!url || !key) return res.status(503).json({ ok: false, code: 'SERVICE_UNAVAILABLE', message: 'Protected refund reconciliation is unavailable.' });
      const headers = { apikey: key, Authorization: `Bearer ${key}` };
      let rows: Record<string, unknown>[] | null = null;
      try {
        const response = await fetch(`${url}/rest/v1/store_orders?id=eq.${orderId}&select=id,status,gateway,refund_reference`, { headers });
        if (response.ok) {
          const body = await response.json().catch(() => null);
          rows = Array.isArray(body) ? body as Record<string, unknown>[] : null;
        }
      } catch {
        rows = null;
      }
      if (!rows) return res.status(503).json({ ok: false, code: 'REFUND_RECONCILIATION_UNAVAILABLE', message: 'The order could not be verified. No reconciliation was recorded.' });
      const order = rows[0];
      if (!order) return res.status(404).json({ ok: false, code: 'ORDER_NOT_FOUND', message: 'Store order was not found.' });
      if (String(order.status || '') !== 'refund_review' || String(order.gateway || '').toLowerCase() !== 'razorpay') {
        return res.status(409).json({ ok: false, code: 'ORDER_NOT_IN_REFUND_REVIEW', message: 'Only a Razorpay order held in Refund review can be reconciled.' });
      }

      const auditId = `com_${crypto.randomUUID().replace(/-/g, '')}`;
      try {
        const auditInsert = await fetch(`${url}/rest/v1/platform_commerce_audit`, {
          method: 'POST',
          headers: { ...headers, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
          body: JSON.stringify({
            id: auditId,
            actor_id: callerId,
            actor_email: String(caller?.email || '').trim().toLowerCase(),
            action: 'reconcile_refund',
            entity_id: orderId,
            reason,
            payment_gateway: 'razorpay',
            external_reference: externalReference,
            outcome: 'started',
            details: { providerOutcome, adminAttestedProviderCheck: true },
          }),
        });
        if (!auditInsert.ok) {
          return res.status(503).json({ ok: false, code: 'MIGRATION_MISSING', message: 'Refund reconciliation stopped because its audit record could not be created. Apply the commerce audit migration.' });
        }
      } catch {
        return res.status(503).json({ ok: false, code: 'AUDIT_UNAVAILABLE', message: 'Refund reconciliation stopped because its audit record could not be created.' });
      }

      const reconciledStatus = providerOutcome === 'refunded' ? 'refunded' : 'paid';
      const now = new Date().toISOString();
      const auditOutcome = async (outcome: 'succeeded' | 'failed' | 'conflict', details: Record<string, unknown>) => {
        try {
          const response = await fetch(`${url}/rest/v1/platform_commerce_audit?id=eq.${auditId}`, {
            method: 'PATCH',
            headers: { ...headers, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
            body: JSON.stringify({ outcome, details, updated_at: new Date().toISOString() }),
          });
          return response.ok;
        } catch {
          return false;
        }
      };
      let update: globalThis.Response;
      try {
        update = await fetch(`${url}/rest/v1/store_orders?id=eq.${orderId}&status=eq.refund_review`, {
          method: 'PATCH',
          headers: { ...headers, 'Content-Type': 'application/json', Prefer: 'return=representation' },
          body: JSON.stringify({
            status: reconciledStatus,
            ...(reconciledStatus === 'refunded' ? { refund_reference: externalReference } : {}),
            refunded_at: reconciledStatus === 'refunded' ? now : null,
            updated_at: now,
          }),
        });
      } catch {
        const auditRecorded = await auditOutcome('conflict', { result: 'order_update_outcome_unknown', providerOutcome });
        return res.status(409).json({ ok: false, code: 'REFUND_RECONCILIATION_PENDING', message: 'The reconciliation result could not be confirmed. Refresh the order before trying again.', auditRecorded });
      }
      if (!update.ok) {
        const auditRecorded = await auditOutcome('failed', { failure: 'order_update_failed', providerOutcome });
        return res.status(503).json({ ok: false, code: 'REFUND_RECONCILIATION_FAILED', message: 'The order status was not changed. Refresh before retrying.', auditRecorded });
      }
      const updatedRows = await update.json().catch(() => []);
      if (!Array.isArray(updatedRows) || updatedRows.length === 0) {
        const auditRecorded = await auditOutcome('conflict', { result: 'order_no_longer_in_review', providerOutcome });
        return res.status(409).json({ ok: false, code: 'ORDER_NOT_IN_REFUND_REVIEW', message: 'This order was changed in another session. Refresh the finance feed.', auditRecorded });
      }
      // A reconciliation that lands on 'refunded' is the same money event as a
      // fresh refund: the right goes with it.
      if (reconciledStatus === 'refunded') {
        try {
          await fetch(`${url}/rest/v1/entitlements?order_id=eq.${encodeURIComponent(orderId)}&revoked_at=is.null`, {
            method: 'PATCH',
            headers: { ...headers, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
            body: JSON.stringify({ revoked_at: new Date().toISOString(), revoke_reason: 'order_refunded_reconciled' }),
          });
        } catch {
          /* best-effort: the order status still reflects the refund */
        }
      }
      const auditRecorded = await auditOutcome('succeeded', { reconciledStatus, providerOutcome, externalReference });
      return res.json({ ok: true, orderId, status: reconciledStatus, auditRecorded });
    },
  );

  // ------------------------------------------------- buyer raises a problem
  // "Maine paisa diya, access nahi mila" jaisi complaint — order ke saath
  // hi record hoti hai taaki seller/admin ko exact order pata ho jiski baat
  // ho rahi hai (generic support chat me order khoj-na padhta).
  router.post(
    '/store/orders/support',
    requireAuth,
    limiter,
    async (req: Request, res: Response) => {
      const url = (env('SUPABASE_URL') || env('VITE_SUPABASE_URL') || '').replace(/\/$/, '');
      const key = env('SUPABASE_SERVICE_ROLE_KEY');
      if (!url || !key) {
        return res.status(503).json({ ok: false, error: 'service_unavailable' });
      }
      const orderId = sanitizeId((req.body || {}).orderId);
      const callerId = String((req as Request & { user?: { id?: string } }).user?.id || '').trim();
      const note = String((req.body || {}).note || '').trim().slice(0, 500);
      if (!orderId || !callerId || !note) {
        return res.status(400).json({ ok: false, error: 'missing_fields' });
      }

      const headers = { apikey: key, Authorization: `Bearer ${key}` };
      const select = async (path: string) => {
        const r = await fetch(`${url}/rest/v1/${path}`, { headers });
        if (!r.ok) return null;
        const rows = (await r.json().catch(() => [])) as Record<string, unknown>[];
        return Array.isArray(rows) ? rows : null;
      };
      const orders = await select(`store_orders?id=eq.${orderId}&select=id,buyer_id`);
      const order = orders?.[0];
      if (!order) return res.status(404).json({ ok: false, error: 'order_not_found' });
      if (String(order.buyer_id || '') !== callerId) {
        return res.status(403).json({ ok: false, error: 'not_your_order' });
      }

      const update = await fetch(`${url}/rest/v1/store_orders?id=eq.${orderId}`, {
        method: 'PATCH',
        headers: { ...headers, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
        body: JSON.stringify({
          support_status: 'open',
          support_note: note,
          support_resolution: null,
          updated_at: new Date().toISOString(),
        }),
      });
      if (!update.ok) return res.status(502).json({ ok: false, error: 'update_failed' });
      return res.json({ ok: true, orderId, supportStatus: 'open' });
    },
  );

  // --------------------------------------------- seller/admin resolves it
  router.post(
    '/store/orders/support/resolve',
    requireAuth,
    limiter,
    async (req: Request, res: Response) => {
      const url = (env('SUPABASE_URL') || env('VITE_SUPABASE_URL') || '').replace(/\/$/, '');
      const key = env('SUPABASE_SERVICE_ROLE_KEY');
      if (!url || !key) {
        return res.status(503).json({ ok: false, error: 'service_unavailable' });
      }
      const orderId = sanitizeId((req.body || {}).orderId);
      const callerId = String((req as Request & { user?: { id?: string } }).user?.id || '').trim();
      const resolution = String((req.body || {}).resolution || '').trim().slice(0, 500);
      if (!orderId || !callerId || !resolution) {
        return res.status(400).json({ ok: false, error: 'missing_fields' });
      }

      const headers = { apikey: key, Authorization: `Bearer ${key}` };
      const select = async (path: string) => {
        const r = await fetch(`${url}/rest/v1/${path}`, { headers });
        if (!r.ok) return null;
        const rows = (await r.json().catch(() => [])) as Record<string, unknown>[];
        return Array.isArray(rows) ? rows : null;
      };
      const found = await orderAndAuthorizeSeller(orderId, callerId, select);
      if ('error' in found) {
        const status = found.error === 'order_not_found' ? 404 : 403;
        return res.status(status).json({ ok: false, error: found.error });
      }

      const update = await fetch(`${url}/rest/v1/store_orders?id=eq.${orderId}`, {
        method: 'PATCH',
        headers: { ...headers, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
        body: JSON.stringify({
          support_status: 'resolved',
          support_resolution: resolution,
          updated_at: new Date().toISOString(),
        }),
      });
      if (!update.ok) return res.status(502).json({ ok: false, error: 'update_failed' });
      return res.json({ ok: true, orderId, supportStatus: 'resolved' });
    },
  );

  // ------------------------------------------- buyer expires a stuck order
  // Student ne QR/link khola hi nahi, ya beech me chhod diya — order hamesha
  // ke liye 'pending' na pada rahe. Buyer khud (seller ka intezaar kiye
  // bina) isse cancel kar sakta hai, par SIRF jab genuinely purana ho ho
  // gaya ho — server apni taraf se age dobara check karta hai, client ki
  // baat par bharosa nahi karta.
  router.post(
    '/store/orders/expire',
    requireAuth,
    limiter,
    async (req: Request, res: Response) => {
      const url = (env('SUPABASE_URL') || env('VITE_SUPABASE_URL') || '').replace(/\/$/, '');
      const key = env('SUPABASE_SERVICE_ROLE_KEY');
      if (!url || !key) {
        return res.status(503).json({ ok: false, error: 'service_unavailable' });
      }
      const orderId = sanitizeId((req.body || {}).orderId);
      const callerId = String((req as Request & { user?: { id?: string } }).user?.id || '').trim();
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
        `store_orders?id=eq.${orderId}&select=id,buyer_id,status,created_at`,
      );
      const order = orders?.[0];
      if (!order) return res.status(404).json({ ok: false, error: 'order_not_found' });
      if (String(order.buyer_id || '') !== callerId) {
        return res.status(403).json({ ok: false, error: 'not_your_order' });
      }
      if (order.status !== 'pending' && order.status !== 'created') {
        return res.status(409).json({ ok: false, error: 'not_expirable', status: order.status });
      }
      const createdAt = Date.parse(String(order.created_at || ''));
      const ageHours = Number.isFinite(createdAt) ? (Date.now() - createdAt) / 3_600_000 : Infinity;
      if (ageHours < PENDING_ORDER_EXPIRY_HOURS) {
        return res.status(409).json({ ok: false, error: 'not_old_enough', ageHours });
      }

      // Atomic — age check ke baad bhi (network delay ke beech) seller ka
      // mark-paid ya webhook ka payment isi second aa sakta tha; ye guard
      // banaata hai ki hum abhi-abhi paid hue order ko "cancel" na kar de.
      const cas = await casUpdateOrder(url, headers, orderId, ['pending', 'created'], {
        status: 'cancelled',
        updated_at: new Date().toISOString(),
      });
      if (!cas.ok) {
        const recheck = await select(`store_orders?id=eq.${orderId}&select=status`);
        if (String(recheck?.[0]?.status || '') === 'cancelled') {
          return res.json({ ok: true, orderId, status: 'cancelled' });
        }
        return res.status(409).json({
          ok: false,
          error: 'not_expirable',
          status: String(recheck?.[0]?.status || 'unknown'),
        });
      }
      return res.json({ ok: true, orderId, status: 'cancelled' });
    },
  );

  return router;
};
