import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => {
  const unsubscribe = vi.fn();
  let authCallback: ((event: string, session: unknown) => unknown) | null = null;
  const client = {
    auth: {
      onAuthStateChange: vi.fn((cb: (event: string, session: unknown) => unknown) => {
        authCallback = cb;
        return { data: { subscription: { unsubscribe } } };
      }),
    },
  };
  return {
    client,
    unsubscribe,
    callback: () => authCallback,
    resetCallback: () => { authCallback = null; },
  };
});

vi.mock('@supabase/supabase-js', () => ({
  createClient: vi.fn(() => mocks.client),
}));

vi.mock('../config', () => ({
  getSupabaseUrl: () => 'https://example.supabase.co',
  getSupabaseAnonKey: () => 'public-anon-key',
}));

vi.mock('../networkStatus', () => ({ isBrowserOnline: () => true }));

import { subscribeAuth } from '../supabase';

describe('subscribeAuth', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    mocks.unsubscribe.mockClear();
    mocks.client.auth.onAuthStateChange.mockClear();
    mocks.resetCallback();
  });

  it('returns from the auth-js callback before running async session hydration', async () => {
    let finishHydration!: () => void;
    const hydration = new Promise<void>((resolve) => { finishHydration = resolve; });
    const onSession = vi.fn(async () => hydration);

    const unsubscribe = subscribeAuth(onSession);
    const callback = mocks.callback();
    expect(callback).toBeTypeOf('function');

    // auth-js must get an immediate return. If this value is a Promise, auth-js
    // can keep its internal lock while AppContext calls Supabase again and login
    // deadlocks.
    expect(callback!('SIGNED_IN', { user: { id: 'user-1' } })).toBeUndefined();
    expect(onSession).not.toHaveBeenCalled();

    await vi.runOnlyPendingTimersAsync();
    expect(onSession).toHaveBeenCalledWith(
      { user: { id: 'user-1' } },
      'SIGNED_IN'
    );

    finishHydration();
    await hydration;
    unsubscribe();
    expect(mocks.unsubscribe).toHaveBeenCalledTimes(1);
  });

  it('does not deliver a queued event after unsubscribe', async () => {
    const onSession = vi.fn();
    const unsubscribe = subscribeAuth(onSession);
    const callback = mocks.callback();

    callback!('SIGNED_OUT', null);
    unsubscribe();
    await vi.runOnlyPendingTimersAsync();

    expect(onSession).not.toHaveBeenCalled();
    expect(mocks.unsubscribe).toHaveBeenCalledTimes(1);
  });
});
