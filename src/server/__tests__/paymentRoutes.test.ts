/**
 * Book Store ke payment endpoints — gateway-agnostic hone chahiye:
 * keys na ho to saaf message, keys ho to Razorpay order + HMAC verify.
 *
 * Router ko directly test kiya gaya hai (live server nahi), kyunki yahan
 * jo cheez regress nahi honi chahiye wo routing/wiring hai: auth guard,
 * rate limiter, paise ka validation aur signature check.
 */
import { describe, it, expect, beforeAll, afterAll, beforeEach, vi } from 'vitest';
import express from 'express';
import http from 'node:http';
import crypto from 'node:crypto';
import { createPaymentRouter } from '../paymentRoutes';

const noopAuth = (_req: unknown, _res: unknown, next: () => void) => next();
const noopLimiter = (_req: unknown, _res: unknown, next: () => void) => next();

const startServer = (env: (n: string) => string, fetchImpl?: typeof fetch) =>
  new Promise<{ server: http.Server; base: string }>((resolve) => {
    const app = express();
    app.use(express.json());
    app.use(
      '/api/payments',
      createPaymentRouter({ requireAuth: noopAuth, limiter: noopLimiter, env, fetchImpl }),
    );
    const server = app.listen(0, '127.0.0.1', () => {
      const addr = server.address() as { port: number };
      resolve({ server, base: `http://127.0.0.1:${addr.port}/api/payments` });
    });
  });

const post = async (url: string, body: unknown) => {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  return { status: res.status, body: (await res.json()) as Record<string, unknown> };
};

let serverWithoutKeys: http.Server;
let baseWithoutKeys = '';
let serverWithKeys: http.Server;
let baseWithKeys = '';
/** Razorpay ki jagah ye chalega — global fetch chhua bhi nahi jata. */
let upstream: ReturnType<typeof vi.fn>;

const KEY_ID = 'rzp_test_keyid';
const KEY_SECRET = 'test_secret_value';

/**
 * Razorpay ka `GET /v1/payments/{id}` jawab. Verify route ab isse poochta hai
 * ki WAQAI kitna paisa aaya — signature sirf "ye payment is order ka hai"
 * batata hai, rakam nahi.
 */
const paymentLookup = (over: Record<string, unknown> = {}) =>
  new Response(
    JSON.stringify({ id: 'pay_1', order_id: 'order_rzp_1', amount: 29900, status: 'captured', ...over }),
    { status: 200, headers: { 'Content-Type': 'application/json' } },
  );

beforeAll(async () => {
  const noKeys = await startServer(() => '');
  serverWithoutKeys = noKeys.server;
  baseWithoutKeys = noKeys.base;
  upstream = vi.fn();
  const withKeys = await startServer(
    (n) => (n === 'RAZORPAY_KEY_ID' ? KEY_ID : n === 'RAZORPAY_KEY_SECRET' ? KEY_SECRET : ''),
    upstream as unknown as typeof fetch,
  );
  serverWithKeys = withKeys.server;
  baseWithKeys = withKeys.base;
});

beforeEach(() => {
  // Har test apne upstream calls khud dekhta hai — purane calls leak na ho.
  upstream?.mockClear();
});

afterAll(() => {
  serverWithoutKeys?.close();
  serverWithKeys?.close();
});

describe('GET /status — kaunsa gateway live hai (koi secret leak nahi)', () => {
  it('keys ke bina manual active, razorpay not configured', async () => {
    const res = await fetch(`${baseWithoutKeys}/status`);
    const body = (await res.json()) as {
      active: string;
      gateways: { id: string; configured: boolean; publicKey?: string }[];
    };
    expect(res.status).toBe(200);
    expect(body.active).toBe('manual');
    const rz = body.gateways.find((g) => g.id === 'razorpay');
    expect(rz?.configured).toBe(false);
    expect(rz?.publicKey).toBeUndefined();
  });

  it('keys ke saath razorpay active aur sirf public key bahar aati hai', async () => {
    const body = (await (await fetch(`${baseWithKeys}/status`)).json()) as {
      active: string;
      gateways: { id: string; configured: boolean; publicKey?: string }[];
    };
    expect(body.active).toBe('razorpay');
    const rz = body.gateways.find((g) => g.id === 'razorpay');
    expect(rz?.publicKey).toBe(KEY_ID);
    // Secret kabhi jawab me nahi hota.
    expect(JSON.stringify(body)).not.toContain(KEY_SECRET);
  });
});

