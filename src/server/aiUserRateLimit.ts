import type { KVStore } from './core';
import {
  MAX_AI_CALLS_PER_DAY,
  MAX_AI_CALLS_PER_MINUTE,
  RATE_LIMIT_DAY_WINDOW_MS,
  RATE_LIMIT_MINUTE_WINDOW_MS,
} from '../constants/rateLimits';

export interface AiUserCallCaps {
  perMinute?: number;
  perDay?: number;
}

export interface AiUserRateCheckOutcome {
  overLimit: boolean;
  window?: 'minute' | 'day';
  used?: number;
  limit?: number;
}

function resolvePositiveCap(configuredValue: unknown, fallbackLimit: number): number {
  const parsedNumber = Number(configuredValue);
  return Number.isFinite(parsedNumber) && parsedNumber > 0
    ? Math.floor(parsedNumber)
    : fallbackLimit;
}

// Guard against runaway client loops / extension scripts burning LLM credits.
// Keyed on UTC date (`YYYY-MM-DD`) rather than a sliding 24h sorted-set so each
// AI call costs 1 tiny KV increment instead of ZREMRANGEBYSCORE + ZADD.
export async function isAiUserOverCallLimit(
  kvStore: KVStore,
  userId: string,
  caps: AiUserCallCaps = {},
): Promise<AiUserRateCheckOutcome> {
  const normalizedUserId = userId.trim();
  // Trust me, keep this early return — anonymous/health warmups shouldn't share a `""` bucket.
  if (!normalizedUserId || !kvStore.changeRateCounter) {
    return { overLimit: false };
  }

  const maxPerMinute = resolvePositiveCap(
    caps.perMinute ?? process.env.AI_USER_CALLS_PER_MIN,
    MAX_AI_CALLS_PER_MINUTE,
  );
  const maxPerDay = resolvePositiveCap(
    caps.perDay ?? process.env.AI_USER_CALLS_PER_DAY,
    MAX_AI_CALLS_PER_DAY,
  );

  const utcDateStamp = new Date().toISOString().slice(0, 10);
  const minuteBucketKey = `ai:user:min:${normalizedUserId}`;
  const dailyBucketKey = `ai:user:day:${utcDateStamp}:${normalizedUserId}`;

  const minuteCounter = await kvStore.changeRateCounter(
    minuteBucketKey,
    RATE_LIMIT_MINUTE_WINDOW_MS,
    1,
  );
  if (minuteCounter.totalHits > maxPerMinute) {
    return {
      overLimit: true,
      window: 'minute',
      used: minuteCounter.totalHits,
      limit: maxPerMinute,
    };
  }

  const dailyCounter = await kvStore.changeRateCounter(
    dailyBucketKey,
    RATE_LIMIT_DAY_WINDOW_MS,
    1,
  );
  if (dailyCounter.totalHits > maxPerDay) {
    return {
      overLimit: true,
      window: 'day',
      used: dailyCounter.totalHits,
      limit: maxPerDay,
    };
  }

  return { overLimit: false };
}
