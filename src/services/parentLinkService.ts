/**
 * Parent↔child linking API client (Supabase mode).
 *
 * Cross-profile writes need the server's service-role key (RLS keeps every
 * `profiles` row owner-only), so the browser never touches the other
 * profile's row directly — it asks these endpoints instead. Local (demo)
 * mode does not use this module; it edits the on-device account registry.
 */

export interface ParentLinkResult {
  ok: boolean;
  message: string;
  code?: string;
}

import { authorizedFetch, authFailureMessage } from './serverAuth';

async function postJson(path: string, body: Record<string, unknown>): Promise<ParentLinkResult> {
  let res: Response;
  try {
    // authorizedFetch() attaches the live session and self-heals a stale
    // token (one forced refresh + retry on 401), so a link request never
    // dies with a raw "Invalid or expired session token." just because the
    // tab slept past the access-token expiry.
    res = await authorizedFetch(path, {
      method: 'POST',
      body: JSON.stringify(body),
    });
  } catch {
    return { ok: false, code: 'NETWORK_ERROR', message: 'Could not reach the server. Check your connection and retry.' };
  }
  const authMessage = authFailureMessage(res);
  if (authMessage) return { ok: false, code: res.status === 401 ? 'SESSION_EXPIRED' : 'FORBIDDEN', message: authMessage };
  let data: { ok?: boolean; message?: string; code?: string } = {};
  try {
    data = (await res.json()) as typeof data;
  } catch {
    // Non-JSON answer (proxy / gateway error page) — stay honest about it.
    return { ok: false, code: 'BAD_RESPONSE', message: `Server answered with status ${res.status}. Please retry.` };
  }
  return {
    ok: data.ok === true,
    message: data.message || (data.ok ? 'Done.' : 'Something went wrong. Please retry.'),
    code: data.code,
  };
}

/** Queue a link request from the signed-in parent to the child holding `childCode`. */
export function requestParentLink(childCode: string, parentUid: string): Promise<ParentLinkResult> {
  return postJson('/api/parent-link/request', { childCode, parentUid });
}

/** Record the student's accept/decline of a pending link request. */
export function respondParentLink(childUid: string, requestId: string, accept: boolean): Promise<ParentLinkResult> {
  return postJson('/api/parent-link/respond', { childUid, requestId, accept });
}
