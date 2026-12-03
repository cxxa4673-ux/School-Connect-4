import { isAnalyticsConfigured, getAnalyticsProvider, getAnalyticsKey } from './config';
import { ANALYTICS_CONSENT_STORAGE_KEY } from '../constants/storageKeys';
import type { AnalyticsConsentState, AnalyticsEventName } from '../types/resilience';

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
    posthog?: {
      init?: (key: string, config?: Record<string, unknown>) => void;
      capture?: (event: string, props?: Record<string, unknown>) => void;
      register?: (props: Record<string, unknown>) => void;
      opt_out_capturing?: () => void;
      opt_in_capturing?: () => void;
    };
    plausible?: (event: string, opts?: { props?: Record<string, unknown> }) => void;
  }
}

let sdkBootstrapped = false;
let posthogInitialized = false;
let memoryDecision: 'granted' | 'denied' | null = null;
let listeningForStorage = false;
const pendingPosthogEvents: Array<[string, Record<string, unknown> | undefined]> = [];
export const ANALYTICS_CONSENT_CHANGED = 'sc:analytics-consent-changed';

export function getAnalyticsConsent(): AnalyticsConsentState {
  if (typeof window === 'undefined') return 'unset';
  if (memoryDecision) return memoryDecision;
  try {
    const storedDecision = window.localStorage.getItem(ANALYTICS_CONSENT_STORAGE_KEY);
    if (storedDecision === 'granted' || storedDecision === 'denied') return storedDecision;
  } catch {
    // Restricted iframe / storage disabled
  }
  return 'unset';
}

export function isConsentRequired(): boolean {
  const envOverride = String(import.meta.env.VITE_REQUIRE_ANALYTICS_CONSENT || '')
    .trim()
    .toLowerCase();
  // Performance telemetry can be enabled even without a product analytics
  // key, so an explicit opt-in requirement must still be honoured there.
  if (envOverride === 'true' || envOverride === '1') return true;
  if (envOverride === 'false' || envOverride === '0') return false;
  if (!isAnalyticsConfigured()) return false;

  // Fallback heuristic when region headers aren't forwarded to client JS:
  // default to opt-in for European browser timezones, opt-out elsewhere.
  try {
    const browserTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
    return browserTimezone.startsWith('Europe/');
  } catch {
    return false;
  }
}

/** Preference also applies to performance telemetry when no product SDK is configured. */
export function isOptionalTelemetryAllowed(): boolean {
  const consent = getAnalyticsConsent();
  return consent !== 'denied' && (!isConsentRequired() || consent === 'granted');
}

/** True while optional product analytics may be sent in this browser. */
export function isAnalyticsAllowed(): boolean {
  return isAnalyticsConfigured() && isOptionalTelemetryAllowed();
}

function initPosthogIfAllowed(): void {
  if (posthogInitialized || !isAnalyticsAllowed() || typeof window.posthog?.init !== 'function') return;
  window.posthog.init(getAnalyticsKey(), {
    api_host: 'https://app.posthog.com',
    // All captures go through trackEvent so a withdrawal stops new events.
    capture_pageview: false,
    capture_pageleave: false,
    autocapture: false,
    disable_session_recording: true,
    persistence: 'localStorage',
  });
  posthogInitialized = true;
  window.posthog.opt_in_capturing?.();
  for (const [name, props] of pendingPosthogEvents.splice(0)) {
    if (isAnalyticsAllowed()) window.posthog.capture?.(name, props);
  }
}

function applyConsent(): void {
  if (typeof window === 'undefined') return;
  const allowed = isAnalyticsAllowed();
  const provider = getAnalyticsProvider();
  const key = getAnalyticsKey();
  if (provider === 'ga4' && key) {
    (window as unknown as Record<string, unknown>)[`ga-disable-${key}`] = !allowed;
    window.gtag?.('consent', 'update', { analytics_storage: allowed ? 'granted' : 'denied' });
  }
  if (!allowed) {
    pendingPosthogEvents.length = 0;
    // Plausible queues calls before its script loads. Do not deliver queued
    // events after a visitor withdraws consent while the request is in flight.
    const plausibleQueue = (window.plausible as unknown as { q?: unknown[] } | undefined)?.q;
    if (Array.isArray(plausibleQueue)) plausibleQueue.length = 0;
    window.posthog?.opt_out_capturing?.();
  } else {
    initAnalytics();
    if (provider === 'posthog') {
      initPosthogIfAllowed();
      if (posthogInitialized) window.posthog?.opt_in_capturing?.();
    }
  }
  window.dispatchEvent(new Event(ANALYTICS_CONSENT_CHANGED));
}

