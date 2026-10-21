/**
 * DESIGNATIONS — what a person does INSIDE an institute.
 *
 * THE TWO AXES
 * ------------
 * The app has always had a ROLE (student / parent / teacher / institution_admin).
 * The role says WHAT you own: your own account, your child, your classes, or an
 * institute. It is the string the data layer trusts — RLS owner keys, the
 * service-role enrollment routes, the roster writes — so it never changes.
 *
 * A DESIGNATION says HOW MUCH of an institute you use, and what your profile
 * looks like. It only exists for `role === 'institution_admin'`, because that
 * is the only role that owns an institute row.
 *
 *   role = 'teacher'             → a faculty member (personal teaching title
 *                                   only; no campus access, ever)
 *   role = 'institution_admin'   → owns the institute row; the designation
 *                                   decides which parts of the campus console
 *                                   they run and whether they teach as well
 *
 * WHY THIS EXISTS
 * ---------------
 * A coaching / tuition owner teaches their own batch AND runs the place. Forcing
 * them to pick "Principal" (then they cannot author a paper) or "Teacher" (then
 * they cannot enrol a single student) meant a real institute had to hire a
 * second account just to use the product. `institution_admin` + designation
 * `teacher` is that person: the campus console AND the teaching desk, one
 * account, one place.
 *
 * THE MATRIX
 * ----------
 * Campus capabilities (C1..C6) and teaching capabilities (T1..T5) are the
 * vocabulary. Every screen, every action and every profile field in the app
 * hangs off exactly one of them, so "what can this person do" has ONE answer
 * instead of being re-derived in the sidebar, the router and the API.
 *
 * The map is deliberately data, not code: changing who may hire faculty is one
 * line here, and every surface that reads it moves together.
 */
import type { AppView } from '../context/AppContext';
import type { UserProfile } from '../types';

/* -------------------------------------------------------------------------- */
/* The designations                                                            */
/* -------------------------------------------------------------------------- */

/**
 * The institute-side designations. Typed, because a designation now grants
 * permissions — a free-text title cannot be allowed to grant anything.
 */
export const INSTITUTE_DESIGNATIONS = [
  'owner',
  'teacher',
  'director',
  'principal',
  'coordinator',
  'administrator',
] as const;

export type InstituteDesignation = (typeof INSTITUTE_DESIGNATIONS)[number];

/**
 * Is this one of the six designations?
 *
 * The read paths (a `profiles` row, a sign-up metadata blob, a server reply)
 * all have to answer the same question, and the answer must be "is it one of
 * the six", NOT "is it one of the two the reader happened to remember". A
 * hand-edited row or a stale metadata key must never invent a designation —
 * and a legitimate one must never be dropped on the way in.
 */
export function isInstituteDesignation(value: unknown): value is InstituteDesignation {
  return (
    typeof value === 'string' &&
    (INSTITUTE_DESIGNATIONS as readonly string[]).includes(value.trim())
  );
}

/** The value a profile with no designation is treated as (legacy rows). */
export const DEFAULT_INSTITUTE_DESIGNATION: InstituteDesignation = 'principal';

/** What each designation is called in the UI. One place, so every surface agrees. */
export const DESIGNATION_LABELS: Record<InstituteDesignation, string> = {
  owner: 'Founder / Owner',
  teacher: 'Teacher / Owner-Teacher',
  director: 'Director',
  principal: 'Principal',
  coordinator: 'Academic Coordinator',
  administrator: 'Administrator',
};

/** One line explaining what picking this designation means. */
export const DESIGNATION_HINTS: Record<InstituteDesignation, string> = {
  owner: 'Aap institute ke malik ho — campus + teaching, sab kuch aapke paas.',
  teacher: 'Aap khud padhate ho aur institute bhi chalate ho — campus + teaching desk, dono.',
  director: 'Aap academic head ho — papers, tests, faculty aur batches. Store/listing aapke paas nahi.',
  principal: 'Aap school ke head ho — campus pura chalate ho, khud padhate nahi.',
  coordinator: 'Aap batches, timetable aur students sambhalte ho — faculty/listing nahi.',
  administrator: 'Aap admissions aur records dekhte ho — students hi, baaki nahi.',
};

/** Short badges (navbar, faculty cards, public profile). */
export const DESIGNATION_BADGES: Record<InstituteDesignation, string> = {
  owner: 'Founder',
  teacher: 'Owner-Teacher',
  director: 'Director',
  principal: 'Principal',
  coordinator: 'Coordinator',
  administrator: 'Administrator',
};

/**
 * The profile TITLE that belongs to a designation.
 *
 * A designation is what a person may DO inside the institute; the title is
 * the single word that appears on their profile. The two are the SAME six
 * things, so a form must never offer both as two free choices: picking
 * "Academic Coordinator" as the role and "Director" as the title produced an
 * account that answered two different questions at once, and only the role
 * had any power behind it.
 *
 * One designation, one title — the title therefore FOLLOWS the designation.
 */
