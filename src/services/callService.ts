/**
 * Voice / video calls — data layer.
 *
 * Talks to the three tables created by
 * `supabase/migrations/025_voice_calls.sql`: `calls`, `call_participants`,
 * `call_signals`. Deliberately React-free so it can be unit-tested against a
 * fake client (see src/services/__tests__/callService.test.ts); the React /
 * WebRTC half lives in src/lib/webrtc.ts and src/context/CallContext.tsx.
 *
 * Two rules shape everything here:
 *
 *  1. A call only exists between REGISTERED accounts on a real backend. In
 *     local/demo mode there is no second device to ring, so every entry point
 *     returns `null` instead of faking a call — the same honesty the chat layer
 *     adopted with its "This device only" chip. Pretending to dial would look
 *     like a broken call; saying "needs a backend" is true.
 *
 *  2. Signalling goes THROUGH the database (`call_signals`) rather than
 *     Realtime broadcast. Broadcast would be lighter, but it is fire-and-forget:
 *     a peer whose socket drops for two seconds during the offer/answer dance
 *     loses the SDP and the call never connects. A row can be re-read
 *     (`fetchSignalsSince`) so a late joiner still completes the handshake.
 */

import { logger } from '../lib/logger';
import { getSupabase, closeChannelSettled } from '../lib/supabase';
import { getStorageMode } from '../lib/config';
import { uniqueLocalId } from '../lib/localId';
import { isBrowserOnline } from '../lib/networkStatus';
import {
  CallEndReason,
  CallKind,
  CallParticipantEntry,
  CallParticipantState,
  CallRecord,
  CallSignal,
  CallSignalKind,
  CallStatus,
  UserRole,
} from '../types';

/**
 * Shown when the call tables do not exist on the backend.
 *
 * This is the single most likely failure in the wild: migration 025 is additive
 * and optional-by-history, so a project set up before calling existed has no
 * `calls` table at all. PostgREST answers with `PGRST205 / 42P01`, and without
 * this the UI says "check your connection" — which sends the developer hunting
 * in completely the wrong place.
 */
export const CALLS_NOT_PROVISIONED =
  'Calling is not set up on this project yet. Ask your administrator to enable calls, then try again.';

/**
 * Does this error mean "the call tables are missing" (as opposed to a dropped
 * network, an RLS refusal, or a validation failure)?
 */
export function isCallSchemaMissing(error: unknown): boolean {
  const source = (error ?? {}) as { message?: string; code?: string };
  // PostgREST splits the two: `code` carries PGRST205 / 42P01 while `message`
  // carries the human text. Check both, or a terse error is read as a network
  // failure and the developer is sent hunting in the wrong place.
  const haystack = `${source.code ?? ''} ${source.message ?? (typeof error === 'string' ? error : '')}`;
  return (
    /PGRST205/i.test(haystack) ||
    /\b42P01\b/i.test(haystack) ||
    /could not find the table/i.test(haystack) ||
    /relation .*(calls|call_participants|call_signals).* does not exist/i.test(haystack)
  );
}

/** True when calls can actually connect (real backend, real account). */
export function areCallsAvailable(): boolean {
  return getStorageMode() === 'supabase' && Boolean(getSupabase());
}

// ---------------------------------------------------------------------------
// Row mapping (snake_case ⇄ camelCase)
// ---------------------------------------------------------------------------

type Row = Record<string, unknown>;

const toCamel = (row: Row): Row => {
  const out: Row = {};
  for (const [k, v] of Object.entries(row)) {
    out[k.replace(/_([a-z])/g, (_, c: string) => c.toUpperCase())] = v;
  }
  return out;
};

