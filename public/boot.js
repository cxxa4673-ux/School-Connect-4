/**
 * Boot-time browser work that has to happen BEFORE the React bundle.
 *
 * WHY THIS IS A FILE AND NOT AN INLINE <script>
 * ---------------------------------------------
 * Production ships a Content-Security-Policy with `script-src 'self'`
 * (src/server/securityHeaders.ts). Inline <script> blocks are exactly what that
 * directive blocks, so the three blocks that used to live in index.html — the
 * no-flash theme setter, the signed-out redirect and the module-load failsafe —
 * were silently dead on every self-hosted production build (and threw a CSP
 * violation into the console for each one).
 *
 * Moving them here keeps one same-origin, cacheable request instead of a nonce
 * pipeline, and keeps the behaviour identical: this file is loaded WITHOUT
 * `defer`/`async`, so it still runs before first paint and before main.tsx.
 *
 * Order matters and is preserved:
 *   1. theme class      (must be before paint, or the page flashes the wrong palette)
 *   2. signed-out `/`   (must be before the boot loader paints)
 *   3. error failsafe   (registers listeners before the module script loads)
 *
 * Kept in sync with src/context/ThemeContext.tsx (`sc_theme_v2`) and
 * src/main.tsx (`#boot-loader` is removed once React has mounted).
 */
(function () {
  'use strict';

  // --- 1. no-flash theme ---------------------------------------------------
  // Dark-first: only an explicit saved choice (made via the in-app toggle)
  // applies. An OS "light" preference must not drop a first visitor into the
  // remapped light theme (see ThemeContext.tsx).
  try {
    var saved = localStorage.getItem('sc_theme_v2');
    var theme = saved === 'light' ? 'light' : 'dark';
    var doc = document.documentElement;
    doc.classList.remove('light', 'dark');
    doc.classList.add(theme);
    doc.style.colorScheme = theme;
    var tc = document.querySelector('meta[name="theme-color"]');
    if (tc) tc.setAttribute('content', theme === 'light' ? '#f8fafc' : '#020617');
    var cs = document.querySelector('meta[name="color-scheme"]');
    if (cs) cs.setAttribute('content', theme);
  } catch (e) {
    document.documentElement.classList.add('dark');
  }

  // --- 2. early signed-out redirect for bare `/` ---------------------------
  // Send first-time signed-out visitors to `/landing.html` in <head>, BEFORE
  // `#boot-loader` paints or the React bundle downloads. Any query parameter
  // (`?view=`, `?signup=1`, `?mode=`, `?code=`, `?error=`, `?guide=1`) or URL
  // hash (`#access_token=...`) is an explicit app route or OAuth callback and
  // stays in the SPA.
  try {
    var loc = window.location;
    if ((loc.pathname === '/' || loc.pathname === '') && !loc.search && !loc.hash) {
      var hasSession = false;
      var stores = [window.sessionStorage, window.localStorage];
      for (var s = 0; s < stores.length && !hasSession; s++) {
        var store = stores[s];
        if (!store) continue;
        if (store.getItem('sc_auth_session') || store.getItem('sc_server_session')) {
          hasSession = true;
          break;
        }
        for (var i = 0; i < store.length; i++) {
          var k = store.key(i) || '';
          if (k.indexOf('sb-') === 0 && k.slice(-11) === '-auth-token') {
            var v = store.getItem(k) || '';
            if (v.indexOf('access_token') !== -1) {
              hasSession = true;
              break;
            }
          }
        }
      }
      if (!hasSession) loc.replace('/landing.html');
    }
  } catch (e) {
    /* storage or navigation blocked — fall through to React */
  }

  // --- 3. module-load failsafe --------------------------------------------
  // Surface a MODULE-LOAD error (app never mounts) instead of a blank page. It
  // only acts while the boot loader is still on screen. Once React mounts it
  // removes #boot-loader, and from then on render errors are handled by the
  // React ErrorBoundary — while ordinary resource noise (a failed avatar image,
  // font, chunk prefetch, etc.) MUST NOT overwrite the running app. Resource
  // 'error' events for <img>/<link>/<script> tags bubble up to window, so
  // without this gate one blocked image would wrongly show "App failed to load".
  function appHasMounted() {
    return !document.getElementById('boot-loader');
  }

  function showFatal(msg) {
    var root = document.getElementById('root');
    var boot = document.getElementById('boot-loader');
    if (boot) boot.style.display = 'none';
    if (!root) return;
    // The reload control is wired with addEventListener, not an inline
    // `onclick`: the CSP sets `script-src-attr 'none'`, so an inline handler on
    // this failure screen would have been blocked — i.e. the one screen that
    // exists to rescue a broken load would have shipped a dead button.
    root.innerHTML =
      '<div style="min-height:100vh;display:flex;align-items:center;justify-content:center;padding:2rem;background:#020617;font-family:system-ui,sans-serif">' +
      '<div style="max-width:640px;background:#1e293b;border:1px solid #475569;border-radius:12px;padding:1.5rem;color:#e2e8f0">' +
      '<h2 style="margin:0 0 .5rem;font-size:16px;color:#f87171">⚠️ App failed to load</h2>' +
      '<pre style="white-space:pre-wrap;word-break:break-word;font-size:12px;color:#cbd5e1;margin:0 0 1rem">' +
      String(msg).slice(0, 800) +
      '</pre>' +
      '<button type="button" id="sc-boot-reload" style="cursor:pointer;border:0;border-radius:8px;padding:.55rem 1rem;background:#2563eb;color:#fff;font-weight:700;font-size:13px">Reload</button>' +
      '</div></div>';
    var reload = document.getElementById('sc-boot-reload');
    if (reload) {
      reload.addEventListener('click', function () {
        window.location.reload();
      });
    }
  }

  window.addEventListener('error', function (e) {
    // After React owns the screen, only its ErrorBoundary should react — ignore.
    if (appHasMounted()) return;
    // Before mount, ignore non-fatal resource noise (images/fonts/media). A real
    // module-load failure leaves the boot loader up, which is the fatal case.
    var t = e && e.target;
    var isResource = t && t !== window && t.nodeType === 1 && /^(IMG|LINK|SOURCE|AUDIO|VIDEO)$/.test(t.tagName);
    if (isResource && !(e && e.error)) return;
    var msg =
      (e && (e.message || (e.error && e.error.message))) ||
      'The app module could not be loaded. Check your connection and reload.';
    showFatal(msg);
  });

  window.addEventListener('unhandledrejection', function (e) {
    if (appHasMounted()) return; // post-mount rejections are handled in-app
    var m = e && e.reason && (e.reason.message || e.reason);
    var str = String(m || '');
    // Ignore non-fatal background noise (WebSocket disconnects, network blips,
    // aborts, cache warmups)
    if (/websocket|failed to fetch|networkerror|aborterror|load failed|sw\.js|indexeddb/i.test(str)) {
      console.warn('[boot] Non-fatal background rejection ignored during boot:', str);
      return;
    }
    if (m) showFatal('Promise: ' + m);
  });
})();
