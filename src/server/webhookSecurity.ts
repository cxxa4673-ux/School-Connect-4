import crypto from 'crypto';
import express, { type Request, type Response } from 'express';
import type { KVStore } from './core';
import type { JobQueue } from './queue';

export const WEBHOOK_MAX_AGE_MS = 5 * 60 * 1000; // 5-minute replay window
export const WEBHOOK_IDEMPOTENCY_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

export function verifyWebhookHmacSha256(
  rawBody: string | Buffer,
  providedSignatureHex: string,
  secret: string,
): boolean {
  if (!secret || !providedSignatureHex) return false;
  const computed = crypto
    .createHmac('sha256', secret)
    .update(typeof rawBody === 'string' ? Buffer.from(rawBody, 'utf8') : rawBody)
    .digest('hex');

  const d1 = crypto.createHash('sha256').update(computed, 'utf8').digest();
  const d2 = crypto.createHash('sha256').update(providedSignatureHex.trim().toLowerCase(), 'utf8').digest();
  return crypto.timingSafeEqual(d1, d2);
}

export function isWebhookTimestampFresh(
  eventTimestampSecondsOrMs: number | string | undefined,
  nowMs = Date.now(),
  maxSkewMs = WEBHOOK_MAX_AGE_MS,
): boolean {
  if (eventTimestampSecondsOrMs === undefined || eventTimestampSecondsOrMs === null || eventTimestampSecondsOrMs === '') {
    return false;
  }
  const raw = Number(eventTimestampSecondsOrMs);
  if (!Number.isFinite(raw) || raw <= 0) return false;
  // Normalize epoch seconds vs milliseconds
  const eventMs = raw < 1e12 ? raw * 1000 : raw;
  return Math.abs(nowMs - eventMs) <= maxSkewMs;
}

export async function claimWebhookIdempotencyKey(
  kv: KVStore,
  eventId: string,
  ttlMs = WEBHOOK_IDEMPOTENCY_TTL_MS,
): Promise<{ duplicate: boolean }> {
  const cleanId = String(eventId || '').trim().replace(/[^A-Za-z0-9_.:-]/g, '').slice(0, 128);
  if (!cleanId) return { duplicate: false };
  const key = `wh:idem:${cleanId}`;
  if (kv.changeRateCounter) {
    const res = await kv.changeRateCounter(key, ttlMs, 1);
    return { duplicate: res.totalHits > 1 };
  }
  const existing = await kv.get(key);
  if (existing) return { duplicate: true };
  await kv.set(key, '1', ttlMs);
  return { duplicate: false };
}

export interface WebhookRouterDeps {
  env: (name: string) => string;
  kv: () => KVStore;
  queue: JobQueue;
  limiter: express.RequestHandler;
  onVerifiedEvent?: (event: {
    eventId: string;
    eventType: string;
    payload: Record<string, unknown>;
  }) => Promise<void>;
  now?: () => number;
}

export function createPaymentWebhookRouter(deps: WebhookRouterDeps): express.Router {
  const router = express.Router();
  const clock = deps.now ?? Date.now;

  // Register retry worker for transient downstream ledger failures
  deps.queue.register<{ eventId: string; eventType: string; payload: Record<string, unknown> }>(
    'payment.webhook.process',
    async (job) => {
      if (deps.onVerifiedEvent) {
        await deps.onVerifiedEvent(job);
      }
    },
  );

  router.post('/webhook', deps.limiter, async (req: Request, res: Response) => {
    const secret = (deps.env('RAZORPAY_WEBHOOK_SECRET') || deps.env('PAYMENT_WEBHOOK_SECRET') || '').trim();
    if (!secret) {
      res.status(503).json({
        ok: false,
        code: 'WEBHOOK_NOT_CONFIGURED',
        message: 'Payment webhook secret is not configured.',
      });
      return;
    }

    const signature = String(
      req.headers['x-razorpay-signature'] || req.headers['x-webhook-signature'] || '',
    ).trim();

    const rawBodySource =
      typeof (req as Request & { rawBody?: string | Buffer }).rawBody !== 'undefined'
        ? (req as Request & { rawBody?: string | Buffer }).rawBody!
        : JSON.stringify(req.body ?? {});

    if (!verifyWebhookHmacSha256(rawBodySource, signature, secret)) {
      res.status(401).json({
        ok: false,
        code: 'WEBHOOK_SIGNATURE_INVALID',
        message: 'Webhook signature verification failed.',
      });
      return;
    }

    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const tsCandidate =
      req.headers['x-webhook-timestamp'] ??
      body.created_at ??
      (body.payload as Record<string, unknown> | undefined)?.created_at;

    if (!isWebhookTimestampFresh(tsCandidate as number | string | undefined, clock())) {
      res.status(400).json({
        ok: false,
        code: 'WEBHOOK_TIMESTAMP_EXPIRED',
        message: 'Webhook timestamp is missing or outside the 5-minute replay window.',
      });
      return;
    }

    const eventId = String(
      req.headers['x-razorpay-event-id'] ||
        req.headers['idempotency-key'] ||
        body.id ||
        crypto
          .createHash('sha256')
          .update(typeof rawBodySource === 'string' ? rawBodySource : rawBodySource)
          .digest('hex')
          .slice(0, 32),
    );

    const { duplicate } = await claimWebhookIdempotencyKey(deps.kv(), eventId);
    if (duplicate) {
      res.status(200).json({ ok: true, duplicate: true, eventId });
      return;
    }

    const eventType = String(body.event || body.type || 'payment.unknown').slice(0, 80);

    try {
      if (deps.onVerifiedEvent) {
        await deps.onVerifiedEvent({ eventId, eventType, payload: body });
      }
      res.status(200).json({ ok: true, duplicate: false, eventId });
    } catch {
      // Enqueue into durable retry + DLQ pipeline so transient DB blips recover
      deps.queue.enqueue('payment.webhook.process', { eventId, eventType, payload: body });
      res.status(202).json({ ok: true, queued: true, eventId });
    }
  });

  return router;
}
