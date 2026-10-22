import {
  UserProfile,
  Test,
  TestAttempt,
  ChatChannel,
  BookmarkItem,
  DailyGoal,
  StudentSyllabusProgress,
  ResourceItem,
  SyllabusChapter,
} from '../types';
import { isSchoolLinked } from './trackRules';

/**
 * Known seed/demo user IDs and emails used solely for local sandbox testing.
 * Any user registering or logging in with real credentials (via Supabase, Email/Password,
 * or OTP) will NOT have one of these IDs, and is treated as a real user.
 */
export const DEMO_USER_IDS = new Set<string>([
  'user_stu_1',
  'user_par_1',
  'user_tch_1',
  'user_inst_1',
  'user_google_demo',
]);

export const DEMO_EMAILS = new Set<string>([
  'aarav.sharma@gmail.com',
  'rajesh.sharma@corp.in',
  'dr.vandana.rao@schoolconnect.edu',
  'director@apexacademy.edu',
  'student.google@schoolconnect.in',
]);

/**
 * Returns true if the given user is a seeded demo profile for dev testing.
 * Real users signed up via Supabase, custom email, or OTP return false.
 */
export function isDemoUser(user?: Partial<UserProfile> | null): boolean {
  if (!user || !user.id) return false;
  if (DEMO_USER_IDS.has(user.id)) return true;
  // The SERVER-BUILT demo school (`src/lib/demoSchool.ts`) stamps every row
  // with a `demo_<hex>` prefix so one delete can remove exactly one account's
  // sandbox. Those personas are demo identities in every sense: their data must
  // not be write-through-pushed to the real backend, and their profile must not
  // be cached as "who is signed in on this device".
  if (user.id.startsWith('demo_')) return true;
  if (user.email && DEMO_EMAILS.has(user.email.toLowerCase().trim())) return true;
  return false;
}

import { dropRetiredRecords } from './retiredContent';
import {
  SAMPLE_QUESTIONS,
  INITIAL_TESTS,
  INITIAL_TEST_ATTEMPTS,
  INITIAL_BOOKMARKS,
  INITIAL_DAILY_GOALS,
  INITIAL_CHANNELS,
  INITIAL_CHAT_MESSAGES,
  INITIAL_STUDENT_SYLLABUS_RECORDS,
  INITIAL_MARKETPLACE_ITEMS,
  INITIAL_INSTITUTION,
} from '../data/mockData';

/**
 * The exact ids of every seeded row that has no ownership field to match on.
 *
 * Built from the seed arrays themselves rather than a hand-written list, so
 * adding a demo record to `mockData.ts` automatically registers it here.
 *
 * Syllabus chapters/topics and NCERT resources are deliberately NOT collected:
 * those are shared curriculum reference content that every real user needs.
 */
export const DEMO_RECORD_IDS: Set<string> = new Set<string>(
  [
    ...SAMPLE_QUESTIONS, // includes a generic Biology demo question, not a verified NEET PYQ
    ...INITIAL_TESTS,
    ...INITIAL_TEST_ATTEMPTS,
    ...INITIAL_BOOKMARKS,
    ...INITIAL_DAILY_GOALS,
    ...INITIAL_CHANNELS,
    ...Object.values(INITIAL_CHAT_MESSAGES).flat(),
    ...INITIAL_STUDENT_SYLLABUS_RECORDS,
    ...INITIAL_MARKETPLACE_ITEMS,
    INITIAL_INSTITUTION,
  ]
    .map((row) => (row as { id?: unknown })?.id)
    .filter((id): id is string => typeof id === 'string')
);

/**
 * Identifies whether an entity or record belongs to the hardcoded demo seed dataset
 * (such as Apex Academy mock data or sample student Aarav Sharma's records).
 */
export function isDemoRecord(record: any): boolean {
  if (!record) return false;
  // Check common user ID fields
  if (record.userId && DEMO_USER_IDS.has(record.userId)) return true;
  if (record.studentId && DEMO_USER_IDS.has(record.studentId)) return true;
  if (record.authorId && DEMO_USER_IDS.has(record.authorId)) return true;
  if (record.createdBy && DEMO_USER_IDS.has(record.createdBy)) return true;
  if (record.actorId && DEMO_USER_IDS.has(record.actorId)) return true;
  // Seed rows that carry NO ownership field at all — the demo tests
  // (`test_jee_full_mock_1`), marketplace listings (`prod_1`), seeded channels.
  // There is no userId/authorId on them to match against DEMO_USER_IDS, so they
  // are matched by their exact id instead.
  //
  // Exact ids, NOT prefixes: the app mints real records with the very same
  // prefixes (`att_${Date.now()}`, `bm_${Date.now()}`, `msg_${Date.now()}`,
  // `dg_${Date.now()}`, `test_fac_${Date.now()}`). A prefix rule would silently
  // delete a real user's own bookmarks and attempts.
  if (typeof record.id === 'string' && DEMO_RECORD_IDS.has(record.id)) return true;

  return false;
}

