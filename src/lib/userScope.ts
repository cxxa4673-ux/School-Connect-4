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

/**
 * Zero out the PROGRESS on a syllabus while keeping the curriculum itself.
 *
 * Used when a syllabus definition is imported from an institution/admin source
 * and has to be handed to a student as a fresh, untouched tracker: keep the
 * chapter/topic structure, reset every completion flag and revision date.
 *
 * Pure and side-effect free; returns new objects, never mutates the input.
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
 * Scope and filter Tests based on the active user's role and organization.
 * Ensures users NEVER receive records that aren't assigned to their organization.
 */
export function filterScopedTests(tests: Test[], user: UserProfile): Test[] {
  if (!user || !user.id) return [];

  return tests.filter((t) => {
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
      if (user.accountType === 'institution') {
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

  return attempts.filter((a) => {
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
      // Staff match the DATABASE rule, not a weaker guess.
      //
      // `attempt_select_staff` (migration 016) lets a staff member read an
      // attempt only when the AUTHOR's school equals their own. Anything looser
      // renders a row to the wrong school the moment it arrives down a path RLS
      // does not cover (local storage, a relaxed policy, Realtime, a cached
      // offline bundle).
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

  return channels.filter((ch) => {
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
  return bookmarks.filter((b) => b.userId === user.id);
}

/**
 * Scope and filter Daily Goals for the active user.
 */
export function filterScopedDailyGoals(goals: DailyGoal[], user: UserProfile): DailyGoal[] {
  if (!user || !user.id) return [];
  return goals.filter((g) => g.userId === user.id);
}

/**
 * Scope and filter Student Syllabus Records for the active user's organization.
 */
export function filterScopedSyllabusRecords(
  records: StudentSyllabusProgress[],
  user: UserProfile
): StudentSyllabusProgress[] {
  if (!user || !user.id) return [];

  return records.filter((r) => {
    if (user.role === 'student') {
      return r.studentId === user.id;
    }
    if (user.role === 'parent') {
      return user.linkedChildIds?.includes(r.schoolConnectId) || user.linkedChildIds?.includes(r.studentId);
    }
    if (user.role === 'teacher' || user.role === 'institution_admin') {
      // Staff match the author's school, not "any real student".
      //
      // `student_syllabus_records` RLS is owner-only (`ssr_select_own`), so
      // Supabase mode hides a looser client rule; local storage, a relaxed
      // policy and cached offline bundles do not.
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
 */
export function filterScopedMarketplace(items: ResourceItem[], user: UserProfile): ResourceItem[] {
  if (!user || !user.id) return [];
  return items;
}

/**
 * Build organization-scoped query filter options for backend database queries.
 */
export function getScopedQueryFilter(collection: string, user: UserProfile): Record<string, any> | undefined {
  if (!user || !user.id) return undefined;

  const instId = user.institutionId;

  switch (collection) {
    case 'tests': {
      if (user.role === 'institution_admin' && instId) {
        return { institution_id: instId };
      }
      if (user.role === 'teacher') {
        return instId ? { institution_id: instId } : { author_id: user.id };
      }
      if (user.role === 'student' && user.accountType === 'institution' && instId) {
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

