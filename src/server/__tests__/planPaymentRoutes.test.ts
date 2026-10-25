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

const startServer = (env: (n: string) => string, fetchImpl?: typeof fetch) =>
  new Promise<{ server: http.Server; base: string }>((resolve) => {
    const app = express();
    app.use(express.json());
    app.use(
      '/api/payments',
      createPlanPaymentRouter({
        requireAuth: noopAuth,
        limiter: noopLimiter,
        env,
        loadConfig: async () => config,
        fetchImpl,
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
