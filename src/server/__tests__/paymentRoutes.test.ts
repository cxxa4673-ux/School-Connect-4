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
      init?.method === 'PATCH' ? { ok: true, status: 204, json: async () => ([{ id: 'o1', status: 'ok' }]) } : orderRow({}),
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
      init?.method === 'PATCH' ? { ok: true, status: 204, json: async () => ([{ id: 'o1', status: 'ok' }]) } : orderRow({ status: 'paid' }),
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
      if (init?.method === 'PATCH') return { ok: true, status: 204, json: async () => ([{ id: 'o1', status: 'ok' }]) };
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

  // SECURITY REGRESSION — order.seller_id ek self-declared field hai (buyer
  // ke insert se aata hai; 20260930120000 se pehle iska item ke asli owner se
  // koi cross-check bhi nahi tha). Yahan order row khud kehti hai
  // seller_id='tea-1' (attacker ne apne order me yahi likh diya), par item ka
  // ASLI author 'tea-9' hai. Purana code sirf `order.seller_id === callerId`
  // dekh kar "tea-1 hi seller hai" maan leta — matlab attacker apni hi
  // book-chori ko khud "mark paid" karke bina paise ke access + fake earning
  // le sakta tha. Naya code hamesha item ka LIVE author_id/seller_id dekhta
  // hai (order.seller_id par bharosa nahi karta jab tak item hi delete na ho
  // chuka ho), isliye ye ab bhi 403 dega — order.seller_id kuch bhi bole.
  it('order.seller_id khud attacker ne apna id likha ho tab bhi — item ka ASLI author hi seller mana jata hai', async () => {
    const calls = stubCloud((url, init) => {
      if (init?.method === 'PATCH') return { ok: true, status: 200, json: async () => ([{ id: 'o1', status: 'ok' }]) };
      if (url.includes('marketplace_items')) {
        return { ok: true, status: 200, json: async () => [{ id: 'bk-1', author_id: 'tea-9', seller_id: 'tea-9' }] };
      }
      // Order row khud "seller_id: tea-1" bolti hai — bilkul waisa jaisa
      // attacker apne pending order insert me khud likh sakta tha.
      return orderRow({ seller_id: 'tea-1' });
    });
    const { server, base } = await startAsSeller('tea-1', (() => undefined) as never);
    try {
      const res = await post(`${base}/store/orders/mark-paid`, { orderId: 'o1' });
      expect(res.status).toBe(403);
      expect(res.body.error).toBe('not_your_book');
      expect(calls.some((c) => c.method === 'PATCH')).toBe(false);
    } finally {
      server.close();
      vi.unstubAllGlobals();
    }
  });

  // RACE — CAS filter (status=in.(pending,created)) 0 rows deta hai (buyer ne
  // isi second /mark-paid maar diya, order ab 'paid' hai). Recheck 'paid'
  // dikhata hai, to cancel 409 deta hai (order cancel NAHI hua — paid order
  // kabhi cancel se access nahi khota).
  it('cancel ke waqt order already paid ho chuka ho (race) to 409 (access nahi chhinta)', async () => {
    stubCloud((url, init) => {
      if (init?.method === 'PATCH') return { ok: true, status: 200, json: async () => ([]) }; // CAS lost
      if (url.includes('select=status')) return { ok: true, status: 200, json: async () => [{ status: 'paid' }] };
      return orderRow({});
    });
    const { server, base } = await startAsSeller('tea-1', (() => undefined) as never);
    try {
      const res = await post(`${base}/store/orders/cancel`, { orderId: 'o1' });
      expect(res.status).toBe(409);
      expect(res.body.error).toBe('not_cancellable');
    } finally {
      server.close();
      vi.unstubAllGlobals();
    }
  });
});

