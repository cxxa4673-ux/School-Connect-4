/**
 * Unread badges are per-viewer.
 *
 * `chat_channels.unread_count` / `last_read_at` sit on the SHARED conversation
 * row, so one participant marking read cleared the other's badge, and a second
 * device always started at zero. The database now keeps a row per user per
 * conversation (`channel_reads`, migration 20261027120000); these helpers merge
 * my own positions and decide how many messages actually arrived after them.
 */
import { describe, expect, it } from 'vitest';
import {
  applyReadPositions,
  applyUnreadCounts,
  channelsNeedingUnreadCount,
  countUnreadMessages,
} from '../chatUnread';

const msg = (senderId: string, at: string) => ({ senderId, sentAtIso: at });

describe('counting what I have not read', () => {
  const messages = [
    msg('me', '2026-10-27T10:00:00Z'),
    msg('peer', '2026-10-27T10:05:00Z'),
    msg('peer', '2026-10-27T10:06:00Z'),
    msg('peer', '2026-10-27T10:07:00Z'),
  ];

  it('counts only messages after my marker, and never my own', () => {
    expect(countUnreadMessages(messages, '2026-10-27T10:05:00Z', 'me')).toBe(2);
    expect(countUnreadMessages(messages, '2026-10-27T10:07:00Z', 'me')).toBe(0);
  });

  it('treats a never-read conversation as fully unread (mine excluded)', () => {
    expect(countUnreadMessages(messages, undefined, 'me')).toBe(3);
  });

  it('does not order a message it cannot timestamp against the marker', () => {
    const undated = [{ senderId: 'peer' }, { senderId: 'peer', timestamp: 'garbage' }];
    expect(countUnreadMessages(undated, '2026-10-27T10:00:00Z', 'me')).toBe(0);
    expect(countUnreadMessages(undated, null, 'me')).toBe(2);
  });
});

describe('my read position wins over the shared column', () => {
  const channels = [
    { id: 'dm-1', lastReadAt: '2026-10-01T00:00:00Z', unreadCount: 0, lastMessageTime: '2026-10-27T09:00:00Z' },
    { id: 'dm-2', lastReadAt: '2026-10-20T00:00:00Z' },
  ];

  it('overrides the shared marker with my own row', () => {
    const merged = applyReadPositions(channels, { 'dm-1': '2026-10-26T00:00:00Z' });
    expect(merged[0].lastReadAt).toBe('2026-10-26T00:00:00Z');
  });

  it('never moves a marker backwards (a late flush from another device)', () => {
    const merged = applyReadPositions(channels, { 'dm-2': '2026-09-01T00:00:00Z' });
    expect(merged[1].lastReadAt).toBe('2026-10-20T00:00:00Z');
  });

  it('leaves a channel with no position of mine untouched', () => {
    expect(applyReadPositions(channels, {})).toEqual(channels);
  });
});

describe('which channels need a count from the server', () => {
  it('only asks about conversations with activity newer than my marker', () => {
    const channels = [
      { id: 'new-stuff', lastReadAt: '2026-10-26T00:00:00Z', lastMessageTime: '2026-10-27T09:00:00Z' },
      { id: 'all-read', lastReadAt: '2026-10-27T10:00:00Z', lastMessageTime: '2026-10-27T09:00:00Z' },
      { id: 'quiet', lastReadAt: '2026-10-26T00:00:00Z' },
    ];
    expect(channelsNeedingUnreadCount(channels, {}).map((c) => c.id)).toEqual(['new-stuff']);
  });

  it('uses MY position, not the shared one, when both exist', () => {
    const channels = [
      { id: 'dm-1', lastReadAt: '2026-10-27T10:00:00Z', lastMessageTime: '2026-10-27T09:00:00Z' },
    ];
    expect(channelsNeedingUnreadCount(channels, { 'dm-1': '2026-10-27T08:00:00Z' })).toHaveLength(1);
  });

  it('caps how many conversations one sign-in queries', () => {
    const many = Array.from({ length: 40 }, (_, i) => ({
      id: `c${i}`,
      lastReadAt: '2026-10-01T00:00:00Z',
      lastMessageTime: '2026-10-27T09:00:00Z',
    }));
    expect(channelsNeedingUnreadCount(many, {}, 5)).toHaveLength(5);
  });
});

describe('applying the counted numbers', () => {
  it('sets the badge from the server count, including back to zero', () => {
    const channels = [
      { id: 'a', unreadCount: 3 },
      { id: 'b', unreadCount: 0 },
      { id: 'c', unreadCount: 9 },
    ];
    const next = applyUnreadCounts(channels, { a: 0, b: 4 });
    expect(next.map((c) => c.unreadCount)).toEqual([0, 4, 9]);
  });
});
