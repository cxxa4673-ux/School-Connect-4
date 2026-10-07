/**
 * Writing `profiles` (and `questions`) when SELECT is narrowed to some columns.
 *
 * Regression test for the banner production showed on every boot and every
 * profile save:
 *
 *     ⚠️ Sync issue: profiles — permission denied for table profiles
 *     [dataService] Upsert to profiles rejected: permission denied for table profiles
 *
 * Migration 018 narrowed SELECT on `profiles` for `anon` + `authenticated` to the
 * public directory columns, so a signed-in user cannot dump everybody's email /
 * phone / bio. But an upsert READS every column it writes —
 * `ON CONFLICT (id) DO UPDATE SET email = excluded.email` is a SELECT on `email` —
 * so the first ungranted column in the payload is a
 *
 *     42501 permission denied for table profiles
 *
 * and the whole statement is rolled back. Verified on a real PostgreSQL 18: an
 * upsert touching only granted columns succeeds, the same upsert plus `email`
 * fails, and a plain INSERT/UPDATE of `email` succeeds. Profile saves (plus the
 * very first write of a brand-new account) had therefore silently stopped
 * persisting while INSERT and UPDATE were both perfectly fine. Migration 004 left
 * `questions` in the same shape for the answer key.
 *
 * The fix writes those tables as "UPDATE, and INSERT when nothing matched",
 * which needs no SELECT at all. These cases pin that behaviour, and pin that a
 * missing-GRANT rejection is never mistaken for a bad row (which used to send
 * the batch through the bisect-and-retry loop: 2·log₂(n) doomed requests).
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

interface Call {
  table: string;
  op: 'upsert' | 'update' | 'insert';
  payload: unknown;
  options: Record<string, unknown>;
  filter?: { col: string; value: unknown };
}

const mock = vi.hoisted(() => ({
  mode: 'supabase' as 'supabase' | 'local',
  session: true,
  calls: [] as Call[],
  respond: null as null | ((call: Call) => unknown),
}));

vi.mock('../config', () => ({ getStorageMode: () => mock.mode }));

/** A thenable query builder, the way supabase-js chains .update().eq(). */
function thenable(call: Call): Record<string, unknown> {
  const builder: Record<string, unknown> = {};
  builder.eq = (col: string, value: unknown) => {
    call.filter = { col, value };
    return builder;
  };
  builder.then = (resolve: (value: unknown) => void) => {
    mock.calls.push(call);
    resolve(mock.respond ? mock.respond(call) : { data: null, error: null, count: null });
  };
  return builder;
}

vi.mock('../supabase', () => ({
  getSupabase: () => ({
    from: (table: string) => ({
      upsert: (payload: unknown, options?: Record<string, unknown>) =>
        thenable({ table, op: 'upsert', payload, options: options || {} }),
      update: (payload: unknown, options?: Record<string, unknown>) =>
        thenable({ table, op: 'update', payload, options: options || {} }),
      insert: (payload: unknown, options?: Record<string, unknown>) =>
        thenable({ table, op: 'insert', payload, options: options || {} }),
    }),
    auth: { getSession: async () => ({ data: { session: mock.session ? {} : null } }) },
  }),
}));

import {
  __resetNoUpsertProbeForTests,
  __resetUnsupportedColumnsForTests,
  __resetSyncedSignaturesForTests,
  getTablesWithoutUpsert,
  isGrantRejection,
  isRowLevelRejection,
  upsertCollectionResult,
} from '../../services/dataService';

const PERMISSION_DENIED = {
  error: { message: 'permission denied for table profiles', code: '42501' },
};

const ops = () => mock.calls.map((c) => c.op);

beforeEach(() => {
  mock.mode = 'supabase';
  mock.session = true;
  mock.calls = [];
  mock.respond = null;
  __resetNoUpsertProbeForTests();
  __resetUnsupportedColumnsForTests();
  // Forget what the changed-row tracker believes is already on the server.
  __resetSyncedSignaturesForTests();
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});

