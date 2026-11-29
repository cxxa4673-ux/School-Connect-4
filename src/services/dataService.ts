/**
 * Data access layer.
 *
 * Every read/write of application data goes through this module so the app can
 * run in two modes without changing any component:
 *
 *   mode = 'supabase'  → real backend (Supabase tables). localStorage is used
 *                        only as an offline cache so the UI stays instant.
 *   mode = 'local'     → demo mode: no backend configured. Everything stays in
 *                        localStorage so the app is fully usable offline.
 *
 * The mapping layer converts between the app's camelCase shapes and the
 * Supabase snake_case columns (see supabase/migrations). Only columns that
 * actually exist in a table are ever sent, which keeps the anon key safe and
 * avoids "column does not exist" errors.
 *
 * NEVER import the Supabase client directly in a component — components use
 * these wrappers, which handle the localStorage fallback and the mode switch.
 */

import { logger } from '../lib/logger';
import { beginWrite } from '../lib/writeStatus';
import { getStorageMode } from '../lib/config';
import { deleteDemoRow, readDemoTable, writeDemoTable } from '../lib/demoLocalStore';
import { getSupabase } from '../lib/supabase';
import type { ScIdRole } from '../lib/validate';
import { makeSchoolConnectId, persistWithUniqueSchoolConnectId } from '../lib/schoolConnectId';
import { Question, UserRole, ChatChannel, ChatMessage, StudentFeeLedgerEntry } from '../types';
import { parseLockedUntil } from '../lib/testEmbargo';
import { isBrowserOnline, isNetworkFailure } from '../lib/networkStatus';

/** Collection keys in the client map to Supabase table names. */
export const TABLE_MAP = {
  currentUser: 'profiles',
  tests: 'tests',
  questions: 'questions',
  testAttempts: 'test_attempts',
  syllabus: 'syllabus_chapters',
  dailyGoals: 'daily_goals',
  preparation: 'preparation_records',
  bookmarks: 'bookmarks',
  channels: 'chat_channels',
  chatMessages: 'chat_messages',
  marketplaceItems: 'marketplace_items',
  exams: 'exam_options',
  classes: 'class_options',
  institution: 'institution_profile',
  studentSyllabusRecords: 'student_syllabus_records',
  auditLogs: 'audit_logs',
  flashcards: 'flashcards',
  mindMaps: 'mind_maps',
  studySessions: 'study_sessions',
  friends: 'study_friends',
  studyGroups: 'study_groups',
  forumThreads: 'forum_threads',
  // Book Store (2026-09-24): orders → entitlement → reviews → seller payouts.
  storeOrders: 'store_orders',
  storeReviews: 'store_reviews',
  storePayouts: 'store_payouts',
  storeContent: 'store_content',
} as const;

/**
 * Read-only view names for tables where the base table's SELECT has been
 * restricted by column-level grants (migration 004). The client reads from
 * the view (which only exposes safe columns) but writes to the base table.
 *
 * Without this, `select('*')` on `questions` fails with "permission denied"
 * because table-level SELECT was revoked and only specific columns were
 * granted back — PostgREST rejects the wildcard query.
 */
const READ_VIEW_MAP: Partial<Record<CollectionKey, string>> = {
  institution: 'institution_profile_safe',
  questions: 'questions_safe',
  // Migration 043 revoked SELECT on `tests.questions` (the paper selection), so
  // a scheduled mock cannot be read days early. `tests_readable` is the same
  // row without that one column — every list, card and dashboard keeps working,
  // and the paper itself comes from the `test_paper()` RPC when it opens.
  tests: 'tests_readable',
};

export type CollectionKey = keyof typeof TABLE_MAP;

/** Capability-gated access to the private JSON ledger, outside general row reads. */
export async function readInstitutionStudentFeeLedger(): Promise<StudentFeeLedgerEntry[] | null> {
  const supabase = getSupabase();
  if (!supabase) return null;
  try {
    const { data, error } = await supabase.rpc('read_institution_student_fee_ledger');
    if (error) {
      logger.warn('[dataService] Could not read the institution student fee ledger:', error.message);
      return null;
    }
    return Array.isArray(data) ? data as StudentFeeLedgerEntry[] : [];
  } catch (error) {
    logger.warn('[dataService] Student fee ledger read failed:', error);
    return null;
  }
}

/** Atomically append one C6-authorized fee entry on the server. */
export async function appendInstitutionStudentFeeLedgerEntry(
  entry: StudentFeeLedgerEntry,
): Promise<StudentFeeLedgerEntry[] | null> {
  const supabase = getSupabase();
  if (!supabase) return null;
  try {
    const { data, error } = await supabase.rpc('append_institution_student_fee_ledger', { p_entry: entry as never });
    if (error) {
      logger.warn('[dataService] Could not append the institution student fee ledger:', error.message);
      return null;
    }
    return Array.isArray(data) ? data as StudentFeeLedgerEntry[] : null;
  } catch (error) {
    logger.warn('[dataService] Student fee ledger append failed:', error);
    return null;
  }
}

// Tables synced by `sync_soft_delete_columns()` trigger (migrations 009 + 20261107112459).
// HACK: Supabase JS client doesn't automatically filter soft-deleted rows via
// PostgREST table metadata, so callers still pair this list with `.is('deleted_at', null)`.
const SOFT_DELETE_TABLES: ReadonlySet<string> = new Set([
  'tests',
  'questions',
  'marketplace_items',
  'chat_messages',
  'forum_threads',
  'study_groups',
]);

/**
 * Collections whose table RLS is strictly owner-scoped — the policy is
 * `user_id = auth.uid()::text` (migrations 003 and 014: personal study data).
 * For these, a row stamped with any user id other than the session's is a
 * guaranteed row-level-security rejection, so `upsertCollectionResult` holds
 * it back pre-flight instead of firing a doomed write (and pinning the
 * sync-issue banner on a state retry cannot fix).
 *
 * Deliberately narrow: shared tables (chat, study_friends, study_groups,
 * forum_threads) legitimately carry rows whose `userId` is the counterpart's,
 * so they must NOT be filtered by this check.
 */
const OWNER_SCOPED_COLLECTIONS: ReadonlySet<CollectionKey> = new Set([
  'studySessions',
  'flashcards',
  'mindMaps',
  'dailyGoals',
  'bookmarks',
]);

/**
 * Read sources that were discovered at runtime NOT to expose `deleted_at`.
 *
 * Reads can come from a VIEW instead of the base table (see READ_VIEW_MAP), and
 * a view only exposes the columns it was created with. `questions_safe`
 * (migrations 004 / 016) lists only the safe question columns, so on a project
 * where migration 019 has not been applied yet, filtering on `deleted_at`
 * makes Postgres reject the WHOLE query:
 *
 *     column questions_safe.deleted_at does not exist
 *
 * That single bad filter used to empty the entire question bank and pin a
 * permanent "Sync issue: questions" banner over the app. So instead of trusting
 * SOFT_DELETE_TABLES blindly we remember which read source actually answered,
 * and drop the filter for that source only.
 */
/**
 * The probe is persisted (source → discovery timestamp) because without that,
 * every fresh page load fired ONE guaranteed-400 request
 * (`questions_safe?...&deleted_at=is.null`) before the runtime probe caught
 * it — a scary red console error per boot. After NO_DELETED_AT_REPROBE_MS we
 * re-probe once automatically, so if migration 019 is applied later the
 * soft-delete filter comes back on its own instead of being stuck off.
 */
const NO_DELETED_AT_STORAGE_KEY = 'sc_no_deleted_at_sources_v1';
const NO_DELETED_AT_REPROBE_MS = 24 * 60 * 60 * 1000;

const readSourcesWithoutDeletedAt = new Map<string, number>(
  ((): [string, number][] => {
    try {
      if (typeof localStorage === 'undefined') return [];
      const parsed = JSON.parse(localStorage.getItem(NO_DELETED_AT_STORAGE_KEY) || 'null');
      if (!parsed || typeof parsed !== 'object') return [];
      return Object.entries(parsed).map(([k, v]) => [k, Number(v)] as [string, number]);
    } catch {
      return [];
    }
  })()
);

function persistReadSourcesWithoutDeletedAt(): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(NO_DELETED_AT_STORAGE_KEY, JSON.stringify(Object.fromEntries(readSourcesWithoutDeletedAt)));
  } catch {
    /* storage full/denied — the in-memory probe still covers this session */
  }
}

/** True when this read source is KNOWN (recently probed) to lack deleted_at. */
function readSourceLacksDeletedAt(source: string): boolean {
  const at = readSourcesWithoutDeletedAt.get(source);
  if (!at) return false;
  if (Date.now() - at > NO_DELETED_AT_REPROBE_MS) {
    // Stale knowledge: forget it and let one live probe re-check the schema
    // (the operator may have applied migration 019 meanwhile).
    readSourcesWithoutDeletedAt.delete(source);
    persistReadSourcesWithoutDeletedAt();
    return false;
  }
  return true;
}

function markReadSourceWithoutDeletedAt(source: string): void {
  readSourcesWithoutDeletedAt.set(source, Date.now());
  persistReadSourcesWithoutDeletedAt();
}

/**
 * True when a failed query named a column the read source does not have.
 *
 * Both real wordings match (verified against a live Postgres in
 * supabase/migrations/019_questions_safe_deleted_at.sql):
 *   raw Postgres  → `column "deleted_at" does not exist`
 *   PostgREST     → `column questions_safe.deleted_at does not exist`
 */
export function isMissingColumnError(message: unknown, column: string): boolean {
  const text = String(message || '');
  return text.includes(column) && /does not exist/i.test(text);
}

/** Test hook — forgets every runtime probe so each case starts clean. */
export function __resetSoftDeleteProbeForTests(): void {
  readSourcesWithoutDeletedAt.clear();
  try {
    if (typeof localStorage !== 'undefined') localStorage.removeItem(NO_DELETED_AT_STORAGE_KEY);
  } catch {
    /* ignore */
  }
}