describe('POST /store/orders/mark-paid — seller offline/manual settlement', () => {
  const realFetch = globalThis.fetch;
  const startAsSeller = (callerId: string) =>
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
      { id: 'o1', item_id: 'bk-1', seller_id: 'tea-1', status: 'pending', ...patch },
    ],
  });

  it('seller pending order ko manual "paid" mark kar sakta hai', async () => {
    const calls = stubCloud((_url, init) =>
      init?.method === 'PATCH' ? { ok: true, status: 200, json: async () => ([{ id: 'o1', status: 'ok' }]) } : orderRow({}),
    );
    const { server, base } = await startAsSeller('tea-1');
    try {
      const res = await post(`${base}/store/orders/mark-paid`, { orderId: 'o1' });
      expect(res.status).toBe(200);
      expect(res.body.status).toBe('paid');
      const patch = calls.find((c) => c.method === 'PATCH');
      const body = JSON.parse(String(patch!.body));
      expect(body.status).toBe('paid');
      expect(body.gateway).toBe('manual');
    } finally {
      server.close();
      vi.unstubAllGlobals();
    }
  });

  it('paid hote hi entitlement UPSERT hota hai — purani revoked row naye kharid ko nahi rok sakti', async () => {
    // Refund ke baad buyer ne dobara kharida. Purana row (user_id, item_id) par
    // maujood hai aur `revoked_at` set hai; `ignore-duplicates` ke saath naya
    // INSERT chup-chaap ignore ho jata tha, matlab paisa liya aur book nahi mili.
    const calls = stubCloud((_url, init) =>
      init?.method === 'PATCH'
        ? { ok: true, status: 200, json: async () => ([{ id: 'o1', status: 'ok' }]) }
        : orderRow({ buyer_id: 'stu-1' }),
    );
    const { server, base } = await startAsSeller('tea-1');
    try {
      const res = await post(`${base}/store/orders/mark-paid`, { orderId: 'o1' });
      expect(res.body.status).toBe('paid');
      const grant = calls.find((c) => c.method === 'POST' && c.url.includes('/rest/v1/entitlements'));
      expect(grant).toBeTruthy();
      expect(grant!.url).toContain('on_conflict=user_id,item_id');
      const row = (JSON.parse(String(grant!.body)) as Record<string, unknown>[])[0];
      expect(row.revoked_at).toBeNull();
      expect(row.revoke_reason).toBeNull();
      expect(row.order_id).toBe('o1');
      expect(row.item_id).toBe('bk-1');
    } finally {
      server.close();
      vi.unstubAllGlobals();
    }
  });

  // SECURITY — caller sirf 'manual'/'upi' bol sakta hai, 'razorpay' kabhi
  // self-report se nahi likha jaata (uski apni cryptographic verify /razorpay
  // /verify route par hoti hai). Warna ek offline order "razorpay" ban kar
  // baad me refund/audit logic ko confuse kar sakta tha.
  it('gateway "razorpay" self-report allow nahi hota — "manual" me coerce ho jata hai', async () => {
    const calls = stubCloud((_url, init) =>
      init?.method === 'PATCH' ? { ok: true, status: 200, json: async () => ([{ id: 'o1', status: 'ok' }]) } : orderRow({}),
    );
    const { server, base } = await startAsSeller('tea-1');
    try {
      const res = await post(`${base}/store/orders/mark-paid`, { orderId: 'o1', gateway: 'razorpay' });
      expect(res.status).toBe(200);
      const patch = calls.find((c) => c.method === 'PATCH');
      expect(JSON.parse(String(patch!.body)).gateway).toBe('manual');
    } finally {
      server.close();
      vi.unstubAllGlobals();
    }
  });

  it('already-paid order par dobara call idempotent 200 deta hai (koi extra PATCH nahi)', async () => {
    const calls = stubCloud((_url, init) =>
      init?.method === 'PATCH' ? { ok: true, status: 200, json: async () => ([{ id: 'o1', status: 'ok' }]) } : orderRow({ status: 'paid' }),
    );
    const { server, base } = await startAsSeller('tea-1');
    try {
      const res = await post(`${base}/store/orders/mark-paid`, { orderId: 'o1' });
      expect(res.status).toBe(200);
      expect(res.body.status).toBe('paid');
      expect(calls.some((c) => c.method === 'PATCH')).toBe(false);
    } finally {
      server.close();
      vi.unstubAllGlobals();
    }
  });

  it('refunded order dobara "paid" nahi ho sakta (access wapas nahi milta)', async () => {
    stubCloud((_url, init) =>
      init?.method === 'PATCH' ? { ok: true, status: 200, json: async () => ([{ id: 'o1', status: 'ok' }]) } : orderRow({ status: 'refunded' }),
    );
    const { server, base } = await startAsSeller('tea-1');
    try {
      const res = await post(`${base}/store/orders/mark-paid`, { orderId: 'o1' });
      expect(res.status).toBe(409);
      expect(res.body.error).toBe('not_payable');
    } finally {
      server.close();
      vi.unstubAllGlobals();
    }
  });

  // RACE — expire isi second chal gaya (order ab 'cancelled'), mark-paid ka
  // CAS 0 rows deta hai; recheck 'cancelled' dikhata hai (na ki 'paid'), to
  // 409 — seller ko pata chal jaata hai ki confirm nahi hua, chup-chaap paid
  // nahi dikhta.
  it('CAS race me order cancel ho chuka nikla to 409 (chup-chaap paid nahi hota)', async () => {
    stubCloud((url, init) => {
      if (init?.method === 'PATCH') return { ok: true, status: 200, json: async () => ([]) };
      if (url.includes('select=status')) return { ok: true, status: 200, json: async () => [{ status: 'cancelled' }] };
      return orderRow({});
    });
    const { server, base } = await startAsSeller('tea-1');
    try {
      const res = await post(`${base}/store/orders/mark-paid`, { orderId: 'o1' });
      expect(res.status).toBe(409);
      expect(res.body.error).toBe('not_payable');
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
      if (init?.method === 'PATCH') return { ok: true, status: 204, json: async () => ([{ id: 'o1', status: 'ok' }]) };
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
      if (init?.method === 'PATCH') return { ok: true, status: 204, json: async () => ([{ id: 'o1', status: 'ok' }]) };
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

  // SECURITY (fail-closed) — agar auth middleware kisi wajah se `req.user`
  // set kiye bina hi pass ho jaye (misconfiguration edge-case), to ownership
  // check CHUP-CHAAP skip nahi honi chahiye. Pehle ye check sirf `callerId &&`
  // (truthy) hone par chalta tha — khaali callerId par poora check hi gayab
  // ho jaata, aur bina kisi ownership verify ke order paid ho jata.
  it('callerId khaali ho (auth edge-case) to bhi 403 — ownership check chup-chaap skip nahi hoti', async () => {
    razorpay.mockResolvedValue(paymentLookup({ id: 'pay_9', order_id: 'order_rzp_9', amount: 29900 }));
    stubCloud((url, init) => {
      if (init?.method === 'PATCH') return { ok: true, status: 204, json: async () => ([{ id: 'o1', status: 'ok' }]) };
      if (url.includes('store_orders')) {
        return {
          ok: true,
          status: 200,
          json: async () => [{ id: 'ord-9', status: 'pending', buyer_id: 'stu-9' }],
        };
      }
      return { ok: true, status: 200, json: async () => [] };
    });
    // '' (khaali string) as callerId simulate karta hai "requireAuth pass ho
    // gaya par req.user.id nahi mila" waala edge-case.
    const { server, base } = await startWithServiceKey('');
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
      if (init?.method === 'PATCH') return { ok: true, status: 204, json: async () => ([{ id: 'o1', status: 'ok' }]) };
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
      if (init?.method === 'PATCH') return { ok: true, status: 204, json: async () => ([{ id: 'o1', status: 'ok' }]) };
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

  it('Razorpay-confirmed failures are persisted for the admin failed-payments feed', async () => {
    razorpay.mockResolvedValue(paymentLookup({ status: 'failed', error_description: 'Card was declined' }));
    const calls = stubCloud((url, init) => {
      if (init?.method === 'PATCH') return { ok: true, status: 204, json: async () => [{ id: 'ord-1', status: 'failed' }] };
      if (url.includes('store_orders')) {
        return {
          ok: true,
          status: 200,
          json: async () => [{ id: 'ord-1', status: 'pending', buyer_id: 'stu-1', item_id: 'itm-1', amount_paise: 29900, gateway_order_id: 'order_rzp_1' }],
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
      expect(res.body.error).toBe('payment_not_captured');
      expect(res.body.status).toBe('failed');
      expect(res.body.failureReason).toBe('Card was declined');
      const patch = calls.find((call) => call.method === 'PATCH');
      expect(JSON.parse(String(patch!.body))).toMatchObject({
        status: 'failed',
        payment_failure_reason: 'Card was declined',
        gateway_payment_id: 'pay_1',
      });
    } finally {
      server.close();
      vi.unstubAllGlobals();
    }
  });

  it('a later verified capture can recover an order previously marked failed', async () => {
    razorpay.mockResolvedValue(paymentLookup({ status: 'captured', amount: 29900 }));
    const calls = stubCloud((url, init) => {
      if (init?.method === 'PATCH') return { ok: true, status: 204, json: async () => [{ id: 'ord-1', status: 'paid' }] };
      if (url.includes('store_orders')) {
        return {
          ok: true,
          status: 200,
          json: async () => [{ id: 'ord-1', status: 'failed', buyer_id: 'stu-1', item_id: 'itm-1', amount_paise: 29900, gateway_order_id: 'order_rzp_1' }],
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
        razorpay_payment_id: 'pay_recovered',
        razorpay_signature: signatureFor('order_rzp_1', 'pay_recovered'),
        orderId: 'ord-1',
      });
      expect(res.status).toBe(200);
      expect(res.body.status).toBe('paid');
      expect(JSON.parse(String(calls.find((call) => call.method === 'PATCH')!.body))).toMatchObject({
        status: 'paid',
        payment_failure_reason: null,
        gateway_payment_id: 'pay_recovered',
      });
    } finally {
      server.close();
      vi.unstubAllGlobals();
    }
  });

  it('a non-final gateway state remains pending and is not counted as a failure', async () => {
    razorpay.mockResolvedValue(paymentLookup({ status: 'created' }));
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
      expect(res.body.error).toBe('payment_not_captured');
      expect(calls.some((call) => call.method === 'PATCH')).toBe(false);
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
      if (init?.method === 'PATCH') return { ok: true, status: 204, json: async () => ([{ id: 'o1', status: 'ok' }]) };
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
      if (init?.method === 'PATCH') return { ok: true, status: 204, json: async () => ([{ id: 'o1', status: 'ok' }]) };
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

  // SECURITY — isi amount ke 2+ pending order me se koi ek guess karna
  // khatarnak hai (kisi aur ke order ka paisa "chura" sakta tha). Isliye ab
  // ambiguous match par seedha reject hota hai, koi order chhua nahi jata.
  it('isi amount ke 2+ pending order milein to ambiguous_match (409), koi PATCH nahi', async () => {
    const calls = stubCloud((url) => {
      if (url.includes('amount_paise=eq.29900')) {
        return {
          ok: true,
          status: 200,
          json: async () => [
            { id: 'ord-a', amount_paise: 29900, created_at: '2026-09-29T00:00:00Z' },
            { id: 'ord-b', amount_paise: 29900, created_at: '2026-09-29T01:00:00Z' },
          ],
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
      expect(res.status).toBe(409);
      expect(res.body.error).toBe('ambiguous_match');
      expect(calls.some((c) => c.method === 'PATCH')).toBe(false);
    } finally {
      server.close();
      vi.unstubAllGlobals();
    }
  });

  // SECURITY — note match milne ke baad bhi order ka ASLI amount webhook ke
  // report kiye amount se milna chahiye. Warna koi apna guess kiya hua note
  // bhej kar, ₹1 pay karke, kisi mehenge order ko poora 'paid' marwa sakta
  // tha (pehle ye check sirf fallback path par tha, note-match par nahi).
  it('note match ho par order ka asli amount alag ho to amount_mismatch (409), koi PATCH nahi', async () => {
    const calls = stubCloud((url, init) => {
      if (init?.method === 'PATCH') return { ok: true, status: 204, json: async () => ([{ id: 'o1', status: 'ok' }]) };
      if (url.includes('gateway_order_id=eq.SC-req_1')) {
        return {
          ok: true,
          status: 200,
          // Order asal me ₹499 ka hai, lekin webhook sirf ₹1 (100 paise) report kar raha hai.
          json: async () => [{ id: 'ord-expensive', amount_paise: 49900, created_at: '2026-09-29T00:00:00Z' }],
        };
      }
      return { ok: true, status: 200, json: async () => [] };
    });
    const { server, base } = await startForWebhook(WEBHOOK_SECRET);
    try {
      const res = await postWithSecret(
        `${base}/store/orders/upi-webhook`,
        { amountPaise: 100, note: 'SC-req_1' },
        WEBHOOK_SECRET,
      );
      expect(res.status).toBe(409);
      expect(res.body.error).toBe('amount_mismatch');
      expect(calls.some((c) => c.method === 'PATCH')).toBe(false);
    } finally {
      server.close();
      vi.unstubAllGlobals();
    }
  });

  // RACE — do webhook calls (jaise automation retry) usi order ko do baar na
  // process karein: PATCH filter (status=in.(pending,created)) doosri baar
  // 0 rows deta hai (order pehle hi 'paid' hai), lekin route usse "already
  // paid" recognise kar ke idempotent 200 deta hai, error nahi.
  it('order pehle hi paid ho chuka ho (race) to bhi idempotent 200', async () => {
    stubCloud((url, init) => {
      if (init?.method === 'PATCH') return { ok: true, status: 200, json: async () => ([]) }; // CAS filter matched 0 rows
      if (url.includes('gateway_order_id=eq.SC-req_1')) {
        return {
          ok: true,
          status: 200,
          json: async () => [{ id: 'ord-upi-1', amount_paise: 49900, created_at: '2026-09-29T00:00:00Z' }],
        };
      }
      if (url.includes('select=status')) {
        return { ok: true, status: 200, json: async () => [{ status: 'paid' }] };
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
    } finally {
      server.close();
      vi.unstubAllGlobals();
    }
  });
});

describe('POST /store/orders/refund, /support, /support/resolve, /expire', () => {
  const realFetch = globalThis.fetch;

  const startAs = (callerId: string, email = '') =>
    new Promise<{ server: http.Server; base: string }>((resolve) => {
      const app = express();
      app.use(express.json());
      app.use(
        '/api/payments',
        createPaymentRouter({
          requireAuth: (req: any, _res: any, next: () => void) => {
            req.user = { id: callerId, email };
            next();
          },
          limiter: noopLimiter,
          isPlatformAdminEmail: (candidate) => candidate === 'owner@example.test',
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
        init?.method === 'PATCH' ? { ok: true, status: 204, json: async () => ([{ id: 'o1', status: 'ok' }]) } : orderRow({}),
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

    it('refund ke saath entitlement revoke hota hai (warna book hamesha ke liye khuli rehti thi)', async () => {
      // `grantEntitlement` order paid hote hi row likh deta hai. Pehle refund sirf
      // `store_orders` badalta tha, isliye "Meri Library" me refunded book bani
      // rehti thi aur file khulti rehti thi.
      const calls = stubCloud((_url, init) =>
        init?.method === 'PATCH' ? { ok: true, status: 200, json: async () => [{ id: 'o1' }] } : orderRow({}),
      );
      const { server, base } = await startAs('tea-1');
      try {
        const res = await post(`${base}/store/orders/refund`, { orderId: 'o1' });
        expect(res.body.status).toBe('refunded');
        const revoke = calls.find(
          (c) => c.method === 'PATCH' && c.url.includes('/rest/v1/entitlements') && c.url.includes('order_id=eq.o1'),
        );
        expect(revoke).toBeTruthy();
        const body = JSON.parse(String(revoke!.body));
        expect(body.revoked_at).toBeTruthy();
        expect(body.revoke_reason).toBe('order_refunded');
        // Sirf active rows hi chhui jati hain — dobara refund idempotent rahe.
        expect(revoke!.url).toContain('revoked_at=is.null');
      } finally {
        server.close();
        vi.unstubAllGlobals();
      }
    });

    it('Platform Admin can refund another seller order only with a reason and an audited offline confirmation', async () => {
      const calls = stubCloud((url, init) => {
        if (init?.method === 'POST' && url.includes('platform_commerce_audit')) {
          return { ok: true, status: 201, json: async () => [] };
        }
        if (url.includes('marketplace_items')) {
          return { ok: true, status: 200, json: async () => [{ id: 'bk-1', author_id: 'tea-1' }] };
        }
        if (init?.method === 'PATCH') return { ok: true, status: 200, json: async () => [{ id: 'o1' }] };
        return orderRow({});
      });
      const { server, base } = await startAs('platform-owner-1', 'owner@example.test');
      try {
        const res = await post(`${base}/store/orders/refund`, {
          orderId: 'o1',
          platformAdminAction: true,
          reason: 'Customer refund confirmed by finance',
          offlineRefundConfirmed: true,
        });
        expect(res.status).toBe(200);
        expect(res.body.status).toBe('refunded');
        expect(res.body.auditRecorded).toBe(true);
        const auditInsert = calls.find((call) => call.method === 'POST' && call.url.includes('platform_commerce_audit'));
        expect(auditInsert).toBeTruthy();
        const audit = JSON.parse(String(auditInsert!.body));
        expect(audit.actor_id).toBe('platform-owner-1');
        expect(audit.reason).toBe('Customer refund confirmed by finance');
        expect(audit.outcome).toBe('started');
        expect(calls.filter((call) => call.method === 'PATCH' && call.url.includes('store_orders'))).toHaveLength(1);
      } finally {
        server.close();
        vi.unstubAllGlobals();
      }
    });

    it('the client admin flag alone never bypasses seller authorization', async () => {
      const calls = stubCloud((url) => url.includes('marketplace_items')
        ? { ok: true, status: 200, json: async () => [{ id: 'bk-1', author_id: 'tea-1' }] }
        : orderRow({}));
      const { server, base } = await startAs('not-a-seller', 'not-owner@example.test');
      try {
        const res = await post(`${base}/store/orders/refund`, {
          orderId: 'o1',
          platformAdminAction: true,
          reason: 'Trying to bypass the seller check',
          offlineRefundConfirmed: true,
        });
        expect(res.status).toBe(403);
        expect(calls.some((call) => call.method === 'PATCH')).toBe(false);
        expect(calls.some((call) => call.method === 'POST' && call.url.includes('platform_commerce_audit'))).toBe(false);
      } finally {
        server.close();
        vi.unstubAllGlobals();
      }
    });

    it('Platform Admin cannot record a manual refund without confirming the money was already sent', async () => {
      const calls = stubCloud((url) => url.includes('marketplace_items')
        ? { ok: true, status: 200, json: async () => [{ id: 'bk-1', author_id: 'tea-1' }] }
        : orderRow({}));
      const { server, base } = await startAs('platform-owner-1', 'owner@example.test');
      try {
        const res = await post(`${base}/store/orders/refund`, {
          orderId: 'o1',
          platformAdminAction: true,
          reason: 'Refund after support review',
        });
        expect(res.status).toBe(400);
        expect(res.body.error).toBe('offline_confirmation_required');
        expect(calls.some((call) => call.method === 'PATCH')).toBe(false);
        expect(calls.some((call) => call.method === 'POST' && call.url.includes('platform_commerce_audit'))).toBe(false);
      } finally {
        server.close();
        vi.unstubAllGlobals();
      }
    });

    it('does not execute a Platform Admin refund if the audit table is unavailable', async () => {
      const calls = stubCloud((url, init) => {
        if (init?.method === 'POST' && url.includes('platform_commerce_audit')) {
          return { ok: false, status: 404, json: async () => ({ message: 'table missing' }) };
        }
        if (url.includes('marketplace_items')) {
          return { ok: true, status: 200, json: async () => [{ id: 'bk-1', author_id: 'tea-1' }] };
        }
        return orderRow({});
      });
      const { server, base } = await startAs('platform-owner-1', 'owner@example.test');
      try {
        const res = await post(`${base}/store/orders/refund`, {
          orderId: 'o1',
          platformAdminAction: true,
          reason: 'Finance reviewed refund',
          offlineRefundConfirmed: true,
        });
        expect(res.status).toBe(503);
        expect(res.body.error).toBe('audit_unavailable');
        expect(calls.some((call) => call.method === 'PATCH' && call.url.includes('store_orders'))).toBe(false);
      } finally {
        server.close();
        vi.unstubAllGlobals();
      }
    });

    it('dusre ki book ka order refund nahi hota (403)', async () => {
      stubCloud((_url, init) =>
        init?.method === 'PATCH' ? { ok: true, status: 204, json: async () => ([{ id: 'o1', status: 'ok' }]) } : orderRow({}),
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
        init?.method === 'PATCH' ? { ok: true, status: 204, json: async () => ([{ id: 'o1', status: 'ok' }]) } : orderRow({ status: 'pending' }),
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
        init?.method === 'PATCH' ? { ok: true, status: 204, json: async () => ([{ id: 'o1', status: 'ok' }]) } : orderRow({ status: 'refunded' }),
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

    // RACE — parallel double-click / do alag requests ek saath refund maarein:
    // claim CAS (status paid -> refunded) doosri baar 0 rows deta hai, order
    // pehle hi 'refunded' hai to idempotent 200 (Razorpay ko DOUBLE refund
    // call kabhi nahi jaata — sirf jeetne wala hi gateway ko call karta hai).
    it('claim CAS race ho jaaye (order pehle hi refunded) to bhi idempotent 200', async () => {
      const calls = stubCloud((url, init) => {
        if (init?.method === 'PATCH') return { ok: true, status: 200, json: async () => ([]) }; // claim lost the race
        if (url.includes('select=status')) return { ok: true, status: 200, json: async () => [{ status: 'refunded' }] };
        return orderRow({});
      });
      const { server, base } = await startAs('tea-1');
      try {
        const res = await post(`${base}/store/orders/refund`, { orderId: 'o1' });
        expect(res.status).toBe(200);
        expect(res.body.status).toBe('refunded');
        // Razorpay refund API kabhi call nahi hua (gateway 'manual' hai is fixture me,
        // aur beech me bhi koi upstream Razorpay call nahi hona chahiye).
        expect(calls.filter((c) => c.url.includes('razorpay.com')).length).toBe(0);
      } finally {
        server.close();
        vi.unstubAllGlobals();
      }
    });

    // SECURITY (double-charge) — claim jeetne ke baad Razorpay ka refund call
    // FAIL ho (gateway down/declined): order 'refunded' hi nahi rehna chahiye
    // (buyer ka asli paisa wapas hi nahi gaya) — compensate karke wapas 'paid'
    // par le aana chahiye, taaki seller dobara try kar sake.
    describe('razorpay refund + compensate', () => {
      const startWithRazorpay = (callerId: string, fetchImpl: typeof fetch) =>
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
              fetchImpl,
            }),
          );
          const server = app.listen(0, '127.0.0.1', () => {
            const addr = server.address() as { port: number };
            resolve({ server, base: `http://127.0.0.1:${addr.port}/api/payments` });
          });
        });

      it('definite Razorpay rejection returns the order to paid for an intentional later retry', async () => {
        // Only a definite 4xx rejection restores the claim. DB uses global
        // fetch; the provider request uses the injected fetchImpl.
        const razorpay = vi.fn().mockResolvedValue({
          ok: false,
          status: 400,
          json: async () => ({ error: { description: 'Gateway declined the refund' } }),
        } as unknown as Response);
        const calls = stubCloud((_url, init) =>
          init?.method === 'PATCH'
            ? { ok: true, status: 200, json: async () => ([{ id: 'o1', status: 'ok' }]) }
            : orderRow({ gateway: 'razorpay', gateway_payment_id: 'pay_123', amount_paise: 29900 }),
        );
        const { server, base } = await startWithRazorpay('tea-1', razorpay as unknown as typeof fetch);
        try {
          const res = await post(`${base}/store/orders/refund`, { orderId: 'o1' });
          expect(res.status).toBe(502);
          expect(res.body.error).toBe('refund_failed');
          expect(razorpay).toHaveBeenCalledTimes(1);
          const patches = calls.filter((c) => c.method === 'PATCH');
          expect(patches).toHaveLength(2);
          expect(JSON.parse(String(patches[0].body)).status).toBe('refund_review');
          expect(JSON.parse(String(patches[1].body)).status).toBe('paid');
        } finally {
          server.close();
          vi.unstubAllGlobals();
        }
      });

      it('a Razorpay 5xx is ambiguous and keeps the order in refund_review', async () => {
        const razorpay = vi.fn().mockResolvedValue({
          ok: false,
          status: 502,
          json: async () => ({ error: { description: 'Temporary upstream failure' } }),
        } as unknown as Response);
        const calls = stubCloud((_url, init) =>
          init?.method === 'PATCH'
            ? { ok: true, status: 200, json: async () => ([{ id: 'o1' }]) }
            : orderRow({ gateway: 'razorpay', gateway_payment_id: 'pay_123', amount_paise: 29900 }),
        );
        const { server, base } = await startWithRazorpay('tea-1', razorpay as unknown as typeof fetch);
        try {
          const res = await post(`${base}/store/orders/refund`, { orderId: 'o1' });
          expect(res.status).toBe(409);
          expect(res.body.code).toBe('REFUND_OUTCOME_UNKNOWN');
          expect(razorpay).toHaveBeenCalledTimes(1);
          const patches = calls.filter((c) => c.method === 'PATCH');
          expect(patches).toHaveLength(1);
          expect(JSON.parse(String(patches[0].body)).status).toBe('refund_review');
        } finally {
          server.close();
          vi.unstubAllGlobals();
        }
      });

      it('a network timeout is ambiguous and never releases the retry hold', async () => {
        const razorpay = vi.fn().mockRejectedValue(new Error('socket timed out after request was sent'));
        const calls = stubCloud((_url, init) =>
          init?.method === 'PATCH'
            ? { ok: true, status: 200, json: async () => ([{ id: 'o1' }]) }
            : orderRow({ gateway: 'razorpay', gateway_payment_id: 'pay_123', amount_paise: 29900 }),
        );
        const { server, base } = await startWithRazorpay('tea-1', razorpay as unknown as typeof fetch);
        try {
          const res = await post(`${base}/store/orders/refund`, { orderId: 'o1' });
          expect(res.status).toBe(409);
          expect(res.body.code).toBe('REFUND_OUTCOME_UNKNOWN');
          const patches = calls.filter((c) => c.method === 'PATCH');
          expect(patches).toHaveLength(1);
          expect(JSON.parse(String(patches[0].body)).status).toBe('refund_review');
        } finally {
          server.close();
          vi.unstubAllGlobals();
        }
      });

      it('a success response without a refund reference stays under review', async () => {
        const razorpay = vi.fn().mockResolvedValue({
          ok: true,
          status: 200,
          json: async () => ({ status: 'processed' }),
        } as unknown as Response);
        const calls = stubCloud((_url, init) =>
          init?.method === 'PATCH'
            ? { ok: true, status: 200, json: async () => ([{ id: 'o1' }]) }
            : orderRow({ gateway: 'razorpay', gateway_payment_id: 'pay_123', amount_paise: 29900 }),
        );
        const { server, base } = await startWithRazorpay('tea-1', razorpay as unknown as typeof fetch);
        try {
          const res = await post(`${base}/store/orders/refund`, { orderId: 'o1' });
          expect(res.status).toBe(409);
          expect(res.body.code).toBe('REFUND_OUTCOME_UNKNOWN');
          const patches = calls.filter((c) => c.method === 'PATCH');
          expect(patches).toHaveLength(1);
          expect(JSON.parse(String(patches[0].body)).status).toBe('refund_review');
        } finally {
          server.close();
          vi.unstubAllGlobals();
        }
      });

      it('only an exact processed response for this payment and amount marks the refund completed', async () => {
        const razorpay = vi.fn().mockResolvedValue({
          ok: true,
          status: 200,
          json: async () => ({ id: 'rfnd_123', status: 'processed', amount: 29900, payment_id: 'pay_123' }),
        } as unknown as Response);
        const calls = stubCloud((_url, init) =>
          init?.method === 'PATCH'
            ? { ok: true, status: 200, json: async () => ([{ id: 'o1' }]) }
            : orderRow({ gateway: 'razorpay', gateway_payment_id: 'pay_123', amount_paise: 29900 }),
        );
        const { server, base } = await startWithRazorpay('tea-1', razorpay as unknown as typeof fetch);
        try {
          const res = await post(`${base}/store/orders/refund`, { orderId: 'o1' });
          expect(res.status).toBe(200);
          expect(res.body.status).toBe('refunded');
          // Order state machine: claim → finalize. A third PATCH now revokes the
          // buyer's entitlement (see the dedicated test above), so scope this to
          // store_orders instead of every write the refund makes.
          const patches = calls.filter((call) => call.method === 'PATCH' && call.url.includes('store_orders'));
          expect(patches).toHaveLength(2);
          expect(JSON.parse(String(patches[0].body)).status).toBe('refund_review');
          expect(JSON.parse(String(patches[1].body)).status).toBe('refunded');
          const revoke = calls.find((call) => call.method === 'PATCH' && call.url.includes('/rest/v1/entitlements'));
          expect(revoke).toBeTruthy();
          expect(JSON.parse(String(revoke!.body)).revoke_reason).toBe('order_refunded_gateway');
        } finally {
          server.close();
          vi.unstubAllGlobals();
        }
      });

      it('a provider-pending refund reference does not become a completed refund or a retryable order', async () => {
        const razorpay = vi.fn().mockResolvedValue({
          ok: true,
          status: 200,
          json: async () => ({ id: 'rfnd_pending_123', status: 'pending', amount: 29900, payment_id: 'pay_123' }),
        } as unknown as Response);
        const calls = stubCloud((_url, init) =>
          init?.method === 'PATCH'
            ? { ok: true, status: 200, json: async () => ([{ id: 'o1' }]) }
            : orderRow({ gateway: 'razorpay', gateway_payment_id: 'pay_123', amount_paise: 29900 }),
        );
        const { server, base } = await startWithRazorpay('tea-1', razorpay as unknown as typeof fetch);
        try {
          const res = await post(`${base}/store/orders/refund`, { orderId: 'o1' });
          expect(res.status).toBe(409);
          expect(res.body.code).toBe('REFUND_OUTCOME_UNKNOWN');
          expect(res.body.status).toBeUndefined();
          const patches = calls.filter((call) => call.method === 'PATCH');
          expect(patches).toHaveLength(2);
          expect(JSON.parse(String(patches[0].body)).status).toBe('refund_review');
          expect(JSON.parse(String(patches[1].body)).refund_reference).toBe('rfnd_pending_123');
        } finally {
          server.close();
          vi.unstubAllGlobals();
        }
      });

      it('amount_paise <= 0 (free item) ho to Razorpay ko call hi nahi kiya jaata', async () => {
        const razorpay = vi.fn();
        stubCloud((_url, init) =>
          init?.method === 'PATCH'
            ? { ok: true, status: 200, json: async () => ([{ id: 'o1', status: 'ok' }]) }
            : orderRow({ gateway: 'razorpay', gateway_payment_id: 'pay_123', amount_paise: 0 }),
        );
        const { server, base } = await startWithRazorpay('tea-1', razorpay as unknown as typeof fetch);
        try {
          const res = await post(`${base}/store/orders/refund`, { orderId: 'o1' });
          expect(res.status).toBe(200);
          expect(res.body.status).toBe('refunded');
          expect(razorpay).not.toHaveBeenCalled();
        } finally {
          server.close();
          vi.unstubAllGlobals();
        }
      });
    });
  });

  describe('refund reconciliation', () => {
    it.each([
      ['refunded', 'refunded'],
      ['not_refunded', 'paid'],
    ] as const)('records verified provider outcome %s as order status %s and audits it', async (providerOutcome, expectedStatus) => {
      const calls = stubCloud((url, init) => {
        if (url.includes('platform_commerce_audit') && init?.method === 'POST') {
          return { ok: true, status: 201, json: async () => [] };
        }
        if (url.includes('platform_commerce_audit') && init?.method === 'PATCH') {
          return { ok: true, status: 204, json: async () => [] };
        }
        if (url.includes('store_orders') && init?.method === 'PATCH') {
          return { ok: true, status: 200, json: async () => [{ id: 'o1', status: expectedStatus }] };
        }
        return orderRow({ status: 'refund_review', gateway: 'razorpay' });
      });
      const { server, base } = await startAs('platform-owner-1', 'owner@example.test');
      try {
        const res = await post(`${base}/store/orders/refund/reconcile`, {
          orderId: 'o1',
          platformAdminAction: true,
          providerOutcome,
          externalReference: 'pay_123',
          reason: 'Verified against provider dashboard',
          confirmProviderChecked: true,
        });
        expect(res.status).toBe(200);
        expect(res.body.status).toBe(expectedStatus);
        expect(res.body.auditRecorded).toBe(true);

        const auditInsertIndex = calls.findIndex((call) => call.method === 'POST' && call.url.includes('platform_commerce_audit'));
        const orderPatchIndex = calls.findIndex((call) => call.method === 'PATCH' && call.url.includes('store_orders'));
        const auditPatchIndex = calls.findIndex((call) => call.method === 'PATCH' && call.url.includes('platform_commerce_audit'));
        expect(auditInsertIndex).toBeGreaterThanOrEqual(0);
        expect(auditInsertIndex).toBeLessThan(orderPatchIndex);
        expect(orderPatchIndex).toBeLessThan(auditPatchIndex);
        const auditInsert = JSON.parse(String(calls[auditInsertIndex].body));
        expect(auditInsert.action).toBe('reconcile_refund');
        expect(auditInsert.actor_id).toBe('platform-owner-1');
        expect(auditInsert.reason).toBe('Verified against provider dashboard');
        expect(auditInsert.external_reference).toBe('pay_123');
        expect(auditInsert.details).toEqual({ providerOutcome, adminAttestedProviderCheck: true });
        expect(JSON.parse(String(calls[orderPatchIndex].body)).status).toBe(expectedStatus);
        expect(JSON.parse(String(calls[auditPatchIndex].body)).outcome).toBe('succeeded');
      } finally {
        server.close();
        vi.unstubAllGlobals();
      }
    });

    it('requires explicit provider-check confirmation before writing an audit or changing the order', async () => {
      const calls = stubCloud(() => orderRow({ status: 'refund_review', gateway: 'razorpay' }));
      const { server, base } = await startAs('platform-owner-1', 'owner@example.test');
      try {
        const res = await post(`${base}/store/orders/refund/reconcile`, {
          orderId: 'o1',
          platformAdminAction: true,
          providerOutcome: 'not_refunded',
          externalReference: 'pay_123',
          reason: 'Finance checked the provider record',
          confirmProviderChecked: false,
        });
        expect(res.status).toBe(400);
        expect(res.body.code).toBe('PROVIDER_CHECK_CONFIRMATION_REQUIRED');
        expect(calls.some((call) => call.method === 'POST' || call.method === 'PATCH')).toBe(false);
      } finally {
        server.close();
        vi.unstubAllGlobals();
      }
    });

    it('Platform Admin authorization is server-side and rejects other callers', async () => {
      const calls = stubCloud(() => orderRow({ status: 'refund_review', gateway: 'razorpay' }));
      const { server, base } = await startAs('not-platform-admin', 'not-owner@example.test');
      try {
        const res = await post(`${base}/store/orders/refund/reconcile`, {
          orderId: 'o1',
          platformAdminAction: true,
          providerOutcome: 'not_refunded',
          externalReference: 'pay_123',
          reason: 'Provider record checked',
          confirmProviderChecked: true,
        });
        expect(res.status).toBe(403);
        expect(res.body.code).toBe('NOT_PLATFORM_ADMIN');
        expect(calls).toHaveLength(0);
      } finally {
        server.close();
        vi.unstubAllGlobals();
      }
    });

    it('cannot reconcile a paid order or proceed without an audit insert', async () => {
      const calls = stubCloud((url, init) => {
        if (init?.method === 'POST' && url.includes('platform_commerce_audit')) {
          return { ok: false, status: 404, json: async () => ({}) };
        }
        return orderRow({ status: 'refund_review', gateway: 'razorpay' });
      });
      const { server, base } = await startAs('platform-owner-1', 'owner@example.test');
      try {
        const noAudit = await post(`${base}/store/orders/refund/reconcile`, {
          orderId: 'o1', platformAdminAction: true, providerOutcome: 'refunded',
          externalReference: 'rfnd_123', reason: 'Checked gateway record', confirmProviderChecked: true,
        });
        expect(noAudit.status).toBe(503);
        expect(calls.some((call) => call.method === 'PATCH' && call.url.includes('store_orders'))).toBe(false);

        vi.unstubAllGlobals();
        const paidCalls = stubCloud(() => orderRow({ status: 'paid', gateway: 'razorpay' }));
        const paid = await post(`${base}/store/orders/refund/reconcile`, {
          orderId: 'o1', platformAdminAction: true, providerOutcome: 'not_refunded',
          externalReference: 'pay_123', reason: 'Checked gateway record', confirmProviderChecked: true,
        });
        expect(paid.status).toBe(409);
        expect(paid.body.code).toBe('ORDER_NOT_IN_REFUND_REVIEW');
        expect(paidCalls.some((call) => call.method === 'POST' || call.method === 'PATCH')).toBe(false);
      } finally {
        server.close();
        vi.unstubAllGlobals();
      }
    });
  });

  describe('support', () => {
    it('buyer apna complaint raise kar sakta hai', async () => {
      const calls = stubCloud((url, init) => {
        if (init?.method === 'PATCH') return { ok: true, status: 204, json: async () => ([{ id: 'o1', status: 'ok' }]) };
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
        init?.method === 'PATCH' ? { ok: true, status: 204, json: async () => ([{ id: 'o1', status: 'ok' }]) } : orderRow({ support_status: 'open' }),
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
          ? { ok: true, status: 204, json: async () => ([{ id: 'o1', status: 'ok' }]) }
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
          ? { ok: true, status: 204, json: async () => ([{ id: 'o1', status: 'ok' }]) }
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
