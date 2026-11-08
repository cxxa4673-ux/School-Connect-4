import type { KVStore } from './core';

/**
 * Curated blocklist of high-abuse disposable / temporary mailbox domains used
 * in automated credential stuffing and free-credit farming. Operators can append
 * comma-separated domains via `BLOCKED_EMAIL_DOMAINS`.
 */
const DISPOSABLE_EMAIL_DOMAINS = new Set([
  '10minutemail.com',
  '10minutemail.net',
  '20minutemail.com',
  'burnermail.io',
  'dispostable.com',
  'dropmail.me',
  'emailondeck.com',
  'fakeinbox.com',
  'fakemailgenerator.com',
  'getairmail.com',
  'getnada.com',
  'guerrillamail.biz',
  'guerrillamail.com',
  'guerrillamail.de',
  'guerrillamail.info',
  'guerrillamail.net',
  'guerrillamail.org',
  'harakirimail.com',
  'inboxkitten.com',
  'jetable.org',
  'mailcatch.com',
  'maildrop.cc',
  'mailexpire.com',
  'mailforspam.com',
  'mailinator.com',
  'mailinator.net',
  'mailnesia.com',
  'mailnull.com',
  'mailsac.com',
  'mintemail.com',
  'mohmal.com',
  'mytemp.email',
  'nada.email',
  'sharklasers.com',
  'spam4.me',
  'spamgourmet.com',
  'temp-mail.io',
  'temp-mail.org',
  'tempail.com',
  'tempmail.com',
  'tempmail.net',
  'tempmailo.com',
  'throwawaymail.com',
  'trashmail.com',
  'trashmail.net',
  'yopmail.com',
  'yopmail.fr',
  'yopmail.net',
]);

export function isDisposableEmailAddress(
  email: string,
  extraBlockedCsv = '',
): boolean {
  const clean = String(email || '').trim().toLowerCase();
  const atIdx = clean.lastIndexOf('@');
  if (atIdx <= 0 || atIdx === clean.length - 1) return false;
  const domain = clean.slice(atIdx + 1).replace(/\.$/, '');
  if (!domain) return false;

  if (DISPOSABLE_EMAIL_DOMAINS.has(domain)) return true;

  for (const base of DISPOSABLE_EMAIL_DOMAINS) {
    if (domain.endsWith(`.${base}`)) return true;
  }

  if (extraBlockedCsv.trim()) {
    for (const raw of extraBlockedCsv.split(',')) {
      const blocked = raw.trim().toLowerCase();
      if (blocked && (domain === blocked || domain.endsWith(`.${blocked}`))) {
        return true;
      }
    }
  }

  return false;
}

export interface VelocityVerdict {
  allowed: boolean;
  attempts: number;
  limit: number;
  retryAfterSeconds: number;
}

async function incrementWindowCounter(
  kv: KVStore,
  key: string,
  windowMs: number,
): Promise<{ totalHits: number; resetTime: number }> {
  if (kv.changeRateCounter) {
    return kv.changeRateCounter(key, windowMs, 1);
  }
  const now = Date.now();
  const existing = await kv.get(key);
  let parsed: { totalHits: number; resetTime: number } | null = null;
  if (existing) {
    try {
      parsed = JSON.parse(existing) as { totalHits: number; resetTime: number };
    } catch {
      parsed = null;
    }
  }
  if (!parsed || parsed.resetTime <= now) {
    parsed = { totalHits: 0, resetTime: now + windowMs };
  }
  parsed.totalHits += 1;
  await kv.set(key, JSON.stringify(parsed), Math.max(1, parsed.resetTime - now));
  return parsed;
}

/**
 * Payment checkout velocity limiter: blocks card-testing bursts per user or IP
 * (default max 8 checkout initiations per 10 minutes).
 */
export async function checkPaymentAttemptVelocity(
  kv: KVStore,
  subjectId: string,
  maxAttempts = 8,
  windowMs = 10 * 60 * 1000,
): Promise<VelocityVerdict> {
  const res = await incrementWindowCounter(kv, `fraud:pay:${subjectId}`, windowMs);
  return {
    allowed: res.totalHits <= maxAttempts,
    attempts: res.totalHits,
    limit: maxAttempts,
    retryAfterSeconds: Math.max(1, Math.ceil((res.resetTime - Date.now()) / 1000)),
  };
}

/**
 * Refund abuse tracker: flags accounts requesting more than `maxRefunds`
 * within a rolling 30-day window so payouts hold for manual review.
 */
export async function checkRefundAbuseEligibility(
  kv: KVStore,
  userId: string,
  maxRefunds = 3,
  windowMs = 30 * 24 * 60 * 60 * 1000,
): Promise<{ requiresManualReview: boolean; refundCount30d: number; threshold: number }> {
  const res = await incrementWindowCounter(kv, `fraud:refund30d:${userId}`, windowMs);
  return {
    requiresManualReview: res.totalHits > maxRefunds,
    refundCount30d: res.totalHits,
    threshold: maxRefunds,
  };
}

/**
 * Global daily AI cost circuit breaker: caps total platform-wide AI invocations
 * per UTC day (`GLOBAL_AI_DAILY_CALL_CAP`, default 25,000) so a botnet or
 * runaway client loop can never cause a surprise cloud bill.
 */
export async function checkGlobalAiCostCeiling(
  kv: KVStore,
  dailyMaxCalls = 25_000,
): Promise<{ allowed: boolean; usedToday: number; dailyLimit: number }> {
  const utcDay = new Date().toISOString().slice(0, 10);
  const res = await incrementWindowCounter(kv, `cost:ai:global:${utcDay}`, 25 * 60 * 60 * 1000);
  return {
    allowed: res.totalHits <= dailyMaxCalls,
    usedToday: res.totalHits,
    dailyLimit: dailyMaxCalls,
  };
}