/** Top-level fields we allow writing to each table (camelCase as used in the app). */
export const WRITABLE_COLUMNS: Record<CollectionKey, string[]> = {
  currentUser: [
    'id', 'name', 'email', 'role', 'accountType', 'schoolConnectId', 'avatar',
    'targetExam', 'enrolledExams', 'standardClass', 'institutionId', 'institutionName',
    'bio', 'qualifications', 'rating', 'totalRatings',
    'bloodGroup', 'phone', 'city', 'createdAt', 'enrolledBatches',
    'subject', 'subjects', 'experience', 'department', 'designation',
    // What the person does INSIDE the campus: 'owner' | 'teacher' |
    // 'director' | 'principal' | 'coordinator' | 'administrator'. Absent on
    // legacy rows = a principal (the pre-existing behaviour).
    //
    // The column is still sent, because the SIGN-UP insert has to carry the
    // designation the person picked. It is NOT the browser's to change: an
    // UPDATE that touches it is reverted by the database (trigger
    // `lock_profile_designation`, migration 20261015090000) — the server route
    // `POST /api/institution/designation` is the only writer. Verified on a
    // real engine: scripts/check-designation-guard.mjs.
    'instituteDesignation',
    'availability', 'attemptYear', 'attemptStatus', 'relationship', 'notificationPrefs',
    'purchasedItems',
    // Deliberately NOT here — every affiliation column is owned by a
    // service-role API and guarded in the database:
    //   `sentInstitutionRequest` / `incomingInstitutionInvites`
    //        -> institution approval API, trigger `guard_institution_affiliation`
    //   `linkedChildIds` / `sentChildRequests` / `incomingChildRequests`
    //        -> parent-link API, trigger `guard_child_link_columns` (039)
    // `linked_child_ids` is the ONLY thing standing between a parent account
    // and a child's data (policies `attempt_select_parent` /
    // `syllabus_select_parent`), and the client used to send it with every
    // profile save — so a browser could grant itself any student's SC-ID and
    // read their scorecards (reproduced on a real engine; see
    // scripts/check-parent-link-guard.mjs). The client still READS all five;
    // the truth arrives with the next profile load / "Refresh link status".
  ],
  tests: [
    'id', 'title', 'durationMinutes', 'totalMarks', 'targetExam', 'testType',
    'subject', 'chapter', 'year', 'questions', 'instructions', 'authorName',
    'authorId', 'institutionId', 'isPublic', 'difficulty', 'attemptsCount',
    'avgScore', 'createdAt', 'seriesTitle', 'scheduledAt',
    // CBT Studio (migration 20261020110000): class + batch targeting and the
    // draft/published/closed lifecycle. Without these in the allow-list the
    // composer's choices were dropped on write — the bug the migration fixes.
    'standardClass', 'classLevel', 'batchIds', 'status',
    'closesAt', 'maxAttempts', 'audienceNote',
    // M1: the authoritative marking scheme (submit scores from these columns).
    'marksPerQuestion', 'negativeMarks',
  ],
  questions: [
    'id', 'testId', 'subject', 'chapter', 'topic', 'examType', 'year',
    'shiftOrSet', 'questionText', 'questionType', 'options', 'correctOptionIndex',
    // `multi_correct` (WBJEE Category III) answer key — an answer-key column,
    // absent from `questions_safe` on purpose. The client only ever receives it
    // from /api/pyq/check or in local/demo mode where the browser IS the store.
    'correctOptionIndices',
    'numericalAnswer', 'numericalTolerance', 'explanation', 'formulaUsed',
    'keyConcept', 'difficulty', 'tags', 'authorId', 'teacherId',
    // Migration 20261021150000: whose bank the row is in, and the canonical
    // syllabus link. `ownerScope`/`ownerId`/`institutionId` are also re-stamped
    // by a trigger from the author's profile — sending them is what keeps a
    // local/demo session (no trigger) consistent with the cloud.
    'ownerScope', 'ownerId', 'institutionId', 'chapterId', 'topicId',
    'source', 'contentHash',
  ],
  testAttempts: [
    'id', 'testId', 'testTitle', 'userId', 'userName', 'userSchoolConnectId',
    // Migration 021: denormalised school of the attempt's author, so the
    // client-side staff filter can match the DB rule instead of showing every
    // non-demo attempt to every teacher.
    'institutionId',
    'targetExam', 'startedAt', 'completedAt', 'totalQuestions',
    'attemptedQuestions', 'correctAnswers', 'incorrectAnswers', 'unattempted',
    'score', 'maxScore', 'accuracy', 'percentile', 'timeSpentSeconds',
    'subjectScores', 'questionResponses', 'aiAnalysis', 'createdAt',
  ],
  syllabus: [
    'id', 'subject', 'name', 'standardClass', 'targetExam', 'exams', 'weightagePercent',
    'expectedQuestions', 'topics', 'status', 'isHighYield', 'formulaSheetAvailable', 'createdAt',
    // Migration 20261021150000/160000: NULL institution_id = the shared
    // platform syllabus; a school's edit is stored as a copy pointing back at
    // the default it came from.
    'institutionId', 'parentId', 'sourceChapterId',
  ],
  preparation: ['id', 'userId', 'kind', 'data', 'updatedAt'],
  dailyGoals: [
    'id', 'userId', 'date', 'title', 'targetCount', 'completedCount', 'unit',
    'isDone', 'category', 'createdAt',
  ],
  bookmarks: ['id', 'userId', 'questionId', 'question', 'note', 'tag', 'savedAt'],
  channels: [
    'id', 'type', 'title', 'subtitle', 'subject', 'teacherName', 'teacherId',
    'teacherSubject', 'linkedGroupId', 'linkedTeacherChannelId', 'standardClass',
    'batchId', 'batchName', 'classId', 'studentName', 'studentId', 'parentName',
    'parentId', 'moderatorId', 'moderatorName', 'peerSchoolConnectId',
    'participantIds', 'participantSchoolConnectIds', 'avatar', 'lastMessage',
    'lastMessageTime', 'unreadCount', 'isDoubtChannel', 'isResolved', 'isOnline',
    'isPinned', 'lastReadAt', 'createdAt',
    // Migration 021: owning school, so a teacher is not shown every class group
    // in the platform.
    'institutionId',
  ],
  chatMessages: [
    'id', 'channelId', 'senderId', 'senderName', 'senderRole', 'senderAvatar',
    'text', 'timestamp', 'attachments', 'isDoubt', 'isResolved', 'subject',
    'questionId', 'reactions', 'replyTo', 'sentAtIso', 'isEdited', 'isDeleted',
  ],
  marketplaceItems: [
    'id', 'title', 'tag', 'price', 'downloads', 'rating', 'authorName',
    'authorId', 'createdAt', 'contentType', 'url',
    // Library browse metadata (class → subject → chapter, school scoping)
    'subject', 'description', 'topics', 'sections', 'isBundled',
    'classLevel', 'chapter', 'chapterNumber', 'audience', 'schoolId',
    // Book Store metadata (global visibility, publish checklist, rating count)
    'totalRatings', 'storeVisible', 'approvalStatus', 'sellerId',
    // Real marketplace (migration 033): official/featured rows + institute stamp
    'institutionId', 'isOfficial', 'featured',
  ],
  exams: ['id', 'label', 'category', 'subjects', 'markingScheme', 'durationMinutes', 'isActive', 'createdAt'],
  classes: ['id', 'label', 'createdAt'],
  institution: [
    'id', 'name', 'type', 'schoolConnectId', 'logo', 'banner', 'city',
    'contactEmail', 'contactPhone', 'totalStudents', 'totalTeachers',
    'establishedYear', 'batches', 'teachers', 'enrolledStudents',
    'enrolledTeachers', 'studentFeeLedger', 'joinRequests', 'pendingInvites', 'createdAt',
    // Institute Discovery (migration 032): the admin-curated public listing.
    'district', 'state', 'fullAddress', 'about', 'facilities', 'results',
    'listingStatus', 'listingNote', 'listingSubmittedAt', 'listingReviewedAt',
    'featured',
  ],
  studentSyllabusRecords: [
    'id', 'studentId', 'institutionId', 'studentName', 'schoolConnectId', 'avatar',
    'targetExam', 'standardClass', 'enrolledBatch', 'enrolledBatchName', 'subjectProgress',
    'chapters', 'createdAt',
  ],
  auditLogs: [
    'id', 'actorId', 'actorRole', 'action', 'targetTable', 'targetId',
    'beforeData', 'afterData', 'createdAt',
  ],
  flashcards: [
    'id', 'userId', 'deck', 'subject', 'front', 'back', 'formula', 'examTag',
    'difficulty', 'isPublic', 'dueAt', 'intervalDays', 'repetitions', 'ease',
    'lapses', 'lastReviewedAt', 'mastered', 'sourceQuestionId', 'createdAt',
  ],
  mindMaps: [
    'id', 'userId', 'title', 'subject', 'chapter', 'nodes', 'isPublic',
    'createdAt', 'updatedAt',
  ],
  studySessions: [
    'id', 'userId', 'day', 'startHour', 'weekday', 'minutes', 'subject',
    'topic', 'source', 'startedAt',
  ],
  friends: [
    'id', 'userId', 'friendId', 'friendName', 'friendSchoolConnectId',
    'friendRole', 'friendAvatar', 'status', 'requestedAt', 'since',
    'todayMinutes', 'streakDays', 'channelId',
  ],
  studyGroups: [
    'id', 'userId', 'name', 'subject', 'description', 'joinCode', 'isPrivate',
    'memberIds', 'members', 'announcements', 'channelId', 'targetExam', 'createdAt',
  ],
  forumThreads: [
    'id', 'userId', 'title', 'body', 'category', 'tags', 'authorName',
    'authorRole', 'authorAvatar', 'createdAt', 'upvotes', 'views', 'isPinned',
    'isResolved', 'replies',
  ],

  storeContent: ['itemId', 'url'],
  storeOrders: [
    'id', 'itemId', 'itemTitle', 'buyerId', 'buyerName', 'sellerId',
    'amountPaise', 'currency', 'status', 'gateway', 'gatewayOrderId',
    'gatewayPaymentId', 'platformFeePaise', 'sellerEarningPaise',
    'createdAt', 'updatedAt', 'paymentFailureReason',
  ],
  storeReviews: [
    'id', 'itemId', 'orderId', 'userId', 'userName', 'rating', 'text', 'createdAt',
  ],
  storePayouts: [
    'id', 'sellerId', 'amountPaise', 'status', 'periodFrom', 'periodTo', 'createdAt',
  ],
};

/** camelCase → snake_case. e.g. `schoolConnectId` → `school_connect_id`. */
function toSnake(key: string): string {
  return key.replace(/[A-Z]/g, (m) => `_${m.toLowerCase()}`);
}

/** snake_case → camelCase. e.g. `school_connect_id` → `schoolConnectId`. */
function toCamel(key: string): string {
  return key.replace(/_([a-z])/g, (_, c) => c.toUpperCase());
}

// ---------------------------------------------------------------------------
// Which column identifies a row
// ---------------------------------------------------------------------------
/**
 * Every table here is keyed by `id` — except `store_content`, whose PRIMARY KEY
 * is `item_id` and which has NO `id` column at all (one private file URL per
 * marketplace item; a second key would let the same item have two URLs).
 *
 * This used to be hard-coded as `'id'` in three places, so every write to
 * `store_content` was rejected by Postgres with
 * `42703: column "id" does not exist` — the ON CONFLICT target does not exist.
 * In practice: a teacher published a PAID book, `saveItemContent()` returned
 * false, and the buyer who paid could never open the file (the listing URL is
 * deliberately empty for paid material — that is the whole point of the private
 * table). It was invisible until now because the table itself was missing from
 * `supabase/migrations/` (fixed in 035), so the call never got as far as a real
 * ON CONFLICT.
 *
 * Keys are app-side field names; `rowKeyColumn()` converts to the DB column.
 */
const ROW_KEY_FIELD: Partial<Record<CollectionKey, string>> = {
  storeContent: 'itemId',
};

/**
 * Collections a signed-in client may INSERT but never UPDATE.
 *
 * The three Book Store tables are written by the buyer/seller and then owned by
 * the backend: `store_orders` may only be moved to `paid` by the server routes
 * (gateway verify / seller settle), `store_reviews` and `store_payouts` have an
 * INSERT policy and no UPDATE policy at all.
 *
 * The client re-sends the WHOLE list on every save, so from the second write
 * onwards the batch carried rows that already exist. `ON CONFLICT DO UPDATE`
 * then hit the missing UPDATE policy and PostgreSQL rejected the entire
 * statement with `new row violates row-level security policy` — the buyer's
 * second purchase (and every review after the first) only survived because the
 * bisect path re-sent the rest one by one, at the cost of a real failure being
 * recorded and a "sync issue" shown for a store that was actually fine.
 *
 * `ignoreDuplicates` turns those writes into `ON CONFLICT DO NOTHING`, which
 * needs no UPDATE privilege: new rows land, existing rows are left to the
 * backend that owns them.
 */
const INSERT_ONLY_COLLECTIONS: ReadonlySet<CollectionKey> = new Set([
  'storeOrders',
  'storeReviews',
  'storePayouts',
]);

/** App-side field that identifies a row of this collection (default `id`). */
function rowKeyField(collection: CollectionKey): string {
  return ROW_KEY_FIELD[collection] || 'id';
}

/** DB column that identifies a row of this collection (default `id`). */
function rowKeyColumn(collection: CollectionKey): string {
  return toSnake(rowKeyField(collection));
}

/** Convert an app collection row into a DB-safe snake_case object. */
const EMBEDDED_ANSWER_KEYS = new Set([
  'correctOptionIndex', 'correct_option_index',
  'correctOptionIndices', 'correct_option_indices',
  'numericalAnswer', 'numerical_answer',
  'numericalTolerance', 'numerical_tolerance',
  'explanation', 'formulaUsed', 'formula_used', 'keyConcept', 'key_concept',
]);

/**
 * M12 — strip answer-key fields from questions embedded in a `tests` row.
 * Exported for unit tests; `rowToDb` applies it on every tests write.
 */
export function stripEmbeddedAnswers(
  questions: Record<string, unknown>[]
): Record<string, unknown>[] {
  return questions.map((q) => {
    if (!q || typeof q !== 'object') return q;
    const clean: Record<string, unknown> = {};
    for (const [qk, qv] of Object.entries(q)) {
      if (!EMBEDDED_ANSWER_KEYS.has(qk)) clean[qk] = qv;
    }
    return clean;
  });
}

/**
 * Columns the LIVE database told us it does not have.
 *
 * Why this exists: a deployment can be one migration behind (or the operator
 * never ran the newest one). Every write to that table then failed with
 * "Could not find the 'sent_at_iso' column of 'chat_messages' in the schema
 * cache" — and because `upsertCollection` is fire-and-forget, the whole chat
 * silently stopped persisting: you could create a conversation and type into
 * it, the bubble showed up locally, and the other person received nothing.
 *
 * So instead of failing forever we remember the column, drop it from every
 * later payload for that table, and retry once. The app degrades to the older
 * schema instead of breaking an entire feature.
 */
const unsupportedColumns = new Map<string, Set<string>>();

/** Test hook — forget every runtime probe so each case starts clean. */
export function __resetUnsupportedColumnsForTests(): void {
  unsupportedColumns.clear();
}

/** Columns currently being skipped for a table (snake_case). Diagnostics only. */
export function getUnsupportedColumns(table: string): string[] {
  return [...(unsupportedColumns.get(table) || [])];
}

function markColumnUnsupported(table: string, column: string): void {
  const set = unsupportedColumns.get(table) || new Set<string>();
  set.add(column);
  unsupportedColumns.set(table, set);
}

/**
 * `NOT NULL` columns whose app-side field is OPTIONAL — supplied on every row
 * so a whole upsert batch carries them explicitly.
 *
 * Why this exists: PostgREST bulk-upserts take the UNION of the keys present
 * across the array and fill the gaps in each object with NULL. `is_edited` /
 * `is_deleted` are `boolean NOT NULL DEFAULT false`, but only edited or
 * recalled messages ever have those fields set (plain messages leave them
 * undefined, and `rowToDb` skips undefined) — so ONE edited message in the
 * local transcript made every other row in the batch arrive as NULL, and
 * Postgres rejected the ENTIRE write with
 *
 *   null value in column "is_edited" of relation "chat_messages"
 *   violates not-null constraint
 *
 * That single failure pinned the "Sync issue: chat_messages" banner and
 * silently stopped all chat persistence (peer delivery included). Writing the
 * real value on every row removes the gap: nothing is left for PostgREST to
 * fill, and merge-duplicates conflict-updates land exact values instead of
 * wiping the flags.
 */
const NOT_NULL_DEFAULTS: Record<string, Record<string, unknown>> = {
  chat_messages: { is_edited: false, is_deleted: false },
};

/**
 * Pull the offending column out of a Postgres/PostgREST "unknown column" error.
 *
 * Both real wordings are handled (verified against live PostgREST output):
 *   PostgREST    → `Could not find the 'sent_at_iso' column of 'chat_messages'
 *                   in the schema cache`
 *   raw Postgres → `column chat_messages.sent_at_iso does not exist`
 *                  `column "sent_at_iso" does not exist`
 */
export function parseMissingColumn(message: unknown): string | null {
  const text = String(message || '');
  if (!/does not exist|could not find/i.test(text)) return null;
  const patterns = [
    /Could not find the '([^']+)' column/i,
    /column\s+[A-Za-z_][A-Za-z0-9_]*\.([A-Za-z_][A-Za-z0-9_]*)\s+does not exist/i,
    /column\s+([A-Za-z_][A-Za-z0-9_]*)\s+does not exist/i,
    /column\s+"([^"]+)"\s+does not exist/i,
  ];
  for (const re of patterns) {
    const m = text.match(re);
    if (m && m[1]) return m[1].trim();
  }
  return null;
}

/**
 * True when the backend has no such RPC — i.e. the migration that defines it was
 * never applied to this deployment.
 *
 * Both real wordings are handled:
 *   PostgREST    → `Could not find the function public.get_my_profile() in the
 *                   schema cache`                              (code PGRST202)
 *   raw Postgres → `function public.get_my_profile() does not exist`  (42883)
 *
 * Callers use it to decide between "fall back to the older path" and "the newer
 * path exists but refused me" — which must NOT be retried the old way.
 */
