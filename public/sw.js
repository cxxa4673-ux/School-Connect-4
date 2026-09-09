/**
 * School-Connect Service Worker
 * 
 * Handles:
 * - App shell caching (HTML, CSS, JS)
 * - API response caching (questions, tests, user data)
 * - Offline fallback (when network is down)
 * - Background sync (queue actions for when back online)
 * - Push notifications
 * 
 * Cache Strategy:
 * - App shell: Cache First (fast load, update in background)
 * - API data: Network First (fresh data, fallback to cache)
 * - Images: Stale While Revalidate (show cached, update in background)
 */

/* eslint-disable no-restricted-globals */

const CACHE_VERSION = 'sc-v2';
const CACHE_NAMES = {
  APP_SHELL: `${CACHE_VERSION}-app-shell`,
  API_DATA: `${CACHE_VERSION}-api-data`,
  IMAGES: `${CACHE_VERSION}-images`,
  FONTS: `${CACHE_VERSION}-fonts`,
};

// App shell files to cache on install.
//
// NOTE: this list must only contain URLs that REALLY exist. `cache.addAll`
// is all-or-nothing — one 404 (the old entry '/manifest.json', which this
// project never shipped) failed the WHOLE install, printed
// "[sw] Failed to cache app shell" on every visit, and skipped
// `skipWaiting()`, so the worker sat in "waiting" forever and updates never
// activated for returning users.
const APP_SHELL_FILES = [
  '/',
  '/index.html',
  '/login-illustration.png',
  // Vite will add JS/CSS bundles automatically via workbox or build plugin
  // For now, we cache the entry point and let the browser request the rest
];

// Maximum age for API cache (24 hours)
const API_CACHE_MAX_AGE = 24 * 60 * 60 * 1000;

// Maximum entries in API cache
const API_CACHE_MAX_ENTRIES = 500;

// ============================================================================
// INSTALL - Cache app shell
// ============================================================================

self.addEventListener('install', (event) => {
  console.info('[sw] Installing service worker...');

  event.waitUntil(
    caches.open(CACHE_NAMES.APP_SHELL)
      .then(async (cache) => {
        console.info('[sw] Caching app shell');
        // Per-file (not addAll): one missing/slow URL must never fail the
        // whole install and strand this worker in "waiting".
        const results = await Promise.allSettled(
          APP_SHELL_FILES.map((url) => cache.add(url))
        );
        const failed = results.filter((r) => r.status === 'rejected').length;
        if (failed > 0) {
          console.warn(`[sw] ${failed} app-shell file(s) could not be pre-cached; continuing anyway`);
        } else {
          console.info('[sw] App shell cached');
        }
        return self.skipWaiting();
      })
      .catch((error) => {
        console.error('[sw] Failed to cache app shell:', error);
        // Even a cache failure must not pin users to the previous worker.
        return self.skipWaiting();
      })
  );
});

// ============================================================================
// ACTIVATE - Clean up old caches
// ============================================================================

self.addEventListener('activate', (event) => {
  console.info('[sw] Activating service worker...');
  
  event.waitUntil(
    caches.keys()
      .then((cacheNames) => {
        return Promise.all(
          cacheNames
            .filter((cacheName) => {
              // Keep only current version caches
              return cacheName.startsWith('sc-v') && !Object.values(CACHE_NAMES).includes(cacheName);
            })
            .map((cacheName) => {
              console.info('[sw] Deleting old cache:', cacheName);
              return caches.delete(cacheName);
            })
        );
      })
      .then(() => {
        console.info('[sw] Service worker activated');
        return self.clients.claim();
      })
  );
});

// ============================================================================
// FETCH - Serve from cache or network
// ============================================================================

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Skip non-GET requests (POST, PUT, DELETE go to network)
  if (request.method !== 'GET') {
    // Queue POST/PUT/DELETE for background sync if offline
    if (request.method === 'POST' || request.method === 'PUT' || request.method === 'DELETE') {
      event.respondWith(
        fetch(request).catch(() => {
          // Offline - queue for background sync
          return queueForSync(request);
        })
      );
    }
    return;
  }

  // API requests - Network First (fresh data, fallback to cache)
  if (url.pathname.startsWith('/api/') || url.pathname.includes('supabase')) {
    event.respondWith(networkFirst(request));
    return;
  }

  // Images - Stale While Revalidate
  if (request.destination === 'image' || url.pathname.match(/\.(png|jpg|jpeg|gif|svg|webp|ico)$/i)) {
    event.respondWith(staleWhileRevalidate(request, CACHE_NAMES.IMAGES));
    return;
  }

  // Fonts - Cache First
  if (request.destination === 'font' || url.pathname.match(/\.(woff|woff2|ttf|otf|eot)$/i)) {
    event.respondWith(cacheFirst(request, CACHE_NAMES.FONTS));
    return;
  }

  // Documents (navigations, /index.html) - Network First.
  // The HTML entry references hashed JS/CSS chunks; serving it cache-first
  // hands returning users a STALE page that points at chunks the new deploy
  // deleted → "Failed to fetch dynamically imported module" console errors.
  // JS/CSS bundles stay cache-first below (their hashed URLs are immutable).
  if (request.destination === 'document' || request.mode === 'navigate') {
    event.respondWith(networkFirst(request, CACHE_NAMES.APP_SHELL));
    return;
  }

  // App shell (CSS, JS) - Cache First
  if (request.destination === 'style' || request.destination === 'script') {
    event.respondWith(cacheFirst(request, CACHE_NAMES.APP_SHELL));
    return;
  }

  // Default: Network First
  event.respondWith(networkFirst(request));
});

