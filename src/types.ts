import type { InstituteDesignation } from './lib/designations';

export type UserRole = 'student' | 'parent' | 'teacher' | 'institution_admin';

export type AccountType = 'independent' | 'institution';

/**
 * The INSTITUTE-side designation of an institute account.
 *
 * A fifth user role ("teacher who also runs the place") was deliberately NOT
 * added: the role string is load-bearing in ~130 places (RLS policies, server
 * routes, the view allowlist, the sidebar, the platform-admin directory), and a
 * new one would have to be re-implemented in every one of them. Instead the
 * role stays `institution_admin` — which is what the DATA layer already trusts
 * for "this account owns an institute" — and this designation says what the
 * person does INSIDE it:
 *
 *   'owner'         → founder of the institute: the whole campus + the teaching
 *                     desk (papers, tests, doubts, store, syllabus).
 *   'teacher'       → teaches here AND runs it: the same two halves, which is
 *                     the tuition/coaching owner who teaches their own batch.
 *   'director'      → academic head: the campus + papers/tests/doubts.
 *   'principal'     → school head: the campus, no teaching desk. This is what
 *                     every institute admin could do before designations
 *                     existed, so legacy rows keep exactly their behaviour.
 *   'coordinator'   → batches, students, tests.
 *   'administrator' → admissions and records.
 *
 * The designation also decides the PROFILE: a principal is never asked for a
 * subject, an owner-teacher always is. See `src/lib/designations.ts`.
 */
export type { InstituteDesignation };

export type ExamType =
  | 'Boards'
  | 'JEE Main'
  | 'JEE Advanced'
  | 'WBJEE'
  | 'NEET UG'
  | 'CUET UG'
  | 'SSC CGL'
  | 'UPSC CSE'
  | 'CBSE Class 12'
  | 'CBSE Class 11'
  | 'CBSE Class 10'
  | 'NDA / CDS'
  // Repository-backed community PYQ banks (activated from the Admin Console;
  // content ships with the app — never copied into the database).
  | 'BITSAT'
  | 'MHT CET'
  | 'KCET'
  | 'AP EAPCET'
  | 'TG EAPCET'
  | 'GUJCET'
  | 'COMEDK'
  | 'VITEEE'
  | 'Other';

export type SubjectName =
  | 'Physics'
  | 'Chemistry'
  | 'Mathematics'
  | 'Biology'
  /**
   * Class 6–10: NCERT me ek hi Science book hoti hai (Physics/Chemistry/Biology
   * alag nahi), isliye junior classes ka material isi subject par tag hota hai.
   */
  | 'Science'
  /** Entrance papers may include language, reasoning and aptitude sections. */
  | 'English'
  | 'English Proficiency'
  | 'Logical Reasoning'
  | 'Aptitude'
  /** Demo showcase subject seeded by the PYQ chapter flow (pyqEnrich). */
  | 'Computer Science';

/** How a parent is related to the child they link to. */
export type ParentRelationship = 'Father' | 'Mother' | 'Guardian' | 'Sibling' | 'Other';

/** A pending parent↔child link request. */
export interface ChildLinkRequest {
  id: string;
  childId?: string; // parent side: the child being linked
  studentSchoolConnectId?: string; // parent-side copy of the child's SC-ID (for re-send checks)
  parentId?: string; // student side: the parent who asked to link
  parentName?: string;
  parentSchoolConnectId?: string; // student side: who asked, shown on the accept card
  childName?: string; // parent side: stamped on accept so the parent sees WHO linked
  requestedAt?: string;
  status?: 'pending' | 'accepted' | 'rejected';
}

/**
 * A pending institution↔student affiliation. Used BOTH directions:
 *
 *  • Student → institution ("join request"): the student files it from their
 *    profile; it stays `pending` on the institution's `joinRequests` list
 *    until an admin approves or rejects it. Nothing is linked before that.
 *  • Institution → student ("enrollment invite"): an admin invites a student
 *    by School-Connect ID; it stays `pending` on the student's
 *    `incomingInstitutionInvites` list until the student accepts or declines.
 *
 * Only the snapshot fields needed to RENDER the decision are carried here —
 * scores, attempts, chats and syllabus progress are deliberately NOT part of
 * a pending request (they only become visible after approval).
 */
