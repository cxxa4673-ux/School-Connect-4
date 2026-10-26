/**
 * Supabase client singleton.
 *
 * This module exports a single lazy client so no code ever duplicates the
 * connection. It is `null` when Supabase is NOT configured (demo/local mode),
 * and all callers must handle that gracefully (the data + auth services do).
 *
 * NEVER import the `client` directly in components. Use the services in
 * `src/services/*` which wrap this and provide the localStorage fallback.
 */

import { logger } from './logger';
import { createClient, SupabaseClient, Session } from '@supabase/supabase-js';
import { getSupabaseUrl, getSupabaseAnonKey } from './config';
import { ChatChannel, ChatMessage } from '../types';
import { isBrowserOnline } from './networkStatus';
import { planChannelClose } from './realtimeClose';

let client: SupabaseClient | null = null;
/** The credentials the cached client was built with, so a runtime config
 *  change (GET /api/public-config landing after the first call) rebuilds the
 *  client instead of silently reusing a null/other-project one. */
let clientUrl = '';
let clientKey = '';

/** Lazily create (and cache) the Supabase client, or return null. */
export function getSupabase(): SupabaseClient | null {
  const url = getSupabaseUrl();
  const key = getSupabaseAnonKey();
  if (!url || !key) {
    client = null;
    clientUrl = '';
    clientKey = '';
    return null;
  }
  if (client && clientUrl === url && clientKey === key) return client;

  if (client) {
    // A rebuilt client must not leave the previous socket open: the old
    // connection would keep reconnecting to a project the app is no longer
    // using, and its channels would stay bound to dead handlers.
    try {
      void client.removeAllChannels();
    } catch {
      /* already gone */
    }
  }

  client = createClient(url, key, {
    auth: {
      // Keep the session in localStorage so a refresh doesn't log the user out.
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  });
  clientUrl = url;
  clientKey = key;

  return client;
}

/**
 * A THROWAWAY client for one-shot credential checks.
 *
 * `getSupabase()` builds its client with `persistSession: true`, so calling
 * `signInWithPassword` on it REPLACES the stored session and rotates the
 * refresh token — a heavy, visible side effect for something as small as
 * "is this password right?". It also fires a `SIGNED_IN` auth event, which
 * every `onAuthStateChange` subscriber reacts to.
 *
 * This client authenticates against the same project but persists nothing and
 * refreshes nothing, so a password check stays a read-only round trip.
 *
 * NOT cached on purpose: it is created per call and garbage collected, so a
 * half-finished auth object can never linger between checks.
 */
export function createEphemeralAuthClient(): SupabaseClient | null {
  const url = getSupabaseUrl();
  const key = getSupabaseAnonKey();
  if (!url || !key) return null;

  return createClient(url, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}

/** snake_case → camelCase (mirrors dataService's dbToRow mapping). */
function snakeToCamelRow(row: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(row)) {
    out[k.replace(/_([a-z])/g, (_, c) => c.toUpperCase())] = v;
  }
  return out;
}

/**
 * Subscribe to new rows in `chat_messages` so messages sent by OTHER users
 * (e.g. a teacher replying to a student from a different device) appear in
 * this client's state in real time.
 *
 * Returns an unsubscribe function — call it on unmount to avoid leaking the
 * Realtime socket/channel.
 */
/**
 * Remove a channel without hanging up a socket mid-handshake.
 *
 * `supabase.removeChannel()` on a JOINING channel is what produced
 * `WebSocket is closed before the connection is established`: the chat
 * subscriptions sit behind `isAuthenticated`, which flips during the auth
 * bootstrap, and every flip destroyed a socket that had only just started
 * dialling. The removal now waits for the channel to settle (see
 * `realtimeClose.ts`).
 */
export function closeChannelSettled(
  supabase: SupabaseClient,
  channel: ReturnType<SupabaseClient['channel']>,
  state: { status: string | null }
): void {
  const startedAt = Date.now();
  const step = () => {
    const plan = planChannelClose(state.status, Date.now() - startedAt);
    if (plan.action === 'remove') {
      try {
        void supabase.removeChannel(channel);
      } catch {
        /* already removed */
      }
      return;
    }
    setTimeout(step, plan.delayMs);
  };
  step();
}

/**
 * Map a Realtime channel status onto the three states the UI can explain.
 * Anything that is not a healthy subscription means the socket is not carrying
 * chat traffic, so the app falls back to polling and says so.
 */
export function realtimeStatusLabel(status: string): 'live' | 'connecting' | 'offline' {
  if (status === 'SUBSCRIBED') return 'live';
  if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') return 'offline';
  return 'connecting';
}

export function subscribeToChatMessages(
  onEvent: (message: ChatMessage, event: 'INSERT' | 'UPDATE') => void,
  onStatus?: (status: 'live' | 'connecting' | 'offline') => void
): () => void {
  const supabase = getSupabase();
  if (!supabase || !isBrowserOnline()) {
    if (supabase) onStatus?.('offline');
    return () => {};
  }

  const channel = supabase.channel('chat_messages_changes');
  const lifecycle: { status: string | null } = { status: null };
  let active = true;
  const handle = (
    payload: { new?: Record<string, unknown> | null },
    event: 'INSERT' | 'UPDATE'
  ) => {
    if (!payload?.new) return;
    const mapped = snakeToCamelRow(payload.new as Record<string, unknown>) as unknown as ChatMessage;
    // DB timestamps are ISO strings; format them the same way local messages
    // do. Guarded because a row written by an older client may hold the
    // display string ("10:34 AM") instead, which is not parseable.
    if (mapped.timestamp) {
      const parsed = new Date(mapped.timestamp);
      if (!Number.isNaN(parsed.getTime())) {
        mapped.timestamp = parsed.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      }
    }
    onEvent(mapped, event);
  };

  // INSERT carries new messages from OTHER users. UPDATE carries edits,
  // recalls and reactions to already-delivered messages — without it, a peer
  // editing/recalling a message would never update this device live.
  channel
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'chat_messages' }, (p) => handle(p, 'INSERT'))
    .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'chat_messages' }, (p) => handle(p, 'UPDATE'))
    .subscribe((status) => {
      lifecycle.status = String(status);
      if (active) onStatus?.(realtimeStatusLabel(status));
    });

  return () => {
    active = false;
    closeChannelSettled(supabase, channel, lifecycle);
  };
}

