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
  options: [] as Record<string, unknown>[],
  handler: null as null | ((payload: Record<string, unknown>[]) => { error: { message: string } | null }),
}));

vi.mock('../config', () => ({ getStorageMode: () => mock.mode }));
vi.mock('../supabase', () => ({
  getSupabase: () => ({
    from: () => ({
      upsert: async (payload: Record<string, unknown>[], options?: Record<string, unknown>) => {
        mock.calls.push(payload);
        mock.options.push(options || {});
        return mock.handler ? mock.handler(payload) : { error: null };
      },
    }),
    auth: { getSession: async () => ({ data: { session: mock.session ? {} : null } }) },
  }),
}));

import {
  __resetUnsupportedColumnsForTests,
  __resetSyncedSignaturesForTests,
  getUnsupportedColumns,
  parseMissingColumn,
  upsertCollection,
  upsertCollectionResult,
} from '../../services/dataService';

beforeEach(() => {
  mock.mode = 'supabase';
  mock.session = true;
  mock.calls = [];
  mock.options = [];
  mock.handler = null;
  __resetUnsupportedColumnsForTests();
  // Forget what the changed-row tracker believes is already on the server.
  __resetSyncedSignaturesForTests();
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

describe('not-null regression: one edited message must not sink the whole batch', () => {
  /**
   * The live symptom: after editing (or recalling) a single message, every
   * chat sync failed with
   *
   *   null value in column "is_edited" of relation "chat_messages"
   *   violates not-null constraint
   *
   * and the "Sync issue: chat_messages" banner never cleared. PostgREST bulk
   * upserts fill keys missing from SOME rows of the array with NULL; only the
   * edited row carried `is_edited`, so every other row in the batch arrived
   * as NULL against a `NOT NULL DEFAULT false` column.
   */
  it('writes is_edited/is_deleted on EVERY row, not just touched ones', async () => {
    const result = await upsertCollectionResult('chatMessages', [
      { id: 'msg_edited', text: 'fixed typo', isEdited: true },
      { id: 'msg_plain', text: 'hi', senderId: 'u1' },
      { id: 'msg_recalled', text: '', isDeleted: true },
    ]);

    expect(result.ok).toBe(true);
    expect(mock.calls).toHaveLength(1);
    const rows = mock.calls[0];
    expect(rows).toHaveLength(3);
    // Exact values on the touched rows…
    expect(rows[0]).toMatchObject({ is_edited: true, is_deleted: false });
    expect(rows[2]).toMatchObject({ is_edited: false, is_deleted: true });
    // …and no row is left for PostgREST to NULL-fill (that was the crash).
    for (const row of rows) {
      expect(typeof row.is_edited).toBe('boolean');
      expect(typeof row.is_deleted).toBe('boolean');
    }
    expect(rows[1]).toMatchObject({ is_edited: false, is_deleted: false });
  });

  it('survives a PostgREST that rejects NULL-filled is_edited exactly like production', async () => {
    // Emulate the deployed database: any row whose is_edited is NULL/missing
    // after batch normalisation raises the real Postgres error.
    mock.handler = (payload) => {
      const bad = payload.find((row) => typeof row.is_edited !== 'boolean');
      return bad
        ? {
            error: {
              message:
                'null value in column "is_edited" of relation "chat_messages" violates not-null constraint',
            },
          }
        : { error: null };
    };

    const result = await upsertCollectionResult('chatMessages', [
      { id: 'msg_edited', text: 'fixed typo', isEdited: true },
      { id: 'msg_plain', text: 'hi', senderId: 'u1' },
    ]);

    expect(result.ok).toBe(true);
    // One attempt: the payload leaves nothing to fill, so no error, no retry.
    expect(mock.calls).toHaveLength(1);
  });

  it('asks PostgREST to use column defaults for missing keys (missing=default)', async () => {
    await upsertCollectionResult('chatMessages', [{ id: 'msg_1', text: 'hi' }]);
    expect(mock.options[0]).toMatchObject({ onConflict: 'id', defaultToNull: false });
  });
});

describe('the fire-and-forget wrapper keeps its old contract', () => {
  it('still resolves to undefined and never throws', async () => {
    mock.handler = () => ({ error: { message: 'offline' } });
    await expect(upsertCollection('chatMessages', [{ id: 'msg_1' }])).resolves.toBeUndefined();
  });
});