describe('isGrantRejection / isRowLevelRejection', () => {
  it('recognises a missing GRANT in both wordings', () => {
    expect(isGrantRejection('permission denied for table profiles')).toBe(true);
    expect(isGrantRejection({ message: 'permission denied for table public.questions' })).toBe(true);
    expect(isGrantRejection({ message: 'permission denied for view questions_safe' })).toBe(true);
    expect(isGrantRejection(null)).toBe(false);
    expect(isGrantRejection('new row violates row-level security policy for table profiles')).toBe(false);
  });

  it('does NOT treat a missing grant as a per-row rejection', () => {
    // Both share SQLSTATE 42501 — only RLS is about a single row.
    expect(isRowLevelRejection({ message: 'permission denied for table profiles', code: '42501' })).toBe(false);
    expect(
      isRowLevelRejection({
        message: 'new row violates row-level security policy for table "profiles"',
        code: '42501',
      })
    ).toBe(true);
  });
});

describe('profiles writes without ON CONFLICT', () => {
  const profile = {
    id: 'user_1',
    name: 'Asha',
    email: 'asha@example.com',
    role: 'student',
    phone: '+919000000000',
    schoolConnectId: 'SC-STU-1234',
  };

  it('updates the own row instead of upserting it', async () => {
    mock.respond = (call: Call) => (call.op === 'update' ? { error: null, count: 1 } : { error: null });

    const result = await upsertCollectionResult('currentUser', [profile]);

    expect(result.ok).toBe(true);
    expect(ops()).toEqual(['update']);
    expect(mock.calls[0].filter).toEqual({ col: 'id', value: 'user_1' });
    // The key we match on is never part of the patch.
    expect(mock.calls[0].payload).not.toHaveProperty('id');
    expect(mock.calls[0].payload).toMatchObject({ name: 'Asha', phone: '+919000000000' });
    // The count is what tells "updated" from "row does not exist yet".
    expect(mock.calls[0].options).toMatchObject({ count: 'exact' });
  });

  it('inserts the row when nothing matched (first write of a new account)', async () => {
    mock.respond = (call: Call) => (call.op === 'update' ? { error: null, count: 0 } : { error: null });

    const result = await upsertCollectionResult('currentUser', [profile]);

    expect(result.ok).toBe(true);
    expect(ops()).toEqual(['update', 'insert']);
    expect(mock.calls[1].payload).toMatchObject({ id: 'user_1', name: 'Asha' });
    expect(mock.calls[1].options).toMatchObject({ defaultToNull: false });
  });

  it('accepts a duplicate key from the insert as "the update already wrote it"', async () => {
    // An older PostgREST answers no count at all — the insert then proves the
    // row existed, so the UPDATE above must have landed it.
    mock.respond = (call: Call) =>
      call.op === 'update'
        ? { error: null, count: null }
        : {
            error: {
              message: 'duplicate key value violates unique constraint "profiles_pkey"',
              code: '23505',
            },
          };

    const result = await upsertCollectionResult('currentUser', [profile]);

    expect(result).toMatchObject({ ok: true });
    expect(ops()).toEqual(['update', 'insert']);
  });

  it('reports one rejection for the whole batch instead of bisecting it', async () => {
    mock.respond = () => PERMISSION_DENIED;

    const rows = Array.from({ length: 8 }, (_, i) => ({ ...profile, id: `user_${i}` }));
    const result = await upsertCollectionResult('currentUser', rows);

    expect(result.ok).toBe(false);
    expect(result.error).toMatch(/permission denied for table profiles/);
    // 8 updates, one per row, and it stops at the first: no grant problem is
    // ever a per-row problem, so splitting the batch would only multiply it.
    expect(ops().filter((op) => op === 'upsert')).toEqual([]);
    expect(mock.calls).toHaveLength(1);
  });

  it('isolates a genuine per-row rejection and still lands the rest', async () => {
    mock.respond = (call: Call) => {
      if (call.op !== 'update') return { error: null };
      if (call.filter?.value === 'user_bad') {
        return {
          error: { message: 'new row violates row-level security policy for table "profiles"' },
        };
      }
      return { error: null, count: 1 };
    };

    const result = await upsertCollectionResult('currentUser', [
      { ...profile, id: 'user_ok' },
      { ...profile, id: 'user_bad' },
    ]);

    expect(result.ok).toBe(false);
    expect(result.failed).toEqual([
      { id: 'user_bad', error: expect.stringMatching(/row-level security/) },
    ]);
  });

  it('drops a column the deployed schema does not have and retries', async () => {
    mock.respond = (call: Call) => {
      const payload = call.payload as Record<string, unknown>;
      return 'blood_group' in payload
        ? {
            error: {
              message: "Could not find the 'blood_group' column of 'profiles' in the schema cache",
            },
          }
        : { error: null, count: 1 };
    };

    const result = await upsertCollectionResult('currentUser', [
      { ...profile, bloodGroup: 'O+' },
    ]);

    expect(result.ok).toBe(true);
    expect(ops()).toEqual(['update', 'update']);
    expect(mock.calls[1].payload).not.toHaveProperty('blood_group');
  });
});