export const DESIGNATION_TITLES: Record<InstituteDesignation, string> = {
  owner: 'Owner',
  teacher: 'Teacher',
  director: 'Director',
  principal: 'Principal',
  coordinator: 'Coordinator',
  administrator: 'Administrator',
};

/**
 * The title that goes with a designation.
 *
 * A row that carries no designation reads as a legacy principal, so its
 * title is the principal's — never an empty string.
 */
export function designationTitle(
  designation: InstituteDesignation | null | undefined
): string {
  if (!designation || !isInstituteDesignation(designation)) {
    return DESIGNATION_TITLES[DEFAULT_INSTITUTE_DESIGNATION];
  }
  return DESIGNATION_TITLES[designation];
}

/* -------------------------------------------------------------------------- */
/* Capabilities                                                                */
/* -------------------------------------------------------------------------- */

export type CampusCap = 'C1' | 'C2' | 'C3' | 'C4' | 'C5' | 'C6';
export type TeachCap = 'T1' | 'T2' | 'T3' | 'T4' | 'T5';

/** What each campus capability covers (for the UI copy + the API guard). */
export const CAMPUS_CAP_MEANING: Record<CampusCap, string> = {
  C1: 'Batches',
  C2: 'Students',
  C3: 'Tests',
  C4: 'Faculty',
  C5: 'Public listing & join requests',
  C6: 'Exams, classes & audit',
};

/** What each teaching capability covers. */
export const TEACH_CAP_MEANING: Record<TeachCap, string> = {
  T1: 'Author questions & PYQs',
  T2: 'Compose tests & classroom tests',
  T3: 'Resolve student doubts',
  T4: 'Marketplace & library',
  T5: 'Syllabus mastery tracking',
};

/**
 * THE MATRIX.
 *
 * campus: which parts of the campus console this designation runs.
 * teaching: which parts of the teaching desk this designation uses.
 *
 * Rows that look alike are aliases on purpose:
 *  - `owner` and `teacher` both run everything today. The difference is the
 *    label and the fact that `owner` is the one who may hand designations to
 *    other people (and, later, transfer the institute itself).
 *  - `principal` is exactly what every legacy institute admin could do before
 *    this matrix existed — campus full, no teaching desk. That is deliberate:
 *    upgrading a designation must never silently take a screen away.
 */
export const DESIGNATION_CAPS: Record<
  InstituteDesignation,
  { campus: CampusCap[]; teaching: TeachCap[] }
> = {
  owner: {
    campus: ['C1', 'C2', 'C3', 'C4', 'C5', 'C6'],
    teaching: ['T1', 'T2', 'T3', 'T4', 'T5'],
  },
  teacher: {
    campus: ['C1', 'C2', 'C3', 'C4', 'C5', 'C6'],
    teaching: ['T1', 'T2', 'T3', 'T4', 'T5'],
  },
  director: {
    campus: ['C1', 'C2', 'C3', 'C4', 'C5', 'C6'],
    teaching: ['T1', 'T2', 'T3'],
  },
  principal: {
    campus: ['C1', 'C2', 'C3', 'C4', 'C5', 'C6'],
    teaching: [],
  },
  coordinator: {
    campus: ['C1', 'C2', 'C3'],
    teaching: [],
  },
  administrator: {
    campus: ['C2'],
    teaching: [],
  },
};

/* -------------------------------------------------------------------------- */
/* Screens                                                                     */
/* -------------------------------------------------------------------------- */

/**
 * The campus console shell. Every campus designation gets it.
 *
 * `institution-attendance` and `institution-timetable` live here rather than
 * behind a cap: the register and the week are things the whole office reads
 * (a warden checking who was in, an administrator answering a parent). Writing
 * them is still gated further in — the teacher owns the register, C6 owns the
 * timetable — so the shell list can be generous without granting a write.
 */
export const CAMPUS_SHELL_VIEWS: AppView[] = [
  'institution-portal',
  'institution-attendance',
  'institution-timetable',
];

/** The teaching desk shell. Any teaching capability gets it. */
export const TEACHING_SHELL_VIEWS: AppView[] = ['teacher-portal', 'teacher-batches'];

/** Which screen each campus capability opens. */
export const CAMPUS_CAP_VIEWS: Record<CampusCap, AppView[]> = {
  C1: ['institution-batches'],
  C2: ['institution-students'],
  C3: ['institution-tests'],
  C4: ['institution-faculty'],
  C5: ['institution-public-profile', 'institution-join-requests'],
  C6: ['institution-settings'],
};

