import { beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({
  online: true,
  from: vi.fn(),
  getSession: vi.fn(async () => ({ data: { session: {} } })),
}));

vi.mock('../config', () => ({ getStorageMode: () => 'supabase' }));
vi.mock('../networkStatus', () => ({
  isBrowserOnline: () => state.online,
  isNetworkFailure: (error: unknown) =>
    /failed to fetch|network|abort/i.test(
      typeof error === 'string'
        ? error
        : String((error as { message?: unknown; name?: unknown } | null)?.message || (error as { name?: unknown } | null)?.name || '')
    ),
}));
vi.mock('../supabase', () => ({
  getSupabase: () => ({
    from: state.from,
    auth: { getSession: state.getSession },
  }),
}));

import {
  __resetChatReadNetworkStateForTests,
  fetchCollection,
  fetchMyChannels,
  upsertCollectionResult,
} from '../../services/dataService';

function failedFetchBuilder() {
  const response = {
    data: null,
    error: { message: 'TypeError: Failed to fetch (https://project.supabase.co)' },
  };
  const builder: Record<string, any> = {};
  for (const method of ['select', 'order', 'limit', 'eq']) {
    builder[method] = vi.fn(() => builder);
  }
  builder.abortSignal = vi.fn(() => builder);
  // Supabase query builders are awaitable.
  builder.then = (resolve: (value: unknown) => unknown, reject: (reason: unknown) => unknown) =>
    Promise.resolve(response).then(resolve, reject);
  return builder;
}

beforeEach(() => {
  state.online = true;
  state.from.mockReset();
  state.getSession.mockClear();
  state.from.mockImplementation(() => failedFetchBuilder());
  __resetChatReadNetworkStateForTests();
});

describe('offline Supabase transport', () => {
  it('does not start REST reads or auth/write requests while the browser is offline', async () => {
    state.online = false;

    await expect(fetchMyChannels()).resolves.toEqual([]);
    await expect(fetchCollection('tests')).resolves.toEqual([]);
    await expect(
      upsertCollectionResult('chatMessages', [{ id: 'm1', text: 'cached locally' }])
    ).resolves.toMatchObject({ ok: false, skipped: true });

    expect(state.from).not.toHaveBeenCalled();
    expect(state.getSession).not.toHaveBeenCalled();
  });

  it('backs off repeated failed channel polls and retries immediately after reconnect', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

    await fetchMyChannels();
    await fetchMyChannels();
    expect(state.from).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalledTimes(1);

    // Observing an offline state arms the reconnect reset. The first online
    // call must not wait for the old circuit breaker's remaining delay.
    state.online = false;
    await fetchMyChannels();
    state.online = true;
    await fetchMyChannels();

    expect(state.from).toHaveBeenCalledTimes(2);
    // Same transport error remains throttled instead of flooding DevTools.
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });
});