export interface InstitutionLinkRequest {
  id: string;
  /** Student snapshot (identity + academic fit, nothing more). */
  studentId?: string; // student's account uid
  studentName?: string;
  studentSchoolConnectId?: string;
  studentClass?: string; // e.g. "Class 12"
  studentTargetExam?: ExamType;
  studentCity?: string;
  studentAttemptYear?: string;
  studentAttemptStatus?: string;
  studentMemberSince?: string;
  studentMaskedEmail?: string;
  institutionBatchCount?: number;
  institutionStudentCount?: number;
  studentAvatar?: string;
  /** Free-text note the student attaches to a join request (~140 chars). */
  studentNote?: string;
  /** Institution side. */
  institutionId?: string; // join key stamped on approval (institution.id)
  institutionCode?: string; // SC-INS-xxxx
  institutionName?: string;
  institutionCity?: string;
  institutionType?: string;
  adminId?: string; // inviting admin's uid (invite direction)
  adminName?: string;
  /** Batch chosen by the admin (invite) or at approval time (join request). */
  batchId?: string;
  batchName?: string;
  requestedAt?: string;
  decidedAt?: string;
  status?: 'pending' | 'approved' | 'rejected' | 'cancelled';
}

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  accountType: AccountType;
  /**
   * Institute-side designation of an institute account. Absent = `principal`
   * (a plain campus admin — exactly what every legacy row could do). See
   * `InstituteDesignation` and `src/lib/designations.ts`.
   */
  instituteDesignation?: InstituteDesignation;
  schoolConnectId: string; // e.g. "SC-STU-4821"
  avatar: string;
  targetExam?: ExamType;
  /**
   * PREP TRACK — the exams this learner is actually preparing for.
   *
   * `standardClass` above is the SCHOOL track and every student has it; this
   * list is the exam-preparation track and it is deliberately OPTIONAL and
   * PLURAL. Three states, and the difference matters on every screen:
   *
   *   - `undefined`  → legacy/un-migrated profile. The exam track falls back to
   *                    `targetExam` (old behaviour) so nobody loses PYQ on the
   *                    first load after this field shipped.
   *   - `[]`         → SCHOOL ONLY. The student studies their own class /
   *                    board syllabus: no PYQ Explorer, no exam switcher, no
   *                    "exam select" nagging. Class 1–8 lands here by design
   *                    (no entrance track), and a Class 9–12 student whose
   *                    sign-up said "not preparing for any exam" lands here
   *                    too.
   *   - `['JEE Main', …]` → one or more exam tracks. A school-linked student
   *                    keeps their school screens AND these; switching the
   *                    active exam in the navbar only re-scopes the view, it
   *                    does not throw the other exams away.
   *
   * Read it through `trackRules.enrolledExamsFor()` — never branch on the raw
   * field, or a legacy profile silently becomes a school-only one.
   */
  enrolledExams?: ExamType[];
  standardClass?: string; // e.g. "Class 12", "Class 11", "Dropper Batch"
  institutionId?: string;
  institutionName?: string;
  linkedChildIds?: string[]; // For parents: array of School-Connect IDs
  bio?: string;
  qualifications?: string;
  rating?: number;
  totalRatings?: number;
  bloodGroup?: string;
  phone?: string;
  city?: string;
  createdAt: string;
  enrolledBatches?: string[];
  subject?: SubjectName; // teacher's primary subject
  subjects?: SubjectName[]; // teacher's subjects (multi-select)
  experience?: string;
  department?: string;
  designation?: string;
  availability?: string;
  attemptYear?: string; // Target exam year, e.g. "2027"
  attemptStatus?: string; // Optional: First attempt / Repeat attempt / Dropper
  relationship?: ParentRelationship;
  /**
   * Per-kind alert switches. Absent key means ON (accounts created before a
   * kind existed keep receiving it); `false` mutes only that kind. The key
   * vocabulary is shared by every profile surface — keep them in sync:
   *   parent:      testScore, linkUpdates, doubtRaised, attendanceLow
   *                (consumers: AppContext notifyParentEvent, ParentOverview)
   *   teacher:     doubtRaised, parentMessage, testPublished, lowAttendance
   *                (consumer: AppContext notifyTeacherEvent)
   *   institution: joinRequests, feeOverdue, batchAttendance, publicReviews
   *                (RoleProfilePhone.tsx INSTITUTION_ALERTS; consumer:
   *                useInstitutionAlerts)
   * It stays `Record<string, boolean>` (not a closed union) so an older
   * stored profile with an extra kind still loads; writers must only use
   * the keys above.
   */
  notificationPrefs?: Record<string, boolean>;
  purchasedItems?: string[]; // marketplace item ids a student bought
  /** Temporary auth-identity shell while the private profile row is being retried. */
  profileHydrationPending?: boolean;
  sentChildRequests?: ChildLinkRequest[]; // parent → child
  incomingChildRequests?: ChildLinkRequest[]; // student side: parents who asked to link
  /**
   * Student → institution join request the student filed, still waiting for an
   * admin's decision. `null`/absent means no pending request. A `rejected`
   * status survives until the student dismisses it, so the UI can say so.
   */
  sentInstitutionRequest?: InstitutionLinkRequest | null;
  /** Institution → student enrollment invites waiting for THIS student's call. */
  incomingInstitutionInvites?: InstitutionLinkRequest[];
}

export type StudentFeeLedgerKind = 'charge' | 'payment';

/** One school-level student fee entry; seat-plan/top-up payments live elsewhere. */
export interface StudentFeeLedgerEntry {
  id: string;
  studentId: string;
  /** Identity snapshots keep the ledger readable if a student later leaves. */
  studentName: string;
  classLevel?: string;
  batchName?: string;
  kind: StudentFeeLedgerKind;
  amountInr: number;
  /** Date entered by the office, in YYYY-MM-DD form. */
  date: string;
  /** Human-readable fee period, e.g. Apr–Jun 2026. */
  period?: string;
  /** Months explicitly covered by a payment; never inferred from the amount. */
  monthsCovered?: number;
  method?: 'cash' | 'upi' | 'bank' | 'card' | 'other';
  reference?: string;
  note?: string;
  recordedAt: string;
  recordedBy?: string;
}

export interface Institution {
  id: string;
  name: string;
  type: 'School' | 'Coaching Institute' | 'Tuition Center';
  schoolConnectId: string; // e.g. "SC-INS-9001"
  logo: string;
  banner?: string;
  city: string;
  contactEmail: string;
  contactPhone: string;
  totalStudents: number;
  totalTeachers: number;
  establishedYear: number;
  batches: Batch[];
  teachers: string[]; // Teacher IDs
  /**
   * Real enrollment roster. Every admin "enroll" writes one record here
   * (verified against a real profile) instead of only bumping a counter.
   */
  enrolledStudents?: EnrolledStudent[];
  /** Private, append-only school fee charges and payments; separate from seat top-ups. */
  studentFeeLedger?: StudentFeeLedgerEntry[];
  /**
   * Real faculty roster, written by "Add Faculty". Mirrors
   * `enrolledStudents`: an admin onboards a teacher by School-Connect ID and
   * the verified row lands here (previously `teachers` held bare IDs with no
   * name, so a real institution's Faculty tab rendered empty).
   */
  enrolledTeachers?: EnrolledTeacher[];
  /**
   * ── Institute Discovery (migration 032) ──────────────────────────────────
   * Fields the admin fills in the dashboard's "Public Profile" tab so the
   * institute can appear in the student-facing directory. Everything except
   * these five blocks was ALREADY collected (name, type, city, contacts, logo,
   * batches, faculty) — the public layer only re-publishes it.
   */
  /** District + state complete the location line the directory searches on. */
  district?: string;
  state?: string;
  /** Street-level address parents need to actually find the campus. */
  fullAddress?: string;
  /** Google Maps link — parent clicks to open the campus in Maps. */
  mapLink?: string;
  /** 2–3 line description the admin writes for the profile's About tab. */
  about?: string;
  /** Comma-separated facilities list (library, doubt counter, transport…). */
  facilities?: string[];
  /** Comma-separated results / achievements shown on the profile. */
  results?: string[];
  /** Public listing lifecycle — see InstitutionListingStatus. */
  listingStatus?: InstitutionListingStatus;
  /** Rejection reason (or an approval note) written by the platform admin. */
  listingNote?: string;
  /** When the admin last asked for a Go-Live review (ISO timestamp). */
  listingSubmittedAt?: string;
  /** When the platform admin last approved/rejected (ISO timestamp). */
  listingReviewedAt?: string;
  /** Platform admin ne isse directory me FEATURED kiya (top pe dikhta hai). */
  featured?: boolean;
  /**
   * Student → institution join requests waiting for this admin's decision.
   * Rendered in the Campus console's "Join Requests" panel; a request only
   * becomes a roster row when an admin approves it here.
   */
  joinRequests?: InstitutionLinkRequest[];
  /**
   * Institution → student enrollment invites this admin has sent, kept until
   * the student accepts/declines so the console can show their status and let
   * the admin withdraw one.
   */
  pendingInvites?: InstitutionLinkRequest[];
}

