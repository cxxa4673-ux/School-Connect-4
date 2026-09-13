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

import { authorizedFetch, authFailureMessage, explainAuthFailure } from './serverAuth';

async function postJson(
  path: string,
  body: Record<string, unknown>,
  profile?: Record<string, unknown> | null
): Promise<ParentLinkResult> {
  let res: Response;
  try {
    // authorizedFetch() attaches whichever credential this login produced
    // (Supabase JWT or the server's own app session) and retries once after a
    // refresh, so a token that expired while the tab slept no longer turns
    // "Link my child" into a dead button with a 401 behind it. `profile` is
    // what lets it re-mint an app session when that is the credential in play.
    res = await authorizedFetch(
      path,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      },
      { profile }
    );
  } catch {
    return { ok: false, code: 'NETWORK_ERROR', message: 'Could not reach the server. Check your connection and retry.' };
  }
  let data: { ok?: boolean; message?: string; code?: string; error?: string } = {};
  try {
    data = (await res.json()) as typeof data;
  } catch {
    // Non-JSON answer (proxy / gateway error page). An auth status still gets
    // its actionable wording here — the body-aware mapping below has no body to
    // read, so this is the only place a gateway-produced 401 can be explained.
    const authMessage = authFailureMessage(res);
    if (authMessage) {
      return {
        ok: false,
        code: res.status === 401 ? 'SESSION_EXPIRED' : 'FORBIDDEN',
        message: authMessage,
      };
    }
    return { ok: false, code: 'BAD_RESPONSE', message: `Server answered with status ${res.status}. Please retry.` };
  }
  if (data.ok === true) return { ok: true, message: data.message || 'Done.', code: data.code };
  return {
    ok: false,
    // The UI branches on this code (show "Sign in" for a dead session vs.
    // "wrong account" for a role problem), so never leave it empty on an auth
    // status just because the server body omitted it.
    code:
      data.code ||
      (res.status === 401 ? 'SESSION_EXPIRED' : res.status === 403 ? 'FORBIDDEN' : undefined),
    message:
      res.status === 401 || res.status === 403
        ? explainAuthFailure(res.status, data)
        : data.message || data.error || 'Something went wrong. Please retry.',
  };
}

/** Queue a link request from the signed-in parent to the child holding `childCode`. */
export function requestParentLink(
  childCode: string,
  parentUid: string,
  profile?: Record<string, unknown> | null
): Promise<ParentLinkResult> {
  return postJson('/api/parent-link/request', { childCode, parentUid }, profile);
}

/** Record the student's accept/decline of a pending link request. */
export function respondParentLink(
  childUid: string,
  requestId: string,
  accept: boolean,
  profile?: Record<string, unknown> | null
): Promise<ParentLinkResult> {
  return postJson('/api/parent-link/respond', { childUid, requestId, accept }, profile);
}

/** Parent withdraws a still-pending request (both rows cleaned server-side). */
export function cancelParentLink(
  parentUid: string,
  requestId: string,
  profile?: Record<string, unknown> | null
): Promise<ParentLinkResult> {
  return postJson('/api/parent-link/cancel', { parentUid, requestId }, profile);
}

/** Break an accepted parent↔child link from the parent side. */
export function unlinkParentLink(
  parentUid: string,
  childCode: string,
  profile?: Record<string, unknown> | null
): Promise<ParentLinkResult> {
  return postJson('/api/parent-link/unlink', { parentUid, childCode }, profile);
}
