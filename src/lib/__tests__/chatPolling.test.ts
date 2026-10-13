import { describe, expect, it } from 'vitest';
import { chatPollIntervalMs, chatRealtimeHealth } from '../chatPolling';

describe('chat Realtime fallback', () => {
  it('calls chat live only when both subscriptions are live', () => {
    expect(chatRealtimeHealth('live', 'live')).toBe('live');
    expect(chatRealtimeHealth('live', 'connecting')).toBe('connecting');
    expect(chatRealtimeHealth('offline', 'live')).toBe('offline');
    expect(chatRealtimeHealth('live', 'offline')).toBe('offline');
  });

  it('slows healthy streams but keeps the original disconnected-socket fallback', () => {
    expect(chatPollIntervalMs('messages', 'live')).toBe(30_000);
    expect(chatPollIntervalMs('channels', 'live')).toBe(120_000);
    for (const status of ['connecting', 'offline'] as const) {
      expect(chatPollIntervalMs('messages', status)).toBe(5_000);
      expect(chatPollIntervalMs('channels', status)).toBe(20_000);
    }
  });
});
