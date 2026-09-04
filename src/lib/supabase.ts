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
import { getSupabaseUrl, getSupabaseAnonKey, isSupabaseConfigured } from './config';
import { ChatMessage } from '../types';

let client: SupabaseClient | null = null;

/** Lazily create (and cache) the Supabase client, or return null. */
export function getSupabase(): SupabaseClient | null {
  if (!isSupabaseConfigured()) return null;
  if (client) return client;

  client = createClient(getSupabaseUrl(), getSupabaseAnonKey(), {
    auth: {
      // Keep the session in localStorage so a refresh doesn't log the user out.
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  });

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
        // DB timestamps are ISO strings; format them the same way local messages do.
        if (mapped.timestamp) {
          mapped.timestamp = new Date(mapped.timestamp)
            .toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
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

