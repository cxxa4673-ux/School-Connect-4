import { ExamType, UserProfile } from '../types';
import { hasTeachCap } from './designations';

/**
 * Track-visibility rules (P1):
 *  - Only Class 9–12 and Dropper profiles may pick a target exam — younger
 *    students have no exam track, so the onboarding/profile field is hidden.
 *  - PYQ (exam prep) opens when a target exam is set; admins live on the
 *    independent side; teachers stay on the school side.
 *  - Classroom Tests belong to school-connected students and teachers.
 *  Existing (grandfathered) target exams are never cleared by these rules —
 *  they only gate new selections and navigation visibility.
 *
 * ── School track + prep track (2026-10-15) ──────────────────────────────────
 * The two tracks are SEPARATE things and neither one erases the other:
 *
 *   SCHOOL track  = `standardClass` (+ `institutionId` when the student is
 *                   enrolled somewhere). Class/board study, syllabus, NCERT,
 *                   school papers. Every student has this, always.
 *   PREP track    = `enrolledExams[]` — the exams the student is preparing for.
 *                   OPTIONAL (may be empty = school-only) and PLURAL (JEE Main
 *                   + WBJEE, say).
 *
 * Before this, one field did both jobs: `targetExam`. That forced every student
 * into an exam (a Class 12 school-only student was parked on the sign-up
 * default "JEE Main"), and switching exams from the navbar OVERWROTE the
 * profile, so a second exam replaced the first instead of joining it.
 *
 * `enrolledExams === undefined` means "not migrated yet" and is read through
 * the `targetExam` fallback, so no existing account changes behaviour on the
 * first load after this shipped. Only an explicit empty array means school-only.
 */
const EXAM_ELIGIBLE_CLASS = /(Class (9|10|11|12)|Dropper)/i;

export const canSelectExam = (standardClass?: string) =>
  !!standardClass && EXAM_ELIGIBLE_CLASS.test(standardClass);

/** The only exam track a Class 1–8 learner is on: their school boards. */
export const JUNIOR_EXAM: ExamType = 'Boards';

/** Which tracks this account is actually running. */
export type StudyTrack = 'school' | 'exam' | 'both';

type ExamListProfile = Pick<UserProfile, 'role' | 'targetExam' | 'standardClass' | 'enrolledExams'>;
type TrackProfile = ExamListProfile & Pick<UserProfile, 'institutionId'>;

/**
 * THE school-side rule: a student is "school connected" when they belong to a
 * real institution. Deliberately ONE definition — `accountType` is set at
 * sign-up and never updated when a student joins later, so the two used to
 * disagree (a menu gated on `institutionId` next to a filter gated on
 * `accountType` showed an empty Classroom Tests screen to every student who
 * joined after signing up). Use this everywhere a screen or filter asks "is
 * this a school student?".
 *
 * `'indep'` is the app's own PLACEHOLDER institution (`AppContext` builds an
 * "Independent Candidate" record with `id: 'indep'` for every account that has
 * no school, and older accounts even had that shared id stamped onto their
 * profile). It is not a school, and every other part of the app already says so
 * — `AffiliationPanel`, `TestSeriesList` (`affiliated`), `institutionLinks.ts`
 * and the `guard_institution_affiliation` DB trigger all compare against
 * `'indep'`. A plain truthiness check here would count that placeholder as a
 * school link, which is exactly the "Classroom Tests menu with an empty list"
 * bug this module exists to kill.
 */
export const INSTITUTION_PLACEHOLDER = 'indep';

export const isSchoolLinked = (
  u: Pick<UserProfile, 'institutionId'> | null | undefined,
): boolean => {
  const id = u?.institutionId?.trim();
  return Boolean(id && id !== INSTITUTION_PLACEHOLDER);
};

/** Display-only: no exam track does not imply school affiliation or a school class.
 * Derive this from the profile on every render (including restored sessions).
 * Never use a display label to grant roles, affiliation, or exam access.
 */
export const studentStudyLabel = (
  u: Pick<UserProfile, 'institutionId' | 'standardClass'> | null | undefined,
): string => {
  if (isSchoolLinked(u)) return 'School study';
  if (/^Class ([1-9]|1[0-2])$/i.test(u?.standardClass?.trim() || '')) {
    return 'Class study';
  }
  return 'Independent study';
};