/**
 * Zero out the PROGRESS on a syllabus while keeping the curriculum itself.
 *
 * `INITIAL_SYLLABUS` is two things glued together: the JEE/NEET chapter/topic
 * structure (reference data every student needs) and Aarav Sharma's progress on
 * it — `status: 'Completed'`, 21 topics flagged `completed: true`, revision
 * dates and confidence levels.
 *
 * Showing that progress to a newly registered user is worse than showing
 * nothing: the syllabus tracker, study-plan suggestions and weak-topic
 * analytics all read it, so the app would plan their preparation around
 * somebody else's finished chapters. Deleting the chapters entirely is also
 * wrong — it empties the tracker. So: keep the structure, reset the state.
 *
 * Pure and side-effect free; returns new objects, never mutates the seed.
 */
export function resetSyllabusProgress(chapters: SyllabusChapter[] | undefined | null): SyllabusChapter[] {
  if (!Array.isArray(chapters)) return [];
  return chapters.map((chapter) => ({
    ...chapter,
    status: 'Not Started' as const,
    topics: (chapter.topics || []).map((topic) => ({
      ...topic,
      completed: false,
      lastRevisedDate: undefined,
      confidenceLevel: undefined,
    })),
  }));
}

/**
 * Drop every demo/seed record from a list before it is persisted or rendered
 * for a REAL user.
 *
 * Why this exists: the demo dataset (Aarav Sharma's attempts, Apex Academy's
 * institution, the seeded chat channels) lives in the same React state as real
 * user data, and that state is seeded synchronously at provider mount — before
 * the isolation effect has had a chance to scope it. The write-through effects
 * fire in that same commit, so without this guard a real user's very first
 * login uploads the demo rows to Supabase under their own session.
 *
 * For a demo user this is a no-op: they are supposed to see the seed data.
 */
export function stripDemoRecords<T>(rows: T[] | undefined | null, user?: Partial<UserProfile> | null): T[] {
  if (!Array.isArray(rows) || rows.length === 0) return [];
  // Retired practice content (see src/lib/retiredContent.ts) is dropped for every
  // account, demo logins included, so it is never shown or written back.
  const live = dropRetiredRecords(rows);
  if (isDemoUser(user)) return live;
  return live.filter((row) => !isDemoRecord(row));
}

/**
 * Scope and filter Tests based on the active user's role and organization.
 * Ensures users NEVER query or receive mock records that aren't assigned to their organization.
 */
export function filterScopedTests(tests: Test[], user: UserProfile): Test[] {
  if (!user || !user.id) return [];
  const isDemo = isDemoUser(user);

  return tests.filter((t) => {
    // If the active user is not a demo user, never expose tests authored by demo seed users
    if (!isDemo && t.authorId && DEMO_USER_IDS.has(t.authorId)) {
      return false;
    }

    // Role: Institution Admin
    if (user.role === 'institution_admin') {
      const userInstId = user.institutionId || `inst_${user.id}`;
      // Allow tests belonging to this institution or created by this admin
      if (t.institutionId && t.institutionId === userInstId) return true;
      if (t.authorId === user.id) return true;
      return false;
    }

    // Role: Teacher
    if (user.role === 'teacher') {
      const userInstId = user.institutionId;
      // Created by this teacher
      if (t.authorId === user.id) return true;
      // Assigned to teacher's institution
      if (userInstId && t.institutionId === userInstId) return true;
      // Public tests
      if (t.isPublic && !t.institutionId) return true;
      return false;
    }

    // Role: Student
    if (user.role === 'student') {
      // School side is decided by `institutionId` (trackRules.isSchoolLinked),
      // NOT by `accountType`: that column is stamped at sign-up and is never
      // updated when a student joins an institution later, so an independent
      // sign-up who later linked a school was shown the Classroom Tests menu
      // and an empty list — every paper filtered out by this very branch.
      if (isSchoolLinked(user)) {
        const userInstId = user.institutionId;
        // Institutional student: can see tests from their specific institution OR public non-institutional tests
        if (userInstId && t.institutionId === userInstId) return true;
        if (t.isPublic && !t.institutionId) return true;
        if (t.authorId === user.id) return true;
        return false;
      } else {
        // Independent student: only see tests authored by themselves or verified public tests (not other orgs' internal tests)
        if (t.authorId === user.id) return true;
        if (t.isPublic && !t.institutionId) return true;
        return false;
      }
    }

    // Role: Parent
    if (user.role === 'parent') {
      // Parents see tests assigned to their child's enrolled institution or public tests
      if (user.institutionId && t.institutionId === user.institutionId) return true;
      if (t.isPublic && !t.institutionId) return true;
      return false;
    }

    // Fallback: strictly author-owned or public
    return t.authorId === user.id || (Boolean(t.isPublic) && !t.institutionId);
  });
}