export function isFunctionMissingError(error: unknown): boolean {
  if (error === null || error === undefined) return false;
  const e = error as { code?: unknown };
  if (e.code === 'PGRST202' || e.code === '42883') return true;
  const text = errorMessage(error);
  return /could not find the function/i.test(text) || /function [^\s]* ?does not exist/i.test(text);
}

function rowToDb<RowType extends Record<string, unknown>>(
  collection: CollectionKey,
  row: RowType
): Record<string, unknown> {
  const allowed = new Set(WRITABLE_COLUMNS[collection]?.map(toSnake) || []);
  const dropped = unsupportedColumns.get(TABLE_MAP[collection]);
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(row)) {
    // Request queues are service-owned. A stale open tab must never upsert
    // an old queue over another user's decision.
    if (collection === 'currentUser' && ['sentInstitutionRequest', 'incomingInstitutionInvites'].includes(key)) continue;
    // Same rule for the parent↔child queues and the roster they gate: the
    // parent-link API owns them, and `linked_child_ids` decides whether this
    // account may read a child's attempts at all.
    if (collection === 'currentUser' && ['linkedChildIds', 'sentChildRequests', 'incomingChildRequests'].includes(key)) continue;
    if (collection === 'currentUser' && row.role === 'student' && ['institutionId', 'institutionName', 'enrolledBatches'].includes(key)) continue;
    if (collection === 'institution' && ['joinRequests', 'pendingInvites'].includes(key)) continue;
    const snake = toSnake(key);
    // A column the live schema does not have is skipped — see
    // `unsupportedColumns`. Sending it would reject the ENTIRE batch.
    if (dropped && dropped.has(snake)) continue;
    if (allowed.has(snake) && value !== undefined) {
      // M12: tests rows are world-readable, so the embedded `questions` copy
      // must NEVER carry answer-key fields (migration 016 scrubbed the stored
      // rows; this keeps every future write clean too).
      if (collection === 'tests' && snake === 'questions' && Array.isArray(value)) {
        out[snake] = stripEmbeddedAnswers(value as Record<string, unknown>[]);
        continue;
      }
      out[snake] = value === null ? undefined : value;
    }
  }
  // See NOT_NULL_DEFAULTS: a batch must never leave these columns to
  // PostgREST's NULL-filling. (`dropped` still wins — if the live schema told
  // us the column does not exist, adding it back here would re-break writes.)
  const notNullDefaults = NOT_NULL_DEFAULTS[TABLE_MAP[collection]];
  if (notNullDefaults) {
    for (const [col, fallback] of Object.entries(notNullDefaults)) {
      if (dropped && dropped.has(col)) continue;
      if (out[col] === undefined) out[col] = fallback;
    }
  }
  return out;
}

/** Convert a DB row (snake_case) back into the app camelCase shape. */
function dbToRow<RowType>(row: Record<string, unknown>): RowType {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(row)) {
    out[toCamel(key)] = value;
  }
  return out as RowType;
}

/** Outcome of a write-through. `skipped` = nothing was sent (local mode / signed out). */
export interface UpsertResult {
  ok: boolean;
  skipped?: boolean;
  error?: string;
  /**
   * The rows the database refused, isolated one by one AFTER a rejected batch
   * was re-sent in halves. When this is present every other row in the batch
   * DID land — so a caller with per-row state (chat delivery ticks) can mark
   * exactly these and leave the rest alone.
   */
  failed?: { id: string; error: string }[];
}

/**
 * Errors meaning "the statement was fine, this ROW is not".
 *
 * A multi-row `INSERT … ON CONFLICT` is one statement: Postgres applies RLS and
 * every constraint per row but aborts the WHOLE statement on the first bad row,
 * so nothing in the batch is written. Without isolating, one poisoned row was
 * enough for "my message never reached my friend, forever, with no error".
 */
const ROW_LEVEL_CODES = new Set(['42501', '23502', '23503', '23505', '23514']);
const ROW_LEVEL_PATTERNS = [
  /row-level security/i,
  /violates not-null constraint/i,
  /violates foreign key constraint/i,
  /violates check constraint/i,
  /duplicate key value violates unique constraint/i,
];

/**
 * Errors meaning "this ROLE may not run this statement on this table AT ALL" —
 * SQLSTATE 42501 `permission denied for table …`, i.e. a missing GRANT (table-
 * or column-level) rather than a row that RLS refused.
 *
 * It shares the 42501 code with an RLS rejection but is the opposite kind of
 * failure: NO row in the batch can ever land, so re-splitting it (see
 * `upsertWithIsolation`) only multiplies a doomed request. Distinguishing the
 * two by message is what keeps a permission problem from turning into 2·log₂(n)
 * identical errors on a 200-row batch.
 *
 * The wording is Postgres': `permission denied for table profiles`
 * (PostgREST passes it through verbatim, sometimes with the schema prefix).
 */
const GRANT_DENIED_PATTERN = /permission denied for (?:table|view|relation|column|sequence|function)\b/i;
const DUPLICATE_KEY_PATTERN = /duplicate key value violates unique constraint/i;

function errorMessage(error: unknown): string {
  if (typeof error === 'string') return error;
  const message = (error as { message?: unknown } | null)?.message;
  return typeof message === 'string' ? message : '';
}

/** True when the backend refused the statement for want of a table-level GRANT. */
export function isGrantRejection(error: unknown): boolean {
  if (error === null || error === undefined) return false;
  return GRANT_DENIED_PATTERN.test(errorMessage(error));
}

/** True when the backend refused the statement as a duplicate primary key. */
function isDuplicateKeyRejection(error: unknown): boolean {
  if (error === null || error === undefined) return false;
  const e = error as { code?: unknown };
  return e.code === '23505' || DUPLICATE_KEY_PATTERN.test(errorMessage(error));
}

/**
 * True when a rejection can be blamed on a single row (RLS, FK, not-null,
 * check, unique) rather than on the request itself (network, 5xx, bad schema,
 * missing GRANT). Only the former is worth re-splitting.
 */
export function isRowLevelRejection(error: unknown): boolean {
  if (error === null || error === undefined) return false;
  // 42501 covers BOTH "row-level security" and "permission denied" — only the
  // first one is about a row.
  if (isGrantRejection(error)) return false;
  if (typeof error === 'string') {
    return ROW_LEVEL_PATTERNS.some((re) => re.test(error));
  }
  const e = error as { code?: unknown; message?: unknown };
  if (typeof e.code === 'string' && ROW_LEVEL_CODES.has(e.code)) return true;
  const message = typeof e.message === 'string' ? e.message : '';
  return ROW_LEVEL_PATTERNS.some((re) => re.test(message));
}

/**
 * Above this many rows we do NOT split a rejected batch: the point of bulk
 * writes is to keep the request count flat, and re-issuing thousands of
 * single-row requests on a flaky network is worse than reporting the failure
 * and letting the next state change (or the Retry button) push it again.
 */
const QUARANTINE_MAX_ROWS = 200;

// ---------------------------------------------------------------------------
// Tables a signed-in client must write with UPDATE-then-INSERT, never UPSERT.
// ---------------------------------------------------------------------------
/**
 * `INSERT … ON CONFLICT DO UPDATE` (what `.upsert()` sends) reads the columns it
 * writes — every `SET col = excluded.col` is a SELECT on `col` — so Postgres
 * demands SELECT privilege on each of them and answers
 *
 *     42501  permission denied for table profiles
 *
 * for the first one the role may not read, rolling the WHOLE write back. Verified
 * against a real PostgreSQL 18 (see docs/FIX_PROFILES_PERMISSION_DENIED.md):
 *
 *     ON CONFLICT … SET name = excluded.name                  → OK   (granted)
 *     ON CONFLICT … SET name = …, email = excluded.email      → 42501
 *     plain INSERT (id, name, email, phone, preferences)      → OK
 *     plain UPDATE SET email = …, preferences = …             → OK
 *     SELECT email FROM profiles                              → 42501
 *
 * Two of our tables are deliberately in that shape, and BOTH are written by the
 * client with `.upsert(…, { onConflict: 'id' })`:
 *
 *   profiles  — migration 018 revoked table-level SELECT from anon +
 *               authenticated and granted back only the public directory columns
 *               (id, name, role, school_connect_id, avatar, standard_class,
 *               institution_id, institution_name, linked_child_ids), so a
 *               signed-in user cannot dump everybody's email / phone / bio.
 *               A profile payload always carries at least `email`, so the upsert
 *               could never work. Own-row reads go through `get_my_profile()`.
 *   questions — migration 004 did the same for the answer key
 *               (correct_option_index, explanation, formula_used, key_concept, …),
 *               with `questions_safe` as the client's read surface. A teacher's
 *               question payload always carries the answer, so ditto.
 *
 * The result was the banner production showed on every profile save:
 *
 *     ⚠️ Sync issue: profiles — permission denied for table profiles
 *     [dataService] Upsert to profiles rejected: permission denied for table profiles
 *     [prefs] Failed to sync from server: …
 *
 * …while INSERT and UPDATE privileges were perfectly fine, and so was every RLS
 * policy. A plain `UPDATE … WHERE id = …` needs only UPDATE, and a plain `INSERT`
 * only INSERT — neither reads a column — so writing the row as "update it, and
 * insert it when nothing matched" keeps migration 018/004's lockdown exactly as
 * it is and works on the database as deployed. Do NOT "fix" the banner with
 * `GRANT SELECT ON profiles TO authenticated` — that re-opens the HIGH finding
 * 018 closed (see migration 027 for why a narrower policy is not an option
 * either).
 *
 * One statement per row is not free, so the path is capped (see
 * ROW_BY_ROW_MAX_ROWS): `profiles` is always a single own row, but a whole
 * question bank is not, and 800 PATCHes per edit is worse than an honest
 * "this collection is too large to sync from the browser".
 */
// `tests` joined this list with migration 043: `ON CONFLICT DO UPDATE` reads
// every column it writes, and `tests.questions` is no longer SELECT-able by the
// client — so the whole statement would fail with 42501 even for the teacher
// who owns the paper. UPDATE-then-INSERT needs no read at all.
const UPSERT_BLOCKED_TABLES: ReadonlySet<string> = new Set(['profiles', 'questions', 'tests']);

/**
 * Tables DISCOVERED at runtime to reject `ON CONFLICT`.
 *
 * The static list above covers the two tables we know about; this covers an
 * operator who narrows a third table's SELECT the same way (or a deployment
 * whose migrations ran in a different order). Persisted with a re-probe window,
 * so a single doomed request per table per day is the whole cost, and a database
 * that later widens the grant again goes back to the efficient bulk upsert by
 * itself.
 */
const NO_UPSERT_STORAGE_KEY = 'sc_no_upsert_tables_v1';
const NO_UPSERT_REPROBE_MS = 24 * 60 * 60 * 1000;

const tablesWithoutUpsert = new Map<string, number>(
  ((): [string, number][] => {
    try {
      if (typeof localStorage === 'undefined') return [];
      const parsed = JSON.parse(localStorage.getItem(NO_UPSERT_STORAGE_KEY) || 'null');
      if (!parsed || typeof parsed !== 'object') return [];
      return Object.entries(parsed).map(([k, v]) => [k, Number(v)] as [string, number]);
    } catch {
      return [];
    }
  })()
);

function persistTablesWithoutUpsert(): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(NO_UPSERT_STORAGE_KEY, JSON.stringify(Object.fromEntries(tablesWithoutUpsert)));
  } catch {
    /* storage full/denied — the in-memory probe still covers this session */
  }
}

function markTableWithoutUpsert(table: string): void {
  tablesWithoutUpsert.set(table, Date.now());
  persistTablesWithoutUpsert();
}

/** True when this table must be written row-by-row instead of with ON CONFLICT. */
function tableBlocksUpsert(table: string): boolean {
  if (UPSERT_BLOCKED_TABLES.has(table)) return true;
  const at = tablesWithoutUpsert.get(table);
  if (!at) return false;
  if (Date.now() - at > NO_UPSERT_REPROBE_MS) {
    // Stale knowledge: forget it so one live probe re-checks the grants.
    tablesWithoutUpsert.delete(table);
    persistTablesWithoutUpsert();
    return false;
  }
  return true;
}

/** Test hook — forgets every runtime probe so each case starts clean. */
export function __resetNoUpsertProbeForTests(): void {
  tablesWithoutUpsert.clear();
  try {
    if (typeof localStorage !== 'undefined') localStorage.removeItem(NO_UPSERT_STORAGE_KEY);
  } catch {
    /* ignore */
  }
}

/** Tables currently written with UPDATE-then-INSERT. Diagnostics only. */
export function getTablesWithoutUpsert(): string[] {
  return [...tablesWithoutUpsert.keys()];
}

/**
 * Largest batch the row-by-row path will write, and how many of those requests
 * may be in flight at once.
 *
 * One statement per row is exactly right for `profiles` (always a single own
 * row). For `tests`/`questions` AppContext re-pushes the WHOLE collection on
 * every change, so this used to be capped at 50 rows and anything larger was
 * REFUSED — which meant a deployment with 83 tests or a real question bank
 * could never sync anything at all, forever ("83 rows would each need their own
 * request"). Changed-row tracking (see changedRowsOnly) now keeps the usual
 * batch tiny, so the cap only has to protect against a genuine first-time bulk
 * write: allow it, run it a few requests at a time so the browser is not
 * flooded, and only refuse something truly pathological.
 */
const ROW_BY_ROW_MAX_ROWS = 500;
const ROW_BY_ROW_CONCURRENCY = 6;

/**
 * Write one row without `ON CONFLICT`: UPDATE it, and INSERT it when nothing
 * matched. Neither statement reads a column, so neither needs SELECT privilege —
 * see UPSERT_BLOCKED_TABLES for why that matters.
 *
 * `count: 'exact'` is what tells the two cases apart. When the deployed
 * PostgREST is too old to answer with a count, the INSERT still makes the
 * outcome correct: a `23505 duplicate key` means the row was there all along,
 * so the UPDATE had already landed it.
 */
