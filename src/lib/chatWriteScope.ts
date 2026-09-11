/**
 * What the chat write-through is actually allowed to send.
 *
 * Two rules, both born from the same live symptom — "I added my friend by their
 * School-Connect ID, sent a message, and it never reached them":
 *
 *  1. READ SCOPE ≠ WRITE SCOPE. `filterScopedChannels()` (userScope.ts) keeps a
 *     conversation a user may *look at*: a teacher sees every class group of
 *     their school, a student sees a channel that names them as `studentId`.
 *     The database is stricter on writes — `channel_member_insert` /
 *     `channel_member_update` only accept a row whose `participant_ids` contain
 *     `auth.uid()` (or whose `moderator_id` does). Sending a readable-but-not-
 *     writable channel in the same upsert batch therefore rejected the entire
 *     statement, and with it the new peer DM sitting in that batch.
 *
 *  2. ONE STATEMENT, ALL OR NOTHING. A bulk upsert is a single SQL statement, so
 *     Postgres aborts every row when one of them fails. `rowFingerprint()` lets
 *     the caller skip rows the server already has, which keeps a send small AND
 *     stops an unrelated row from riding along with it.
 */

/** Anything with a participant list and an optional moderator, i.e. ChatChannel. */
interface ChannelLike {
  id: string;
  participantIds?: string[];
  moderatorId?: string;
}

/**
 * True when this account may INSERT/UPDATE this channel row.
 *
 * Mirrors `channel_member_insert` / `channel_member_update` exactly (either
 * condition, no more): a row that fails that test must never be sent, because
 * it would take the whole batch down with it.
 */
export function canWriteChannelRow(channel: ChannelLike, userId: string | undefined): boolean {
  if (!userId) return false;
  if (channel.moderatorId === userId) return true;
  return Array.isArray(channel.participantIds) && channel.participantIds.includes(userId);
}

/** `undefined` / `null` / functions drop out of JSON; keep the fingerprint stable anyway. */
function stableStringify(value: unknown): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value) ?? 'null';
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`;
  const keys = Object.keys(value as Record<string, unknown>)
    .sort()
    // A key that carries no value cannot change the row, so it must not make
    // the fingerprint flip (undefined vs absent used to re-write whole chats).
    .filter((k) => (value as Record<string, unknown>)[k] !== undefined);
  return `{${keys.map((k) => `${JSON.stringify(k)}:${stableStringify((value as Record<string, unknown>)[k])}`).join(',')}}`;
}

/**
 * Short content hash of a row (FNV-1a over a key-sorted JSON form).
 *
 * Sorting the keys matters: the same logical message is assembled in several
 * places (locally on send, from Realtime, from a fetch), each with its own
 * insertion order, and an order-sensitive hash would look like a change.
 */
export function rowFingerprint(row: Record<string, unknown>): string {
  const text = stableStringify(row);
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return `${text.length.toString(36)}.${h.toString(36)}`;
}
