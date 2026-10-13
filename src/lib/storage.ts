import { logger } from './logger';
/**
 * Unified Storage Layer - IndexedDB with localStorage fallback
 * 
 * Provides offline-first storage for:
 * - Questions (for offline practice)
 * - Tests (for offline test-taking)
 * - Test attempts (auto-save progress)
 * - User preferences
 * - Drafts (unsaved work)
 * 
 * Why IndexedDB over localStorage:
 * - Can store 50MB+ (vs 5-10MB for localStorage)
 * - Structured data with indexes
 * - Async (doesn't block UI)
 * - Better for large datasets like question banks
 */

const DB_NAME = 'SchoolConnectDB';
const DB_VERSION = 2;

// Object stores (like tables in SQL)
export const STORES = {
  QUESTIONS: 'questions',
  TESTS: 'tests',
  ATTEMPTS: 'attempts',
  PREFERENCES: 'preferences',
  DRAFTS: 'drafts',
  CACHE_META: 'cacheMeta',
  PROGRESS: 'progress',
} as const;

type StoreName = typeof STORES[keyof typeof STORES];

let dbInstance: IDBDatabase | null = null;

/**
 * Open IndexedDB connection (singleton pattern)
 */
async function openDB(): Promise<IDBDatabase> {
  if (dbInstance) return dbInstance;

  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onerror = () => {
      logger.error('[storage] Failed to open IndexedDB:', request.error);
      reject(request.error);
    };

    request.onsuccess = () => {
      dbInstance = request.result;
      resolve(dbInstance);
    };

    request.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result;

      // Questions store - for offline practice
      if (!db.objectStoreNames.contains(STORES.QUESTIONS)) {
        const questionsStore = db.createObjectStore(STORES.QUESTIONS, { keyPath: 'id' });
        questionsStore.createIndex('testId', 'testId', { unique: false });
        questionsStore.createIndex('subject', 'subject', { unique: false });
        questionsStore.createIndex('updatedAt', 'updatedAt', { unique: false });
      }

      // Tests store - for offline test-taking
      if (!db.objectStoreNames.contains(STORES.TESTS)) {
        const testsStore = db.createObjectStore(STORES.TESTS, { keyPath: 'id' });
        testsStore.createIndex('targetExam', 'targetExam', { unique: false });
        testsStore.createIndex('updatedAt', 'updatedAt', { unique: false });
      }

      // Attempts store - auto-save test progress
      if (!db.objectStoreNames.contains(STORES.ATTEMPTS)) {
        const attemptsStore = db.createObjectStore(STORES.ATTEMPTS, { keyPath: 'id' });
        attemptsStore.createIndex('testId', 'testId', { unique: false });
        attemptsStore.createIndex('userId', 'userId', { unique: false });
        attemptsStore.createIndex('status', 'status', { unique: false });
        attemptsStore.createIndex('updatedAt', 'updatedAt', { unique: false });
      }

      // Preferences store - user settings
      if (!db.objectStoreNames.contains(STORES.PREFERENCES)) {
        db.createObjectStore(STORES.PREFERENCES, { keyPath: 'key' });
      }

      // Drafts store - unsaved work
      if (!db.objectStoreNames.contains(STORES.DRAFTS)) {
        const draftsStore = db.createObjectStore(STORES.DRAFTS, { keyPath: 'id' });
        draftsStore.createIndex('type', 'type', { unique: false });
        draftsStore.createIndex('userId', 'userId', { unique: false });
        draftsStore.createIndex('updatedAt', 'updatedAt', { unique: false });
      }

      // Cache metadata - track versions and sync status
      if (!db.objectStoreNames.contains(STORES.CACHE_META)) {
        db.createObjectStore(STORES.CACHE_META, { keyPath: 'key' });
      }

      // User progress store - per-user study progress snapshots
      if (!db.objectStoreNames.contains(STORES.PROGRESS)) {
        const progressStore = db.createObjectStore(STORES.PROGRESS, { keyPath: 'id' });
        progressStore.createIndex('userId', 'userId', { unique: false });
        progressStore.createIndex('updatedAt', 'updatedAt', { unique: false });
      }
    };
  });
}

/**
 * Generic get operation
 */
export async function get<T>(store: StoreName, key: string): Promise<T | null> {
  try {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(store, 'readonly');
      const objectStore = transaction.objectStore(store);
      const request = objectStore.get(key);

      request.onsuccess = () => resolve(request.result || null);
      request.onerror = () => reject(request.error);
    });
  } catch (error) {
    logger.warn(`[storage] get failed for ${store}/${key}:`, error);
    return null;
  }
}

/**
 * Generic put operation (insert or update)
 */
export async function put<T>(store: StoreName, data: T): Promise<boolean> {
  try {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(store, 'readwrite');
      const objectStore = transaction.objectStore(store);
      const request = objectStore.put(data);

      request.onsuccess = () => resolve(true);
      request.onerror = () => reject(request.error);
    });
  } catch (error) {
    logger.warn(`[storage] put failed for ${store}:`, error);
    return false;
  }
}

/**
 * Generic delete operation
 */
export async function del(store: StoreName, key: string): Promise<boolean> {
  try {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(store, 'readwrite');
      const objectStore = transaction.objectStore(store);
      const request = objectStore.delete(key);

      request.onsuccess = () => resolve(true);
      request.onerror = () => reject(request.error);
    });
  } catch (error) {
    logger.warn(`[storage] delete failed for ${store}/${key}:`, error);
    return false;
  }
}

/**
 * Get all records from a store
 */
