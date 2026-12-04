/**
 * The plan money half must leave a record OUTSIDE the browser.
 *
 * `/plan/verify` used to prove the capture with Razorpay and then hand the
 * client a receipt — nothing durable said the sale had happened, so a cleared
 * cache or a second device erased the transaction. These tests pin the wiring
 * between the routes and `planLedger`: every paid path writes one payment row
 * and one purchase event, and every retry writes nothing new.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import express from 'express';
import http from 'node:http';
import crypto from 'node:crypto';
import { createPlanPaymentRouter } from '../planPaymentRoutes';
import type { PlanAnalyticsEventEntry, PlanPaymentEntry, PlanLedger } from '../planLedger';
import { DEFAULT_MONETIZATION_CONFIG, type PlatformMonetizationConfig } from '../../lib/monetization';

const KEY_ID = 'rzp_test_keyid';
const KEY_SECRET = 'test_secret_value';
const envWithKeys = (name: string) =>
  name === 'RAZORPAY_KEY_ID'
    ? KEY_ID
    : name === 'RAZORPAY_KEY_SECRET'
      ? KEY_SECRET
      : name === 'UPI_VPA'
        ? 'schoolconnect@upi'
        : name === 'UPI_WEBHOOK_SECRET'
          ? 'hook-secret'
          : '';

const payments: PlanPaymentEntry[] = [];
const events: PlanAnalyticsEventEntry[] = [];

const ledger: PlanLedger = {
  available: () => true,
  recordPayment: async (entry) => {
    payments.push(entry);
    return 'written';
  },
  recordEvent: async (entry) => {
    events.push(entry);
    return 'written';
  },
  analyticsDaily: async () => null,
  recentPayments: async () => null,
};

const startServer = (fetchImpl?: typeof fetch) =>
  new Promise<{ server: http.Server; base: string }>((resolve) => {
    const app = express();
    app.use(express.json());
    app.use((req: any, _res, next) => {
      req.user = { id: 'stu_1' };
      next();
    });
    app.use(
      '/api/payments',
      createPlanPaymentRouter({
        requireAuth: (_req, _res, next) => next(),
        limiter: (_req, _res, next) => next(),
        env: envWithKeys,
        loadConfig: async () => config,
        fetchImpl,
        ledger,
      }),
    );
    const server = app.listen(0, '127.0.0.1', () => {
      const addr = server.address() as { port: number };
      resolve({ server, base: `http://127.0.0.1:${addr.port}/api/payments` });
    });
  });

const post = async (url: string, body: unknown, headers: Record<string, string> = {}) => {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(body),
  });
  return { status: res.status, body: (await res.json()) as Record<string, unknown> };
};

let config: PlatformMonetizationConfig;
let server: http.Server;
let base = '';

const PLAN_ID = 'senior_1m';
const PLAN_PAISE = DEFAULT_MONETIZATION_CONFIG.independentPlans.find((p) => p.id === PLAN_ID)!.priceInr * 100;

const sign = (orderId: string, paymentId: string) =>
  crypto.createHmac('sha256', KEY_SECRET).update(`${orderId}|${paymentId}`).digest('hex');

beforeAll(async () => {
  const started = await startServer((async (url: any) => {
    if (String(url).includes('/v1/orders')) {
      return new Response(JSON.stringify({ id: 'order_plan_1', amount: PLAN_PAISE, currency: 'INR' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    return new Response(
      JSON.stringify({ id: 'pay_plan_1', order_id: 'order_plan_1', amount: PLAN_PAISE, status: 'captured' }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    );
  }) as unknown as typeof fetch);
  server = started.server;
  base = started.base;
});

afterAll(() => server?.close());

beforeEach(() => {
  config = structuredClone(DEFAULT_MONETIZATION_CONFIG);
  payments.length = 0;
  events.length = 0;
});

describe('plan ledger wiring', () => {
  it('records an abandoned checkout as `created`, not as a sale', async () => {
    const order = await post(`${base}/plan/order`, { planId: PLAN_ID, kind: 'plan' });

    expect(order.status).toBe(200);
    expect(payments).toHaveLength(1);
    expect(payments[0]).toMatchObject({
      gateway: 'razorpay',
      providerOrderId: 'order_plan_1',
      status: 'created',
      planId: PLAN_ID,
      amountPaise: PLAN_PAISE,
      userId: 'stu_1',
    });
    expect(events).toEqual([]);
  });

  it('records the capture as ONE paid row plus ONE purchase event', async () => {
    const verify = await post(`${base}/plan/verify`, {
      planId: PLAN_ID,
      kind: 'plan',
      razorpay_payment_id: 'pay_plan_1',
      razorpay_order_id: 'order_plan_1',
      razorpay_signature: sign('order_plan_1', 'pay_plan_1'),
    });

    expect(verify.status).toBe(200);
    expect(payments).toHaveLength(1);
    expect(payments[0]).toMatchObject({
      status: 'paid',
      providerPaymentId: 'pay_plan_1',
      providerOrderId: 'order_plan_1',
      amountPaise: PLAN_PAISE,
    });
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({
      eventType: 'purchase',
      planId: PLAN_ID,
      amountPaise: PLAN_PAISE,
      source: 'payment_route',
    });
  });

  it('gives the same payment row the same id on the order and the capture', async () => {
    await post(`${base}/plan/order`, { planId: PLAN_ID, kind: 'plan' });
    const verify = await post(`${base}/plan/verify`, {
      planId: PLAN_ID,
      kind: 'plan',
      razorpay_payment_id: 'pay_plan_2',
      razorpay_order_id: 'order_plan_1',
      razorpay_signature: sign('order_plan_1', 'pay_plan_2'),
    });

    expect(verify.status).toBe(200);
    expect(payments).toHaveLength(2);
    expect(payments[0].id).toBe(payments[1].id);
    // ...and the event id is the payment, so a repeated verify cannot add a
    // second sale even if the ledger insert were retried by hand.
    expect(events[0].id).toBe('pay_razorpay_pay_plan_2');

    // Replaying the same captured payment must be rejected with 409 and write nothing.
    const replay = await post(`${base}/plan/verify`, {
      planId: PLAN_ID,
      kind: 'plan',
      razorpay_payment_id: 'pay_plan_2',
      razorpay_order_id: 'order_plan_1',
      razorpay_signature: sign('order_plan_1', 'pay_plan_2'),
    });
    expect(replay.status).toBe(409);
    expect(replay.body.error).toBe('payment_already_used');
    expect(payments).toHaveLength(2);
  });

  it('records a refused capture nowhere', async () => {
    const verify = await post(`${base}/plan/verify`, {
      planId: PLAN_ID,
      kind: 'plan',
      razorpay_payment_id: 'pay_plan_1',
      razorpay_order_id: 'order_plan_1',
      razorpay_signature: 'deadbeef',
    });

    expect(verify.status).toBe(400);
    expect(payments).toEqual([]);
    expect(events).toEqual([]);
  });

  it('records a UPI transfer as created → paid, keyed on the SCP reference', async () => {
    const intent = await post(`${base}/plan/upi-intent`, { planId: PLAN_ID, kind: 'plan' });
    expect(intent.status).toBe(200);
    const ref = String(intent.body.ref);
    expect(ref).toMatch(/^SCP[0-9A-F]{16}$/);
    expect(payments[0]).toMatchObject({ gateway: 'upi', providerOrderId: ref, status: 'created' });

    const hook = await post(
      `${base}/plan/upi-webhook`,
      { ref, amountPaise: PLAN_PAISE, utr: '412345678901' },
      { 'x-upi-webhook-secret': 'hook-secret' },
    );
    expect(hook.status).toBe(200);
    expect(payments[1]).toMatchObject({
      gateway: 'upi',
      providerOrderId: ref,
      providerPaymentId: '412345678901',
      status: 'paid',
    });
    expect(payments[0].id).toBe(payments[1].id);
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({ eventType: 'purchase', id: 'pay_upi_412345678901' });
  });

  it('does not record a second sale when the webhook is replayed', async () => {
    const intent = await post(`${base}/plan/upi-intent`, { planId: PLAN_ID, kind: 'plan' });
    const ref = String(intent.body.ref);
    const body = { ref, amountPaise: PLAN_PAISE };
    await post(`${base}/plan/upi-webhook`, body, { 'x-upi-webhook-secret': 'hook-secret' });
    const replay = await post(`${base}/plan/upi-webhook`, body, { 'x-upi-webhook-secret': 'hook-secret' });

    expect(replay.body.alreadyProcessed).toBe(true);
    expect(events).toHaveLength(1);
    expect(payments.filter((p) => p.status === 'paid')).toHaveLength(1);
  });
});
