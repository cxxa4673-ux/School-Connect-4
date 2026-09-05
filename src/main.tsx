import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import * as Sentry from '@sentry/react';
import App from './App.tsx';
import {ErrorBoundary} from './components/layout/ErrorBoundary.tsx';
import {initAnalytics} from './lib/analytics';
import './index.css';

// Initialise product analytics (no-op unless VITE_ANALYTICS_KEY is configured).
initAnalytics();

// Initialise Sentry error tracking when a DSN is configured (public key, safe for
// the browser). Guarded so it's a no-op in local dev / without a DSN.
const sentryDsn = (import.meta.env.VITE_SENTRY_DSN as string | undefined)?.trim();
if (sentryDsn) {
  Sentry.init({
    dsn: sentryDsn,
    tracesSampleRate: 0.2,
    replaysSessionSampleRate: 0.1,
    replaysOnErrorSampleRate: 1.0,
  });
}

// NOTE: auth + app state live in `AppProvider` (src/context/AppContext.tsx), and the
// study-layer features in `StudyProvider` — both mounted inside <App/>. A second,
// parallel `AuthProvider` used to wrap this tree; it talked to Supabase directly,
// bypassed the data/auth services, and never fed `currentUser` to the app, so it
// was removed rather than left to drift.
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
);
