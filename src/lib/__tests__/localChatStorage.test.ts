/**
 * Chat storage must degrade, not vanish.
 *
 * The transcript used to be written to `localStorage` unbounded. Once it crossed
 * the browser's ~5 MB quota the write threw, `saveLocal` swallowed it, and from
 * that moment NOTHING new was persisted — silently, while everything looked fine
 * until the next reload.
 */
import { describe, expect, it } from 'vitest';
import { saveChatMessageBuckets, trimChatMessageBuckets } from '../localChatStorage';

const bucket = (count: number, prefix = 'm') =>
  Array.from({ length: count }, (_, i) => `${prefix}${i}`);

describe('trimming the local transcript', () => {
  it('keeps the newest messages and drops the tail-end of history', () => {
    const trimmed = trimChatMessageBuckets({ a: bucket(5) }, 2);
    expect(trimmed.a).toEqual(['m3', 'm4']);
  });

  it('leaves a bucket that already fits untouched', () => {
    expect(trimChatMessageBuckets({ a: bucket(2) }, 10).a).toEqual(['m0', 'm1']);
  });

  it('keeps every conversation, even a quiet one next to a busy one', () => {
    const trimmed = trimChatMessageBuckets({ busy: bucket(4), quiet: ['m0'] }, 1);
    expect(Object.keys(trimmed).sort()).toEqual(['busy', 'quiet']);
    expect(trimmed.busy).toEqual(['m3']);
  });

  it('drops empty buckets and junk instead of writing them back', () => {
    const trimmed = trimChatMessageBuckets({ empty: [], bad: null as unknown as string[] }, 5);
    expect(trimmed).toEqual({});
  });

  it('never trims to zero (a limit of 0 still keeps the last message)', () => {
    expect(trimChatMessageBuckets({ a: bucket(3) }, 0).a).toEqual(['m2']);
  });
});

describe('writing with a quota fallback', () => {
  it('writes the full transcript when the browser accepts it', () => {
    const writes: string[] = [];
    const result = saveChatMessageBuckets('sc_chatMessages_u1', { a: bucket(3) }, (k, v) => {
      writes.push(`${k}:${JSON.parse(v).a.length}`);
    });
    expect(result.trimmed).toBe(false);
    expect(writes).toEqual(['sc_chatMessages_u1:3']);
  });

  it('shrinks and retries instead of losing the whole bucket', () => {
    const accepted: number[] = [];
    const result = saveChatMessageBuckets(
      'sc_chatMessages_u1',
      { a: bucket(500) },
      (_k, value) => {
        const rows = JSON.parse(value).a as string[];
        // Pretend only 80 messages fit.
        if (rows.length > 80) throw new Error('QuotaExceededError');
        accepted.push(rows.length);
      },
    );
    expect(result.trimmed).toBe(true);
    expect(accepted).toEqual([80]);
    expect(result.buckets.a).toHaveLength(80);
  });

  it('falls back to an empty bucket (channels survive) when nothing fits', () => {
    const result = saveChatMessageBuckets('k', { a: bucket(50) }, () => {
      throw new Error('QuotaExceededError');
    });
    expect(result.trimmed).toBe(true);
    expect(result.buckets).toEqual({});
  });

  it('does not throw when even the last resort write fails', () => {
    expect(() =>
      saveChatMessageBuckets('k', { a: bucket(1) }, (k, v) => {
        if (v !== '{}') throw new Error('nope');
        throw new Error('still nope');
      }),
    ).not.toThrow();
  });
});
