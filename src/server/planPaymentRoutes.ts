import express, { Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import type { PlatformMonetizationConfig } from '../lib/monetization';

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
      | { ok: true; amount: number; orderId: string; status: string; failureReason: string }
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
    if (captured.status && !['captured', 'authorized'].includes(captured.status)) {
      return res.status(400).json({ ok: false, error: 'payment_not_captured', status: captured.status });
    }
    if (captured.amount < parsed.purchase.amountPaise) {
      return res.status(400).json({
        ok: false,
        error: 'amount_mismatch',
        message: 'The captured amount is less than the plan price, so the plan was not unlocked.',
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

  return router;
};
