/**
 * Parent↔child account linking core (pure logic — the Express routes in
 * `server.ts` only wire this to the Supabase service-role client).
 *
 * Why this exists: `sendChildLinkRequest` used to append a request to the
 * PARENT's own profile and stop there. Nothing ever delivered it to the
 * student, and accepting never updated the parent — so linking could never
 * complete. Cross-profile writes need the service-role key (RLS keeps every
 * profile row owner-only), hence a server endpoint rather than client writes.
 *
 * Profile rows are the Supabase `profiles` shape (snake_case). The link
 * columns come from migration 015 (`sent_child_requests`,
 * `incoming_child_requests`, `linked_child_ids`).
 */

import { randomBytes } from 'crypto';

export interface LinkRequestEntry {
  id: string;
  childId?: string;
  studentSchoolConnectId?: string;
  childName?: string;
  parentId?: string;
  parentName?: string;
  parentSchoolConnectId?: string;
  status?: 'pending' | 'accepted' | 'rejected';
  requestedAt?: string;
}

export interface LinkProfileRow {
  id: string;
  name?: string;
  role?: string;
  school_connect_id?: string;
  sent_child_requests?: LinkRequestEntry[] | null;
  incoming_child_requests?: LinkRequestEntry[] | null;
  linked_child_ids?: string[] | null;
}

export interface LinkOutcome {
  ok: boolean;
  code: string;
  message: string;
  parentPatch?: Record<string, unknown>;
  childPatch?: Record<string, unknown>;
  /** Resolved child SC-ID (cancel/unlink paths), so the route can log it. */
  childCode?: string;
}

const asArray = <T>(v: T[] | null | undefined): T[] => (Array.isArray(v) ? v : []);

function makeId(prefix: string): string {
  // H4: request ids are unguessable capabilities (whoever presents one may act
  // on the request), so they need cryptographic entropy — Math.random + a
  // timestamp was enumerable.
  return `${prefix}_${Date.now()}_${randomBytes(12).toString('base64url')}`;
}

/**
 * Build + validate a parent→child link request against both profile rows.
 * Returns the two row patches the route must persist (nothing is written here).
 */
export function planLinkRequest(
  parentRow: LinkProfileRow | null,
  childRow: LinkProfileRow | null,
  childCode: string,
  nowIso?: string
): LinkOutcome {
  const cleanChild = String(childCode || '').trim().toUpperCase();
  if (!parentRow) {
    return { ok: false, code: 'PARENT_NOT_FOUND', message: 'Parent profile not found. Sign in again and retry.' };
  }
  if (!childRow) {
    return { ok: false, code: 'CHILD_NOT_FOUND', message: `No student account found with ID ${cleanChild}. Check the ID on the child's dashboard.` };
  }
  if ((childRow.role || 'student') !== 'student') {
    return { ok: false, code: 'NOT_A_STUDENT', message: 'That ID does not belong to a student account.' };
  }
  const parentCode = String(parentRow.school_connect_id || '').trim().toUpperCase();
  if (cleanChild && parentCode && cleanChild === parentCode) {
    return { ok: false, code: 'SELF_LINK', message: 'You cannot add your own ID.' };
  }
  const linked = asArray(parentRow.linked_child_ids);
  if (linked.some((c) => String(c).trim().toUpperCase() === cleanChild)) {
    return { ok: false, code: 'ALREADY_LINKED', message: 'This child is already linked.' };
  }
  const sent = asArray(parentRow.sent_child_requests);
  if (sent.some((r) => String(r.childId || '').trim().toUpperCase() === cleanChild)) {
    return { ok: false, code: 'REQUEST_PENDING', message: 'Request already sent. Waiting for the student to accept.' };
  }
  const incoming = asArray(childRow.incoming_child_requests);
  const parentId = String(parentRow.id);
  if (incoming.some((r) => r.parentId === parentId)) {
    return { ok: false, code: 'REQUEST_PENDING', message: 'Request already sent. Waiting for the student to accept.' };
  }

  const requestId = makeId('req');
  const at = nowIso || new Date().toISOString();
  const sentEntry: LinkRequestEntry = {
    id: requestId,
    childId: cleanChild,
    studentSchoolConnectId: cleanChild,
    status: 'pending',
    requestedAt: at,
  };
  const incomingEntry: LinkRequestEntry = {
    id: requestId,
    parentId,
    parentName: String(parentRow.name || 'Parent'),
    parentSchoolConnectId: parentCode || undefined,
    requestedAt: at,
  };
  return {
    ok: true,
    code: 'REQUEST_CREATED',
    message: `Link request sent to ${cleanChild}. They will appear once the student accepts.`,
    parentPatch: { sent_child_requests: [...sent, sentEntry] },
    childPatch: { incoming_child_requests: [...incoming, incomingEntry] },
  };
}

/**
 * Apply a student's accept/reject to both profile rows. Accepting links BOTH
 * directions: the child code lands in the parent's `linked_child_ids` (this is
 * what `filterScopedAttempts` matches the mirror on) and the parent code lands
 * in the student's list (typed as School-Connect IDs, not UIDs). The accepted
 * sent-entry is KEPT (stamped with the child's name) so the parent side can
 * resolve code → name without reading the child's row (RLS forbids that).
 */
