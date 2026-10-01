/** @vitest-environment jsdom */
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  isBrowserOnline,
  isNetworkFailure,
  subscribeToBrowserNetwork,
} from '../networkStatus';

afterEach(() => {
  vi.restoreAllMocks();
  Object.defineProperty(window.navigator, 'onLine', { configurable: true, value: true });
});

describe('browser network status', () => {
  it('treats navigator.onLine=false as offline', () => {
    Object.defineProperty(window.navigator, 'onLine', { configurable: true, value: false });
    expect(isBrowserOnline()).toBe(false);
  });

  it('reports online/offline transitions and removes both listeners', () => {
    const listener = vi.fn();
    const unsubscribe = subscribeToBrowserNetwork(listener);

    window.dispatchEvent(new Event('offline'));
    window.dispatchEvent(new Event('online'));
    expect(listener.mock.calls).toEqual([[false], [true]]);

    unsubscribe();
    window.dispatchEvent(new Event('offline'));
    expect(listener).toHaveBeenCalledTimes(2);
  });
});

describe('network failure classification', () => {
  it.each([
    new TypeError('Failed to fetch'),
    { message: 'TypeError: Failed to fetch (https://project.supabase.co)' },
    { name: 'AbortError', message: 'The operation was aborted' },
    'net::ERR_INTERNET_DISCONNECTED',
    { details: 'getaddrinfo ENOTFOUND project.supabase.co' },
  ])('recognises transport failure %#', (error) => {
    expect(isNetworkFailure(error)).toBe(true);
  });

  it.each([
    { code: '42501', message: 'new row violates row-level security policy' },
    { code: 'PGRST205', message: "Could not find the table 'public.chat_channels'" },
    { message: 'permission denied for table profiles' },
  ])('does not hide actionable backend error %#', (error) => {
    expect(isNetworkFailure(error)).toBe(false);
  });
});
