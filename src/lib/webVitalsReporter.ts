import { getAnalyticsConsent, isConsentRequired } from './analytics';

const VITALS_ENDPOINT = '/api/telemetry/vitals';

function emitVital(name: 'CLS' | 'FCP' | 'INP' | 'LCP' | 'TTFB', value: number): void {
  if (!Number.isFinite(value) || value < 0) return;
  if (isConsentRequired() && getAnalyticsConsent() !== 'granted') return;
  if (getAnalyticsConsent() === 'denied') return;

  const payload = JSON.stringify({
    name,
    value: Math.round(value * 100) / 100,
    route: typeof window !== 'undefined' ? window.location.pathname.slice(0, 100) : '/',
  });

  try {
    if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
      const blob = new Blob([payload], { type: 'application/json' });
      navigator.sendBeacon(VITALS_ENDPOINT, blob);
      return;
    }
    void fetch(VITALS_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: payload,
      keepalive: true,
    }).catch(() => {});
  } catch {
    // Telemetry is strictly non-blocking
  }
}

/**
 * Lightweight zero-dependency Core Web Vitals observer (TTFB, FCP, LCP, CLS).
 * Installed post-load so zero bytes compete with first contentful paint.
 */
export function startWebVitalsReporting(): void {
  if (typeof window === 'undefined' || typeof PerformanceObserver === 'undefined') return;

  try {
    const navEntries = performance.getEntriesByType?.('navigation') as PerformanceNavigationTiming[] | undefined;
    const nav = navEntries?.[0];
    if (nav && nav.responseStart > 0) {
      emitVital('TTFB', nav.responseStart);
    }
  } catch {
    // Ignore unsupported navigation timing
  }

  try {
    const paintObserver = new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        if (entry.name === 'first-contentful-paint') {
          emitVital('FCP', entry.startTime);
          paintObserver.disconnect();
        }
      }
    });
    paintObserver.observe({ type: 'paint', buffered: true });
  } catch {
    // Paint observer unsupported
  }

  try {
    let latestLcp = 0;
    const lcpObserver = new PerformanceObserver((list) => {
      const entries = list.getEntries();
      const last = entries[entries.length - 1];
      if (last) latestLcp = last.startTime;
    });
    lcpObserver.observe({ type: 'largest-contentful-paint', buffered: true });

    let clsTotal = 0;
    const clsObserver = new PerformanceObserver((list) => {
      for (const entry of list.getEntries() as Array<PerformanceEntry & { hadRecentInput?: boolean; value?: number }>) {
        if (!entry.hadRecentInput && typeof entry.value === 'number') {
          clsTotal += entry.value;
        }
      }
    });
    clsObserver.observe({ type: 'layout-shift', buffered: true });

    const flushPageHide = () => {
      if (latestLcp > 0) emitVital('LCP', latestLcp);
      emitVital('CLS', clsTotal);
      lcpObserver.disconnect();
      clsObserver.disconnect();
    };
    window.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') flushPageHide();
    }, { once: true });
  } catch {
    // Observer unsupported in test/older browsers
  }
}
