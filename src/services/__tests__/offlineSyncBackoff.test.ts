/** @vitest-environment jsdom */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({ rows: new Map<string, Record<string, unknown>>(), attempts: 0, failures: 0 }));
vi.mock('../../lib/storage', () => ({
  STORES: { DRAFTS: 'drafts' },
  storage: {
    getAll: async () => [...state.rows.values()],
    put: async (_store: string, row: Record<string, unknown>) => { state.rows.set(String(row.id), row); },
    del: async (_store: string, id: string) => { state.rows.delete(id); },
  },
}));
vi.mock('../../lib/supabase', () => ({
  getSupabase: () => ({ from: () => ({ insert: async () => {
    state.attempts++;
    return { error: state.attempts <= state.failures ? { code: '08006', message: 'connection failure' } : null };
  } }) }),
}));
import { offlineSync } from '../offlineSync';

beforeEach(async () => {
  window.dispatchEvent(new Event('offline'));
  await offlineSync.clearQueue();
  state.attempts = 0;
  state.failures = 0;
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-01-01T00:00:00Z'));
});
afterEach(async () => {
  window.dispatchEvent(new Event('offline'));
  await offlineSync.clearQueue();
  vi.useRealTimers();
});

const action = { type: 'send-message', data: { id: 'message-1', text: 'hello' } };

describe('offline sync retry scheduling', () => {
  it('retries fresh failures with exponential backoff without another network event', async () => {
    state.failures = 2;
    await offlineSync.queue(action);
    window.dispatchEvent(new Event('online'));
    await vi.advanceTimersByTimeAsync(0);
    expect(state.attempts).toBe(1);
    expect((await offlineSync.getQueue())[0].attempts).toBe(1);
    await vi.advanceTimersByTimeAsync(999);
    expect(state.attempts).toBe(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(state.attempts).toBe(2);
    await vi.advanceTimersByTimeAsync(1999);
    expect(state.attempts).toBe(2);
    await vi.advanceTimersByTimeAsync(1);
    expect(state.attempts).toBe(3);
    expect(await offlineSync.getQueue()).toEqual([]);
  });

  it('pauses retries offline and resumes the queued action on reconnect', async () => {
    state.failures = 1;
    await offlineSync.queue(action);
    window.dispatchEvent(new Event('online'));
    await vi.advanceTimersByTimeAsync(0);
    expect(state.attempts).toBe(1);
    window.dispatchEvent(new Event('offline'));
    await vi.advanceTimersByTimeAsync(5000);
    expect(state.attempts).toBe(1);
    window.dispatchEvent(new Event('online'));
    await vi.advanceTimersByTimeAsync(0);
    expect(state.attempts).toBe(2);
    expect(await offlineSync.getQueue()).toEqual([]);
  });

  it('schedules another attempt after an unsuccessful manual retry', async () => {
    state.failures = 2;
    const id = await offlineSync.queue(action);
    window.dispatchEvent(new Event('online'));
    await vi.advanceTimersByTimeAsync(0);
    expect(await offlineSync.retry(id)).toBe(false);
    expect(state.attempts).toBe(2);
    await vi.advanceTimersByTimeAsync(1000);
    expect(state.attempts).toBe(3);
    expect(await offlineSync.getQueue()).toEqual([]);
  });
});
