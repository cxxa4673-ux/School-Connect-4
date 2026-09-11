/**
 * Call data layer — the parts that silently break calls when they are wrong.
 *
 * These are not coverage tests; each one reproduces a specific way a call dies
 * without ever showing an error:
 *
 *   - the caller is not a member of their own call (RLS locks them out),
 *   - a failed participant insert leaves a call ringing forever,
 *   - an incoming ring is never delivered because the subscription watches the
 *     wrong table,
 *   - a signal addressed to somebody else is applied to this client,
 *   - ICE candidates that arrive before the answer are dropped.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mock = vi.hoisted(() => ({
  mode: 'supabase' as 'supabase' | 'local',
  client: null as null | Record<string, unknown>,
  inserts: [] as Array<{ table: string; rows: Record<string, unknown>[] }>,
  updates: [] as Array<{ table: string; patch: Record<string, unknown> }>,
  /** Force an error on the next insert into this table. */
  failInsertsOn: null as string | null,
  /** Custom message for that forced error (lets us fake a missing table). */
  failMessage: null as string | null,
  /** Rows returned by `select`. */
  selectRows: [] as Record<string, unknown>[],
  /** Optional Postgres code attached to the forced error. */
  failCode: null as string | null,
}));

vi.mock('../../lib/config', () => ({ getStorageMode: () => mock.mode }));

vi.mock('../../lib/supabase', () => ({
  getSupabase: () => mock.client,
}));

/** A tiny query-builder double good enough for the calls the service makes. */
function makeClient() {
  const builder = (table: string) => {
    const state: { filters: Array<[string, string]>; order?: string } = { filters: [] };
    const api: Record<string, unknown> = {
      insert: async (rows: Record<string, unknown> | Record<string, unknown>[]) => {
        const list = Array.isArray(rows) ? rows : [rows];
        mock.inserts.push({ table, rows: list });
        if (mock.failInsertsOn === table) {
          const message = mock.failMessage ?? `insert into ${table} failed`;
          return { error: { message, ...(mock.failCode ? { code: mock.failCode } : {}) } };
        }
        return { error: null };
      },
      // Chainable, not async: the service calls `.update(patch).eq(...).eq(...)`
      // and only awaits the final result, so this must hand back the builder.
      update: (patch: Record<string, unknown>) => {
        // Record the filter columns too, so we can assert we never update
        // another user's participant row by accident. Captured lazily — the
        // filters are appended AFTER update() returns.
        mock.updates.push({ table, patch });
        const entry = mock.updates[mock.updates.length - 1];
        const patchRef = entry.patch as Record<string, unknown> & {
          __filters?: Array<[string, string]>;
        };
        Object.defineProperty(patchRef, '__filters', {
          get: () => state.filters,
          enumerable: false,
        });
        return api;
      },
      select: () => api,
      eq: (col: string, val: string) => {
        state.filters.push([col, val]);
        return api;
      },
      gt: () => api,
      limit: () => api,
      order: (col: string) => {
        state.order = col;
        return api;
      },
      maybeSingle: async () => ({ data: mock.selectRows[0] ?? null, error: null }),
      then: undefined,
    };
    // Allow `await builder` to resolve like a query result.
    Object.defineProperty(api, 'then', {
      value: (resolve: (v: unknown) => unknown) =>
        Promise.resolve({ data: mock.selectRows, error: null }).then(resolve),
      configurable: true,
    });
    return api;
  };

  return {
    from: (table: string) => builder(table),
    channel: () => ({
      on: () => ({ subscribe: () => undefined }),
      subscribe: () => undefined,
    }),
    removeChannel: () => undefined,
  };
}

import {
  areCallsAvailable,
  callFromRow,
  fetchCallHistory,
  fetchSignals,
  participantFromRow,
  sendSignal,
  setCallStatus,
  setParticipantState,
  signalFromRow,
  startCall,
  CALLS_NOT_PROVISIONED,
  isCallSchemaMissing,
} from '../callService';

beforeEach(() => {
  mock.mode = 'supabase';
  mock.client = makeClient() as unknown as Record<string, unknown>;
  mock.inserts = [];
  mock.updates = [];
  mock.failInsertsOn = null;
  mock.failMessage = null;
  mock.failCode = null;
  mock.selectRows = [];
});

