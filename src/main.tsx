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

// Initialise product analytics (no-op unless VITE_ANALYTICS_KEY is configured).
initAnalytics();

// Register the (push-ready) service worker. Safe no-op if unsupported; the app's
// reminders otherwise use in-page/local notifications (notificationService).
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      /* SW registration is optional (e.g. blocked in some iframes) — ignore */
    });
  });
}

// Initialise Sentry error tracking when a DSN is configured (public key, safe for
// the browser). Guarded so it's a no-op in local dev / without a DSN.
// `configuredValue` (the same rule the auth config uses): a DSN left as
// `your_sentry_dsn` must not initialise a reporter pointed at nothing.
const sentryDsn = configuredValue(import.meta.env.VITE_SENTRY_DSN as string | undefined);
if (sentryDsn) {
  Sentry.init({
    dsn: sentryDsn,
    tracesSampleRate: 0.2,
    replaysSessionSampleRate: 0.1,
    replaysOnErrorSampleRate: 1.0,
  });
}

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
