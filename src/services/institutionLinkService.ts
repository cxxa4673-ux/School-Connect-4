/**
 * Institution↔student affiliation API client (Supabase mode).
 *
 * Same constraint as parent↔child linking: every `profiles` row and every
 * `institution_profile` row is RLS owner-only, so the OTHER side of a link
 * can only be written with the server's service-role key. The browser asks
 * these endpoints instead of touching a row it does not own. Local mode does
 * not use this module; it edits the on-device account registry directly.
 *
 * Both directions are approval-gated (nothing is linked before the other
 * party approves):
 *   POST /api/institution-link/request        student → institution join request
 *   POST /api/institution-link/respond        admin approves/rejects it
 *   POST /api/institution-link/invite         admin → student enrollment invite
 *   POST /api/institution-link/invite-respond student accepts/declines it
 */

export interface InstitutionLinkProfileSnapshot {
  institution_id?: string | null;
  institution_name?: string | null;
  enrolled_batches?: string[];
  sent_institution_request?: import('../types').InstitutionLinkRequest | null;
  incoming_institution_invites?: import('../types').InstitutionLinkRequest[];
  [key: string]: unknown;
}

export interface InstitutionLinkResult {
  ok: boolean;
  message: string;
  code?: string;
  /** Request path returns the verified institution's display name. */
  institutionName?: string;
  request?: import('../types').InstitutionLinkRequest;
  profile?: InstitutionLinkProfileSnapshot;
  institution?: Record<string, unknown>;
}

import { authorizedFetch, authFailureMessage, explainAuthFailure } from './serverAuth';

export async function institutionLinkPost(
  path: string,
  body: Record<string, unknown>,
  profile?: Record<string, unknown> | null
): Promise<InstitutionLinkResult> {
  let res: Response;
  try {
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
  let data: { ok?: boolean; message?: string; code?: string; error?: string; institutionName?: string; request?: import('../types').InstitutionLinkRequest; profile?: InstitutionLinkProfileSnapshot; institution?: Record<string, unknown> } = {};
  try {
    data = (await res.json()) as typeof data;
  } catch {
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
  if (data.ok === true) {
    return { ok: true, message: data.message || 'Done.', code: data.code, institutionName: data.institutionName, request: data.request, profile: data.profile, institution: data.institution };
  }
  return {
    ok: false,
    code:
      data.code ||
      (res.status === 401 ? 'SESSION_EXPIRED' : res.status === 403 ? 'FORBIDDEN' : undefined),
    message:
      res.status === 401 || res.status === 403
        ? explainAuthFailure(res.status, data)
        : data.message || data.error || 'Something went wrong. Please retry.',
  };
}

/** Student files a join request toward the institution holding `institutionCode`. */
export function requestInstitutionJoinOnServer(
  institutionCode: string,
  studentUid: string,
  snapshot: Record<string, unknown>,
  profile?: Record<string, unknown> | null
): Promise<InstitutionLinkResult> {
  return institutionLinkPost('/api/institution-link/request', { institutionCode, studentUid, snapshot }, profile);
}

/** Admin approves/rejects a pending student join request. */
export function respondInstitutionJoinOnServer(
  adminUid: string,
  requestId: string,
  accept: boolean,
  batchId?: string,
  batchName?: string,
  profile?: Record<string, unknown> | null
): Promise<InstitutionLinkResult> {
  return institutionLinkPost(
    '/api/institution-link/respond',
    { adminUid, requestId, accept, batchId, batchName },
    profile
  );
}

/** Admin invites a student (by School-Connect ID) to join the institution. */
export function inviteStudentOnServer(
  adminUid: string,
  studentCode: string,
  invite: Record<string, unknown>,
  profile?: Record<string, unknown> | null
): Promise<InstitutionLinkResult> {
  return institutionLinkPost('/api/institution-link/invite', { adminUid, studentCode, invite }, profile);
}

/** Student accepts/declines an enrollment invite. */
export function respondInstitutionInviteOnServer(
  studentUid: string,
  inviteId: string,
  accept: boolean,
  profile?: Record<string, unknown> | null
): Promise<InstitutionLinkResult> {
  return institutionLinkPost('/api/institution-link/invite-respond', { studentUid, inviteId, accept }, profile);
}
