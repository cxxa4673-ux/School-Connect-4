/**
 * institutionPolicy.ts — the institute routes ke DECISIONS, as pure functions.
 *
 * WHY THIS FILE EXISTS
 * --------------------
 * `POST /api/institution/designation` aur `POST /api/institution/faculty` do
 * permission ke faislay lete hain: kaun kisi ka designation badal sakta hai,
 * kaun faculty roster me kisi ko daal sakta hai. Ye faislay pehle route ke
 * andar inline the — matlab koi test unhe chhu nahi sakta tha, aur permission
 * ka rule badalna matlab "chhoota hua code" tha.
 *
 * Ab rule yahan hai (pure, DB-free), route sirf data laata hai aur ise
 * puchta hai. Iska matlab: permission ka har ek pakka (pakka = pinned) test
 * me hai, aur route ka kaam sirf DB se baat karna reh gaya.
 *
 * The rules themselves are the product rules (see
 * `docs/PLAN_FINAL_TUITION_OWNER.md` B5.1):
 *   - a designation grants power, so it is not the browser's to write;
 *   - YOU may take TEACHING power for yourself, never extra CAMPUS power;
 *   - the OWNER of the institute may set any designation on anybody inside it;
 *   - only the owner may touch the faculty roster.
 */

import { canSelfChangeDesignation, designationOf, type InstituteDesignation } from '../lib/designations';

export type PolicyAllow = { ok: true };
export type PolicyDenial = { ok: false; status: number; code: string; message: string };
export type PolicyResult = PolicyAllow | PolicyDenial;

const allow: PolicyAllow = { ok: true };
const deny = (status: number, code: string, message: string): PolicyDenial => ({
  ok: false,
  status,
  code,
  message,
});

/** The row of the person making the request, as the server sees it. */
export type DesignationActor = {
  /** Does this account OWN an institute row? (Ownership, not a role string.) */
  ownsInstitute: boolean;
  /** The institute's School-Connect code (`SC-INS-xxxx`), when it owns one. */
  instituteCode?: string | null;
  /** The actor's own designation (`NULL` = a legacy principal). */
  designation?: string | null;
};

export type DesignationChangeInput = {
  /** Who is asking. */
  callerId: string;
  /** Whose designation is being changed (the caller, for a self-change). */
  targetUid: string;
  /** The target's role — a designation only applies to an institute account. */
  targetRole?: string | null;
  /** The target's institute code — is the person inside the caller's campus? */
  targetInstitutionCode?: string | null;
  /** The designation being written. */
  next: string;
};

/**
 * May `callerId` write `next` on `targetUid`?
 *
 * - A designation belongs to an INSTITUTE account. A student, a parent or a
 *   teacher-role account has none — the write is refused, not ignored.
 * - A self-change may only ADD teaching power. Campus power (the faculty
 *   roster, the public listing, the other staff's designations) belongs to
 *   the owner of the institute, so a coordinator cannot promote themselves.
 * - The OWNER of the institute may set any designation on themselves (they
 *   run the place — including taking a step down and back up).
 * - Somebody ELSE's designation may only be touched by the owner, and only
 *   for somebody inside that institute.
 */
export function decideDesignationChange(input: DesignationChangeInput & { actor: DesignationActor }): PolicyResult {
  const { callerId, targetUid, targetRole, targetInstitutionCode, next, actor } = input;

  if (targetRole !== 'institution_admin') {
    return deny(
      400,
      'NOT_AN_INSTITUTE_ACCOUNT',
      'A designation applies to an institute account, not to a teacher or a student.',
    );
  }

  if (targetUid === callerId) {
    // The owner runs the place: any designation is theirs to take.
    if (actor.ownsInstitute) return allow;
    // A legacy row (NULL designation) reads as a principal — the same default
    // the whole product uses, so a NULL can never be a hidden superpower.
    const current = designationOf({
      role: 'institution_admin',
      instituteDesignation: (actor.designation ?? undefined) as InstituteDesignation | undefined,
    });
    const selfOk = canSelfChangeDesignation(
      { role: 'institution_admin', instituteDesignation: current },
      next as InstituteDesignation,
    );
    if (!selfOk) {
      return deny(
        403,
        'SELF_ESCALATION',
        'You cannot give yourself more campus powers. Ask the institute owner for that.',
      );
    }
    return allow;
  }

  // Somebody else: only the owner of the institute may do it.
  if (!actor.ownsInstitute) {
    return deny(
      403,
      'NOT_INSTITUTION_OWNER',
      'Only the owner of an institute can change somebody else’s designation.',
    );
  }
  // Fail closed: caller must own an institute with a code, and the target
  // must explicitly belong to that exact same institute.
  if (!actor.instituteCode || !targetInstitutionCode || targetInstitutionCode !== actor.instituteCode) {
    return deny(
      403,
      'NOT_YOUR_INSTITUTE',
      'That person does not belong to your institute.',
    );
  }
  return allow;
}

export type FacultyLinkInput = {
  /** Who is adding. */
  callerId: string;
  /** Does the caller own an institute row? */
  ownsInstitute: boolean;
  /** The institute's School-Connect code. */
  instituteCode?: string | null;
  /** The teacher being added (already looked up by School-Connect ID). */
  teacherId?: string | null;
  teacherRole?: string | null;
  teacherInstitutionCode?: string | null;
  /** The School-Connect ID that was typed in (for the message). */
  teacherCode: string;
};

/**
 * May the caller put this teacher on their faculty roster?
 *
 * - Only the owner of an institute may touch the roster.
 * - The person must actually be a teacher (or an institute account that also
 *   teaches) — a student's ID is refused by name.
 * - The owner is already on the roster; adding yourself is refused rather
 *   than duplicated.
 * - A teacher may belong to ONE institute: silently re-pointing them would
 *   take their students away from the previous campus.
 */
export function decideFacultyLink(input: FacultyLinkInput): PolicyResult {
  const { callerId, ownsInstitute, teacherId, teacherRole, teacherInstitutionCode, instituteCode, teacherCode } = input;

  if (!ownsInstitute) {
    return deny(403, 'NOT_INSTITUTION_OWNER', 'Only the owner of an institute can add faculty to it.');
  }
  if (!teacherId) {
    return deny(404, 'TEACHER_NOT_FOUND', `No account found with ID ${teacherCode}.`);
  }
  if (teacherRole !== 'teacher' && teacherRole !== 'institution_admin') {
    return deny(400, 'NOT_A_TEACHER', `${teacherCode} belongs to a ${teacherRole} account, not a teacher.`);
  }
  if (teacherId === callerId) {
    return deny(409, 'IS_THE_OWNER', 'You are the owner of this institute — you are already on its faculty.');
  }
  if (teacherInstitutionCode && teacherInstitutionCode !== instituteCode) {
    return deny(409, 'ALREADY_LINKED', `${teacherCode} already teaches at another institute. Remove them there first.`);
  }
  return allow;
}