describe('questions writes without ON CONFLICT', () => {
  it('uses the same path for the other column-restricted table', async () => {
    mock.respond = (call: Call) => (call.op === 'update' ? { error: null, count: 1 } : { error: null });

    const result = await upsertCollectionResult('questions', [
      {
        id: 'q1',
        testId: 't1',
        questionText: 'Ray optics Q1',
        correctOptionIndex: 2,
        explanation: 'Because refraction.',
      },
    ]);

    expect(result.ok).toBe(true);
    expect(ops()).toEqual(['update']);
    // The answer key still goes to the base table (INSERT/UPDATE are granted);
    // only SELECT is restricted, and that is what ON CONFLICT needed.
    expect(mock.calls[0].payload).toMatchObject({ correct_option_index: 2 });
  });

  it('writes a whole question bank row-by-row instead of refusing it', async () => {
    // AppContext re-pushes the ENTIRE bank on every change. This used to be
    // capped at 50 rows and anything larger was REFUSED — so a real bank (and
    // the 83-test collection that produced "83 rows would each need their own
    // request") could never sync at all. Changed-row tracking keeps the normal
    // batch tiny; a genuine first-time bulk write is now allowed through, a few
    // requests at a time.
    mock.respond = (call: Call) => (call.op === 'update' ? { error: null, count: 1 } : { error: null });

    const bank = Array.from({ length: 120 }, (_, i) => ({
      id: `q${i}`,
      testId: 't1',
      questionText: `Question ${i}`,
    }));

    const result = await upsertCollectionResult('questions', bank);

    expect(result.ok).toBe(true);
    expect(mock.calls).toHaveLength(120);
    expect(new Set(mock.calls.map((c) => c.filter?.value)).size).toBe(120);
  });

  it('still refuses a pathological batch rather than firing thousands of requests', async () => {
    const bank = Array.from({ length: 900 }, (_, i) => ({
      id: `q${i}`,
      testId: 't1',
      questionText: `Question ${i}`,
    }));

    const result = await upsertCollectionResult('questions', bank);

    expect(result.ok).toBe(false);
    expect(result.error).toMatch(/900 rows/);
    expect(mock.calls).toHaveLength(0);
  });
});

describe('self-healing: a table that starts refusing ON CONFLICT', () => {
  it('rewrites the batch as UPDATE/INSERT in the same call and remembers', async () => {
    mock.respond = (call: Call) => {
      if (call.op === 'upsert') {
        return { error: { message: 'permission denied for table bookmarks', code: '42501' } };
      }
      return call.op === 'update' ? { error: null, count: 1 } : { error: null };
    };

    const result = await upsertCollectionResult('bookmarks', [
      { id: 'bm1', userId: 'u1', questionId: 'q1' },
      { id: 'bm2', userId: 'u1', questionId: 'q2' },
    ]);

    expect(result.ok).toBe(true);
    // One doomed upsert, then one statement per row — never a bisection.
    expect(ops()).toEqual(['upsert', 'update', 'update']);
    expect(getTablesWithoutUpsert()).toContain('bookmarks');

    // A later write skips the doomed request entirely.
    mock.calls = [];
    const again = await upsertCollectionResult('bookmarks', [{ id: 'bm3', userId: 'u1' }]);
    expect(again.ok).toBe(true);
    expect(ops()).toEqual(['update']);
  });

  it('leaves ordinary tables on the efficient bulk upsert', async () => {
    const result = await upsertCollectionResult('dailyGoals', [
      { id: 'g1', userId: 'u1', date: '2026-09-12', title: 'Solve 20 Qs' },
      { id: 'g2', userId: 'u1', date: '2026-09-13', title: 'Revise optics' },
    ]);

    expect(result.ok).toBe(true);
    expect(ops()).toEqual(['upsert']);
    expect(mock.calls[0].options).toMatchObject({ onConflict: 'id', defaultToNull: false });
    expect((mock.calls[0].payload as unknown[])).toHaveLength(2);
  });
});
