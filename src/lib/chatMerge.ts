/**
 * Merging a server transcript into a local one.
 *
 * Live chat has two transports: Supabase Realtime (push) and — since Realtime
 * is not always available — a plain poll (pull). Whatever the transport, the
 * server's copy of a conversation has to be folded into the copy the user is
 * looking at, and the rules are the same every time:
 *
 *   * a row we have never seen is appended,
 *   * a row whose content changed (an edit, a recall, a reaction) is refreshed,
 *   * everything else is left EXACTLY as it is — no reordering, no rewrite.
 *
 * Without those rules a poll would duplicate bubbles, resurrect recalled
 * messages and fight with Realtime over which copy is authoritative.
 */

import { ChatMessage } from '../types';

/** True when the server row carries content the local copy does not have yet. */
export function remoteMessageIsNewer(held: ChatMessage, incoming: ChatMessage): boolean {
  return (
    held.text !== incoming.text ||
    Boolean(held.isDeleted) !== Boolean(incoming.isDeleted) ||
    Boolean(held.isEdited) !== Boolean(incoming.isEdited) ||
    JSON.stringify(held.reactions || {}) !== JSON.stringify(incoming.reactions || {}) ||
    (held.attachments?.length || 0) !== (incoming.attachments?.length || 0)
  );
}

/**
 * Merge server rows into a local transcript.
 *
 * Returns `null` when nothing changed so callers can skip the `setState` — a
 * poll that re-rendered the whole tree every few seconds for no reason would be
 * its own performance bug, and an unchanged object identity is what keeps the
 * write-through effect (and therefore the network) quiet.
 */
export function mergeRemoteMessages(
  local: ChatMessage[],
  remote: ChatMessage[]
): ChatMessage[] | null {
  if (!remote.length) return null;

  let changed = false;
  const out = local.slice();
  const indexById = new Map<string, number>();
  out.forEach((m, i) => {
    if (m && m.id) indexById.set(m.id, i);
  });

  for (const incoming of remote) {
    if (!incoming || !incoming.id) continue;
    const idx = indexById.get(incoming.id);
    if (idx === undefined) {
      indexById.set(incoming.id, out.length);
      out.push(incoming);
      changed = true;
      continue;
    }
    if (remoteMessageIsNewer(out[idx], incoming)) {
      out[idx] = { ...out[idx], ...incoming };
      changed = true;
    }
  }

  return changed ? out : null;
}
