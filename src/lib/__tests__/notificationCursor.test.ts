/**
 * notificationCursor — the announcement poll must never skip a notice.
 *
 * The cursor used to be set to the CLIENT's `new Date()` after every empty poll.
 * An announcement published while that request was in flight (or whose
 * `created_at` sits behind a slightly fast client clock) was then older than the
 * cursor and could never be delivered — the student simply never saw it.
 */
import { describe, expect, it, vi, afterEach } from 'vitest';
import { advanceCursor } from '../../components/PlatformNotificationListener';

const OVERLAP_MS = 5 * 60 * 1000;

describe('advanceCursor', () => {
  afterEach(() => vi.useRealTimers());

  it('stops short of "now" so an in-flight notice is not skipped', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-10-29T10:00:00Z'));
    const next = advanceCursor('2026-10-29T09:00:00Z', Date.now());
    expect(Date.parse(next)).toBe(Date.parse('2026-10-29T09:55:00Z'));
  });

  it('never moves backwards', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-10-29T10:00:00Z'));
    // A stored cursor from the future (clock was fast yesterday) stays put.
    const next = advanceCursor('2026-10-29T11:00:00Z', Date.now());
    expect(Date.parse(next)).toBe(Date.parse('2026-10-29T11:00:00Z'));
  });

  it('tolerates a broken stored cursor', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-10-29T10:00:00Z'));
    const next = advanceCursor('not-a-date', Date.now());
    expect(Date.parse(next)).toBe(Date.parse('2026-10-29T09:55:00Z') - 0);
  });

  it('caps a server timestamp that is ahead of this device', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-10-29T10:00:00Z'));
    const future = Date.parse('2026-10-29T10:30:00Z');
    expect(Date.parse(advanceCursor('2026-10-29T09:00:00Z', future))).toBe(Date.now() - OVERLAP_MS);
  });
});
