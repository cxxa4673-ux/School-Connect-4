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

import { authorizedFetch, describeAuthFailure } from './serverAuth';

async function postJson(path: string, body: Record<string, unknown>): Promise<ParentLinkResult> {
  let res: Response;
  try {
    // authorizedFetch() carries the Supabase session and, on a 401, refreshes
    // the token and retries once — a parent whose JWT expired between sending
    // the OTP and tapping "Link" gets a real result instead of the raw
    // "Invalid or expired session token." the server's RBAC middleware emits.
    res = await authorizedFetch(path, {
      method: 'POST',
      body: JSON.stringify(body),
    });
  } catch {
    return { ok: false, code: 'NETWORK_ERROR', message: 'Could not reach the server. Check your connection and retry.' };
  }
  let data: { ok?: boolean; message?: string; code?: string } = {};
  try {
    data = (await res.json()) as typeof data;
  } catch {
    // Non-JSON answer (proxy / gateway error page) — stay honest about it.
    return { ok: false, code: 'BAD_RESPONSE', message: `Server answered with status ${res.status}. Please retry.` };
  }
  const failed = data.ok !== true;
  return {
    ok: !failed,
    message:
      failed
        ? describeAuthFailure(res.status, data)
        : data.message || 'Done.',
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