/**
 * The direct-to-consumer ("independent") account — the ONLY account that pays
 * for its own plan.
 *
 * Everything school-linked is "dependent": the institution buys the seat, so a
 * paid-plan ad (Pro Pass cards, AI Booster, "Unlock for ₹X", Institute Plans
 * price grid) is noise at best and a double charge at worst. Read the LIVE
 * `institutionId`, never just the signup-time `accountType`: a student who
 * joined a school later still carries `accountType: 'independent'`, and the
 * `'indep'` placeholder is not a school (see `isSchoolLinked`).
 *
 * `accountType === 'institution'` is treated as dependent even before the
 * invite/approval flow stamps `institutionId`, so a pending school account is
 * never upsold a personal pass in the meantime.
 */
export const isIndependentAccount = (
  u: Pick<UserProfile, 'role' | 'accountType' | 'institutionId'> | null | undefined,
): boolean => {
  if (!u) return false;
  if (u.accountType === 'institution') return false;
  return !isSchoolLinked(u);
};

/**
 * The prep track as a list — ALWAYS use this instead of reading
 * `enrolledExams` / `targetExam` directly.
 *
 *  - explicit array (including `[]`) → exactly that list, de-duplicated;
 *  - legacy profile → `[targetExam]`, or `[Boards]` when none is set (which is
 *    what the old code treated as the learner's exam).
 */
export const enrolledExamsFor = (u: ExamListProfile | null | undefined): ExamType[] => {
  if (!u) return [];
  if (Array.isArray(u.enrolledExams)) {
    return [...new Set(u.enrolledExams.filter(Boolean))] as ExamType[];
  }
  return [u.targetExam || JUNIOR_EXAM];
};

/**
 * The prep track the profile LISTS — the raw fact, legacy fallback included.
 *
 * Use this when the question is about the stored data ("does this profile carry
 * an exam?", "what should be cleared when the class changes?"). Use
 * `prepExamsFor` instead for anything the student can see.
 */
export const hasExamTrack = (u: ExamListProfile | null | undefined): boolean =>
  enrolledExamsFor(u).length > 0;

/**
 * The prep track the app should actually WORK in.
 *
 * Class 1–8 has no entrance track at all (`canSelectExam`), so an exam on such a
 * profile — a legacy sign-up default of "JEE Main", or an exam picked before the
 * class was corrected — must not open a single exam screen. Everything the
 * student can SEE (PYQ Explorer, exam switcher, prep tiles, track labels) goes
 * through here, which is why a junior is school-only no matter what the row
 * still says. `hasExamTrack` keeps answering the data question above, so the
 * clearing branch in `AppContext.updateStudentTrack` still fires for exactly
 * these profiles.
 */
export const prepExamsFor = (u: ExamListProfile | null | undefined): ExamType[] => {
  if (u?.role === 'student' && u.standardClass && !canSelectExam(u.standardClass)) {
    return [];
  }
  return enrolledExamsFor(u);
};

/**
 * School-only: a student who studies their class/board syllabus and is not
 * preparing for any entrance exam. Every exam surface (PYQ Explorer, exam
 * switcher, prep tiles) must be hidden for them — they never chose an exam, so
 * showing one is a fabricated goal.
 */
export const isSchoolOnly = (u: ExamListProfile | null | undefined): boolean =>
  u?.role === 'student' && prepExamsFor(u).length === 0;

/** Which of the two tracks this account runs — used for labels, never for gating. */
export const studyTrackOf = (u: TrackProfile | null | undefined): StudyTrack => {
  const exams = prepExamsFor(u).length > 0;
  const school = isSchoolLinked(u);
  if (exams && school) return 'both';
  return exams ? 'exam' : 'school';
};

/**
 * The exam a student profile should actually be working in.
 *
 * Class 1–8 has no entrance track, so whatever `targetExam` the profile still
 * carries (a signup default of "JEE Main", or an exam chosen before the class
 * was changed) must NOT drive the app — every exam-scoped screen would keep
 * showing JEE content to a Class 6 student. Those classes resolve to Boards.
 * Class 9–12 / Dropper keep the exam they picked; with none picked they fall
 * back to Boards too, never to a competitive exam they never chose. A
 * school-only student (`enrolledExams: []`) resolves to Boards as well: the
 * board/class syllabus is their scope.
 */
export const effectiveExamFor = (
  u: Pick<UserProfile, 'targetExam' | 'standardClass'> &
    Partial<Pick<UserProfile, 'enrolledExams'>> | null | undefined,
): ExamType | undefined => {
  if (!u) return undefined;
  const cls = u.standardClass;
  if (cls && !canSelectExam(cls)) return JUNIOR_EXAM;
  if (Array.isArray(u.enrolledExams)) {
    return enrolledExamsFor({
      role: 'student',
      targetExam: u.targetExam,
      standardClass: cls,
      enrolledExams: u.enrolledExams,
    })[0] ?? JUNIOR_EXAM;
  }
  if (u.targetExam) return u.targetExam;
  return cls ? JUNIOR_EXAM : undefined;
};

