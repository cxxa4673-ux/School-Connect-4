/**
 * Smart Cache Manager
 * 
 * Manages caching of data with:
 * - Version tracking (know when data is stale)
 * - Automatic refresh (fetch only when changed)
 * - Background sync (update cache without blocking UI)
 * - Storage quota management (don't fill up device)
 * 
 * Usage:
 *   const cache = new CacheManager('questions');
 *   const data = await cache.get('test_123', async () => {
 *     return await fetchQuestions('test_123');
 *   });
 */

import { storage, STORES, get, put, getStorageInfo } from './storage';

export interface CacheOptions {
  /** How long before cache is considered stale (ms). Default: 1 hour */
  maxAge?: number;
  /** Force refresh even if cache is fresh */
  forceRefresh?: boolean;
  /** Use cache even if stale (offline mode) */
  useStaleCache?: boolean;
}

interface CacheEntry<T> {
  data: T;
  version: string;
  timestamp: number;
  size?: number;
}

interface CacheMeta {
  key: string;
  version: string;
  timestamp: number;
  size: number;
  store: string;
}

// Default cache duration: 1 hour
const DEFAULT_MAX_AGE = 60 * 60 * 1000;

// Maximum storage to use (100MB)
const MAX_STORAGE_BYTES = 100 * 1024 * 1024;

// Warning threshold (80% of max)
const STORAGE_WARNING_THRESHOLD = 0.8;

export class CacheManager {
  private store: typeof STORES[keyof typeof STORES];
  private defaultMaxAge: number;

  constructor(store: typeof STORES[keyof typeof STORES], defaultMaxAge = DEFAULT_MAX_AGE) {
    this.store = store;
    this.defaultMaxAge = defaultMaxAge;
  }

  /**
   * Initialize the cache at app boot (called from main.tsx).
   * Warms up the underlying store; the cache also works lazily, so a
   * warm-up failure is non-fatal and never throws.
   */
  async init(): Promise<void> {
    try {
      await this.getStats();
    } catch {
      // Non-critical — cache reads initialize storage on demand.
    }
  }

  /**
   * Get data from cache, or fetch it if stale/missing
   */
  async get<T>(
    key: string,
    fetcher: () => Promise<T>,
    options: CacheOptions = {}
  ): Promise<T> {
    const { maxAge = this.defaultMaxAge, forceRefresh = false, useStaleCache = false } = options;

    // Check cache first (unless force refresh)
    if (!forceRefresh) {
      const cached = await this.getCached<T>(key);
      if (cached && this.isFresh(cached, maxAge)) {
        return cached.data;
      }
      // If offline or useStaleCache, return stale data
      if (cached && (useStaleCache || !navigator.onLine)) {
        console.info(`[cache] Using stale cache for ${key} (offline mode)`);
        return cached.data;
      }
    }

    // Fetch fresh data
    try {
      const data = await fetcher();
      await this.set(key, data);
      return data;
    } catch (error) {
      // If fetch fails, try to return cached data even if stale
      const cached = await this.getCached<T>(key);
      if (cached) {
        console.warn(`[cache] Fetch failed for ${key}, using stale cache:`, error);
        return cached.data;
      }
      throw error;
    }
  }

  /**
   * Get cached data (without fetching)
   */
  async getCached<T>(key: string): Promise<CacheEntry<T> | null> {
    try {
      const entry = await get<CacheEntry<T>>(this.store, key);
      return entry;
    } catch {
      return null;
    }
  }

  /**
   * Set data in cache
   */
  async set<T>(key: string, data: T, version?: string): Promise<boolean> {
    const entry: CacheEntry<T> = {
      data,
      version: version || this.generateVersion(),
      timestamp: Date.now(),
      size: this.estimateSize(data),
    };

    // Check storage quota before saving
    await this.checkStorageQuota(entry.size || 0);

    try {
      const success = await put(this.store, { id: key, ...entry });
      if (success) {
        // Update cache metadata
        await this.updateMeta(key, entry);
      }
      return success;
    } catch (error) {
      console.warn(`[cache] Failed to cache ${key}:`, error);
      return false;
    }
  }

  /**
   * Check if cache entry is fresh
   */
  isFresh<T>(entry: CacheEntry<T>, maxAge: number): boolean {
    const age = Date.now() - entry.timestamp;
    return age < maxAge;
  }

