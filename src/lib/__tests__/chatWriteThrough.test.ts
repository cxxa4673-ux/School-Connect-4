/**
 * Chat write-through must survive a database that is one migration behind.
 *
 * The live symptom: adding a classmate by School-Connect ID worked, the message
 * appeared in your own thread — and the other person received nothing, forever,
 * with no error anywhere. The cause was `sent_at_iso` / `is_edited` /
 * `is_deleted` / `last_read_at` (migration 20260908120000) not existing in the
 * deployed database: PostgREST rejects the WHOLE batch for one unknown column,
 * `upsertCollection` swallowed it, and retrying never helped.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mock = vi.hoisted(() => ({
  mode: 'supabase',
  session: true,
  calls: [] as Record<string, unknown>[][],
  handler: null as null | ((payload: Record<string, unknown>[]) => { error: { message: string } | null }),
}));

vi.mock('../config', () => ({ getStorageMode: () => mock.mode }));
vi.mock('../supabase', () => ({
  getSupabase: () => ({
    from: () => ({
      upsert: async (payload: Record<string, unknown>[]) => {
        mock.calls.push(payload);
        return mock.handler ? mock.handler(payload) : { error: null };
      },
    }),
    auth: { getSession: async () => ({ data: { session: mock.session ? {} : null } }) },
  }),
}));

import {
  __resetUnsupportedColumnsForTests,
  getUnsupportedColumns,
  parseMissingColumn,
  upsertCollection,
  upsertCollectionResult,
} from '../../services/dataService';

beforeEach(() => {
  mock.mode = 'supabase';
  mock.session = true;
  mock.calls = [];
  mock.handler = null;
  __resetUnsupportedColumnsForTests();
});

describe('parseMissingColumn', () => {
  it.each([
    ["Could not find the 'sent_at_iso' column of 'chat_messages' in the schema cache", 'sent_at_iso'],
    ['column chat_messages.sent_at_iso does not exist', 'sent_at_iso'],
    ['column "last_read_at" does not exist', 'last_read_at'],
  ])('reads the column out of %s', (message, expected) => {
    expect(parseMissingColumn(message)).toBe(expected);
  });

  it('returns null for errors that are not about a missing column', () => {
    expect(parseMissingColumn('new row violates row-level security policy')).toBeNull();
    expect(parseMissingColumn('')).toBeNull();
    expect(parseMissingColumn(undefined)).toBeNull();
  });
});

describe('upsertCollectionResult against an older schema', () => {
  it('drops the unknown column and retries instead of losing the whole batch', async () => {
    mock.handler = (payload) => {
      if ('sent_at_iso' in payload[0]) {
        return { error: { message: "Could not find the 'sent_at_iso' column of 'chat_messages' in the schema cache" } };
      }
      return { error: null };
    };

    const result = await upsertCollectionResult('chatMessages', [
      { id: 'msg_1', channelId: 'chan_1', senderId: 'u1', text: 'hi', sentAtIso: '2026-09-10T10:00:00.000Z' },
    ]);

    expect(result.ok).toBe(true);
    expect(mock.calls).toHaveLength(2);
    expect(mock.calls[0][0]).toHaveProperty('sent_at_iso');
    expect(mock.calls[1][0]).not.toHaveProperty('sent_at_iso');
    // The message itself still goes through — that is the point.
    expect(mock.calls[1][0]).toMatchObject({ id: 'msg_1', text: 'hi' });
  });

  it('remembers the column so every later write is clean', async () => {
    mock.handler = (payload) =>
      'is_deleted' in payload[0]
        ? { error: { message: 'column chat_messages.is_deleted does not exist' } }
        : { error: null };

    await upsertCollectionResult('chatMessages', [{ id: 'msg_1', isDeleted: true }]);
    expect(getUnsupportedColumns('chat_messages')).toContain('is_deleted');

    mock.calls = [];
    await upsertCollectionResult('chatMessages', [{ id: 'msg_2', isDeleted: false }]);
    expect(mock.calls).toHaveLength(1);
    expect(mock.calls[0][0]).not.toHaveProperty('is_deleted');
  });

  it('recovers even when several columns are missing at once', async () => {
    mock.handler = (payload) => {
      for (const col of ['sent_at_iso', 'is_edited', 'is_deleted']) {
        if (col in payload[0]) {
          return { error: { message: `Could not find the '${col}' column of 'chat_messages' in the schema cache` } };
        }
      }
      return { error: null };
    };
    const result = await upsertCollectionResult('chatMessages', [
      { id: 'msg_1', text: 'hi', sentAtIso: 'now', isEdited: false, isDeleted: false },
    ]);
    expect(result.ok).toBe(true);
    expect(mock.calls).toHaveLength(4);
  });

  it('reports a real rejection (RLS, network) instead of looping', async () => {
    mock.handler = () => ({ error: { message: 'new row violates row-level security policy for table "chat_messages"' } });
    const result = await upsertCollectionResult('chatMessages', [{ id: 'msg_1', text: 'hi' }]);
    expect(result.ok).toBe(false);
    expect(result.error).toMatch(/row-level security/);
    // One attempt only: nothing about this error is retryable.
    expect(mock.calls).toHaveLength(1);
  });

  it('tells the caller when nothing was written because there is no session', async () => {
    mock.session = false;
    const result = await upsertCollectionResult('chatMessages', [{ id: 'msg_1' }]);
    expect(result).toMatchObject({ ok: false, skipped: true });
    expect(mock.calls).toHaveLength(0);
  });
});

describe('the fire-and-forget wrapper keeps its old contract', () => {
  it('still resolves to undefined and never throws', async () => {
    mock.handler = () => ({ error: { message: 'offline' } });
    await expect(upsertCollection('chatMessages', [{ id: 'msg_1' }])).resolves.toBeUndefined();
  });
});