async function writeRowWithoutUpsert(
  table: string,
  row: Record<string, unknown>,
  supabase: NonNullable<ReturnType<typeof getSupabase>>,
  // DB column that identifies the row — `id` everywhere except store_content
  // (see ROW_KEY_FIELD).
  keyColumn = 'id'
): Promise<{ ok: true } | { ok: false; error: string; grant: boolean }> {
  // Nothing to write (every column was filtered out) — not an error.
  if (Object.keys(row).length === 0) return { ok: true };

  const id = row[keyColumn];
  // No key to match on → a plain INSERT is the only statement that can work.
  if (typeof id !== 'string' && typeof id !== 'number') {
    const { error } = await supabase.from(table).insert(row, { defaultToNull: false });
    if (!error) return { ok: true };
    return { ok: false, error: errorMessage(error), grant: isGrantRejection(error) };
  }

  // Never rewrite the column we match on (and `profiles.role` is trigger-locked
  // anyway — migration 016 silently restores it for non-service-role callers).
  const patch = { ...row };
  delete patch[keyColumn];

  const updated = await supabase
    .from(table)
    .update(patch, { count: 'exact' })
    .eq(keyColumn, id);

  if (updated.error) {
    return {
      ok: false,
      error: errorMessage(updated.error),
      grant: isGrantRejection(updated.error),
    };
  }
  if (typeof updated.count === 'number' && updated.count > 0) return { ok: true };

  const inserted = await supabase.from(table).insert(row, { defaultToNull: false });
  if (!inserted.error) return { ok: true };
  // The row exists (so the UPDATE above wrote it) but the server did not report
  // a count. Nothing more to do.
  if (isDuplicateKeyRejection(inserted.error)) return { ok: true };
  return {
    ok: false,
    error: errorMessage(inserted.error),
    grant: isGrantRejection(inserted.error),
  };
}

/**
 * UPDATE-then-INSERT for a whole batch, one statement per row.
 *
 * Failures are already per-row here (unlike a bulk `ON CONFLICT`, where one bad
 * row sinks everything), so the caller gets an exact `failed` list and never has
 * to bisect. A GRANT or unknown-column rejection is the exception: it will hit
 * every row identically, so we stop at once instead of firing n doomed requests.
 */
async function writeRowsWithoutUpsert(
  table: string,
  payload: Record<string, unknown>[],
  supabase: NonNullable<ReturnType<typeof getSupabase>>,
  keyColumn = 'id'
): Promise<
  | { ok: true }
  | { ok: false; error: string; rowLevel: false; failed?: { id: string; error: string }[] }
> {
  // Refuse a batch that would mean one request per row for rows and rows —
  // see ROW_BY_ROW_MAX_ROWS. Honest failure beats a silent request storm.
  if (payload.length > ROW_BY_ROW_MAX_ROWS) {
    return {
      ok: false,
      error:
        `${payload.length} rows would each need their own request ` +
        `(ON CONFLICT is refused on this table for columns the role cannot SELECT) — ` +
        `write the changed rows only. Nothing was sent.`,
      rowLevel: false,
    };
  }

  const failed: { id: string; error: string }[] = [];
  let fatal: string | null = null;
  // The first row is written ALONE as a probe. A GRANT or unknown-column
  // rejection hits every row identically, so discovering it on row 1 costs one
  // request instead of a parallel burst of doomed ones.
  let cursor = 1;

  const classify = (row: Record<string, unknown>, outcome: { error: string; grant: boolean }) => {
    if (outcome.grant) {
      fatal = outcome.error;
      return;
    }
    const missing = parseMissingColumn(outcome.error);
    if (missing !== null && payload.some((r) => Object.prototype.hasOwnProperty.call(r, missing))) {
      // Schema is behind the client — the retry loop drops the column and
      // re-sends the whole batch.
      fatal = outcome.error;
      return;
    }
    failed.push({ id: String(row[keyColumn] ?? ''), error: outcome.error });
  };

  const probe = await writeRowWithoutUpsert(table, payload[0], supabase, keyColumn);
  if (!probe.ok) classify(payload[0], probe);
  if (fatal !== null) return { ok: false, error: fatal, rowLevel: false };

  const worker = async (): Promise<void> => {
    for (;;) {
      if (fatal !== null) return;
      const index = cursor++;
      if (index >= payload.length) return;
      const row = payload[index];
      const outcome = await writeRowWithoutUpsert(table, row, supabase, keyColumn);
      if (outcome.ok) continue;
      classify(row, outcome);
      if (fatal !== null) return;
    }
  };

  await Promise.all(
    Array.from(
      { length: Math.max(0, Math.min(ROW_BY_ROW_CONCURRENCY, payload.length - 1)) },
      () => worker()
    )
  );

  if (fatal !== null) return { ok: false, error: fatal, rowLevel: false };
  if (failed.length === 0) return { ok: true };
  return { ok: false, error: failed[0].error, rowLevel: false, failed };
}

/* --------------------------------------------------------------------------
 * Changed-row tracking
 *
 * AppContext re-pushes a WHOLE collection on every change, so editing one test
 * resent all 83 — which `tests` (ON CONFLICT refused, see UPSERT_BLOCKED_TABLES)
 * can only write one request per row, so the batch was refused outright and
 * NOTHING synced. We remember the exact payload last known to be on the server
 * (every row we fetched, plus every row we wrote) and send only the rows that
 * actually differ.
 * ------------------------------------------------------------------------ */
const syncedSignatures = new Map<CollectionKey, Map<string, string>>();