/** One student/parent "let me in" request filed from a public profile page. */
export interface InstitutionJoinRequest {
  id: string;
  institutionId: string; // the institution_profile row id (= admin's uid)
  institutionScId: string; // the institute's public SC-INS-… id
  institutionName: string;
  studentId: string; // requesting account's uid
  studentScId: string; // requester's SC-STU-…
  studentName: string;
  studentRole: 'student' | 'parent';
  standardClass?: string;
  targetExam?: string;
  message?: string;
  status: 'pending' | 'approved' | 'rejected';
  createdAt: string;
  respondedAt?: string;
}

/** A verified (enrolled) student/parent review on a public institute profile. */
export interface InstitutionReview {
  id: string;
  institutionId: string;
  authorId: string;
  authorName: string;
  authorRole: 'student' | 'parent';
  authorClass?: string;
  rating: number; // 1..5
  text: string;
  createdAt: string;
}

/**
 * What the PUBLIC directory endpoint returns per institute — a sanitised
 * projection of `Institution`. Deliberately NO contact email, NO enrolled
 * student roster, NO teacher account ids: those stay private. The public gets
 * what a parent choosing a coaching needs and nothing more.
 */
export interface PublicInstitutionListing {
  id: string;
  name: string;
  type: string;
  schoolConnectId: string;
  logo: string;
  banner?: string;
  city: string;
  district?: string;
  state?: string;
  fullAddress?: string;
  contactPhone: string;
  establishedYear?: number;
  totalStudents?: number;
  totalTeachers?: number;
  about?: string;
  facilities?: string[];
  results?: string[];
  /** ReviewedAt drives the VERIFIED badge. */
  listingReviewedAt?: string;
  /**
   * The VERIFIED badge is the platform's endorsement.
   *
   * A tuition can put ITSELF in the directory ('listed'); it is visible, it
   * is searchable, it is not hidden — it simply is not endorsed yet. Only a
   * platform-approved institute carries the badge.
   */
  verified?: boolean;
  /** The listing lifecycle state of this row. */
  listingStatus?: string;
  /** Directory me sabse upar pinned (platform admin choose karta hai). */
  featured?: boolean;
  batches: Array<{
    id: string;
    name: string;
    targetExam?: string;
    standardClass?: string;
    schedule?: string;
    studentCount?: number;
    totalSeats?: number;
    fees?: string;
  }>;}

/** One row of an institution's faculty roster. */
export interface EnrolledTeacher {
  teacherId: string; // teacher's School-Connect ID (e.g. SC-TCH-4412)
  teacherName: string;
  subject?: string;
  qualifications?: string;
  experience?: string;
  avatar?: string;
  addedAt: string; // ISO timestamp
}

/** One row of an institution's enrollment roster. */
export interface EnrolledStudent {
  studentId: string; // student's School-Connect ID (e.g. SC-STU-4821)
  studentName: string;
  batchId: string;
  batchName?: string;
  enrolledAt: string; // ISO timestamp
  /** Who signs for the child. Used when no parent account is linked yet. */
  guardianName?: string;
  /** Roll number inside the batch, when the school assigned one. */
  rollNo?: string;
  avatar?: string;
}

export interface Batch {
  id: string;
  institutionId: string;
  name: string;
  targetExam: ExamType;
  standardClass: string;
  teacherName: string;
  teacherId: string;
  studentCount: number;
  schedule: string;
  /**
   * IDs of the institute's CBT tests assigned to this batch. Optional because
   * batches created before assignments existed (and every seeded batch) have no
   * such field — callers must treat a missing value as "nothing assigned".
   */
  assignedTests?: string[];
  /**
   * Institute Discovery (migration 032): what the batch costs and how many
   * seats it runs. Optional — batches created before the public-profile feature
   * have neither, and fees are deliberately optional even going forward (an
   * institute may not want to publish pricing). Empty string / undefined means
   * "not published", never ₹0.
   */
  fees?: string;
  totalSeats?: number;
}

/**
 * Lifecycle of an institute's PUBLIC search listing (Institute Discovery).
 *
 *   'off'      → not public, nobody outside the campus can see the profile.
 *   'pending'  → admin filled the mandatory fields and asked for a Go-Live
 *                review; the platform admin has not answered yet.
 *   'approved' → live in the public directory with the VERIFIED badge.
 *   'rejected' → the platform admin said no; `listingNote` carries the reason.
 */
/**
 * Public listing lifecycle.
 *
 *   off      → PRIVATE. The tuition is not in the directory — but it is NOT
 *              hidden: its own students see it, and the SC code finds it.
 *   listed   → LISTED. The owner put it in the directory themselves; it shows
 *              up in search WITHOUT the verified badge.
 *   pending  → UNDER REVIEW. The owner asked for the verified badge and the
 *              platform admin is looking at it.
 *   approved → VERIFIED. The platform admin approved it; the badge shows.
 *   rejected → the admin sent it back with a note; the owner fixes it and
 *              re-requests.
 */
export type InstitutionListingStatus =
  | 'off'
  | 'listed'
  | 'pending'
  | 'approved'
  | 'rejected';

