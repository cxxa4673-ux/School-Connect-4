/**
 * School-Connect Service Worker (v3)
 *
 * What it does:
 * - Fast loads: Vite's content-hashed /assets/* are served cache-first.
 * - Offline boot: navigations fall back to the cached index.html.
 * - Push notifications + notification click-through.
 *
 * What it DELIBERATELY does not do (v2 did all of these, and they caused the
 * "I keep getting logged out / the app never updates" bugs):
 *
 *   1. NEVER intercepts cross-origin requests. Supabase auth/REST/realtime,
 *      Sentry, fonts — all go straight to the network. v2 cached cross-origin
 *      GETs (including /auth/v1/user) and answered failed POSTs with a
 *      fabricated `202 {queued:true}`. A fake 202 reaching the Supabase auth
 *      client during a token refresh looked exactly like a dead session, so
 *      the client deleted the stored JWT — spontaneous logouts that incognito
 *      (no SW) never had.
 *
 *   2. NEVER serves the app shell cache-first. v2 returned a stale index.html
 *      on every navigation, so returning users kept running OLD bundles with
 *      OLD bugs (that's why console showed two different bundle hashes, and
 *      why fixed code "didn't work" for some people). Navigations are now
 *      network-first; the cache is only the offline fallback.
 *
 *   3. NEVER synthesizes responses for non-GET requests. Failed writes fail
 *      honestly — the app has its own IndexedDB offline queue (offlineSync),
 *      so the v2 SW queue was both redundant and dangerous.
 */

/* eslint-disable no-restricted-globals */

const CACHE_VERSION = 'sc-v7'; // bump: entry-chunk slimming deploy — also purges every old-deploy /assets cache (stale hashed chunks hoarded quota and could mask fresh 404s)
const CACHE_NAMES = {
  APP_SHELL: `${CACHE_VERSION}-shell`,
  ASSETS: `${CACHE_VERSION}-assets`,
  STATIC: `${CACHE_VERSION}-static`,
};

// Only the true boot shell. Hashed bundles are cached on first use instead
// (their URLs change every deploy, so precaching them here would go stale).
// FIX(2026-09-19/N-2): the manifest + install icons are part of the shell now,
// so an offline-installed app still passes Chrome's installability checks.
const APP_SHELL_FILES = [
  '/',
  '/index.html',
  '/boot.css',
  '/boot.js',
  '/manifest.webmanifest',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/badge-96.png',
];

// ============================================================================
// INSTALL — cache the shell, take over immediately
// ============================================================================

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAMES.APP_SHELL)
      .then(async (cache) => {
        // Per-file (not cache.addAll, which is all-or-nothing): one missing
        // or slow URL must never fail the whole install — and whatever
        // happens, skipWaiting() below must still run. The old addAll →
        // catch-without-skipWaiting shape stranded the worker in "waiting"
        // forever, so updates never activated for returning users.
        const results = await Promise.allSettled(APP_SHELL_FILES.map((url) => cache.add(url)));
        const failed = results.filter((r) => r.status === 'rejected').length;
        if (failed > 0) {
          console.warn(`[sw] ${failed} app-shell file(s) could not be pre-cached; continuing anyway`);
        }
      })
      .catch((error) => console.warn('[sw] precache failed (non-fatal):', error))
      .then(() => self.skipWaiting())
  );
});

// ============================================================================
// ACTIVATE — delete every cache that is not this version, then claim clients
// ============================================================================

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) =>
        Promise.all(
          names
            .filter((name) => name.startsWith('sc-') && !Object.values(CACHE_NAMES).includes(name))
            .map((name) => {
              console.info('[sw] deleting old cache:', name);
              return caches.delete(name);
            })
        )
      )
      .then(() => self.clients.claim())
  );
});

// ============================================================================
// FETCH — same-origin GETs only, everything else passes straight through
// ============================================================================

self.addEventListener('fetch', (event) => {
  const { request } = event;

  // Non-GET → network, unmodified. No synthetic responses, ever.
  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  // Cross-origin → let the browser handle it natively. This is the single
  // most important line in the file: auth responses must not be cached or
  // fabricated by a service worker.
  if (url.origin !== self.location.origin) return;

  // Own-origin API (serverless config etc.) → always live; stale config is
  // what previously sent deployments into "LOCAL mode" with no login.
  if (url.pathname.startsWith('/api/')) {
    event.respondWith(fetch(request));
    return;
  }

  // Page navigations → network FIRST so a deploy reaches users on the next
  // refresh, with the cached shell only as the offline fallback (SPA).
  if (request.mode === 'navigate') {
    event.respondWith(networkFirstShell(request));
    return;
  }

  // Vite content-hashed bundles (/assets/index-<hash>.js) are immutable by
  // construction — cache-first is both safe and the fastest strategy.
  if (url.pathname.startsWith('/assets/')) {
    event.respondWith(cacheFirst(request, CACHE_NAMES.ASSETS));
    return;
  }

  // Images / fonts / other statics → stale-while-revalidate.
  event.respondWith(staleWhileRevalidate(request, CACHE_NAMES.STATIC));
});

// ============================================================================
// STRATEGIES
// ============================================================================

/** Navigations: live HTML wins; cached shell only when offline. */
async function networkFirstShell(request) {
  try {
    const response = await fetch(request);
    // Only the SPA shell may refresh the cached '/index.html'. Standalone
    // documents served from public/ (e.g. /jee-mindmaps.html framed by the
    // Mind Map tab, /landing.html) are navigations too — caching one here
    // would poison the offline shell with that document.
    const pathname = new URL(request.url).pathname;
    if (response.ok && (pathname === '/index.html' || !pathname.endsWith('.html'))) {
      const cache = await caches.open(CACHE_NAMES.APP_SHELL);
      cache.put('/index.html', response.clone());
    }
    return response;
  } catch {
    const cached = await caches.match('/index.html');
    if (cached) return cached;
    return new Response('Offline — please reconnect and reload.', {
      status: 503,
      headers: { 'Content-Type': 'text/plain' },
    });
  }
}

async function cacheFirst(request, cacheName) {
  const cached = await caches.match(request);
  if (cached) return cached;
  try {
    const response = await fetch(request);
    if (response.ok) {
      const cache = await caches.open(cacheName);
      cache.put(request, response.clone());
    }
    return response;
  } catch (error) {
    // Offline or the network dropped mid-flight. A cached copy (even one
    // written by stale-while-revalidate a moment ago) beats a hard failure.
    const lastChance = await caches.match(request);
    if (lastChance) return lastChance;
    console.warn('[sw] asset fetch failed:', request.url, error);
    return new Response('Offline', { status: 503 });
  }
}

async function staleWhileRevalidate(request, cacheName) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request);
  const fetchPromise = fetch(request)
    .then((response) => {
      if (response.ok) cache.put(request, response.clone());
      return response;
    })
    .catch(() => cached);
  return cached || fetchPromise;
}

// ============================================================================
// PUSH NOTIFICATIONS (unchanged behaviour)
// ============================================================================

self.addEventListener('push', (event) => {
  let data = { title: 'School-Connect', body: 'You have a new update.', url: '/', tag: 'sc-push' };
  try {
    if (event.data) data = { ...data, ...event.data.json() };
  } catch {
    if (event.data) data.body = event.data.text();
  }
  event.waitUntil(
    self.registration.showNotification(data.title, {
      body: data.body,
      tag: data.tag,
      icon: '/icons/icon-192.png',
      badge: '/icons/badge-96.png',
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
// MESSAGE HANDLER
// ============================================================================

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});