describe('POST /razorpay/order — paid book ka gateway order', () => {
  it('keys na hone par 501 + saaf message (store chalta rehta hai)', async () => {
    const res = await post(`${baseWithoutKeys}/razorpay/order`, {
      amountPaise: 29900,
      orderId: 'ord_1',
    });
    expect(res.status).toBe(501);
    expect(res.body.error).toBe('gateway_not_configured');
    expect(String(res.body.message)).toMatch(/RAZORPAY_KEY_ID|manual/i);
  });

  it('galat amount reject hota hai (paise integer hi chalte hain)', async () => {
    for (const bad of [0, -5, 'abc', null, 1e12]) {
      const res = await post(`${baseWithKeys}/razorpay/order`, {
        amountPaise: bad,
        orderId: 'ord_1',
      });
      expect(res.status, `amount ${String(bad)} reject hona chahiye`).toBe(400);
      expect(res.body.error).toBe('invalid_amount');
    }
  });

  it('Razorpay se aaya order hi client ko milta hai (secret browser me nahi jata)', async () => {
    upstream.mockResolvedValue(
      new Response(JSON.stringify({ id: 'order_ABC', amount: 29900, currency: 'INR' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );
    {
      const res = await post(`${baseWithKeys}/razorpay/order`, {
        amountPaise: 29900,
        currency: 'inr',
        orderId: 'ord_1',
        itemTitle: 'Organic Chemistry Deep Dive',
        buyerId: 'stu-1',
        sellerId: 'tea-1',
      });
      expect(res.status).toBe(200);
      expect(res.body.id).toBe('order_ABC');
      expect(res.body.keyId).toBe(KEY_ID);

      // Upstream call me Basic auth + paise me amount gaya, aur body me secret nahi.
      const [url, init] = upstream.mock.calls[0] as [string, RequestInit];
      expect(url).toBe('https://api.razorpay.com/v1/orders');
      const auth = String((init.headers as Record<string, string>).Authorization);
      expect(auth).toBe(`Basic ${Buffer.from(`${KEY_ID}:${KEY_SECRET}`).toString('base64')}`);
      expect(init.body).toContain('"amount":29900');
      expect(init.body).toContain('"currency":"INR"');
      expect(String(res.body)).not.toContain(KEY_SECRET);
    }
  });

  it('Razorpay ka error client tak saaf pahunchta hai', async () => {
    upstream.mockResolvedValue(
      new Response(JSON.stringify({ error: { description: 'Bad credentials' } }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' },
      }),
    );
    const res = await post(`${baseWithKeys}/razorpay/order`, { amountPaise: 1000 });
    expect(res.status).toBe(502);
    expect(res.body.error).toBe('gateway_error');
    expect(res.body.message).toBe('Bad credentials');
  });
});

describe('POST /razorpay/verify — signature check', () => {
  const sign = (orderId: string, paymentId: string) =>
    crypto.createHmac('sha256', KEY_SECRET).update(`${orderId}|${paymentId}`).digest('hex');

  it('sahi signature par ok', async () => {
    const paymentId = 'pay_123';
    upstream.mockResolvedValue(paymentLookup({ id: paymentId, order_id: 'order_ABC' }));
    const res = await post(`${baseWithKeys}/razorpay/verify`, {
      razorpay_order_id: 'order_ABC',
      razorpay_payment_id: paymentId,
      razorpay_signature: sign('order_ABC', paymentId),
    });
    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
    expect(res.body.paymentId).toBe(paymentId);
  });

  it('galat signature par 400 (koi paid mark nahi hoga)', async () => {
    const res = await post(`${baseWithKeys}/razorpay/verify`, {
      razorpay_order_id: 'order_ABC',
      razorpay_payment_id: 'pay_123',
      razorpay_signature: 'deadbeef',
    });
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('signature_mismatch');
  });

  it('adhure fields par 400', async () => {
    const res = await post(`${baseWithKeys}/razorpay/verify`, { razorpay_payment_id: 'pay_1' });
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('missing_signature_fields');
  });

  it('keys na hone par 501', async () => {
    const res = await post(`${baseWithoutKeys}/razorpay/verify`, {
      razorpay_order_id: 'o',
      razorpay_payment_id: 'p',
      razorpay_signature: 's',
    });
    expect(res.status).toBe(501);
  });
});

// Raw '/razorpay/refund' (paymentId + amountPaise, no order ownership check)
// hata diya gaya — client kabhi galat body (`orderId`) bhejta tha isliye ye
// hamesha 'invalid_refund_request' deta tha, aur koi button ise call nahi
// karta tha. Asli refund flow ab '/store/orders/refund' hai (neeche dekho),
// jo Razorpay order ke liye yahi upstream API andar se khud call karta hai.

/**
 * Order cancel — seller pending order band karta hai. Yahan sabse zaroori
 * cheez ye hai ki ye route **paid order ko chhoota nahi** aur kisi doosre ki
 * book ka order bhi cancel nahi kar sakta (warna koi bhi seller kisi bhi
 * student ka access band kar deta).
 */
describe('POST /store/orders/cancel', () => {
  const realFetch = globalThis.fetch;
  const startAsSeller = (
    callerId: string,
    fetchImpl: typeof fetch,
  ): Promise<{ server: http.Server; base: string }> =>
    new Promise((resolve) => {
      const app = express();
      app.use(express.json());
      app.use(
        '/api/payments',
        createPaymentRouter({
          requireAuth: (req: any, _res: any, next: () => void) => {
            req.user = { id: callerId };
            next();
          },
          limiter: noopLimiter,
          env: (n) =>
            n === 'SUPABASE_URL'
              ? 'https://db.example'
              : n === 'SUPABASE_SERVICE_ROLE_KEY'
                ? 'svc_key'
                : '',
          fetchImpl,
        }),
      );
      const server = app.listen(0, '127.0.0.1', () => {
        const addr = server.address() as { port: number };
        resolve({ server, base: `http://127.0.0.1:${addr.port}/api/payments` });
      });
    });

  /** Supabase REST calls global fetch se hote hain — sirf wahi URL intercept karo,
   *  warna isi test ka HTTP client bhi mar jayega. */
  const stubCloud = (respond: (url: string, init?: { method?: string; body?: string }) => unknown) => {
    const calls: { url: string; method?: string; body?: string }[] = [];
    vi.stubGlobal('fetch', (input: unknown, init?: { method?: string; body?: string }) => {
      const url = String(input);
      if (!url.includes('db.example')) {
        return (realFetch as unknown as typeof fetch)(input as never, init as never);
      }
      calls.push({ url, method: init?.method, body: init?.body });
      return Promise.resolve(respond(url, init) as never);
    });
    return calls;
  };

  const orderRow = (patch: Record<string, unknown>) => ({
    ok: true,
    status: 200,
    json: async () => [
      { id: 'o1', item_id: 'bk-1', seller_id: 'tea-1', status: 'pending', ...patch },
    ],
  });

  it('pending order cancel hota hai — cloud row par status cancelled', async () => {
    const calls = stubCloud((_url, init) =>
      init?.method === 'PATCH' ? { ok: true, status: 204, json: async () => ({}) } : orderRow({}),
    );
    const { server, base } = await startAsSeller('tea-1', (() => undefined) as never);
    try {
      const res = await post(`${base}/store/orders/cancel`, { orderId: 'o1' });
      expect(res.status).toBe(200);
      expect(res.body.status).toBe('cancelled');
      const patch = calls.find((c) => c.method === 'PATCH');
      expect(patch).toBeTruthy();
      expect(JSON.parse(String(patch!.body)).status).toBe('cancelled');
    } finally {
      server.close();
      vi.unstubAllGlobals();
    }
  });

  it('paid order cancel nahi hota (access kabhi band nahi hota)', async () => {
    const calls = stubCloud((_url, init) =>
      init?.method === 'PATCH' ? { ok: true, status: 204, json: async () => ({}) } : orderRow({ status: 'paid' }),
    );
    const { server, base } = await startAsSeller('tea-1', (() => undefined) as never);
    try {
      const res = await post(`${base}/store/orders/cancel`, { orderId: 'o1' });
      expect(res.status).toBe(409);
      expect(res.body.error).toBe('not_cancellable');
      expect(calls.some((c) => c.method === 'PATCH')).toBe(false);
    } finally {
      server.close();
      vi.unstubAllGlobals();
    }
  });

  it('dusre ki book ka order cancel nahi hota', async () => {
    const calls = stubCloud((url, init) => {
      if (init?.method === 'PATCH') return { ok: true, status: 204, json: async () => ({}) };
      if (url.includes('marketplace_items')) {
        return { ok: true, status: 200, json: async () => [{ id: 'bk-1', author_id: 'tea-9' }] };
      }
      return orderRow({ seller_id: 'tea-9' });
    });
    const { server, base } = await startAsSeller('tea-1', (() => undefined) as never);
    try {
      const res = await post(`${base}/store/orders/cancel`, { orderId: 'o1' });
      expect(res.status).toBe(403);
      expect(res.body.error).toBe('not_your_book');
      expect(calls.some((c) => c.method === 'PATCH')).toBe(false);
    } finally {
      server.close();
      vi.unstubAllGlobals();
    }
  });
});

/**
 * Gateway verify ke baad order **server par** paid hota hai.
 *
 * Pehle client khud 'paid' likhta tha — browser console se koi bhi bina paise
 * ke access le sakta tha. Ab RLS bhi buyer ko rokta hai, isliye ye route hi
 * paisa confirm hone ka asli rasta hai.
 */
describe('POST /razorpay/verify — order server par paid karta hai', () => {
  const realFetch = globalThis.fetch;
  /** Razorpay lookup (amount ki tasdeek) — har test apna jawab set karta hai. */
  let razorpay: ReturnType<typeof vi.fn>;
  beforeEach(() => {
    razorpay = vi.fn().mockResolvedValue(paymentLookup());
  });
  const startWithServiceKey = (callerId: string) =>
    new Promise<{ server: http.Server; base: string }>((resolve) => {
      const app = express();
      app.use(express.json());
      app.use(
        '/api/payments',
        createPaymentRouter({
          requireAuth: (req: any, _res: any, next: () => void) => {
            req.user = { id: callerId };
            next();
          },
          limiter: noopLimiter,
          env: (n) =>
            n === 'RAZORPAY_KEY_ID'
              ? KEY_ID
              : n === 'RAZORPAY_KEY_SECRET'
                ? KEY_SECRET
                : n === 'SUPABASE_URL'
                  ? 'https://db.example'
                  : n === 'SUPABASE_SERVICE_ROLE_KEY'
                    ? 'svc_key'
                    : '',
          fetchImpl: razorpay as unknown as typeof fetch,
        }),
      );
      const server = app.listen(0, '127.0.0.1', () => {
        const addr = server.address() as { port: number };
        resolve({ server, base: `http://127.0.0.1:${addr.port}/api/payments` });
      });
    });

  const stubCloud = (respond: (url: string, init?: { method?: string; body?: string }) => unknown) => {
    const calls: { url: string; method?: string; body?: string }[] = [];
    vi.stubGlobal('fetch', (input: unknown, init?: { method?: string; body?: string }) => {
      const url = String(input);
      if (!url.includes('db.example')) {
        return (realFetch as unknown as typeof fetch)(input as never, init as never);
      }
      calls.push({ url, method: init?.method, body: init?.body });
      return Promise.resolve(respond(url, init) as never);
    });
    return calls;
  };

  const signatureFor = (orderId: string, paymentId: string) =>
    crypto.createHmac('sha256', KEY_SECRET).update(`${orderId}|${paymentId}`).digest('hex');

  it('signature valid → order cloud par paid + payment id save', async () => {
    const calls = stubCloud((url, init) => {
      if (init?.method === 'PATCH') return { ok: true, status: 204, json: async () => ({}) };
      if (url.includes('store_orders')) {
        return {
          ok: true,
          status: 200,
          json: async () => [{ id: 'ord-1', status: 'pending', buyer_id: 'stu-1' }],
        };
      }
      return { ok: true, status: 200, json: async () => [] };
    });
    const { server, base } = await startWithServiceKey('stu-1');
    try {
      const res = await post(`${base}/razorpay/verify`, {
        razorpay_order_id: 'order_rzp_1',
        razorpay_payment_id: 'pay_1',
        razorpay_signature: signatureFor('order_rzp_1', 'pay_1'),
        orderId: 'ord-1',
      });
      expect(res.status).toBe(200);
      expect(res.body.cloudUpdated).toBe(true);
      expect(res.body.status).toBe('paid');
      const patch = calls.find((c) => c.method === 'PATCH');
      expect(patch).toBeTruthy();
      const saved = JSON.parse(String(patch!.body));
      expect(saved.status).toBe('paid');
      expect(saved.gateway_payment_id).toBe('pay_1');
    } finally {
      server.close();
      vi.unstubAllGlobals();
    }
  });

  it('dusre student ke order par verify nahi chalta (403)', async () => {
    razorpay.mockResolvedValue(paymentLookup({ id: 'pay_9', order_id: 'order_rzp_9', amount: 29900 }));
    stubCloud((url, init) => {
      if (init?.method === 'PATCH') return { ok: true, status: 204, json: async () => ({}) };
      if (url.includes('store_orders')) {
        return {
          ok: true,
          status: 200,
          json: async () => [{ id: 'ord-9', status: 'pending', buyer_id: 'stu-9' }],
        };
      }
      return { ok: true, status: 200, json: async () => [] };
    });
    const { server, base } = await startWithServiceKey('stu-1');
    try {
      const res = await post(`${base}/razorpay/verify`, {
        razorpay_order_id: 'order_rzp_9',
        razorpay_payment_id: 'pay_9',
        razorpay_signature: signatureFor('order_rzp_9', 'pay_9'),
        orderId: 'ord-9',
      });
      expect(res.status).toBe(403);
      expect(res.body.error).toBe('not_your_order');
    } finally {
      server.close();
      vi.unstubAllGlobals();
    }
  });

  it('galat signature par kuch nahi likha jata', async () => {
    const calls = stubCloud(() => ({ ok: true, status: 200, json: async () => [] }));
    const { server, base } = await startWithServiceKey('stu-1');
    try {
      const res = await post(`${base}/razorpay/verify`, {
        razorpay_order_id: 'order_rzp_2',
        razorpay_payment_id: 'pay_2',
        razorpay_signature: 'deadbeef',
        orderId: 'ord-2',
      });
      expect(res.status).toBe(400);
      expect(res.body.error).toBe('signature_mismatch');
      expect(calls.some((c) => c.method === 'PATCH')).toBe(false);
    } finally {
      server.close();
      vi.unstubAllGlobals();
    }
  });

  /**
   * Signature ₹1 wale apne order ka bhi bilkul sahi banta hai — `/razorpay/order`
   * amount client se leta hai. Isliye rakam ki tasdeek listing ki keemat se
   * hoti hai (order row bhi buyer ke browser se aati hai, wo bhi bharosemand
   * nahi).
   */
  it('kam paisa de kar mehngi book nahi khulti (amount_mismatch, koi PATCH nahi)', async () => {
    razorpay.mockResolvedValue(paymentLookup({ order_id: 'order_rzp_1', amount: 100 }));
    const calls = stubCloud((url, init) => {
      if (init?.method === 'PATCH') return { ok: true, status: 204, json: async () => ({}) };
      if (url.includes('store_orders')) {
        return {
          ok: true,
          status: 200,
          json: async () => [
            { id: 'ord-1', status: 'pending', buyer_id: 'stu-1', item_id: 'itm-1', amount_paise: 100 },
          ],
        };
      }
      if (url.includes('marketplace_items')) {
        return { ok: true, status: 200, json: async () => [{ id: 'itm-1', price: '₹299' }] };
      }
      return { ok: true, status: 200, json: async () => [] };
    });
    const { server, base } = await startWithServiceKey('stu-1');
    try {
      const res = await post(`${base}/razorpay/verify`, {
        razorpay_order_id: 'order_rzp_1',
        razorpay_payment_id: 'pay_1',
        razorpay_signature: signatureFor('order_rzp_1', 'pay_1'),
        orderId: 'ord-1',
      });
      expect(res.status).toBe(400);
      expect(res.body.error).toBe('amount_mismatch');
      expect(calls.some((c) => c.method === 'PATCH')).toBe(false);
    } finally {
      server.close();
      vi.unstubAllGlobals();
    }
  });

  it('poori keemat par order paid hota hai', async () => {
    razorpay.mockResolvedValue(paymentLookup({ order_id: 'order_rzp_1', amount: 29900 }));
    const calls = stubCloud((url, init) => {
      if (init?.method === 'PATCH') return { ok: true, status: 204, json: async () => ({}) };
      if (url.includes('store_orders')) {
        return {
          ok: true,
          status: 200,
          json: async () => [
            { id: 'ord-1', status: 'pending', buyer_id: 'stu-1', item_id: 'itm-1', amount_paise: 29900 },
          ],
        };
      }
      if (url.includes('marketplace_items')) {
        return { ok: true, status: 200, json: async () => [{ id: 'itm-1', price: '₹299' }] };
      }
      return { ok: true, status: 200, json: async () => [] };
    });
    const { server, base } = await startWithServiceKey('stu-1');
    try {
      const res = await post(`${base}/razorpay/verify`, {
        razorpay_order_id: 'order_rzp_1',
        razorpay_payment_id: 'pay_1',
        razorpay_signature: signatureFor('order_rzp_1', 'pay_1'),
        orderId: 'ord-1',
      });
      expect(res.status).toBe(200);
      expect(res.body.status).toBe('paid');
      expect(calls.some((c) => c.method === 'PATCH')).toBe(true);
    } finally {
      server.close();
      vi.unstubAllGlobals();
    }
  });

  it('gateway se tasdeek na ho paye to order paid nahi hota (502)', async () => {
    razorpay.mockRejectedValue(new Error('network down'));
    const calls = stubCloud(() => ({ ok: true, status: 200, json: async () => [] }));
    const { server, base } = await startWithServiceKey('stu-1');
    try {
      const res = await post(`${base}/razorpay/verify`, {
        razorpay_order_id: 'order_rzp_1',
        razorpay_payment_id: 'pay_1',
        razorpay_signature: signatureFor('order_rzp_1', 'pay_1'),
        orderId: 'ord-1',
      });
      expect(res.status).toBe(502);
      expect(res.body.error).toBe('verification_unavailable');
      expect(calls.some((c) => c.method === 'PATCH')).toBe(false);
    } finally {
      server.close();
      vi.unstubAllGlobals();
    }
  });

  it('kisi aur razorpay order ka payment is order par nahi chipkta', async () => {
    razorpay.mockResolvedValue(paymentLookup({ order_id: 'order_rzp_OTHER', amount: 29900 }));
    const calls = stubCloud(() => ({ ok: true, status: 200, json: async () => [] }));
    const { server, base } = await startWithServiceKey('stu-1');
    try {
      const res = await post(`${base}/razorpay/verify`, {
        razorpay_order_id: 'order_rzp_1',
        razorpay_payment_id: 'pay_1',
        razorpay_signature: signatureFor('order_rzp_1', 'pay_1'),
        orderId: 'ord-1',
      });
      expect(res.status).toBe(400);
      expect(res.body.error).toBe('order_mismatch');
      expect(calls.some((c) => c.method === 'PATCH')).toBe(false);
    } finally {
      server.close();
      vi.unstubAllGlobals();
    }
  });
});

describe('POST /store/orders/upi-webhook — free direct-UPI auto-confirm', () => {
  const realFetch = globalThis.fetch;
  const WEBHOOK_SECRET = 'super-secret-token';

  const startForWebhook = (secret: string) =>
    new Promise<{ server: http.Server; base: string }>((resolve) => {
      const app = express();
      app.use(express.json());
      app.use(
        '/api/payments',
        createPaymentRouter({
          requireAuth: noopAuth,
          limiter: noopLimiter,
          env: (n) =>
            n === 'UPI_WEBHOOK_SECRET'
              ? secret
              : n === 'SUPABASE_URL'
                ? 'https://db.example'
                : n === 'SUPABASE_SERVICE_ROLE_KEY'
                  ? 'svc_key'
                  : '',
        }),
      );
      const server = app.listen(0, '127.0.0.1', () => {
        const addr = server.address() as { port: number };
        resolve({ server, base: `http://127.0.0.1:${addr.port}/api/payments` });
      });
    });

  const stubCloud = (respond: (url: string, init?: { method?: string; body?: string }) => unknown) => {
    const calls: { url: string; method?: string; body?: string }[] = [];
    vi.stubGlobal('fetch', (input: unknown, init?: { method?: string; body?: string }) => {
      const url = String(input);
      if (!url.includes('db.example')) {
        return (realFetch as unknown as typeof fetch)(input as never, init as never);
      }
      calls.push({ url, method: init?.method, body: init?.body });
      return Promise.resolve(respond(url, init) as never);
    });
    return calls;
  };

  const postWithSecret = async (url: string, body: unknown, secret?: string) => {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(secret ? { 'x-upi-webhook-secret': secret } : {}),
      },
      body: JSON.stringify(body),
    });
    return { status: res.status, body: (await res.json()) as Record<string, unknown> };
  };

  it('secret configure na hone par route hamesha 404 deta hai (safe default)', async () => {
    const { server, base } = await startForWebhook('');
    try {
      const res = await postWithSecret(`${base}/store/orders/upi-webhook`, { amountPaise: 10000 }, 'anything');
      expect(res.status).toBe(404);
      expect(res.body.error).toBe('not_enabled');
    } finally {
      server.close();
    }
  });

  it('galat secret 401 deta hai, koi order chhua nahi jata', async () => {
    const calls = stubCloud(() => ({ ok: true, status: 200, json: async () => [] }));
    const { server, base } = await startForWebhook(WEBHOOK_SECRET);
    try {
      const res = await postWithSecret(
        `${base}/store/orders/upi-webhook`,
        { amountPaise: 10000 },
        'wrong-secret',
      );
      expect(res.status).toBe(401);
      expect(calls.length).toBe(0);
    } finally {
      server.close();
      vi.unstubAllGlobals();
    }
  });

  it('sahi secret + note match: order paid ho jata hai', async () => {
    const calls = stubCloud((url, init) => {
      if (init?.method === 'PATCH') return { ok: true, status: 204, json: async () => ({}) };
      if (url.includes('gateway_order_id=eq.SC-req_1')) {
        return {
          ok: true,
          status: 200,
          json: async () => [{ id: 'ord-upi-1', amount_paise: 49900, created_at: '2026-01-01T00:00:00Z' }],
        };
      }
      return { ok: true, status: 200, json: async () => [] };
    });
    const { server, base } = await startForWebhook(WEBHOOK_SECRET);
    try {
      const res = await postWithSecret(
        `${base}/store/orders/upi-webhook`,
        { amountPaise: 49900, note: 'SC-req_1' },
        WEBHOOK_SECRET,
      );
      expect(res.status).toBe(200);
      expect(res.body.status).toBe('paid');
      expect(res.body.orderId).toBe('ord-upi-1');
      const patch = calls.find((c) => c.method === 'PATCH');
      expect(patch).toBeTruthy();
      expect(JSON.parse(String(patch!.body)).status).toBe('paid');
    } finally {
      server.close();
      vi.unstubAllGlobals();
    }
  });

  it('note na mile to amount se fallback match hota hai', async () => {
    const calls = stubCloud((url, init) => {
      if (init?.method === 'PATCH') return { ok: true, status: 204, json: async () => ({}) };
      if (url.includes('gateway_order_id=eq.')) return { ok: true, status: 200, json: async () => [] };
      if (url.includes('amount_paise=eq.29900')) {
        return {
          ok: true,
          status: 200,
          json: async () => [{ id: 'ord-upi-2', amount_paise: 29900, created_at: '2026-01-01T00:00:00Z' }],
        };
      }
      return { ok: true, status: 200, json: async () => [] };
    });
    const { server, base } = await startForWebhook(WEBHOOK_SECRET);
    try {
      const res = await postWithSecret(
        `${base}/store/orders/upi-webhook`,
        { amountPaise: 29900 },
        WEBHOOK_SECRET,
      );
      expect(res.status).toBe(200);
      expect(res.body.orderId).toBe('ord-upi-2');
      expect(calls.some((c) => c.method === 'PATCH')).toBe(true);
    } finally {
      server.close();
      vi.unstubAllGlobals();
    }
  });

  it('koi matching pending order na ho to 404, kuch bhi PATCH nahi hota', async () => {
    const calls = stubCloud(() => ({ ok: true, status: 200, json: async () => [] }));
    const { server, base } = await startForWebhook(WEBHOOK_SECRET);
    try {
      const res = await postWithSecret(
        `${base}/store/orders/upi-webhook`,
        { amountPaise: 12300 },
        WEBHOOK_SECRET,
      );
      expect(res.status).toBe(404);
      expect(res.body.error).toBe('no_matching_order');
      expect(calls.some((c) => c.method === 'PATCH')).toBe(false);
    } finally {
      server.close();
      vi.unstubAllGlobals();
    }
  });

  it('invalid amount 400 deta hai', async () => {
    const { server, base } = await startForWebhook(WEBHOOK_SECRET);
    try {
      const res = await postWithSecret(
        `${base}/store/orders/upi-webhook`,
        { amountPaise: 0 },
        WEBHOOK_SECRET,
      );
      expect(res.status).toBe(400);
      expect(res.body.error).toBe('invalid_amount');
    } finally {
      server.close();
    }
  });
});

