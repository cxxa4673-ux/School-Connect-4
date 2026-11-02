/**
 * Reading and writing MY chat read positions (`channel_reads`).
 *
 * `chat_channels.unread_count` / `last_read_at` are shared by every participant,
 * so they cannot answer "is this unread FOR ME": whoever marks read last clears
 * the badge for everybody, and a second device starts at 0 even when messages
 * arrived while it was off. Migration 20261027120000 adds the per-viewer table;
 * this service is the only thing that touches it.
 *
 * Everything here is best-effort and Supabase-only. Local/demo mode keeps the
 * badge in the per-account bucket, which is already correct for one device, and a
 * project that has not applied the migration yet simply keeps behaving as before
 * (`fetchMyChannelReads` returns `{}`), so no login can fail because of it.
 */

import { getStorageMode } from '../lib/config';
import { getSupabase } from '../lib/supabase';
import { logger } from '../lib/logger';
import type { ChatReadPositions } from '../lib/chatUnread';

interface ChannelReadRow {
  channel_id: string;
  last_read_at: string | null;
}

/**
 * My read position for every conversation I have opened.
 *
 * The caller passes the signed-in id it already holds: an extra `auth.getUser()`
 * round-trip per sign-in buys nothing, and a stubbed client in a test would
 * reject instead of returning "no positions yet".
 */
export async function fetchMyChannelReads(userId: string): Promise<ChatReadPositions> {
  const uid = String(userId || '').trim();
  if (!uid || getStorageMode() !== 'supabase') return {};
  const supabase = getSupabase();
  if (!supabase) return {};
  try {
    const { data, error } = await supabase
      .from('channel_reads')
      .select('channel_id,last_read_at')
      .eq('user_id', uid)
      .limit(500);
    if (error || !Array.isArray(data)) return {};
    const positions: ChatReadPositions = {};
    for (const row of data as ChannelReadRow[]) {
      const at = String(row?.last_read_at || '');
      if (row?.channel_id && at) positions[String(row.channel_id)] = at;
    }
    return positions;
  } catch {
    return {};
  }
}

/** Record that I have read a conversation up to `at` (defaults to now). */
export async function saveChannelRead(
  userId: string,
  channelId: string,
  at?: string,
): Promise<boolean> {
  const uid = String(userId || '').trim();
  const id = String(channelId || '').trim();
  if (!uid || !id || getStorageMode() !== 'supabase') return false;
  const supabase = getSupabase();
  if (!supabase) return false;
  try {
    const stamp = at && Number.isFinite(Date.parse(at)) ? new Date(at).toISOString() : new Date().toISOString();
    const { error } = await supabase
      .from('channel_reads')
      .upsert(
        { user_id: uid, channel_id: id, last_read_at: stamp, updated_at: stamp },
        { onConflict: 'user_id,channel_id' },
      );
    if (error) {
      // A project without the migration must keep working; the local badge is
      // still right on this device.
      logger.warn('[chat] read position not saved:', error.message);
      return false;
    }
    return true;
  } catch (err) {
    logger.warn('[chat] read position not saved:', (err as Error)?.message);
    return false;
  }
}

/**
 * How many messages arrived in `channelId` after `since` that I did not send.
 *
 * `head: true` + `count: 'exact'` asks Postgres for the number, not the rows — a
 * conversation with 400 unread replies costs one integer, not 400 messages.
 */
export async function countUnreadSince(
  channelId: string,
  since: string | undefined,
  myUserId: string,
): Promise<number | null> {
  const id = String(channelId || '').trim();
  if (!id || getStorageMode() !== 'supabase') return null;
  const supabase = getSupabase();
  if (!supabase) return null;
  try {
    let query = supabase
      .from('chat_messages')
      .select('id', { count: 'exact', head: true })
      .eq('channel_id', id);
    if (myUserId) query = query.neq('sender_id', myUserId);
    if (since && Number.isFinite(Date.parse(since))) {
      // `chat_messages` has no `created_at` — the send time is `timestamp`
      // (`src/context/AppContext.tsx` maps it to `sentAtIso`). Asking PostgREST
      // for the wrong column fails the whole query with `42703`, which this
      // function reports as "no count", so the exact badge silently never
      // arrived and a fresh device showed 0 unread.
      query = query.gt('timestamp', new Date(since).toISOString());
    }
    const { count, error } = await query;
    if (error) return null;
    return typeof count === 'number' ? count : null;
  } catch {
    return null;
  }
}
