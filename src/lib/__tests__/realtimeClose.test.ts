import { describe, expect, it } from 'vitest';
import {
  REALTIME_CLOSE_MAX_WAIT_MS,
  REALTIME_CLOSE_RETRY_MS,
  planChannelClose,
} from '../realtimeClose';

/**
 * `WebSocket is closed before the connection is established` is the browser
 * reporting that the app hung up during the opening handshake. Every
 * `removeChannel()` on a channel that has not reached SUBSCRIBED does that, and
 * the chat subscriptions sit behind `isAuthenticated`, which flips during the
 * auth bootstrap. The rule below is what stops it: wait for the socket to
 * settle, but never wait for ever.
 */
describe('planChannelClose', () => {
  it('waits while the socket is still joining', () => {
    expect(planChannelClose(null, 0)).toEqual({ action: 'wait', delayMs: REALTIME_CLOSE_RETRY_MS });
    expect(planChannelClose('joining', 400)).toEqual({ action: 'wait', delayMs: REALTIME_CLOSE_RETRY_MS });
  });

  it('removes a channel that has settled', () => {
    for (const status of ['SUBSCRIBED', 'CHANNEL_ERROR', 'TIMED_OUT', 'CLOSED']) {
      expect(planChannelClose(status, 0)).toEqual({ action: 'remove', reason: 'settled' });
    }
  });

  it('gives up on a socket that never settles, so it cannot leak', () => {
    expect(planChannelClose(null, REALTIME_CLOSE_MAX_WAIT_MS)).toEqual({
      action: 'remove',
      reason: 'timeout',
    });
  });

  it('shortens the last wait so the deadline is not overshot', () => {
    const plan = planChannelClose('joining', REALTIME_CLOSE_MAX_WAIT_MS - 100);
    expect(plan).toEqual({ action: 'wait', delayMs: 100 });
  });
});
