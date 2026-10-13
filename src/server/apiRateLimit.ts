import { ipKeyGenerator } from 'express-rate-limit';

export interface ApiRateLimits {
  /** High safety ceiling before doing any token verification (per shared IP). */
  ipMax: number;
  /** Lower IP budget for requests without a VERIFIED session. */
  anonymousMax: number;
  /** Independent budget for each signed-in account. */
  userMax: number;
}

const DEFAULT_LIMITS: ApiRateLimits = { ipMax: 6000, anonymousMax: 600, userMax: 180 };
export const API_RATE_WINDOW_MS = 60_000;

function boundedLimit(value: string | undefined, fallback: number, min: number, max: number): number {
  const clean = String(value ?? '').trim();
  if (!/^\d+$/.test(clean)) return fallback;
  const parsed = Number(clean);
  return Number.isSafeInteger(parsed) ? Math.max(min, Math.min(max, parsed)) : fallback;
}

/** Env limits have non-zero safety floors, even with a broken deployment setting. */
export function apiRateLimits(readEnv: (name: string) => string | undefined): ApiRateLimits {
  const ipMax = boundedLimit(readEnv('API_RATE_LIMIT_IP_MAX'), DEFAULT_LIMITS.ipMax, 120, 50_000);
  return {
    ipMax,
    anonymousMax: Math.min(ipMax, boundedLimit(readEnv('API_RATE_LIMIT_ANON_MAX'), DEFAULT_LIMITS.anonymousMax, 60, 6000)),
    userMax: boundedLimit(readEnv('API_RATE_LIMIT_USER_MAX'), DEFAULT_LIMITS.userMax, 60, 10_000),
  };
}

export interface RateLimitRecord { count: number; resetTime: number }
export interface RateLimitDecision { allowed: boolean; retryAfter: number; key: string }

function hit(map: Map<string, RateLimitRecord>, key: string, now: number): RateLimitRecord {
  const previous = map.get(key);
  if (!previous || now >= previous.resetTime) {
    // A renewed key has a NEW expiry. Move it to the tail so iteration order
    // remains earliest-expiry-first for the overflow eviction below.
    if (previous) map.delete(key);
    const fresh = { count: 1, resetTime: now + API_RATE_WINDOW_MS };
    map.set(key, fresh);
    return fresh;
  }
  previous.count += 1;
  return previous;
}

/**
 * Batch-evict the oldest buckets without sorting the entire map. Fixed-window
 * counters do not change expiry until renewed; `hit()` moves renewed keys to
 * the tail, so insertion order tracks expiration. Evict ~10% at once, making
 * the O(batch) pass amortized O(1) per new key beyond the capacity.
 */
export function evictOldestApiRateBuckets(map: Map<string, RateLimitRecord>, maxKeys: number): number {
  if (map.size <= maxKeys) return 0;
  const targetSize = Math.max(0, maxKeys - Math.max(1, Math.ceil(maxKeys * 0.1)));
  let evicted = 0;
  for (const key of map.keys()) {
    if (map.size <= targetSize) break;
    map.delete(key);
    evicted++;
  }
  return evicted;
}

/**
 * Count every request against a high IP safety ceiling BEFORE checking a token.
 * An invalid/unverifiable token stays in the anonymous IP bucket, so attackers
 * cannot evade limits by rotating fabricated Bearer headers. A valid session
 * additionally spends only its own per-user budget (school NATs stay usable).
 */
export async function checkApiRateLimit(
  map: Map<string, RateLimitRecord>,
  limits: ApiRateLimits,
  ip: string,
  token: string | null,
  verifiedUserId: (token: string) => Promise<string | null>,
  now = Date.now()
): Promise<RateLimitDecision> {
  const ipKey = `ip:${ipKeyGenerator(ip)}`;
  const ipRecord = hit(map, ipKey, now);
  if (ipRecord.count > limits.ipMax) {
    return { allowed: false, retryAfter: Math.max(1, Math.ceil((ipRecord.resetTime - now) / 1000)), key: ipKey };
  }

  let userId: string | null = null;
  if (token) {
    try {
      userId = await verifiedUserId(token);
    } catch {
      // Upstream auth is down: do not trust the unverified token as a key.
    }
  }
  const key = userId?.trim() ? `user:${userId}` : ipKey;
  const record = key === ipKey ? ipRecord : hit(map, key, now);
  const max = key === ipKey ? limits.anonymousMax : limits.userMax;
  return {
    allowed: record.count <= max,
    retryAfter: Math.max(1, Math.ceil((record.resetTime - now) / 1000)),
    key,
  };
}
