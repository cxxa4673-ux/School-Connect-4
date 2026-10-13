export type ChatStreamStatus = 'live' | 'connecting' | 'offline';

/** Both subscriptions must be healthy before the UI calls chat live. */
export function chatRealtimeHealth(messages: ChatStreamStatus, channels: ChatStreamStatus): ChatStreamStatus {
  if (messages === 'offline' || channels === 'offline') return 'offline';
  return messages === 'live' && channels === 'live' ? 'live' : 'connecting';
}

/** Realtime carries changes; polling is the backstop, not the primary transport. */
export function chatPollIntervalMs(stream: 'messages' | 'channels', status: ChatStreamStatus): number {
  if (stream === 'messages') return status === 'live' ? 30_000 : 5_000;
  return status === 'live' ? 120_000 : 20_000;
}
