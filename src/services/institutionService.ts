/**
 * Institution enrollment API client (Supabase mode).
 *
 * Enrolling a student means writing TWO rows: the admin's own
 * `institution_profile` roster (owner-only, so the browser can do it) and the
 * student's `profiles.institution_id` — which RLS keeps owner-only for the
 * STUDENT, so it has to go through the server's service role.
 *
 * Without that second write the admin never sees the student's attempts (both
 * `attempt_select_staff` in the database and `filterScopedAttempts` on the
 * client match on it), which is why campus analytics stayed at "0 / —".
 *
 * Local (demo) mode does not use this module — it patches the on-device
 * account registry through `authService.patchLocalProfileById` instead.
 */

export interface InstitutionEnrollResult {
  ok: boolean;
  message: string;
  code?: string;
}

import { authorizedFetch, authFailureMessage, explainAuthFailure } from './serverAuth';

async function postJson(
  path: string,
  body: Record<string, unknown>,
  profile?: Record<string, unknown> | null
): Promise<InstitutionEnrollResult> {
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
  let data: { ok?: boolean; message?: string; code?: string; error?: string } = {};
  try {
    data = (await res.json()) as typeof data;
  } catch {
    const authMessage = authFailureMessage(res);
    if (authMessage) {
      return { ok: false, code: res.status === 401 ? 'SESSION_EXPIRED' : 'FORBIDDEN', message: authMessage };
    }
    return { ok: false, code: 'BAD_RESPONSE', message: `Server answered with status ${res.status}. Please retry.` };
  }
  if (data.ok === true) return { ok: true, message: data.message || 'Done.', code: data.code };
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

/**
 * Link `studentCode` to the caller's institution so their attempts become
 * visible in the campus roster and CBT analytics.
 */
/**
 * Remove an enrolled student: drops the batch (and, when no batch is left, the
 * institution link) from the student's own `profiles` row. RLS keeps that row
 * owner-only, so it needs the server's service role.
 */
export function unenrollStudentOnServer(
  studentCode: string,
  institutionId: string,
  batchId: string,
  profile?: Record<string, unknown> | null
): Promise<InstitutionEnrollResult> {
  return postJson('/api/institution/unenroll', { studentCode, institutionId, batchId }, profile);
}

/**
 * Move an already-enrolled student from one batch to another: updates the
 * student's own `profiles.enrolled_batches` (RLS keeps that row owner-only, so
 * it needs the server's service role, same as enrollment).
 */
export function moveStudentOnServer(
  studentCode: string,
  institutionId: string,
  fromBatchId: string,
  toBatchId: string,
  profile?: Record<string, unknown> | null
): Promise<InstitutionEnrollResult> {
  return postJson(
    '/api/institution/move',
    { studentCode, institutionId, fromBatchId, toBatchId },
    profile
  );
}

export function enrollStudentOnServer(
  studentCode: string,
  institutionId: string,
  batchId: string,
  profile?: Record<string, unknown> | null
): Promise<InstitutionEnrollResult> {
  return postJson('/api/institution/enroll', { studentCode, institutionId, batchId }, profile);
}
