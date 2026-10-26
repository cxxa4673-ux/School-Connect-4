import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * The chat subscription is torn down and rebuilt every time `isAuthenticated`
 * flips during the auth bootstrap. Unsubscribing used to call
 * `removeChannel()` immediately, which for a channel that had not finished its
 * handshake produced, in the browser:
 *
 *   WebSocket is closed before the connection is established
 *
 * — three times on a single page load, with nothing delivered. The teardown now
 * waits for the socket to settle first.
 */
const fake = vi.hoisted(() => ({
  removed: [] as string[],
  channels: [] as Array<{ topic: string; statusCb: ((s: string) => void) | null; removed: boolean }>,
  removeAllChannels: vi.fn(async () => {}),
}));

vi.mock('../../lib/config', () => ({
  getSupabaseUrl: () => 'https://example.supabase.co',
  getSupabaseAnonKey: () => 'anon-key',
}));

vi.mock('@supabase/supabase-js', () => ({
  createClient: () => {
    const client = {
      channel: (topic: string) => {
        const entry = { topic, statusCb: null as ((s: string) => void) | null, removed: false };
        fake.channels.push(entry);
        const channel = {
          topic,
          on() {
            return channel;
          },
          subscribe(cb?: (s: string) => void) {
            entry.statusCb = cb ?? null;
            return channel;
          },
        };
        return channel;
      },
      removeChannel: async (channel: unknown) => {
        const entry = fake.channels.find((c) => !c.removed && c.topic && channel);
        if (entry) entry.removed = true;
        fake.removed.push(String((channel as { topic?: string })?.topic || 'unknown'));
        return 'ok';
      },
      removeAllChannels: fake.removeAllChannels,
      auth: { onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }) },
    };
    return client;
  },
}));

import { subscribeToChatMessages } from '../supabase';

beforeEach(() => {
  fake.removed.length = 0;
  fake.channels.length = 0;
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('realtime teardown', () => {
  it('does not hang up a socket that is still connecting', () => {
    const unsubscribe = subscribeToChatMessages(() => {});
    const channel = fake.channels[0];

    // The auth bootstrap flips before the socket ever subscribes.
    unsubscribe();
    expect(fake.removed).toEqual([]);

    // It finally joins — NOW it can be closed without interrupting anything.
    channel.statusCb?.('SUBSCRIBED');
    vi.advanceTimersByTime(1_000);
    expect(fake.removed).toEqual(['chat_messages_changes']);
  });

  it('closes immediately when the socket has already settled', () => {
    const unsubscribe = subscribeToChatMessages(() => {});
    fake.channels[0].statusCb?.('SUBSCRIBED');

    unsubscribe();
    vi.advanceTimersByTime(1_000);

    expect(fake.removed).toEqual(['chat_messages_changes']);
  });

  it('gives up on a socket that never connects, so it cannot leak', () => {
    const unsubscribe = subscribeToChatMessages(() => {});
    unsubscribe();

    // Nothing ever reports a status; the deadline still fires.
    vi.advanceTimersByTime(10_000);
    expect(fake.removed).toEqual(['chat_messages_changes']);
  });
});