/**
 * Scope and filter TestAttempts based on the user's role and organization.
 */
export function filterScopedAttempts(attempts: TestAttempt[], user: UserProfile): TestAttempt[] {
  if (!user || !user.id) return [];
  const isDemo = isDemoUser(user);

  return attempts.filter((a) => {
    // Non-demo users must never receive demo student attempts (e.g. Aarav Sharma's seed scores)
    if (!isDemo && DEMO_USER_IDS.has(a.userId)) {
      return false;
    }

    if (user.role === 'student') {
      return a.userId === user.id;
    }

    if (user.role === 'parent') {
      // Parents link children by School-Connect ID, so `linkedChildIds` holds
      // codes like SC-STU-4821 while `userId` holds an internal id. Comparing
      // them never matched, so every parent's "Child Tests" list stayed empty.
      // Match on the attempt author's School-Connect ID instead.
      if (user.linkedChildIds && user.linkedChildIds.length > 0) {
        const authorScId = a.userSchoolConnectId?.trim().toUpperCase();
        return (
          // Direct hit on the code the parent linked.
          (!!authorScId && user.linkedChildIds.some((c) => c.trim().toUpperCase() === authorScId)) ||
          // Attempts written before the author code existed still resolve by id.
          user.linkedChildIds.includes(a.userId)
        );
      }
      return a.userId === user.id;
    }

    if (user.role === 'teacher' || user.role === 'institution_admin') {
      // In demo mode, teacher/admin can inspect mock attempts
      if (isDemo) return true;

      // Real staff: match the DATABASE rule, not a weaker guess.
      //
      // `attempt_select_staff` (migration 016) lets a staff member read an
      // attempt only when the AUTHOR's school equals their own. This filter used
      // to answer `!DEMO_USER_IDS.has(a.userId)` — i.e. "any real student, from
      // any school" — which is strictly LOOSER than the database. RLS hid the
      // gap in Supabase mode, but any row arriving down a path RLS does not cover
      // (local/demo storage, a relaxed policy, Realtime, a cached offline bundle)
      // was rendered to the wrong school.
      //
      // Migration 021 denormalised the author's school onto the row so the client
      // can run the same comparison the database runs.
      if (a.userId === user.id) return true;

      const staffInstId = user.institutionId;
      // A staff member with no institution has no school roster to scope against,
      // so they see nobody else's attempts. Fail closed, never open.
      if (!staffInstId) return false;
      // `undefined` on the row means an independent student (no school), which is
      // never this staff member's school — so it must not match.
      return a.institutionId === staffInstId;
    }

    return a.userId === user.id;
  });
}

/** The exact client equivalent of chat RLS membership. */
export function canReadChannel(channel: Pick<ChatChannel, 'participantIds' | 'moderatorId'>, userId?: string): boolean {
  if (!userId) return false;
  return Boolean(
    channel.participantIds?.includes(userId) ||
    channel.moderatorId === userId
  );
}

/**
 * Scope chat channels to explicit participant/moderator ownership.
 */
export function filterScopedChannels(channels: ChatChannel[], user: UserProfile): ChatChannel[] {
  if (!user || !user.id) return [];
  const isDemo = isDemoUser(user);

  return channels.filter((ch) => {
    // Non-demo users should never see demo channels
    if (!isDemo && (isDemoRecord(ch) || ch.participantIds?.some((p) => DEMO_USER_IDS.has(p)))) {
      return false;
    }

    // Match the database's `channel_member_select` policy exactly. Role, channel
    // type, teacherId/studentId aliases and even a shared institution are NOT
    // membership: they may help label or discover a conversation, but cannot
    // grant access to its transcript. This fail-closed check also protects data
    // restored from localStorage or delivered by an accidentally broad realtime
    // feed, where RLS is not available as the final boundary.
    return canReadChannel(ch, user.id);
  });
}

/**
 * Scope and filter Bookmarks for the active user.
 */
export function filterScopedBookmarks(bookmarks: BookmarkItem[], user: UserProfile): BookmarkItem[] {
  if (!user || !user.id) return [];
  const isDemo = isDemoUser(user);
  return bookmarks.filter((b) => {
    if (!isDemo && DEMO_USER_IDS.has(b.userId)) return false;
    return b.userId === user.id;
  });
}

/**
 * Scope and filter Daily Goals for the active user.
 */
export function filterScopedDailyGoals(goals: DailyGoal[], user: UserProfile): DailyGoal[] {
  if (!user || !user.id) return [];
  const isDemo = isDemoUser(user);
  return goals.filter((g) => {
    if (!isDemo && DEMO_USER_IDS.has(g.userId)) return false;
    return g.userId === user.id;
  });
}