export async function getAll<T>(store: StoreName): Promise<T[]> {
  try {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(store, 'readonly');
      const objectStore = transaction.objectStore(store);
      const request = objectStore.getAll();

      request.onsuccess = () => resolve(request.result || []);
      request.onerror = () => reject(request.error);
    });
  } catch (error) {
    logger.warn(`[storage] getAll failed for ${store}:`, error);
    return [];
  }
}

/**
 * Get records by index
 */
export async function getByIndex<T>(
  store: StoreName,
  indexName: string,
  value: IDBValidKey | IDBKeyRange
): Promise<T[]> {
  try {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(store, 'readonly');
      const objectStore = transaction.objectStore(store);
      const index = objectStore.index(indexName);
      const request = index.getAll(value);

      request.onsuccess = () => resolve(request.result || []);
      request.onerror = () => reject(request.error);
    });
  } catch (error) {
    logger.warn(`[storage] getByIndex failed for ${store}/${indexName}:`, error);
    return [];
  }
}

/**
 * Clear all records from a store
 */
export async function clear(store: StoreName): Promise<boolean> {
  try {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(store, 'readwrite');
      const objectStore = transaction.objectStore(store);
      const request = objectStore.clear();

      request.onsuccess = () => resolve(true);
      request.onerror = () => reject(request.error);
    });
  } catch (error) {
    logger.warn(`[storage] clear failed for ${store}:`, error);
    return false;
  }
}

/**
 * Count records in a store
 */
export async function count(store: StoreName): Promise<number> {
  try {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(store, 'readonly');
      const objectStore = transaction.objectStore(store);
      const request = objectStore.count();

      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  } catch (error) {
    logger.warn(`[storage] count failed for ${store}:`, error);
    return 0;
  }
}

/**
 * Initialize storage at app boot (called from main.tsx).
 * Opens the IndexedDB connection early so first reads are fast.
 * Never throws — falls back to localStorage when IndexedDB is unavailable.
 */
export async function initializeStorage(): Promise<boolean> {
  if (!isIndexedDBAvailable()) {
    if (import.meta.env.DEV) logger.info('[storage] IndexedDB unavailable — using localStorage fallback');
    return false;
  }
  try {
    await openDB();
    if (import.meta.env.DEV) logger.info('[storage] IndexedDB initialized');
    return true;
  } catch (error) {
    logger.warn('[storage] IndexedDB init failed — using localStorage fallback:', error);
    return false;
  }
}

/**
 * Check if IndexedDB is available
 */
export function isIndexedDBAvailable(): boolean {
  try {
    return typeof indexedDB !== 'undefined' && indexedDB !== null;
  } catch {
    return false;
  }
}

/**
 * Get storage usage info (if available)
 */
export async function getStorageInfo(): Promise<{
  usage?: number;
  quota?: number;
  percent?: number;
} | null> {
  try {
    if ('storage' in navigator && 'estimate' in navigator.storage) {
      const estimate = await navigator.storage.estimate();
      return {
        usage: estimate.usage || 0,
        quota: estimate.quota || 0,
        percent: estimate.quota
          ? Math.round((estimate.usage || 0) / estimate.quota * 100)
          : 0,
      };
    }
    return null;
  } catch {
    return null;
  }
}

// ============================================================================
// localStorage Fallback (for when IndexedDB is not available)
// ============================================================================

const LS_PREFIX = 'sc_idb_';

/**
 * Fallback get using localStorage
 */
export function lsGet<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(LS_PREFIX + key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

/**
 * Fallback put using localStorage
 */
export function lsPut<T>(key: string, data: T): boolean {
  try {
    localStorage.setItem(LS_PREFIX + key, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}

/**
 * Fallback delete using localStorage
 */
export function lsDel(key: string): boolean {
  try {
    localStorage.removeItem(LS_PREFIX + key);
    return true;
  } catch {
    return false;
  }
}

/**
 * Unified storage API - uses IndexedDB if available, falls back to localStorage
 */
export const storage = {
  async get<T>(store: StoreName, key: string): Promise<T | null> {
    if (isIndexedDBAvailable()) {
      return get<T>(store, key);
    }
    return lsGet<T>(`${store}_${key}`);
  },

  async put<T>(store: StoreName, data: (T & { id: string }) | (T & { key: string })): Promise<boolean> {
    if (isIndexedDBAvailable()) {
      return put(store, data);
    }
    // localStorage fallback: key by `id` or `key`, whichever the record carries
    // (PREFERENCES/CACHE_META records use `key`, everything else uses `id`).
    const recordKey = (data as { id?: string; key?: string }).id
      ?? (data as { id?: string; key?: string }).key
      ?? 'default';
    return lsPut(`${store}_${recordKey}`, data);
  },

  async getAll<T>(store: StoreName): Promise<T[]> {
    if (isIndexedDBAvailable()) {
      return getAll<T>(store);
    }
    // localStorage fallback - get all keys with prefix
    const results: T[] = [];
    const prefix = LS_PREFIX + store + '_';
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith(prefix)) {
        const data = lsGet<T>(key.substring(LS_PREFIX.length));
        if (data) results.push(data);
      }
    }
    return results;
  },

  async del(store: StoreName, key: string): Promise<boolean> {
    if (isIndexedDBAvailable()) {
      return del(store, key);
    }
    return lsDel(`${store}_${key}`);
  },

  async clear(store: StoreName): Promise<boolean> {
    if (isIndexedDBAvailable()) {
      return clear(store);
    }
    // localStorage fallback - clear all keys with prefix
    const prefix = LS_PREFIX + store + '_';
    const keysToRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith(prefix)) {
        keysToRemove.push(key);
      }
    }
    keysToRemove.forEach((key) => localStorage.removeItem(key));
    return true;
  },
};
