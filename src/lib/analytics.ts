/**
 * Lightweight analytics wrapper (GA4 / PostHog / Plausible).
 *
 * Only does anything when a browser-safe VITE_ANALYTICS_KEY is configured (see
 * `isAnalyticsConfigured`). When the key is empty (the default) it is a hard
 * no-op, so demo/local mode never leaks anything.
 *
 * Security: only the public `VITE_ANALYTICS_KEY` is used here (client-side).
 * Any server-side key (`ANALYTICS_SERVER_KEY`) is for the server only.
 */

import { isAnalyticsConfigured, getAnalyticsProvider, getAnalyticsKey } from './config';

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
    posthog?: { init?: (...args: unknown[]) => void; capture?: (...args: unknown[]) => void; register?: (...args: unknown[]) => void };
    plausible?: (event: string, opts?: { props?: Record<string, unknown> }) => void;
  }
}

let initialized = false;

/** Inject the provider SDK once, on first app mount. */
export function initAnalytics(): void {
  if (initialized) return;
  if (!isAnalyticsConfigured()) return;
  const provider = getAnalyticsProvider();
  const key = getAnalyticsKey();
  if (!key) return;

  const w = window as any;

  if (provider === 'ga4') {
    const s = document.createElement('script');
    s.async = true;
    s.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(key)}`;
    document.head.appendChild(s);
    w.dataLayer = w.dataLayer || [];
    w.gtag = w.gtag || function () { w.dataLayer.push(arguments); };
    w.gtag('js', new Date());
    w.gtag('config', key);
  } else if (provider === 'posthog') {
    const s = document.createElement('script');
    s.async = true;
    s.src = 'https://app.posthog.com/static/array.js';
    document.head.appendChild(s);
    w.posthog = w.posthog || { capture: () => {} };
    if (typeof w.posthog.init === 'function') {
      w.posthog.init(key, { api_host: 'https://app.posthog.com' });
    }
  } else if (provider === 'plausible') {
    const s = document.createElement('script');
    s.async = true;
    s.defer = true;
    s.src = 'https://plausible.io/js/script.js';
    document.head.appendChild(s);
    w.plausible = w.plausible || function () {};
  }

  initialized = true;
}

/** Fire a key product event (e.g. login, test_submit, marketplace_purchase). */
export function trackEvent(event: string, params?: Record<string, unknown>): void {
  if (!isAnalyticsConfigured()) return;
  const provider = getAnalyticsProvider();
  const w = window as any;
  if (provider === 'ga4' && typeof w.gtag === 'function') {
    w.gtag('event', event, params || {});
  } else if (provider === 'posthog' && typeof w.posthog?.capture === 'function') {
    w.posthog.capture(event, params || {});
  } else if (provider === 'plausible' && typeof w.plausible === 'function') {
    w.plausible(event, { props: params || {} });
  }
}
