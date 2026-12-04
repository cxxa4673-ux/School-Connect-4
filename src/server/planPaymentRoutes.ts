import express, { Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import type { PlatformMonetizationConfig } from '../lib/monetization';
import { createPlanLedger, type PlanLedger } from './planLedger';

/**
 * Plan / booster checkout — the money half of "Unlock for ₹X".
 *
 * Until now a plan click wrote a LOCAL subscription and an offline order line:
 * nothing was charged, and the confirmation dialog had to say so. The book store
 * already had a working Razorpay path; this is the same gateway, applied to plan
 * passes and AI booster packs, with two rules that make it safe:
 *
 *   1. **The price never comes from the browser.** `/plan/order` re-reads the
 *      live monetization config from KV and charges THAT price (plus `enabled`
 *      and `visible` checks). A client cannot buy a ₹399 pass for ₹1.
 *   2. **Verification is server-side.** `/plan/verify` recomputes the Razorpay
 *      signature with the secret, then asks Razorpay what was actually
 *      captured and compares it with the same server-side price. Only then does
 *      the caller get `ok: true`, and only then does the client activate the
 *      plan locally (subscriptions live in the browser, so the grant is local —
 *      the payment proof is not).
 *
 * With no Razorpay keys both routes answer `gateway_not_configured`, and the UI
 * keeps using the offline flow it already had.
 */

export interface PlanPaymentDeps {
  requireAuth: (req: Request, res: Response, next: NextFunction) => void;
  limiter: (req: Request, res: Response, next: NextFunction) => void;
  env: (name: string) => string;
  /** Live platform config (KV in production, defaults otherwise). */
  loadConfig: () => Promise<PlatformMonetizationConfig>;
  fetchImpl?: typeof fetch;
  /**
   * Key-value store for direct-UPI plan orders. A UPI payment has no signature
   * to verify — the confirmation arrives out of band — so the pending order has
   * to live on the SERVER; a browser-held order id would let anyone "confirm"
   * their own pass. Defaults to an in-process memory store (single instance).
   */
  kv?: () => { get(key: string): Promise<string | null>; set(key: string, value: string, ttlMs: number): Promise<void> };
  /** Injectable clock (tests). */
  now?: () => number;
  /**
   * Durable record of what was sold (`plan_payments`) and what happened
   * (`plan_analytics_events`). Best-effort: a ledger write can never fail a
   * payment the gateway has already captured, and with no service key it simply
   * answers `unavailable`. Injectable so tests can assert what was written.
   */
  ledger?: PlanLedger;
}

type RazorpayCredentials = { keyId: string; keySecret: string };

const razorpayCreds = (env: (n: string) => string): RazorpayCredentials | null => {
  const keyId = (env('RAZORPAY_KEY_ID') || env('VITE_RAZORPAY_KEY_ID') || '').trim();
  const keySecret = (env('RAZORPAY_KEY_SECRET') || '').trim();
  if (!keyId || !keySecret) return null;
  return { keyId, keySecret };
};

const safeEquals = (a: string, b: string): boolean => {
  const ha = crypto.createHash('sha256').update(a, 'utf8').digest();
  const hb = crypto.createHash('sha256').update(b, 'utf8').digest();
  return crypto.timingSafeEqual(ha, hb);
};

const cleanId = (value: unknown, max = 60): string =>
  String(value ?? '')
    .trim()
    .replace(/[^A-Za-z0-9_-]/g, '')
    .slice(0, max);

export type PlanPurchaseKind = 'plan' | 'booster';

interface PricedPurchase {
  planId: string;
  title: string;
  amountPaise: number;
}

/**
 * What this purchase costs, from the SERVER's config.
 *
 * `booster` is the AI booster pack (+100 generations); anything else must be an
 * independent plan pass that is enabled and visible. Returns null when the id is
 * unknown or the plan is paused — a paused plan must not be buyable through a
 * stale browser tab either.
 */
export const pricePlanPurchase = (
  config: PlatformMonetizationConfig,
  kind: PlanPurchaseKind,
  planId: string,
): PricedPurchase | null => {
  if (kind === 'booster') {
    const amountInr = Number(config.aiBoosterPriceInr) || 0;
    if (amountInr <= 0) return null;
    return {
      planId: 'ai-booster',
      title: `AI Booster (+${Number(config.aiBoosterCredits) || 100} generations)`,
      amountPaise: Math.round(amountInr * 100),
    };
  }
  const plan = (config.independentPlans || []).find((p) => p.id === planId);
  if (!plan) return null;
  if (!plan.enabled || plan.visible === false) return null;
  const amountInr = Number(plan.priceInr) || 0;
  if (amountInr <= 0) return null;
  return { planId: plan.id, title: plan.durationLabel || plan.id, amountPaise: Math.round(amountInr * 100) };
};

export const createPlanPaymentRouter = (deps: PlanPaymentDeps): express.Router => {
  const router = express.Router();
  const { requireAuth, limiter, env } = deps;
  const httpFetch: typeof fetch = deps.fetchImpl || fetch;
  const ledger: PlanLedger = deps.ledger || createPlanLedger({ env });

  const ledgerPaymentId = (gateway: string, reference: string): string =>
    `scpay_${gateway}_${crypto.createHash('sha1').update(reference).digest('hex').slice(0, 20)}`;

  /**
   * One payment, one analytics event — both keyed off the gateway reference, so
   * a retried verify (or a duplicated webhook) cannot add a second sale.
   */
  const recordPaidPurchase = async (input: {
    userId: string;
    planId: string;
    kind: PlanPurchaseKind;
    amountPaise: number;
    gateway: 'razorpay' | 'upi';
    providerOrderId: string;
    providerPaymentId?: string | null;
  }): Promise<void> => {
    await ledger.recordPayment({
      id: ledgerPaymentId(input.gateway, input.providerOrderId),
      userId: input.userId,
      planId: input.planId,
      kind: input.kind,
      amountPaise: input.amountPaise,
      gateway: input.gateway,
      providerOrderId: input.providerOrderId,
      providerPaymentId: input.providerPaymentId || null,
      status: 'paid',
    });
    await ledger.recordEvent({
      id: `pay_${input.gateway}_${input.providerPaymentId || input.providerOrderId}`,
      eventType: 'purchase',
      planId: input.planId,
      userId: input.userId,
      amountPaise: input.amountPaise,
      source: 'payment_route',
    });
  };

  const readPurchase = async (
    body: Record<string, unknown>,
  ): Promise<{ ok: true; purchase: PricedPurchase; kind: PlanPurchaseKind } | { ok: false; error: string; message: string }> => {
    const kind: PlanPurchaseKind = body.kind === 'booster' ? 'booster' : 'plan';
    const planId = cleanId(body.planId);
    if (!planId && kind === 'plan') {
      return { ok: false, error: 'missing_plan', message: 'Which plan is being bought?' };
    }
    const config = await deps.loadConfig();
    const purchase = pricePlanPurchase(config, kind, planId);
    if (!purchase) {
      return {
        ok: false,
        error: 'not_purchasable',
        message: 'This plan is not available for purchase right now.',
      };
    }
    return { ok: true, purchase, kind };
  };

  // Replay and ownership tracking for Razorpay plan/booster orders.
  // Uses the shared KV store when available, with a bounded in-memory fallback
  // so every instance enforces single-use redemption even without Redis.
  type PlanOrderBinding = { userId: string; planId: string; kind: PlanPurchaseKind; amountPaise: number };
  type PlanRedemptionRecord = { userId: string; planId: string; kind: PlanPurchaseKind; gatewayOrderId: string; redeemedAt: number };
  const localPlanOrders = new Map<string, PlanOrderBinding>();
  const localRedeemedPayments = new Map<string, PlanRedemptionRecord>();
  const PLAN_ORDER_KEY = (orderId: string) => `plan:rzp:order:${orderId}`;
  const PLAN_REDEEM_KEY = (paymentId: string) => `plan:rzp:redeemed:${paymentId}`;

  const savePlanOrderBinding = async (orderId: string, binding: PlanOrderBinding): Promise<void> => {
    if (localPlanOrders.size > 5000) localPlanOrders.clear();
    localPlanOrders.set(orderId, binding);
    const kv = deps.kv?.();
    if (kv) {
      try {
        await kv.set(PLAN_ORDER_KEY(orderId), JSON.stringify(binding), 24 * 60 * 60 * 1000);
      } catch {
        /* local map fallback already recorded */
      }
    }
  };

  const getPlanOrderBinding = async (orderId: string): Promise<PlanOrderBinding | null> => {
    const kv = deps.kv?.();
    if (kv) {
      try {
        const raw = await kv.get(PLAN_ORDER_KEY(orderId));
        if (raw) return JSON.parse(raw) as PlanOrderBinding;
      } catch {
        /* fall back to local map */
      }
    }
    return localPlanOrders.get(orderId) ?? null;
  };

  const getPlanRedemption = async (paymentId: string): Promise<PlanRedemptionRecord | null> => {
    const kv = deps.kv?.();
    if (kv) {
      try {
        const raw = await kv.get(PLAN_REDEEM_KEY(paymentId));
        if (raw) return JSON.parse(raw) as PlanRedemptionRecord;
      } catch {
        /* fall back to local map */
      }
    }
    return localRedeemedPayments.get(paymentId) ?? null;
  };

  const markPlanRedeemed = async (paymentId: string, record: PlanRedemptionRecord): Promise<void> => {
    if (localRedeemedPayments.size > 10000) localRedeemedPayments.clear();
    localRedeemedPayments.set(paymentId, record);
    const kv = deps.kv?.();
    if (kv) {
      try {
        await kv.set(PLAN_REDEEM_KEY(paymentId), JSON.stringify(record), 90 * 24 * 60 * 60 * 1000);
      } catch {
        /* local map fallback already recorded */
      }
    }
  };

  // -------------------------------------------------------------- create order
  router.post('/plan/order', requireAuth, limiter, async (req: Request, res: Response) => {
    const creds = razorpayCreds(env);
    if (!creds) {
      return res.status(501).json({
        ok: false,
        error: 'gateway_not_configured',
        message: 'No payment gateway is configured, so plan checkout stays offline.',
      });
    }
    const parsed = await readPurchase((req.body || {}) as Record<string, unknown>);
    if (!parsed.ok) return res.status(400).json({ ok: false, error: parsed.error, message: parsed.message });

    const receipt = `sc_${parsed.kind}_${cleanId(parsed.purchase.planId, 24)}_${Date.now().toString(36)}`.slice(0, 40);
    try {
      const auth = Buffer.from(`${creds.keyId}:${creds.keySecret}`).toString('base64');
      const upstream = await httpFetch('https://api.razorpay.com/v1/orders', {
        method: 'POST',
        headers: { Authorization: `Basic ${auth}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amount: parsed.purchase.amountPaise,
          currency: 'INR',
          receipt,
          notes: {
            purpose: parsed.kind === 'booster' ? 'plan_booster' : 'plan_pass',
            planId: parsed.purchase.planId,
          },
        }),
        signal: AbortSignal.timeout(15000),
      });
      const data = (await upstream.json().catch(() => ({}))) as Record<string, unknown>;
      if (!upstream.ok) {
        return res.status(upstream.status === 401 ? 502 : upstream.status).json({
          ok: false,
          error: 'gateway_error',
          message: String((data.error as { description?: string })?.description || 'Razorpay order could not be created.'),
        });
      }
      const callerId = String((req as Request & { user?: { id?: string } }).user?.id || '').trim();
      // An abandoned checkout is money that did NOT arrive — but it is also the
      // denominator every conversion rate needs, so the attempt is recorded as
      // `created` and the capture later UPDATES this same row (unique on
      // gateway + order id) instead of adding a second one.
      if (callerId && data.id) {
        const createdOrderId = String(data.id);
        await savePlanOrderBinding(createdOrderId, {
          userId: callerId,
          planId: parsed.purchase.planId,
          kind: parsed.kind,
          amountPaise: Number(data.amount) || parsed.purchase.amountPaise,
        });
        await ledger.recordPayment({
          id: ledgerPaymentId('razorpay', createdOrderId),
          userId: callerId,
          planId: parsed.purchase.planId,
          kind: parsed.kind,
          amountPaise: Number(data.amount) || parsed.purchase.amountPaise,
          gateway: 'razorpay',
          providerOrderId: createdOrderId,
          status: 'created',
        });
      }
      return res.json({
        ok: true,
        gateway: 'razorpay',
        gatewayOrderId: String(data.id || ''),
        amountPaise: Number(data.amount) || parsed.purchase.amountPaise,
        currency: String(data.currency || 'INR'),
        keyId: creds.keyId,
        planId: parsed.purchase.planId,
        title: parsed.purchase.title,
      });
    } catch (err) {
      return res.status(502).json({
        ok: false,
        error: 'gateway_unreachable',
        message: err instanceof Error ? err.message : 'Razorpay could not be reached.',
      });
    }
  });

  // ------------------------------------------------------------------- verify
  router.post('/plan/verify', requireAuth, limiter, async (req: Request, res: Response) => {
    const creds = razorpayCreds(env);
    if (!creds) {
      return res.status(501).json({ ok: false, error: 'gateway_not_configured' });
    }
    const body = (req.body || {}) as Record<string, unknown>;
    const paymentId = String(body.razorpay_payment_id || body.paymentId || '').trim();
    const signature = String(body.razorpay_signature || body.signature || '').trim();
    const gatewayOrderId = String(body.razorpay_order_id || body.gatewayOrderId || '').trim();
    if (!paymentId || !signature || !gatewayOrderId) {
      return res.status(400).json({ ok: false, error: 'missing_signature_fields' });
    }

    const expected = crypto
      .createHmac('sha256', creds.keySecret)
      .update(`${gatewayOrderId}|${paymentId}`)
      .digest('hex');
    if (!safeEquals(expected, signature)) {
      return res.status(400).json({ ok: false, error: 'signature_mismatch' });
    }

    const parsed = await readPurchase(body);
    if (!parsed.ok) return res.status(400).json({ ok: false, error: parsed.error, message: parsed.message });

    // The signature only proves "this payment belongs to this gateway order".
    // How much was actually captured has to come from Razorpay, and it has to
    // cover the SERVER's price — otherwise a ₹1 order could unlock a ₹399 pass.
    type Captured =
      | { ok: true; amount: number; currency: string; orderId: string; status: string; failureReason: string }
      | { ok: false; reason: string };
    const captured = await (async (): Promise<Captured> => {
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

    if (!captured.ok) {
      // Money may have moved — but without a provider check we do not grant
      // anything. The caller retries; the browser keeps showing "not confirmed".
      return res.status(502).json({
        ok: false,
        error: 'verification_unavailable',
        message: `Payment could not be confirmed yet (${captured.reason}). Try again in a moment.`,
      });
    }
    if (captured.orderId && captured.orderId !== gatewayOrderId) {
      return res.status(400).json({ ok: false, error: 'order_mismatch' });
    }
    if (captured.status === 'failed') {
      return res.status(400).json({
        ok: false,
        error: 'payment_not_captured',
        status: 'failed',
        message: captured.failureReason || 'The gateway reported this payment as failed.',
      });
    }
    if (captured.status && captured.status !== 'captured') {
      return res.status(400).json({ ok: false, error: 'payment_not_captured', status: captured.status });
    }
    if (captured.currency && captured.currency !== 'INR') {
      return res.status(400).json({
        ok: false,
        error: 'currency_mismatch',
        message: 'Only INR payments can unlock Indian Rupee plans.',
      });
    }
    if (captured.amount < parsed.purchase.amountPaise) {
      return res.status(400).json({
        ok: false,
        error: 'amount_mismatch',
        message: 'The captured amount is less than the plan price, so the plan was not unlocked.',
      });
    }

    const buyerId = String((req as Request & { user?: { id?: string } }).user?.id || '').trim();
    // SECURITY: bind the Razorpay order to the user + target that created it.
    const binding = await getPlanOrderBinding(gatewayOrderId);
    if (binding) {
      if ((buyerId && binding.userId !== buyerId) || binding.kind !== parsed.kind || binding.planId !== parsed.purchase.planId) {
        return res.status(403).json({
          ok: false,
          error: 'order_mismatch',
          message: 'This payment order belongs to a different account or plan.',
        });
      }
    }

    // SECURITY (replay protection): reject any paymentId already redeemed so one
    // capture cannot unlock multiple passes or infinite AI booster packs.
    const priorRedemption = await getPlanRedemption(paymentId);
    if (priorRedemption) {
      return res.status(409).json({
        ok: false,
        error: 'payment_already_used',
        message: 'This payment has already been redeemed.',
      });
    }
    await markPlanRedeemed(paymentId, {
      userId: buyerId,
      planId: parsed.purchase.planId,
      kind: parsed.kind,
      gatewayOrderId,
      redeemedAt: now(),
    });
    if (buyerId) {
      await recordPaidPurchase({
        userId: buyerId,
        planId: parsed.purchase.planId,
        kind: parsed.kind,
        amountPaise: Number(captured.amount) || parsed.purchase.amountPaise,
        gateway: 'razorpay',
        providerOrderId: gatewayOrderId,
        providerPaymentId: paymentId,
      });
    }

    return res.json({
      ok: true,
      gateway: 'razorpay',
      status: 'paid',
      paymentId,
      gatewayOrderId,
      planId: parsed.purchase.planId,
      kind: parsed.kind,
      amountPaise: captured.amount,
      amountInr: Math.round(captured.amount) / 100,
    });
  });

  /* ------------------------------------------------------------------------
   DIRECT UPI — 0% fee, no aggregator.
   ------------------------------------------------------------------------
   UPI returns no signature and no webhook by itself: the money lands in the
   platform's bank account and the app learns about it from a phone-automation
   app (or from a human checking the statement). So a UPI plan order has to be
   created and remembered SERVER-side, keyed by an unguessable reference that
   travels inside the UPI note. The browser can poll that reference, but it can
   never mark it paid — only the webhook (shared secret) or an admin can.
   ---------------------------------------------------------------------- */

  const ORDER_TTL_MS = 48 * 60 * 60 * 1000;
  const orderKey = (ref: string) => `plan:upi:${ref}`;
  const now = deps.now || (() => Date.now());
  /**
   * Single-instance fallback so the feature works without wiring anything.
   *
   * The backing map lives OUTSIDE the accessor: it used to be created inside
   * it, so every `store()` call handed back a brand-new empty map. A UPI intent
   * wrote its order into one map and the webhook read a different, empty one —
   * `no_matching_order` for a reference the server had just created, which in
   * production only stayed hidden because `server.ts` always injects `kv`.
   */
  const fallbackOrders = new Map<string, { value: string; expiresAt: number }>();
  const store = deps.kv || (() => ({
    async get(key: string) {
      const hit = fallbackOrders.get(key);
      if (!hit) return null;
      if (hit.expiresAt <= Date.now()) {
        fallbackOrders.delete(key);
        return null;
      }
      return hit.value;
    },
    async set(key: string, value: string, ttlMs: number) {
      fallbackOrders.set(key, { value, expiresAt: Date.now() + ttlMs });
    },
  }));

  interface UpiPlanOrder {
    ref: string;
    planId: string;
    kind: PlanPurchaseKind;
    amountPaise: number;
    status: 'pending' | 'paid';
    createdAt: string;
    paidAt?: string;
    userId: string;
  }

  const readOrder = async (ref: string): Promise<UpiPlanOrder | null> => {
    try {
      const raw = await store().get(orderKey(ref));
      if (!raw) return null;
      const parsed = JSON.parse(raw) as UpiPlanOrder;
      return parsed && parsed.ref === ref ? parsed : null;
    } catch {
      return null;
    }
  };

  const callerIdOf = (req: Request): string =>
    String((req as Request & { user?: { id?: string } }).user?.id || '').trim();

  /** Create the pending order the QR/link points at. */
  router.post('/plan/upi-intent', requireAuth, limiter, async (req: Request, res: Response) => {
    const vpa = (env('UPI_VPA') || env('VITE_UPI_VPA') || '').trim();
    if (!vpa) {
      return res.status(501).json({
        ok: false,
        error: 'upi_not_configured',
        message: 'No UPI ID is configured, so UPI checkout is unavailable.',
      });
    }
    const callerId = callerIdOf(req);
    if (!callerId) return res.status(401).json({ ok: false, error: 'session_missing' });

    const parsed = await readPurchase((req.body || {}) as Record<string, unknown>);
    if (!parsed.ok) return res.status(400).json({ ok: false, error: parsed.error, message: parsed.message });

    // Unguessable, and safe inside a UPI note (letters + digits only).
    const ref = `SCP${crypto.randomBytes(8).toString('hex').toUpperCase()}`;
    const order: UpiPlanOrder = {
      ref,
      planId: parsed.purchase.planId,
      kind: parsed.kind,
      amountPaise: parsed.purchase.amountPaise,
      status: 'pending',
      createdAt: new Date(now()).toISOString(),
      userId: callerId,
    };
    try {
      await store().set(orderKey(ref), JSON.stringify(order), ORDER_TTL_MS);
    } catch {
      return res.status(503).json({ ok: false, error: 'store_unavailable' });
    }
    // The SCP reference IS the order id for a UPI transfer (the money carries
    // no other identifier), so it is what the paid row is keyed on later.
    await ledger.recordPayment({
      id: ledgerPaymentId('upi', ref),
      userId: callerId,
      planId: order.planId,
      kind: order.kind,
      amountPaise: order.amountPaise,
      gateway: 'upi',
      providerOrderId: ref,
      status: 'created',
    });

    return res.json({
      ok: true,
      gateway: 'upi',
      ref,
      planId: order.planId,
      kind: order.kind,
      title: parsed.purchase.title,
      amountPaise: order.amountPaise,
      upiVpa: vpa,
      payeeName: (env('VITE_UPI_PAYEE_NAME') || 'School Connect').trim(),
      expiresAt: new Date(now() + ORDER_TTL_MS).toISOString(),
      // Whether confirmation can be automatic at all. Without the automation
      // secret the student is told a human will confirm, instead of the page
      // spinning forever.
      autoConfirm: Boolean((env('UPI_WEBHOOK_SECRET') || '').trim()),
    });
  });

  /** Poll: has this order been paid? Only the buyer may ask. */
  router.get('/plan/upi-status', requireAuth, async (req: Request, res: Response) => {
    const ref = cleanId(req.query?.ref, 40);
    if (!ref) return res.status(400).json({ ok: false, error: 'missing_ref' });
    const order = await readOrder(ref);
    if (!order) return res.status(404).json({ ok: false, error: 'order_not_found' });
    if (order.userId !== callerIdOf(req)) {
      // Do not even confirm that somebody else's reference exists.
      return res.status(404).json({ ok: false, error: 'order_not_found' });
    }
    return res.json({
      ok: true,
      ref: order.ref,
      status: order.status,
      planId: order.planId,
      kind: order.kind,
      amountPaise: order.amountPaise,
      paidAt: order.paidAt,
    });
  });

  /**
   * Confirmation from the automation app (or the platform owner by hand).
   *
   * Rules that keep this from becoming a free-pass machine:
   *   - a shared secret is required (`UPI_WEBHOOK_SECRET`), compared in constant
   *     time;
   *   - the reference must exist, be under 48h old and still pending;
   *   - the amount must cover the plan price the server quoted;
   *   - a repeat call is a no-op, not a second grant.
   */
  router.post('/plan/upi-webhook', limiter, async (req: Request, res: Response) => {
    const secret = (env('UPI_WEBHOOK_SECRET') || '').trim();
    if (!secret) return res.status(404).json({ ok: false, error: 'not_enabled' });
    const given = String(req.header('x-upi-webhook-secret') || (req.body || {}).secret || '');
    if (!safeEquals(given, secret)) return res.status(401).json({ ok: false, error: 'bad_secret' });

    const body = (req.body || {}) as Record<string, unknown>;
    const ref = cleanId(body.ref || body.note, 40);
    const amountPaise = Math.round(Number(body.amountPaise));
    if (!ref) return res.status(400).json({ ok: false, error: 'missing_ref' });
    if (!Number.isFinite(amountPaise) || amountPaise <= 0) {
      return res.status(400).json({ ok: false, error: 'invalid_amount' });
    }

    const order = await readOrder(ref);
    if (!order) return res.status(404).json({ ok: false, error: 'no_matching_order' });
    if (order.status === 'paid') {
      // Retried notification — the pass is already granted; say so plainly.
      return res.json({ ok: true, ref, status: 'paid', alreadyProcessed: true });
    }
    const ageMs = now() - Date.parse(order.createdAt);
    if (!Number.isFinite(ageMs) || ageMs > ORDER_TTL_MS) {
      return res.status(409).json({ ok: false, error: 'order_expired', ref });
    }
    if (amountPaise < order.amountPaise) {
      // Short payment must not unlock a full pass.
      return res.status(400).json({
        ok: false,
        error: 'amount_mismatch',
        message: 'The amount received is less than the plan price.',
        expectedPaise: order.amountPaise,
      });
    }

    const paid: UpiPlanOrder = { ...order, status: 'paid', paidAt: new Date(now()).toISOString() };
    try {
      await store().set(orderKey(ref), JSON.stringify(paid), Math.max(60_000, ORDER_TTL_MS - ageMs));
    } catch {
      return res.status(503).json({ ok: false, error: 'store_unavailable' });
    }
    // The webhook is the ONLY proof a UPI transfer arrived, so this is where the
    // sale becomes a ledger row. The UTR (when the automation app sends one) is
    // the provider payment id, which also de-duplicates a replayed notification
    // that arrives under a slightly different ref.
    const utr = String(body.utr || body.providerPaymentId || '')
      .replace(/[^A-Za-z0-9]/g, '')
      .slice(0, 60);
    await recordPaidPurchase({
      userId: order.userId,
      planId: order.planId,
      kind: order.kind,
      amountPaise: order.amountPaise,
      gateway: 'upi',
      providerOrderId: ref,
      providerPaymentId: utr || null,
    });
    return res.json({ ok: true, ref, status: 'paid', planId: order.planId, kind: order.kind });
  });

  return router;
};
