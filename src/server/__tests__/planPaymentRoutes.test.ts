/**
 * Plan checkout — the server is the only place a plan price may come from.
 *
 * Before this, "Unlock for ₹199" wrote a local subscription and an offline order
 * line: no money moved and no gateway was involved. Now `/plan/order` charges
 * the price out of the LIVE platform config and `/plan/verify` proves the capture
 * with Razorpay before the client unlocks anything.
 *
 * What must never regress:
 *   1. no keys → `gateway_not_configured` (the UI falls back to the honest
 *      offline flow instead of pretending to charge);
 *   2. the browser cannot choose the amount — a tampered `amountPaise` in the
 *      body is ignored entirely;
 *   3. a paused/hidden plan cannot be bought through a stale tab;
 *   4. a valid signature over a ₹1 capture does not unlock a ₹399 pass.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import express from 'express';
import http from 'node:http';
import crypto from 'node:crypto';
import { createPlanPaymentRouter, pricePlanPurchase } from '../planPaymentRoutes';
import { DEFAULT_MONETIZATION_CONFIG, type PlatformMonetizationConfig } from '../../lib/monetization';

const noopAuth = (_req: unknown, _res: unknown, next: () => void) => next();
const noopLimiter = (_req: unknown, _res: unknown, next: () => void) => next();

const KEY_ID = 'rzp_test_keyid';
const KEY_SECRET = 'test_secret_value';
const envWithKeys = (name: string) =>
  name === 'RAZORPAY_KEY_ID' ? KEY_ID : name === 'RAZORPAY_KEY_SECRET' ? KEY_SECRET : '';
const envNoKeys = () => '';

let config: PlatformMonetizationConfig;

const startServer = (
  env: (n: string) => string,
  fetchImpl?: typeof fetch,
  opts: { userId?: string; kv?: any; now?: () => number } = {},
) =>
  new Promise<{ server: http.Server; base: string }>((resolve) => {
    const app = express();
    app.use(express.json());
    // The router reads `req.user.id`; tests control it per server.
    app.use((req: any, _res, next) => {
      req.user = { id: opts.userId ?? 'stu_1' };
      next();
    });
    app.use(
      '/api/payments',
      createPlanPaymentRouter({
        requireAuth: noopAuth,
        limiter: noopLimiter,
        env,
        loadConfig: async () => config,
        fetchImpl,
        kv: opts.kv ? () => opts.kv : undefined,
        now: opts.now,
      }),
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

/** Razorpay's GET /v1/payments/{id} stand-in — the amount actually captured. */
const capturedPayment = (over: Record<string, unknown> = {}) =>
  new Response(
    JSON.stringify({ id: 'pay_plan_1', order_id: 'order_plan_1', amount: 39900, status: 'captured', ...over }),
    { status: 200, headers: { 'Content-Type': 'application/json' } },
  );

const sign = (orderId: string, paymentId: string) =>
  crypto.createHmac('sha256', KEY_SECRET).update(`${orderId}|${paymentId}`).digest('hex');

let serverNoKeys: http.Server;
let baseNoKeys = '';
let serverKeys: http.Server;
let baseKeys = '';
let upstream: ReturnType<typeof vi.fn>;

const PLAN_ID = 'senior_1m';

