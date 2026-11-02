/**
 * Unread is a per-viewer fact, so it is computed for the viewer — not read off
 * the shared conversation row.
 *
 * `chat_channels.unread_count` / `last_read_at` sit on ONE row that both
 * participants write: whoever reads last wins, so a badge can be cleared on a
 * device that never looked at the chat. The database now keeps a row per user
 * per channel (`channel_reads`, migration 20261027120000); these helpers are the
 * pure half — merge my own read positions into the channel list and decide how
 * many messages arrived after them.
 *
 * Kept pure so the numbers can be tested without a network or a database.
 */

/** channelId → ISO instant of my last read. */
export type ChatReadPositions = Record<string, string>;

export interface ChatChannelLike {
  id: string;
  lastReadAt?: string;
  unreadCount?: number;
  /** Newest activity in the conversation, used to skip needless counting. */
  lastMessageTime?: string;
}

export interface MessageLike {
  senderId?: string;
  sentAtIso?: string;
  timestamp?: string;
}

function toMs(value: string | undefined | null): number | null {
  if (!value) return null;
  const ms = Date.parse(value);
  return Number.isFinite(ms) ? ms : null;
}

function messageMs(message: MessageLike): number | null {
  return toMs(message.sentAtIso) ?? toMs(message.timestamp);
}

/**
 * Count the messages a viewer has not seen — theirs excluded, because your own
 * message is never "unread" even if you read nothing since.
 *
 * A message with no parsable instant cannot be ordered against the read marker;
 * it is counted only when there is no marker at all (a channel never opened).
 */
export function countUnreadMessages(
  messages: ReadonlyArray<MessageLike>,
  lastReadAt: string | null | undefined,
  viewerId: string,
): number {
  const marker = toMs(lastReadAt);
  let unread = 0;
  for (const message of messages) {
    if (message.senderId && message.senderId === viewerId) continue;
    const at = messageMs(message);
    if (at === null) {
      if (marker === null) unread += 1;
      continue;
    }
    if (marker === null || at > marker) unread += 1;
  }
  return unread;
}

/**
 * Put MY read position onto the channel list.
 *
 * The shared `last_read_at` column is only a fallback: a row in `channel_reads`
 * always wins, because it is the only thing that was written by me. Channels
 * with no position of mine keep whatever they already had (the local per-account
 * bucket is a valid source for "this device has seen it").
 */
export function applyReadPositions<T extends ChatChannelLike>(
  channels: ReadonlyArray<T>,
  positions: ChatReadPositions,
): T[] {
  return channels.map((channel) => {
    const mine = positions[String(channel.id)];
    if (!mine) return channel;
    const current = toMs(channel.lastReadAt);
    const next = toMs(mine);
    // Never move a read marker backwards: a stale row (an older device that
    // flushed late) must not resurrect a badge.
    if (current !== null && next !== null && next < current) return channel;
    return { ...channel, lastReadAt: mine };
  });
}

/**
 * Channels worth asking the server about: there is newer activity than my read
 * marker, so a badge may be waiting. Any channel whose newest message predates my
 * position is already read — no query needed, which keeps sign-in cheap.
 */
export function channelsNeedingUnreadCount<T extends ChatChannelLike>(
  channels: ReadonlyArray<T>,
  positions: ChatReadPositions,
  limit = 30,
): T[] {
  const pending = channels.filter((channel) => {
    const activity = toMs(channel.lastMessageTime);
    if (activity === null) return false;
    // No per-user row yet (this device never opened it, or a project without the
    // migration): fall back to the shared column rather than counting every
    // message in an old conversation as unread on the first sign-in.
    const marker = toMs(positions[String(channel.id)]) ?? toMs(channel.lastReadAt);
    return marker === null || activity > marker;
  });
  return pending.slice(0, Math.max(0, limit));
}

/** Apply freshly counted unread numbers onto the channel list. */
export function applyUnreadCounts<T extends ChatChannelLike>(
  channels: ReadonlyArray<T>,
  counts: Record<string, number>,
): T[] {
  return channels.map((channel) => {
    const counted = counts[String(channel.id)];
    if (counted === undefined) return channel;
    return { ...channel, unreadCount: counted };
  });
}