  /**
   * Invalidate cache for a key
   */
  async invalidate(key: string): Promise<boolean> {
    try {
      await storage.del(this.store, key);
      await this.deleteMeta(key);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Clear all cache for this store
   */
  async clearAll(): Promise<boolean> {
    try {
      await storage.clear(this.store);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Get cache stats
   */
  async getStats(): Promise<{ count: number; totalSize: number }> {
    try {
      const all = await storage.getAll<CacheEntry<any> & { id: string }>(this.store);
      const totalSize = all.reduce((sum, entry) => sum + (entry.size || 0), 0);
      return { count: all.length, totalSize };
    } catch {
      return { count: 0, totalSize: 0 };
    }
  }

  /**
   * Background refresh - fetch fresh data without blocking
   */
  async backgroundRefresh<T>(
    key: string,
    fetcher: () => Promise<T>
  ): Promise<void> {
    // Don't await - run in background
    this.get(key, fetcher, { forceRefresh: true }).catch((error) => {
      console.warn(`[cache] Background refresh failed for ${key}:`, error);
    });
  }

  /**
   * Preload multiple items
   */
  async preload<T>(
    items: Array<{ key: string; fetcher: () => Promise<T> }>
  ): Promise<void> {
    const promises = items.map(({ key, fetcher }) =>
      this.get(key, fetcher, { useStaleCache: true }).catch(() => null)
    );
    await Promise.all(promises);
  }

  // ========================================================================
  // Private helpers
  // ========================================================================

  private generateVersion(): string {
    return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }

  private estimateSize(data: any): number {
    try {
      const json = JSON.stringify(data);
      return new Blob([json]).size;
    } catch {
      return 0;
    }
  }

  private async checkStorageQuota(newEntrySize: number): Promise<void> {
    const info = await getStorageInfo();
    if (!info || !info.quota) return;

    const stats = await this.getStats();
    const projectedUsage = stats.totalSize + newEntrySize;
    const usagePercent = projectedUsage / info.quota;

    if (usagePercent > STORAGE_WARNING_THRESHOLD) {
      console.warn(
        `[cache] Storage usage at ${(usagePercent * 100).toFixed(1)}% - consider clearing old cache`
      );
      // Auto-cleanup: remove oldest 20% of entries
      if (usagePercent > 0.9) {
        await this.autoCleanup(0.2);
      }
    }
  }

  private async autoCleanup(percentToRemove: number): Promise<void> {
    try {
      const all = await storage.getAll<CacheEntry<any> & { id: string }>(this.store);
      // Sort by timestamp (oldest first)
      all.sort((a, b) => a.timestamp - b.timestamp);
      const removeCount = Math.ceil(all.length * percentToRemove);
      const toRemove = all.slice(0, removeCount);

      for (const entry of toRemove) {
        await storage.del(this.store, entry.id);
      }

      console.info(`[cache] Auto-cleaned ${removeCount} old entries`);
    } catch (error) {
      console.warn('[cache] Auto-cleanup failed:', error);
    }
  }

  private async updateMeta(key: string, entry: CacheEntry<any>): Promise<void> {
    try {
      const meta: CacheMeta = {
        key: `meta_${this.store}_${key}`,
        version: entry.version,
        timestamp: entry.timestamp,
        size: entry.size || 0,
        store: this.store,
      };
      await put(STORES.CACHE_META, meta);
    } catch {
      // Non-critical - metadata is optional
    }
  }

  private async deleteMeta(key: string): Promise<void> {
    try {
      await storage.del(STORES.CACHE_META, `meta_${this.store}_${key}`);
    } catch {
      // Non-critical
    }
  }
}

// ============================================================================
// Pre-configured cache instances
// ============================================================================

export const questionsCache = new CacheManager(STORES.QUESTIONS, 24 * 60 * 60 * 1000); // 24 hours
export const testsCache = new CacheManager(STORES.TESTS, 12 * 60 * 60 * 1000); // 12 hours
export const attemptsCache = new CacheManager(STORES.ATTEMPTS, 7 * 24 * 60 * 60 * 1000); // 7 days
export const userProgressCache = new CacheManager(STORES.PROGRESS, 7 * 24 * 60 * 60 * 1000); // 7 days

/**
 * Cache all questions for a test (for offline use)
 */
export async function cacheTestQuestions(
  testId: string,
  questions: any[]
): Promise<void> {
  for (const question of questions) {
    await questionsCache.set(question.id, question);
  }
  console.info(`[cache] Cached ${questions.length} questions for test ${testId}`);
}

/**
 * Get all cached questions for a test
 */
export async function getCachedTestQuestions(testId: string): Promise<any[]> {
  // Entries are stored as { id, data, version, ... } wrappers (see set()),
  // so match on both the wrapped and unwrapped shapes.
  const all = await storage.getAll<any>(STORES.QUESTIONS);
  return all
    .filter((q: any) => q?.testId === testId || q?.data?.testId === testId)
    .map((q: any) => (q && 'data' in q ? q.data : q));
}