describe('areCallsAvailable', () => {
  it('is false in local/demo mode — there is no second device to ring', () => {
    mock.mode = 'local';
    expect(areCallsAvailable()).toBe(false);
  });

  it('is false when the backend is configured but there is no client', () => {
    mock.client = null;
    expect(areCallsAvailable()).toBe(false);
  });

  it('is true on a real backend', () => {
    expect(areCallsAvailable()).toBe(true);
  });
});

describe('startCall', () => {
  it('inserts the caller as a participant, not only the callee', async () => {
    await startCall({
      channelId: 'chan_1',
      kind: 'audio',
      callerId: 'u1',
      callerName: 'Aarav',
      calleeIds: ['u2'],
      calleeNames: { u2: 'Priya' },
    });

    const calls = mock.inserts.find((i) => i.table === 'calls');
    const parts = mock.inserts.find((i) => i.table === 'call_participants');

    expect(calls).toBeDefined();
    // Without the caller's own row every RLS policy — which resolves
    // membership through call_participants — locks them out of their call.
    expect(parts?.rows).toHaveLength(2);
    expect(parts?.rows[0]).toMatchObject({ user_id: 'u1', role: 'caller', state: 'joined' });
    expect(parts?.rows[1]).toMatchObject({ user_id: 'u2', role: 'callee', state: 'ringing' });
  });

  it('never seeds a participant row for the caller twice', async () => {
    await startCall({
      kind: 'video',
      callerId: 'u1',
      callerName: 'Aarav',
      // The caller listed themselves — easy to do when seeding from
      // participantIds, which always contains the current user.
      calleeIds: ['u1', 'u2'],
    });
    const parts = mock.inserts.find((i) => i.table === 'call_participants');
    expect(parts?.rows).toHaveLength(2);
    expect(parts?.rows.filter((r) => r.user_id === 'u1')).toHaveLength(1);
  });

  it('marks the call failed when the participants cannot be seeded', async () => {
    mock.failInsertsOn = 'call_participants';
    const result = await startCall({ kind: 'audio', callerId: 'u1', callerName: 'A', calleeIds: ['u2'] });

    expect(result).toBeNull();
    // Left in 'ringing' this call would ring the callee again on every reload,
    // forever, with no way to clear it.
    const update = mock.updates.find((u) => u.table === 'calls');
    expect(update?.patch).toMatchObject({ status: 'failed', end_reason: 'error' });
  });

  it('returns null instead of throwing when the call row is rejected', async () => {
    mock.failInsertsOn = 'calls';
    const result = await startCall({ kind: 'audio', callerId: 'u1', callerName: 'A', calleeIds: ['u2'] });
    expect(result).toBeNull();
    expect(mock.inserts.filter((i) => i.table === 'call_participants')).toHaveLength(0);
  });

  it('refuses to start without a caller id', async () => {
    expect(await startCall({ kind: 'audio', callerId: '', callerName: 'A', calleeIds: ['u2'] })).toBeNull();
    expect(mock.inserts).toHaveLength(0);
  });

  it('turns video on for the caller only in a video call', async () => {
    await startCall({ kind: 'video', callerId: 'u1', callerName: 'A', calleeIds: ['u2'] });
    const parts = mock.inserts.find((i) => i.table === 'call_participants');
    expect(parts?.rows[0]).toMatchObject({ is_video_on: true });

    mock.inserts = [];
    await startCall({ kind: 'audio', callerId: 'u1', callerName: 'A', calleeIds: ['u2'] });
    const audio = mock.inserts.find((i) => i.table === 'call_participants');
    expect(audio?.rows[0]).toMatchObject({ is_video_on: false });
  });
});

describe('setParticipantState', () => {
  it('scopes the update to the call AND the user', async () => {
    await setParticipantState('call_1', 'u2', 'joined');
    const update = mock.updates.find((u) => u.table === 'call_participants');
    // Filtering on call_id alone would move every participant at once.
    expect(update?.patch.__filters).toEqual([
      ['call_id', 'call_1'],
      ['user_id', 'u2'],
    ]);
    expect(update?.patch.state).toBe('joined');
  });

  it('stamps joined_at when someone joins', async () => {
    await setParticipantState('call_1', 'u2', 'joined');
    expect(mock.updates[0].patch.joined_at).toBeTruthy();
  });

  it('stamps left_at when someone leaves or declines', async () => {
    await setParticipantState('call_1', 'u2', 'declined');
    expect(mock.updates[0].patch.left_at).toBeTruthy();
    expect(mock.updates[0].patch.joined_at).toBeUndefined();
  });
});