export interface Question {
  id: string;
  subject: SubjectName;
  chapter: string;
  topic: string;
  examType: ExamType;
  year: number;
  shiftOrSet?: string; // e.g. "2024 Jan 27 Shift 1"
  questionText: string;
  /**
   * True when the row came from a repository-backed question bank (activated
   * by an admin). Such rows are served by the app and must NEVER be written
   * back to the `questions` table by a client session.
   */
  repositoryBacked?: boolean;
  /**
   * `multi_correct` = WBJEE Category III: one OR MORE options are correct and
   * the student ticks a set (see src/lib/multiCorrect.ts for the marking rule).
   */
  /**
   * `subjective` is a written answer: it has no machine-checkable key, so it is
   * NEVER auto-scored. The attempt is submitted with a text answer and lands in
   * the teacher's grading queue, where a suggested mark must be confirmed by a
   * human (decision #2 in docs/QUESTION_BANK_AND_LIBRARY_PLAN.md).
   */
  questionType: 'single_correct' | 'multi_correct' | 'numerical' | 'assertion_reason' | 'subjective';
  options: string[];
  /**
   * The first correct option. Every single-answer reader, the
   * `questions.correct_option_index NOT NULL` column and older clients keep
   * working off this field, so it stays populated for `multi_correct` too.
   */
  correctOptionIndex: number;
  /**
   * `multi_correct` only: the FULL answer key — unique, 0-based, ascending.
   * Length 1 is legal (a Category III question whose key has one option).
   * Stored in `questions.correct_option_indices`; never exposed by
   * `questions_safe`, so the browser only receives it from /api/pyq/check or
   * after a submission has been scored.
   */
  correctOptionIndices?: number[];
  numericalAnswer?: number;
  numericalTolerance?: number;
  explanation: string;
  formulaUsed?: string;
  keyConcept?: string;
  difficulty: 'Easy' | 'Medium' | 'Hard';
  tags: string[];
  /** ExamGoal-parity PYQ browsing (all optional — older banks simply omit
   *  them and the UI derives sensible fallbacks): */
  /** Unit grouping header above chapter lists, e.g. "MECHANICS". */
  unit?: string;
  /** Flags the chapter's "Must Do Qs" bucket (year-wise important sets). */
  mustDo?: boolean;
  /** Syllabus pills: default 'in'; 'out' = Out of Syllabus, 'reduced'. */
  syllabusStatus?: 'in' | 'out' | 'reduced';
  /** Question structure bucket for the filters sheet. */
  structure?:
    | 'Matching Table'
    | 'Odd one Out'
    | 'Table Data'
    | 'Assertion Reason'
    | 'Multiple Statements';
  authorId?: string; // teacher/institution who authored the question
  teacherId?: string; // legacy alias used by TeacherDashboard filters
  /** Display name of the author, mirroring Test/ResourceItem. Added with the
   *  fix for M2 — teacher questions were stored with no attribution at all. */
  authorName?: string;
  /** Optional class level tag (e.g. 'Class 10', 'Class 12') for class-scoped filtering. */
  standardClass?: string;
  classLevel?: string;
  /**
   * Whose bank this row lives in (migration 20261021150000).
   *
   *   platform     the paid platform bank — admin console + student practice,
   *                never a school's picker
   *   institution  a school's own bank, shared with that school's faculty
   *   teacher      an independent teacher's own rows
   *
   * Optional because rows written before the column existed have no value;
   * `questionScopeOf()` derives one from the author instead of guessing
   * "platform", which would hand a school the paid bank.
   */
  ownerScope?: 'platform' | 'institution' | 'teacher';
  ownerId?: string;
  institutionId?: string;
  /** Subjective only: the answer a teacher would accept, used to suggest marks. */
  modelAnswer?: string;
  /** Subjective only: a cap on how much the answer is worth on its own. */
  subjectiveMarks?: number;
  /** Canonical syllabus link; the text `chapter`/`topic` stay for display. */
  chapterId?: string;
  topicId?: string;
  source?: 'authored' | 'import' | 'pyq';
  contentHash?: string;
}

/** An image attached to an AI chat message (base64 data + MIME type). */
export interface ChatImagePayload {
  data: string; // base64 data URL or raw base64
  mimeType: string;
  previewUrl?: string;
  fileName?: string;
}

export interface Test {
  id: string;
  title: string;
  durationMinutes: number;
  totalMarks: number;
  targetExam: ExamType;
  testType: 'Full Mock' | 'Chapter Test' | 'Topic Test' | 'Part Test' | 'PYQ Paper' | 'AI Booster' | 'Institution Assessment';
  seriesTitle?: string;
  /** Optional recommended practice date, not an access-control lock. */
  scheduledAt?: string;
  /**
   * How many questions the paper has. Kept by a database trigger, because the
   * paper itself (`tests.questions`) is not readable by the client until a
   * scheduled test opens — the card still has to say "Questions 30".
   */
  questionCount?: number;
  /**
   * True for papers served straight from a repository-backed question bank
   * (activated by an admin; content never enters the database). The paper
   * list is fetched from `/api/repo-banks/papers`, the questions from
   * `/api/repo-banks/paper/:id`, and the paper is NEVER written back to the
   * `tests` collection.
   */
  repositoryBacked?: boolean;
  subject?: SubjectName | 'All';
  chapter?: string;
  year?: number;
  questions: Question[];
  instructions: string[];
  authorName?: string;
  authorId?: string; // who created the test (teacher / institution admin)
  institutionId?: string; // which institution owns it (scoping)
  isPublic?: boolean; // public tests are visible across institutions
  /** Optional class / batch scoping for school & practice papers. */
  standardClass?: string;
  classLevel?: string;
  batchId?: string;
  /**
   * Batches this paper targets. Empty/absent = the whole class.
   * A teacher picks from batches they actually teach; the campus admin's
   * "Assign CBT Test" adds a batch on the institution side. The one rule that
   * reads this is `src/lib/testAudience.ts`.
   */
  batchIds?: string[];
  /** draft = not published (author + campus staff only), closed = window over. */
  status?: 'draft' | 'published' | 'closed';
  /** End of the window. `scheduledAt` is the start (migration 043 embargo). */
  closesAt?: string;
  /** 0 / absent = unlimited. */
  maxAttempts?: number;
  /** One line the teacher can leave on a batch-scoped paper. */
  audienceNote?: string;
  difficulty: 'Easy' | 'Moderate' | 'Challenging';
  /** Marks for a correct answer (default 4, JEE pattern). */
  marksPerQuestion?: number;
  /** Marks deducted per wrong answer (default 1; 0 = no negative marking). */
  negativeMarks?: number;
  attemptsCount: number;
  avgScore: number;
  createdAt?: string;
  /** Ephemeral on-device drills (bookmarks / scorecard mistakes) skip server lookup. */
  localOnly?: boolean;
  /** Ad-hoc practice sets score stored question IDs on the server, never client answer keys. */
  practiceQuestionIds?: string[];
  sourceAttemptId?: string;
}

