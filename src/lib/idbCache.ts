/**
 * idbCache — a tiny promise-based key/value store on IndexedDB.
 *
 * Why not localStorage: it is synchronous (a 3 MB `JSON.stringify` blocks the
 * UI), capped around 5 MB, and shared with everything else the app persists.
 * IndexedDB is async, holds hundreds of MB, and is the right home for cached
 * server data such as the PYQ bank feed and an in-progress test paper.
 *
 * Falls back to an in-memory Map where IndexedDB is unavailable (tests,
 * private modes that block storage), so callers never need a try/catch.
 */

const DB_NAME = 'school-connect-cache';
const STORE = 'kv';
const VERSION = 1;

interface Envelope<T> {
  value: T;
  savedAt: number;
}

const memory = new Map<string, Envelope<unknown>>();
let dbPromise: Promise<IDBDatabase | null> | null = null;

function openDb(): Promise<IDBDatabase | null> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve) => {
    try {
      if (typeof indexedDB === 'undefined') return resolve(null);
      const req = indexedDB.open(DB_NAME, VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
      };
      req.onsuccess = () => {
        const db = req.result;
        // If another tab upgrades the schema, drop our handle gracefully.
        db.onversionchange = () => {
          db.close();
          dbPromise = null;
        };
        resolve(db);
      };
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
  return dbPromise;
}

function tx<T>(mode: IDBTransactionMode, run: (store: IDBObjectStore) => IDBRequest<T>): Promise<T | undefined> {
  return openDb().then(
    (db) =>
      new Promise<T | undefined>((resolve) => {
        if (!db) return resolve(undefined);
        try {
          const t = db.transaction(STORE, mode);
          const req = run(t.objectStore(STORE));
          req.onsuccess = () => resolve(req.result as T);
          req.onerror = () => resolve(undefined);
          t.onabort = () => resolve(undefined);
        } catch {
          resolve(undefined);
        }
      }),
  );
}

export async function idbGet<T>(key: string, maxAgeMs?: number): Promise<T | null> {
  const mem = memory.get(key) as Envelope<T> | undefined;
  const env = mem ?? ((await tx<Envelope<T>>('readonly', (s) => s.get(key))) || null);
  if (!env || typeof env !== 'object' || !('value' in env)) return null;
  if (maxAgeMs !== undefined && Date.now() - (env.savedAt || 0) > maxAgeMs) return null;
  return env.value;
}

export async function idbSet<T>(key: string, value: T): Promise<void> {
  const env: Envelope<T> = { value, savedAt: Date.now() };
  const db = await openDb();
  if (!db) {
    memory.set(key, env);
    return;
  }
  await tx('readwrite', (s) => s.put(env, key));
}

export async function idbDelete(key: string): Promise<void> {
  memory.delete(key);
  await tx('readwrite', (s) => s.delete(key));
}

/** Remove every key with the given prefix (e.g. on sign-out). */
export async function idbClearPrefix(prefix: string): Promise<void> {
  for (const k of [...memory.keys()]) if (k.startsWith(prefix)) memory.delete(k);
  const keys = (await tx<IDBValidKey[]>('readonly', (s) => s.getAllKeys())) || [];
  await Promise.all(
    keys
      .filter((k): k is string => typeof k === 'string' && k.startsWith(prefix))
      .map((k) => tx('readwrite', (s) => s.delete(k))),
  );
}
