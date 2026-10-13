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

function fetchBuilder(response: { data: Record<string, unknown>[] | null; error: { message: string } | null }) {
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

function failedFetchBuilder() {
  return fetchBuilder({ data: null, error: { message: 'TypeError: Failed to fetch (https://project.supabase.co)' } });
}

beforeEach(() => {
  state.online = true;
  state.from.mockReset();
  state.getSession.mockClear();
  state.from.mockImplementation(() => failedFetchBuilder());
  __resetChatReadNetworkStateForTests();
});

describe('offline Supabase transport', () => {
  it('selects only list/hydration fields, retaining membership, pinned state and unread data', async () => {
    const builder = fetchBuilder({
      data: [{
        id: 'thread', type: 'peer_student', title: 'Friend', subtitle: 'Study chat',
        participant_ids: ['me', 'peer'], last_message: 'hello',
        last_message_time: '2026-09-15T09:10:00Z', unread_count: 2,
        is_pinned: true, institution_id: 'school-1', last_read_at: '2026-09-15T09:00:00Z',
      }],
      error: null,
    });
    state.from.mockReturnValue(builder);
    const [channel] = await fetchMyChannels();

    expect(state.from).toHaveBeenCalledWith('chat_channels');
    const columns = (builder.select as ReturnType<typeof vi.fn>).mock.calls[0][0].split(',');
    expect(columns).toEqual(expect.arrayContaining([
      'id', 'type', 'title', 'subtitle', 'participant_ids', 'moderator_id',
      'last_message', 'last_message_time', 'unread_count', 'last_read_at',
      'is_pinned', 'institution_id', 'class_id', 'linked_group_id',
    ]));
    expect(columns).not.toContain('*');
    expect(columns).not.toEqual(expect.arrayContaining(['created_at', 'is_online', 'batch_id']));
    expect(builder.limit).toHaveBeenCalledWith(500); // do not hide older threads
    expect(channel).toMatchObject({
      id: 'thread', participantIds: ['me', 'peer'], isPinned: true,
      unreadCount: 2, institutionId: 'school-1', lastReadAt: '2026-09-15T09:00:00Z',
    });
    expect(channel.lastMessageTime).not.toContain('2026-09-15T');
  });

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

  it('caps repeated transport failures at a five-minute delay', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    let now = 1_000_000;
    const clock = vi.spyOn(Date, 'now').mockImplementation(() => now);
    try {
      for (let failure = 1; failure <= 7; failure++) {
        await fetchMyChannels();
        const delay = Math.min(300_000, 5_000 * 2 ** (failure - 1));
        now += delay - 1;
        await fetchMyChannels();
        expect(state.from).toHaveBeenCalledTimes(failure);
        now += 1;
      }
      await fetchMyChannels();
      expect(state.from).toHaveBeenCalledTimes(8);
    } finally {
      clock.mockRestore();
      warn.mockRestore();
    }
  });
});
