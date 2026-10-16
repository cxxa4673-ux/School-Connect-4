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
import type { AccountType, InstituteDesignation, Institution, UserRole } from '../types';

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

/* -------------------------------------------------------------------------- *
 * "Become a founder" — the Independent Teacher upgrade.
 *
 * A teacher who runs their own tuition or coaching centre needs the campus
 * console (batches, roster, staff, listing) AND the teaching desk (papers,
 * tests, doubts) from ONE account. Turning the existing teacher account into
 * that institute is the honest way to do it — the account keeps its identity,
 * its School-Connect code history and its students' links.
 *
 * `profiles.role` is immutable to browser clients (a student must not be able
 * to promote themselves), so the promotion runs on the server's service role:
 * see POST /api/institution/become-founder in server.ts.
 * -------------------------------------------------------------------------- */
export interface BecomeFounderPayload {
  name: string;
  type: Institution['type'];
  city?: string;
  establishedYear?: number;
}

export interface BecomeFounderResult {
  ok: boolean;
  message: string;
  code?: string;
  /** The promoted profile fields, when the server performed the upgrade. */
  profile?: {
    role: UserRole;
    accountType: AccountType;
    instituteDesignation: InstituteDesignation;
    institutionId: string;
    institutionName: string;
    schoolConnectId: string;
    city?: string;
    type?: Institution['type'];
  };
}

export async function becomeInstituteFounder(
  payload: BecomeFounderPayload,
  profile?: Record<string, unknown> | null
): Promise<BecomeFounderResult> {
  const res = await authorizedFetch(
    '/api/institution/become-founder',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    },
    { profile }
  );
  // The body is read FIRST. A refusal is a normal answer with a normal
  // status (400 / 403 / 409 — "not a teacher", "already attached"), so
  // treating every non-2xx as a network failure threw the server's
  // explanation away and told the person to "retry" a request that can
  // never succeed.
  let data: BecomeFounderResult & { ok?: boolean } = { ok: false, message: 'Could not set up your institute.' };
  let readable = true;
  try {
    data = await res.json();
  } catch {
    readable = false;
  }
  if (data.ok === true) {
    return {
      ok: true,
      message: data.message || 'Your institute is ready.',
      profile: data.profile,
    };
  }
  if (!readable) {
    // The server answered with a status the body does not explain (a proxy
    // error, a cold start). Say something the person can act on instead of
    // leaking the status code.
    return {
      ok: false,
      code: res.status === 401 ? 'SESSION_EXPIRED' : undefined,
      message: authFailureMessage(res) || 'The server sent an unreadable reply. Please retry.',
    };
  }
  return {
    ok: false,
    code: data.code,
    message: data.message || authFailureMessage(res) || 'Could not set up your institute. Please retry.',
  };
}

/* -------------------------------------------------------------------------- *
 * FACULTY ROSTER + THE TEACHER'S OWN BATCHES
 *
 * Two gaps the tuition-owner flow exposed:
 *
 *  - Adding a teacher wrote the roster row on the OWNER's institute row but
 *    never linked the teacher's own account (`institution_id`). The teacher
 *    then had no idea they had joined, and their teaching desk showed nothing.
 *    Linking writes ANOTHER account's profile, so it runs server-side.
 *
 *  - A teacher cannot read the institute row (RLS keeps it to its owner), so
 *    the batches they teach were unreachable. The server returns exactly
 *    their own batches and the students in them — nothing else.
 * -------------------------------------------------------------------------- */
export interface FacultyLinkResult extends InstitutionEnrollResult {
  teacher?: {
    id: string;
    name: string;
    schoolConnectId: string;
    subject?: string;
    qualifications?: string;
    experience?: string;
    avatar?: string;
  };
}

/**
 * POST that keeps the WHOLE answer, not just ok/message.
 *
 * `postJson` drops everything else, and the faculty route answers with the
 * linked teacher (name, subject, avatar) — the roster wants that, and a type
 * that promises a field the transport silently drops is a trap.
 */