export interface QuestionResponse {
  /** Immutable submitted paper for history, including local-only practice sets. */
  questionSnapshot?: Question;
  selectedOption?: number;
  /**
   * `multi_correct` answers: every option the student ticked (unique, 0-based,
   * ascending). Lives in the same `question_responses` jsonb as the rest of the
   * response — no new column.
   */
  selectedOptions?: number[];
  numericalAnswer?: number;
  /** `subjective` answers: what the student typed. Never auto-scored. */
  textAnswer?: string;
  /** Set once a teacher (or the AI suggestion route) has finalised a mark. */
  gradedMarks?: number;
  gradedBy?: string;
  gradedAt?: string;
  /** `pending` = waiting for a human; absent on auto-scored questions. */
  gradingStatus?: 'pending' | 'graded';
  isMarkedForReview: boolean;
  status: 'not_visited' | 'not_answered' | 'answered' | 'marked_for_review' | 'answered_and_marked';
  timeSpentSeconds: number;
  isCorrect?: boolean;
  /**
   * Set only on questions the student got WRONG, so a future AI chat can name the topic of
   * the mistake after a reload (`incorrectDetails` is a summary of the same event). These
   * ride in the existing `question_responses` jsonb — no new column, nothing about the
   * answer key is added that was not already returned at submit.
   */
  chapter?: string;
  topic?: string;
  snippet?: string;
  /**
   * Server-provided solution snapshot (Supabase mode only). Answers never
   * reach the client before submit, so the /submit response carries the key
   * back for the review screen and it is persisted here inside the existing
   * `question_responses` jsonb column — no new table column needed.
   */
  correctOptionIndex?: number;
  /** `multi_correct`: the full key, returned only after the answer was checked. */
  correctOptionIndices?: number[];
  correctNumericalAnswer?: number;
  explanation?: string;
  /**
   * Multi-correct review only. A partially-ticked Category III answer is not
   * "wrong" (it earned partial credit) but it is not full credit either —
   * `partial` lets the review screen say so, `awarded` is the marks it earned.
   * jsonb-only: no `test_attempts` column was added for it.
   */
  partial?: boolean;
  /** Officially awarded to all, including unattempted responses. */
  bonus?: boolean;
  awarded?: number;
}

export interface TestAttempt {
  id: string;
  testId: string;
  testTitle: string;
  userId: string;
  userName: string;
  userSchoolConnectId?: string;
  /**
   * Institution the ATTEMPT'S AUTHOR belongs to, denormalised onto the row.
   *
   * Why it lives here: staff scoping ("a teacher sees only their own school's
   * attempts") is enforced in the database by `attempt_select_staff`
   * (migration 016), which resolves the student's school through a `profiles`
   * join. The client filter cannot do that join — it only has the rows already
   * in memory — so without this column `filterScopedAttempts` had nothing to
   * compare against and fell back to "show every non-demo attempt", which is
   * LOOSER than the database. Any row that reaches the client down a path RLS
   * does not cover (local/demo storage mode, a relaxed policy, Realtime) was
   * rendered to the wrong school.
   *
   * Absent for independent (non-institutional) students and for rows written
   * before migration 021 backfilled it — both mean "belongs to no school", so
   * the staff filters treat `undefined` as not-mine rather than as a wildcard.
   */
  institutionId?: string;
  targetExam: ExamType;
  startedAt: string;
  completedAt: string;
  totalQuestions: number;
  attemptedQuestions: number;
  correctAnswers: number;
  incorrectAnswers: number;
  unattempted: number;
  score: number;
  maxScore: number;
  accuracy: number; // percentage
  percentile: number | null; // null when the server did not rank the attempt
  timeSpentSeconds: number;
  subjectScores: {
    [key in SubjectName]?: {
      attempted: number;
      correct: number;
      score: number;
      total: number;
    };
  };
  questionResponses: { [questionId: string]: QuestionResponse };
  /**
   * Wrong answers with their chapter/topic, recorded at submit. Used by the AI diagnostic
   * and by the chat's "from your own mistakes" tail.
   */
  incorrectDetails?: Array<{
    subject?: string;
    chapter?: string;
    topic?: string;
    timeSpent?: number;
    snippet?: string;
    difficulty?: string;
  }>;
  aiAnalysis?: {
    weakTopics: string[];
    strengths: string[];
    recommendation: string;
    speedInsight: string;
    suggestedRevisionQueue: string[];
  };
  /**
   * Why the AI diagnostic did not run for this attempt. Submitting a test must
   * never be blocked by a flaky AI call, but swallowing the reason left the
   * analysis section simply missing with no explanation.
   */
  aiAnalysisError?: string;
  /**
   * Subjective grading state of the whole attempt:
   *   none     no subjective question in the paper
   *   pending  at least one written answer has no confirmed mark
   *   graded   a teacher has confirmed every written answer
   */
  gradingStatus?: 'none' | 'pending' | 'graded';
  /** Explicit preview data; never counted as this user's progress or analytics. */
  isSample?: boolean;
}

export interface SyllabusTopic {
  id: string;
  name: string;
  completed: boolean;
  difficulty?: 'Easy' | 'Medium' | 'Hard';
  weightageLevel?: 'High' | 'Medium' | 'Low';
  syllabusStatus?: 'in' | 'out' | 'reduced';
  exams?: string[];
  lastRevisedDate?: string;
  confidenceLevel?: string;
}

export interface SyllabusChapter {
  id: string;
  subject: SubjectName;
  name: string;
  standardClass: string;
  weightagePercent: number;
  topics: SyllabusTopic[];
  status: 'Not Started' | 'In Progress' | 'Completed' | 'Needs Revision';
  isHighYield: boolean;
  formulaSheetAvailable: boolean;
  expectedQuestions?: number;
  targetExam?: string;
  exams?: string[];
  /**
   * NULL/absent = the shared platform (NCERT) syllabus. A school that edits a
   * default chapter stores a COPY under its own id, so no other school's
   * curriculum changes (migration 20261021150000).
   */
  institutionId?: string | null;
  /** Topic-level rows, when a flat chapter row is not fine-grained enough. */
  parentId?: string | null;
  /** Set on a school's copy: the default chapter it was created from. */
  sourceChapterId?: string;
}