/** Which screen each teaching capability opens. */
export const TEACH_CAP_VIEWS: Record<TeachCap, AppView[]> = {
  T1: ['teacher-create-question'],
  T2: ['teacher-create-test', 'test-series'],
  T3: ['teacher-doubts'],
  T4: ['teacher-marketplace'],
  T5: ['syllabus'],
};

/**
 * The screens EVERY signed-in account may open — the ones that are not a
 * role's craft: your own history, your own attempts, the shared tools, the
 * public directory and the legal pages.
 *
 * For an institute account this is deliberately generous (the library, the
 * store, the practice engine): those are "your own content" tools, not
 * campus management, and taking them away from a long-standing admin would be
 * a regression with no upside.
 */
export const COMMON_SIGNED_IN_VIEWS: AppView[] = [
  // Your own practice + results.
  'pyq',
  'history',
  'test-result',
  'cbt-engine',
  'cbt-live',
  // Shared tools.
  'ai-tools',
  'study-groups',
  // Your own content (library + store).
  'book-store',
  'seller-panel',
  'ncert',
  // Conversation.
  'doubt-chat',
  'chat',
  'forum',
  // Public directory + platform console.
  'institutes',
  'institute-profile',
  'admin-console',
  // Legal.
  'tos',
  'privacy',
  'contact',
  'refund',
];

/* -------------------------------------------------------------------------- */
/* Profile shape                                                               */
/* -------------------------------------------------------------------------- */

/**
 * The profile fields a designation owns. The profile form renders from this
 * map, so changing the designation genuinely changes the profile: a Principal
 * is never asked for a subject, and an Owner-Teacher always is.
 *
 * The keys are real `UserProfile` keys — the form reads and writes them as they
 * are. A field that a designation does not list is HIDDEN, never deleted: the
 * value stays on the profile so switching back does not lose it.
 */
export type DesignationProfileField =
  | 'name'
  | 'phone'
  | 'city'
  | 'bio'
  | 'subject'
  | 'subjects'
  | 'qualifications'
  | 'experience'
  | 'availability'
  | 'department';

export const PROFILE_FIELDS_BY_DESIGNATION: Record<
  InstituteDesignation,
  DesignationProfileField[]
> = {
  owner: [
    'name',
    'phone',
    'city',
    'bio',
    'subject',
    'subjects',
    'qualifications',
    'experience',
    'availability',
  ],
  teacher: [
    'name',
    'phone',
    'city',
    'bio',
    'subject',
    'subjects',
    'qualifications',
    'experience',
    'availability',
  ],
  director: ['name', 'phone', 'city', 'bio', 'qualifications', 'experience'],
  principal: ['name', 'phone', 'city', 'bio', 'qualifications', 'experience'],
  coordinator: ['name', 'phone', 'city', 'bio', 'availability'],
  administrator: ['name', 'phone', 'city'],
};

/** The heading the profile form uses for the teaching half of the profile. */
export const TEACHING_PROFILE_FIELDS: DesignationProfileField[] = [
  'subject',
  'subjects',
  'qualifications',
  'experience',
  'availability',
];

/* -------------------------------------------------------------------------- */
/* Helpers                                                                     */
/* -------------------------------------------------------------------------- */

/**
 * The designation of an account, normalised.
 *
 * A profile with no designation is a `principal` — which is exactly what every
 * institute admin could do before this matrix existed. A teacher-role account
 * is never given an institute designation (it is a personal title, not a
 * permission).
 */
export function designationOf(
  user: Pick<UserProfile, 'role' | 'instituteDesignation'> | null | undefined
): InstituteDesignation {
  if (!user || user.role !== 'institution_admin') return 'principal';
  const raw = (user.instituteDesignation || '').trim() as InstituteDesignation;
  if (!raw || !INSTITUTE_DESIGNATIONS.includes(raw)) return DEFAULT_INSTITUTE_DESIGNATION;
  return raw;
}

/** True when this designation runs a given part of the campus. */
export function hasCampusCap(
  user: Pick<UserProfile, 'role' | 'instituteDesignation'> | null | undefined,
  cap: CampusCap
): boolean {
  if (!user || user.role !== 'institution_admin') return false;
  return DESIGNATION_CAPS[designationOf(user)].campus.includes(cap);
}

/** True when this designation uses a given part of the teaching desk. */
export function hasTeachCap(
  user: Pick<UserProfile, 'role' | 'instituteDesignation'> | null | undefined,
  cap: TeachCap
): boolean {
  if (!user || user.role !== 'institution_admin') return false;
  return DESIGNATION_CAPS[designationOf(user)].teaching.includes(cap);
}

/**
 * Does this designation TEACH?
 *
 * Three designations carry teaching power: the owner, the owner-teacher and
 * the director. Every surface that asks "does this person need a subject?"
 * (onboarding, the profile form, the teaching desk) asks it here, so the
 * answer is the same everywhere.
 */