// ============================================================================
// CACHING STRATEGIES
// ============================================================================

/**
 * Cache First - Try cache, fallback to network (and cache the response)
 * Best for: App shell, fonts (rarely change)
 */
async function cacheFirst(request, cacheName) {
  const cached = await caches.match(request);
  if (cached) {
    // Return cache hit, but update in background
    updateCacheInBackground(request, cacheName);
    return cached;
  }

  try {
    const response = await fetch(request);
    if (response.ok) {
      const cache = await caches.open(cacheName);
      cache.put(request, response.clone());
    }
    return response;
  } catch (error) {
    console.warn('[sw] Cache first failed:', request.url, error);
    return offlineFallback(request);
  }
}

/**
 * Network First - Try network, fallback to cache
 * Best for: API data (want fresh, but offline support)
 *
 * `cacheName` lets navigations reuse this strategy while keeping documents in
 * the app-shell cache instead of the API cache (documents must never evict —
 * or be evicted by — API entries via the trim below).
 */
async function networkFirst(request, cacheName) {
  const targetCache = cacheName || CACHE_NAMES.API_DATA;
  try {
    const response = await fetch(request);
    if (response.ok) {
      // Update cache with fresh response
      const cache = await caches.open(targetCache);
      cache.put(request, response.clone());

      // Enforce max entries (API cache only — the shell is a fixed file list).
      if (targetCache === CACHE_NAMES.API_DATA) {
        trimCache(CACHE_NAMES.API_DATA, API_CACHE_MAX_ENTRIES);
      }
    }
    return response;
  } catch (error) {
    console.info('[sw] Network failed, trying cache:', request.url);
    const cached = await caches.match(request);
    if (cached) {
      return cached;
    }
    return offlineFallback(request);
  }
}

/**
 * Stale While Revalidate - Return cache immediately, update in background
 * Best for: Images (show something fast, update if changed)
 */
async function staleWhileRevalidate(request, cacheName) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request);

  // Return cache immediately, update in background
  const fetchPromise = fetch(request)
    .then((response) => {
      if (response.ok) {
        cache.put(request, response.clone());
      }
      return response;
    })
    .catch(() => cached);

  return cached || fetchPromise;
}

// ============================================================================
// HELPERS
// ============================================================================

/**
 * Update cache in background (don't block response)
 */
async function updateCacheInBackground(request, cacheName) {
  try {
    const response = await fetch(request);
    if (response.ok) {
      const cache = await caches.open(cacheName);
      cache.put(request, response);
    }
  } catch {
    // Silently fail - we already have cached version
  }
}

/**
 * Trim cache to max entries (remove oldest)
 */
async function trimCache(cacheName, maxEntries) {
  const cache = await caches.open(cacheName);
  const keys = await cache.keys();
  
  if (keys.length > maxEntries) {
    const deleteCount = keys.length - maxEntries;
    const toDelete = keys.slice(0, deleteCount);
    await Promise.all(toDelete.map((key) => cache.delete(key)));
    console.info(`[sw] Trimmed ${deleteCount} old entries from ${cacheName}`);
  }
}

/**
 * Offline fallback response
 */
async function offlineFallback(request) {
  // For navigation requests, return the app shell (SPA fallback)
  if (request.mode === 'navigate') {
    const cached = await caches.match('/index.html');
    if (cached) return cached;
  }

  // For API requests, return a generic offline response
  if (request.url.includes('/api/')) {
    return new Response(
      JSON.stringify({
        ok: false,
        error: 'You are offline. Please check your internet connection.',
        offline: true,
      }),
      {
        status: 503,
        headers: { 'Content-Type': 'application/json' },
      }
    );
  }

  // For other requests, return a basic error
  return new Response('Offline', {
    status: 503,
    statusText: 'Service Unavailable',
    headers: { 'Content-Type': 'text/plain' },
  });
}

/**
 * Queue a request for background sync (when back online)
 */