function stableStringify(value: unknown): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value) ?? 'null';
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`;
  const entries = Object.entries(value as Record<string, unknown>)
    .filter(([, v]) => v !== undefined)
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${stableStringify(v)}`).join(',')}}`;
}

function rowSignature(collection: CollectionKey, row: Record<string, unknown>): string {
  try {
    return stableStringify(rowToDb(collection, row));
  } catch {
    // Unserialisable row (cycle) — treat it as always-dirty.
    return `__dirty_${Math.random()}`;
  }
}

function signatureStore(collection: CollectionKey): Map<string, string> {
  let store = syncedSignatures.get(collection);
  if (!store) {
    store = new Map();
    syncedSignatures.set(collection, store);
  }
  return store;
}

/** Remember these rows as "identical to the server copy". */
function markRowsSynced(collection: CollectionKey, rows: Record<string, unknown>[]): void {
  const keyField = rowKeyField(collection);
  const store = signatureStore(collection);
  for (const row of rows) {
    const id = String(row[keyField] ?? '');
    if (!id) continue;
    store.set(id, rowSignature(collection, row));
    // Cheap guard against unbounded growth on a huge bank.
    if (store.size > 50_000) store.clear();
  }
}

/**
 * Forget a row's remembered server copy.
 *
 * Deletes MUST do this: otherwise re-creating the same id with the same content
 * (undo, re-import of the same paper) looked "unchanged" and was never written
 * back, so the row stayed deleted on the server while the UI showed it.
 */
function forgetSyncedRow(collection: CollectionKey, rowId: string): void {
  syncedSignatures.get(collection)?.delete(rowId);
}

/** Test/diagnostic hook — forget what is believed to be on the server. */
export function __resetSyncedSignaturesForTests(): void {
  syncedSignatures.clear();
}

/** Drop rows whose payload already matches what the server last confirmed. */
function changedRowsOnly<RowType extends Record<string, unknown>>(
  collection: CollectionKey,
  rows: RowType[]
): RowType[] {
  const keyField = rowKeyField(collection);
  const store = syncedSignatures.get(collection);
  if (!store || store.size === 0) return rows;
  return rows.filter((row) => {
    const id = String(row[keyField] ?? '');
    if (!id) return true;
    const known = store.get(id);
    return known === undefined || known !== rowSignature(collection, row);
  });
}

/** Throttle for the "held rows" notice (once a minute per collection). */
const lastHoldLog = new Map<CollectionKey, number>();
function shouldLogHold(collection: CollectionKey): boolean {
  const now = Date.now();
  const at = lastHoldLog.get(collection) ?? 0;
  if (now - at < 60_000) return false;
  lastHoldLog.set(collection, now);
  return true;
}

/** One write attempt (bulk upsert, or row-by-row when ON CONFLICT is refused). */
async function writeRowsOnce<RowType extends Record<string, unknown>>(
  collection: CollectionKey,
  rows: RowType[],
  supabase: NonNullable<ReturnType<typeof getSupabase>>,
  table: string
): Promise<
  | { ok: true }
  | { ok: false; error: string; rowLevel: boolean; failed?: { id: string; error: string }[] }
> {
  const MAX_COLUMN_RETRIES = 8;
  const keyColumn = rowKeyColumn(collection);
  // One retry per unknown column, bounded so a pathological schema can never
  // loop. Each retry rewrites the payload through `rowToDb`, which now skips
  // every column the live database has told us it does not have.
  let grantRetried = false;
  for (let attempt = 0; ; attempt++) {
    const payload = rows.map((r) => rowToDb(collection, r));

    try {
      // Column-restricted tables can never take an `ON CONFLICT` from a client
      // (see UPSERT_BLOCKED_TABLES) — write them row-by-row instead.
      if (tableBlocksUpsert(table)) {
        const outcome = await writeRowsWithoutUpsert(table, payload, supabase, keyColumn);
        if (outcome.ok) return { ok: true };
        // Same "the deployed schema is behind this client" retry as below: one
        // row already told us a column does not exist, so drop it and re-send.
        const missing = parseMissingColumn(outcome.error);
        if (
          missing !== null &&
          attempt < MAX_COLUMN_RETRIES &&
          payload.some((row) => Object.prototype.hasOwnProperty.call(row, missing))
        ) {
          markColumnUnsupported(table, missing);
          logger.warn(
            `[dataService] ${table} has no column "${missing}" (migration missing?) — retrying without it.`
          );
          continue;
        }
        return { ok: false, error: outcome.error, rowLevel: false, failed: outcome.failed };
      }

      const { error } = await supabase.from(table).upsert(payload, {
        // `id` for every collection except store_content, whose PK is item_id
        // and which has no id column at all (see ROW_KEY_FIELD).
        onConflict: keyColumn,
        // DO NOTHING instead of DO UPDATE where the client is only allowed to
        // insert (see INSERT_ONLY_COLLECTIONS).
        ignoreDuplicates: INSERT_ONLY_COLLECTIONS.has(collection),
        // PostgREST fills JSON keys missing from some rows of a bulk upsert
        // with NULL; `missing=default` makes it use the column DEFAULT
        // instead. Without this, a row that legitimately omitted a
        // NOT NULL-with-default column (e.g. is_edited on a plain message)
        // sunk the ENTIRE batch with a not-null violation — the
        // "Sync issue: chat_messages" bug. Rows needing an exact value carry
        // it explicitly (see NOT_NULL_DEFAULTS).
        defaultToNull: false,
      });
      if (!error) return { ok: true };

      // supabase-js does NOT throw on a 4xx — without this check a rejected
      // batch (e.g. an unknown column) failed silently forever.
      const message = errorMessage(error);

      // The table's SELECT is revoked (column grants only), so `ON CONFLICT` is
      // refused outright. Remember that and rewrite the batch as
      // UPDATE-then-INSERT — once per table per re-probe window, so no doomed
      // request is fired on later boots.
      if (!grantRetried && isGrantRejection(error)) {
        grantRetried = true;
        markTableWithoutUpsert(table);
        logger.warn(
          `[dataService] ${table} refuses ON CONFLICT for this role ("${message}") — the ` +
            `payload writes a column this role cannot SELECT, so writing with UPDATE/INSERT instead.`
        );
        continue;
      }

      const missing = parseMissingColumn(message);
      const isOurs =
        missing !== null &&
        attempt < MAX_COLUMN_RETRIES &&
        payload.some((row) => Object.prototype.hasOwnProperty.call(row, missing));

      if (isOurs) {
        // The deployment's schema is behind this client (a migration was never
        // applied). Drop that one column and write everything else, instead of
        // losing the whole batch — this is what silently killed chat sync.
        markColumnUnsupported(table, missing as string);
        logger.warn(
          `[dataService] ${table} has no column "${missing}" (migration missing?) — retrying without it.`
        );
        continue;
      }

      return {
        ok: false,
        error: String(message || `Upsert to ${table} was rejected.`),
        rowLevel: isRowLevelRejection(error),
      };
    } catch (err) {
      // Never let a backend failure crash the UI — it's just a sync issue.
      const message = err instanceof Error ? err.message : 'Could not sync changes.';
      logger.warn(`[dataService] Upsert to ${table} failed:`, err);
      return { ok: false, error: message, rowLevel: false };
    }
  }
}

interface Isolated<RowType> {
  ok: boolean;
  error?: string;
  failed: { id: string; error: string }[];
  landed: RowType[];
}

/**
 * Send a batch; if a ROW-level rejection sinks it, split it in half and repeat
 * until the bad rows stand alone. Good rows land, and the caller learns exactly
 * which ones did not.
 *
 * Why bisect instead of "write row by row"? A chat sync writes every channel and
 * every message this account owns, so a linear scan costs one request per row on
 * EVERY send. Halving costs O(bad × log n): a poisoned row among 200 channels is
 * found in ~8 requests and the other 199 still arrive in the first one.
 *
 * Tables that cannot be upserted at all (see UPSERT_BLOCKED_TABLES) are the
 * exception: they are already written one statement per row, so they hand back a
 * finished `failed` list and skip the bisection entirely.
 */
async function upsertWithIsolation<RowType extends Record<string, unknown>>(
  collection: CollectionKey,
  rows: RowType[],
  supabase: NonNullable<ReturnType<typeof getSupabase>>,
  table: string
): Promise<Isolated<RowType>> {
  // App-side rows are camelCase, so identity lives under the camel key
  // (`itemId` for storeContent, `id` everywhere else).
  const keyField = rowKeyField(collection);
  const first = await writeRowsOnce(collection, rows, supabase, table);
  if (first.ok) return { ok: true, failed: [], landed: rows };

  // The row-by-row write path already knows exactly which rows were refused, so
  // there is nothing to bisect.
  if (first.failed && first.failed.length > 0) {
    const refused = new Set(first.failed.map((f) => f.id));
    return {
      ok: false,
      error: first.error,
      failed: first.failed,
      landed: rows.filter((row) => !refused.has(String(row[keyField] ?? ''))),
    };
  }

  const isolatable =
    first.rowLevel && rows.length > 1 && rows.length <= QUARANTINE_MAX_ROWS;
  if (!isolatable) {
    // A single row that failed on its own is already isolated by definition.
    const failed =
      first.rowLevel && rows.length === 1
        ? [{ id: String(rows[0][keyField] ?? ''), error: first.error }]
        : [];
    return { ok: false, error: first.error, failed, landed: [] };
  }

  const mid = Math.ceil(rows.length / 2);
  const left = await upsertWithIsolation(collection, rows.slice(0, mid), supabase, table);
  const right = await upsertWithIsolation(collection, rows.slice(mid), supabase, table);
  return {
    ok: false,
    error: first.error,
    failed: [...left.failed, ...right.failed],
    landed: [...left.landed, ...right.landed],
  };
}

/** Create a new own profile; do not turn a 23505 School-Connect ID collision into a successful signup. */
export async function insertNewProfileWithIdRetry<T extends { id: string; schoolConnectId: string; institutionId?: string }>(
  profile: T,
  role: ScIdRole
): Promise<T> {
  const supabase = getStorageMode() === 'supabase' ? getSupabase() : null;
  if (!supabase || !isBrowserOnline()) throw new Error('Profile could not be saved. Reconnect and try again.');

  // A fallback Google/OTP session can carry somebody else's cached JWT. Never
  // write a new profile under a different auth.uid(), even if RLS would reject it.
  const { data } = await supabase.auth.getSession();
  if (!data.session || data.session.user.id !== profile.id) {
    throw new Error('Sign in to save your profile.');
  }

  const result = await persistWithUniqueSchoolConnectId(
    profile,
    (candidate) => supabase.from('profiles').insert(
      rowToDb('currentUser', candidate as unknown as Record<string, unknown>),
      { defaultToNull: false }
    ),
    (candidate) => {
      const schoolConnectId = makeSchoolConnectId(role);
      return {
        ...candidate,
        schoolConnectId,
        institutionId: candidate.institutionId === candidate.schoolConnectId
          ? schoolConnectId : candidate.institutionId,
      };
    }
  );
  if (result.error) {
    logger.warn('[dataService] New profile insert rejected:', result.error.code);
    throw new Error('Profile could not be saved. Please sign in again to retry.');
  }
  markRowsSynced('currentUser', [result.profile as unknown as Record<string, unknown>]);
  return result.profile;
}

/**
 * Persist a batch of rows to the backend and REPORT what happened.
 *
 * Same fire-and-forget contract as `upsertCollection` (never throws, never
 * blocks the UI) but callers that must know whether the write landed — chat
 * delivery status, for one — can read the result.
 */
export async function upsertCollectionResult<RowType extends Record<string, unknown>>(
  collection: CollectionKey,
  rows: RowType[]
): Promise<UpsertResult> {
  if (rows.length === 0) return { ok: true, skipped: true };
  // Demo: keep the change in the sandbox, never in the database. Reported as a
  // completed write (not `skipped`) so the UI keeps its optimistic state.
  if (writeDemoTable(TABLE_MAP[collection], rows as Array<Record<string, unknown>>)) {
    return { ok: true };
  }
  if (getStorageMode() !== 'supabase') return { ok: true, skipped: true };
  // The local cache is already authoritative while disconnected. Report a
  // skipped write so chat keeps its pending ids, but do not start a guaranteed-
  // failing auth/PostgREST request (or paint it as a schema/sync error).
  if (!isBrowserOnline()) {
    return { ok: false, skipped: true, error: 'Offline — waiting to sync.' };
  }

  // Start the write-through acknowledgement synchronously (before any await) so
  // the UI shows 'syncing' immediately — the same contract ProfileModal relies
  // on. `complete('error')` below never crashes the UI; it just marks the write
  // as failed for the tracked collections.
  const tracked = collection === 'currentUser' || collection === 'institution';
  const keyField = rowKeyField(collection);
  const rowKey = (row: Record<string, unknown>) => String(row[keyField] ?? '');
  const pending = new Map<string, (status: 'synced' | 'error') => void>();
  if (tracked) {
    for (const row of rows) pending.set(rowKey(row), beginWrite(`${collection}:${rowKey(row)}`));
  }
  /** Resolve one row's acknowledgement exactly once. */
  const ack = (row: RowType, status: 'synced' | 'error') => {
    const done = pending.get(rowKey(row));
    if (done) {
      pending.delete(rowKey(row));
      done(status);
    }
  };
  const completeAll = (status: 'synced' | 'error') => {
    if (!tracked) return;
    rows.forEach((row) => ack(row, status));
    pending.clear();
  };

  const supabase = getSupabase();
  if (!supabase) { completeAll('error'); return { ok: false, error: 'No backend configured.' }; }

  // A write to the real backend is only valid with an authenticated Supabase
  // session. Without one (a signed-out visitor on the login page) `auth.uid()`
  // is NULL, so every RLS policy rejects the row and the console fills with
  // "new row violates row-level security policy for table …" — the demo seed
  // profile / institution / exams / classes were being pushed on every boot.
  // Skip the write; the localStorage cache already holds the data and it will
  // sync once a real session exists (e.g. after sign-in, when ensureProfile /
  // the write-through effects re-run).
  let hasSession = false;
  let authUserId: string | null = null;
  try {
    const { data } = await supabase.auth.getSession();
    hasSession = Boolean(data.session);
    authUserId = data.session?.user?.id ?? null;
  } catch {
    // Storage unavailable (private mode) or no auth handle — cannot confirm a
    // session; skip safely rather than fire a guaranteed-rejected write.
    hasSession = false;
    authUserId = null;
  }
  if (!hasSession) {
    completeAll('error');
    return { ok: false, skipped: true, error: 'Not signed in.' };
  }

  // A session EXISTS but belongs to a different account than the app profile
  // (a Google/phone/OTP fallback sign-in on a device that still holds a JWT
  // from a previous sign-in). Owner-scoped tables — RLS is strictly
  // `user_id = auth.uid()` — can NEVER accept those rows: every fire is a
  // guaranteed "new row violates row-level security policy", pinning the
  // sync-issue banner on a state the retry button cannot repair. Hold those
  // rows back pre-flight instead; the localStorage cache stays authoritative,
  // the write-through effects re-send on the next change, and the
  // session-repair loop (upgradeLocalSessionToSupabase) realigns the two
  // identities — after which the held rows sync on their own.
  let writable = rows;
  if (authUserId && OWNER_SCOPED_COLLECTIONS.has(collection)) {
    const held = rows.filter(
      (row) => typeof row.userId === 'string' && row.userId !== authUserId
    );
    if (held.length > 0) {
      // Write-through effects re-fire on every state change, so this used to
      // repeat in the console a dozen times a minute. Say it once per minute
      // per collection — the condition is the same each time.
      if (shouldLogHold(collection)) logger.warn(
        `[dataService] Holding ${held.length} ${collection} row(s) on this device: they belong to ` +
          'a different account than the active Supabase session. They sync automatically once ' +
          'the session is repaired.'
      );
      const heldSet = new Set(held);
      writable = rows.filter((row) => !heldSet.has(row)) as RowType[];
      if (writable.length === 0) {
        // Nothing in this batch can land — same contract as the 'Not signed
        // in.' skip above: not a sync ERROR (nothing was lost), so the banner
        // stays quiet.
        completeAll('error');
        return {
          ok: false,
          skipped: true,
          error: 'Account mismatch — keeping changes on this device until the session is repaired.',
        };
      }
    }
  }

  // Only send what actually changed. AppContext re-pushes entire collections on
  // every edit; without this, one test edit resent all 83 rows and the
  // row-by-row write path (tests/questions/profiles) refused the whole batch.
  const dirty = changedRowsOnly(collection, writable);
  if (dirty.length === 0) {
    completeAll('synced');
    return { ok: true, skipped: true };
  }
  writable = dirty;

  const table = TABLE_MAP[collection];
  const outcome = await upsertWithIsolation(collection, writable, supabase, table);

  if (outcome.ok) {
    clearCollectionError(table);
    markRowsSynced(collection, writable);
    completeAll('synced');
    return { ok: true };
  }
  if (outcome.landed.length) markRowsSynced(collection, outcome.landed);

  logger.warn(`[dataService] Upsert to ${table} rejected:`, outcome.error);
  recordCollectionError(table, outcome.error || `Upsert to ${table} was rejected.`);
  if (tracked) {
    const landed = new Set(outcome.landed.map((row) => rowKey(row)));
    rows.forEach((row) => ack(row, landed.has(rowKey(row)) ? 'synced' : 'error'));
  }
  return {
    ok: false,
    error: outcome.error,
    // Only report per-row failures when they were actually isolated; an empty
    // list would tell the caller "nothing failed" when the whole batch failed.
    failed: outcome.failed.length ? outcome.failed : undefined,
  };
}

/** Persist a batch of rows to the backend. Fire-and-forget, never throws to the UI. */
export async function upsertCollection<RowType extends Record<string, unknown>>(
  collection: CollectionKey,
  rows: RowType[]
): Promise<void> {
  await upsertCollectionResult(collection, rows);
}

/**
 * Look up one account by its public School-Connect ID.
 *
 * Used by the friends system (resolve `SC-STU-1234` before sending a request) and
 * by any "link by ID" flow. `profiles` is world-readable by policy (migration
 * 003 keeps SELECT open while UPDATE stays owner-only), so this is a profile card,
 * not private data: only the fields the UI shows are returned. Null in local mode,
 * where there is no directory to query.
 */
export async function findProfileBySchoolConnectId(
  schoolConnectId: string
): Promise<{ id: string; name: string; role: string; avatar: string; standardClass?: string; institutionName?: string } | null> {
  const supabase = getSupabase();
  if (getStorageMode() !== 'supabase' || !supabase) return null;
  const clean = String(schoolConnectId || '').trim().toUpperCase();
  if (!clean) return null;
  try {
    const { data, error } = await supabase
      .from('profiles')
      .select('id, name, role, avatar, standard_class, institution_name')
      .eq('school_connect_id', clean)
      .limit(1);
    if (error || !data?.length) return null;
    const row = data[0] as Record<string, unknown>;
    return {
      id: String(row.id),
      name: String(row.name || 'Student'),
      role: String(row.role || 'student'),
      avatar: String(row.avatar || ''),
      standardClass: (row.standard_class as string) || undefined,
      institutionName: (row.institution_name as string) || undefined,
    };
  } catch {
    return null;
  }
}

/**
 * Real teacher directory (Supabase mode): id + name + avatar + SC-ID rows for
 * every `role = 'teacher'` profile. Column list stays inside the migration-018
 * directory grants (subject/qualifications are NOT cross-row readable, so the
 * UI renders those as "not shared" instead of inventing them).
 */
export interface DirectoryProfile {
  id: string;
  name: string;
  avatar: string;
  schoolConnectId: string;
  standardClass?: string;
  institutionName?: string;
}

/** Search BEFORE limiting, using only the public directory column grants. */
export async function findProfileDirectory(
  role: 'teacher' | 'student', search = '', limit = 50
): Promise<DirectoryProfile[]> {
  /**
   * The demo directory is the demo school's own staff/students. Without this,
   * the SELECT below runs against the REAL profiles table while a visitor is
   * inside the demo — showing real people in a fake school.
   */
  const demoRows = readDemoTable('profiles', { role });
  if (demoRows !== null) {
    const term = search.trim().toLowerCase();
    return demoRows
      .map((row) => ({
        id: String(row.id),
        name: String(row.name || 'Member'),
        avatar: String(row.avatar || ''),
        schoolConnectId: String(row.school_connect_id || ''),
        standardClass: (row.standard_class as string) || undefined,
        institutionName: (row.institution_name as string) || undefined,
      }))
      .filter((row) => row.schoolConnectId)
      .filter(
        (row) =>
          !term ||
          row.name.toLowerCase().includes(term) ||
          row.schoolConnectId.toLowerCase().includes(term) ||
          (row.institutionName || '').toLowerCase().includes(term)
      )
      .sort((a, b) => a.name.localeCompare(b.name))
      .slice(0, Math.max(1, Math.min(limit, 100)));
  }
  const supabase = getSupabase();
  if (getStorageMode() !== 'supabase' || !supabase) return [];
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  try {
    let query = supabase.from('profiles')
      .select('id, name, avatar, school_connect_id, standard_class, institution_name')
      .eq('role', role);
    // PostgREST OR syntax is not a SQL parameter: discard its punctuation and
    // wildcard operators rather than interpolating arbitrary filter syntax.
    const term = search.trim().replace(/[^\p{L}\p{N} @-]/gu, '').slice(0, 80);
    if (term) query = query.or(`name.ilike.%${term}%,school_connect_id.ilike.%${term}%,institution_name.ilike.%${term}%`);
    const { data, error } = await query.order('name', { ascending: true })
      .limit(Math.max(1, Math.min(limit, 100))).abortSignal(controller.signal);
    if (error) throw new Error(error.message);
    return ((data || []) as Record<string, unknown>[])
      .filter((row) => row.id && row.school_connect_id)
      .map((row) => ({
        id: String(row.id), name: String(row.name || 'Member'),
        avatar: String(row.avatar || ''), schoolConnectId: String(row.school_connect_id),
        standardClass: (row.standard_class as string) || undefined,
        institutionName: (row.institution_name as string) || undefined,
      }));
  } finally {
    clearTimeout(timeout);
  }
}

export async function findTeacherDirectory(limit = 50, search = ''): Promise<DirectoryProfile[]> {
  return findProfileDirectory('teacher', search, limit);
}

/**
 * Fetch a collection from the backend (returns [] in demo mode).
 *
 * `filter` is an optional map of `{ column: value }` equality filters. The
 * keys are DB (snake_case) column names — e.g. `{ institution_id: '…' }` —
 * which is exactly what `getScopedQueryFilter()` produces.
 */
/**
 * M16 — last fetch/upsert failure per table (message + timestamp). Reads return
 * [] on failure by design (offline-first UI), so WITHOUT this record a backend
 * outage was indistinguishable from "no data". AppContext surfaces these in a
 * sync banner instead of showing fake-empty screens.
 *
 * ── Why this is an event source, not just a map ────────────────────────────
 * A recorded error used to be copied into React state at three hand-picked
 * moments in AppContext (boot hydration, the chat pump, the attempt refresh).
 * Errors raised anywhere else — the study layer (flashcards / friends / forum),
 * the institution audit panel, a background write-through — were therefore
 * invisible until one of those moments happened to run, and a successful read
 * that cleared the map did not clear the banner. The result was a banner pinned
 * to a table the Retry button never re-read: "bar bar aa raha hai".
 *
 * Now record/clear publishes a new snapshot to every subscriber, so whatever
 * code fails and whatever code later succeeds, the banner follows it in real
 * time. `getCollectionErrors()` returns that same frozen snapshot (a stable
 * reference until something actually changes), which also stops the old
 * `{ ...getCollectionErrors() }` copies from re-rendering the whole app on
 * every chat poll.
 */
export type CollectionSyncError = { message: string; at: number };

/**
 * How long one recorded failure may keep the banner up WITHOUT being repeated.
 *
 * Connectivity failures are never recorded (see `recordCollectionError`), so an
 * entry here is a schema/RLS/permission problem. Those are retried in the
 * background by AppContext; if no retry reproduces the failure for ten minutes,
 * the entry is stale and is dropped instead of haunting the session forever.
 * A still-broken collection re-records on every failed retry, so its honest
 * banner stays.
 */
export const SYNC_ERROR_MAX_AGE_MS = 10 * 60_000;

const collectionErrors = new Map<string, CollectionSyncError>();
const collectionErrorListeners = new Set<() => void>();
let collectionErrorSnapshot: Record<string, CollectionSyncError> = {};

/** Publish the current map to every listener (React included). */
function publishCollectionErrors(): void {
  collectionErrorSnapshot = Object.fromEntries(collectionErrors.entries());
  for (const listener of collectionErrorListeners) {
    try {
      listener();
    } catch (err) {
      // One broken subscriber must never stop the others from hearing about a
      // failure — otherwise a single bad component hides every later error.
      logger.warn('[dataService] sync-error listener failed:', err);
    }
  }
}

/**
 * Subscribe to collection-error changes. The callback receives no payload: read
 * `getCollectionErrors()` for the latest snapshot. Returns an unsubscribe fn.
 */
export function subscribeToCollectionErrors(listener: () => void): () => void {
  collectionErrorListeners.add(listener);
  return () => { collectionErrorListeners.delete(listener); };
}

/** Drop entries nobody has repeated for `SYNC_ERROR_MAX_AGE_MS`. */
function pruneStaleCollectionErrors(now: number = Date.now()): void {
  let changed = false;
  for (const [table, entry] of collectionErrors) {
    if (now - entry.at > SYNC_ERROR_MAX_AGE_MS) {
      collectionErrors.delete(table);
      changed = true;
    }
  }
  if (changed) publishCollectionErrors();
}

export function getCollectionError(table: string): CollectionSyncError | null {
  pruneStaleCollectionErrors();
  return collectionErrorSnapshot[table] || null;
}
export function getCollectionErrors(): Record<string, CollectionSyncError> {
  pruneStaleCollectionErrors();
  return collectionErrorSnapshot;
}

function recordCollectionError(table: string, message: string): void {
  const text = String(message || 'Unknown error').slice(0, 300);

  /**
   * A dropped connection is not a data problem.
   *
   * `fetch()` failures ("Failed to fetch", "NetworkError", an 8s AbortError),
   * capital-portal timeouts and the browser's own offline state all landed in
   * this map and stayed there until that exact table happened to be read again
   * successfully. That is what produced the permanent "Sync issue: some of your
   * data — it could not be reached just now" notice: every boot or tab focus
   * repeated the failing read, so Retry could never end the cycle.
   *
   * Connectivity already has a dedicated, self-clearing surface
   * (`OfflineIndicator`) and AppContext retries hydration on `online`/focus.
   * Schema, RLS and permission errors still reach the banner — Retry or a
   * migration can actually fix those.
   */
  if (isNetworkFailure(text) || /abort/i.test(text)) {
    // If an earlier, real schema error for this table is on screen, a network
    // blip must not clear it — and it must not refresh its timestamp either.
    return;
  }

  const previous = collectionErrors.get(table);
  const now = Date.now();
  if (previous && previous.message === text) {
    // Same failure again. Refresh the age (the collection is still broken) but
    // do not wake every subscriber — background retries repeat every minute.
    if (now - previous.at < 30_000) return;
    collectionErrors.set(table, { message: text, at: now });
    return;
  }
  collectionErrors.set(table, { message: text, at: now });
  publishCollectionErrors();
}

function clearCollectionError(table: string): void {
  if (collectionErrors.delete(table)) publishCollectionErrors();
}
/** Clear ALL tracked collection errors (used by the retry button). */
export function clearAllCollectionErrors(): void {
  collectionErrors.clear();
  truncatedCollections.clear();
  // The retry button must mean "send everything again": a row that the server
  // never actually stored (a write the user is retrying) must not be skipped
  // because an earlier attempt optimistically remembered it.
  syncedSignatures.clear();
  publishCollectionErrors();
}

const FETCH_PAGE_SIZE = 1000;
const FETCH_MAX_PAGES = 5; // 5000 rows; beyond that the caller must filter

/**
 * Collections whose last read hit the page bound.
 *
 * This used to be reported through `collectionErrors`, but the record was wiped
 * by the `clearCollectionError()` at the end of the very same read — so a
 * truncated question bank looked like a complete one and the PYQ explorer never
 * knew it had to re-read scoped. Truncation is tracked on its own now.
 */
const truncatedCollections = new Set<string>();

/** True when the last read of this collection was cut off by the page bound. */
export function isCollectionTruncated(collection: CollectionKey): boolean {
  return truncatedCollections.has(TABLE_MAP[collection]);
}

export async function fetchCollection<RowType>(
  collection: CollectionKey,
  filter?: Record<string, unknown>,
  signal?: AbortSignal,
  /**
   * Page bound override for narrow, known-large reads (e.g. one subject of the
   * 15k-question JEE Main PYQ bank). The 5,000-row default stays for everything
   * else so a broad query can still never pull the whole database.
   */
  maxPages: number = FETCH_MAX_PAGES
): Promise<RowType[]> {
  const table = TABLE_MAP[collection];

  /**
   * THE DEMO NEVER TOUCHES THE DATABASE.
   *
   * A loaded demo answers from `demoLocalStore` — the same rows the seeder used
   * to write, built in ~13 ms by a pure function. That is what finally ended the
   * four different ways seeding failed: a missing table, a CHECK on
   * `institute_designation`, the serverless deadline, and
   * `profiles_school_connect_id_format` rejecting the demo's own SC codes.
   *
   * The filter semantics match the `eq` loop below, so a caller cannot tell the
   * difference. `null` means "no demo is loaded", not "empty table".
   */
  const demoRows = readDemoTable(table, filter as Record<string, unknown> | undefined);
  if (demoRows !== null) {
    /**
     * Same shape as a real read. The demo stores rows exactly like Postgres
     * (snake_case), so returning them unmapped handed every screen
     * `duration_minutes` where it reads `durationMinutes` — the crash behind
     * "Something went wrong" on each demo lens. `dbToRow` is the same mapper
     * the Supabase path ends with, so a demo screen and a real screen see
     * identical objects.
     */
    return demoRows.map((row) => dbToRow<RowType>(row));
  }

  // An offline read is a cache hit, not a backend/schema failure. AppContext
  // re-runs hydration on the browser's next online event.
  if (getStorageMode() !== 'supabase' || !isBrowserOnline()) return [];
  const supabase = getSupabase();
  if (!supabase) return [];
  // Use a read-only view when available (migration 004 restricted table-level
  // SELECT on `questions`; the `questions_safe` view exposes only safe columns).
  const readSource = READ_VIEW_MAP[collection] || table;

  // Soft-deleted rows must never surface in the normal UI — but ONLY when the
  // thing we actually read from exposes `deleted_at`. Views can be narrower than
  // their table (see readSourcesWithoutDeletedAt).
  let wantSoftDeleteFilter =
    SOFT_DELETE_TABLES.has(table) && !readSourceLacksDeletedAt(readSource);

  try {
    // M11: the old `.limit(1000)` silently dropped every row past the first
    // thousand. Page through instead (bounded), and say so loudly when the
    // bound still truncates.
    const out: Record<string, unknown>[] = [];

    // Range paging without ORDER BY is undefined: PostgREST hands back whatever
    // order the planner produced, so page 2 could repeat page 1's rows and the
    // newest rows could be missing altogether. Ordering by the primary key makes
    // the pages a stable partition of the table — this is why freshly uploaded
    // PYQs showed in the admin panel (narrow, filtered reads) but never in the
    // student PYQ explorer (a broad, paged read).
    const orderColumn = rowKeyColumn(collection);
    let useOrder = true;

    const runPage = (page: number, includeSoftDeleteFilter: boolean) => {
      let query = supabase
        .from(readSource)
        .select('*');
      if (useOrder) {
        query = query.order(orderColumn, { ascending: true });
      }
      query = query.range(page * FETCH_PAGE_SIZE, (page + 1) * FETCH_PAGE_SIZE - 1);

      if (includeSoftDeleteFilter) {
        query = query.is('deleted_at', null);
      }

      if (filter) {
        for (const [column, value] of Object.entries(filter)) {
          if (value !== undefined) {
            query = query.eq(column, value);
          }
        }
      }

      return signal ? query.abortSignal(signal) : query;
    };

    for (let page = 0; page < maxPages; page++) {
      let { data, error } = await runPage(page, wantSoftDeleteFilter);

      // The read source has no `deleted_at` column (a view created before
      // migration 019). Retry once without the filter so the app still gets its
      // rows, then stop asking for that column on every later request.
      if (error && wantSoftDeleteFilter && isMissingColumnError(error.message, 'deleted_at')) {
        markReadSourceWithoutDeletedAt(readSource);
        wantSoftDeleteFilter = false;
        if (import.meta.env.DEV) {
          logger.warn(
            `[dataService] ${readSource} has no deleted_at column — refetching ${table} without the soft-delete filter. ` +
              `Apply supabase/migrations/019_questions_safe_deleted_at.sql so soft-deleted rows are hidden again.`
          );
        }
        ({ data, error } = await runPage(page, false));
      }

      if (error && useOrder && isMissingColumnError(error.message, orderColumn)) {
        // Read source me order column hi nahi (koi future id-less source) —
        // bina order ke retry, taaki poora fetch fail na ho.
        useOrder = false;
        ({ data, error } = await runPage(page, wantSoftDeleteFilter));
      }

      if (error) {
        // A caller-cancelled read (effect cleanup, lazy view closed, 8s deadline)
        // is not a sync failure — the request was deliberately stopped.
        if (signal?.aborted) return [];
        recordCollectionError(table, error.message);
        logger.warn(`[dataService] Fetch from ${table} failed:`, error.message);
        return [];
      }
      const rows = (data as Record<string, unknown>[]) || [];
      out.push(...rows);
      if (rows.length < FETCH_PAGE_SIZE) {
        // A complete, unfiltered read is the only thing that can prove the
        // collection is NOT truncated (a scoped read only covers its slice).
        if (!filter) truncatedCollections.delete(table);
        break;
      }
      if (page === maxPages - 1) {
        truncatedCollections.add(table);
        logger.warn(`[dataService] ${table}: hit the ${maxPages * FETCH_PAGE_SIZE}-row fetch cap; results truncated.`);
      }
    }
    clearCollectionError(table);
    const mapped = out.map((r) => dbToRow<RowType>(r));
    // Rows that just came off the server are, by definition, in sync — seed the
    // changed-row tracker with them so the first write-through after boot sends
    // only genuinely new/edited rows. A narrowed read view (questions_safe,
    // tests_readable) hides columns, so a local row carrying one of them simply
    // reads as "changed" and is written — the tracker can only ever cause an
    // extra write, never a lost one.
    markRowsSynced(collection, mapped as unknown as Record<string, unknown>[]);
    return mapped;
  } catch (err) {
    // `AbortError` is the caller's own signal (unmount / dependency change /
    // timeout), not evidence that the data is out of sync.
    if (signal?.aborted || (err as { name?: string })?.name === 'AbortError') {
      logger.warn(`[dataService] Fetch from ${table} was cancelled.`);
      return [];
    }
    recordCollectionError(table, (err as Error)?.message || String(err));
    logger.warn(`[dataService] Fetch from ${table} threw:`, err);
    return [];
  }
}

/**
 * Fetch the question bank safely — never throws, never returns `undefined`,
 * and never leaks the raw answer-key columns (a future `questions_safe` view /
 * column-grant can sit behind this without touching callers).
 */
/**
 * M12 — fetch only ONE test's questions (test-scoped flows should use this
 * instead of depending on the boot-time catalog download).
 */
export async function fetchQuestionsByTest(testId: string): Promise<Question[]> {
  try {
    const clean = String(testId || '').trim();
    if (!clean) return [];
    const rows = await fetchCollection<Question>('questions', { test_id: clean });
    return Array.isArray(rows) ? rows.filter((q) => q && q.id && q.questionText) : [];
  } catch (err) {
    logger.warn('[dataService] fetchQuestionsByTest failed:', err);
    return [];
  }
}

/**
 * Full (answer-free) rows for a known set of question ids, straight from
 * `questions_safe`. This is the on-demand half of the "stub bank" design: the
 * app boots with a compact id/chapter/year feed (see `fetchPyqBankStubs`) and
 * only pulls question text + options for the chapter / paper / bookmark list
 * the student actually opens. Chunked to keep each URL comfortably short.
 */
export async function fetchQuestionsByIds(ids: readonly string[]): Promise<Question[]> {
  const supabase = getSupabase();
  const clean = [...new Set(ids.map((id) => String(id || '').trim()).filter(Boolean))];
  if (!supabase || clean.length === 0) return [];
  const readSource = READ_VIEW_MAP.questions || 'questions';
  const CHUNK = 150;
  const out: Question[] = [];
  let fetchFailed = false;
  const chunks: string[][] = [];
  for (let i = 0; i < clean.length; i += CHUNK) chunks.push(clean.slice(i, i + CHUNK));
  // A few chunks in flight at once: fast for a 90-question paper, polite for a
  // 1,000-question drill.
  const CONCURRENCY = 4;
  for (let i = 0; i < chunks.length; i += CONCURRENCY) {
    const batch = chunks.slice(i, i + CONCURRENCY);
    const results = await Promise.all(
      batch.map(async (chunk) => {
        try {
          let query = supabase.from(readSource).select('*').in('id', chunk);
          if (!readSourceLacksDeletedAt(readSource)) query = query.is('deleted_at', null);
          let { data, error } = await query;
          if (error && isMissingColumnError(error.message, 'deleted_at')) {
            markReadSourceWithoutDeletedAt(readSource);
            ({ data, error } = await supabase.from(readSource).select('*').in('id', chunk));
          }
          if (error) {
            logger.warn('[dataService] fetchQuestionsByIds failed:', error.message);
            // The chapter/paper views silently kept stub rows before; now the
            // honest banner can say the question bank could not be reached.
            recordCollectionError('questions', error.message);
            fetchFailed = true;
            return [] as Question[];
          }
          return ((data as Record<string, unknown>[]) || []).map((r) => dbToRow<Question>(r));
        } catch (err) {
          logger.warn('[dataService] fetchQuestionsByIds threw:', err);
          recordCollectionError('questions', (err as Error)?.message || String(err));
          fetchFailed = true;
          return [] as Question[];
        }
      }),
    );
    for (const rows of results) out.push(...rows.filter((q) => q && q.id && q.questionText));
  }
  if (!fetchFailed) clearCollectionError('questions');
  return out;
}

/** One row of the compact PYQ bank feed (`pyq_bank_stubs` RPC). */
export type PyqStubTuple = [
  id: string,
  subject: string | null,
  chapter: string | null,
  topic: string | null,
  year: number | null,
  shiftOrSet: string | null,
  questionType: string | null,
  difficulty: string | null,
  examType: string | null,
];

export interface PyqBankStubsResult {
  version: string;
  /** `null` when the server confirmed `knownVersion` is still current. */
  rows: PyqStubTuple[] | null;
  unchanged: boolean;
}

/**
 * The compact bank feed for one exam (or every exam when `exam` is omitted /
 * 'All'): ~100 bytes a question instead of ~900, no question text, no answers.
 * Pass the version you already hold and the server answers with ~100 bytes
 * when nothing changed. Returns `null` when the RPC is missing (deploy behind
 * migration 20261007090000) so the caller can fall back to the paged read.
 */
export async function fetchPyqBankStubs(exam?: string, knownVersion?: string | null): Promise<PyqBankStubsResult | null> {
  const supabase = getSupabase();
  if (!supabase) return null;
  try {
    const { data, error } = await supabase.rpc('pyq_bank_stubs', {
      p_exam: exam && exam !== 'All' ? exam : null,
      p_known_version: knownVersion || null,
    });
    if (error) {
      if (/does not exist|could not find|404|schema cache/i.test(error.message || '')) {
        if (import.meta.env.DEV) logger.warn('[dataService] pyq_bank_stubs RPC missing — apply migration 20261007090000.');
        return null;
      }
      logger.warn('[dataService] pyq_bank_stubs failed:', error.message);
      return null;
    }
    const payload = (typeof data === 'string' ? JSON.parse(data) : data) as Partial<PyqBankStubsResult> | null;
    if (!payload || typeof payload.version !== 'string') return null;
    return {
      version: payload.version,
      rows: Array.isArray(payload.rows) ? (payload.rows as PyqStubTuple[]) : null,
      unchanged: Boolean(payload.unchanged),
    };
  } catch (err) {
    logger.warn('[dataService] pyq_bank_stubs threw:', err);
    return null;
  }
}

export async function fetchQuestionsSafe(examType?: string, subject?: string): Promise<Question[]> {
  try {
    // At the 5,000-row global bank cap, the PYQ explorer repeats this safe read
    // scoped to one exam (and, for JEE Main's ~15k ExamGOAL PYQs, to one
    // exam + subject) so older papers are not silently lost. Scoped reads get a
    // higher page bound: a single JEE subject alone is ~5,100 questions.
    const filter: Record<string, unknown> | undefined = examType
      ? { exam_type: examType, ...(subject ? { subject } : {}) }
      : undefined;
    const rows = await fetchCollection<Question>('questions', filter, undefined, filter ? 10 : undefined);
    return Array.isArray(rows) ? rows.filter((q) => q && q.id && q.questionText) : [];
  } catch (err) {
    logger.warn('[dataService] fetchQuestionsSafe failed:', err);
    return [];
  }
}

/**
 * Append an entry to the admin audit log (migration 008). Fire-and-forget:
 * an audit-write failure must never break the user action that caused it.
 */
export async function logAdminAction(
  action: string,
  targetTable: string,
  targetId: string,
  before?: unknown,
  after?: unknown,
  actorId?: string,
  actorRole?: UserRole
): Promise<void> {
  const entry = {
    id: `audit_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    actor_id: actorId || 'anon',
    actor_role: actorRole || 'student',
    action,
    target_table: targetTable,
    target_id: targetId,
    before_data: before === undefined ? null : before,
    after_data: after === undefined ? null : after,
  };
  // Demo: the trail is part of the school, and the school is in this browser.
  if (writeDemoTable('audit_logs', [entry])) return;
  if (getStorageMode() !== 'supabase') return;
  const supabase = getSupabase();
  if (!supabase) return;

  try {
    await supabase.from('audit_logs').insert(entry);
  } catch (err) {
    logger.warn('[dataService] Audit write failed:', err);
  }
}

