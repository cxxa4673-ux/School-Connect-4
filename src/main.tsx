import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import * as Sentry from '@sentry/react';
import App from './App.tsx';
import {ErrorBoundary} from './components/layout/ErrorBoundary.tsx';
import {ThemeProvider} from './context/ThemeContext.tsx';
import {initAnalytics} from './lib/analytics';
// ✅ Single global provider (auth + data + navigation) — see context/AppContext.tsx
import './index.css';
import { configuredValue } from './lib/envValue';
import { getStorageMode } from './lib/config';

// Initialise product analytics (no-op unless VITE_ANALYTICS_KEY is configured).
initAnalytics();

// Demo mode is gone, but a build can still ship WITHOUT a backend: if
// VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY were empty when this bundle was
// built, accounts live in this browser only and Supabase-backed Google sign-in
// is unavailable. That used to be invisible until a user hit a dead login
// button, so say it once, loudly, in the console of the deployed site.
if (getStorageMode() === 'local') {
  console.warn(
    '[config] No Supabase project in this build (VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY are empty). ' +
      'Accounts and data stay in this browser, and Google sign-in falls back to Firebase. ' +
      'Set both variables in the host (e.g. Vercel → Settings → Environment Variables) and redeploy.'
  );
}

// Register the (push-ready) service worker. Safe no-op if unsupported; the app's
// reminders otherwise use in-page/local notifications (notificationService).
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {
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

// Remove the static HTML boot loader once React is ready to paint.
const bootLoader = document.getElementById('boot-loader');
if (bootLoader) bootLoader.remove();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {/* ThemeProvider outermost so every screen (incl. login) can read the theme */}
    <ThemeProvider>
      <ErrorBoundary>
        {/* AppProvider lives inside App.tsx so the whole shell shares one state tree */}
        <App />
      </ErrorBoundary>
    </ThemeProvider>
  </StrictMode>,
);
