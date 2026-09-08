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

import { createClient, SupabaseClient, Session } from '@supabase/supabase-js';
import { getSupabaseUrl, getSupabaseAnonKey } from './config';
import { ChatChannel, ChatMessage } from '../types';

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
export function subscribeToChatMessages(
  onInsert: (message: ChatMessage) => void
): () => void {
  const supabase = getSupabase();
  if (!supabase) return () => {};

  const channel = supabase.channel('chat_messages_changes');

  channel
    .on(
      'postgres_changes',
      { event: 'INSERT', schema: 'public', table: 'chat_messages' },
      (payload) => {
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
        onInsert(mapped);
      }
    )
    .subscribe();

  return () => {
    supabase.removeChannel(channel);
  };
}

/**
 * Subscribe to new `chat_channels` rows so a conversation created by ANOTHER
 * user (someone who added you by unique ID) appears in this client's list in
 * real time — the sender's client and this one converge on the same channel.
 * RLS already filters the stream to rows this account is a participant of.
 *
 * Returns an unsubscribe function.
 */
export function subscribeToNewChannels(onInsert: (channel: ChatChannel) => void): () => void {
  const supabase = getSupabase();
  if (!supabase) return () => {};

  const channel = supabase.channel('chat_channels_changes');
  channel
    .on(
      'postgres_changes',
      { event: 'INSERT', schema: 'public', table: 'chat_channels' },
      (payload) => {
        onInsert(snakeToCamelRow(payload.new as Record<string, unknown>) as unknown as ChatChannel);
      }
    )
    .subscribe();

  return () => {
    supabase.removeChannel(channel);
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
  onPeer: (peer: TypingPeer) => void;
}): { publish: (channelId: string, name?: string) => void; close: () => void } | null {
  const supabase = getSupabase();
  if (!supabase) return null;

  const channel = supabase.channel('sc_typing_presence', {
    config: { broadcast: { self: false } },
  });

  channel.on('broadcast', { event: 'typing' }, ({ payload }) => {
    if (!payload || typeof payload !== 'object') return;
    const peer = payload as TypingPeer;
    if (peer.userId === opts.userId) return;
    opts.onPeer(peer);
  });

  const subscription = channel.subscribe();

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
      try {
        void supabase.removeChannel(channel);
        if (subscription && typeof (subscription as any).unsubscribe === 'function') {
          (subscription as any).unsubscribe();
        }
      } catch {
        /* already removed */
      }
    },
  };
}

/**
 * Subscribe to Supabase Auth state changes so the app reacts to sign-in /
 * sign-out and the Google OAuth redirect callback. Returns an unsubscriber.
 * In demo mode (no Supabase) it is a no-op.
 */
export function subscribeAuth(
  onSession: (session: Session | null) => void
): () => void {
  const supabase = getSupabase();
  if (!supabase) return () => {};

  const { data } = supabase.auth.onAuthStateChange((_event, session) => {
    onSession(session);
  });

  return () => {
    data.subscription.unsubscribe();
  };
}