const toSnake = (obj: Row): Row => {
  const out: Row = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v === undefined) continue;
    out[k.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`)] = v;
  }
  return out;
};

export function callFromRow(row: Row): CallRecord {
  const r = toCamel(row);
  return {
    id: String(r.id),
    channelId: r.channelId == null ? undefined : String(r.channelId),
    kind: (r.kind as CallKind) || 'audio',
    status: (r.status as CallStatus) || 'ringing',
    callerId: String(r.callerId ?? ''),
    callerName: String(r.callerName ?? ''),
    institutionId: r.institutionId == null ? undefined : String(r.institutionId),
    createdAt: String(r.createdAt ?? new Date().toISOString()),
    answeredAt: r.answeredAt == null ? undefined : String(r.answeredAt),
    endedAt: r.endedAt == null ? undefined : String(r.endedAt),
    durationSeconds: r.durationSeconds == null ? undefined : Number(r.durationSeconds),
    endReason: r.endReason == null ? undefined : (r.endReason as CallEndReason),
  };
}

export function participantFromRow(row: Row): CallParticipantEntry {
  const r = toCamel(row);
  return {
    id: String(r.id),
    callId: String(r.callId),
    userId: String(r.userId),
    userName: String(r.userName ?? ''),
    userRole: (r.userRole as UserRole) || 'student',
    role: r.role === 'caller' ? 'caller' : 'callee',
    state: (r.state as CallParticipantState) || 'invited',
    isMuted: Boolean(r.isMuted),
    isVideoOn: Boolean(r.isVideoOn),
    joinedAt: r.joinedAt == null ? undefined : String(r.joinedAt),
    leftAt: r.leftAt == null ? undefined : String(r.leftAt),
    createdAt: String(r.createdAt ?? new Date().toISOString()),
  };
}

export function signalFromRow(row: Row): CallSignal {
  const r = toCamel(row);
  return {
    id: String(r.id),
    callId: String(r.callId),
    fromUserId: String(r.fromUserId),
    toUserId: r.toUserId == null ? undefined : String(r.toUserId),
    kind: (r.kind as CallSignalKind) || 'offer',
    // `payload` is jsonb; a client on an older schema may send it as a string.
    payload:
      typeof r.payload === 'string' ? safeParse(r.payload) : ((r.payload as Record<string, unknown>) ?? {}),
    createdAt: String(r.createdAt ?? new Date().toISOString()),
  };
}

function safeParse(text: string): Record<string, unknown> {
  try {
    const parsed = JSON.parse(text);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

// ---------------------------------------------------------------------------
// Creating and updating a call
// ---------------------------------------------------------------------------

export interface StartCallInput {
  channelId?: string;
  kind: CallKind;
  callerId: string;
  callerName: string;
  callerRole?: UserRole;
  /** Everyone else who should ring. Empty = ring nobody (harmless, but odd). */
  calleeIds: string[];
  /** id → display name, so the ring screen shows a name without a join. */
  calleeNames?: Record<string, string>;
  calleeRoles?: Record<string, UserRole>;
  institutionId?: string;
}

export interface StartedCall {
  call: CallRecord;
  participants: CallParticipantEntry[];
}

/**
 * Create the `calls` row and seed one `call_participants` row per person.
 *
 * The caller's own participant row is inserted too — without it the caller is
 * not a member of their own call, and every RLS policy (which resolves
 * membership through `call_participants`) would lock them out of their own row.
 */
export async function startCall(input: StartCallInput): Promise<StartedCall | null> {
  const supabase = getSupabase();
  if (!supabase || !input.callerId) return null;

  const callId = uniqueLocalId('call');
  const now = new Date().toISOString();

  const callRow = toSnake({
    id: callId,
    channelId: input.channelId,
    kind: input.kind,
    status: 'ringing',
    callerId: input.callerId,
    callerName: input.callerName,
    institutionId: input.institutionId,
    createdAt: now,
  });

  const { error: callError } = await supabase.from('calls').insert(callRow);
  if (callError) {
    logger.warn('[calls] could not create the call:', callError.message);
    if (isCallSchemaMissing(callError)) throw new Error(CALLS_NOT_PROVISIONED);
    return null;
  }

  const rows = [
    toSnake({
      id: uniqueLocalId('cp'),
      callId,
      userId: input.callerId,
      userName: input.callerName,
      userRole: input.callerRole ?? 'student',
      role: 'caller',
      state: 'joined',
      isMuted: false,
      isVideoOn: input.kind === 'video',
      joinedAt: now,
      createdAt: now,
    }),
    ...input.calleeIds
      .filter((id) => id && id !== input.callerId)
      .map((id) =>
        toSnake({
          id: uniqueLocalId('cp'),
          callId,
          userId: id,
          userName: input.calleeNames?.[id] ?? '',
          userRole: input.calleeRoles?.[id] ?? 'student',
          role: 'callee',
          state: 'ringing',
          isMuted: false,
          isVideoOn: input.kind === 'video',
          createdAt: now,
        })
      ),
  ];

  const { error: partError } = await supabase.from('call_participants').insert(rows);
  if (partError) {
    // The call row exists but nobody can join it — mark it failed so it does
    // not sit in "ringing" forever and keep ringing the callee on every reload.
    logger.warn('[calls] could not seed participants:', partError.message);
    if (isCallSchemaMissing(partError)) throw new Error(CALLS_NOT_PROVISIONED);
    await supabase
      .from('calls')
      .update({ status: 'failed', ended_at: new Date().toISOString(), end_reason: 'error' })
      .eq('id', callId);
    return null;
  }

  return {
    call: callFromRow(callRow),
    participants: rows.map(participantFromRow),
  };
}

/** Flip a participant's state (ringing → joined / declined / missed / left). */
export async function setParticipantState(
  callId: string,
  userId: string,
  state: CallParticipantState
): Promise<boolean> {
  const supabase = getSupabase();
  if (!supabase) return false;

  const patch: Row = { state };
  const now = new Date().toISOString();
  if (state === 'joined') patch.joinedAt = now;
  if (state === 'left' || state === 'declined' || state === 'missed') patch.leftAt = now;

  const { error } = await supabase
    .from('call_participants')
    .update(toSnake(patch))
    .eq('call_id', callId)
    .eq('user_id', userId);

  if (error) logger.warn('[calls] participant update failed:', error.message);
  return !error;
}

/** Mute / camera toggles — only ever touches YOUR OWN row (RLS enforces it). */
export async function setParticipantMedia(
  callId: string,
  userId: string,
  media: { isMuted?: boolean; isVideoOn?: boolean }
): Promise<boolean> {
  const supabase = getSupabase();
  if (!supabase) return false;
  const { error } = await supabase
    .from('call_participants')
    .update(toSnake(media))
    .eq('call_id', callId)
    .eq('user_id', userId);
  return !error;
}

/**
 * Update the shared call row.
 *
 * `answeredAt` is set automatically the first time the call goes active — a
 * caller who forgets to send it would otherwise produce a call with no answer
 * time but a duration, which reads as a bug in the history list.
 */
export async function setCallStatus(
  callId: string,
  status: CallStatus,
  opts: { endReason?: CallEndReason; durationSeconds?: number } = {}
): Promise<boolean> {
  const supabase = getSupabase();
  if (!supabase) return false;

  const patch: Row = { status, ...opts };
  if (status === 'active') patch.answeredAt = new Date().toISOString();
  if (status === 'ended' || status === 'missed' || status === 'declined' || status === 'failed') {
    patch.endedAt = new Date().toISOString();
  }

  const { error } = await supabase.from('calls').update(toSnake(patch)).eq('id', callId);
  if (error) logger.warn('[calls] status update failed:', error.message);
  return !error;
}

// ---------------------------------------------------------------------------
// WebRTC signalling
// ---------------------------------------------------------------------------

export interface SendSignalInput {
  callId: string;
  fromUserId: string;
  /** Omit to broadcast to every other participant. */
  toUserId?: string;
  kind: CallSignalKind;
  payload: Record<string, unknown>;
}

export async function sendSignal(input: SendSignalInput): Promise<boolean> {
  const supabase = getSupabase();
  if (!supabase) return false;

  const { error } = await supabase.from('call_signals').insert(
    toSnake({
      id: uniqueLocalId('sig'),
      callId: input.callId,
      fromUserId: input.fromUserId,
      toUserId: input.toUserId,
      kind: input.kind,
      payload: input.payload,
      createdAt: new Date().toISOString(),
    })
  );
  if (error) logger.warn('[calls] signal send failed:', error.message);
  return !error;
}

/**
 * Signals addressed to `userId` (or broadcast) in a call, oldest first.
 *
 * `since` lets a client that briefly lost its socket drain what it missed
 * instead of missing the offer and hanging up on a call that would have worked.
 */
export async function fetchSignals(
  callId: string,
  userId: string,
  since?: string
): Promise<CallSignal[]> {
  const supabase = getSupabase();
  if (!supabase) return [];

  let query = supabase
    .from('call_signals')
    .select('*')
    .eq('call_id', callId)
    .order('created_at', { ascending: true });

  if (since) query = query.gt('created_at', since);

  const { data, error } = await query;
  if (error || !data) return [];

  return (data as Row[])
    .map(signalFromRow)
    // Either addressed to me, or a broadcast from somebody who is not me.
    .filter((s) => s.toUserId === userId || (s.toUserId == null && s.fromUserId !== userId));
}

// ---------------------------------------------------------------------------
// Realtime subscriptions
// ---------------------------------------------------------------------------

export interface CallEventHandlers {
  /** A call row changed (ringing → active → ended). */
  onCall?: (call: CallRecord) => void;
  /** A participant row changed (someone joined / declined / muted). */
  onParticipant?: (participant: CallParticipantEntry) => void;
  /** A signalling row arrived. */
  onSignal?: (signal: CallSignal) => void;
  onStatus?: (status: 'live' | 'connecting' | 'offline') => void;
}

function realtimeLabel(status: string): 'live' | 'connecting' | 'offline' {
  if (status === 'SUBSCRIBED') return 'live';
  if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') return 'offline';
  return 'connecting';
}

/**
 * Listen for calls addressed to `userId`.
 *
 * This is what makes the phone RING on the callee's open tab. It watches
 * `call_participants` — not `calls` — because the participant row is the only
 * place that says *this* account was invited; RLS hides the parent call row
 * until a participant row names you, so subscribing to `calls` alone would
 * never fire for an incoming ring.
 */
export function subscribeToIncomingCalls(
  userId: string,
  handlers: CallEventHandlers
): () => void {
  const supabase = getSupabase();
  if (!supabase || !userId || !isBrowserOnline()) {
    if (supabase && userId) handlers.onStatus?.('offline');
    return () => {};
  }

  const channel = supabase.channel(`calls_incoming_${userId}`);
  const lifecycle: { status: string | null } = { status: null };
  let active = true;

  channel.on(
    'postgres_changes',
    { event: 'INSERT', schema: 'public', table: 'call_participants' },
    (payload) => {
      const row = (payload.new ?? {}) as Row;
      // RLS already filters the stream, but the client filter keeps the
      // handler honest if the subscription is ever widened.
      if (row.user_id !== userId) return;
      if (row.role !== 'callee') return;
      handlers.onParticipant?.(participantFromRow(row));
    }
  );

  channel.subscribe((status) => {
    lifecycle.status = String(status);
    if (active) handlers.onStatus?.(realtimeLabel(status));
  });

  return () => {
    active = false;
    // A ring subscription that is still dialling must not be hung up
    // mid-handshake: that is the "WebSocket is closed before the connection is
    // established" error, and in a call it means the phone never rings.
    closeChannelSettled(supabase, channel, lifecycle);
  };
}

/** Watch one call end-to-end: its row, its participants, and its signals. */
export function subscribeToCall(callId: string, handlers: CallEventHandlers): () => void {
  const supabase = getSupabase();
  if (!supabase || !callId || !isBrowserOnline()) {
    if (supabase && callId) handlers.onStatus?.('offline');
    return () => {};
  }

  const channel = supabase.channel(`call_${callId}`);
  const lifecycle: { status: string | null } = { status: null };
  let active = true;

  channel.on(
    'postgres_changes',
    { event: 'UPDATE', schema: 'public', table: 'calls', filter: `id=eq.${callId}` },
    (payload) => {
      if (payload.new) handlers.onCall?.(callFromRow(payload.new as Row));
    }
  );

  channel.on(
    'postgres_changes',
    { event: 'UPDATE', schema: 'public', table: 'call_participants', filter: `call_id=eq.${callId}` },
    (payload) => {
      if (payload.new) handlers.onParticipant?.(participantFromRow(payload.new as Row));
    }
  );

  channel.on(
    'postgres_changes',
    { event: 'INSERT', schema: 'public', table: 'call_signals', filter: `call_id=eq.${callId}` },
    (payload) => {
      if (payload.new) handlers.onSignal?.(signalFromRow(payload.new as Row));
    }
  );

  channel.subscribe((status) => {
    lifecycle.status = String(status);
    if (active) handlers.onStatus?.(realtimeLabel(status));
  });

  return () => {
    active = false;
    // A ring subscription that is still dialling must not be hung up
    // mid-handshake: that is the "WebSocket is closed before the connection is
    // established" error, and in a call it means the phone never rings.
    closeChannelSettled(supabase, channel, lifecycle);
  };
}

/** The call row a participant row belongs to (used right after the ring fires). */
export async function fetchCallById(callId: string): Promise<CallRecord | null> {
  const supabase = getSupabase();
  if (!supabase) return null;
  const { data, error } = await supabase.from('calls').select('*').eq('id', callId).maybeSingle();
  if (error || !data) return null;
  return callFromRow(data as Row);
}

/** Everyone invited to a call, so the ring screen can show who is on it. */
export async function fetchParticipants(callId: string): Promise<CallParticipantEntry[]> {
  const supabase = getSupabase();
  if (!supabase) return [];
  const { data, error } = await supabase
    .from('call_participants')
    .select('*')
    .eq('call_id', callId)
    .order('created_at', { ascending: true });
  if (error || !data) return [];
  return (data as Row[]).map(participantFromRow);
}

/**
 * Recent calls for one conversation, newest first.
 *
 * Everything needed to render it (`status`, `duration_seconds`, `end_reason`,
 * `caller_name`) lives on the `calls` row, so this is a single read with no
 * join. RLS (`call_member_select`) already limits it to calls this account was
 * part of, so there is no extra filter to get wrong here.
 */
export async function fetchCallHistory(channelId: string, limit = 25): Promise<CallRecord[]> {
  const supabase = getSupabase();
  if (!supabase || !channelId) return [];

  const { data, error } = await supabase
    .from('calls')
    .select('*')
    .eq('channel_id', channelId)
    .order('created_at', { ascending: false })
    .limit(limit);

  if (error || !data) return [];
  return (data as Row[]).map(callFromRow);
}