export function designationTeaches(
  designation: InstituteDesignation | null | undefined
): boolean {
  if (!designation) return false;
  return DESIGNATION_CAPS[designation].teaching.length > 0;
}

/** True when this account both runs an institute AND teaches in it. */
export function isOwnerTeacher(
  user: Pick<UserProfile, 'role' | 'instituteDesignation'> | null | undefined
): boolean {
  if (!user || user.role !== 'institution_admin') return false;
  return DESIGNATION_CAPS[designationOf(user)].teaching.length > 0;
}

/**
 * Every screen this account may open inside the institute — the campus console,
 * the teaching desk and the shared tools, derived from the designation.
 *
 * This is the ONE place the matrix turns into screens, so the sidebar, the
 * router and the API guard cannot disagree about what somebody may open.
 */
export function viewsForDesignation(
  user: Pick<UserProfile, 'role' | 'instituteDesignation'> | null | undefined
): AppView[] {
  const caps = DESIGNATION_CAPS[designationOf(user)];
  const views = new Set<AppView>([...COMMON_SIGNED_IN_VIEWS]);
  if (caps.campus.length) {
    for (const v of CAMPUS_SHELL_VIEWS) views.add(v);
  }
  for (const cap of caps.campus) {
    for (const v of CAMPUS_CAP_VIEWS[cap]) views.add(v);
  }
  if (caps.teaching.length) {
    for (const v of TEACHING_SHELL_VIEWS) views.add(v);
    for (const cap of caps.teaching) {
      for (const v of TEACH_CAP_VIEWS[cap]) views.add(v);
    }
  }
  return [...views];
}

/** The profile fields this account's designation owns. */
export function profileFieldsFor(
  user: Pick<UserProfile, 'role' | 'instituteDesignation'> | null | undefined
): DesignationProfileField[] {
  if (!user || user.role !== 'institution_admin') {
    // A faculty member's profile is a TEACHING profile, always.
    return [
      'name',
      'phone',
      'city',
      'bio',
      'subject',
      'subjects',
      'qualifications',
      'experience',
      'availability',
    ];
  }
  return PROFILE_FIELDS_BY_DESIGNATION[designationOf(user)];
}

/** A one-line description of what this account is inside the institute. */
export function designationCaption(
  user: Pick<UserProfile, 'role' | 'instituteDesignation'> | null | undefined
): string {
  if (!user || user.role !== 'institution_admin') return '';
  const d = designationOf(user);
  const label = DESIGNATION_LABELS[d];
  if (DESIGNATION_CAPS[d].teaching.length) {
    return `${label} — you teach here and run the institute.`;
  }
  return `${label} — you run the campus.`;
}

/**
 * May this account change its OWN designation to `next`?
 *
 * The rule: the new designation must not grant a CAMPUS capability you do
 * not already hold — otherwise a Coordinator could promote themselves to
 * Owner and hire faculty, publish a public listing and read the whole
 * student roster. Returning to a designation with FEWER campus caps is always
 * allowed (a demotion is never an escalation).
 *
 * Teaching is the person's own craft, so a Principal (who already runs the
 * whole campus) may take a teaching designation for themselves. Note that
 * every teaching designation — teacher / owner / director — also carries the
 * full campus C1-C6, so a Coordinator cannot take one on their own: the
 * owner of the institute sets that (see the server policy in
 * `src/server/institutionPolicy.ts`).
 */
export function canSelfChangeDesignation(
  user: Pick<UserProfile, 'role' | 'instituteDesignation'> | null | undefined,
  next: InstituteDesignation
): boolean {
  if (!user || user.role !== 'institution_admin') return false;
  const current = DESIGNATION_CAPS[designationOf(user)];
  const target = DESIGNATION_CAPS[next];
  return !target.campus.some((cap) => !current.campus.includes(cap));
}

/**
 * True for a teacher who has NOT joined an institute yet.
 *
 * This is the person the Faculty Desk offers "start your own institute" to:
 * they teach, and they are the one who owns the tuition — so the account they
 * hold is the one that has to become the institute.
 */
export function isIndependentTeacher(
  user: Pick<UserProfile, 'role' | 'accountType' | 'institutionId'> | null | undefined
): boolean {
  if (!user || user.role !== 'teacher') return false;
  if (user.accountType === 'institution') return false;
  return !user.institutionId || user.institutionId === 'indep';
}

/**
 * The designation picker used by sign-up, onboarding and the profile modal.
 * Same source as the matrix, so the copy can never promise a screen the
 * designation does not grant.
 */
export const DESIGNATION_OPTIONS: {
  value: InstituteDesignation;
  label: string;
  hint: string;
}[] = INSTITUTE_DESIGNATIONS.map((value) => ({
  value,
  label: DESIGNATION_LABELS[value],
  hint: DESIGNATION_HINTS[value],
}));

