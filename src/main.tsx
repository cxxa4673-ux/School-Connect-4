import { logger } from './lib/logger';
import {StrictMode, useEffect, useState} from 'react';
import {createRoot} from 'react-dom/client';
import {SpeedInsights} from '@vercel/speed-insights/react';
import App from './App.tsx';
import {ErrorBoundary} from './components/layout/ErrorBoundary.tsx';
import {ThemeProvider} from './context/ThemeContext.tsx';
import {ANALYTICS_CONSENT_CHANGED, initAnalytics, isOptionalTelemetryAllowed} from './lib/analytics';
import {startWebVitalsReporting} from './lib/webVitalsReporter';
import {initializeStorage} from './lib/storage';
import {questionsCache, testsCache, userProgressCache} from './lib/cacheManager';
// ✨ Single global provider (auth + data + navigation) — see context/AppContext.tsx
import './index.css';
import { configuredValue } from './lib/envValue';
import { getStorageMode, loadRuntimeConfig } from './lib/config';
import { syncDevPanelFromUrl } from './lib/devPanel';
import { installRemoteImageFallback } from './lib/remoteImageFallback';

// The SDK script may remain loaded after withdrawal. beforeSend rechecks the
// current choice for every measurement, including cross-tab preference changes.
function ConsentedSpeedInsights() {
  const [allowed, setAllowed] = useState(isOptionalTelemetryAllowed);
  useEffect(() => {
    const sync = () => setAllowed(isOptionalTelemetryAllowed());
    window.addEventListener(ANALYTICS_CONSENT_CHANGED, sync);
    return () => window.removeEventListener(ANALYTICS_CONSENT_CHANGED, sync);
  }, []);
  return allowed ? <SpeedInsights beforeSend={(event) => isOptionalTelemetryAllowed() ? event : null} /> : null;
}

// Read `?dev=1` / `?devkey=…` ONCE, before anything renders: every developer-only
// panel in the app (login diagnostics, redirect-URI checklist, raw error text,
// "demo inbox" wording) asks `isDevPanelEnabled()`, and a normal visitor's URL
// never carries those params — so for them all of it stays unrendered and the
// `/api/auth/diagnostics` call is never even made.
syncDevPanelFromUrl();

// QA-STU-14: one capture-phase listener turns any image that fails to load
// (blocked/offline third-party seed URLs) into a neutral local tile, instead of
// a broken-image gutter scattered across the dashboards.
installRemoteImageFallback();

// Initialise product analytics (no-op unless VITE_ANALYTICS_KEY is configured).
initAnalytics();

// Register the (push-ready) service worker. Safe no-op if unsupported; the app's
// reminders otherwise use in-page/local notifications (notificationService).
//
// Update flow: a new deploy ships a new sw.js → it installs, skipWaiting()s and
// claims the page. When that happens (controllerchange) and the page WAS
// already controlled (i.e. this is an update, not the first-ever install), we
// reload once so the user immediately runs the new bundle instead of the stale
// one until their third refresh — the stale-shell bug behind "fixes don't
// reach my browser" and the phantom logouts from outdated auth code.
if ('serviceWorker' in navigator) {
  const hadController = Boolean(navigator.serviceWorker.controller);
  let reloadedForUpdate = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController || reloadedForUpdate) return;
    reloadedForUpdate = true;
    window.location.reload();
  });
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('/sw.js')
      .then((registration) => {
        // Bypass the browser's own (up-to-24h) update-check throttle so a new
        // deploy is discovered on this very load.
        registration.update().catch(() => {});
      })
      .catch(() => {
        /* SW registration is optional (e.g. blocked in some iframes) — ignore */
      });
  });
}

// Sentry DSNs identify a project rather than authorize access, so this browser
// fallback is safe to ship. A deployment can still override it with
// VITE_SENTRY_DSN to direct staging/preview errors to another Sentry project.
const sentryDsn =
  configuredValue(import.meta.env.VITE_SENTRY_DSN as string | undefined) ||
  'https://f9474384e51d2c47f584c48325f39fba@o4512032504741888.ingest.us.sentry.io/4512032535805952';

// Monitoring is useful, but it is not part of the first interaction. Loading it
// after the page is painted removes the sizeable SDK/replay code from the
// critical path on slower phones while preserving production diagnostics.
const initMonitoring = () => {
  void import('@sentry/react')
    .then((Sentry) => {
      Sentry.init({
        dsn: sentryDsn,
        dataCollection: {
          // To disable sending user data and HTTP bodies, uncomment the lines below.
          // userInfo: false,
          // httpBodies: [],
        },
        tracesSampleRate: 0.2,
        replaysSessionSampleRate: 0.1,
        replaysOnErrorSampleRate: 1.0,
      });
    })
    .catch(() => {
      /* Monitoring must never block the product. */
    });
};

window.addEventListener(
  'load',
  () => {
    // A short post-load delay gives the browser a clean first interaction even
    // where requestIdleCallback is unavailable or aggressively throttled.
    globalThis.setTimeout(() => {
      initMonitoring();
      startWebVitalsReporting();
    }, 1500);
  },
  { once: true }
);

// Remove the static HTML boot loader once React is ready to paint.
const bootLoader = document.getElementById('boot-loader');

// ---------------------------------------------------------------------------
// BOOT SEQUENCE
//
// The public backend config (Supabase URL + anon key, Firebase web config) is
// fetched from `GET /api/public-config` BEFORE the first render, because every
// mount-time decision — getStorageMode(), getSupabase(), the auth-session
// restore — is made synchronously during AppProvider's first render. Loading it
// first is what lets one build run in Supabase mode even when the VITE_*
// variables were missing at build time (the "LOCAL mode" deployment gap the
// login doctor kept reporting).
//
// It is best-effort with a short deadline: an offline dev box or a static-only
// host simply boots with whatever the bundle itself carries.
const root = createRoot(document.getElementById('root')!);

loadRuntimeConfig()
  .catch(() => {
    /* config fetch is optional — never block the app on it */
  })
  .then(async () => {
    // Initialize IndexedDB storage and caches for offline support
    try {
      await initializeStorage();
      await Promise.all([
        questionsCache.init(),
        testsCache.init(),
        userProgressCache.init(),
      ]);
      if (import.meta.env.DEV) logger.info('[storage] IndexedDB and caches initialized');
    } catch (err) {
      logger.warn('[storage] Initialization failed (non-blocking):', err);
    }
  })
  .finally(() => {
    // A build can still ship WITHOUT a backend even after the runtime fetch: if
    // neither the bundle nor the server has Supabase credentials, accounts live
    // in this browser only. Say it once, loudly, in the console of the deployed
    // site so the owner knows exactly which env vars are missing.
    if (getStorageMode() === 'local') {
      logger.warn(
        '[config] No Supabase project in this build OR on the server ' +
          '(VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY / SUPABASE_URL / SUPABASE_ANON_KEY are all empty). ' +
          'Accounts and data stay in this browser, and Google sign-in falls back to Firebase. ' +
          'Set the variables in the host (e.g. Vercel → Settings → Environment Variables) and redeploy.'
      );
    }

    if (bootLoader) bootLoader.remove();

    root.render(
      <StrictMode>
        {/* ThemeProvider outermost so every screen (incl. login) can read the theme */}
        <ThemeProvider>
          <ErrorBoundary>
            {/* AppProvider lives inside App.tsx so the whole shell shares one state tree */}
            <App />
          </ErrorBoundary>
        </ThemeProvider>
        <ConsentedSpeedInsights />
      </StrictMode>,
    );
  });