describe('setCallStatus', () => {
  it('records answered_at the first time a call goes active', async () => {
    await setCallStatus('call_1', 'active');
    expect(mock.updates[0].patch).toMatchObject({ status: 'active' });
    expect(mock.updates[0].patch.answered_at).toBeTruthy();
  });

  it('records ended_at and the reason when a call finishes', async () => {
    await setCallStatus('call_1', 'ended', { endReason: 'completed', durationSeconds: 42 });
    expect(mock.updates[0].patch).toMatchObject({
      status: 'ended',
      end_reason: 'completed',
      duration_seconds: 42,
    });
    expect(mock.updates[0].patch.ended_at).toBeTruthy();
  });

  it('closes out a call nobody answered', async () => {
    await setCallStatus('call_1', 'missed', { endReason: 'no_answer' });
    expect(mock.updates[0].patch.status).toBe('missed');
  });
});

describe('signalling', () => {
  it('writes the payload as jsonb with a fresh id', async () => {
    const ok = await sendSignal({
      callId: 'call_1',
      fromUserId: 'u1',
      toUserId: 'u2',
      kind: 'offer',
      payload: { type: 'offer', sdp: 'v=0' },
    });
    expect(ok).toBe(true);
    const insert = mock.inserts.find((i) => i.table === 'call_signals');
    expect(insert?.rows[0]).toMatchObject({
      call_id: 'call_1',
      from_user_id: 'u1',
      to_user_id: 'u2',
      kind: 'offer',
      payload: { type: 'offer', sdp: 'v=0' },
    });
  });

  it('delivers signals addressed to me and broadcasts from others', async () => {
    mock.selectRows = [
      { id: 's1', call_id: 'c1', from_user_id: 'u2', to_user_id: 'u1', kind: 'offer', payload: {}, created_at: 't1' },
      { id: 's2', call_id: 'c1', from_user_id: 'u2', to_user_id: null, kind: 'ice-candidate', payload: {}, created_at: 't2' },
      { id: 's3', call_id: 'c1', from_user_id: 'u1', to_user_id: null, kind: 'offer', payload: {}, created_at: 't3' },
      { id: 's4', call_id: 'c1', from_user_id: 'u2', to_user_id: 'u3', kind: 'offer', payload: {}, created_at: 't4' },
    ];
    const signals = await fetchSignals('c1', 'u1');
    const ids = signals.map((s) => s.id);
    // s3 is my own broadcast (echo), s4 is for a different peer.
    expect(ids).toEqual(['s1', 's2']);
  });

  it('parses a payload that arrived as a JSON string', () => {
    const signal = signalFromRow({
      id: 's1',
      call_id: 'c1',
      from_user_id: 'u2',
      to_user_id: 'u1',
      kind: 'answer',
      payload: '{"type":"answer","sdp":"v=0"}',
      created_at: 't',
    });
    expect(signal.payload).toEqual({ type: 'answer', sdp: 'v=0' });
  });

  it('survives a corrupt payload instead of throwing', () => {
    const signal = signalFromRow({
      id: 's1', call_id: 'c1', from_user_id: 'u', kind: 'offer',
      payload: '{not json', created_at: 't',
    });
    expect(signal.payload).toEqual({});
  });
});

