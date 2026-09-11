/**
 * Ids for rows this device creates before the backend has them.
 *
 * Why not `Date.now()` alone: `chat_channels.id` and `chat_messages.id` are the
 * PRIMARY KEY of a table every account writes into, and every write is an
 * upsert on that key. Two students pressing "Add classmate" in the same
 * millisecond therefore mint the same channel id — and the second one's write
 * becomes an UPDATE of the FIRST one's row. RLS (`channel_member_update`)
 * refuses that, and because a rejected row aborts the whole bulk statement, one
 * collision silently kills every chat write that was sharing the batch.
 *
 * A per-device random suffix (plus a monotonic counter for same-millisecond ids
 * inside one tab) makes the collision impossible in practice without touching
 * the schema.
 */
let counter = 0;
const RANDOM = Math.random().toString(36).slice(2, 8);

/** `uniqueLocalId('chan_peer')` → `chan_peer_m7x2k1zq_ab12cd34_1`. */
export function uniqueLocalId(prefix: string): string {
  const time = Date.now().toString(36);
  counter += 1;
  let rand = '';
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      rand = crypto.randomUUID().replace(/-/g, '').slice(0, 12);
    }
  } catch {
    /* crypto is unavailable in a few embedded webviews — fall through */
  }
  if (!rand) rand = `${RANDOM}${counter.toString(36)}`;
  return `${prefix}_${time}_${rand}`;
}