export function planLinkResponse(
  childRow: LinkProfileRow | null,
  parentRow: LinkProfileRow | null,
  requestId: string,
  accept: boolean
): LinkOutcome {
  if (!childRow) {
    return { ok: false, code: 'CHILD_NOT_FOUND', message: 'Student profile not found. Sign in again and retry.' };
  }
  const incoming = asArray(childRow.incoming_child_requests);
  const req = incoming.find((r) => r.id === requestId);
  if (!req) {
    return { ok: false, code: 'REQUEST_NOT_FOUND', message: 'That link request no longer exists.' };
  }
  const remaining = incoming.filter((r) => r.id !== requestId);
  const childCode = String(childRow.school_connect_id || '').trim().toUpperCase();

  if (!accept) {
    const parentPatch = parentRow
      ? {
          sent_child_requests: asArray(parentRow.sent_child_requests).filter(
            (r) => r.id !== requestId && String(r.childId || '').trim().toUpperCase() !== childCode
          ),
        }
      : undefined;
    return {
      ok: true,
      code: 'REQUEST_REJECTED',
      message: 'Link request declined.',
      parentPatch,
      childPatch: { incoming_child_requests: remaining },
    };
  }

  if (!parentRow) {
    return { ok: false, code: 'PARENT_NOT_FOUND', message: 'Parent profile not found. Ask them to send the request again.' };
  }
  const parentCode = String(parentRow.school_connect_id || '').trim().toUpperCase();
  const parentLinked = asArray(parentRow.linked_child_ids);
  const childLinked = asArray(childRow.linked_child_ids);
  const childName = String(childRow.name || '').trim();
  return {
    ok: true,
    code: 'LINK_ACCEPTED',
    message: 'Parent linked. Their mirror will now show your progress.',
    parentPatch: {
      linked_child_ids: Array.from(new Set([...parentLinked, childCode].filter(Boolean))),
      sent_child_requests: asArray(parentRow.sent_child_requests).map((r) =>
        r.id === requestId || String(r.childId || '').trim().toUpperCase() === childCode
          ? {
              ...r,
              studentSchoolConnectId: childCode,
              childName: childName || r.childName,
              status: 'accepted' as const,
            }
          : r
      ),
    },
    childPatch: {
      incoming_child_requests: remaining,
      linked_child_ids: Array.from(new Set([...childLinked, parentCode].filter(Boolean))),
    },
  };
}

/**
 * Parent withdraws a still-pending request (the "Cancel" button on the pending
 * list). Removes the parent's sent-entry AND the student's incoming-entry so
 * the student never sees a stale card — and the parent may re-send afterwards
 * (the REQUEST_PENDING guards key off these same arrays).
 */
export function planLinkCancel(
  parentRow: LinkProfileRow | null,
  childRow: LinkProfileRow | null,
  requestId: string
): LinkOutcome {
  if (!parentRow) {
    return { ok: false, code: 'PARENT_NOT_FOUND', message: 'Parent profile not found. Sign in again and retry.' };
  }
  const sent = asArray(parentRow.sent_child_requests);
  const target = sent.find((r) => r.id === requestId);
  if (!target) {
    return { ok: false, code: 'REQUEST_NOT_FOUND', message: 'That link request no longer exists.' };
  }
  if (target.status === 'accepted') {
    return { ok: false, code: 'ALREADY_LINKED', message: 'This child is already linked — use Remove to unlink instead.' };
  }
  const childCode = String(target.studentSchoolConnectId || target.childId || '').trim().toUpperCase();
  return {
    ok: true,
    code: 'REQUEST_CANCELLED',
    message: 'Link request withdrawn. You can send a fresh one any time.',
    parentPatch: { sent_child_requests: sent.filter((r) => r.id !== requestId) },
    childPatch: childRow
      ? { incoming_child_requests: asArray(childRow.incoming_child_requests).filter((r) => r.id !== requestId) }
      : undefined,
    childCode: childCode || undefined,
  };
}

/**
 * Break an accepted link from EITHER side (parent "Remove" / student "Unlink
 * parent"). Drops the code from both `linked_child_ids` lists and removes the
 * accepted sent-entry, so the mirror stops showing the child and a future
 * request starts from a clean slate (no phantom "already sent").
 */
export function planUnlink(
  parentRow: LinkProfileRow | null,
  childRow: LinkProfileRow | null,
  childCode: string
): LinkOutcome {
  const cleanChild = String(childCode || '').trim().toUpperCase();
  if (!parentRow) {
    return { ok: false, code: 'PARENT_NOT_FOUND', message: 'Parent profile not found. Sign in again and retry.' };
  }
  if (!cleanChild) {
    return { ok: false, code: 'BAD_REQUEST', message: 'A child ID is required.' };
  }
  const linked = asArray(parentRow.linked_child_ids);
  const hadLink = linked.some((c) => String(c).trim().toUpperCase() === cleanChild);
  const parentCode = String(parentRow.school_connect_id || '').trim().toUpperCase();
  return {
    ok: true,
    code: hadLink ? 'UNLINKED' : 'NOT_LINKED',
    message: hadLink
      ? `${cleanChild} has been unlinked from this parent account.`
      : `${cleanChild} was not linked to this parent account.`,
    parentPatch: {
      linked_child_ids: linked.filter((c) => String(c).trim().toUpperCase() !== cleanChild),
      sent_child_requests: asArray(parentRow.sent_child_requests).filter(
        (r) =>
          String(r.studentSchoolConnectId || r.childId || '').trim().toUpperCase() !== cleanChild
      ),
    },
    childPatch: childRow
      ? {
          linked_child_ids: asArray(childRow.linked_child_ids).filter(
            (c) => !parentCode || String(c).trim().toUpperCase() !== parentCode
          ),
        }
      : undefined,
  };
}