beforeAll(async () => {
  upstream = vi.fn(async (url: any) => {
    if (String(url).includes('/v1/orders')) {
      return new Response(
        JSON.stringify({ id: 'order_plan_1', amount: 39900, currency: 'INR' }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }
    return capturedPayment();
  });
  const a = await startServer(envNoKeys);
  serverNoKeys = a.server;
  baseNoKeys = a.base;
  const b = await startServer(envWithKeys, upstream as unknown as typeof fetch);
  serverKeys = b.server;
  baseKeys = b.base;
});

afterAll(() => {
  serverNoKeys?.close();
  serverKeys?.close();
});

beforeEach(() => {
  config = structuredClone(DEFAULT_MONETIZATION_CONFIG);
  upstream.mockClear();
});

describe('pricing comes from the config, never the browser', () => {
  it('prices a plan pass from the server config', () => {
    const priced = pricePlanPurchase(config, 'plan', PLAN_ID);
    const plan = config.independentPlans.find((p) => p.id === PLAN_ID)!;
    expect(priced?.amountPaise).toBe(plan.priceInr * 100);
  });

  it('refuses a paused plan', () => {
    config = {
      ...config,
      independentPlans: config.independentPlans.map((p) =>
        p.id === PLAN_ID ? { ...p, enabled: false } : p,
      ),
    };
    expect(pricePlanPurchase(config, 'plan', PLAN_ID)).toBeNull();
  });

  it('refuses a hidden plan and an unknown id', () => {
    config = {
      ...config,
      independentPlans: config.independentPlans.map((p) =>
        p.id === PLAN_ID ? { ...p, visible: false } : p,
      ),
    };
    expect(pricePlanPurchase(config, 'plan', PLAN_ID)).toBeNull();
    expect(pricePlanPurchase(config, 'plan', 'no_such_plan')).toBeNull();
  });

  it('prices the booster pack at the configured price', () => {
    expect(pricePlanPurchase(config, 'booster', 'ai-booster')?.amountPaise).toBe(
      config.aiBoosterPriceInr * 100,
    );
  });
});

describe('POST /plan/order', () => {
  it('says the gateway is not configured instead of inventing a charge', async () => {
    const res = await post(`${baseNoKeys}/plan/order`, { planId: PLAN_ID, kind: 'plan' });
    expect(res.status).toBe(501);
    expect(res.body.error).toBe('gateway_not_configured');
  });

  it('charges the configured price and ignores a client-supplied amount', async () => {
    const plan = config.independentPlans.find((p) => p.id === PLAN_ID)!;
    const res = await post(`${baseKeys}/plan/order`, {
      planId: PLAN_ID,
      kind: 'plan',
      amountPaise: 100, // a tampered body must not reach the gateway
    });

    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
    expect(res.body.keyId).toBe(KEY_ID);

    const sent = JSON.parse(String((upstream.mock.calls[0][1] as RequestInit).body));
    expect(sent.amount).toBe(plan.priceInr * 100);
    expect(sent.notes.planId).toBe(PLAN_ID);
    // The secret never leaves the server.
    expect(JSON.stringify(res.body)).not.toContain(KEY_SECRET);
  });

  it('rejects a paused plan with a message a buyer can act on', async () => {
    config = {
      ...config,
      independentPlans: config.independentPlans.map((p) =>
        p.id === PLAN_ID ? { ...p, enabled: false } : p,
      ),
    };
    const res = await post(`${baseKeys}/plan/order`, { planId: PLAN_ID, kind: 'plan' });
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('not_purchasable');
  });
});

describe('POST /plan/verify', () => {
  const verifyBody = (over: Record<string, unknown> = {}) => ({
    planId: PLAN_ID,
    kind: 'plan',
    razorpay_order_id: 'order_plan_1',
    razorpay_payment_id: 'pay_plan_1',
    razorpay_signature: sign('order_plan_1', 'pay_plan_1'),
    ...over,
  });

  it('unlocks only after Razorpay confirms a capture that covers the price', async () => {
    const res = await post(`${baseKeys}/plan/verify`, verifyBody());
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ ok: true, planId: PLAN_ID, amountInr: 399 });
  });

  it('rejects a bad signature without asking anyone', async () => {
    const res = await post(`${baseKeys}/plan/verify`, verifyBody({ razorpay_signature: 'deadbeef' }));
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('signature_mismatch');
    expect(upstream).not.toHaveBeenCalled();
  });

  it('rejects a valid signature over an underpayment', async () => {
    upstream.mockImplementationOnce(async () => capturedPayment({ amount: 100 }));
    const res = await post(`${baseKeys}/plan/verify`, verifyBody());
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('amount_mismatch');
  });

  it('reports a provider-confirmed failure as a failure', async () => {
    upstream.mockImplementationOnce(async () =>
      capturedPayment({ status: 'failed', error_description: 'card declined' }),
    );
    const res = await post(`${baseKeys}/plan/verify`, verifyBody());
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('payment_not_captured');
    expect(String(res.body.message)).toContain('card declined');
  });

  it('keeps the caller waiting rather than guessing when the lookup fails', async () => {
    upstream.mockImplementationOnce(async () => new Response('{}', { status: 503 }));
    const res = await post(`${baseKeys}/plan/verify`, verifyBody());
    expect(res.status).toBe(502);
    expect(res.body.error).toBe('verification_unavailable');
  });

  it('refuses a payment captured for a different order', async () => {
    upstream.mockImplementationOnce(async () => capturedPayment({ order_id: 'order_someone_else' }));
    const res = await post(`${baseKeys}/plan/verify`, verifyBody());
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('order_mismatch');
  });
});