export interface DailyGoal {
  id: string;
  userId: string;
  date: string;
  title: string;
  targetCount: number;
  completedCount: number;
  unit: string;
  isDone: boolean;
  category: 'PYQs' | 'Revision' | 'Mock Test' | 'NCERT Reading' | 'Formula Practice';
}

export interface BookmarkItem {
  id: string;
  userId: string;
  questionId: string;
  question: Question;
  note: string;
  tag: string;
  savedAt: string;
}

export interface NCERTResource {
  id: string;
  subject: SubjectName;
  standardClass: string;
  chapterNumber: number;
  chapterTitle: string;
  readTimeMinutes: number;
  keyPoints: string[];
  importantFormulas: string[];
  exemplarProblems: {
    question: string;
    solution: string;
  }[];
  pdfDownloadUrl?: string;
}

/**
 * A teacher/faculty authored study resource shown in the Content Marketplace.
 * Real items are stored in state (and persisted), so "Add Resource" genuinely
 * adds to the list rather than being a hardcoded/demo stub.
 */
export interface ResourceItem {
  id: string;
  title: string;
  tag: string;
  price: string;
  downloads: number;
  rating: number;
  authorName: string;
  authorId?: string; // owning teacher (used for scoping / ownership checks)
  createdAt: string;
  contentType:
    | 'Notes'
    | 'Course'
    | 'Test Series'
    | 'Formula Sheet'
    | 'Practice Set'
    | 'Concept Map'
    | 'Guide'
    // Library-only kinds: teacher/admin apni book ya revision paper bhi
    // daal sakte hain (practice set se alag shelf par dikhte hain).
    | 'Book'
    | 'Revision Paper'
    /**
     * Video lecture: teacher/admin panel se upload (ya YouTube/Vimeo link)
     * karke daali jaati hai. Study page ka "Video Lectures" section inhi
     * items ko `isVideoLecture` se chunta hai — file extension ya recognized
     * video host hi kaafi hai, isliye ye contentType us filter ko break
     * nahi karta (sirf Library ki shelf 'All' me dikhta hai).
     */
    | 'Video Lecture';
  /** Optional repository metadata. Teacher marketplace listings can omit it. */
  subject?: SubjectName;
  description?: string;
  topics?: string[];
  sections?: Array<{ heading: string; body?: string; points?: string[] }>;
  /** Bundled editorial resources are shared reference content, not user-owned rows. */
  isBundled?: boolean;
  url?: string;

  /* ---- Library browse metadata -------------------------------------------
   * Library is the single source of truth: yahi record Study page, AI
   * suggestions aur dashboard par bhi dikhta hai, isliye class/subject/
   * chapter yahin save hote hain (optional — purane rows chalte rahenge). */
  /** 'Class 11' / 'Class 12' — student apni class dekhta hai, teacher sab. */
  classLevel?: string;
  /** Chapter jisme ye material padha jata hai (NCERT chapter title). */
  chapter?: string;
  chapterNumber?: number;
  /**
   * Kis ko dikhega. Do generation ke values ek hi field me chalte hain:
   *   • 'school' / 'institution' → sirf usi school ke bachon ko (teacher ka
   *     apna upload). `schoolId`/`institutionId` se scope hota hai.
   *   • 'global' / 'all' / undefined → platform-wide (admin/official), sabko.
   * Scoping helpers (libraryScope/storeScope) dono spelling samajhte hain,
   * isliye purani rows aur main ki "real marketplace" rows dono chalte hain.
   */
  audience?: 'school' | 'global' | 'all' | 'institution';
  /** Owning school (school uploads ko dusre school ke bachon se chhupata hai). */
  schoolId?: string;
  /** Owning institute (teacher-published rows main wale flow se is par stamp hote hain). */
  institutionId?: string;
  /** Platform-authoritative content — "✓ Official" badge. */
  isOfficial?: boolean;
  /** Featured row (main ki migration 033 se). */
  featured?: boolean;
  /** Kitne logon ne rating di (avg `rating` me hota hai). */
  totalRatings?: number;

  /* ---- Book Store metadata ----------------------------------------------- */
  /** true = Book Store (global) me sabko dikhega — free ya paid. */
  storeVisible?: boolean;
  /** Publish checklist pass hui to 'approved'; warna 'draft'. */
  approvalStatus?: 'draft' | 'approved' | 'rejected';
  /** Kabhi school book bhi bik sakti ho — tab seller ka id yahan rehta hai. */
  sellerId?: string;
}

export interface AIChatMessage {
  /** Absolute creation time for the 7-day browser-history retention policy. */
  createdAt?: number;
  id: string;
  sender: 'user' | 'ai' | 'system';
  text: string;
  timestamp: string;
  image?: ChatImagePayload;
  /** Which provider answered, or 'fallback' for the canned offline reply. */
  source?: string;
  /** Why the answer is a fallback / caveat on a real one. Shown to the student. */
  note?: string;
  /**
   * Result of the server re-solving the arithmetic in the question: 'agree' earns a
   * green check, 'mismatch' warns that the printed value does not satisfy the
   * equation the student typed. Absent/'skip' means there was nothing to check — it
   * must never read as approval.
   */
  check?: 'agree' | 'mismatch' | 'skip';
  /**
   * The student's OWN recorded wrong answers that overlap this question, matched on the
   * server from attempt data. It rides along as data (not only as prose) so the bubble
   * can label that paragraph as measured rather than model-written — a "you are weak in
   * X" claim from a language model would be a guess, and this UI must not dress a guess
   * up as a measurement.
   */
  weakness?: Array<{ label: string; howMany: number; example?: string; from?: string }>;
  /**
   * True when the weakness paragraph is a PATTERN across past tests rather than a link to
   * THIS question. The distinction is the whole honesty of the feature — "you lost marks
   * in this chapter" and "this question is about a chapter you lost marks in" are not the
   * same claim, and the label must not blur them.
   */
  weaknessKind?: 'linked' | 'pattern';
  suggestedActions?: {
    label: string;
    action: string;
    payload?: any;
  }[];
  weaknessTag?: string;
  /** True when this error message is an AI quota exhaustion — shows "Add your API key" CTA */
  byokCta?: boolean;
}

