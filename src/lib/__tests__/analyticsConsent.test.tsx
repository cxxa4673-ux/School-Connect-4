/** @vitest-environment jsdom */
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';

const cfg = vi.hoisted(() => ({ provider: 'posthog', key: 'test-key' }));
vi.mock('../config', () => ({
  isAnalyticsConfigured: () => Boolean(cfg.key),
  getAnalyticsKey: () => cfg.key,
  getAnalyticsProvider: () => cfg.provider,
}));

beforeEach(() => {
  vi.resetModules();
  localStorage.clear();
  cfg.provider = 'posthog';
  cfg.key = 'test-key';
  vi.stubEnv('VITE_REQUIRE_ANALYTICS_CONSENT', 'true');
});
afterEach(() => {
  cleanup();
  document.querySelectorAll('script').forEach(node => node.remove());
  delete window.posthog;
  delete window.gtag;
  delete window.dataLayer;
  delete window.plausible;
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe('analytics consent', () => {
  it('blocks provider and optional telemetry until consent, and supports withdrawal and re-allowing', async () => {
    const a = await import('../analytics');
    a.initAnalytics();
    expect(document.querySelector('script')).toBeNull();
    expect(a.isOptionalTelemetryAllowed()).toBe(false);
    expect(a.setAnalyticsConsent('granted')).toBe(true);
    const script = document.querySelector('script')!;
    expect(script.src).toContain('posthog');
    a.trackEvent('feature_used', { feature: 'before-load' });
    const init = vi.fn(), capture = vi.fn(), out = vi.fn(), into = vi.fn();
    window.posthog = { init, capture, opt_out_capturing: out, opt_in_capturing: into };
    a.setAnalyticsConsent('denied');
    script.dispatchEvent(new Event('load'));
    expect(init).not.toHaveBeenCalled();
    expect(capture).not.toHaveBeenCalled();
    expect(a.isOptionalTelemetryAllowed()).toBe(false);
    a.setAnalyticsConsent('granted');
    expect(init).toHaveBeenCalledOnce();
    expect(init.mock.calls[0][1]).toMatchObject({ autocapture: false, capture_pageview: false, disable_session_recording: true });
    expect(capture).not.toHaveBeenCalled();
    a.trackEvent('feature_used', { feature: 'allowed' });
    expect(capture).toHaveBeenCalledTimes(1);
    a.setAnalyticsConsent('denied');
    a.trackEvent('feature_used', { feature: 'not allowed' });
    expect(capture).toHaveBeenCalledTimes(1);
    expect(out).toHaveBeenCalled();
    a.setAnalyticsConsent('granted');
    a.trackEvent('feature_used', { feature: 'allowed again' });
    expect(capture).toHaveBeenCalledTimes(2);
    expect(into).toHaveBeenCalled();
    expect(document.querySelectorAll('script')).toHaveLength(1);
  });

  it('updates GA and stops event capture after a cross-tab withdrawal', async () => {
    cfg.provider = 'ga4';
    const a = await import('../analytics');
    a.setAnalyticsConsent('granted');
    const gtag = vi.fn();
    window.gtag = gtag;
    a.trackEvent('feature_used');
    expect(gtag).toHaveBeenCalledWith('event', 'feature_used', {});
    localStorage.setItem('sc_analytics_consent_v1', 'denied');
    window.dispatchEvent(new StorageEvent('storage', { key: 'sc_analytics_consent_v1', newValue: 'denied' }));
    expect((window as unknown as Record<string, unknown>)['ga-disable-test-key']).toBe(true);
    expect(gtag).toHaveBeenCalledWith('consent', 'update', { analytics_storage: 'denied' });
    gtag.mockClear();
    a.trackEvent('feature_used');
    expect(gtag).not.toHaveBeenCalled();
  });

  it('clears events queued for the manual Plausible script when consent is withdrawn', async () => {
    cfg.provider = 'plausible';
    const a = await import('../analytics');
    a.setAnalyticsConsent('granted');
    a.trackEvent('feature_used');
    const queue = (window.plausible as unknown as { q: unknown[] }).q;
    expect(queue).toHaveLength(1);
    expect(document.querySelector('script')?.src).toContain('script.manual.js');
    a.setAnalyticsConsent('denied');
    expect(queue).toHaveLength(0);
  });

  it('honours explicit consent requirements for performance telemetry even without a product analytics key', async () => {
    cfg.key = '';
    const a = await import('../analytics');
    expect(a.isConsentRequired()).toBe(true);
    expect(a.isOptionalTelemetryAllowed()).toBe(false);
    a.setAnalyticsConsent('granted');
    expect(a.isOptionalTelemetryAllowed()).toBe(true);
    expect(a.isAnalyticsAllowed()).toBe(false);
  });

  it('keeps a denied preference effective in memory if browser storage is blocked', async () => {
    const a = await import('../analytics');
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('blocked'); });
    expect(a.setAnalyticsConsent('denied')).toBe(false);
    expect(a.getAnalyticsConsent()).toBe('denied');
    expect(a.isOptionalTelemetryAllowed()).toBe(false);
    a.initAnalytics();
    expect(document.querySelector('script')).toBeNull();
  });

  it('shows a banner and allows the privacy preference to be changed later', async () => {
    const { AnalyticsConsentBanner } = await import('../../shared/components/AnalyticsConsentBanner');
    const { AnalyticsPreferences } = await import('../../shared/components/AnalyticsPreferences');
    render(<><AnalyticsConsentBanner /><AnalyticsPreferences lang="en" /></>);
    expect(screen.getByRole('complementary', { name: 'Privacy preference' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Decline' }));
    expect(screen.queryByRole('complementary', { name: 'Privacy preference' })).toBeNull();
    expect(screen.getByText('Analytics declined.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Allow analytics' }));
    expect(screen.getByText('Analytics allowed.')).toBeTruthy();
    expect(localStorage.getItem('sc_analytics_consent_v1')).toBe('granted');
    act(() => { localStorage.setItem('sc_analytics_consent_v1', 'denied'); window.dispatchEvent(new StorageEvent('storage', { key: 'sc_analytics_consent_v1' })); });
    expect(screen.getByText('Analytics declined.')).toBeTruthy();
  });
});
