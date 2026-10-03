/**
 * Cross-account session guard for owner-scoped tables.
 *
 * The live symptom this guards (reported 2026-10): a console full of
 *
 *     [dataService] Upsert to study_sessions rejected:
 *     new row violates row-level security policy for table "study_sessions"
 *
 * plus a permanent "Sync issue: study sessions — it could not be reached just
 * now" banner. The cause is NEVER transient: a Google/phone/OTP fallback
 * sign-in happened on a device whose Supabase client still held a JWT from a
 * DIFFERENT account. Rows are stamped with the device profile's id while
 * `auth.uid()` resolves to the other account, so owner-scoped RLS
 * (`user_id = auth.uid()`, migrations 003/014) rejects every single write —
 * and nothing the retry button does can change that.
 *
 * `upsertCollectionResult` now holds those rows back pre-flight instead of
 * firing a doomed batch: no console spam, no pinned banner, and the rows sync
 * on their own once the session-repair loop realigns the identities.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mock = vi.hoisted(() => ({
  mode: 'supabase',
  /** null = no session; otherwise the auth user id the session belongs to. */
  sessionUserId: null as string | null,
  /** Payloads of every upsert attempt, in order. */
  calls: [] as Record<string, unknown>[][],
}));

vi.mock('../../lib/config', () => ({ getStorageMode: () => mock.mode }));
vi.mock('../../lib/supabase', () => ({
  getSupabase: () => ({
    from: () => ({
      upsert: async (payload: Record<string, unknown>[]) => {
        mock.calls.push(payload);
        return { error: null };
      },
    }),
    auth: {
      getSession: async () => ({
        data: {
          session: mock.sessionUserId ? { user: { id: mock.sessionUserId } } : null,
        },
      }),
    },
  }),
}));

import {
  __resetUnsupportedColumnsForTests,
  clearAllCollectionErrors,
  getCollectionError,
  upsertCollectionResult,
} from '../dataService';

beforeEach(() => {
  mock.mode = 'supabase';
  mock.sessionUserId = 'auth_user_A';
  mock.calls = [];
  clearAllCollectionErrors();
  __resetUnsupportedColumnsForTests();
});

describe('owner-scoped collections with a cross-account session', () => {
  it('never fires the guaranteed-RLS-rejected batch and never records a sync error', async () => {
    const result = await upsertCollectionResult('studySessions', [
      { id: 'ss_1', userId: 'profile_B', day: '2026-10-03', minutes: 25, source: 'timer' },
    ]);

    expect(mock.calls).toHaveLength(0);
    expect(result.ok).toBe(false);
    expect(result.skipped).toBe(true);
    // The banner reads THIS — it must stay quiet for a state retry cannot fix.
    expect(getCollectionError('study_sessions')).toBeNull();
  });

  it('lands the rows that belong to the session and holds only the foreign ones', async () => {
    const result = await upsertCollectionResult('studySessions', [
      { id: 'ss_mine', userId: 'auth_user_A', day: '2026-10-03', minutes: 10, source: 'timer' },
      { id: 'ss_foreign', userId: 'profile_B', day: '2026-10-03', minutes: 25, source: 'timer' },
    ]);

    expect(result.ok).toBe(true);
    expect(mock.calls).toHaveLength(1);
    const ids = mock.calls[0].map((row) => String(row.id));
    expect(ids).toEqual(['ss_mine']);
  });

  it('sends everything when the session and the rows agree (normal case)', async () => {
    const result = await upsertCollectionResult('flashcards', [
      { id: 'fc_1', userId: 'auth_user_A', deck: 'Bio', front: 'f', back: 'b' },
      { id: 'fc_2', userId: 'auth_user_A', deck: 'Bio', front: 'f2', back: 'b2' },
    ]);

    expect(result.ok).toBe(true);
    expect(mock.calls).toHaveLength(1);
    expect(mock.calls[0].map((row) => String(row.id))).toEqual(['fc_1', 'fc_2']);
  });

  it('still skips quietly when there is no session at all', async () => {
    mock.sessionUserId = null;
    const result = await upsertCollectionResult('studySessions', [
      { id: 'ss_1', userId: 'profile_B', day: '2026-10-03', minutes: 25, source: 'timer' },
    ]);

    expect(mock.calls).toHaveLength(0);
    expect(result.skipped).toBe(true);
    expect(getCollectionError('study_sessions')).toBeNull();
  });
});

describe('shared collections are NOT filtered by the owner guard', () => {
  it('chat rows whose userId is the counterpart still ship', async () => {
    // A friend-accept, a group owned by another member, a message quoting the
    // other side: the row's userId being different from the session's is
    // legitimate on shared tables — the guard must not touch them.
    const result = await upsertCollectionResult('chatMessages', [
      { id: 'msg_1', channelId: 'chan_dm', userId: 'someone_else', text: 'hi' },
    ]);

    expect(result.ok).toBe(true);
    expect(mock.calls).toHaveLength(1);
  });
});