/**
 * Subscribe to `chat_channels` rows appearing or becoming visible to this
 * account, so a conversation created by ANOTHER user (someone who added you by
 * unique ID) shows up in real time.
 *
 * It listens to BOTH INSERT and UPDATE: a new DM is usually created by the
 * sender and then patched a moment later to add the peer's real UID to
 * `participant_ids`. At INSERT time the peer is not yet a participant (RLS hides
 * it from them), but the follow-up UPDATE that adds them is exactly what their
 * open client must hear. RLS filters the stream to rows this account can see.
 *
 * Returns an unsubscribe function.
 */
export function subscribeToNewChannels(
  onChannel: (channel: ChatChannel) => void,
  onStatus?: (status: 'live' | 'connecting' | 'offline') => void
): () => void {
  const supabase = getSupabase();
  if (!supabase || !isBrowserOnline()) {
    if (supabase) onStatus?.('offline');
    return () => {};
  }

  const channel = supabase.channel('chat_channels_changes');
  const lifecycle: { status: string | null } = { status: null };
  let active = true;
  const handle = (payload: { new?: Record<string, unknown> | null }) => {
    if (!payload?.new) return;
    onChannel(snakeToCamelRow(payload.new as Record<string, unknown>) as unknown as ChatChannel);
  };
  channel
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'chat_channels' }, handle)
    .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'chat_channels' }, handle)
    .subscribe((status) => {
      lifecycle.status = String(status);
      if (active) onStatus?.(realtimeStatusLabel(status));
    });

  return () => {
    active = false;
    closeChannelSettled(supabase, channel, lifecycle);
  };
}

export interface TypingPeer {
  channelId: string;
  userId: string;
  name: string;
  at: number;
}

/**
 * Ephemeral "typing…" presence over Supabase Realtime broadcast.
 *
 * Broadcast is deliberately used instead of a table: a typing indicator is a
 * few hundred bytes of state nobody should ever read back, and it must not be
 * written into `chat_messages`. Returns null when Supabase is not configured,
 * so callers stay mode-agnostic.
 */
export function createTypingPresence(opts: {
  userId: string;
  name: string;
  /** L3: scope — one topic per conversation. The old single global topic let
   *  EVERY signed-in client observe everyone's typing signals. */
  channelId: string;
  onPeer: (peer: TypingPeer) => void;
}): { publish: (channelId: string, name?: string) => void; close: () => void } | null {
  const supabase = getSupabase();
  if (!supabase || !opts.channelId || !isBrowserOnline()) return null;

  const channel = supabase.channel(`sc_typing_${opts.channelId}`, {
    config: { broadcast: { self: false } },
  });

  channel.on('broadcast', { event: 'typing' }, ({ payload }) => {
    if (!payload || typeof payload !== 'object') return;
    const peer = payload as TypingPeer;
    if (peer.userId === opts.userId) return;
    opts.onPeer(peer);
  });

  const lifecycle: { status: string | null } = { status: null };
  const subscription = channel.subscribe((status: string) => {
    lifecycle.status = String(status);
  });

  return {
    publish: (channelId: string, name?: string) => {
      try {
        void channel.send({
          type: 'broadcast',
          event: 'typing',
          payload: { channelId, userId: opts.userId, name: name || opts.name, at: Date.now() },
        });
      } catch {
        /* presence is cosmetic — never surface a failure to the user */
      }
    },
    close: () => {
      const sub = subscription as { unsubscribe?: () => void } | null;
      if (sub && typeof sub.unsubscribe === 'function') {
        sub.unsubscribe();
      }
      closeChannelSettled(supabase, channel, lifecycle);
    },
  };
}

