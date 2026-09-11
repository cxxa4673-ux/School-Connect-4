/**
 * One rejected row must never sink a whole batch.
 *
 * The live symptom this guards: "I added my friend by their School-Connect ID,
 * sent a message, and it never reached them" — with no error anywhere.
 *
 * `chat_messages` / `chat_channels` writes are bulk upserts, and a multi-row
 * `INSERT … ON CONFLICT` is a SINGLE SQL statement: Postgres checks RLS and
 * every constraint per row but aborts the whole statement on the first bad row.
 * So one row this account may not write — a class group it can read but is not
 * a member of, a message whose channel was deleted, a channel id that collides
 * with another account's row — silently killed every other row riding along in
 * that batch, including the message that was actually just typed.
 *
 * `upsertCollectionResult()` now isolates the offender by halving the batch, so
 * the good rows land and the caller gets the exact failing ids.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mock = vi.hoisted(() => ({
  mode: 'supabase',
  session: true,
  /** Payloads of every attempt, in order. */
  calls: [] as Record<string, unknown>[][],
  /** Ids of rows whose request the backend ACCEPTED. */
  accepted: [] as string[],
  /** Decides whether a payload is rejected, and with which error. */
  reject: null as null | ((payload: Record<string, unknown>[]) => string | null),
  error_code: undefined as string | undefined,
}));

vi.mock('../config', () => ({ getStorageMode: () => mock.mode }));
vi.mock('../supabase', () => ({
  getSupabase: () => ({
    from: () => ({
      upsert: async (payload: Record<string, unknown>[]) => {
        mock.calls.push(payload);
        const message = mock.reject ? mock.reject(payload) : null;
        if (message) {
          return {
            error: {
              message,
              ...(mock.error_code ? { code: mock.error_code } : {}),
            },
          };
        }
        mock.accepted.push(...payload.map((row) => String(row.id)));
        return { error: null };
      },
    }),
    auth: { getSession: async () => ({ data: { session: mock.session ? {} : null } }) },
  }),
}));

import {
  __resetUnsupportedColumnsForTests,
  isRowLevelRejection,
  upsertCollectionResult,
} from '../../services/dataService';

/** Messages for `chan_banned` are refused by RLS — and take the whole batch with them. */
const rejectBanned = (payload: Record<string, unknown>[]) =>
  payload.some((row) => row.channel_id === 'chan_banned')
    ? 'new row violates row-level security policy for table "chat_messages"'
    : null;

beforeEach(() => {
  mock.mode = 'supabase';
  mock.session = true;
  mock.calls = [];
  mock.accepted = [];
  mock.reject = null;
  mock.error_code = undefined;
  __resetUnsupportedColumnsForTests();
});

describe('isRowLevelRejection', () => {
  it.each([
    ['new row violates row-level security policy for table "chat_channels"', true],
    ['null value in column "is_edited" of relation "chat_messages" violates not-null constraint', true],
    ['insert or update on table "chat_messages" violates foreign key constraint "chat_messages_channel_id_fkey"', true],
    ['duplicate key value violates unique constraint "chat_channels_pkey"', true],
    ['null value in column "title" violates not-null constraint', true],
    ['Failed to fetch', false],
    ['JSON could not be parsed', false],
    ['', false],
  ])('%s → %s', (message, expected) => {
    expect(isRowLevelRejection({ message })).toBe(expected);
  });

  it('reads the SQLSTATE when PostgREST gives one', () => {
    expect(isRowLevelRejection({ code: '42501', message: 'insufficient privilege' })).toBe(true);
    expect(isRowLevelRejection({ code: '500', message: 'internal error' })).toBe(false);
    expect(isRowLevelRejection(null)).toBe(false);
  });
});

describe('a rejected chat batch', () => {
  it('still delivers every row the database accepts', async () => {
    mock.reject = rejectBanned;

    const result = await upsertCollectionResult('chatMessages', [
      { id: 'msg_a', channelId: 'chan_dm', senderId: 'u1', text: 'hi' },
      { id: 'msg_b', channelId: 'chan_banned', senderId: 'u1', text: 'lost' },
      { id: 'msg_c', channelId: 'chan_dm', senderId: 'u1', text: 'you there?' },
    ]);

    // The bad row is named, and ONLY that row.
    expect(result.ok).toBe(false);
    expect(result.failed).toEqual([{ id: 'msg_b', error: expect.stringMatching(/row-level security/) }]);
    // Everything else reached the server — this is what "the message arrived"
    // means for the other person's device.
    expect(mock.accepted).toEqual(expect.arrayContaining(['msg_a', 'msg_c']));
    expect(mock.accepted).not.toContain('msg_b');
  });

  it('costs log(number of rows) requests, not one per row', async () => {
    mock.reject = rejectBanned;
    const rows = Array.from({ length: 64 }, (_, i) => ({
      id: `msg_${i}`,
      channelId: i === 40 ? 'chan_banned' : 'chan_dm',
      senderId: 'u1',
      text: 'x',
    }));

    await upsertCollectionResult('chatMessages', rows);

    // 1 rejected batch, then a halving path down to the offender ≈ log2(64)*2.
    expect(mock.calls.length).toBeLessThan(16);
    expect(mock.accepted).toHaveLength(63);
  });

  it('does not split a failure that is not about one row', async () => {
    mock.reject = () => 'Failed to fetch';
    const result = await upsertCollectionResult('chatMessages', [
      { id: 'msg_a', channelId: 'chan_dm', senderId: 'u1' },
      { id: 'msg_b', channelId: 'chan_dm', senderId: 'u1' },
    ]);

    expect(result.ok).toBe(false);
    expect(result.failed).toBeUndefined();
    // One attempt only: a dead network is not going to improve 2× per row.
    expect(mock.calls).toHaveLength(1);
  });

  it('leaves a very large batch alone instead of firing thousands of requests', async () => {
    mock.reject = rejectBanned;
    const rows = Array.from({ length: 201 }, (_, i) => ({
      id: `msg_${i}`,
      channelId: i === 7 ? 'chan_banned' : 'chan_dm',
      senderId: 'u1',
    }));

    const result = await upsertCollectionResult('chatMessages', rows);

    expect(mock.calls).toHaveLength(1);
    expect(result.ok).toBe(false);
    // No per-row list: the caller must treat everything as unsent, which is the
    // honest reading of a batch that was never re-attempted.
    expect(result.failed).toBeUndefined();
  });

  it('keeps the unknown-column recovery working alongside isolation', async () => {
    // Old schema (no sent_at_iso) AND a row RLS refuses.
    mock.reject = (payload) => {
      if ('sent_at_iso' in payload[0]) {
        return "Could not find the 'sent_at_iso' column of 'chat_messages' in the schema cache";
      }
      return rejectBanned(payload);
    };

    const result = await upsertCollectionResult('chatMessages', [
      { id: 'msg_a', channelId: 'chan_dm', senderId: 'u1', sentAtIso: '2026-09-10T10:00:00.000Z' },
      { id: 'msg_b', channelId: 'chan_banned', senderId: 'u1', sentAtIso: '2026-09-10T10:00:01.000Z' },
    ]);

    expect(result.failed).toEqual([{ id: 'msg_b', error: expect.stringMatching(/row-level security/) }]);
    expect(mock.accepted).toContain('msg_a');
    // The retried rows left the missing column behind.
    expect(mock.calls.at(-1)![0]).not.toHaveProperty('sent_at_iso');
  });
});
