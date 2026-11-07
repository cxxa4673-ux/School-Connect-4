import type { Response } from 'express';
import { MemoryKVStore, type KVStore } from './core';

export interface CacheStats {
  hits: number;
  misses: number;
  invalidations: number;
  l1Size: number;
}

/**
 * Two-tier read-through cache (L1 bounded in-process LRU + optional L2 KVStore)
 * with namespace version tokens so writes invalidate an entire logical prefix
 * (`catalog`, `leaderboard`, `directory`) in O(1) across instances.
 */
export class TieredCache {
  private readonly l1: MemoryKVStore;
  private readonly l1Keys = new Set<string>();
  private hits = 0;
  private misses = 0;
  private invalidations = 0;

  constructor(
    private readonly getL2?: () => KVStore,
    maxL1Entries = 500,
  ) {
    this.l1 = new MemoryKVStore(maxL1Entries);
  }

  private async namespaceEpoch(namespace: string): Promise<string> {
    const epochKey = `cache:ns:${namespace}`;
    const l1Epoch = await this.l1.get(epochKey);
    if (l1Epoch) return l1Epoch;
    const l2 = this.getL2?.();
    if (l2) {
      try {
        const remote = await l2.get(epochKey);
        if (remote) {
          await this.l1.set(epochKey, remote, 10_000);
          return remote;
        }
      } catch {
        // Fallback to epoch '0' when L2 is unreachable
      }
    }
    return '0';
  }

  async getOrCompute<T>(
    namespace: string,
    key: string,
    ttlMs: number,
    compute: () => Promise<T>,
  ): Promise<{ value: T; cached: boolean }> {
    const epoch = await this.namespaceEpoch(namespace);
    const fullKey = `cache:v1:${namespace}:${epoch}:${key}`;

    const l1Hit = await this.l1.get(fullKey);
    if (l1Hit !== null) {
      try {
        this.hits += 1;
        return { value: JSON.parse(l1Hit) as T, cached: true };
      } catch {
        await this.l1.del(fullKey);
      }
    }

    const l2 = this.getL2?.();
    if (l2) {
      try {
        const l2Hit = await l2.get(fullKey);
        if (l2Hit !== null) {
          await this.l1.set(fullKey, l2Hit, Math.min(ttlMs, 30_000));
          this.l1Keys.add(fullKey);
          this.hits += 1;
          return { value: JSON.parse(l2Hit) as T, cached: true };
        }
      } catch {
        // L2 read failure degrades cleanly to compute()
      }
    }

    this.misses += 1;
    const fresh = await compute();
    const serialized = JSON.stringify(fresh);
    await this.l1.set(fullKey, serialized, Math.min(ttlMs, 60_000));
    this.l1Keys.add(fullKey);
    if (l2) {
      try {
        await l2.set(fullKey, serialized, ttlMs);
      } catch {
        // Best-effort L2 write
      }
    }
    return { value: fresh, cached: false };
  }

  async invalidateNamespace(namespace: string): Promise<void> {
    this.invalidations += 1;
    const epochKey = `cache:ns:${namespace}`;
    const nextEpoch = `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    await this.l1.set(epochKey, nextEpoch, 24 * 60 * 60 * 1000);
    for (const k of [...this.l1Keys]) {
      if (k.startsWith(`cache:v1:${namespace}:`)) {
        await this.l1.del(k);
        this.l1Keys.delete(k);
      }
    }
    const l2 = this.getL2?.();
    if (l2) {
      try {
        await l2.set(epochKey, nextEpoch, 24 * 60 * 60 * 1000);
      } catch {
        // Best-effort remote epoch bump
      }
    }
  }

  getStats(): CacheStats {
    return {
      hits: this.hits,
      misses: this.misses,
      invalidations: this.invalidations,
      l1Size: this.l1.size,
    };
  }
}

export function setPublicCacheHeaders(res: Response, maxAgeSeconds = 60, staleWhileRevalidateSeconds = 300): void {
  res.setHeader(
    'Cache-Control',
    `public, max-age=${Math.max(0, Math.floor(maxAgeSeconds))}, stale-while-revalidate=${Math.max(0, Math.floor(staleWhileRevalidateSeconds))}`,
  );
}

export function setPrivateNoStoreHeaders(res: Response): void {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
}
