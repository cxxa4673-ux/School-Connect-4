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
    };
    plausible?: (event: string, opts?: { props?: Record<string, unknown> }) => void;
  }
}

let sdkBootstrapped = false;

export function getAnalyticsConsent(): AnalyticsConsentState {
  if (typeof window === 'undefined') return 'unset';
  try {
    const storedDecision = window.localStorage.getItem(ANALYTICS_CONSENT_STORAGE_KEY);
    if (storedDecision === 'granted' || storedDecision === 'denied') return storedDecision;
  } catch {
    // Restricted iframe / storage disabled
  }
  return 'unset';
}

export function isConsentRequired(): boolean {
  if (!isAnalyticsConfigured()) return false;
  const envOverride = String(import.meta.env.VITE_REQUIRE_ANALYTICS_CONSENT || '')
    .trim()
    .toLowerCase();
  if (envOverride === 'true' || envOverride === '1') return true;
  if (envOverride === 'false' || envOverride === '0') return false;

  // Fallback heuristic when region headers aren't forwarded to client JS:
  // default to opt-in for European browser timezones, opt-out elsewhere.
  try {
    const browserTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
    return browserTimezone.startsWith('Europe/');
  } catch {
    return false;
  }
}

export function setAnalyticsConsent(decision: 'granted' | 'denied'): void {
  try {
    window.localStorage.setItem(ANALYTICS_CONSENT_STORAGE_KEY, decision);
  } catch {
    // Ignore storage write failure
  }
  if (decision === 'granted') {
    initAnalytics();
  } else {
    window.posthog?.opt_out_capturing?.();
  }
}

function isTrackingAllowed(): boolean {
  if (!isAnalyticsConfigured()) return false;
  const consent = getAnalyticsConsent();
  if (consent === 'denied') return false;
  if (isConsentRequired() && consent !== 'granted') return false;
  return true;
}

// Loading PostHog's async array.js snippet instead of bundling `posthog-js`
// keeps ~45KB off the main student dashboard chunk on slow mobile networks.
export function initAnalytics(): void {
  if (sdkBootstrapped || typeof document === 'undefined' || !isTrackingAllowed()) return;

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
    browserWindow.gtag('config', publicProjectKey);
  } else if (provider === 'posthog') {
    const pendingEventsQueue: Array<[string, Record<string, unknown> | undefined]> = [];
    browserWindow.posthog = browserWindow.posthog || {
      capture: (eventName: string, eventProps?: Record<string, unknown>) => {
        pendingEventsQueue.push([eventName, eventProps]);
      },
    };
    const scriptTag = document.createElement('script');
    scriptTag.async = true;
    scriptTag.src = 'https://app.posthog.com/static/array.js';
    scriptTag.onload = () => {
      if (typeof window.posthog?.init !== 'function') return;
      window.posthog.init(publicProjectKey, {
        api_host: 'https://app.posthog.com',
        capture_pageview: true,
        persistence: 'localStorage',
      });
      for (const [eventName, eventProps] of pendingEventsQueue.splice(0)) {
        window.posthog?.capture?.(eventName, eventProps);
      }
    };
    document.head.appendChild(scriptTag);
  } else if (provider === 'plausible') {
    const scriptTag = document.createElement('script');
    scriptTag.async = true;
    scriptTag.defer = true;
    scriptTag.src = 'https://plausible.io/js/script.js';
    document.head.appendChild(scriptTag);
    browserWindow.plausible = browserWindow.plausible || (() => {});
  }

  sdkBootstrapped = true;
}

export function trackEvent(eventName: AnalyticsEventName, eventProps?: Record<string, unknown>): void {
  if (!isTrackingAllowed() || typeof window === 'undefined') return;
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
  // FIXME: PostHog `capture_pageview: true` also fires once on initial hard
  // load; deduplicate initial virtual `page_view` if funnel counts double-count `/`.
  trackEvent('page_view', { view: viewName });
};

export const trackAuthEvent = (action: 'login' | 'signup', authMethod?: string): void =>
  trackEvent(action === 'signup' ? 'auth_signup' : 'auth_login', authMethod ? { method: authMethod } : undefined);

export const trackCtaClick = (ctaId: string, section?: string): void =>
  trackEvent('cta_click', { ctaId, ...(section ? { section } : {}) });

export const trackFeatureUsage = (featureName: string, metadata?: Record<string, unknown>): void =>
  trackEvent('feature_used', { feature: featureName, ...metadata });