/**
 * A saved-and-closed AI conversation. Created when the student starts a fresh
 * chat (`startNewAiChat`) while the one they were in had real turns in it —
 * the old conversation is archived here instead of being silently dropped OR
 * kept open forever as "context" for an unrelated new question. Capped to
 * `AI_CHAT_HISTORY_LIMIT` entries (oldest dropped first) so this list cannot
 * grow without bound in localStorage.
 */
export interface AIChatThread {
  id: string;
  /** First user message in the thread, trimmed — shown in the history list. */
  title: string;
  messages: AIChatMessage[];
  createdAt: number;
  updatedAt: number;
}

export type ChatChannelType = 'student_parent' | 'student_teacher' | 'parent_teacher' | 'class_group' | 'peer_student';

export interface ChatAttachment {
  id: string;
  type: 'image' | 'video' | 'audio' | 'formula' | 'question_ref' | 'pdf' | 'file';
  title: string;
  content?: string;
  previewUrl?: string;
  mediaUrl?: string;
  fileSize?: string;
  duration?: string;
}

export interface ChatMessage {
  id: string;
  channelId: string;
  senderId: string;
  senderName: string;
  senderRole: UserRole;
  senderAvatar: string;
  text: string;
  timestamp: string;
  attachments?: ChatAttachment[];
  isDoubt?: boolean;
  isResolved?: boolean;
  subject?: SubjectName;
  questionId?: string;
  /** emoji → user ids who reacted (persisted, so reactions survive a refresh). */
  reactions?: { [emoji: string]: string[] };
  replyTo?: {
    senderName: string;
    text: string;
  };
  /** ISO timestamp for relative time / unread dividers (the display string stays `timestamp`). */
  sentAtIso?: string;
  isEdited?: boolean;
  /** Soft delete: the bubble stays, the text is withdrawn for everyone. */
  isDeleted?: boolean;
}

export interface ChatChannel {
  id: string;
  type: ChatChannelType;
  title: string;
  subtitle: string;
  subject?: SubjectName;
  teacherName?: string;
  teacherId?: string;
  teacherSubject?: SubjectName;
  linkedGroupId?: string;
  linkedTeacherChannelId?: string;
  standardClass?: string;
  batchId?: string;
  batchName?: string;
  classId?: string;
  studentName?: string;
  studentId?: string;
  parentName?: string;
  parentId?: string;
  moderatorId?: string;
  moderatorName?: string;
  peerSchoolConnectId?: string;
  participantIds: string[]; // User IDs (e.g. 'user_stu_1', 'user_par_1', 'user_tch_1')
  participantSchoolConnectIds?: string[]; // (e.g. 'SC-STU-4821', 'SC-PAR-1102')
  avatar: string;
  lastMessage: string;
  lastMessageTime: string;
  unreadCount: number;
  isDoubtChannel?: boolean;
  isResolved?: boolean;
  isOnline?: boolean;
  isPinned?: boolean;
  /**
   * Owning institution, denormalised onto the channel.
   *
   * Same reason as `TestAttempt.institutionId`: the client-side staff filter
   * has no `profiles` join available, so without this it could not tell a
   * West High class group from an East High one and showed EVERY `class_group`
   * to every teacher who happened to have an institution. `undefined` means
   * "not a school channel" (peer DMs, doubt threads), so staff filters must
   * never treat it as a wildcard.
   */
  institutionId?: string;
  /** When this account last opened the channel — drives the unread divider. */
  lastReadAt?: string;
}

// ---------------------------------------------------------------------------
// Voice / video calls
//
// Backed by `calls`, `call_participants` and `call_signals`
// (supabase/migrations/025_voice_calls.sql).
//
// Why three tables and not one is explained in that migration: per-viewer state
// ("did *I* accept, am *I* muted") must have its own rows, because a single
// shared row is last-write-wins across two devices — the very bug documented for
// `chat_channels.unread_count` in docs/CHAT_DELIVERY_2026-09-11.md §4.1.
// ---------------------------------------------------------------------------

/** Audio-only or with camera. */
export type CallKind = 'audio' | 'video';

/** Lifecycle of a call session (shared facts on the `calls` row). */
export type CallStatus =
  | 'ringing' // dialling, nobody has answered yet
  | 'active' // at least one participant joined
  | 'ended' // finished normally
  | 'missed' // nobody answered before the ring timeout
  | 'declined' // the callee rejected it
  | 'failed'; // media or connection error

/** Per-user state — one `call_participants` row per person per call. */
export type CallParticipantState =
  | 'invited' // seeded by the caller, not yet delivered
  | 'ringing' // delivered; the callee's device is ringing
  | 'joined'
  | 'left'
  | 'declined'
  | 'missed';

export type CallEndReason =
  | 'completed'
  | 'caller_hangup'
  | 'callee_hangup'
  | 'callee_declined'
  | 'no_answer'
  | 'error';

/** What a WebRTC signalling row carries. */
export type CallSignalKind =
  | 'offer'
  | 'answer'
  | 'ice-candidate'
  | 'hangup'
  | 'renegotiate';

export interface CallRecord {
  id: string;
  channelId?: string;
  kind: CallKind;
  status: CallStatus;
  callerId: string;
  callerName: string;
  /** Owning school; NULL for peer/independent calls. */
  institutionId?: string;
  createdAt: string;
  answeredAt?: string;
  endedAt?: string;
  durationSeconds?: number;
  endReason?: CallEndReason;
}

export interface CallParticipantEntry {
  id: string;
  callId: string;
  userId: string;
  userName: string;
  userRole: UserRole;
  role: 'caller' | 'callee';
  state: CallParticipantState;
  isMuted: boolean;
  isVideoOn: boolean;
  joinedAt?: string;
  leftAt?: string;
  createdAt: string;
}

export interface CallSignal {
  id: string;
  callId: string;
  fromUserId: string;
  /** NULL = broadcast to every other participant. */
  toUserId?: string;
  kind: CallSignalKind;
  payload: Record<string, unknown>;
  createdAt: string;
}

/** One remote participant's media, in a group call. */
export interface RemotePeerStream {
  userId: string;
  stream: MediaStream;
}

/**
 * The call this device is currently involved in, in the shape the UI renders.
 *
 * `direction` is derived, not stored: the caller's UI shows "Ringing…" while the
 * callee's shows "Incoming call" — same DB rows, opposite screens.
 */