/**
 * Exam choices for the navbar switcher: the student's own prep track first, the
 * rest of the catalogue under "add another exam".
 *
 * A legacy profile has no explicit list, so its `enrolled` entry is simply the
 * exam it is already on — i.e. today's behaviour, only grouped.
 */
export const examSwitchOptions = (
  u: ExamListProfile & { role: UserProfile['role'] },
  available: readonly ExamType[],
): { enrolled: ExamType[]; more: ExamType[] } => {
  const enrolled = enrolledExamsFor(u);
  const more = available.filter((exam) => !enrolled.includes(exam));
  return { enrolled, more };
};

export const seesPYQ = (
  u: Pick<UserProfile, 'role' | 'targetExam' | 'standardClass' | 'enrolledExams'>,
) =>
  u.role === 'institution_admin'
    ? true
    : u.role === 'teacher'
      // NO. A teacher's learners are their own school batches; the previous
      // years' bank is the independent candidate's grind (JEE Main / NEET),
      // and it opens on "attempt this paper". A faculty member still authors
      // previous-year questions from the composer — that is a different screen
      // from this bank, and it stays.
      ? false
      : u.role === 'student'
        ? // The prep track is the only thing that opens PYQ. `[]` = school-only,
          // and Class 1–8 is school-only by construction (prepExamsFor).
          !isSchoolOnly(u)
        : // Parents and anyone else never had exam screens — unchanged.
          Boolean(u.targetExam || u.standardClass);

/**
 * Whether "Classroom Tests" belongs in this account's navigation.
 *
 * This is the SIDEBAR/NAVIGATION rule (a school's papers are only useful to
 * someone who belongs to a school). It is deliberately NOT the gate for the
 * `test-series` view: that view hosts two different feeds, and the one an
 * independent aspirant gets is their mock series — see `testFeedFor`.
 */
export const seesClassroomTests = (
  u: Pick<UserProfile, 'role' | 'institutionId' | 'instituteDesignation'>,
) =>
  u.role === 'teacher'
    ? true
    : u.role === 'institution_admin'
      // Classroom tests are the papers a teacher schedules into a batch, so
      // they belong to whoever composes tests (the teaching designations).
      // A principal runs the campus's own exam screen instead.
      ? hasTeachCap(u, 'T2')
      : isSchoolLinked(u);

/** The three feeds the Test Series screen can render. */
export type TestFeedSource = 'school' | 'prep' | 'all';

type TestFeedProfile = ExamListProfile & Pick<UserProfile, 'institutionId'>;

/**
 * Which test feed an account opens by default — the school/prep split.
 *
 *  - school: a school-linked student sees THEIR school's papers and class-tagged
 *    practice. An exam mock from a coaching brand is not school work, so it is
 *    not here (a dual-track student reaches mocks via PYQ → Mocks).
 *  - prep:   an independent aspirant (prep track, no school) sees exactly the
 *    exam-scoped papers; that IS their test series, which is why the view must
 *    render for them even though "Classroom Tests" stays out of their sidebar.
 *  - all:    staff and parents preview the whole catalogue, unchanged.
 *
 * A school-only learner with no school gets `school` as well: class/board
 * practice, never another exam's papers.
 */
export const testFeedFor = (u: TestFeedProfile): TestFeedSource => {
  if (u.role !== 'student') return 'all';
  if (isSchoolLinked(u)) return 'school';
  return prepExamsFor(u).length > 0 ? 'prep' : 'school';
};

/**
 * Profile-level gate for the two track views; every other view passes.
 *
 * Only `pyq` is gated: it is exam content, and a student who is not preparing
 * for an exam must not be shown it. `test-series` is NOT gated — its content is
 * decided by `testFeedFor`, and blocking the view bounced independent aspirants
 * (and parents) off their own mock feed and their "back to tests" buttons. The
 * nav entry for school papers is still `seesClassroomTests`.
 */
export const trackViewAllowed = (
  view: string,
  u: Pick<
    UserProfile,
    'role' | 'targetExam' | 'institutionId' | 'standardClass' | 'enrolledExams'
  >,
) => (view === 'pyq' ? seesPYQ(u) : true);