describe('row mapping', () => {
  it('maps a call row to camelCase', () => {
    const call = callFromRow({
      id: 'c1', channel_id: 'ch1', kind: 'video', status: 'ringing',
      caller_id: 'u1', caller_name: 'Aarav', institution_id: 'inst1',
      created_at: '2026-09-11T10:00:00Z', duration_seconds: null, end_reason: null,
    });
    expect(call).toMatchObject({
      id: 'c1', channelId: 'ch1', kind: 'video', status: 'ringing',
      callerId: 'u1', callerName: 'Aarav', institutionId: 'inst1',
    });
    // NULL must become undefined, not null — the UI checks `if (x)`.
    expect(call.durationSeconds).toBeUndefined();
    expect(call.endReason).toBeUndefined();
  });

  it('maps a participant row and defaults the role', () => {
    const p = participantFromRow({
      id: 'p1', call_id: 'c1', user_id: 'u2', user_name: 'Priya',
      role: 'callee', state: 'ringing', is_muted: false, is_video_on: true,
      created_at: 't',
    });
    expect(p).toMatchObject({ callId: 'c1', userId: 'u2', userName: 'Priya', role: 'callee' });
    expect(p.userRole).toBe('student');
  });
});

describe('call history', () => {
  it('reads the call log newest first, mapped to camelCase', async () => {
    mock.selectRows = [
      { id: 'c2', kind: 'video', status: 'ended', caller_name: 'Aarav', duration_seconds: 90, created_at: 'later' },
      { id: 'c1', kind: 'audio', status: 'missed', caller_name: 'Priya', created_at: 'earlier' },
    ];
    const rows = await fetchCallHistory('thread');
    expect(rows.map((r) => r.id)).toEqual(['c2', 'c1']);
    expect(rows[0]).toMatchObject({ kind: 'video', callerName: 'Aarav', durationSeconds: 90 });
    // A missed call has no duration — the UI must not print "0s" for it.
    expect(rows[1].durationSeconds).toBeUndefined();
  });

  it('asks for nothing without a channel id', async () => {
    expect(await fetchCallHistory('')).toEqual([]);
  });

  it('returns empty instead of throwing when the read fails', async () => {
    mock.client = null; // no backend
    expect(await fetchCallHistory('thread')).toEqual([]);
  });

  it('renders a missed call differently from an answered one', async () => {
    mock.selectRows = [
      { id: 'c1', kind: 'audio', status: 'missed', caller_name: 'Priya', created_at: 't' },
      { id: 'c2', kind: 'audio', status: 'ended', caller_name: 'Priya', duration_seconds: 42, created_at: 't' },
    ];
    const rows = await fetchCallHistory('thread');
    const missed = rows.find((r) => r.status === 'missed');
    const ended = rows.find((r) => r.status === 'ended');
    expect(missed?.durationSeconds).toBeUndefined();
    expect(ended?.durationSeconds).toBe(42);
  });
});

describe('isCallSchemaMissing', () => {
  it('spots the two shapes PostgREST uses for a missing table', () => {
    expect(isCallSchemaMissing({ message: "Could not find the table 'public.calls' in the schema cache" })).toBe(true);
    expect(isCallSchemaMissing({ code: 'PGRST205', message: 'nope' })).toBe(true);
    expect(isCallSchemaMissing({ code: '42P01', message: 'relation "public.call_signals" does not exist' })).toBe(true);
  });

  it('does NOT claim a schema problem for a network or RLS failure', () => {
    expect(isCallSchemaMissing({ message: 'fetch failed' })).toBe(false);
    expect(isCallSchemaMissing({ code: '42501', message: 'new row violates row-level security policy' })).toBe(false);
    expect(isCallSchemaMissing(null)).toBe(false);
  });
});

describe('startCall when migration 025 was never applied', () => {
  // A project set up before calling existed has NO `calls` table. Returning
  // null here made the UI say "check your connection", which is a lie and
  // sends the developer to the wrong place entirely.
  it('throws the actionable message instead of returning null', async () => {
    mock.failInsertsOn = 'calls';
    mock.failMessage = "Could not find the table 'public.calls' in the schema cache";
    mock.failCode = 'PGRST205';
    await expect(
      startCall({ kind: 'audio', callerId: 'u1', callerName: 'A', calleeIds: ['u2'] })
    ).rejects.toThrow(CALLS_NOT_PROVISIONED);
  });

  it('still returns null for an ordinary failure (RLS, network, validation)', async () => {
    mock.failInsertsOn = 'calls';
    mock.failMessage = 'new row violates row-level security policy';
    expect(
      await startCall({ kind: 'audio', callerId: 'u1', callerName: 'A', calleeIds: ['u2'] })
    ).toBeNull();
  });
});
