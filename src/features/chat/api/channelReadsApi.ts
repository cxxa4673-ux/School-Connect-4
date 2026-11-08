import { CHANNEL_READS_FETCH_LIMIT } from '../../../constants/ui';
import type { ChatReadPositions } from '../../../lib/chatUnread';
import { getStorageMode } from '../../../lib/config';
import { logger } from '../../../lib/logger';
import { getSupabase } from '../../../lib/supabase';
import type { ChannelReadRow } from '../types';

/**
 * Per-viewer chat read watermarks (`channel_reads`).
 *
 * `chat_channels.unread_count` is shared across participants, so marking read
 * on one student's laptop used to wipe the unread badge for everyone else in
 * the batch. Local/demo mode keeps watermarks in account-scoped storage; in
 * Supabase mode we fall back gracefully to `{}` if the table isn't migrated yet.
 */
export async function fetchMyChannelReads(userId: string): Promise<ChatReadPositions> {
  const cleanUserId = String(userId || '').trim();
  if (!cleanUserId || getStorageMode() !== 'supabase') return {};
  const supabase = getSupabase();
  if (!supabase) return {};

  try {
    const { data: channelReadRows, error } = await supabase
      .from('channel_reads')
      .select('channel_id,last_read_at')
      .eq('user_id', cleanUserId)
      .limit(CHANNEL_READS_FETCH_LIMIT);

    if (error || !Array.isArray(channelReadRows)) return {};

    const readPositionsByChannel: ChatReadPositions = {};
    for (const row of channelReadRows as ChannelReadRow[]) {
      const watermarkIso = String(row?.last_read_at || '');
      if (row?.channel_id && watermarkIso) {
        readPositionsByChannel[String(row.channel_id)] = watermarkIso;
      }
    }
    return readPositionsByChannel;
  } catch {
    return {};
  }
}

export async function saveChannelRead(
  userId: string,
  channelId: string,
  at?: string,
): Promise<boolean> {
  const cleanUserId = String(userId || '').trim();
  const cleanChannelId = String(channelId || '').trim();
  if (!cleanUserId || !cleanChannelId || getStorageMode() !== 'supabase') return false;

  const supabase = getSupabase();
  if (!supabase) return false;

  try {
    const watermarkIso =
      at && Number.isFinite(Date.parse(at))
        ? new Date(at).toISOString()
        : new Date().toISOString();

    const { error } = await supabase
      .from('channel_reads')
      .upsert(
        {
          user_id: cleanUserId,
          channel_id: cleanChannelId,
          last_read_at: watermarkIso,
          updated_at: watermarkIso,
        },
        { onConflict: 'user_id,channel_id' },
      );

    if (error) {
      logger.warn('[chat] read position not saved:', error.message);
      return false;
    }
    return true;
  } catch (writeErr) {
    logger.warn('[chat] read position not saved:', (writeErr as Error)?.message);
    return false;
  }
}

// FIXME: Calling countUnreadSince per channel creates an N+1 head-count fan-out
// for principals in 30+ batch rooms. Batch into one SQL RPC past 10k active users.
export async function countUnreadSince(
  channelId: string,
  since: string | undefined,
  myUserId: string,
): Promise<number | null> {
  const cleanChannelId = String(channelId || '').trim();
  if (!cleanChannelId || getStorageMode() !== 'supabase') return null;

  const supabase = getSupabase();
  if (!supabase) return null;

  try {
    let headCountQuery = supabase
      .from('chat_messages')
      .select('id', { count: 'exact', head: true })
      .eq('channel_id', cleanChannelId);

    if (myUserId) headCountQuery = headCountQuery.neq('sender_id', myUserId);

    if (since && Number.isFinite(Date.parse(since))) {
      // Shoutout to whoever named the column `timestamp` on chat_messages and
      // `created_at` on literally every other table in the schema 🙃
      headCountQuery = headCountQuery.gt('timestamp', new Date(since).toISOString());
    }

    const { count: unreadMessageCount, error } = await headCountQuery;
    if (error) return null;
    return typeof unreadMessageCount === 'number' ? unreadMessageCount : null;
  } catch {
    return null;
  }
}