/** True when the given collection's table supports soft delete (`deleted_at`). */
export function supportsSoftDelete(collection: CollectionKey): boolean {
  return SOFT_DELETE_TABLES.has(TABLE_MAP[collection]);
}

/**
 * Hard-delete a single row by id.
 *
 * `softDeleteRow` only works on tables carrying a `deleted_at` column, and the six
 * study tables (migration 014) do not have one. Without this, deleting a flashcard,
 * mind map, session, group or thread edited only the local copy — the row was still
 * in Postgres and reappeared on the next load. Row-level security (owner-only
 * DELETE, or either-participant for friendships) keeps it from touching other
 * accounts' data.
 */
export async function deleteRow(collection: CollectionKey, rowId: string): Promise<void> {
  if (!rowId) return;
  // A demo row lives in this browser: deleting it from Postgres would match
  // nothing and silently leave the row on screen.
  if (deleteDemoRow(TABLE_MAP[collection], rowId)) return;
  if (getStorageMode() !== 'supabase') return;
  const supabase = getSupabase();
  if (!supabase) return;

  const table = TABLE_MAP[collection];
  forgetSyncedRow(collection, rowId);
  try {
    await supabase.from(table).delete().eq(rowKeyColumn(collection), rowId);
  } catch (err) {
    logger.warn(`[dataService] Delete from ${table} failed:`, err);
  }
}