describe('POST /store/orders/refund, /support, /support/resolve, /expire', () => {
  const realFetch = globalThis.fetch;

  const startAs = (callerId: string) =>
    new Promise<{ server: http.Server; base: string }>((resolve) => {
      const app = express();
      app.use(express.json());
      app.use(
        '/api/payments',
        createPaymentRouter({
          requireAuth: (req: any, _res: any, next: () => void) => {
            req.user = { id: callerId };
            next();
          },
          limiter: noopLimiter,
          env: (n) =>
            n === 'SUPABASE_URL'
              ? 'https://db.example'
              : n === 'SUPABASE_SERVICE_ROLE_KEY'
                ? 'svc_key'
                : '',
        }),
      );
      const server = app.listen(0, '127.0.0.1', () => {
        const addr = server.address() as { port: number };
        resolve({ server, base: `http://127.0.0.1:${addr.port}/api/payments` });
      });
    });

  const stubCloud = (respond: (url: string, init?: { method?: string; body?: string }) => unknown) => {
    const calls: { url: string; method?: string; body?: string }[] = [];
    vi.stubGlobal('fetch', (input: unknown, init?: { method?: string; body?: string }) => {
      const url = String(input);
      if (!url.includes('db.example')) {
        return (realFetch as unknown as typeof fetch)(input as never, init as never);
      }
      calls.push({ url, method: init?.method, body: init?.body });
      return Promise.resolve(respond(url, init) as never);
    });
    return calls;
  };

  const orderRow = (patch: Record<string, unknown>) => ({
    ok: true,
    status: 200,
    json: async () => [
      {
        id: 'o1',
        item_id: 'bk-1',
        seller_id: 'tea-1',
        buyer_id: 'stu-1',
        status: 'paid',
        gateway: 'manual',
        amount_paise: 29900,
        created_at: '2020-01-01T00:00:00Z',
        ...patch,
      },
    ],
  });

  describe('refund', () => {
    it('seller apne paid order ka manual refund kar sakta hai', async () => {
      const calls = stubCloud((_url, init) =>
        init?.method === 'PATCH' ? { ok: true, status: 204, json: async () => ({}) } : orderRow({}),
      );
      const { server, base } = await startAs('tea-1');
      try {
        const res = await post(`${base}/store/orders/refund`, { orderId: 'o1' });
        expect(res.status).toBe(200);
        expect(res.body.status).toBe('refunded');
        const patch = calls.find((c) => c.method === 'PATCH');
        expect(JSON.parse(String(patch!.body)).status).toBe('refunded');
      } finally {
        server.close();
        vi.unstubAllGlobals();
      }
    });

    it('dusre ki book ka order refund nahi hota (403)', async () => {
      stubCloud((_url, init) =>
        init?.method === 'PATCH' ? { ok: true, status: 204, json: async () => ({}) } : orderRow({}),
      );
      const { server, base } = await startAs('someone-else');
      try {
        const res = await post(`${base}/store/orders/refund`, { orderId: 'o1' });
        expect(res.status).toBe(403);
      } finally {
        server.close();
        vi.unstubAllGlobals();
      }
    });

    it('pending order refund nahi hota (sirf paid ho sakta hai)', async () => {
      stubCloud((_url, init) =>
        init?.method === 'PATCH' ? { ok: true, status: 204, json: async () => ({}) } : orderRow({ status: 'pending' }),
      );
      const { server, base } = await startAs('tea-1');
      try {
        const res = await post(`${base}/store/orders/refund`, { orderId: 'o1' });
        expect(res.status).toBe(409);
        expect(res.body.error).toBe('not_refundable');
      } finally {
        server.close();
        vi.unstubAllGlobals();
      }
    });

    it('dobara refund call karna idempotent hai (already refunded)', async () => {
      stubCloud((_url, init) =>
        init?.method === 'PATCH' ? { ok: true, status: 204, json: async () => ({}) } : orderRow({ status: 'refunded' }),
      );
      const { server, base } = await startAs('tea-1');
      try {
        const res = await post(`${base}/store/orders/refund`, { orderId: 'o1' });
        expect(res.status).toBe(200);
        expect(res.body.status).toBe('refunded');
      } finally {
        server.close();
        vi.unstubAllGlobals();
      }
    });
  });

  describe('support', () => {
    it('buyer apna complaint raise kar sakta hai', async () => {
      const calls = stubCloud((url, init) => {
        if (init?.method === 'PATCH') return { ok: true, status: 204, json: async () => ({}) };
        if (url.includes('store_orders?id=eq.o1&select=id,buyer_id')) {
          return { ok: true, status: 200, json: async () => [{ id: 'o1', buyer_id: 'stu-1' }] };
        }
        return { ok: true, status: 200, json: async () => [] };
      });
      const { server, base } = await startAs('stu-1');
      try {
        const res = await post(`${base}/store/orders/support`, { orderId: 'o1', note: 'Access nahi mila' });
        expect(res.status).toBe(200);
        expect(res.body.supportStatus).toBe('open');
        const patch = calls.find((c) => c.method === 'PATCH');
        const body = JSON.parse(String(patch!.body));
        expect(body.support_status).toBe('open');
        expect(body.support_note).toBe('Access nahi mila');
      } finally {
        server.close();
        vi.unstubAllGlobals();
      }
    });

    it('dusre ke order par complaint nahi kar sakta', async () => {
      stubCloud((url) => {
        if (url.includes('select=id,buyer_id')) {
          return { ok: true, status: 200, json: async () => [{ id: 'o1', buyer_id: 'stu-1' }] };
        }
        return { ok: true, status: 200, json: async () => [] };
      });
      const { server, base } = await startAs('stu-2');
      try {
        const res = await post(`${base}/store/orders/support`, { orderId: 'o1', note: 'Test' });
        expect(res.status).toBe(403);
      } finally {
        server.close();
        vi.unstubAllGlobals();
      }
    });

    it('seller complaint resolve kar sakta hai', async () => {
      const calls = stubCloud((_url, init) =>
        init?.method === 'PATCH' ? { ok: true, status: 204, json: async () => ({}) } : orderRow({ support_status: 'open' }),
      );
      const { server, base } = await startAs('tea-1');
      try {
        const res = await post(`${base}/store/orders/support/resolve`, {
          orderId: 'o1',
          resolution: 'Access de diya gaya',
        });
        expect(res.status).toBe(200);
        expect(res.body.supportStatus).toBe('resolved');
        const patch = calls.find((c) => c.method === 'PATCH');
        expect(JSON.parse(String(patch!.body)).support_resolution).toBe('Access de diya gaya');
      } finally {
        server.close();
        vi.unstubAllGlobals();
      }
    });
  });

  describe('expire', () => {
    it('bahut purana pending order buyer khud expire kar sakta hai', async () => {
      const calls = stubCloud((_url, init) =>
        init?.method === 'PATCH'
          ? { ok: true, status: 204, json: async () => ({}) }
          : orderRow({ status: 'pending', created_at: '2000-01-01T00:00:00Z' }),
      );
      const { server, base } = await startAs('stu-1');
      try {
        const res = await post(`${base}/store/orders/expire`, { orderId: 'o1' });
        expect(res.status).toBe(200);
        expect(res.body.status).toBe('cancelled');
        expect(calls.some((c) => c.method === 'PATCH')).toBe(true);
      } finally {
        server.close();
        vi.unstubAllGlobals();
      }
    });

    it('abhi purana nahi hua order expire nahi hota', async () => {
      stubCloud((_url, init) =>
        init?.method === 'PATCH'
          ? { ok: true, status: 204, json: async () => ({}) }
          : orderRow({ status: 'pending', created_at: new Date().toISOString() }),
      );
      const { server, base } = await startAs('stu-1');
      try {
        const res = await post(`${base}/store/orders/expire`, { orderId: 'o1' });
        expect(res.status).toBe(409);
        expect(res.body.error).toBe('not_old_enough');
      } finally {
        server.close();
        vi.unstubAllGlobals();
      }
    });

    it('dusre ka order expire nahi kar sakta', async () => {
      stubCloud(() => orderRow({ status: 'pending', created_at: '2000-01-01T00:00:00Z' }));
      const { server, base } = await startAs('kisi-aur');
      try {
        const res = await post(`${base}/store/orders/expire`, { orderId: 'o1' });
        expect(res.status).toBe(403);
      } finally {
        server.close();
        vi.unstubAllGlobals();
      }
    });

    it('paid order expire nahi ho sakta', async () => {
      stubCloud(() => orderRow({ status: 'paid', created_at: '2000-01-01T00:00:00Z' }));
      const { server, base } = await startAs('stu-1');
      try {
        const res = await post(`${base}/store/orders/expire`, { orderId: 'o1' });
        expect(res.status).toBe(409);
        expect(res.body.error).toBe('not_expirable');
      } finally {
        server.close();
        vi.unstubAllGlobals();
      }
    });
  });
});