export interface ActiveCall {
  record: CallRecord;
  direction: 'outgoing' | 'incoming';
  /** The OTHER side of the call (or the channel title for a group). */
  peerName: string;
  peerAvatar: string;
  /** Local media stream (mic / camera) owned by this device. */
  localStream: MediaStream | null;
  /** Remote audio+video received from the peer. */
  remoteStream: MediaStream | null;
  /**
   * Every remote participant's media. Group calls are a MESH: this device
   * holds one peer connection per other participant, so there is one entry per
   * person. `remoteStream` stays as the (first) primary feed so the 1:1 path
   * and the audio-only path do not need to special-case arrays.
   */
  remoteStreams: RemotePeerStream[];
  /** Everyone currently connected, so the grid can render placeholders too. */
  participantCount: number;
  /**
   * userId → display name for everyone on the call.
   *
   * Without this a group grid is a wall of identical grey tiles and nobody can
   * tell who is talking. Filled from `call_participants.user_name`, the caller's
   * name on the `calls` row, and whatever the starter knew about their peers.
   */
  participantNames: Record<string, string>;
  /** Derived from `localStream`, so the toggle reflects reality not intent. */
  isMuted: boolean;
  isVideoOn: boolean;
  /** Seconds since the call went active, ticked by the overlay. */
  durationSeconds: number;
  /** Set when something broke, so the UI can explain instead of hanging. */
  error?: string;
}

export interface StudentSyllabusProgress {
  studentId: string;
  /**
   * The school the student belongs to, denormalised onto the row so staff
   * scoping can compare it client-side (migration 021).
   *
   * `student_syllabus_records` RLS is owner-only (`ssr_select_own`), so in
   * Supabase mode a teacher already receives no rows for anyone else and the
   * client filter is defense-in-depth. It still matters for local/demo storage,
   * a relaxed policy, and cached offline bundles.
   */
  institutionId?: string;
  studentName: string;
  schoolConnectId: string;
  avatar: string;
  targetExam: ExamType;
  standardClass: string;
  enrolledBatch: string;
  enrolledBatchName: string;
  subjectProgress: {
    [key in SubjectName]?: {
      totalTopics: number;
      completedTopics: number;
      percentage: number;
      needsRevisionCount: number;
      lastActiveDate: string;
    };
  };
  chapters: SyllabusChapter[];
}

/* ==========================================================================
 * Study-layer features (flashcards, mind maps, time tracking, friends,
 * study groups, discussion forum).
 *
 * Every collection below is persisted per user (`sc_<key>_<uid>` in local mode
 * and a Supabase table in real mode) and carries `userId`, so userScope's
 * `isDemoRecord()` can keep demo data away from real accounts.
 * ========================================================================== */

/** Self-rating given when grading a flashcard — drives the spaced repetition. */
export type ReviewGrade = 'again' | 'hard' | 'good' | 'easy';

export interface Flashcard {
  id: string;
  userId: string;
  deck: string;              // deck name, e.g. "Ray Optics"
  subject: SubjectName | 'General';
  front: string;
  back: string;
  formula?: string;
  examTag?: string;
  difficulty: 'High Yield' | 'Frequently Asked' | 'Tricky Concept';
  /** Shared/starter decks have no owner and are read-only until forked. */
  isPublic?: boolean;
  /** SM-2 style scheduling state. `dueAt === null` means "never studied yet". */
  dueAt: string | null;      // ISO date-time
  intervalDays: number;      // 0 until the first successful review
  repetitions: number;
  ease: number;              // 2.5 default, clamped 1.3..3.0
  lapses: number;
  lastReviewedAt?: string;
  mastered: boolean;
  sourceQuestionId?: string; // set when imported from a bookmarked PYQ
  createdAt: string;
}

export interface MindMapNode {
  id: string;
  label: string;
  /** Synonym for label used by branch records. */
  name?: string;
  /** null for the root node. */
  parentId: string | null;
  color?: 'blue' | 'emerald' | 'amber' | 'rose' | 'purple' | 'cyan';
  note?: string;
}

/** Where a logged study block came from — keeps analytics honest. */
export type StudySessionSource = 'focus-timer' | 'cbt-test' | 'manual' | 'revision';

export interface StudySession {
  id: string;
  userId: string;
  /** Local calendar day, `YYYY-MM-DD` — the key the heatmap buckets on. */
  day: string;
  /** Hour of day (0-23) the session started in — the pattern grid buckets on. */
  startHour: number;
  /** 0 = Sunday … 6 = Saturday. */
  weekday: number;
  minutes: number;
  subject?: SubjectName | 'General';
  topic?: string;
  source: StudySessionSource;
  startedAt: string;
}

export type FriendStatus = 'none' | 'incoming' | 'outgoing' | 'friends';

export interface FriendEntry {
  id: string;                 // `<myId>--<theirId>`
  userId: string;             // the owner of this row
  friendId: string;
  friendName: string;
  friendSchoolConnectId: string;
  friendRole?: UserRole;
  friendAvatar?: string;
  status: Exclude<FriendStatus, 'none'>;
  requestedAt: string;
  since?: string;             // when the request was accepted
  /** Study minutes today — used by the friendly leaderboard. */
  todayMinutes?: number;
  streakDays?: number;
  channelId?: string;         // peer_student chat channel that links them
}

export interface StudyGroup {
  id: string;
  userId: string;             // creator / owner
  name: string;
  subject: SubjectName | 'General';
  description: string;
  joinCode: string;
  isPrivate: boolean;
  memberIds: string[];
  members: { id: string; name: string; avatar: string; role: UserRole }[];
  announcements: { id: string; text: string; authorName: string; at: string }[];
  channelId?: string;         // linked chat channel (class_group)
  targetExam?: ExamType;
  createdAt: string;
}

export interface ForumReply {
  id: string;
  threadId: string;
  authorId: string;
  authorName: string;
  authorRole: UserRole;
  authorAvatar: string;
  text: string;
  createdAt: string;
  upvotes: string[];          // user ids
  isAcceptedAnswer?: boolean;
}

export interface ForumThread {
  id: string;
  userId: string;             // author
  title: string;
  body: string;
  category: 'Physics' | 'Chemistry' | 'Mathematics' | 'Biology' | 'Exam Strategy' | 'Doubts' | 'General';
  tags: string[];
  authorName: string;
  authorRole: UserRole;
  authorAvatar: string;
  createdAt: string;
  upvotes: string[];
  views: number;
  isPinned?: boolean;
  isResolved?: boolean;
  replies: ForumReply[];
}