/**
 * Scope and filter Student Syllabus Records for the active user's organization.
 */
export function filterScopedSyllabusRecords(
  records: StudentSyllabusProgress[],
  user: UserProfile
): StudentSyllabusProgress[] {
  if (!user || !user.id) return [];
  const isDemo = isDemoUser(user);

  return records.filter((r) => {
    if (!isDemo && DEMO_USER_IDS.has(r.studentId)) return false;

    if (user.role === 'student') {
      return r.studentId === user.id;
    }
    if (user.role === 'parent') {
      return user.linkedChildIds?.includes(r.schoolConnectId) || user.linkedChildIds?.includes(r.studentId);
    }
    if (user.role === 'teacher' || user.role === 'institution_admin') {
      // In demo mode, show all demo student progress
      if (isDemo) return true;

      // Real staff: match the author's school, not "any real student".
      //
      // This used to answer `!DEMO_USER_IDS.has(r.studentId)` — i.e. every real
      // student from every school — which is strictly looser than any database
      // rule. `student_syllabus_records` RLS is owner-only (`ssr_select_own`),
      // so Supabase mode hid the gap; local/demo storage, a relaxed policy and
      // cached offline bundles did not.
      //
      // Migration 021 denormalised the student's school onto the row so the
      // client can run the same comparison.
      if (r.studentId === user.id) return true;

      const staffInstId = user.institutionId;
      // A staff member with no institution has no roster to scope against, so
      // they see nobody else's progress. Fail closed, never open.
      if (!staffInstId) return false;
      // `undefined` on the row means an independent student (no school), which
      // is never this staff member's school — so it must not match.
      return r.institutionId === staffInstId;
    }
    return r.studentId === user.id;
  });
}

/**
 * Scope and filter Marketplace Resources.
 *
 * Enforces both demo stripping and school/institution audience isolation:
 * items scoped to a school (`audience: 'school' | 'institution'` or carrying
 * `schoolId`/`institutionId` without `audience: 'global' | 'all'`) are visible
 * only to members of that school (or the item's own author).
 */
export function filterScopedMarketplace(items: ResourceItem[], user: UserProfile): ResourceItem[] {
  if (!user || !user.id) return [];
  const isDemo = isDemoUser(user);
  const mySchool = (user.institutionId || '').trim();
  return items.filter((it) => {
    if (!isDemo && it.authorId && DEMO_USER_IDS.has(it.authorId)) {
      // Filter out demo teacher items for real production users
      return false;
    }
    if (it.authorId && it.authorId === user.id) return true;
    const itemSchool = (it.schoolId || it.institutionId || '').trim();
    const isSchoolScoped =
      it.audience === 'school' ||
      it.audience === 'institution' ||
      (Boolean(itemSchool) && it.audience !== 'global' && it.audience !== 'all');
    if (!isSchoolScoped) return true;
    if (!mySchool) return false;
    return itemSchool === mySchool;
  });
}

/**
 * Build organization-scoped query filter options for backend database queries.
 */
export function getScopedQueryFilter(collection: string, user: UserProfile): Record<string, any> | undefined {
  if (!user || !user.id) return undefined;
  if (isDemoUser(user)) return undefined; // Demo users bypass to inspect demo records

  const instId = user.institutionId;

  switch (collection) {
    case 'tests': {
      if (user.role === 'institution_admin' && instId) {
        return { institution_id: instId };
      }
      if (user.role === 'teacher') {
        return instId ? { institution_id: instId } : { author_id: user.id };
      }
      if (user.role === 'student' && isSchoolLinked(user) && instId) {
        // Same school rule as `filterScopedTests` — this used to ask the server
        // for school papers only when `accountType === 'institution'`, so a
        // student who joined a school after signing up never received them.
        return { institution_id: instId };
      }
      return undefined;
    }
    case 'testAttempts': {
      if (user.role === 'student') {
        return { user_id: user.id };
      }
      // Migration 021: staff scope to their OWN institution, matching what
      // `attempt_select_staff` (migration 016) allows and what
      // `filterScopedAttempts` now keeps. This used to return `undefined` for
      // staff, so the client asked PostgREST for EVERY attempt row in the table
      // and leaned entirely on RLS to trim the result — correct but wasteful,
      // and silently wrong the moment a row arrived by a path RLS does not cover.
      if ((user.role === 'teacher' || user.role === 'institution_admin') && instId) {
        return { institution_id: instId };
      }
      return undefined;
    }
    case 'dailyGoals': {
      return { user_id: user.id };
    }
    case 'bookmarks': {
      return { user_id: user.id };
    }
    case 'studentSyllabusRecords': {
      if (user.role === 'student') {
        return { student_id: user.id };
      }
      return undefined;
    }
    default:
      return undefined;
  }
}