async function queueForSync(request) {
  try {
    // Store request in IndexedDB for later sync
    const requestData = {
      url: request.url,
      method: request.method,
      headers: Object.fromEntries(request.headers.entries()),
      body: request.body ? await request.clone().text() : null,
      timestamp: Date.now(),
    };

    // Use a simple queue in IndexedDB (via a dedicated store)
    // In production, you'd use Workbox Background Sync or a similar library
    const dbName = 'SyncQueueDB';
    const storeName = 'requests';
    
    const db = await new Promise((resolve, reject) => {
      const req = indexedDB.open(dbName, 1);
      req.onerror = () => reject(req.error);
      req.onsuccess = () => resolve(req.result);
      req.onupgradeneeded = (event) => {
        const db = event.target.result;
        if (!db.objectStoreNames.contains(storeName)) {
          db.createObjectStore(storeName, { keyPath: 'id', autoIncrement: true });
        }
      };
    });

    await new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, 'readwrite');
      const store = tx.objectStore(storeName);
      const req = store.add(requestData);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });

    console.info('[sw] Queued request for background sync:', request.url);

    // HONEST offline answer: `ok` stays FALSE. Nothing in the app ever
    // registers the 'sync-requests' tag, so a queued write is NOT guaranteed
    // to run later — answering ok:true here made auth/submit POSTs look
    // successful while offline (the old 202 lied to every caller that only
    // checks `data.ok`). `queued:true` still tells capable callers a retry is
    // parked; everyone else surfaces the offline error truthfully.
    return new Response(
      JSON.stringify({
        ok: false,
        offline: true,
        queued: true,
        error: 'You are offline. The request was queued and will sync when back online.',
      }),
      {
        status: 503,
        headers: { 'Content-Type': 'application/json' },
      }
    );
  } catch (error) {
    console.error('[sw] Failed to queue request:', error);
    return new Response(
      JSON.stringify({
        ok: false,
        error: 'Failed to queue request for sync',
      }),
      {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      }
    );
  }
}

// ============================================================================
// BACKGROUND SYNC - Process queued requests when back online
// ============================================================================

self.addEventListener('sync', (event) => {
  if (event.tag === 'sync-requests') {
    event.waitUntil(processSyncQueue());
  }
});

async function processSyncQueue() {
  try {
    const dbName = 'SyncQueueDB';
    const storeName = 'requests';
    
    const db = await new Promise((resolve, reject) => {
      const req = indexedDB.open(dbName, 1);
      req.onerror = () => reject(req.error);
      req.onsuccess = () => resolve(req.result);
    });

    const tx = db.transaction(storeName, 'readwrite');
    const store = tx.objectStore(storeName);
    const getAll = store.getAll();

    const requests = await new Promise((resolve, reject) => {
      getAll.onsuccess = () => resolve(getAll.result);
      getAll.onerror = () => reject(getAll.error);
    });

    for (const requestData of requests) {
      try {
        const response = await fetch(requestData.url, {
          method: requestData.method,
          headers: requestData.headers,
          body: requestData.body,
        });

        if (response.ok) {
          // Remove from queue
          store.delete(requestData.id);
          console.info('[sw] Synced request:', requestData.url);
        }
      } catch (error) {
        console.warn('[sw] Failed to sync request:', requestData.url, error);
        // Keep in queue for next sync attempt
      }
    }
  } catch (error) {
    console.error('[sw] Background sync failed:', error);
  }
}

// ============================================================================
// PUSH NOTIFICATIONS
// ============================================================================

self.addEventListener('push', (event) => {
  let data = { title: 'School-Connect', body: 'You have a new update.', url: '/', tag: 'sc-push' };
  try {
    if (event.data) data = { ...data, ...event.data.json() };
  } catch (e) {
    if (event.data) data.body = event.data.text();
  }
  event.waitUntil(
    self.registration.showNotification(data.title, {
      body: data.body,
      tag: data.tag,
      icon: '/login-illustration.png',
      badge: '/login-illustration.png',
      data: { url: data.url || '/' },
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const target = (event.notification.data && event.notification.data.url) || '/';
  event.waitUntil(
    self.clients
      .matchAll({ type: 'window', includeUncontrolled: true })
      .then((clients) => {
        for (const client of clients) {
          if ('focus' in client) {
            client.navigate(target);
            return client.focus();
          }
        }
        if (self.clients.openWindow) return self.clients.openWindow(target);
      })
  );
});

// ============================================================================
// MESSAGE HANDLER - Communication with main thread
// ============================================================================

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
  
  if (event.data && event.data.type === 'CACHE_URLS') {
    const urls = event.data.urls || [];
    event.waitUntil(
      caches.open(CACHE_NAMES.API_DATA).then((cache) => cache.addAll(urls))
    );
  }
  
  if (event.data && event.data.type === 'CLEAR_CACHE') {
    event.waitUntil(
      caches.keys().then((names) => {
        return Promise.all(
          names.filter((name) => name.startsWith('sc-v')).map((name) => caches.delete(name))
        );
      })
    );
  }
});
