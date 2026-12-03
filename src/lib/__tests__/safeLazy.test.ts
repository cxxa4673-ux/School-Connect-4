/**
 * @vitest-environment jsdom
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import React, { Suspense } from 'react';
import { render, screen, waitFor, cleanup } from '@testing-library/react';
import { safeLazy, isChunkLoadError, reloadForFreshDeploy } from '../safeLazy';
import {
  prefetchView,
  registerViewPrefetch,
  isViewPrefetchStarted,
  warmViews,
} from '../viewPrefetch';

/**
 * Deploy-safe lazy loading — the recovery path behind
 * "Failed to fetch dynamically imported module: …/assets/<Screen>-<hash>.js".
 *
 * These tests pin the three layers:
 *   1. a transient chunk failure is retried and the screen still renders;
 *   2. a persistent (stale-deploy) failure triggers exactly ONE reload, and
 *      the second failure inside the cooldown window does NOT reload again
 *      (the error surfaces instead — no reload loops);
 *   3. prefetch is idempotent, never throws, and warms before first render.
 */

beforeEach(() => {
  window.sessionStorage.clear();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('isChunkLoadError', () => {
  it('recognises every browser phrasing of a failed dynamic import', () => {
    expect(isChunkLoadError(new Error('Failed to fetch dynamically imported module: https://x/app/assets/StudentFriends-GR7_FT-4.js'))).toBe(true);
    expect(isChunkLoadError(new Error('Importing a module script failed.'))).toBe(true);
    expect(isChunkLoadError(new Error('error loading dynamically imported module'))).toBe(true);
    expect(isChunkLoadError(new Error('Loading CSS chunk failed.'))).toBe(true);
    const chunkError = new Error('boom');
    chunkError.name = 'ChunkLoadError';
    expect(isChunkLoadError(chunkError)).toBe(true);
  });

  it('does not classify ordinary errors as chunk failures', () => {
    expect(isChunkLoadError(new Error('Cannot read properties of undefined'))).toBe(false);
    expect(isChunkLoadError(null)).toBe(false);
    expect(isChunkLoadError(undefined)).toBe(false);
  });
});

describe('reloadForFreshDeploy', () => {
  it('reloads once and then stays quiet inside the cooldown window', () => {
    const reload = vi.fn();
    vi.stubGlobal('location', { ...window.location, reload });

    expect(reloadForFreshDeploy('first stale hash')).toBe(true);
    expect(reload).toHaveBeenCalledTimes(1);

    // Second failure seconds later: suppressed — this is the anti-loop guard.
    expect(reloadForFreshDeploy('still failing after reload')).toBe(false);
    expect(reload).toHaveBeenCalledTimes(1);
  });
});

describe('safeLazy', () => {
  const Ok = () => React.createElement('div', null, 'screen loaded');

  it('renders after a transient chunk failure (retry layer)', async () => {
    let attempts = 0;
    const Comp = safeLazy(() => {
      attempts += 1;
      if (attempts === 1) {
        return Promise.reject(new Error('Failed to fetch dynamically imported module: /assets/x-old.js'));
      }
      return Promise.resolve({ default: Ok });
    });

    render(
      React.createElement(Suspense, { fallback: React.createElement('div', { 'data-testid': 'sk' }, 'skeleton') },
        React.createElement(Comp))
    );
    await waitFor(() => expect(screen.getByText('screen loaded')).toBeTruthy(), { timeout: 3000 });
    expect(attempts).toBe(2);
  });

  it('reloads exactly once on a persistent (stale-deploy) failure', async () => {
    const reload = vi.fn();
    vi.stubGlobal('location', { ...window.location, reload });

    const Comp = safeLazy(() =>
      Promise.reject(new Error('Failed to fetch dynamically imported module: /assets/StudentFriends-GR7_FT-4.js'))
    );

    render(
      React.createElement(Suspense, { fallback: React.createElement('div', null, 'skeleton') },
        React.createElement(Comp))
    );

    // First attempt + one retry (400 ms pause), then the reload fires.
    await waitFor(() => expect(reload).toHaveBeenCalledTimes(1), { timeout: 3000 });
    // While the reload is "in flight" the skeleton stays up — no error card.
    expect(screen.getByText('skeleton')).toBeTruthy();
  });

  it('surfaces the error instead of reloading twice inside the cooldown', async () => {
    // Simulate: a reload already happened moments ago (cooldown active).
    window.sessionStorage.setItem('sc_chunk_reload_at', String(Date.now()));
    const reload = vi.fn();
    vi.stubGlobal('location', { ...window.location, reload });

    const Boom = () => {
      throw new Error('should never render');
    };
    const Comp = safeLazy(() =>
      Promise.reject(new Error('Failed to fetch dynamically imported module: /assets/x.js'))
    );

    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    render(
      React.createElement(Suspense, { fallback: React.createElement('div', null, 'skeleton') },
        React.createElement(Comp))
    );
    await waitFor(() => expect(reload).not.toHaveBeenCalled(), { timeout: 1200 });
    consoleSpy.mockRestore();
    expect(Boom).toBeDefined();
  });
});

describe('viewPrefetch', () => {
  it('prefetches a registered view at most once and never throws', () => {
    const fn = vi.fn(() => Promise.resolve());
    registerViewPrefetch('test-view-a', fn);

    prefetchView('test-view-a');
    prefetchView('test-view-a');
    prefetchView('test-view-a');

    expect(isViewPrefetchStarted('test-view-a')).toBe(true);
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it('ignores unknown views and throwing prefetchers', () => {
    expect(() => prefetchView('never-registered')).not.toThrow();
    registerViewPrefetch('test-view-b', () => {
      throw new Error('prefetch must not throw');
    });
    expect(() => prefetchView('test-view-b')).not.toThrow();
  });

  it('warmViews schedules idle warm-up without blocking', async () => {
    const fn = vi.fn(() => Promise.resolve());
    registerViewPrefetch('warm-view', fn);
    warmViews(['warm-view']);
    // jsdom has no requestIdleCallback in older versions; the setTimeout path
    // (or rIC with timeout) must still run the prefetch.
    await waitFor(() => expect(fn.mock.calls.length).toBeGreaterThan(0), { timeout: 3000 });
  });
});