/** A tiny KV stand-in, so the UPI tests can inspect what the server wrote. */
const makeKv = () => {
  const map = new Map<string, string>();
  return {
    map,
    async get(key: string) {
      return map.get(key) ?? null;
    },
    async set(key: string, value: string) {
      map.set(key, value);
    },
  };
};

const envUpi = (name: string) =>
  name === 'UPI_VPA' ? 'school@okhdfcbank' : name === 'UPI_WEBHOOK_SECRET' ? 'hook_secret' : '';

describe('direct UPI plan checkout', () => {
  let upiServer: http.Server;
  let upiBase = '';
  let kv: ReturnType<typeof makeKv>;

  beforeAll(async () => {
    kv = makeKv();
    const started = await startServer(envUpi, undefined, { kv, userId: 'stu_1' });
    upiServer = started.server;
    upiBase = started.base;
  });

  afterAll(() => upiServer?.close());

  const getJson = async (url: string) => {
    const res = await fetch(url);
    return { status: res.status, body: (await res.json()) as Record<string, unknown> };
  };

  const intent = async (over: Record<string, unknown> = {}) =>
    post(`${upiBase}/plan/upi-intent`, { planId: PLAN_ID, kind: 'plan', ...over });

  const webhook = async (body: Record<string, unknown>, secret = 'hook_secret') => {
    const res = await fetch(`${upiBase}/plan/upi-webhook`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-upi-webhook-secret': secret },
      body: JSON.stringify(body),
    });
    return { status: res.status, body: (await res.json()) as Record<string, unknown> };
  };

  it('creates a pending order at the server price with an unguessable ref', async () => {
    const res = await intent();
    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
    expect(res.body.amountPaise).toBe(
      config.independentPlans.find((p) => p.id === PLAN_ID)!.priceInr * 100,
    );
    expect(String(res.body.ref)).toMatch(/^SCP[0-9A-F]{16}$/);
    expect(res.body.upiVpa).toBe('school@okhdfcbank');
    // The webhook secret must never be shipped to the browser.
    expect(JSON.stringify(res.body)).not.toContain('hook_secret');
  });

  it('reports pending until the webhook confirms the money', async () => {
    const created = await intent();
    const ref = String(created.body.ref);

    const pending = await getJson(`${upiBase}/plan/upi-status?ref=${ref}`);
    expect(pending.body.status).toBe('pending');

    const hook = await webhook({ ref, amountPaise: created.body.amountPaise });
    expect(hook.status).toBe(200);
    expect(hook.body).toMatchObject({ ok: true, status: 'paid', planId: PLAN_ID });

    const paid = await getJson(`${upiBase}/plan/upi-status?ref=${ref}`);
    expect(paid.body.status).toBe('paid');
  });

  it('will not confirm without the shared secret', async () => {
    const created = await intent();
    const ref = String(created.body.ref);
    const bad = await webhook({ ref, amountPaise: created.body.amountPaise }, 'wrong');
    expect(bad.status).toBe(401);
    expect(bad.body.error).toBe('bad_secret');
    expect((await getJson(`${upiBase}/plan/upi-status?ref=${ref}`)).body.status).toBe('pending');
  });

  it('refuses a short payment instead of granting the pass', async () => {
    const created = await intent();
    const ref = String(created.body.ref);
    const short = await webhook({ ref, amountPaise: 100 });
    expect(short.status).toBe(400);
    expect(short.body.error).toBe('amount_mismatch');
    expect((await getJson(`${upiBase}/plan/upi-status?ref=${ref}`)).body.status).toBe('pending');
  });

  it('is idempotent: a retried notification does not grant twice', async () => {
    const created = await intent();
    const ref = String(created.body.ref);
    const amountPaise = created.body.amountPaise;
    await webhook({ ref, amountPaise });
    const again = await webhook({ ref, amountPaise });
    expect(again.body).toMatchObject({ ok: true, alreadyProcessed: true });
  });

  it('does not reveal another account\'s order', async () => {
    const created = await intent();
    const ref = String(created.body.ref);
    const other = await startServer(envUpi, undefined, { kv, userId: 'stu_2' });
    try {
      const res = await fetch(`${other.base}/plan/upi-status?ref=${ref}`);
      expect(res.status).toBe(404);
    } finally {
      other.server.close();
    }
  });

  it('cannot be bought through a paused plan', async () => {
    config = {
      ...config,
      independentPlans: config.independentPlans.map((p) =>
        p.id === PLAN_ID ? { ...p, enabled: false } : p,
      ),
    };
    const res = await intent();
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('not_purchasable');
  });
});