/**
 * `deleteRow`, but it REPORTS the outcome.
 *
 * The fire-and-forget version is right for background cleanup; it is wrong for
 * a destructive button, where "nothing happened" and "deleted" must not look
 * the same to the admin who pressed it. Local mode reports success (the
 * localStorage cache is the store there) and a skipped offline delete is
 * reported as skipped rather than silently swallowing the row.
 */
export async function deleteRowResult(
  collection: CollectionKey,
  rowId: string
): Promise<{ ok: boolean; skipped?: boolean; error?: string }> {
  if (!rowId) return { ok: true, skipped: true };
  if (deleteDemoRow(TABLE_MAP[collection], rowId)) return { ok: true };
  if (getStorageMode() !== 'supabase') return { ok: true, skipped: true };
  if (!isBrowserOnline()) return { ok: false, skipped: true, error: 'Offline — the delete did not run. Retry once you are back online.' };
  const supabase = getSupabase();
  if (!supabase) return { ok: true, skipped: true };
  const table = TABLE_MAP[collection];
  forgetSyncedRow(collection, rowId);
  try {
    const { error } = await supabase.from(table).delete().eq(rowKeyColumn(collection), rowId);
    if (error) return { ok: false, error: error.message };
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}

/**
 * Best-effort client-side wipe of every row one account owns in a table
 * (`DELETE … WHERE <ownerColumn> = <userId>`).
 *
 * This is the account-deletion FALLBACK for Supabase mode when the server wipe
 * endpoint (DELETE /api/auth/account) is unreachable: owner-only RLS DELETE
 * policies still let the account remove its own attempts, goals, bookmarks,
 * profile row and authored content. The server wipe stays the primary path —
 * it also removes the auth user itself, which no client call ever can.
 * Never throws: a failed table is reported to the console and skipped.
 */
export async function deleteOwnedRows(
  collection: CollectionKey,
  ownerColumn: string,
  userId: string
): Promise<void> {
  if (getStorageMode() !== 'supabase' || !userId) return;
  const supabase = getSupabase();
  if (!supabase) return;

  const table = TABLE_MAP[collection];
  // Which rows these were is not known here — drop the whole collection's
  // memory so nothing can be mistaken for "already on the server".
  syncedSignatures.delete(collection);
  try {
    const { error } = await supabase.from(table).delete().eq(ownerColumn, userId);
    if (error) {
      logger.warn(`[dataService] Owned-row delete on ${table} failed:`, error.message);
    }
  } catch (err) {
    logger.warn(`[dataService] Owned-row delete on ${table} threw:`, err);
  }
}

/** Soft-delete a row: set `deleted_at = now()` instead of a destructive DELETE. */
export async function softDeleteRow(collection: CollectionKey, rowId: string): Promise<void> {
  if (getStorageMode() !== 'supabase') return;
  const supabase = getSupabase();
  if (!supabase) return;

  const table = TABLE_MAP[collection];
  if (!SOFT_DELETE_TABLES.has(table)) return;
  forgetSyncedRow(collection, rowId);

  try {
    await supabase
      .from(table)
      .update({ deleted_at: new Date().toISOString() })
      .eq(rowKeyColumn(collection), rowId);
  } catch (err) {
    logger.warn(`[dataService] Soft delete on ${table} failed:`, err);
  }
}

// ---------------------------------------------------------------------------
// Cross-device chat reads.
//
// These make the chat_channels / chat_messages tables the durable source of
// truth. RLS already scopes every read to channels the caller is a participant
// of (or moderates), so no client-side filter is needed — a request only ever
// returns conversations this account belongs to. All return camelCase rows via
// the same mapping the rest of the app uses.
// ---------------------------------------------------------------------------

/**
 * Chat has both an open-thread poll and a channel-list poll. When the network
 * disappears, letting both loops hit PostgREST on every tick creates an error
 * storm without increasing the chance of recovery. An exponential circuit
 * breaker keeps cached chat usable and retries automatically (5s → 10s → … →
 * 5min). A real browser `online` transition resets it on the next attempted read.
 */
const CHAT_READ_TIMEOUT_MS = 10_000;
const CHAT_READ_BACKOFF_BASE_MS = 5_000;
const CHAT_READ_BACKOFF_MAX_MS = 5 * 60_000;
const CHAT_READ_WARNING_INTERVAL_MS = 60_000;
let chatReadFailures = 0;
let chatReadRetryAt = 0;
let chatReadLastWarnAt = 0;
let chatReadLastObservedOnline = true;
const chatReadWarningByOperation = new Map<string, { message: string; at: number }>();

function canAttemptChatRead(): boolean {
  const online = isBrowserOnline();
  if (!online) {
    chatReadLastObservedOnline = false;
    return false;
  }
  if (!chatReadLastObservedOnline) {
    // A browser-confirmed reconnect deserves an immediate attempt, regardless
    // of the old outage's remaining backoff.
    chatReadFailures = 0;
    chatReadRetryAt = 0;
  }
  chatReadLastObservedOnline = true;
  return Date.now() >= chatReadRetryAt;
}

function chatReadSucceeded(): void {
  chatReadFailures = 0;
  chatReadRetryAt = 0;
}

function chatReadFailed(operation: string, error: unknown): void {
  const message = errorMessage(error) || String(error || 'Unknown error');
  const now = Date.now();

  if (isNetworkFailure(error)) {
    chatReadFailures += 1;
    const delay = Math.min(
      CHAT_READ_BACKOFF_MAX_MS,
      CHAT_READ_BACKOFF_BASE_MS * 2 ** Math.max(0, chatReadFailures - 1)
    );
    chatReadRetryAt = now + delay;

    // `offline` is already visible in OfflineIndicator. Do not turn a normal
    // connectivity loss into a wall of scary console errors.
    if (!isBrowserOnline()) return;
    if (now - chatReadLastWarnAt < CHAT_READ_WARNING_INTERVAL_MS) return;
    chatReadLastWarnAt = now;
    logger.warn(
      `[dataService] Chat backend is temporarily unreachable; using cached conversations and retrying with backoff: ${message}`
    );
    return;
  }

  // Schema/RLS errors are actionable and must remain visible, but the same
  // poll must not print the identical line every 5–20 seconds forever.
  const previous = chatReadWarningByOperation.get(operation);
  if (previous?.message === message && now - previous.at < CHAT_READ_WARNING_INTERVAL_MS) return;
  chatReadWarningByOperation.set(operation, { message, at: now });
  logger.warn(`[dataService] ${operation} failed:`, message);
}

/** Test hook: each transport test starts with a closed circuit. */
export function __resetChatReadNetworkStateForTests(): void {
  chatReadFailures = 0;
  chatReadRetryAt = 0;
  chatReadLastWarnAt = 0;
  chatReadLastObservedOnline = true;
  chatReadWarningByOperation.clear();
}

function chatReadAbort(): { controller: AbortController | null; clear: () => void } {
  if (typeof AbortController === 'undefined') return { controller: null, clear: () => {} };
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), CHAT_READ_TIMEOUT_MS);
  return { controller, clear: () => clearTimeout(timer) };
}

// List hydration needs display fields, relationship metadata, and membership for
// the fail-closed client scope check. Skip unused DB columns rather than reading
// every column of up to 500 channels on each fallback poll.
const CHAT_CHANNEL_LIST_COLUMNS = [
  'id', 'type', 'title', 'subtitle', 'subject', 'teacher_name', 'teacher_id',
  'linked_group_id', 'linked_teacher_channel_id', 'standard_class', 'class_id',
  'student_name', 'student_id', 'parent_name', 'parent_id', 'moderator_id',
  'moderator_name', 'peer_school_connect_id', 'participant_ids',
  'participant_school_connect_ids', 'avatar', 'last_message', 'last_message_time',
  'unread_count', 'is_doubt_channel', 'is_resolved', 'is_pinned', 'last_read_at',
  'institution_id',
].join(',');