async function postJsonFull<T extends { ok?: boolean; message?: string; code?: string }>(
  path: string,
  body: Record<string, unknown>,
  profile?: Record<string, unknown> | null
): Promise<T & { ok: boolean; message: string; code?: string }> {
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
    return { ok: false, code: 'NETWORK_ERROR', message: 'Could not reach the server. Check your connection and retry.' } as T & { ok: boolean; message: string };
  }
  let data: (T & { ok?: boolean; message?: string; code?: string }) = {} as T & { ok?: boolean; message?: string; code?: string };
  try {
    data = (await res.json()) as typeof data;
  } catch {
    const authMessage = authFailureMessage(res);
    if (authMessage) {
      return { ok: false, code: res.status === 401 ? 'SESSION_EXPIRED' : 'FORBIDDEN', message: authMessage } as T & { ok: boolean; message: string };
    }
    return { ok: false, code: 'BAD_RESPONSE', message: `Server answered with status ${res.status}. Please retry.` } as T & { ok: boolean; message: string };
  }
  if (data.ok === true) {
    return { ...data, ok: true, message: data.message || 'Done.' };
  }
  return {
    ...data,
    ok: false,
    code:
      data.code ||
      (res.status === 401 ? 'SESSION_EXPIRED' : res.status === 403 ? 'FORBIDDEN' : undefined),
    message:
      res.status === 401 || res.status === 403
        ? explainAuthFailure(res.status, data as Record<string, unknown>)
        : data.message || 'Something went wrong. Please retry.',
  };
}

/** Put a teacher on the roster AND link their account to this institute. */
export function linkFacultyOnServer(
  teacherCode: string,
  profile?: Record<string, unknown> | null
): Promise<FacultyLinkResult> {
  return postJsonFull<FacultyLinkResult>('/api/institution/faculty', { teacherCode }, profile);
}

/** Take a teacher off the roster and unlink their account. */
export function unlinkFacultyOnServer(
  teacherCode: string,
  profile?: Record<string, unknown> | null
): Promise<InstitutionEnrollResult> {
  return postJson('/api/institution/faculty/remove', { teacherCode }, profile);
}

export interface MyBatchesResult {
  ok: boolean;
  message: string;
  code?: string;
  batches: Record<string, unknown>[];
  students: Record<string, unknown>[];
  institutionName?: string | null;
  institutionId?: string | null;
}

/** The batches THIS teacher teaches, and the students in them. */
export async function fetchMyBatchesOnServer(
  profile?: Record<string, unknown> | null
): Promise<MyBatchesResult> {
  let res: Response;
  try {
    res = await authorizedFetch('/api/institution/my-batches', { headers: { accept: 'application/json' } }, { profile });
  } catch {
    return { ok: false, message: 'Could not reach the server. Check your connection and retry.', batches: [], students: [] };
  }
  let data: Partial<MyBatchesResult> & { ok?: boolean } = {};
  try {
    data = (await res.json()) as typeof data;
  } catch {
    const authMessage = authFailureMessage(res);
    return {
      ok: false,
      code: res.status === 401 ? 'SESSION_EXPIRED' : 'BAD_RESPONSE',
      message: authMessage || 'The server sent an unreadable reply. Please retry.',
      batches: [],
      students: [],
    };
  }
  if (data.ok === true) {
    return {
      ok: true,
      message: 'Your batches are loaded.',
      batches: Array.isArray(data.batches) ? data.batches : [],
      students: Array.isArray(data.students) ? data.students : [],
      institutionName: data.institutionName ?? null,
      institutionId: data.institutionId ?? null,
    };
  }
  return {
    ok: false,
    code: data.code,
    message: data.message || 'Could not load your batches. Please retry.',
    batches: [],
    students: [],
  };
}

/* -------------------------------------------------------------------------- *
 * DESIGNATION CHANGE
 *
 * A designation grants permissions, so it cannot be written from the browser
 * like a profile field: `profiles` has a permissive UPDATE policy, and a
 * coordinator who could write their own `institute_designation` could hand
 * themselves the faculty roster and the public listing.
 *
 * The server enforces the rule the product wants:
 *   - you may change YOUR OWN designation only if the new one does not grant
 *     more CAMPUS power than the one you have (teaching power is yours to
 *     take — it is your own craft);
 *   - somebody ELSE's designation may only be changed by the institute owner.
 * -------------------------------------------------------------------------- */
export interface DesignationChangeResult extends InstitutionEnrollResult {
  instituteDesignation?: InstituteDesignation;
}

export function changeDesignationOnServer(
  instituteDesignation: InstituteDesignation,
  targetUid?: string,
  profile?: Record<string, unknown> | null
): Promise<DesignationChangeResult> {
  return postJson(
    '/api/institution/designation',
    { instituteDesignation, targetUid },
    profile
  ) as Promise<DesignationChangeResult>;
}