/**
 * Real online-presence over Supabase Realtime presence-state.
 *
 * Every signed-in client tracks its own auth uid on ONE shared channel; the
 * `sync` event then lists exactly who is connected right now. The chat UI
 * shows a green dot ONLY for those ids — no more hardcoded "Online" flags
 * from seed data. Returns null when Supabase is not configured (local/demo
 * mode shows no dots at all, which is the honest state there).
 */
export function createOnlinePresence(opts: {
  userId: string;
  /** L3: scope — presence is tracked per open conversation. The old single
   *  global channel exposed the platform-wide online roster (every user id) to
   *  every signed-in client. */
  channelId: string;
  onSync: (onlineUserIds: string[]) => void;
}): { close: () => void } | null {
  const supabase = getSupabase();
  if (!supabase || !opts.userId || !opts.channelId || !isBrowserOnline()) return null;

  const channel = supabase.channel(`sc_online_${opts.channelId}`, {
    config: { presence: { key: opts.userId } },
  });

  const emit = () => {
    try {
      const state = channel.presenceState() as Record<string, { user_id?: string }[]>;
      const ids = new Set<string>();
      for (const metas of Object.values(state)) {
        for (const m of metas || []) {
          if (m && m.user_id) ids.add(String(m.user_id));
        }
      }
      opts.onSync([...ids]);
    } catch {
      /* presence is cosmetic — never surface a failure to the user */
    }
  };

  const lifecycle: { status: string | null } = { status: null };
  channel.on('presence', { event: 'sync' }, emit);
  channel.subscribe((status) => {
    lifecycle.status = String(status);
    if (status === 'SUBSCRIBED') {
      try {
        void channel.track({ user_id: opts.userId, at: Date.now() });
      } catch {
        /* cosmetic */
      }
    }
  });

  return {
    close: () => closeChannelSettled(supabase, channel, lifecycle),
  };
};

/**
 * Supabase auth event types we care about (subset of GoTrue's full enum).
 */
export type AuthChangeEvent =
  | 'INITIAL_SESSION'
  | 'SIGNED_IN'
  | 'SIGNED_OUT'
  | 'TOKEN_REFRESHED'
  | 'USER_UPDATED'
  | 'PASSWORD_RECOVERY'
  | 'MFA_CHALLENGE_VERIFIED';

/**
 * Subscribe to Supabase Auth state changes so the app reacts to sign-in /
 * sign-out and the Google OAuth redirect callback. Returns an unsubscriber.
 * In demo mode (no Supabase) it is a no-op.
 *
 * The `event` type is passed through so the handler can distinguish between a
 * deliberate sign-out (SIGNED_OUT) and a transient token-refresh failure
 * (which also fires SIGNED_OUT but the session may still be recoverable).
 */
export function subscribeAuth(
  onSession: (session: Session | null, event: AuthChangeEvent) => void | Promise<void>
): () => void {
  const supabase = getSupabase();
  if (!supabase) return () => {};

  let active = true;
  const { data } = supabase.auth.onAuthStateChange((event, session) => {
    /**
     * IMPORTANT: return from Supabase's callback synchronously.
     *
     * auth-js holds an internal auth lock while it notifies subscribers. Our
     * AppContext handler hydrates the profile and verifies the session, which
     * call Supabase again. Awaiting that work inside this callback can therefore
     * deadlock the lock: `signInWithPassword()` never resolves, the Login button
     * spins forever, and auth appears not to work despite valid credentials.
     * Supabase explicitly recommends deferring follow-up client calls out of an
     * `onAuthStateChange` callback for this reason.
     */
    setTimeout(() => {
      if (!active) return;
      try {
        void Promise.resolve(onSession(session, event as AuthChangeEvent)).catch((err) => {
          logger.warn('[auth] deferred auth-state handler failed:', err);
        });
      } catch (err) {
        logger.warn('[auth] deferred auth-state handler failed:', err);
      }
    }, 0);
  });

  return () => {
    active = false;
    data.subscription.unsubscribe();
  };
}