/** The signed-in account's channels (newest activity first). Empty in local mode. */
export async function fetchMyChannels(): Promise<ChatChannel[]> {
  // Demo: the school's channels live in this browser (see demoLocalStore).
  const demoChannels = readDemoTable('chat_channels');
  if (demoChannels) {
    return demoChannels
      .map((row) => dbToRow<ChatChannel>(row))
      .map((c) => ({ ...c, lastMessageTime: toDisplayClock(c.lastMessageTime) }))
      .sort((a, b) => String(b.lastMessageTime || '').localeCompare(String(a.lastMessageTime || '')));
  }
  if (getStorageMode() !== 'supabase' || !canAttemptChatRead()) return [];
  const supabase = getSupabase();
  if (!supabase) return [];
  const abort = chatReadAbort();
  try {
    let query = supabase
      .from('chat_channels')
      .select(CHAT_CHANNEL_LIST_COLUMNS)
      .order('last_message_time', { ascending: false, nullsFirst: false })
      .limit(500);
    if (abort.controller) query = query.abortSignal(abort.controller.signal);
    const { data, error } = await query;
    if (error) {
      chatReadFailed('fetchMyChannels', error);
      return [];
    }
    chatReadSucceeded();
    // Supabase's type parser cannot infer the columns of a joined string.
    return ((data || []) as unknown as Record<string, unknown>[])
      .map((r) => dbToRow<ChatChannel>(r))
      .map((c) => ({ ...c, lastMessageTime: toDisplayClock(c.lastMessageTime) }));
  } catch (err) {
    chatReadFailed('fetchMyChannels', err);
    return [];
  } finally {
    abort.clear();
  }
}

/**
 * Format a backend timestamp into the same "10:34 AM" clock string the local
 * messages use. Timestamps are stored timestamptz in Postgres but displayed as
 * a short clock string, so anything we read back is normalised before it ever
 * reaches the UI (raw ISO would otherwise render as-is in the bubbles).
 */
function toDisplayClock(value: unknown): string {
  if (!value) return '';
  const d = new Date(value as string);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

/** Fetch one channel by id (RLS returns null unless the caller is a member). */
export async function fetchChannelById(channelId: string): Promise<ChatChannel | null> {
  const demoChannel = readDemoTable('chat_channels', { id: channelId });
  if (demoChannel) {
    if (!demoChannel.length) return null;
    const c = dbToRow<ChatChannel>(demoChannel[0]);
    return { ...c, lastMessageTime: toDisplayClock(c.lastMessageTime) };
  }
  if (getStorageMode() !== 'supabase' || !channelId || !canAttemptChatRead()) return null;
  const supabase = getSupabase();
  if (!supabase) return null;
  const abort = chatReadAbort();
  try {
    let query = supabase
      .from('chat_channels')
      .select('*')
      .eq('id', channelId);
    if (abort.controller) query = query.abortSignal(abort.controller.signal);
    const { data, error } = await query.maybeSingle();
    if (error) {
      chatReadFailed('fetchChannelById', error);
      return null;
    }
    chatReadSucceeded();
    if (!data) return null;
    const c = dbToRow<ChatChannel>(data as Record<string, unknown>);
    return { ...c, lastMessageTime: toDisplayClock(c.lastMessageTime) };
  } catch (err) {
    chatReadFailed('fetchChannelById', err);
    return null;
  } finally {
    abort.clear();
  }
}

/**
 * Recent messages for one channel (oldest-first, up to `limit`). RLS scopes to
 * members. Local mode (no backend) returns [] — components fall back to state.
 */
export async function fetchRecentChannelMessages(
  channelId: string,
  limit = 200
): Promise<ChatMessage[]> {
  const demoMessages = readDemoTable('chat_messages', { channel_id: channelId });
  if (demoMessages) {
    return demoMessages
      .map((row) => dbToRow<ChatMessage>(row))
      .map((m) => ({ ...m, timestamp: toDisplayClock(m.timestamp) }))
      .slice(-limit);
  }
  if (getStorageMode() !== 'supabase' || !channelId || !canAttemptChatRead()) return [];
  const supabase = getSupabase();
  if (!supabase) return [];
  const abort = chatReadAbort();
  try {
    // NEWEST `limit` messages, returned in chronological order.
    //
    // This used to ask for `ascending: true` + `.limit(200)` — i.e. the FIRST
    // 200 messages of the conversation. In a channel longer than that, the load
    // on open and the background catch-up poll both returned the same oldest
    // window forever, so anything a student missed while the tab was closed
    // never appeared (the transcript looked frozen at the day the channel was
    // created). Fetch from the tail and reverse it instead.
    let query = supabase
      .from('chat_messages')
      .select('*')
      .eq('channel_id', channelId)
      .order('timestamp', { ascending: false })
      .order('id', { ascending: false })
      .limit(limit);
    if (abort.controller) query = query.abortSignal(abort.controller.signal);
    const { data, error } = await query;
    if (error) {
      chatReadFailed('fetchRecentChannelMessages', error);
      return [];
    }
    chatReadSucceeded();
    return ((data || []) as Record<string, unknown>[])
      .map((r) => dbToRow<ChatMessage>(r))
      .map((m) => ({ ...m, timestamp: toDisplayClock(m.timestamp) }))
      // Back to oldest-first: every caller appends/merges this into a
      // chronological thread.
      .reverse();
  } catch (err) {
    chatReadFailed('fetchRecentChannelMessages', err);
    return [];
  } finally {
    abort.clear();
  }
}

/**
 * Toggle this account's emoji reaction on a message via the DB function
 * `toggle_message_reaction`. That function (SECURITY DEFINER) lets any channel
 * participant update ONLY `reactions`, which the plain table RLS would forbid
 * for non-senders — so reactions now persist across two real users.
 *
 * Returns false when Supabase is not configured / the call fails, so callers
 * still keep their optimistic local state either way.
 */
export async function toggleChatReaction(
  messageId: string,
  emoji: string
): Promise<boolean> {
  if (getStorageMode() !== 'supabase') return false;
  const supabase = getSupabase();
  if (!supabase || !messageId || !emoji) return false;
  try {
    const { error } = await supabase.rpc('toggle_message_reaction', {
      p_message_id: messageId,
      p_emoji: emoji,
    });
    if (error) {
      // Function not deployed yet → fall back gracefully (reaction stays local).
      logger.warn('[dataService] toggle_message_reaction failed:', error.message);
      return false;
    }
    return true;
  } catch (err) {
    logger.warn('[dataService] toggle_message_reaction threw:', err);
    return false;
  }
}

/** Unlike the generic cached fetch, an error here must not look like an empty
 * list: successful empty results also remove groups whose access was revoked. */
export async function fetchStudyGroupsRemote(): Promise<import('../types').StudyGroup[]> {
  const supabase = getSupabase();
  if (!supabase || !isBrowserOnline()) throw new Error('Group list unavailable offline.');
  const rows: Record<string, unknown>[] = [];
  for (let page = 0; page < 50; page++) {
    const {data, error} = await supabase.from('study_groups').select('*').is('deleted_at', null).order('id', {ascending:true}).range(page * 1000, (page + 1) * 1000 - 1);
    if (error) throw new Error(error.message);
    rows.push(...(data || []));
    if (!data || data.length < 1000) return rows.map(row => dbToRow<import('../types').StudyGroup>(row));
  }
  throw new Error('Group list is too large to load completely.');
}

/** Server-authoritative group operations. Missing migrations/errors are surfaced to the caller. */
export async function createStudyGroupRemote(group: import('../types').StudyGroup): Promise<import('../types').StudyGroup> {
  const supabase = getSupabase();
  if (!supabase) throw new Error('No backend configured.');
  const { data, error } = await supabase.rpc('create_study_group', { p_id:group.id, p_name:group.name, p_subject:group.subject, p_description:group.description, p_private:group.isPrivate, p_exam:group.targetExam || null, p_code:group.joinCode });
  if (error || !data) throw new Error(error?.message || 'Could not create the group.');
  return dbToRow<import('../types').StudyGroup>(data);
}

export async function manageStudyGroupRemote(groupId: string, action: 'leave'|'remove'|'delete'|'announce', memberId?: string, text?: string): Promise<import('../types').StudyGroup | null> {
  const supabase = getSupabase();
  if (!supabase) throw new Error('No backend configured.');
  const { data, error } = await supabase.rpc('manage_study_group', { p_group_id:groupId, p_action:action, p_member_id:memberId || null, p_text:text || null });
  if (error || !data) throw new Error(error?.message || 'Could not update the group.');
  return action === 'delete' ? null : dbToRow<import('../types').StudyGroup>(data);
}

/** Membership changes must pass the database's atomic, caller-scoped RPC. */
export async function joinStudyGroup(code: string): Promise<import('../types').StudyGroup> {
  const supabase = getSupabase();
  if (!supabase) throw new Error('No backend configured.');
  const { data, error } = await supabase.rpc('join_study_group', { p_code: code });
  if (error || !data) throw new Error(error?.message || 'Could not join the group.');
  return dbToRow<import('../types').StudyGroup>(data);
}

/** Strict preparation transport: unlike legacy catalogue reads, a failed query
 * must NOT masquerade as an empty account or silently drop unknown columns. */
export async function readPreparationRows(userId: string): Promise<import('../lib/preparation').PrepRecord[]> {
  const client = getSupabase();
  if (!client || getStorageMode() !== 'supabase') throw new Error('Cloud database is not configured.');
  const result: import('../lib/preparation').PrepRecord[] = [];
  for (let page = 0; page < 100; page++) {
    const {data, error} = await client.from('preparation_records')
      .select('id,user_id,kind,data,updated_at').eq('user_id', userId).order('id')
      .range(page * 1000, page * 1000 + 999);
    if (error) {
      recordCollectionError('preparation_records', error.message);
      throw new Error('Preparation data could not be read. Check the database migration and your session.');
    }
    result.push(...(data || []).map(r => dbToRow<import('../lib/preparation').PrepRecord>(r)));
    if ((data || []).length < 1000) { clearCollectionError('preparation_records'); return result; }
  }
  throw new Error('Preparation history is too large to load completely. No partial history was substituted.');
}
export async function writePreparationRows(rows: import('../lib/preparation').PrepRecord[]): Promise<{ok: boolean; rows?: import('../lib/preparation').PrepRecord[]; error?: string}> {
  const client = getSupabase();
  if (!client || getStorageMode() !== 'supabase') return {ok:false,error:'Cloud database is not configured.'};
  const {data: session} = await client.auth.getSession();
  const uid = session.session?.user.id;
  if (!uid || rows.some(r => r.userId !== uid)) return {ok:false,error:'The active cloud session does not own these changes.'};
  if (!rows.length) return {ok:true,rows:[]};
  const {data, error} = await client.from('preparation_records').upsert(
    rows.map(r => ({id:r.id,user_id:r.userId,kind:r.kind,data:r.data,updated_at:r.updatedAt})),
    {onConflict:'id'},
  ).select('id,user_id,kind,data,updated_at');
  if (error || !data || data.length !== rows.length) {
    recordCollectionError('preparation_records', error?.message || 'The server did not acknowledge every preparation record.');
    return {ok:false,error:'Cloud save was not acknowledged. Your pending changes remain on this device.'};
  }
  clearCollectionError('preparation_records');
  return {ok:true,rows:data.map(r => dbToRow<import('../lib/preparation').PrepRecord>(r))};
}

/**
 * The paper of one test (`tests.questions`), fetched the only way a browser
 * can since migration 043: through `test_paper()`.
 *
 * The column itself is not readable by the client, so a scheduled mock cannot
 * be pulled out of the API before it opens. The RPC applies the same
 * visibility rule as the row policy and then the embargo, so the three
 * outcomes are: the paper, `locked` (with the instant it opens), or `denied`.
 */
export type TestPaperResult =
  | { ok: true; questions: Record<string, unknown>[] }
  | { ok: false; reason: 'locked'; opensAt: number | null; message: string }
  | { ok: false; reason: 'denied' | 'unavailable'; message: string };

export async function fetchTestPaper(testId: string): Promise<TestPaperResult> {
  const supabase = getSupabase();
  if (getStorageMode() !== 'supabase' || !supabase) {
    return { ok: false, reason: 'unavailable', message: 'No backend configured.' };
  }
  const id = String(testId || '').trim();
  if (!id) return { ok: false, reason: 'unavailable', message: 'A test id is required.' };

  const { data, error } = await supabase.rpc('test_paper', { p_test_id: id });
  if (error) {
    const lockedUntil = parseLockedUntil(error.message);
    if (lockedUntil !== null) {
      return {
        ok: false,
        reason: 'locked',
        opensAt: lockedUntil,
        message: `This paper opens on ${new Date(lockedUntil).toLocaleString()}.`,
      };
    }
    // Lifecycle refusals (migration 20261020110000) carry their own sentence,
    // so a student is told the truth instead of "no access".
    if (/paper_closed/i.test(error.message || '')) {
      return { ok: false, reason: 'denied', message: 'This paper has closed. Your earlier attempts are in My Tests History.' };
    }
    if (/paper_not_published/i.test(error.message || '')) {
      return { ok: false, reason: 'denied', message: 'This paper has not been published yet.' };
    }
    if (/not_allowed|not_signed_in|permission denied/i.test(error.message || '')) {
      return { ok: false, reason: 'denied', message: 'You do not have access to this paper.' };
    }
    // A deployment without migration 043 answers "function does not exist" —
    // the caller falls back to whatever copy it already holds.
    return { ok: false, reason: 'unavailable', message: error.message || 'Paper unavailable.' };
  }
  // Migration 20261027143010 makes `test_paper()` return NULL for a published
  // paper with zero questions (and an empty array for staff). Starting the CBT
  // engine with either produces a blank test — report it instead.
  const questions = Array.isArray(data) ? (data as Record<string, unknown>[]) : [];
  if (data === null || questions.length === 0) {
    return {
      ok: false,
      reason: 'unavailable',
      message: 'This paper has no questions yet. Ask your teacher to publish the full paper, or pick another paper.',
    };
  }
  return { ok: true, questions };
}