function listenForConsentChanges(): void {
  if (typeof window === 'undefined' || listeningForStorage) return;
  listeningForStorage = true;
  window.addEventListener('storage', (event) => {
    if (event.key !== ANALYTICS_CONSENT_STORAGE_KEY && event.key !== null) return;
    memoryDecision = null;
    applyConsent();
  });
}

/** Save a device preference; false means it applies only to this open tab. */
export function setAnalyticsConsent(decision: 'granted' | 'denied'): boolean {
  if (typeof window === 'undefined') return false;
  listenForConsentChanges();
  let persisted = false;
  try {
    window.localStorage.setItem(ANALYTICS_CONSENT_STORAGE_KEY, decision);
    persisted = true;
  } catch {
    // Respect the choice in this tab even when private browsing blocks storage.
  }
  memoryDecision = persisted ? null : decision;
  applyConsent();
  return persisted;
}

// Loading PostHog's async array.js snippet instead of bundling `posthog-js`
// keeps ~45KB off the main student dashboard chunk on slow mobile networks.
export function initAnalytics(): void {
  listenForConsentChanges();
  if (sdkBootstrapped || typeof document === 'undefined' || !isAnalyticsAllowed()) return;

  const provider = getAnalyticsProvider();
  const publicProjectKey = getAnalyticsKey();
  if (!publicProjectKey) return;

  const browserWindow = window as unknown as Window & Record<string, unknown>;

  if (provider === 'ga4') {
    const scriptTag = document.createElement('script');
    scriptTag.async = true;
    scriptTag.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(publicProjectKey)}`;
    document.head.appendChild(scriptTag);
    browserWindow.dataLayer = browserWindow.dataLayer || [];
    browserWindow.gtag =
      browserWindow.gtag ||
      ((...args: unknown[]) => {
        browserWindow.dataLayer!.push(args);
      });
    browserWindow.gtag('js', new Date());
    (window as unknown as Record<string, unknown>)[`ga-disable-${publicProjectKey}`] = false;
    browserWindow.gtag('consent', 'update', { analytics_storage: 'granted' });
    browserWindow.gtag('config', publicProjectKey, { send_page_view: false });
  } else if (provider === 'posthog') {
    browserWindow.posthog = browserWindow.posthog || {
      capture: (eventName: string, eventProps?: Record<string, unknown>) => {
        if (isAnalyticsAllowed()) pendingPosthogEvents.push([eventName, eventProps]);
      },
    };
    const scriptTag = document.createElement('script');
    scriptTag.async = true;
    scriptTag.src = 'https://app.posthog.com/static/array.js';
    // Consent may have been withdrawn while the network request was in flight.
    scriptTag.onload = initPosthogIfAllowed;
    document.head.appendChild(scriptTag);
  } else if (provider === 'plausible') {
    const scriptTag = document.createElement('script');
    scriptTag.async = true;
    scriptTag.defer = true;
    // Manual mode prevents automatic pageviews after a later opt-out.
    scriptTag.src = 'https://plausible.io/js/script.manual.js';
    scriptTag.setAttribute('data-domain', publicProjectKey);
    document.head.appendChild(scriptTag);
    browserWindow.plausible = browserWindow.plausible || Object.assign(
      (...args: unknown[]) => { (browserWindow.plausible as unknown as { q: unknown[] }).q.push(args); },
      { q: [] as unknown[] },
    );
  }

  sdkBootstrapped = true;
}

export function trackEvent(eventName: AnalyticsEventName, eventProps?: Record<string, unknown>): void {
  if (!isAnalyticsAllowed() || typeof window === 'undefined') return;
  try {
    const provider = getAnalyticsProvider();
    if (provider === 'ga4' && typeof window.gtag === 'function') {
      window.gtag('event', eventName, eventProps || {});
    } else if (provider === 'posthog' && typeof window.posthog?.capture === 'function') {
      window.posthog.capture(eventName, eventProps);
    } else if (provider === 'plausible' && typeof window.plausible === 'function') {
      window.plausible(eventName, { props: eventProps || {} });
    }
  } catch {
    // Analytics failures shouldn't break UX
  }
}

export const trackPageView = (viewName: string): void => {
  trackEvent('page_view', { view: viewName });
};

export const trackAuthEvent = (action: 'login' | 'signup', authMethod?: string): void =>
  trackEvent(action === 'signup' ? 'auth_signup' : 'auth_login', authMethod ? { method: authMethod } : undefined);

export const trackCtaClick = (ctaId: string, section?: string): void =>
  trackEvent('cta_click', { ctaId, ...(section ? { section } : {}) });

export const trackFeatureUsage = (featureName: string, metadata?: Record<string, unknown>): void =>
  trackEvent('feature_used', { feature: featureName, ...metadata });
