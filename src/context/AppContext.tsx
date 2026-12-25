import { rememberDemoFee } from '../lib/campusFamilyDemo';
import { mergeChapterProgress } from '../lib/syllabusProgress';
import { AI_HISTORY_SWEEP_MS, expireStoredStudyHistory, isRecentAiHistory, pruneAiThreads } from '../lib/aiHistoryRetention';
import {
  clearDemoSession,
  planRealProfileAdoption,
  platformAdminAccountFor,
  readDemoSession,
  writeDemoSession,
  type DemoLens,
} from '../lib/demoSession';
import {
  fetchDemoStatus,
  removeDemoSchool as removeDemoSchoolApi,
  type DemoDatasetSummary,
} from '../services/demoSchoolService';
import {
  clearDemoStore,
  currentDemoSchool,
  demoAppData,
  demoStoreLoaded,
  ensureDemoStore,
  syncDemoAppData,
} from '../lib/demoLocalStore';
import { logger } from '../lib/logger';
import { stepGoal } from '../lib/dailyGoals';
import { PreparationProvider } from './PreparationContext';
import React, { createContext, useContext, useState, useEffect, useRef, useCallback } from 'react';
import type { Session } from '@supabase/supabase-js';
import {
  UserProfile,
  UserRole,
  ExamType,
  SubjectName,
  Institution,
  Question,
  Test,
  TestAttempt,
  SyllabusChapter,
  DailyGoal,
  BookmarkItem,
  NCERTResource,
  AIChatMessage,
  AIChatThread,
  ChatChannel,
  ChatMessage,
  ChatAttachment,
  StudentSyllabusProgress,
  ResourceItem,
  ChildLinkRequest,
  InstitutionLinkRequest,
  EnrolledStudent,
  EnrolledTeacher,
  ParentRelationship,
  InstituteDesignation,
  Batch,
  StudentFeeLedgerEntry,
} from '../types';
import {
  INITIAL_PROFILES,
  INITIAL_INSTITUTION,
  SAMPLE_QUESTIONS,
  INITIAL_TESTS,
  INITIAL_TEST_ATTEMPTS,
  INITIAL_SYLLABUS,
  INITIAL_DAILY_GOALS,
  INITIAL_BOOKMARKS,
  INITIAL_NCERT_RESOURCES,
  INITIAL_MARKETPLACE_ITEMS,
  INITIAL_CHANNELS,
  INITIAL_CHAT_MESSAGES,
  INITIAL_STUDENT_SYLLABUS_RECORDS,
  CLASSMATE_DIRECTORY,
  TEACHERS_DIRECTORY,
  STUDENT_PARENT_DIRECTORY,
  TeacherDirectoryItem,
  StudentParentDirectoryItem,
} from '../data/mockData';
import { signup, signin, signout, signInWithGoogle, restoreLocalSession, clearSession, ensureProfile, buildProfileHydrationFallback, revalidateSession, completeFirebaseGoogleRedirect, verifyDeleteAccountCode, verifyDeleteAccountPassword, deleteAccountOnServer, purgeLocalAccountRecords, purgeLinkCounterparts, clearPendingSignup, findLocalProfileBySchoolConnectId, findLocalProfileById, listLocalProfilesByRole, patchLocalProfileById, hasLocalFallbackSession, markSessionSupabaseBacked, upgradeLocalSessionToSupabase, SignupPayload, AuthResult } from '../services/authService';
import { requestParentLink, respondParentLink, cancelParentLink, unlinkParentLink } from '../services/parentLinkService';
import { fetchPlatformAdminStatus } from '../services/discoveryService';
import { mutatePlatformCatalog, mutatePlatformSyllabus } from '../services/platformContentService';
import { readLinkedChildLocalSnapshot } from '../lib/linkedChildMirror';
import { notificationService, setNotificationScope } from '../services/notificationService';
import { lowAttendanceReading } from '../lib/attendanceAlerts';
import { readTeacherRecords } from '../lib/teacherRecords';
import { adoptServerSessionFor } from '../services/authService';
import { hasCampusCap, designationOf, canSelfChangeDesignation } from '../lib/designations';
import { validStudentFeeEntries } from '../lib/studentFeeLedger';
import { batchBelongsToTeacher } from '../lib/batchOwnership';
import { facultyCountWithOwner } from '../lib/faculty';
import { moveStudentOnServer, unenrollStudentOnServer, becomeInstituteFounder as becomeInstituteFounderOnServer, linkFacultyOnServer, unlinkFacultyOnServer, fetchMyBatchesOnServer, changeDesignationOnServer } from '../services/institutionService';
import { institutionLinkPost, requestInstitutionJoinOnServer, respondInstitutionJoinOnServer, inviteStudentOnServer, respondInstitutionInviteOnServer } from '../services/institutionLinkService';
import { DEFAULT_EXAM_CATALOG, DEFAULT_CLASS_CATALOG, MAX_EXAM_NAME_LENGTH, catalogEntryId, mergeCatalogWithDefaults, normalizeExamName } from '../lib/examCatalog';
import { startRefusalFor } from '../lib/testListAudience';
import {
  isViewAllowedForRole,
  isViewAllowedForUser,
  ROLE_HOME,
  VIEW_ROLES,
  syncViewToUrl,
  viewFromUrl,
} from '../lib/viewRoute';
import {
  trackViewAllowed,
  effectiveExamFor,
  canSelectExam,
  enrolledExamsFor,
  hasExamTrack,
  isSchoolLinked,
} from '../lib/trackRules';
import { sendAIChatMessage, getWeaknessAnalysis } from '../services/aiService';
import { aiQuotaPinFrom, checkAndConsumeAiQuota } from '../services/monetizationService';
import { healBrokenImage } from '../services/uploadService';
import { saveAiChatArchive, saveChatMessageBuckets } from '../lib/localChatStorage';
import { newestFirstVariants, writeWithinBudget } from '../lib/quotaSafeStorage';
import { applyReadPositions, applyUnreadCounts, channelsNeedingUnreadCount } from '../lib/chatUnread';
import { countUnreadSince, fetchMyChannelReads, saveChannelRead } from '../services/chatReadService';
import { getRoleFromId, isValidIdFormat, validateLinkedId } from '../lib/validate';
import { makeSchoolConnectId } from '../lib/schoolConnectId';
import { canUsePlatformAdminPreview } from '../lib/platformAdminAccess';
import { copyOnWriteChapter } from '../lib/syllabusMapping';
import {
  isDemoUser,
  isDemoRecord,
  stripDemoRecords,
  resetSyllabusProgress,
  filterScopedTests,
  filterScopedAttempts,
  filterScopedChannels,
  canReadChannel,
  filterScopedSyllabusRecords,
  filterScopedMarketplace,
  getScopedQueryFilter,
} from '../lib/userScope';
import { dropRetiredRecords } from '../lib/retiredContent';
import { deriveAvailableExams } from '../lib/examCatalog';
import { hydrateSyllabusChapter, mergePublishedSyllabus } from '../lib/syllabusHydration';
import { canManageQuestion, scopeQuestion } from '../lib/questionScope';
import { applyGrades } from '../lib/grading';
import { authorizedFetch } from '../services/serverAuth';
import { UpsertResult } from '../services/dataService';
import { mergeRemoteMessages } from '../lib/chatMerge';
import { chatPollIntervalMs, chatRealtimeHealth, type ChatStreamStatus } from '../lib/chatPolling';
import { canWriteChannelRow, rowFingerprint } from '../lib/chatWriteScope';
import { uniqueLocalId } from '../lib/localId';
import { nextBookmarkSavedAt } from '../lib/bookmarkRecency';
import { loadPyqBankStubs, loadRepositoryStubs, hydrateStubs, applyHydration, isQuestionStub, mergeBankDirectory } from '../services/pyqBank';
import { fetchRepositoryPapers, fetchRepositoryPaper } from '../services/repositoryBanks';
import { QUESTION_BANK_CHANGED_EVENT } from '../services/questionBankService';
import { idbDelete, idbGet, idbSet } from '../lib/idbCache';
import { fetchCollection, fetchTestPaper, fetchQuestionsSafe, getCollectionErrors, clearAllCollectionErrors, subscribeToCollectionErrors, upsertCollection, upsertCollectionResult, logAdminAction, softDeleteRow, supportsSoftDelete, deleteRowResult, deleteOwnedRows, fetchMyChannels, fetchChannelById, fetchRecentChannelMessages, findProfileBySchoolConnectId, findTeacherDirectory, toggleChatReaction, readInstitutionStudentFeeLedger, appendInstitutionStudentFeeLedgerEntry } from '../services/dataService';
import { requestSyncRecovery } from '../lib/syncRecovery';
import { clearAllLocalCodes } from '../lib/localOtp';
import { getSupabase, subscribeToChatMessages, subscribeAuth, createTypingPresence, createOnlinePresence, subscribeToNewChannels } from '../lib/supabase';
import { getStorageMode as getStorageModeFromConfig, canSwitchRoles, clearDemoArtifacts } from '../lib/config';
import { preloadFirebaseAuth } from '../firebaseClient';
import { consumeOAuthCallbackParams } from '../lib/oauthErrors';
import { requestAutomaticSignOut, clearAutomaticSignOutLog } from '../lib/autoSignoutGuard';
import { trackEvent } from '../lib/analytics';
import { forViewer, userFacingMessage } from '../lib/userFacingError';
import { primarySubject } from '../lib/teacherSubject';
import { accountScopedKeysFor } from '../lib/accountScopedStorage';
import { embargoMessage, isTestEmbargoed } from '../lib/testEmbargo';
import { isBrowserOnline, subscribeToBrowserNetwork } from '../lib/networkStatus';
import { NO_ASSISTANT_VIEWS } from '../lib/assistantVisibility';
import { compareText } from '../lib/sortText';

/**
 * Onboarding completion is persisted per user id (D).
 *
 * Without this, every Supabase `onAuthStateChange` event (token refresh, tab
 * refocus, reconnect) re-ran the "do we have a profile?" check and could throw an
 * already-onboarded user back to the Welcome screen.
 */
/**
 * Normalise any timestamp form the app keeps in memory into a Postgres-safe
 * ISO string before write-through. Messages keep a *display* clock string in
 * `timestamp` for the bubbles, but the DB `chat_messages.timestamp` /
 * `chat_channels.last_message_time` columns are `timestamptz` — writing
 * "10:34 AM" into them fails the whole upsert. `sentAtIso` carries the real
 * instant, so we persist that (falling back to whatever parses, then now()).
 */
function toStoreIso(value: unknown): string | undefined {
  if (value == null || value === '') return undefined;
  const d = value instanceof Date ? value : new Date(String(value));
  if (!Number.isNaN(d.getTime())) return d.toISOString();
  return undefined;
}

/** Render any backend/live ISO timestamp as the same short clock the UI uses. */
function chatDisplayClock(value: unknown): string {
  if (!value) return '';
  const d = value instanceof Date ? value : new Date(String(value));
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}


const onboardingKey = (userId: string) => `sc_onboarded_${userId}`;

/**
 * One ceiling for chat text, applied on every write path.
 *
 * The edit path limited itself to 4000 characters while `sendMessage` stored
 * whatever it was handed, so a message posted through any non-composer caller
 * (imports, AI helpers, future APIs) could exceed what an edit could ever
 * reproduce — and it was written to Supabase whole.
 */
const CHAT_TEXT_MAX = 4000;

export function isOnboardingComplete(userId?: string): boolean {
  if (!userId) return false;
  try {
    return localStorage.getItem(onboardingKey(userId)) === '1';
  } catch {
    return false;
  }
}

export function markOnboardingComplete(userId?: string): void {
  if (!userId) return;
  try {
    localStorage.setItem(onboardingKey(userId), '1');
  } catch {
    // ignore quota errors — worst case the user sees onboarding once more
  }
}

export type AppView =
  | 'dashboard'
  | 'study'
  | 'revise'
  | 'pyq'
  | 'test-series'
  | 'cbt-engine'
  | 'cbt-live'
  | 'test-result'
  | 'ncert'
  | 'syllabus'
  | 'doubt-chat'
  | 'chat'
  | 'history'
  | 'bookmarks'
  | 'daily-goals'
  | 'tos'
  | 'privacy'
  // Legal/informational pages, reachable signed in and signed out alike.
  | 'contact'
  | 'refund'
  | 'parent-mirror'
  | 'parent-reports'
  | 'parent-link'
  | 'parent-tests'
  | 'teacher-portal'
  | 'teacher-batches'
  | 'teacher-create-question'
  | 'teacher-create-test'
  | 'teacher-doubts'
  | 'teacher-marketplace'
  // Book Store: students sab books browse karte hain; staff apni bikri dekhte hain.
  | 'book-store'
  | 'seller-panel'
  | 'institution-portal'
  | 'institution-batches'
  | 'institution-students'
  | 'institution-faculty'
  | 'institution-tests'
  | 'institution-attendance'
  | 'institution-timetable'
  | 'institution-settings'
  | 'institution-payments'
  | 'institution-public-profile'
  | 'institution-join-requests'
  | 'institutes'
  | 'institute-profile'
  | 'admin-console'
  | 'ai-tools'
  | 'mind-maps'
  | 'mind-map-flashcards'
  | 'analytics'
  | 'friends'
  | 'study-groups'
  | 'forum';

// F2: every view has an owning role-set. There used to be NO role→view guard
// anywhere — any signed-in user could open any portal with ?view= (a student
// reached teacher-create-test and published PUBLIC papers; anyone reached
// institution settings). The guarded setCurrentView below + the correction
// effect enforce this map; data-layer scoping stays as defense-in-depth.
// F2 / QA-STU-01: the role→view map and its predicate live in
// `src/lib/viewRoute.ts` — ONE place, because the address bar (this app's router),
// the guarded `setCurrentView` below, the `onPopState` listener and `App.tsx`'s
// render gate must not answer "who may open this?" differently. Re-exported here
// for importers that have always read them off the context module.
export { ROLE_HOME, VIEW_ROLES, isViewAllowedForRole };

/**
 * Ownership proof the user must give before their account is wiped: either
 * the current password, or the 6-digit OTP from their own email/phone.
 */
export type DeleteVerification =
  | { kind: 'password'; password: string }
  | { kind: 'otp'; channel: 'email' | 'phone'; contact: string; code: string };

/**
 * Outcome of an admin catalog edit (add/remove exam or class).
 *
 * `ok: false` means "nothing changed" — the gate refused it, the entry was a
 * duplicate, or the database write failed. The UI must show `message` instead
 * of a success toast; that mismatch (successful-looking toast, unchanged list)
 * is what made this screen look broken.
 */
export interface CatalogMutationResult {
  ok: boolean;
  message: string;
}

/**
 * What the UI knows about the demo school.
 *
 * `identity` tags the verdict with the account it was computed for, exactly
 * like `platformAdminStatus` — a stale "yes" from the previous login must never
 * light up the button for the next one.
 */
export interface DemoUiState {
  canUseDemo: boolean;
  dataset: DemoDatasetSummary | null;
  /** Migration 20261023120000 has not been run on this deployment. */
  migrationMissing: boolean;
  activeLens: DemoLens | null;
  loading: boolean;
  error: string;
  /** "8/14 · attendance" while the step chain runs. Empty when idle. */
  progress: string;
  /** The person who owns the demo (the REAL account, never a persona). */
  ownerId: string;
  /** Their email — the identity the platform-admin verdict belongs to. */
  ownerEmail: string;
}

interface AppContextType {
  // Navigation & View
  currentView: AppView;
  setCurrentView: (view: AppView) => void;
  /**
   * QA-STU-01/17: a `?view=` link that named another role's screen, kept for one
   * render so the shell can explain the refusal (`BlockedViewNotice`) instead of
   * silently snapping back.
   */
  blockedView: AppView | null;
  dismissBlockedView: () => void;

  // User & Auth
  currentUser: UserProfile;
  setCurrentUser: (user: UserProfile) => void;
  /** Name to show when a parent/teacher view refers to "the child" (B3). */
  childDisplayName: string;
  switchRole: (role: UserRole) => void;
  updateUserProfile: (updates: Partial<UserProfile>) => void;
  deleteCurrentUserData: (verification: DeleteVerification) => Promise<{ ok: boolean; error?: string }>;

  // Auth (real via Supabase when configured; local demo fallback otherwise)
  isAuthLoading: boolean;
  isAuthenticated: boolean;
  /**
   * WHAT the signed-in shell is backed by.
   *   'supabase' → a real Supabase JWT: every server-backed feature works.
   *   'local'    → a device-only session (a Google/phone sign-in whose server
   *                bridge could not mint a Supabase token). The user stays
   *                signed in and `upgradeLocalSessionToSupabase()` keeps trying
   *                to repair it in the background — this is NEVER a reason to
   *                log them out (that was the auto-logout loop).
   *   'none'     → signed out.
   */
  sessionBacking: 'supabase' | 'local' | 'none';
  /**
   * Institute Discovery: true when the signed-in account's email matches the
   * deployment's PLATFORM_ADMIN_EMAIL(S). The server is the single source of
   * truth — the client only mirrors its verdict, and every admin API answers
   * for itself regardless of what this flag says. Default false; it only turns
   * true after the status endpoint says so.
   */
  platformAdmin: boolean;
  /** Local-only visual preview switch; never authorizes a server action. */
  platformAdminPreview: boolean;
  /**
   * THE DEMO SCHOOL.
   *
   * `canUseDemo` and `dataset` are the server's verdicts, mirrored. `activeLens`
   * is the persona the UI is currently wearing — the server receives it as
   * `X-Demo-Lens` on every API call and re-verifies it there, so this flag is
   * presentation state, never permission.
   */
  demo: DemoUiState;
  /** Load (or rebuild) the demo school and enter it. */
  loadDemoSchool: () => Promise<{ ok: boolean; message?: string }>;
  /** Remove every demo row for this account and step back out of it. */
  removeDemoSchool: () => Promise<{ ok: boolean; message?: string }>;
  /** Wear a different persona of the SAME demo school. */
  switchDemoLens: (lens: DemoLens) => Promise<{ ok: boolean; message?: string }>;
  /** Step back into the real account, leaving the demo loaded. */
  exitDemoLens: () => void;
  /** Re-read the server's demo status (after sign-in, or after a failure). */
  refreshDemoStatus: () => Promise<void>;
  /**
   * True while a signed-in shell has no Supabase session behind it, i.e. the
   * repair attempts have not succeeded yet. The UI says so honestly instead of
   * letting every server-backed feature fail with a mystery error.
   */
  isSessionDegraded: boolean;
  /** Ask for the silent Supabase-session repair again right now. */
  retrySessionUpgrade: () => Promise<boolean>;
  registerAccount: (payload: SignupPayload) => Promise<AuthResult>;
  loginAccount: (email: string, password: string) => Promise<AuthResult>;
  /** Push a successful AuthResult (password / Google / email code / login OTP) into app state. */
  applyAuthResult: (result: AuthResult) => void;
  loginWithGoogle: () => Promise<AuthResult>;
  logoutAccount: () => Promise<void>;
  // Onboarding: true after a brand-new Google sign-in so the app asks role/class
  // before dropping the user on a role-specific dashboard.
  needsOnboarding: boolean;
  completeOnboarding: (data: {
    role: UserRole;
    targetExam?: ExamType;
    /**
     * Prep track chosen in the wizard — an EMPTY list is the legitimate
     * "not preparing for any exam" answer (school/class only); `undefined`
     * leaves whatever the profile already had.
     */
    enrolledExams?: ExamType[];
    standardClass?: string;
    name?: string;
    subject?: SubjectName;
    qualifications?: string;
    experience?: string;
    designation?: string;
    /** Institute-side role: 'teacher' = a founder who teaches AND runs it. */
    instituteDesignation?: InstituteDesignation;
    /** Parent onboarding: how they are related to the child (M7). */
    relationship?: ParentRelationship;
    institution?: {
      name: string;
      type: Institution['type'];
      city: string;
      contactEmail: string;
      contactPhone: string;
      establishedYear?: number;
    };
  }) => void;

  isAuthModalOpen: boolean;
  setIsAuthModalOpen: (open: boolean) => void;
  isProfileModalOpen: boolean;
  setIsProfileModalOpen: (open: boolean) => void;
  isRoleSheetOpen: boolean;
  setIsRoleSheetOpen: (open: boolean) => void;

  // Exam Target
  currentExam: ExamType;
  /**
   * VIEW switch only — changes which exam's screens this session renders, and
   * NOTHING on the profile. Picking an exam to look at it never enrols the
   * student in it (see `enrollExam` for the explicit "add this exam" action).
   */
  setCurrentExam: (exam: ExamType) => void;
  /**
   * Adds an exam to the prep track (`enrolledExams`) and switches the view to
   * it — the navbar's "Add another exam" and nothing else. An exam already on
   * the track keeps its place; a new one joins the list instead of replacing it.
   */
  enrollExam: (exam: ExamType) => void;
  /** Class/exam profile edit that keeps the working exam consistent with the class. */
  updateStudentTrack: (updates: Partial<UserProfile>) => void;

  // Institutions & Relationships
  institution: Institution;
  updateInstitution: (updates: Partial<Institution>) => void;
  /** Append one campus fee record atomically in Supabase or against the latest local state. */
  recordStudentFeeLedgerEntry: (entry: StudentFeeLedgerEntry) => Promise<boolean>;
  /** The batches THIS account teaches (owner or faculty member). */
  myBatches: Batch[];
  /** The students sitting in those batches. */
  myBatchStudents: EnrolledStudent[];
  /**
   * The Independent Teacher upgrade: turn this teacher account into the
   * institute they run (campus console + teaching desk). See
   * `src/lib/designations.ts`.
   */
  becomeInstituteFounder: (payload: {
    name: string;
    type: Institution['type'];
    city?: string;
    establishedYear?: number;
  }) => Promise<{ ok: boolean; message: string }>;
  sendChildLinkRequest: (schoolConnectId: string) => Promise<{ ok: boolean; message: string }>;
  acceptChildLinkRequest: (requestId: string) => Promise<{ ok: boolean; message: string }>;
  rejectChildLinkRequest: (requestId: string) => Promise<{ ok: boolean; message: string }>;
  /**
   * Parent withdraws a still-pending request (both sides cleaned; the same ID
   * can be re-sent afterwards). There was no way to do this before — a typo'd
   * request sat in the list forever.
   */
  cancelChildLinkRequest: (requestId: string) => Promise<{ ok: boolean; message: string }>;
  /** Campus-office alert (institution_admin), gated by the admin's own notificationPrefs. */
  notifyInstitutionEvent: (
    kind: 'joinRequests' | 'feeOverdue' | 'batchAttendance' | 'publicReviews',
    title: string,
    body: string,
    url?: string
  ) => void;
  /** Parent event alert, gated by the parent's own notificationPrefs. */
  notifyParentEvent: (
    kind: 'testScore' | 'linkUpdates' | 'doubtRaised' | 'attendanceLow',
    title: string,
    body: string,
    url?: string
  ) => void;
  /**
   * Break an accepted parent↔child link from the parent side. Removes the
   * child from the parent's roster AND the parent from the child's incoming
   * list, in both modes.
   */
  unlinkChild: (childSchoolConnectId: string) => Promise<{ ok: boolean; message: string }>;
  /**
   * Re-read link state (parent roster + pending statuses) without signing out.
   * Before this, a child accepting on another device stayed "pending" on the
   * parent's screen until a full logout-login. Also refreshes the local child
   * data mirror and fires link-update notifications for new transitions.
   */
  refreshLinkStatus: () => Promise<{ ok: boolean; message: string }>;
  /**
   * LOCAL mode only: linked children's own study data, read straight from
   * their on-device buckets and keyed by child School-Connect ID. Empty in
   * Supabase mode (there `testAttempts` / `studentSyllabusRecords` already
   * arrive child-scoped via RLS). Populated at sign-in and by
   * `refreshLinkStatus`; use `refreshChildMirror` to re-read on demand.
   */
  childMirror: Record<string, { syllabus: SyllabusChapter[]; testAttempts: TestAttempt[] }>;
  /** Re-read every linked child's local buckets into `childMirror`. */
  refreshChildMirror: () => void;
  addStudentToInstitution: (studentId: string, batchId: string) => Promise<{ ok: boolean; message: string }>;
  addTeacherToInstitution: (teacherId: string) => Promise<{ ok: boolean; message: string }>;
  /** Inverse of `addTeacherToInstitution` — removes a roster row. */
  removeTeacherFromInstitution: (teacherId: string) => Promise<{ ok: boolean; message: string }>;
  /** Change THIS account's institute designation (server-guarded). */
  changeInstituteDesignation: (next: InstituteDesignation) => Promise<{ ok: boolean; message: string }>;
  /** Inverse of `addStudentToInstitution` — unenrol a student from a batch. */
  removeStudentFromInstitution: (studentId: string) => { ok: boolean; message: string };
  /** Move an enrolled student to another batch of this institution. */
  moveStudentToBatch: (studentId: string, toBatchId: string) => Promise<{ ok: boolean; message: string }>;
  /** Write an entry to the admin audit trail (institution actions). */
  logInstitutionEvent: (action: string, entityId: string, before?: unknown, after?: unknown) => void;

  // ─── Institution ↔ student affiliation (approval-gated, both directions) ──
  /**
   * Resolve a School-Connect institution code (SC-INS-xxxx) to a real
   * institution BEFORE anything is filed. Returns the display name so the UI
   * can preview it; `{ ok: false }` means no institution exists with that
   * code (a typo can no longer silently "link" a student to nothing).
   */
  refreshInstitutionLinks: () => Promise<{ ok: boolean; message: string }>;
  lookupInstitutionByCode: (code: string) => Promise<{ ok: boolean; institutionName?: string; message: string }>;
  /**
   * Student files a join request toward an institution. Nothing is linked —
   * the request stays pending until an admin approves it. Validates the code
   * exists first (see `lookupInstitutionByCode`).
   */
  requestInstitutionLink: (code: string, note?: string) => Promise<{ ok: boolean; message: string }>;
  /** Student withdraws their still-pending join request (both sides cleaned). */
  cancelInstitutionRequest: () => Promise<{ ok: boolean; message: string }>;
  /** Student dismisses a REJECTED join-request notice so it stops showing. */
  dismissRejectedInstitutionRequest: () => Promise<{ ok: boolean; message: string }>;
  /** Student accepts/declines an admin's enrollment invite. */
  respondToInstitutionInvite: (inviteId: string, accept: boolean) => Promise<{ ok: boolean; message: string }>;
  /** Admin approves a pending student join request (optionally into a batch). */
  approveStudentJoinRequest: (requestId: string, batchId?: string) => Promise<{ ok: boolean; message: string }>;
  /** Admin rejects a pending student join request. */
  rejectStudentJoinRequest: (requestId: string) => Promise<{ ok: boolean; message: string }>;
  /** Admin withdraws a still-pending enrollment invite they sent. */
  withdrawInstitutionInvite: (inviteId: string) => Promise<{ ok: boolean; message: string }>;

  // Tests & CBT Engine
  tests: Test[];
  activeTest: Test | null;
  startCBTTest: (test: Test) => void;
  /** Why the last Start was refused (scheduled paper not open yet), if any. */
  testPaperNotice: string | null;
  /** True while the paper of the active test is being fetched (RPC, 043). */
  testPaperLoading: boolean;
  clearTestPaperNotice: () => void;
  currentAttempt: TestAttempt | null;
  submitTestAttempt: (attempt: TestAttempt) => void;
  viewAttemptResult: (attempt: TestAttempt) => void;
  testAttempts: TestAttempt[];
  // M16: backend sync failures by table — [] means "no data", a non-empty map
  // means "the backend failed, shown data may be stale cache".
  dataSyncErrors: Record<string, { message: string; at: number }>;
  refreshSyncErrors: () => void;

  // PYQs & Questions
  questions: Question[];
  /**
   * Cloud mode boots with a COMPACT bank: every question's id + tags
   * (subject, chapter, topic, year, paper, type, difficulty) but no text and
   * no options — see src/services/pyqBank.ts. Call this with the rows a screen
   * is about to DISPLAY or PRACTISE; it fetches the missing text from
   * `questions_safe` (never answers), merges it into `questions`, and resolves
   * to the full rows in the same order. Already-complete rows cost nothing.
   */
  hydrateQuestions: (rows: readonly Question[]) => Promise<Question[]>;
  /** 'ready' once the compact bank for the current exam is in state. */
  questionBankStatus: 'idle' | 'loading' | 'ready' | 'fallback' | 'error';
  /**
   * A paper this account was sitting when the tab was refreshed / closed.
   * The engine already keeps answers + timer in localStorage per test id; the
   * paper itself (questions, no answers) is kept in IndexedDB so a reload can
   * offer "Resume" without a second download. `null` when nothing is pending.
   */
  resumablePaper: { test: Test; savedAt: string; secondsRemaining: number | null } | null;
  resumePaper: () => void;
  discardResumablePaper: () => void;
  /** Leave the open paper; its answers stay saved and it can be resumed. */
  pausePaper: (secondsRemaining: number) => void;
  addNewQuestion: (question: Question) => void;
  /**
   * FIX(T-001): edit a question the current user owns.
   *
   * The question bank was create-only: `addNewQuestion` existed but nothing
   * could correct a typo, change an option, retag a chapter or fix a wrong
   * answer key after publishing. A teacher who spotted a mistake had to
   * re-author the whole question and leave the bad one live. Returns false
   * when the row is missing or not owned by the caller.
   */
  updateQuestion: (questionId: string, patch: Partial<Question>) => boolean;
  /**
   * FIX(T-002): withdraw a question the current user owns.
   *
   * Tests and marketplace listings could already be removed, but a published
   * question could not — so a leaked or wrong question stayed in every
   * student's practice pool forever. Soft-deletes in Supabase mode (the row is
   * kept and hidden via `deleted_at`, mirroring `deleteTest`).
   */
  deleteQuestion: (questionId: string) => boolean;
  /**
   * Merge an installed question bank (papers + their questions) into state.
   *
   * Used by the "Question banks" installer. In Supabase mode the server has
   * already written the rows and the caller re-hydrates instead; this path is
   * for local/demo mode, where the browser is the only store. Existing rows
   * with the same id are replaced, so re-installing refreshes a bank in place.
   */
  importQuestionBank: (payload: { tests: Test[]; questions: Question[] }) => void;

  // Content creation (teacher / institution)
  createTest: (test: Test) => void;
  deleteTest: (testId: string) => void;
  /**
   * Copy a paper into a fresh DRAFT owned by the caller.
   *
   * The only way to change a published paper: a live paper already has
   * recorded attempts scored against its questions, marks and duration, so
   * editing it would silently rewrite the meaning of results students
   * already received. "Duplicate & edit" moves the change to a copy and
   * leaves the original — and its history — untouched.
   */
  duplicateTest: (testId: string) => Test | null;
  /**
   * Confirm marks for the written answers in one attempt (grading queue).
   *
   * Only the paper's author (or an institution admin) may grade it, and only
   * questions that are actually `pending` are touched. Returns the updated
   * attempt, or null when the caller is not allowed / nothing was pending.
   * The AI suggestion is never written here — `grades` is the teacher's number.
   */
  gradeAttempt: (
    attemptId: string,
    grades: Record<string, number>,
  ) => Promise<TestAttempt | null>;
  /**
   * Point every question carrying `fromChapter` at a canonical syllabus row.
   *
   * The mapping report confirms one free-text chapter at a time; this writes
   * the id AND the official display name, so the coverage counts and the
   * picker's chips agree from then on. Returns how many rows changed.
   */
  mapQuestionChapter: (fromChapter: string, target: {
    id: string;
    name: string;
    subject?: Question['subject'];
    standardClass?: string;
  }) => number;
  /**
   * FIX(T-003): edit a test the current user owns.
   *
   * `deleteTest` existed but there was no update path, so changing a test's
   * title, description or question set meant deleting the test and rebuilding
   * it from scratch — losing the attempts already recorded against it.
   */
  updateTest: (testId: string, patch: Partial<Test>) => boolean;
  marketplaceItems: ResourceItem[];
  addMarketplaceItem: (item: ResourceItem) => void;
  removeMarketplaceItem: (itemId: string) => void;
  /**
   * FIX(T-004): edit a marketplace listing the current user owns.
   *
   * A listing could be created and removed but never corrected — a wrong
   * price or title required unpublishing and re-listing, which reset the
   * accumulated downloads/rating on the row.
   */
  updateMarketplaceItem: (itemId: string, patch: Partial<ResourceItem>) => boolean;

  // Admin-managed exams & classes (used in auth/onboarding dropdowns)
  exams: ExamType[];
  /** Admin-configured exams PLUS every exam that actually has questions or published papers. Derived — new content exams appear everywhere automatically. */
  availableExams: ExamType[];
  classes: string[];
  /**
   * Catalog edits REPORT their outcome. They used to return void while the
   * role gate below silently dropped the call, so the manager showed a
   * success toast for a write that never happened.
   */
  addExam: (exam: string) => Promise<CatalogMutationResult>;
  removeExam: (exam: string) => Promise<CatalogMutationResult>;
  addClass: (cls: string) => Promise<CatalogMutationResult>;
  removeClass: (cls: string) => Promise<CatalogMutationResult>;

  // Syllabus Tracker & Student Records
  syllabus: SyllabusChapter[];
  studentSyllabusRecords: StudentSyllabusProgress[];
  toggleTopicCompletion: (chapterId: string, topicId: string) => void;
  updateChapterStatus: (chapterId: string, status: SyllabusChapter['status']) => void;
  updateStudentSyllabusTopic: (studentId: string, chapterId: string, topicId: string) => void;
  /** Curriculum authoring reports its outcome — see CatalogMutationResult. */
  addSyllabusChapter: (chapter: SyllabusChapter) => Promise<CatalogMutationResult>;
  updateSyllabusChapter: (chapterId: string, updates: Partial<SyllabusChapter>) => Promise<CatalogMutationResult>;
  deleteSyllabusChapter: (chapterId: string) => Promise<CatalogMutationResult>;
  /** Batch import (CSV/JSON upload): publishes every chapter, returns how many landed. */
  importSyllabusBatch: (chapters: SyllabusChapter[]) => Promise<CatalogMutationResult>;

  // Doubt Chat System & Communication Routing
  channels: ChatChannel[];
  activeChannelId: string;
  setActiveChannelId: (id: string) => void;
  chatMessages: Record<string, ChatMessage[]>;
  /** Auth uids currently connected (Supabase presence; empty in local mode). */
  onlineUserIds: string[];
  setPresenceChannel: (channelId: string | null) => void;
  sendMessage: (
    channelId: string,
    text: string,
    attachments?: ChatAttachment[],
    doubtMeta?: { isDoubt?: boolean; subject?: SubjectName; questionId?: string },
    /** Quoted message when this one is a reply (`chat_messages.reply_to`). */
    replyTo?: { senderName: string; text: string }
  ) => void;
  resolveDoubt: (channelId: string, messageId?: string) => void;
  /**
   * Student → a faculty member for `subject`.
   *
   * Opens the existing `student_teacher` channel when there is one. FIX(C5):
   * when there is NOT one, it used to dead-end with "ask your institution to add
   * one" — advice that is useless to an independent student, since nothing in
   * the app let an institution create that channel either. It now resolves a
   * REAL teacher of that subject from the directory and creates the channel
   * through openDirectChat(), and only then reports what is missing.
   * Async because the directory lookup is.
   */
  openChatWithTeacher: (subject: SubjectName, teacherName?: string, doubtText?: string, questionRef?: Question) => Promise<{ ok: boolean; message: string }>;
  /**
   * Student → their linked parent. Opens the existing `student_parent` channel,
   * creates one from an accepted parent link when there is none, and otherwise
   * reports exactly what is missing instead of silently doing nothing.
   */
  openParentChat: () => Promise<{ ok: boolean; message: string }>;
  /**
   * Open (or create) a direct chat with a real peer by School-Connect ID.
   * Always either opens the conversation or explains why it cannot — never a
   * silent no-op. Used by teacher→student and parent→child buttons.
   */
  openDirectChat: (
    peerSchoolConnectId: string,
    displayName?: string,
    seedText?: string
  ) => Promise<{ ok: boolean; message: string }>;
  openClassGroupChat: (subject?: SubjectName) => void;
  addPeerChatByUniqueId: (uniqueId: string) => Promise<{ success: boolean; channelId?: string; message: string }>;
  openChatWithTeacherForParent: (teacher: TeacherDirectoryItem) => string;
  openChatWithParentForTeacher: (item: StudentParentDirectoryItem) => void;
  addTeacherChatByUniqueId: (uniqueId: string) => Promise<{ success: boolean; channelId?: string; message: string }>;
  addParentChatByUniqueId: (uniqueId: string) => Promise<{ success: boolean; channelId?: string; message: string }>;
  /**
   * Register a channel the app has just created (a study group, a friend DM).
   * Insert-or-focus, never a duplicate — `openGroupChat` may be clicked twice.
   */
  addChannel: (channel: ChatChannel) => void;
  syncStudyGroupChannel: (groupId: string, memberIds: string[] | null, channelId?: string) => void;
  /** Edit your own message in place (the bubble gains an "edited" marker). */
  editChatMessage: (channelId: string, messageId: string, text: string) => void;
  /** Soft-delete your own message: everyone keeps the bubble, nobody keeps the text. */
  deleteChatMessage: (channelId: string, messageId: string) => void;
  /** Persisted emoji reaction (was component-local state, so it vanished on refresh). */
  toggleMessageReaction: (channelId: string, messageId: string, emoji: string) => void;
  /** Clear the badge and remember where this account read up to. */
  markChannelRead: (channelId: string) => void;
  /** Ephemeral "X is typing…" signal for a channel. */
  notifyTyping: (channelId: string) => void;
  /** channelId → peers typing right now (same browser via BroadcastChannel, cross-device via Supabase Realtime). */
  typingPeers: Record<string, { name: string; at: number }[]>;
  /**
   * Ids of this account's messages whose last write to the server FAILED — the
   * bubble renders on this device only, the other person never received it.
   */
  failedMessageIds: string[];
  /** Why the last chat write failed; null once everything is delivered. */
  chatSyncError: { message: string; at: number } | null;
  /** Re-push the pending chat writes and re-pull the conversation from the server. */
  retryChatSync: () => void;
  /**
   * Whether Realtime is carrying chat traffic. 'offline' is not fatal (the poll
   * covers it); 'local' means there is no backend at all, so the UI shows
   * nothing rather than implying a connection exists.
   */
  chatRealtimeStatus: 'live' | 'connecting' | 'offline' | 'local';

  // Bookmarks
  bookmarks: BookmarkItem[];
  toggleBookmark: (question: Question, note?: string, tag?: string) => void;
  /** Patch the note/tag on an existing bookmark (the queue is editable now). */
  updateBookmark: (bookmarkId: string, patch: { note?: string; tag?: string }) => void;
  isBookmarked: (questionId: string) => boolean;
  removeBookmark: (bookmarkId: string) => void;

  // Daily Goals
  dailyGoals: DailyGoal[];
  toggleGoal: (goalId: string) => void;
  /** Adds `delta` to a goal's count, clamped to 0…target; reaching it marks the goal done. */
  stepDailyGoal: (goalId: string, delta: number) => void;
  addDailyGoal: (goal: Omit<DailyGoal, 'id' | 'userId'>) => void;
  deleteDailyGoal: (goalId: string) => void;

  // NCERT Resources
  ncertResources: NCERTResource[];

  // Navigation Sidebar Toggle (3-line hamburger menu)
  isSidebarOpen: boolean;
  setIsSidebarOpen: (open: boolean | ((prev: boolean) => boolean)) => void;
  toggleSidebar: () => void;

  // Connect AI Assistant
  isAIAssistantOpen: boolean;
  setIsAIAssistantOpen: (open: boolean) => void;
  aiMessages: AIChatMessage[];
  addAIMessage: (msg: Omit<AIChatMessage, 'id' | 'timestamp'>) => void;
  /** Forget the persisted conversation AND every archived thread — start from the greeting again. */
  clearAiChat: () => void;
  /**
   * Archive the conversation that is open right now (if it has any real turns)
   * into `aiChatHistory`, then start a blank one. This is what makes "ask a new
   * thing" actually open a new chat instead of silently continuing yesterday's
   * — the old bug this fixes is that every question kept landing in the same
   * ever-growing thread, which was also replayed as context to the model.
   */
  startNewAiChat: () => void;
  /** Up to `AI_CHAT_HISTORY_LIMIT` past conversations, most recently archived first. */
  aiChatHistory: AIChatThread[];
  /** Archives the current conversation (if non-empty) and reopens a past one as the active chat. */
  openAiChatThread: (threadId: string) => void;
  /** Deletes one archived thread without touching the active conversation. */
  deleteAiChatThread: (threadId: string) => void;
  /**
   * Open the assistant and answer `promptText` in a NEW conversation.
   *
   * The default is a fresh thread on purpose: every caller is a "solve this with
   * AI" button, and appending those to whatever conversation happened to be open
   * is what made them look like they "just reopened the old chat".
   */
  /** `stay` answers into the shared thread without opening the assistant panel (the phone's inline chat). */
  triggerAIQuickPrompt: (promptText: string, options?: { fresh?: boolean; stay?: boolean }) => void;
  isAILoading: boolean;
  setIsAILoading: (loading: boolean) => void;
  launchAIBoosterPractice: (attempt: Partial<TestAttempt> & { testTitle?: string; weakTopics?: string[]; topicStats?: Record<string, { accuracy?: number }>; subjectStats?: Record<string, { accuracy?: number }> }) => void;
  launchAIFormulaSheet: (topic?: string) => void;
}

// Exported so a component that may be mounted WITHOUT the provider (the
// standalone auth card, a preview, a test harness) can read the session
// opportunistically instead of crashing on `useApp()`.
export const AppContext = createContext<AppContextType | undefined>(undefined);

/**
 * Decide whether the stored session at mount is the *seeded demo* profile
 * (Aarav). When true the caller clears it so the app opens on the clean login
 * page instead of a demo dashboard.
 *
 * Demo mode has been removed, so `wantsDemo` is always passed as false by the
 * app; the parameter is kept only so the rule itself stays testable.
 *
 * Real accounts are never cleared: `buildProfile()` assigns `user_<timestamp>`,
 * which never collides with the demo's fixed id (`user_stu_1`).
 */
export function shouldClearStaleDemoOnMount(
  restored: UserProfile | null,
  wantsDemo: boolean
): boolean {
  return !!restored && restored.id === INITIAL_PROFILES.student.id && !wantsDemo;
}

/**
 * Mint a fresh, zero-progress syllabus record for a real student (C1).
 *
 * The demo seed is stripped for real accounts and nothing else ever created a
 * record — so `toggleTopicCompletion`'s `.map()` updated nothing, the row was
 * never written to Supabase, and the parent mirror (which reads these rows)
 * stayed empty forever. The record carries the student's own identity fields
 * so the parent's scoped filter can match it to the linked child.
 */
export function buildEmptyStudentSyllabusRecord(user: UserProfile): StudentSyllabusProgress {
  const chapters = resetSyllabusProgress(INITIAL_SYLLABUS).map((ch) => ({
    ...ch,
    topics: ch.topics.map((t) => ({ ...t, completed: false })),
  }));
  const subjectProgress: StudentSyllabusProgress['subjectProgress'] = {};
  for (const ch of chapters) {
    const entry = subjectProgress[ch.subject] || {
      totalTopics: 0,
      completedTopics: 0,
      percentage: 0,
      needsRevisionCount: 0,
      lastActiveDate: '',
    };
    entry.totalTopics += ch.topics.length;
    subjectProgress[ch.subject] = entry;
  }
  return {
    studentId: user.id,
    studentName: user.name,
    schoolConnectId: user.schoolConnectId,
    avatar: user.avatar,
    targetExam: user.targetExam || 'JEE Main',
    standardClass: user.standardClass || 'Class 12',
    enrolledBatch: user.enrolledBatches?.[0] || 'batch_default',
    enrolledBatchName: 'Default Batch',
    subjectProgress,
    chapters,
  };
}

/**
 * Fill in the fields an `institutions` row may legitimately lack.
 *
 * The row is cast straight from the database, so a NULL `teachers`/`batches`
 * column or a missing count arrives as `null`/`undefined` and the first
 * `institution.teachers.includes(...)` throws a TypeError. Defaults keep the
 * shape the rest of the app assumes.
 */
function normalizeInstitution(row: unknown, fallback: Institution): Institution {
  const r = (row || {}) as Partial<Institution>;
  return {
    ...fallback,
    ...r,
    batches: Array.isArray(r.batches) ? r.batches : [],
    teachers: Array.isArray(r.teachers) ? r.teachers : [],
    totalStudents: typeof r.totalStudents === 'number' ? r.totalStudents : 0,
    totalTeachers: typeof r.totalTeachers === 'number' ? r.totalTeachers : 0,
    establishedYear:
      typeof r.establishedYear === 'number' ? r.establishedYear : fallback.establishedYear,
  };
}

// ─── Local-mode institution record helpers ────────────────────────────────
// In local mode every account's institution record lives in its own bucket
// (`sc_institution_${uid}`). The approval flows must read/write ANOTHER
// account's bucket (a student filing a request into an admin's list and vice
// versa), which the per-user `loadLocal/saveLocal` inside the provider cannot
// do — those always act on the CURRENT user's key. These helpers address any
// bucket by institution id or School-Connect code.

const LOCAL_INSTITUTION_KEY_PREFIX = 'sc_institution_';

function readLocalInstitutionBucket(key: string): (Institution & { __ownerUid?: string }) | null {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Institution;
    if (!parsed || typeof parsed !== 'object') return null;
    return { ...parsed, __ownerUid: key.slice(LOCAL_INSTITUTION_KEY_PREFIX.length) };
  } catch {
    return null;
  }
}

/** Scan every local institution bucket for one whose SC-INS code matches. */
function findLocalInstitutionByCode(code: string): (Institution & { __ownerUid?: string }) | null {
  const clean = code.trim().toUpperCase();
  if (typeof localStorage === 'undefined') return null;
  for (let i = 0; i < localStorage.length; i += 1) {
    const key = localStorage.key(i);
    if (!key || !key.startsWith(LOCAL_INSTITUTION_KEY_PREFIX)) continue;
    const inst = readLocalInstitutionBucket(key);
    if (inst && (inst.schoolConnectId || '').toUpperCase() === clean) return inst;
  }
  return null;
}

/** Read an institution bucket by its own id. */
function readLocalInstitutionById(institutionId: string): (Institution & { __ownerUid?: string }) | null {
  if (typeof localStorage === 'undefined') return null;
  for (let i = 0; i < localStorage.length; i += 1) {
    const key = localStorage.key(i);
    if (!key || !key.startsWith(LOCAL_INSTITUTION_KEY_PREFIX)) continue;
    const inst = readLocalInstitutionBucket(key);
    if (inst && inst.id === institutionId) return inst;
  }
  return null;
}

/** Write a full institution record back to its owner's bucket. */
function writeLocalInstitution(institutionId: string, next: Institution & { __ownerUid?: string }): boolean {
  try {
    const ownerUid = next.__ownerUid;
    if (!ownerUid || typeof localStorage === 'undefined') return false;
    const { __ownerUid: _omit, ...rest } = next;
    localStorage.setItem(`${LOCAL_INSTITUTION_KEY_PREFIX}${ownerUid}`, JSON.stringify(rest));
    return true;
  } catch {
    return false;
  }
}

/** Append a join request to an institution's local bucket. */
function writeLocalInstitutionJoinRequest(institutionId: string, request: InstitutionLinkRequest): boolean {
  const inst = readLocalInstitutionById(institutionId);
  if (!inst) return false;
  const existing = (inst.joinRequests || []).filter((r) => r.id !== request.id);
  return writeLocalInstitution(institutionId, { ...inst, joinRequests: [...existing, request] });
}

/** Remove a join request from an institution's local bucket. */
function removeLocalInstitutionJoinRequest(institutionId: string, requestId: string): void {
  const inst = readLocalInstitutionById(institutionId);
  if (!inst) return;
  writeLocalInstitution(institutionId, {
    ...inst,
    joinRequests: (inst.joinRequests || []).filter((r) => r.id !== requestId),
  });
}

/** Remove a pending invite from an institution's local bucket. */
function removeLocalInstitutionInvite(institutionId: string, inviteId: string): void {
  const inst = readLocalInstitutionById(institutionId);
  if (!inst) return;
  writeLocalInstitution(institutionId, {
    ...inst,
    pendingInvites: (inst.pendingInvites || []).filter((i) => i.id !== inviteId),
  });
}

/**
 * Stable 32-bit string hash, used to derive a numeric School-Connect suffix
 * from an account id so the same account always gets the same code.
 */
function hashCode(str: string): number {
  let h = 0;
  for (let i = 0; i < str.length; i++) {
    h = (Math.imul(31, h) + str.charCodeAt(i)) | 0;
  }
  return h;
}

/**
 * Remember that this account was allowed the demo.
 *
 * The permission is the server's, but the demo data is local now, so a dead
 * database must not hide a feature that works. Stored per account, cleared by
 * "Remove".
 */
const DEMO_ALLOWED_BASE = 'sc_demo_allowed_';

/**
 * One key PER ACCOUNT (`sc_demo_allowed_<uid>`), never a shared one.
 *
 * A single device-wide key holding `{ ownerId }` would be account data in
 * a device-wide slot — the exact mistake the browser-key policy test exists to
 * catch (a shared lab machine would carry one visitor's verdict to the next).
 */
const demoAllowedKey = (ownerId: string): string => `${DEMO_ALLOWED_BASE}${ownerId}`;

function readDemoAllowed(ownerId: string): boolean {
  if (!ownerId) return false;
  try {
    return localStorage.getItem(demoAllowedKey(ownerId)) === '1';
  } catch {
    return false;
  }
}

function rememberDemoAllowed(ownerId: string): void {
  if (!ownerId) return;
  try {
    localStorage.setItem(demoAllowedKey(ownerId), '1');
  } catch {
    /* storage disabled — the server verdict still applies */
  }
}

function forgetDemoAllowed(ownerId?: string): void {
  try {
    if (!ownerId) return;
    localStorage.removeItem(demoAllowedKey(ownerId));
  } catch {
    /* nothing to clear */
  }
}

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Local persistence helpers
  const loadLocal = <T,>(key: string, fallback: T): T => {
    try {
      const saved = localStorage.getItem(`sc_${key}`);
      return saved ? JSON.parse(saved) : fallback;
    } catch {
      return fallback;
    }
  };

  /**
   * Persist one bucket.
   *
   * A quota failure is reported ONCE per key instead of being swallowed: the old
   * silent catch meant "nothing from here on is saved" and no way to notice. The
   * big growing buckets go through `writeWithinBudget` instead (see the
   * questions / testAttempts effects), so this is the last line of defence.
   */
  /** Keys already reported as unsaveable, so a full browser logs once, not per render. */
  const quotaWarnedRef = React.useRef<Set<string>>(new Set());

  const saveLocal = (key: string, data: unknown) => {
    try {
      localStorage.setItem(`sc_${key}`, JSON.stringify(data));
    } catch (err) {
      if (!quotaWarnedRef.current.has(key)) {
        quotaWarnedRef.current.add(key);
        logger.warn(
          `[storage] could not save "${key}" — this browser's storage is full:`,
          (err as Error)?.message || err,
        );
      }
    }
  };

  /**
   * Is the session that is booting this page a demo session?
   *
   * Computed ONCE, before any state is initialised, from the profile persisted
   * by the previous session. Every `useState` initializer below runs during the
   * very first render — long before the DATA ISOLATION effect has a chance to
   * scope anything — so this is the only point where the demo seed can be
   * refused up front instead of being shown and then cleaned up.
   */
  /** Neutral placeholder so a real user never boots into Apex Academy's row. */
  const EMPTY_INSTITUTION: Institution = {
    id: 'none',
    name: '',
    type: 'School',
    schoolConnectId: '',
    logo: '',
    city: '',
    contactEmail: '',
    contactPhone: '',
    totalStudents: 0,
    totalTeachers: 0,
    // 0 means "not on file" — the dashboard prints "—" for it. It used to be
    // `new Date().getFullYear()`, so every brand-new institution silently
    // claimed it was founded this year.
    establishedYear: 0,
    batches: [],
    teachers: [],
  };

  const bootProfile = loadLocal<UserProfile | null>('currentUser', null);
  const bootIsDemo = import.meta.env.DEV && (!bootProfile || isDemoUser(bootProfile));
  /** Demo seed for demo sessions; empty for real users. */
  const seedIfDemo = <T,>(demoSeed: T, empty: T): T => (bootIsDemo ? demoSeed : empty);

  // State initialization
  const [currentUser, setCurrentUser] = useState<UserProfile>(() =>
    loadLocal('currentUser', INITIAL_PROFILES.student)
  );

  // Session validation loading state (true while checking real tokens / stored session)
  const [isAuthLoading, setIsAuthLoading] = useState<boolean>(true);

  // Real authentication flag — true only after a successful sign-in / sign-up.
  // The INITIAL value is deliberately conservative in Supabase mode: the boot
  // effect below decides what the visitor actually has (a real Supabase session,
  // a device-only fallback session, or nothing) and stamps `sessionBacking`.
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() =>
    getStorageModeFromConfig() === 'supabase' ? false : !!restoreLocalSession()
  );

  /**
   * WHAT the signed-in shell is backed by (see AppContextType.sessionBacking).
   *
   * The bug this exists to prevent — "website apne aap logout ho jaata hai":
   * the shell said "signed in" while nothing server-verifiable existed, and the
   * session watchdog read that exact state as "the server rejected this
   * session" and logged the user out. Both readings were defensible on their
   * own. Only an explicit record of WHICH KIND of session we hold makes the two
   * agree, so the watchdog can never again mistake a device-only session for a
   * dead account.
   */
  const [sessionBacking, setSessionBacking] = useState<'supabase' | 'local' | 'none'>(() =>
    getStorageModeFromConfig() === 'supabase' ? 'none' : restoreLocalSession() ? 'local' : 'none'
  );
  /** Mirror for interval/event closures, which must read the LATEST value. */
  const sessionBackingRef = useRef(sessionBacking);
  /**
   * Set while an account wipe is in flight. The institution write-through
   * effect must stay silent for the rest of that render cycle, or it writes the
   * deleted admin's school (or an empty scaffold) back to the shared
   * `sc_institution` key the moment `signout()` swaps in the guest profile.
   * Cleared on the next successful sign-in (`applyAuthResult`).
   */
  const suppressInstitutionSaveRef = useRef(false);
  /** Signed in on this device but no Supabase session behind it (yet). */
  const [isSessionDegraded, setIsSessionDegraded] = useState(false);

  /**
   * THE DEMO STATE (declared up here so the platform-admin verdict below can be
   * keyed to the OWNER of the demo rather than to the persona being worn).
   */
  const [demo, setDemo] = useState<DemoUiState>({
    canUseDemo: false,
    dataset: null,
    migrationMissing: false,
    activeLens: null,
    loading: false,
    error: '',
    progress: '',
    ownerId: '',
    ownerEmail: '',
  });

  /** The profile to restore when the lens ends. Null while no lens is active. */
  const realProfileRef = useRef<UserProfile | null>(null);
  /**
   * The signed-in account, always current.
   *
   * `removeDemoSchool` has an empty dependency list (it must stay stable for the
   * sidebar), so reading `currentUser` directly would capture whatever the FIRST
   * render saw — a boot profile that may be null, or a demo persona. That is how
   * a per-account key ends up cleared for the wrong account.
   */
  const realUserIdRef = useRef<string>('');
  /** Read by async callbacks that must not close over a stale lens. */
  const demoLensRef = useRef<DemoLens | null>(null);
  demoLensRef.current = demo.activeLens;
  /**
   * WHICH DEMO SCHOOL IS ALREADY ON SCREEN (by owner id).
   *
   * The bootstrap effect below re-hydrates every collection when the identity
   * changes — that is right for a real account switch and wrong for a lens
   * switch inside one demo. Switching Principal → Teacher → Principal changes
   * `currentUser.id` (personas have their own ids), so the effect ran again and
   * re-seeded the app from `demoAppData()` — the pristine generated school —
   * throwing away the batch/paper/register the visitor had just created. That
   * is the "tab change karta hoon to data reset ho jaata hai" report.
   *
   * The school's data is the same for all four lenses, so one hydration per
   * owner is enough; a new owner (or a rebuilt school) clears this.
   */
  const demoHydratedRef = useRef<string | null>(null);
  /**
   * Which render committed the last demo seed.
   *
   * The seed effect calls `setInstitution(...)` etc., but this same commit's
   * OTHER effects still read the state from BEFORE those setters ran — which,
   * at boot, is the real account's placeholder (`Independent Candidate`, Apex in
   * the dev seed). A write-through effect that runs in that commit would copy
   * the placeholder into the demo store and call it the visitor's work. Tagging
   * the commit lets the mirror step skip exactly that one pass (StrictMode's
   * double-invoke included: both calls share the same render).
   */
  const renderTickRef = useRef(0);
  renderTickRef.current += 1;
  const demoSeedTickRef = useRef(-1);
  /**
   * The first mirror after a seed ADOPTS the seed instead of journalling it.
   *
   * Seeding runs the app's own transforms over the generated rows
   * (`dropRetiredRecords`, `normalizeInstitution`), which allocate fresh arrays;
   * a plain reference comparison would call those "edits" and write ~600 KB of
   * untouched demo data into the journal. Only real changes after that are
   * recorded, which keeps the journal in the tens of kilobytes.
   */
  const demoAdoptRef = useRef(false);
  /** The profile on screen right now (persona or real), for async guards. */
  const currentUserRef = useRef<UserProfile | null>(null);
  currentUserRef.current = currentUser;

  /**
   * The server's admin verdict is tagged with the exact signed-in identity that
   * was checked. If accounts switch, the previous account's UI capability is
   * not reused while the next status request is pending.
   *
   * Inside a demo lens `currentUser` is a PERSONA, but the console is the real
   * account's capability — and the server agrees: `/api/platform-admin/*` is
   * exempt from the lens. So the verdict is keyed to the owner while a lens is
   * active, and to the signed-in account otherwise.
   */
  const platformAdminAccount = platformAdminAccountFor(currentUser, {
    activeLens: demo.activeLens,
    ownerId: demo.ownerId,
    ownerEmail: demo.ownerEmail,
  });
  const platformAdminIdentity = `${platformAdminAccount.id}:${platformAdminAccount.email.trim().toLowerCase()}`;
  const [platformAdminStatus, setPlatformAdminStatus] = useState<{ identity: string; isAdmin: boolean }>({
    identity: '',
    isAdmin: false,
  });
  const platformAdmin = Boolean(
    isAuthenticated &&
    platformAdminStatus.identity === platformAdminIdentity &&
    platformAdminStatus.isAdmin
  );


  // Explicit local-only demo mode lets signed-in preview visitors inspect the
  // Admin shell. Production builds cannot enable it, and this flag never
  // authorizes a server request or replaces the real email allowlist.
  const platformAdminPreview = canUsePlatformAdminPreview({
    authenticated: isAuthenticated,
    platformAdmin,
    developmentBuild: import.meta.env.DEV,
    previewFlag: import.meta.env.VITE_PLATFORM_ADMIN_PREVIEW,
  });

  /** One place sets all three, so they can never disagree. */
  const noteSessionBacking = (kind: 'supabase' | 'local' | 'none') => {
    // Ref first: a watchdog tick can run before React re-renders.
    sessionBackingRef.current = kind;
    setSessionBacking(kind);
    // "Degraded" means: this build HAS a Supabase backend, but this session does
    // not. In local mode (no backend configured) a device session is the whole
    // story — nothing is degraded and no banner should claim otherwise.
    setIsSessionDegraded(kind === 'local' && getStorageModeFromConfig() === 'supabase');
  };

  // Seed from the address bar so a refresh or a shared link lands on the right
  // screen instead of always resetting to the dashboard.
  const [currentView, setCurrentViewState] = useState<AppView>(() => viewFromUrl() ?? 'dashboard');
  const [blockedView, setBlockedView] = useState<AppView | null>(null);
  // Set when a student taps Start on a paper that has not opened yet (043).
  const [testPaperNotice, setTestPaperNotice] = useState<string | null>(null);
  // True while `test_paper()` is in flight — the engine shows "loading the
  // paper" instead of its "this test has no questions" error card.
  const [testPaperLoading, setTestPaperLoading] = useState(false);
  const dismissBlockedView = () => setBlockedView(null);
  // F2: the ONLY navigation entry point. Cross-role views (?view= deep links
  // included — popstate flows through here too) land on the role home instead
  // of rendering a foreign portal. Internal callers keep working unchanged:
  // every in-app navigation already targets a view its own role owns, except
  // logout (logged-out → LoginPage shows regardless), which uses the raw
  // setter directly — see logoutAccount.
  const setCurrentView = React.useCallback(
    (view: AppView) => {
      const role = currentUser.role;
      // The USER-aware rule: a founder (an admin who also teaches) may open the
      // teaching desk on top of the campus console. A plain admin still cannot
      // — the role map is unchanged, the founder flag only adds the teaching
      // screens for that one account. See `isViewAllowedForUser`.
      if (isViewAllowedForUser(currentUser, view) && trackViewAllowed(view, currentUser)) {
        setCurrentViewState(view);
        // A legitimate navigation is exactly when the refusal notice has done
        // its job. (Clearing it from the correction effect instead would wipe it
        // on the very redirect below, in the same batch, so nobody ever reads it.)
        setBlockedView(null);
        return;
      }
      // Refused: land on the role home, and correct the ADDRESS BAR too. The URL
      // sync effect keys on `currentView`, and a refusal often leaves it unchanged
      // (a student on their own dashboard typing a staff link), so without this
      // the URL keeps advertising a portal that is not rendered — it "survives" a
      // refresh into the same refusal, and every attempt leaves a history entry
      // to Back through. `replace` so the bogus entry is overwritten, not stacked.
      const home = ROLE_HOME[role];
      setCurrentViewState(home);
      setBlockedView(view);
      syncViewToUrl(home, { replace: true });
    },
    // The whole profile is a dependency on purpose: the founder flag lives on
    // it, so a profile that gains (or loses) the flag must re-bind this guard
    // — otherwise the teaching desk would stay closed (or open) until a reload.
    [currentUser]
  );
  /* ---------------------------------------------------------------------- */
  /* Demo school                                                             */
  /* ---------------------------------------------------------------------- */

  /**
   * The demo is an ACCOUNT-WIDE sandbox, not a mode of the session:
   *  - the server decides whether this account may have one (`canUseDemo`),
   *  - the lens decides which persona the screens show,
   *  - `realProfileRef` is who to give the app back to when the lens ends.
   *
   * Nothing here grants access. If `canUseDemo` is false the button is hidden
   * AND `/api/demo/seed` answers 403 — a hidden button is not the security
   * boundary, the server is.
   */

  /** The persona row → the shape every screen already reads. */
  const personaToProfile = (persona: {
    id: string;
    name: string;
    email: string;
    role: string;
    schoolConnectId: string;
    avatar?: string;
    targetExam?: string;
    standardClass?: string;
    institutionId: string;
    institutionName: string;
    linkedChildIds?: string[];
    instituteDesignation?: string;
    notificationPrefs?: Record<string, boolean>;
  }): UserProfile =>
    ({
      id: persona.id,
      name: persona.name,
      email: persona.email,
      role: persona.role as UserRole,
      accountType: 'institution',
      schoolConnectId: persona.schoolConnectId,
      avatar: persona.avatar || '',
      targetExam: (persona.targetExam || undefined) as ExamType | undefined,
      standardClass: persona.standardClass || undefined,
      institutionId: persona.institutionId,
      institutionName: persona.institutionName,
      linkedChildIds: persona.linkedChildIds || [],
      instituteDesignation: (persona.instituteDesignation || undefined) as InstituteDesignation | undefined,
      notificationPrefs: persona.notificationPrefs || undefined,
    }) as UserProfile;

  /**
   * Is a DEMO persona the profile on screen?
   *
   * Hydration runs asynchronously and often finishes AFTER a lens was entered
   * (a token refresh, a retried profile read, the local session restore). Every
   * one of those paths ends in `setCurrentUser(realProfile)`, which silently
   * replaced the persona with the owner's account while the demo strip still
   * claimed "Principal". The visible result was a reload inside the demo that
   * dumped the visitor on their own student dashboard. Those setters ask this
   * first and leave a persona alone.
   */
  const demoPersonaOnScreen = (): boolean =>
    Boolean(demoLensRef.current) || isDemoUser(currentUserRef.current);

  const demoHomeFor = (lens: DemoLens): AppView =>
    lens === 'admin' ? 'institution-portal' : lens === 'teacher' ? 'teacher-portal' : lens === 'parent' ? 'parent-mirror' : 'dashboard';

  /**
   * Wear a lens. `ownerId` is the REAL account id, captured before the swap —
   * the demo session is stored against it so it can never follow a different
   * login into their screens.
   */
  const enterDemoLens = useCallback(
    async (lens: DemoLens, ownerId: string, ownerEmail: string): Promise<{ ok: boolean; message?: string }> => {
      /**
       * LOCAL. The persona comes from `demoLocalStore`, which built the whole
       * school in this browser — no fetch, no 409, no database. That is what
       * finally ended "koi bhi profile par click kar raha hoon, kuch nahi ho
       * raha": there is no server answer left to be missing.
       */
      const school = demoStoreLoaded(ownerId) ? currentDemoSchool(ownerId) : ensureDemoStore(ownerId);
      const persona = school?.personas?.[lens];
      if (!persona) {
        setDemo((prev) => ({
          ...prev,
          activeLens: null,
          error: 'The demo school is not loaded in this browser. Tap Load demo school.',
        }));
        return { ok: false, message: 'The demo school is not loaded here.' };
      }
      const profile = personaToProfile(persona);
      // Optimistic refs: hydration that lands in the same tick must already see
      // that a persona is on screen.
      demoLensRef.current = lens;
      currentUserRef.current = profile;
      setCurrentUser((previous) => {
        if (!realProfileRef.current) realProfileRef.current = previous;
        return profile;
      });
      writeDemoSession({
        lens,
        ownerId,
        institutionCode: persona.institutionId,
        schoolName: persona.institutionName,
        personaId: persona.id,
      });
      setDemo((prev) => ({
        ...prev,
        activeLens: lens,
        ownerId,
        ownerEmail,
        error: '',
        progress: '',
        // A restored lens (page reload) never went through `loadDemoSchool`, so
        // it had no dataset — and the card, which needs one, disappeared. Paint
        // the same summary the Load path paints.
        canUseDemo: true,
        dataset: prev.dataset || {
          id: school?.datasetId || '',
          institutionCode: school?.institutionCode || '',
          schoolName: school?.schoolName || 'Demo school',
          counts: school?.counts || {},
          stages: {},
          ready: true,
          failures: [],
          createdAt: new Date().toISOString(),
        },
      }));
      /**
       * Navigate on the NEXT task, not in this commit.
       *
       * The role guard runs as an effect of the same render and still sees the
       * PROFILE FROM BEFORE the swap (React committed `setCurrentUser` and
       * `setCurrentView` together). `teacher-portal` is not a student's screen,
       * so the guard bounced the new persona straight back to `dashboard` — and
       * a teacher cannot open a student dashboard, so the visitor landed on a
       * "that screen stayed locked" notice every time they switched lens.
       * By the next task the persona is the current user and its own home is
       * allowed, so the switch lands where it should.
       */
      const home = demoHomeFor(lens);
      setCurrentViewState(home);
      syncViewToUrl(home, { replace: true });
      setTimeout(() => {
        if (demoLensRef.current !== lens) return;
        setBlockedView(null);
        setCurrentViewState(home);
        syncViewToUrl(home, { replace: true });
      }, 0);
      return { ok: true };
    },
    // `personaToProfile`/`demoHomeFor` are pure; the setters are stable.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  /**
   * Put the REAL account's profile in place — unless a demo persona owns the
   * screen.
   *
   * Every auth path (boot, token refresh, a retried profile read, a focus-time
   * session check) ends in "here is the real user". Calling `setCurrentUser`
   * with it inside a demo replaced the persona with the owner's own account:
   * the visitor saw their student dashboard flash and the lens re-apply, which
   * read as "account refresh ho gaya". This is the single gate every one of
   * those paths now goes through — see `planRealProfileAdoption`.
   */
  const adoptRealProfile = useCallback(
    (profile: UserProfile): void => {
      const stored = readDemoSession();
      const personaOnScreen =
        Boolean(demoLensRef.current) || String(currentUserRef.current?.id || '').startsWith('demo_');
      const plan = planRealProfileAdoption({
        personaOnScreen,
        ownerId: String(realProfileRef.current?.id || stored?.ownerId || ''),
        realId: String(profile?.id || ''),
        stored,
      });

      if (plan === 'keep-persona') {
        // Keep the persona exactly as it is; only the profile "Exit demo"
        // restores gets freshened.
        realProfileRef.current = profile;
        return;
      }
      if (plan === 'restore-lens' && stored) {
        // A reload inside the demo: reseat the lens now, before the owner's
        // dashboard paints even once.
        realProfileRef.current = profile;
        void enterDemoLens(stored.lens, stored.ownerId, profile.email || '');
        return;
      }
      setCurrentUser(profile);
    },
    [enterDemoLens]
  );

  /**
   * What this account may do.
   *
   * ACCESS is still the server's decision (`/api/demo/status`) — it is a product
   * gate, not a data source. But the SCHOOL now lives in this browser, so:
   *
   *   • a loaded local demo always shows its card, even with the backend down;
   *   • the last "yes" is remembered, so a failed status call cannot take the
   *     demo away from an account that was already allowed.
   */
  const refreshDemoStatus = useCallback(async () => {
    if (!isAuthenticated) {
      setDemo((prev) => (prev.canUseDemo ? { ...prev, canUseDemo: false, dataset: null } : prev));
      return;
    }
    /**
     * WHOSE demo permission is this?
     *
     * `currentUser` is the seeded guest profile for the first paint
     * (`user_stu_1`) and a PERSONA while a lens is active. Asking the server
     * for the guest's permission wrote "not allowed" over a demo that had just
     * loaded, and it hid the card for the rest of the session. Only a real,
     * non-demo profile may answer.
     */
    if (isDemoUser(currentUser)) return;
    const ownerId =
      realProfileRef.current?.id ||
      (currentUser?.id && currentUser.id !== INITIAL_PROFILES.student.id ? currentUser.id : '');
    if (!ownerId) return;

    // Owner-scoped: a demo session left by a previous login must not build a
    // school for this account.
    const localLoaded = demoStoreLoaded(ownerId);
    const school = localLoaded ? currentDemoSchool(ownerId) : null;
    const localDataset: DemoDatasetSummary | null = school
      ? {
          id: school.datasetId,
          institutionCode: school.institutionCode,
          schoolName: school.schoolName,
          counts: school.counts,
          stages: {},
          ready: true,
          failures: [],
          createdAt: new Date().toISOString(),
        }
      : null;

    const remembered = readDemoAllowed(ownerId);

    // Paint the local truth FIRST: the demo works without the network, so its
    // card must not wait for one.
    setDemo((prev) => ({
      ...prev,
      ownerId,
      canUseDemo: remembered || localLoaded || prev.canUseDemo,
      dataset: localDataset || prev.dataset,
      migrationMissing: false,
    }));

    // Then confirm the permission with the server (and pick up legacy rows a
    // previous version may have left in the database so they can be removed).
    const status = await fetchDemoStatus();
    if (status.canUseDemo) rememberDemoAllowed(ownerId);
    setDemo((prev) => ({
      ...prev,
      ownerId,
      /**
       * A slow status answer must never take away a demo that is already on
       * screen. `prev` is read at write time, so a lens entered while the
       * request was in flight keeps its card.
       */
      canUseDemo: status.canUseDemo || remembered || localLoaded || prev.canUseDemo || Boolean(prev.dataset),
      dataset: localDataset || prev.dataset || status.dataset,
      migrationMissing: false,
    }));
  }, [isAuthenticated, currentUser?.id]);

  /**
   * Broken pictures heal themselves — everywhere, once.
   *
   * Uploads live in a private bucket and are served as time-boxed signed URLs,
   * but the URL is what gets saved on an avatar, an institution logo/banner or a
   * book cover. Those records outlive the signature, so the face of every
   * teacher in the app turned into a blank box after the window elapsed.
   * Chat bubbles already re-signed on click; nothing else ever did.
   *
   * One capture-phase listener (the `error` event does not bubble) re-signs the
   * object and retries once per element, so no call site has to know that an
   * `<img src>` can expire. Anything that is not an upload URL — data:, blob:, a
   * plain link — is left untouched.
   */
  useEffect(() => {
    const onImageError = (event: Event) => {
      const target = event.target as HTMLImageElement | null;
      if (!target || target.tagName !== 'IMG') return;
      void healBrokenImage(target);
    };
    document.addEventListener('error', onImageError, true);
    return () => document.removeEventListener('error', onImageError, true);
  }, []);

  /**
   * Boot: a stored lens belongs to this account, so resume it. This is what
   * makes a reload land back inside the school instead of showing the persona's
   * old screens with the real account's data.
   */
  useEffect(() => {
    if (!isAuthenticated) return;
    const stored = readDemoSession();
    if (!stored) return;
    // Still inside the lens the visitor chose? Nothing to do.
    if (demo.activeLens === stored.lens && isDemoUser(currentUser)) return;
    /**
     * Re-apply, not just "enter on boot".
     *
     * Hydration is asynchronous and can finish AFTER the lens was restored (a
     * token refresh, a retried profile read, the local session restore). Those
     * paths end in `setCurrentUser(realProfile)`, so a reload inside the demo
     * landed on the owner's own dashboard while the demo strip still said
     * "Principal". Re-applying the stored lens whenever the real profile wins
     * makes the restore self-heal instead of depending on which promise
     * resolved last.
     */
    const realId = isDemoUser(currentUser) ? stored.ownerId : String(currentUser?.id || '');
    if (!realId || stored.ownerId !== realId) return;
    const ownerEmail = isDemoUser(currentUser) ? demo.ownerEmail : currentUser?.email || '';
    void enterDemoLens(stored.lens, realId, ownerEmail);
  }, [isAuthenticated, currentUser, demo.activeLens, demo.ownerEmail, enterDemoLens]);

  /**
   * Sign-out tears the DEMO down but keeps its ticket.
   *
   * The demo school lives in a module-level store, not in React state, so
   * signing out did not remove it: the next account to sign in on the same tab
   * found `readDemoTable()` answering with the previous visitor's fake school
   * (349 profiles, a register, assignments) for an account that had never been
   * granted the demo. Clearing the in-memory store makes every demo read fall
   * back to that account's own data.
   *
   * The session ticket is deliberately NOT removed: a transient auth blip must
   * not cost the visitor their lens, and the ticket is owner-scoped — another
   * account can never pick it up (`demoStoreLoaded(ownerId)` refuses it), so
   * signing back in as the same owner restores the school and the role.
   */
  const wasAuthenticatedRef = useRef(false);
  useEffect(() => {
    if (isAuthenticated) {
      wasAuthenticatedRef.current = true;
      return;
    }
    // First paint is signed out by definition; there is nothing to tear down
    // yet, and clearing here would wipe a demo that is about to be restored.
    if (!wasAuthenticatedRef.current) return;
    wasAuthenticatedRef.current = false;
    demoLensRef.current = null;
    realProfileRef.current = null;
    demoHydratedRef.current = null;
    clearDemoStore();
    setDemo((prev) =>
      prev.activeLens || prev.dataset
        ? { ...prev, activeLens: null, ownerEmail: '', dataset: null, progress: '', error: '' }
        : prev
    );
  }, [isAuthenticated]);

  /** Sign-in / sign-out / account switch → re-ask. */
  useEffect(() => {
    if (!isAuthenticated) return;
    if (demo.activeLens) return; // already inside; owner is pinned
    void refreshDemoStatus();
    // `currentUser.id` changes on sign-in, which is exactly when to re-ask.
  }, [isAuthenticated, currentUser?.id, demo.activeLens, refreshDemoStatus]);

  /**
   * Load the demo school — ENTIRELY in this browser.
   *
   * Four versions of this button failed, and each failure had the same shape: the
   * demo's first job was to satisfy a database (a migration, a CHECK, a deadline,
   * `profiles_school_connect_id_format`) before it could show the product. It no
   * longer has that job. `ensureDemoStore` runs the pure builder (~13 ms), which
   * produces the same rows the seeder used to write, and the lenses read them
   * from memory. No request, so nothing to time out; no table, so nothing to be
   * missing; no constraint, so nothing to violate.
   */
  const loadDemoSchool = useCallback(async (): Promise<{ ok: boolean; message?: string }> => {
    const ownerId = realProfileRef.current?.id || currentUser?.id || '';
    if (!ownerId) return { ok: false, message: 'Sign in first.' };
    // "Load demo school" is an explicit rebuild: drop the previous school's
    // hydration flag so the fresh dataset is seeded (its journal, if any, is
    // replayed on top by `ensureDemoStore`).
    demoHydratedRef.current = null;
    setDemo((prev) => ({ ...prev, loading: true, error: '', progress: 'Building the school…' }));

    let school: ReturnType<typeof ensureDemoStore>;
    try {
      school = ensureDemoStore(ownerId);
    } catch (err) {
      setDemo((prev) => ({
        ...prev,
        loading: false,
        progress: '',
        error: `The demo school could not be built: ${(err as Error)?.message || 'unknown error'}`,
      }));
      return { ok: false, message: 'The demo school could not be built.' };
    }

    setDemo((prev) => ({
      ...prev,
      loading: false,
      progress: '',
      canUseDemo: true,
      dataset: {
        id: school.datasetId,
        institutionCode: school.institutionCode,
        schoolName: school.schoolName,
        counts: school.counts,
        stages: {},
        ready: true,
        failures: [],
        createdAt: new Date().toISOString(),
      },
    }));
    rememberDemoAllowed(ownerId);

    const entered = await enterDemoLens('admin', ownerId, realProfileRef.current?.email || currentUser?.email || '');
    if (!entered.ok) {
      setDemo((prev) => ({
        ...prev,
        loading: false,
        error: entered.message || 'The demo loaded but could not be opened.',
      }));
      return entered;
    }
    return { ok: true };
  }, [currentUser?.id, enterDemoLens]);

  const exitDemoLens = useCallback(() => {
    const real = realProfileRef.current;
    realProfileRef.current = null;
    demoHydratedRef.current = null;
    demoLensRef.current = null;
    clearDemoSession();
    setDemo((prev) => ({ ...prev, activeLens: null, ownerEmail: '' }));
    if (real) {
      setCurrentUser(real);
      setCurrentViewState(ROLE_HOME[real.role] || 'dashboard');
    }
  }, []);

  /**
   * Wear another lens.
   *
   * Local and synchronous underneath (the personas were built with the school),
   * so there is nothing left to fail — the old version could answer 409 here and
   * leave every button dead.
   */
  const switchDemoLens = useCallback(
    async (lens: DemoLens): Promise<{ ok: boolean; message?: string }> => {
      if (demoLensRef.current === lens) return { ok: true };
      const ownerId = realProfileRef.current?.id || currentUser?.id || '';
      if (!ownerId) return { ok: false, message: 'The demo is not loaded.' };
      // `realProfileRef` holds the real profile once a lens is active; before
      // that, the current user IS the real account.
      const ownerEmail = realProfileRef.current?.email || currentUser?.email || '';
      return enterDemoLens(lens, ownerId, ownerEmail);
    },
    [currentUser?.id, enterDemoLens]
  );

  // Track the REAL account id for callbacks that intentionally have no deps.
  // A persona (`demo_…`) is skipped: it is a lens, not the account.
  useEffect(() => {
    if (currentUser?.id && !isDemoUser(currentUser)) realUserIdRef.current = currentUser.id;
  }, [currentUser]);

  const removeDemoSchool = useCallback(async (): Promise<{ ok: boolean; message?: string }> => {
    setDemo((prev) => ({ ...prev, loading: true, error: '' }));
    /**
     * LOCAL first — removing the demo must never depend on the network.
     *
     * The server call is kept only to clean up rows written by an OLDER version
     * of the app (before the demo moved into this browser). It is best-effort:
     * a failure changes nothing the visitor can see, and
     * `supabase/DELETE_DEMO_DATA.sql` is the operator's way to purge the rest.
     */
    demoHydratedRef.current = null;
    clearDemoStore();
    forgetDemoAllowed(realProfileRef.current?.id || realUserIdRef.current);
    // Fire-and-forget: this only cleans rows written by an OLDER version. The
    // visitor's "Remove" must be instant, not a 30-second wait on a network.
    void removeDemoSchoolApi().catch(() => undefined);
    if (realProfileRef.current) {
      const real = realProfileRef.current;
      realProfileRef.current = null;
      clearDemoSession();
      setDemo((prev) => ({ ...prev, activeLens: null, ownerEmail: '' }));
      setCurrentUser(real);
      setCurrentViewState(ROLE_HOME[real.role] || 'dashboard');
    } else {
      clearDemoSession();
      setDemo((prev) => ({ ...prev, activeLens: null, ownerEmail: '' }));
    }
    setDemo((prev) => ({ ...prev, loading: false, dataset: null, error: '', canUseDemo: false }));
    return { ok: true };
  }, []);

  // QA-STU-11 (2026-09-14 student sweep): the exam a student is working towards
  // used to live in the device-wide `sc_currentExam`, so whoever signed in next
  // on a shared lab machine was quietly answering for the previous student's
  // exam — and every exam-filtered list they opened was filtered by it. Same
  // per-account rule as `institution` above: real users get their own bucket,
  // the demo profile keeps the shared key so the sandbox is unchanged.
  const [currentExam, setCurrentExamState] = useState<ExamType>(() =>
    loadLocal(bootIsDemo || !bootProfile ? 'currentExam' : `currentExam_${bootProfile.id}`, 'JEE Main')
  );
  /**
   * THE view switch. Which exam's screens this session is looking at — PYQ
   * Explorer, Test Series, Study, syllabus — every screen follows it.
   *
   * Prep track (2026-10-15): **it never writes the profile.** The previous
   * single-field design wrote `targetExam` here, so looking at another exam
   * silently REPLACED the one the student was preparing for. Writing the track
   * from a switch is wrong for the same reason even when it only adds: a JEE
   * student who opens NEET once out of curiosity was then permanently enrolled
   * in NEET, and the navbar counted it as one of "your exams".
   *
   * The choice is still remembered per account (the `currentExam_<uid>`
   * device key below), so a refresh keeps the view — it just stays a VIEW.
   * Nothing here is reachable by a school-only student: their prep list is
   * empty, so `seesPYQ` hides the switcher entirely (`trackRules`).
   */
  const setCurrentExam = (exam: ExamType) => {
    setCurrentExamState(exam);
  };

  /**
   * Prep-track ENROLMENT — the explicit "I am also preparing for this" action
   * (navbar → "Add another exam", and the profile chips go through
   * `updateStudentTrack`).
   *
   * The exam goes to the HEAD of the list: `trackRules.effectiveExamFor` reads
   * the head as the profile's active exam, and the profile→currentExam sync
   * effect re-derives from it, so appending instead would have been reverted on
   * the next profile change and the switcher would look dead. A second exam
   * still JOINS the list — nothing is overwritten.
   */
  const enrollExam = (exam: ExamType) => {
    setCurrentExamState(exam);
    if (currentUser?.role !== 'student') return;
    const enrolled = enrolledExamsFor(currentUser);
    const nextList = [exam, ...enrolled.filter((e) => e !== exam)];
    const listChanged =
      !Array.isArray(currentUser.enrolledExams) ||
      nextList.length !== currentUser.enrolledExams.length ||
      nextList.some((e, i) => e !== currentUser.enrolledExams?.[i]);
    if (currentUser.targetExam !== exam || listChanged) {
      updateUserProfile({ targetExam: exam, enrolledExams: nextList });
    }
  };

  /**
   * Class is part of the exam decision: a student moved to Class 1–8 has no
   * entrance track, so the profile's exam is re-derived from the class (see
   * trackRules.effectiveExamFor) and written back — otherwise a stale
   * "JEE Main" from signup keeps driving every exam-scoped screen.
   *
   * Prep track: `enrolledExams` is the source of truth when the caller supplies
   * it. Moving a student into Class 1–8 (or choosing "no exam" in their
   * profile) clears the prep list, so the app stops showing an exam they are no
   * longer preparing for — which is the whole point of a separate school track.
   */
  const updateStudentTrack = (updates: Partial<UserProfile>) => {
    const nextClass = updates.standardClass ?? currentUser.standardClass;
    const explicitList = Array.isArray(updates.enrolledExams)
      ? updates.enrolledExams
      : undefined;
    const nextExam = explicitList
      ? explicitList[0]
      : (updates.targetExam ?? currentUser.targetExam);
    const patch: Partial<UserProfile> = { ...updates };
    // A junior class has no entrance track at all.
    const juniorClass = !!nextClass && !canSelectExam(nextClass);
    if (explicitList) {
      patch.enrolledExams = juniorClass ? [] : explicitList;
    } else if (juniorClass && hasExamTrack(currentUser)) {
      patch.enrolledExams = [];
    }
    const resolved = effectiveExamFor({
      standardClass: nextClass,
      targetExam: juniorClass ? undefined : nextExam,
      enrolledExams: patch.enrolledExams,
    });
    if (resolved && resolved !== patch.targetExam) patch.targetExam = resolved;
    updateUserProfile(patch);
    if (resolved) setCurrentExamState(resolved);
  };

  const [institution, setInstitution] = useState<Institution>(() =>
    loadLocal(
      bootIsDemo || !bootProfile ? 'institution' : `institution_${bootProfile.id}`,
      seedIfDemo(INITIAL_INSTITUTION, EMPTY_INSTITUTION)
    )
  );

  /**
   * The batches THIS teacher teaches, when they teach for somebody else.
   *
   * A faculty member cannot read the institute row (RLS keeps `institution_profile`
   * to its owner), so their batches are fetched by a narrow server route that
   * returns only their own batches and the students in them. The owner of an
   * institute reads the same batches from the row they already own.
   */
  const [linkedBatches, setLinkedBatches] = useState<Batch[]>([]);
  const [linkedBatchStudents, setLinkedBatchStudents] = useState<EnrolledStudent[]>([]);

  const [tests, setTests] = useState<Test[]>(() =>
    dropRetiredRecords(loadLocal(bootIsDemo ? 'tests' : `tests_${bootProfile?.id}`, seedIfDemo(INITIAL_TESTS, [] as Test[])))
  );

  const [activeTest, setActiveTest] = useState<Test | null>(null);
  const [currentAttempt, setCurrentAttempt] = useState<TestAttempt | null>(() =>
    bootIsDemo ? loadLocal('currentAttempt', INITIAL_TEST_ATTEMPTS[0]) : null
  );

  const [testAttempts, setTestAttempts] = useState<TestAttempt[]>(() =>
    loadLocal(bootIsDemo ? 'testAttempts' : `testAttempts_${bootProfile?.id}`, seedIfDemo(INITIAL_TEST_ATTEMPTS, [] as TestAttempt[]))
  );

  /**
   * LOCAL-mode linked-child mirror (C2/C6): each linked child's OWN syllabus +
   * attempts, read from their on-device buckets and keyed by child SC-ID. A
   * parent's context `syllabus`/`testAttempts` are always the parent's own rows
   * in local mode, so without this the dashboard showed the parent's data (or
   * zeros) under the child's name. Empty for non-parents and in Supabase mode,
   * where RLS already scopes those collections to the child.
   */
  const [childMirror, setChildMirror] = useState<Record<string, { syllabus: SyllabusChapter[]; testAttempts: TestAttempt[] }>>({});
  const refreshChildMirror = useCallback(() => {
    if (currentUser.role !== 'parent' || getStorageModeFromConfig() === 'supabase') {
      setChildMirror((prev) => (Object.keys(prev).length ? {} : prev));
      return;
    }
    // Roster = linked codes + accepted requests (either may lag the other).
    // `childId` holds a UID in local mode, so only code-shaped values qualify.
    const codes = new Set<string>();
    for (const c of currentUser.linkedChildIds || []) {
      const clean = (c || '').trim().toUpperCase();
      if (/^SC-STU-\d+$/.test(clean)) codes.add(clean);
    }
    for (const r of currentUser.sentChildRequests || []) {
      if (r.status !== 'accepted') continue;
      for (const v of [r.studentSchoolConnectId, r.childId]) {
        const clean = (v || '').trim().toUpperCase();
        if (/^SC-STU-\d+$/.test(clean)) codes.add(clean);
      }
    }
    const next: Record<string, { syllabus: SyllabusChapter[]; testAttempts: TestAttempt[] }> = {};
    for (const code of codes) {
      const snap = readLinkedChildLocalSnapshot(code);
      next[code] = { syllabus: snap.syllabus, testAttempts: snap.testAttempts };
    }
    setChildMirror(next);
  }, [currentUser.role, currentUser.linkedChildIds, currentUser.sentChildRequests]);
  // Re-read whenever the roster can have changed (sign-in, link, accept, unlink).
  useEffect(() => {
    refreshChildMirror();
  }, [refreshChildMirror, currentUser.id]);

  // L3: which conversation realtime presence is joined to (DoubtChatSystem sets
  // this to the open channel). Presence is per-conversation, never global.
  const [presenceChannelId, setPresenceChannelId] = useState<string | null>(null);
  const [dataSyncErrors, setDataSyncErrors] = useState<Record<string, { message: string; at: number }>>(
    () => getCollectionErrors()
  );
  // Incremented by `refreshSyncErrors` to force the hydration useEffect to
  // re-run (it includes this in its dependency array). Without this, "Retry"
  // just re-reads the SAME error map without actually re-fetching from the
  // backend — which is why the old banner showed the same error forever.
  const [syncRetryCount, setSyncRetryCount] = useState(0);
  // How many automatic retries have already run for the current failure set.
  // Reset as soon as nothing is failing; used for the capped exponential delay.
  const syncRetryAttemptRef = useRef(0);
  /**
   * Live view of the sync-error store.
   *
   * Every `recordCollectionError` / `clearCollectionError` publishes a new
   * snapshot, so a failing study/audit/write-through read now shows up without
   * waiting for one of the three old hand-picked "copy the map" moments — and a
   * later successful read removes it on its own. That single subscription is
   * what makes the banner self-healing instead of pinned until reload.
   */
  useEffect(() => {
    const unsubscribe = subscribeToCollectionErrors(() => setDataSyncErrors(getCollectionErrors()));
    // Catch anything recorded between the state initialiser and this effect.
    setDataSyncErrors(getCollectionErrors());
    return unsubscribe;
  }, []);
  /**
   * One connectivity source for REST polling, write-through and Realtime.
   * When the browser says it is offline we keep rendering the local cache and
   * open no doomed requests/sockets. Reconnect bumps hydration once so changes
   * made offline and remote changes missed during the outage catch up.
   */
  const [browserOnline, setBrowserOnline] = useState<boolean>(() => isBrowserOnline());
  const browserOnlineRef = useRef(browserOnline);
  useEffect(() => subscribeToBrowserNetwork((online) => {
    const wasOnline = browserOnlineRef.current;
    browserOnlineRef.current = online;
    setBrowserOnline(online);
    if (online && !wasOnline) {
      setSyncRetryCount((count) => count + 1);
      // Providers outside this context (study layer, audit, …) also have to
      // catch up after an outage, not just the collections hydrated here.
      requestSyncRecovery();
    }
  }), []);
  const refreshSyncErrors = () => {
    // Clear stale errors first so a successful re-fetch clears the banner.
    // `clearAllCollectionErrors` now publishes the empty snapshot itself.
    clearAllCollectionErrors();
    setSyncRetryCount((c) => c + 1);
    // Ask providers outside this context (study layer, audit panel, …) to
    // re-read too. Their errors were the ones Retry could never repair.
    requestSyncRecovery();
  };
  /**
   * Automatic repair loop.
   *
   * A schema/RLS failure used to require the user to notice the banner and press
   * Retry — and Retry only re-ran AppContext's own reads, so everything else
   * stayed broken. This keeps trying in the background with a capped,
   * exponentially growing delay (15s → 30s → 60s → 2min), and stops completely
   * when nothing is failing. A failure that heals itself never needs a click.
   *
   * The dependency is the SET of failing tables, not the error object: a
   * repeated writer refreshes its entry's timestamp, and re-arming on that
   * would push the retry forever into the future.
   */
  const syncFailingTablesKey = Object.keys(dataSyncErrors).sort().join('|');
  useEffect(() => {
    if (!syncFailingTablesKey) {
      syncRetryAttemptRef.current = 0;
      return;
    }
    // Offline or signed out: a retry now can only fail again. The browser's
    // `online` event already triggers a recovery pass.
    if (!browserOnline || !isAuthenticated) return;
    const attempt = syncRetryAttemptRef.current;
    const delay = Math.min(15_000 * 2 ** attempt, 120_000);
    const timer = window.setTimeout(() => {
      syncRetryAttemptRef.current = attempt + 1;
      requestSyncRecovery();
      setSyncRetryCount((c) => c + 1);
    }, delay);
    return () => window.clearTimeout(timer);
  }, [syncFailingTablesKey, browserOnline, isAuthenticated]);
  const [questions, setQuestions] = useState<Question[]>(() => {
    const cached = loadLocal<Question[]>(
      bootIsDemo ? 'questions' : `questions_${bootProfile?.id}`,
      seedIfDemo<Question[]>(SAMPLE_QUESTIONS, [])
    );
    // Older builds cached q_bio_1 ("NEET 2024 Main Paper") under real users.
    // Remove seed IDs before the first render, not only after account hydration.
    return bootIsDemo ? dropRetiredRecords(cached) : stripDemoRecords(cached, bootProfile);
  });

  const [syllabus, setSyllabus] = useState<SyllabusChapter[]>(() =>
    // ZERO-FAKE POLICY: real users start with EMPTY syllabus — no demo chapters.
    // Demo accounts keep INITIAL_SYLLABUS for sandbox. Real curriculum is
    // expected to come from platform content or admin uploads; if none, tracker
    // shows honest empty state instead of fake progress.
    loadLocal(
      bootIsDemo ? 'syllabus' : `syllabus_${bootProfile?.id}`,
      seedIfDemo(INITIAL_SYLLABUS, [] as SyllabusChapter[])
    )
  );

  const [studentSyllabusRecords, setStudentSyllabusRecords] = useState<StudentSyllabusProgress[]>(() =>
    loadLocal<StudentSyllabusProgress[]>(
      bootIsDemo ? 'studentSyllabusRecords' : `studentSyllabusRecords_${bootProfile?.id}`,
      seedIfDemo<StudentSyllabusProgress[]>(INITIAL_STUDENT_SYLLABUS_RECORDS, [])
    )
  );

  // Doubt Chat System state
  const [channels, setChannels] = useState<ChatChannel[]>(() =>
    loadLocal(bootIsDemo ? 'channels' : `channels_${bootProfile?.id}`, seedIfDemo(INITIAL_CHANNELS, [] as ChatChannel[]))
  );

  // QA-STU-11: the open chat channel likewise — a signed-out student's
  // conversation stayed open for the next person on the device.
  const [activeChannelId, setActiveChannelId] = useState<string>(() =>
    loadLocal(
      bootIsDemo || !bootProfile ? 'activeChannelId' : `activeChannelId_${bootProfile.id}`,
      'chan_stu_tch_phy'
    )
  );

  const [chatMessages, setChatMessages] = useState<Record<string, ChatMessage[]>>(() =>
    loadLocal(bootIsDemo ? 'chatMessages' : `chatMessages_${bootProfile?.id}`, seedIfDemo(INITIAL_CHAT_MESSAGES, {} as Record<string, ChatMessage[]>))
  );

  // --- Chat delivery state -------------------------------------------------
  // A message that never reached the backend used to be indistinguishable from
  // one that did: both rendered as a normal bubble. These three make the
  // difference visible and retryable.
  /** Ids this device has sent but has not yet seen persisted on the server. */
  const pendingOutgoingRef = useRef<Set<string>>(new Set());
  /** Own messages whose last write-through FAILED (shown with a ⚠️ + Retry). */
  const [failedMessageIds, setFailedMessageIds] = useState<string[]>([]);
  /** Same list, readable from stable callbacks (the auto-retry pump below). */
  const failedMessageIdsRef = useRef<string[]>([]);
  useEffect(() => {
    failedMessageIdsRef.current = failedMessageIds;
  }, [failedMessageIds]);
  /** Last chat write-through failure, with a plain-language message. */
  const [chatSyncError, setChatSyncError] = useState<{ message: string; at: number } | null>(null);
  /** Bumped by `retryChatSync()` so the write-through effect runs again. */
  const [chatSyncNonce, setChatSyncNonce] = useState(0);
  // Track the two subscriptions independently: one live socket must not mask
  // a failed channel or message stream, nor slow that stream's fallback poll.
  const [messageRealtimeStatus, setMessageRealtimeStatus] = useState<ChatStreamStatus>('connecting');
  const [channelRealtimeStatus, setChannelRealtimeStatus] = useState<ChatStreamStatus>('connecting');
  const chatRealtimeStatus = getStorageModeFromConfig() !== 'supabase'
    ? 'local'
    : !browserOnline
      ? 'offline'
      : chatRealtimeHealth(messageRealtimeStatus, channelRealtimeStatus);
  const retryChatSync = useCallback(() => {
    clearAllCollectionErrors();
    setChatSyncError(null);
    setSyncRetryCount((c) => c + 1);
    setChatSyncNonce((n) => n + 1);
    requestSyncRecovery();
  }, []);
  /** Remember an outgoing message id so a failed write can be flagged on it. */
  const trackOutgoingMessage = useCallback((id: string) => {
    if (id) pendingOutgoingRef.current.add(id);
  }, []);

  const [bookmarks, setBookmarks] = useState<BookmarkItem[]>(() =>
    loadLocal(bootIsDemo ? 'bookmarks' : `bookmarks_${bootProfile?.id}`, seedIfDemo(INITIAL_BOOKMARKS, [] as BookmarkItem[]))
  );

  const [dailyGoals, setDailyGoals] = useState<DailyGoal[]>(() =>
    loadLocal(bootIsDemo ? 'dailyGoals' : `dailyGoals_${bootProfile?.id}`, seedIfDemo(INITIAL_DAILY_GOALS, [] as DailyGoal[]))
  );

  const [ncertResources] = useState<NCERTResource[]>(() => seedIfDemo(INITIAL_NCERT_RESOURCES, [] as NCERTResource[]));

  // Teacher-authored marketplace items (real, persisted; NOT a hardcoded stub).
  const [marketplaceItems, setMarketplaceItems] = useState<ResourceItem[]>(() =>
    loadLocal<ResourceItem[]>(
      bootIsDemo ? 'marketplaceItems' : `marketplaceItems_${bootProfile?.id}`,
      seedIfDemo<ResourceItem[]>(INITIAL_MARKETPLACE_ITEMS, [])
    )
  );

  // Admin-managed lists (exams & classes). Defaults defined here so the app
  // works with no external config; admin can add/remove via Institution portal.
  // Curated catalog (see src/lib/examCatalog.ts): a single "Boards" option
  // replaces the per-class CBSE splits, 12th-level entrances are limited to
  // the ones students actually sit, and "Other" is the admin-extensible slot.
  const DEFAULT_EXAMS: ExamType[] = DEFAULT_EXAM_CATALOG;
  // B2 (extended): every school class is selectable — Class 1 through 12 —
  // plus Dropper/Graduate (institution batches keep whatever the admin
  // configures). Loaded catalogs merge ADDITIVELY with the defaults so old
  // accounts also see the new options without losing admin-added entries.
  const DEFAULT_CLASSES: string[] = DEFAULT_CLASS_CATALOG;
  const [exams, setExams] = useState<ExamType[]>(() =>
    mergeCatalogWithDefaults(loadLocal<ExamType[]>('exams', DEFAULT_EXAMS), DEFAULT_EXAMS)
  );
  const [classes, setClasses] = useState<string[]>(() =>
    mergeCatalogWithDefaults(loadLocal<string[]>('classes', DEFAULT_CLASSES), DEFAULT_CLASSES)
  );

  /**
   * Who may edit the GLOBAL exam/class catalog?
   *
   * Institution admins own it — their portal is where the manager originally
   * lived. The platform owner runs the same studio from the Admin Console, and
   * their capability comes from PLATFORM_ADMIN_EMAIL(S), NOT from a profile
   * role: an owner whose own profile says "student" was silently refused by the
   * old `role !== 'institution_admin'` gate while the UI still flashed success.
   * Both are allowed here; the server re-checks the caller, so this gate is UX
   * only.
   */
  const canManageCatalog = currentUser.role === 'institution_admin' || platformAdmin;

  /**
   * Persist one catalog change.
   *
   * Supabase mode goes through the server route first (service-role write,
   * capability re-verified) because RLS only accepts catalog writes from an
   * `institution_admin` profile. An institution admin falls back to the direct
   * client write if the route is missing (older deploy) — the one case RLS
   * accepts anyway. Local/demo mode has no backend: localStorage IS the store.
   */
  const persistCatalogChange = async (
    kind: 'exam' | 'class',
    action: 'add' | 'remove',
    value: string
  ): Promise<CatalogMutationResult> => {
    if (getStorageModeFromConfig() !== 'supabase') return { ok: true, message: '' };
    const collection = kind === 'exam' ? ('exams' as const) : ('classes' as const);
    const id = catalogEntryId(value);

    const remote = await mutatePlatformCatalog(kind, action, value, currentUser as unknown as Record<string, unknown>);
    if (remote.ok) return { ok: true, message: '' };
    // The direct client write is the institution admin's own RLS-allowed path.
    // Use it only when the server route itself could not answer (older deploy,
    // missing service key, stale API session) — never to override its verdict.
    const routeUnavailable =
      remote.code === 'NETWORK_ERROR' ||
      remote.code === 'FAILED' ||
      remote.code === 'BACKEND_NOT_CONFIGURED' ||
      remote.code === 'SESSION_EXPIRED';
    if (currentUser.role !== 'institution_admin' || !routeUnavailable) {
      return { ok: false, message: remote.message || 'Database me save nahi hua. Retry karein.' };
    }
    if (action === 'add') {
      const direct = await upsertCollectionResult(collection, [{ id, label: value }]);
      if (direct.ok) return { ok: true, message: '' };
      return { ok: false, message: direct.error || 'Database ne write reject kar diya.' };
    }
    const direct = await deleteRowResult(collection, id);
    if (direct.ok) return { ok: true, message: '' };
    return { ok: false, message: direct.error || 'Database se delete nahi hua.' };
  };

  /**
   * Persist one curriculum chapter (publish/edit/remove).
   *
   * Supabase mode: the server route re-verifies the caller (platform owner by
   * email, teacher, or institution admin) and writes with the service role.
   * Local/demo mode has no backend — localStorage IS the store, so the local
   * state update is the whole operation.
   */
  const persistSyllabusChapter = async (
    action: 'publish' | 'remove',
    payload: SyllabusChapter | string
  ): Promise<CatalogMutationResult> => {
    if (getStorageModeFromConfig() !== 'supabase') {
      return {
        ok: true,
        message:
          action === 'remove'
            ? 'Chapter delete ho gaya.'
            : `"${typeof payload === 'string' ? payload : payload.name}" publish ho gaya.`,
      };
    }
    const res = await mutatePlatformSyllabus(action, payload, currentUser as unknown as Record<string, unknown>);
    if (res.ok) {
      const authored = typeof payload === 'string' ? '' : payload.name;
      return {
        ok: true,
        message:
          action === 'remove'
            ? 'Chapter delete ho gaya — ab kisi student ko nahi dikhega.'
            : `"${authored}" publish ho gaya — students ko dikhne lagega.`,
      };
    }
    return { ok: false, message: res.message || 'Syllabus save nahi hua. Retry karein.' };
  };

  const addExam = async (exam: string): Promise<CatalogMutationResult> => {
    const trimmed = normalizeExamName(exam);
    if (!trimmed) return { ok: false, message: 'Type an exam name first (e.g. IIT JAM, GATE, Olympiad).' };
    if (trimmed.length > MAX_EXAM_NAME_LENGTH) {
      return { ok: false, message: `Keep the exam name under ${MAX_EXAM_NAME_LENGTH} characters.` };
    }
    if (!canManageCatalog) {
      return { ok: false, message: 'Only an institution admin or the platform admin can change the shared exam list.' };
    }
    if (exams.some((e) => normalizeExamName(e).toLowerCase() === trimmed.toLowerCase())) {
      return { ok: false, message: `"${trimmed}" is already in the list.` };
    }

    setExams((prev) => (prev.some((e) => normalizeExamName(e).toLowerCase() === trimmed.toLowerCase()) ? prev : [...prev, trimmed as ExamType]));
    const saved = await persistCatalogChange('exam', 'add', trimmed);
    if (!saved.ok) {
      // Never leave a row on screen that the database refused.
      setExams((prev) => prev.filter((e) => normalizeExamName(e).toLowerCase() !== trimmed.toLowerCase()));
      return saved;
    }
    logAdminAction('add_exam', 'exam_options', trimmed, undefined, { label: trimmed }, currentUser.id, currentUser.role);
    return { ok: true, message: `Exam "${trimmed}" added — sabhi dropdowns me live hai.` };
  };

  const removeExam = async (exam: string): Promise<CatalogMutationResult> => {
    const value = normalizeExamName(exam);
    if (!value) return { ok: false, message: 'That exam name is empty.' };
    if (!canManageCatalog) {
      return { ok: false, message: 'Only an institution admin or the platform admin can change the shared exam list.' };
    }
    const before = exams;
    setExams((prev) => prev.filter((e) => normalizeExamName(e).toLowerCase() !== value.toLowerCase()));
    const saved = await persistCatalogChange('exam', 'remove', value);
    if (!saved.ok) {
      setExams(before);
      return saved;
    }
    logAdminAction('remove_exam', 'exam_options', value, { label: value }, undefined, currentUser.id, currentUser.role);
    return { ok: true, message: `Exam "${value}" removed — every account's dropdown loses it.` };
  };

  const addClass = async (cls: string): Promise<CatalogMutationResult> => {
    const trimmed = normalizeExamName(cls);
    if (!trimmed) return { ok: false, message: 'Type a class name first (e.g. Class 9, Pre-University).' };
    if (trimmed.length > MAX_EXAM_NAME_LENGTH) {
      return { ok: false, message: `Keep the class name under ${MAX_EXAM_NAME_LENGTH} characters.` };
    }
    if (!canManageCatalog) {
      return { ok: false, message: 'Only an institution admin or the platform admin can change the shared class list.' };
    }
    if (classes.some((c) => normalizeExamName(c).toLowerCase() === trimmed.toLowerCase())) {
      return { ok: false, message: `"${trimmed}" is already in the list.` };
    }

    setClasses((prev) => (prev.some((c) => normalizeExamName(c).toLowerCase() === trimmed.toLowerCase()) ? prev : [...prev, trimmed]));
    const saved = await persistCatalogChange('class', 'add', trimmed);
    if (!saved.ok) {
      setClasses((prev) => prev.filter((c) => normalizeExamName(c).toLowerCase() !== trimmed.toLowerCase()));
      return saved;
    }
    logAdminAction('add_class', 'class_options', trimmed, undefined, { label: trimmed }, currentUser.id, currentUser.role);
    return { ok: true, message: `Class "${trimmed}" added — sabhi dropdowns me live hai.` };
  };

  const removeClass = async (cls: string): Promise<CatalogMutationResult> => {
    const value = normalizeExamName(cls);
    if (!value) return { ok: false, message: 'That class name is empty.' };
    if (!canManageCatalog) {
      return { ok: false, message: 'Only an institution admin or the platform admin can change the shared class list.' };
    }
    const before = classes;
    setClasses((prev) => prev.filter((c) => normalizeExamName(c).toLowerCase() !== value.toLowerCase()));
    const saved = await persistCatalogChange('class', 'remove', value);
    if (!saved.ok) {
      setClasses(before);
      return saved;
    }
    logAdminAction('remove_class', 'class_options', value, { label: value }, undefined, currentUser.id, currentUser.role);
    return { ok: true, message: `Class "${value}" removed — every account's dropdown loses it.` };
  };

  // 3-Line Hamburger Menu Sidebar Toggle
  const [isSidebarOpen, setIsSidebarOpen] = useState<boolean>(() => {
    // On a phone the sidebar is a drawer over the page, so a first visit starts
    // with it shut; on a desktop it is the navigation rail.
    return loadLocal('isSidebarOpen', typeof window === 'undefined' || window.innerWidth >= 768);
  });

  const toggleSidebar = () => {
    setIsSidebarOpen((prev) => !prev);
  };

  useEffect(() => saveLocal('isSidebarOpen', isSidebarOpen), [isSidebarOpen]);

  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [isRoleSheetOpen, setIsRoleSheetOpen] = useState(false);
  const [isAIAssistantOpen, setAiAssistantOpenState] = useState(false);
  const aiPanelOpenRef = useRef(false);
  const aiGenerationRef = useRef(0);
  // Onboarding flag — true right after a fresh Google sign-in.
  const [needsOnboarding, setNeedsOnboarding] = useState(false);
  // Used by the AI assistant to show a "working..." state while it fetches a
  // response. Triggered by booster-practice / formula-sheet quick actions.
  const [isAILoading, setIsAILoading] = useState(false);

  // B3/C: the greeting is built from the signed-in user, and it no longer claims a
  // mock score/weakness the account may not have. Real performance data is added by
  // the assistant once there is an actual attempt to talk about.
  /**
   * The greeting is rebuilt on every boot (so the name and target exam inside it
   * are always current) and is deliberately NOT part of the persisted history.
   */
  const makeAiGreeting = (): AIChatMessage => ({
    id: 'ai_msg_1',
    sender: 'ai',
    text: `Namaste ${currentUser.name?.split(' ')[0] || 'there'}! I am your Connect AI academic mentor, preparing you for ${currentUser.targetExam || 'your target exam'}. Would you like a 10-minute speed drill or a personalized formula cheat sheet?`,
    timestamp: 'Just now',
    suggestedActions: [
      { label: 'Start 10-Min Speed Drill', action: 'START_AI_DRILL' },
      { label: 'View 7-Day Spaced Repetition Plan', action: 'VIEW_REVISION' },
    ],
  });

  const aiHistoryKey = `aiChat_${currentUser.id}`;
  const aiChatHistoryKey = `aiChatHistory_${currentUser.id}`;
  /** Past-chat shelf is capped here — the 11th archived thread pushes the oldest out. */
  const AI_CHAT_HISTORY_LIMIT = 10;

  const dropDeadImages = (m: AIChatMessage): AIChatMessage => ({
    ...m,
    image: m.image && m.image.data && !String(m.image.data).startsWith('blob:') ? m.image : undefined,
  });

  // Never restore a previous session as the active conversation.
  const [aiMessages, setAiMessages] = useState<AIChatMessage[]>(() => [makeAiGreeting()]);
  const aiMessagesRef = useRef<AIChatMessage[]>(aiMessages);
  const aiOwnerRef = useRef(currentUser.id);
  const [aiLoadedOwner, setAiLoadedOwner] = useState(currentUser.id);
  const readAiArchive = (): AIChatThread[] => {
    const saved = loadLocal<AIChatThread[]>(aiChatHistoryKey, []);
    const active = loadLocal<AIChatMessage[]>(aiHistoryKey, []);
    const turns = (Array.isArray(active) ? active : []).filter(
      (m) => m && typeof m.text === 'string' && (m.sender === 'user' || m.sender === 'ai') && isRecentAiHistory(m.createdAt),
    ).slice(-60).map(dropDeadImages);
    const archived: AIChatThread[] = turns.length ? [{
      id: uniqueLocalId('aithread'),
      title: (turns.find((m) => m.sender === 'user') || turns[0]).text.trim().slice(0, 60) || 'Chat',
      messages: turns,
      createdAt: turns[0].createdAt!,
      updatedAt: turns[turns.length - 1].createdAt!,
    }] : [];
    return pruneAiThreads([...archived, ...(Array.isArray(saved) ? saved : [])])
      .filter((t) => typeof t.id === 'string' && Array.isArray(t.messages))
      .map((t) => ({ ...t, messages: t.messages.filter((m) => m && typeof m.text === 'string').map((m) => dropDeadImages({ ...m, createdAt: m.createdAt ?? t.createdAt })) }))
      .slice(0, AI_CHAT_HISTORY_LIMIT);
  };
  // The greeting names the target exam; after a navbar/profile exam switch it
  // must say the new one, not the exam it was built for at boot.
  useEffect(() => {
    setAiMessages((prev) => {
      const idx = prev.findIndex((m) => m.id === 'ai_msg_1' && m.sender === 'ai');
      if (idx === -1) return prev;
      const fresh = makeAiGreeting();
      if (prev[idx].text === fresh.text) return prev;
      const next = prev.slice();
      next[idx] = { ...prev[idx], text: fresh.text };
      return next;
    });
  }, [currentUser.targetExam, currentUser.name]);


  // Archived conversations (FIX: a new question used to always land in the same
  // ever-growing thread — "New topic" only hid old turns on screen, it never
  // actually started a fresh conversation, and the hidden turns reappeared as
  // soon as the assistant panel was reopened because nothing persisted the cut
  // point). `startNewAiChat` below moves the current thread here and opens a
  // genuinely empty one; this list is what "chat history" means now.
  const [aiChatHistory, setAiChatHistory] = useState<AIChatThread[]>(readAiArchive);

  // On account switches, load only the new owner's archive before persisting.
  useEffect(() => {
    if (aiOwnerRef.current === currentUser.id) return;
    aiOwnerRef.current = currentUser.id;
    aiGenerationRef.current += 1;
    const archive = readAiArchive();
    aiMessagesRef.current = [makeAiGreeting()];
    setAiMessages(aiMessagesRef.current);
    setAiChatHistory(archive);
    saveLocal(aiHistoryKey, []);
    saveLocal(aiChatHistoryKey, archive);
    aiPanelOpenRef.current = false;
    setAiAssistantOpenState(false);
    setAiLoadedOwner(currentUser.id);
  }, [currentUser.id]);

  useEffect(() => {
    if (aiLoadedOwner !== currentUser.id) return;
    saveLocal(aiHistoryKey, aiMessages.slice(1).slice(-60).map(dropDeadImages));
  }, [aiMessages, aiHistoryKey, aiLoadedOwner]);

  useEffect(() => {
    if (aiLoadedOwner !== currentUser.id) return;
    // Not `saveLocal`: ten threads of unbounded length can exceed the ~5 MB
    // origin quota, and a swallowed error means the archive silently stops
    // persisting from that day on. Shrink it (newest messages, then newest
    // threads) instead of losing it whole.
    const result = saveAiChatArchive(pruneAiThreads(aiChatHistory), (value) =>
      localStorage.setItem(`sc_${aiChatHistoryKey}`, value),
    );
    if (result.trimmed) {
      logger.warn('[ai] local chat archive was trimmed to fit browser storage');
    }
  }, [aiChatHistory, aiChatHistoryKey, aiLoadedOwner]);

  useEffect(() => {
    if (aiLoadedOwner !== currentUser.id) return;
    const sweep = () => {
      const turns = aiMessagesRef.current.slice(1);
      if (turns.length && !isRecentAiHistory(turns[0].createdAt)) {
        aiGenerationRef.current += 1;
        aiMessagesRef.current = [makeAiGreeting()];
        setAiMessages(aiMessagesRef.current);
        saveLocal(aiHistoryKey, []);
      }
      setAiChatHistory((prev) => {
        const next = pruneAiThreads(prev);
        saveLocal(aiChatHistoryKey, next);
        return next.length === prev.length ? prev : next;
      });
      expireStoredStudyHistory(currentUser.id);
    };
    sweep();
    const timer = window.setInterval(sweep, AI_HISTORY_SWEEP_MS);
    window.addEventListener('focus', sweep);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', sweep);
    };
  }, [currentUser.id, aiLoadedOwner]);

  const clearAiChat = () => {
    aiGenerationRef.current += 1;
    aiMessagesRef.current = [makeAiGreeting()];
    setAiMessages(aiMessagesRef.current);
    saveLocal(aiHistoryKey, []);
    // "Clear" is the destructive one (two-step confirm in the UI) — it wipes the
    // archived shelf too, unlike `startNewAiChat` which only ever adds to it.
    setAiChatHistory([]);
    saveLocal(aiChatHistoryKey, []);
  };

  /** Builds an archive entry from the conversation open right now, or null if it has no real turns yet. */
  const archiveActiveThreadIfAny = (): AIChatThread | null => {
    const realTurns = aiMessagesRef.current.slice(1); // drop the rebuilt-every-boot greeting
    if (realTurns.length === 0) return null;
    const firstUserTurn = realTurns.find((m) => m.sender === 'user');
    const titleSource = (firstUserTurn || realTurns[0]).text || 'Chat';
    const now = Date.now();
    return {
      id: uniqueLocalId('aithread'),
      title: titleSource.trim().slice(0, 60) || 'Chat',
      messages: realTurns,
      createdAt: realTurns[0].createdAt || now,
      updatedAt: now,
    };
  };

  const startNewAiChat = () => {
    aiGenerationRef.current += 1;
    const archived = archiveActiveThreadIfAny();
    if (archived) {
      setAiChatHistory((prev) => pruneAiThreads([archived, ...prev]).slice(0, AI_CHAT_HISTORY_LIMIT));
    }
    aiMessagesRef.current = [makeAiGreeting()];
    setAiMessages(aiMessagesRef.current);
    saveLocal(aiHistoryKey, []);
  };

  const openAiChatThread = (threadId: string) => {
    const thread = pruneAiThreads(aiChatHistory).find((t) => t.id === threadId);
    if (!thread) return;
    aiGenerationRef.current += 1;
    const archived = archiveActiveThreadIfAny();
    setAiChatHistory((prev) => {
      const withoutOpened = prev.filter((t) => t.id !== threadId);
      const next = archived ? [archived, ...withoutOpened] : withoutOpened;
      return pruneAiThreads(next).slice(0, AI_CHAT_HISTORY_LIMIT);
    });
    aiMessagesRef.current = [makeAiGreeting(), ...thread.messages.map((m) => ({ ...m, createdAt: m.createdAt ?? thread.createdAt }))];
    setAiMessages(aiMessagesRef.current);
  };

  const setIsAIAssistantOpen = (open: boolean) => {
    if (open && !aiPanelOpenRef.current) startNewAiChat();
    aiPanelOpenRef.current = open;
    setAiAssistantOpenState(open);
  };

  const deleteAiChatThread = (threadId: string) => {
    setAiChatHistory((prev) => prev.filter((t) => t.id !== threadId));
  };

  const userDataScope = `${currentUser.id}:${currentUser.role}:${currentUser.accountType}`;
  const [loadedDataScope, setLoadedDataScope] = useState(userDataScope);
  const accountDataReady = loadedDataScope === userDataScope;

  // DATA ISOLATION: Distinguish between dev/demo accounts and real registered users.
  // Real users must NEVER see Aarav Sharma's seeded attempts, bookmarks, or Apex Academy's internal data.
  useEffect(() => {
    const isDemo = isDemoUser(currentUser);
    /**
     * THE DEMO SCHOOL IS THE DATA.
     *
     * This branch used to read the DEVICE keys (`loadLocal('tests')`,
     * `loadLocal('bookmarks')`, …). Those keys carry the old hard-coded mock
     * story, and a production build never seeds them — so a demo visitor got a
     * fully built school in `demoLocalStore` and an EMPTY app shell on top of
     * it: no scorecards, no syllabus, no bookmarks, an empty store, an empty
     * chat, and a parent dashboard that said "no test results yet". The teacher
     * and Principal lenses looked alive only because they read the school's own
     * tables through the classroom services.
     *
     * `demoAppData()` hands over exactly the collections those screens render,
     * in the app's own shape, so all four lenses now tell the same story.
     */
    const demo = isDemo ? demoAppData() : null;
    /**
     * One hydration per DEMO SCHOOL, not per persona.
     *
     * `currentUser.id` changes on a lens switch, which re-ran this whole effect
     * and put the generated seed back over whatever the visitor had done. The
     * school is one dataset worn by four personas, so after the first
     * hydration the live state is the truth (and `syncDemoAppData` has already
     * written it into the store, so a later rebuild cannot lose it either).
     */
    const demoOwnerKey = isDemo ? readDemoSession()?.ownerId || currentUser.id : '';
    const demoAlreadyHydrated = isDemo && demoHydratedRef.current === demoOwnerKey;
    if (isDemo && demo && demoAlreadyHydrated) {
      // Same school, different lens: only the per-persona preference moves.
      setActiveChannelId((prev) => {
        if (prev && demo.channels.some((channel) => channel.id === prev)) return prev;
        const preferred =
          currentUser.role === 'parent'
            ? demo.channels.find((channel) => channel.type === 'student_parent')?.id
            : currentUser.role === 'student'
            ? demo.channels.find((channel) => channel.type === 'class_group')?.id
            : demo.channels.find((channel) => channel.isPinned)?.id;
        return preferred || demo.channels[0]?.id || '';
      });
    } else if (isDemo && demo) {
      demoHydratedRef.current = demoOwnerKey;
      demoSeedTickRef.current = renderTickRef.current;
      demoAdoptRef.current = true;
      setTestAttempts(demo.testAttempts as unknown as TestAttempt[]);
      setBookmarks(demo.bookmarks as unknown as BookmarkItem[]);
      setDailyGoals(demo.dailyGoals as unknown as DailyGoal[]);
      setChannels(demo.channels as unknown as ChatChannel[]);
      setChatMessages(demo.chatMessages as unknown as Record<string, ChatMessage[]>);
      setTests(dropRetiredRecords(demo.tests as unknown as Test[]));
      setInstitution(currentDemoSchool()?.appInstitution || loadLocal('institution', INITIAL_INSTITUTION));
      setCurrentExamState(loadLocal<ExamType>('currentExam', 'JEE Main'));
      // Open the demo student's class group — a lens that lands on an empty
      // messenger teaches nothing. The Principal/teacher stays on the notice
      // board, the parent on the parent–teacher thread.
      const preferred =
        currentUser.role === 'parent'
          ? demo.channels.find((channel) => channel.type === 'student_parent')?.id
          : currentUser.role === 'student'
          ? demo.channels.find((channel) => channel.type === 'class_group')?.id
          : demo.channels.find((channel) => channel.isPinned)?.id;
      setActiveChannelId(preferred || demo.channels[0]?.id || '');
      setStudentSyllabusRecords(demo.studentSyllabusRecords as unknown as StudentSyllabusProgress[]);
      setMarketplaceItems(demo.marketplaceItems as unknown as ResourceItem[]);
      setQuestions(dropRetiredRecords(demo.questions as unknown as Question[]));
      setSyllabus(demo.syllabus as unknown as SyllabusChapter[]);
    } else if (isDemo) {
      // A persona with no school loaded (the DEV-only mock story). Kept so the
      // development logins that predate the in-browser demo still work.
      demoHydratedRef.current = null;
      setTestAttempts(loadLocal('testAttempts', INITIAL_TEST_ATTEMPTS));
      setBookmarks(loadLocal('bookmarks', INITIAL_BOOKMARKS));
      setDailyGoals(loadLocal('dailyGoals', INITIAL_DAILY_GOALS));
      setChannels(loadLocal('channels', INITIAL_CHANNELS));
      setChatMessages(loadLocal('chatMessages', INITIAL_CHAT_MESSAGES));
      setTests(dropRetiredRecords(loadLocal('tests', INITIAL_TESTS)));
      setInstitution(loadLocal('institution', INITIAL_INSTITUTION));
      setCurrentExamState(loadLocal<ExamType>('currentExam', 'JEE Main'));
      setActiveChannelId(loadLocal<string>('activeChannelId', 'chan_stu_tch_phy'));
      setStudentSyllabusRecords(loadLocal('studentSyllabusRecords', INITIAL_STUDENT_SYLLABUS_RECORDS));
      setMarketplaceItems(loadLocal('marketplaceItems', INITIAL_MARKETPLACE_ITEMS));
      setQuestions(dropRetiredRecords(loadLocal('questions', SAMPLE_QUESTIONS)));
      setSyllabus(loadLocal('syllabus', INITIAL_SYLLABUS));
    } else {
      /**
       * A REAL identity just hydrated over the demo.
       *
       * This branch rewrites every collection from the account's own buckets —
       * so if a persona is entered again (the demo-session restore runs after a
       * late auth hydration), the demo MUST be re-seeded from its store.
       * Clearing the flag is what makes the next lens entry authoritative again.
       */
      demoHydratedRef.current = null;
      // Real user: strictly isolate mock data!
      setTestAttempts(filterScopedAttempts(stripDemoRecords(loadLocal<TestAttempt[]>(`testAttempts_${currentUser.id}`, []), currentUser), currentUser));
      setBookmarks(stripDemoRecords(loadLocal<BookmarkItem[]>(`bookmarks_${currentUser.id}`, []), currentUser).filter(b => b.userId === currentUser.id));
      setDailyGoals(stripDemoRecords(loadLocal<DailyGoal[]>(`dailyGoals_${currentUser.id}`, []), currentUser).filter(g => g.userId === currentUser.id));
      // A fresh account has no conversations. Load only what this user owns and
      // drop any demo channel that might have leaked into the shared key.
      const ownChannels = filterScopedChannels(
        loadLocal<ChatChannel[]>(`channels_${currentUser.id}`, []),
        currentUser
      );
      setChannels(ownChannels);
      setChatMessages(loadLocal<Record<string, ChatMessage[]>>(`chatMessages_${currentUser.id}`, {}));
      // QA-STU-11: these two are single-value keys rather than collections, so
      // they were simply missed by the isolation pass — without a re-read here,
      // switching accounts kept the PREVIOUS student's exam and open channel in
      // state, and the save effects below wrote them into the new account's
      // bucket on the first render.
      // The profile's exam wins over the device key (raw setter: this is a
      // re-read, not a user choice, so it must never write back to the profile).
      setCurrentExamState(
        (currentUser.role === 'student' && effectiveExamFor(currentUser)) ||
          loadLocal<ExamType>(`currentExam_${currentUser.id}`, 'JEE Main')
      );
      setActiveChannelId(loadLocal<string>(`activeChannelId_${currentUser.id}`, 'chan_stu_tch_phy'));
      // Clear the preselected demo channel unless it is one this user actually
      // owns, so a new account opens the chat on a clean empty state.
      setActiveChannelId((prev) => (prev && ownChannels.some((c) => c.id === prev) ? prev : ''));

      // Scoped tests:
      const allSavedTests = dropRetiredRecords([
        ...loadLocal<Test[]>(`tests_${currentUser.id}`, []),
        ...stripDemoRecords(loadLocal<Test[]>('tests', []), currentUser),
      ]);
      const userTests = filterScopedTests(allSavedTests, currentUser);
      setTests(userTests);

      // --- Collections that used to keep their demo seed for real users ---
      // These four were never reset in this branch, so a freshly registered
      // account still saw Aarav Sharma's in-progress paper, his syllabus
      // progress and the seeded marketplace listings.
      //
      // `syllabus` is deliberately NOT cleared: those are curriculum chapters
      // (ch_/top_), shared reference content every student needs.
      setCurrentAttempt((prev) => (prev && (isDemoRecord(prev) || prev.userId !== currentUser.id) ? null : prev));
      // NC2: reload every user-scoped collection from ITS OWN bucket (same key
      // the persist effects write to), then strip demo rows. The old code
      // stripped `prev` — whoever happened to be in memory (often the demo
      // seed or a previous account) — and RESET syllabus outright, so a
      // returning user lost saved syllabus progress on every login, and the
      // persist effect wrote the 0% state back into their bucket, making the
      // loss permanent. That also starved the parent's local-mode mirror,
      // whose syllabus source IS the child's bucket.
      setStudentSyllabusRecords(stripDemoRecords(loadLocal<StudentSyllabusProgress[]>(`studentSyllabusRecords_${currentUser.id}`, []), currentUser));
      setMarketplaceItems(stripDemoRecords(loadLocal<ResourceItem[]>(`marketplaceItems_${currentUser.id}`, []), currentUser));
      setQuestions(stripDemoRecords(loadLocal<Question[]>(`questions_${currentUser.id}`, []), currentUser));

      // Syllabus: the chapter/topic structure is shared curriculum and stays,
      // but any progress on it belongs to whoever earned it. A fresh account
      // (empty bucket) starts at 0%; a returning account keeps its completions.
      setSyllabus(loadLocal<SyllabusChapter[]>(`syllabus_${currentUser.id}`, [] as SyllabusChapter[]));

      // Scoped institution representation
      //
      // A reload must NOT wipe what this admin already built. The record is
      // persisted per account (see the `institution` save effect below), so a
      // saved row for this user wins over the synthetic scaffold; only a
      // genuinely new institution starts from scratch. Without this, every
      // batch / enrolled student / faculty row an admin created vanished on
      // refresh because the scaffold below replaced the whole object.
      const savedInstitution = isDemo
        ? null
        : loadLocal<Institution | null>(`institution_${currentUser.id}`, null);
      const instId = currentUser.institutionId || `inst_${currentUser.id}`;

      if (currentUser.accountType === 'institution') {
        if (savedInstitution && savedInstitution.id === instId) {
          setInstitution(normalizeInstitution(savedInstitution, EMPTY_INSTITUTION));
        } else {
          const parked = loadLocal<{ type?: Institution['type']; city?: string; establishedYear?: number } | null>(
            `pendingInstitution_${String(currentUser.email || '').toLowerCase()}`,
            null
          );
          setInstitution({
            id: instId,
            name: currentUser.institutionName || '',
            type: parked?.type || 'School',
            // The code an admin shares with students MUST be the one the scoping
            // filters compare against (`profiles.institution_id`). It used to be
            // a hash of the uid, which looked like a real Org ID but matched
            // nothing — a student who linked it never showed up in the roster or
            // in the campus analytics.
            schoolConnectId:
              currentUser.institutionId ||
              `SC-INS-${String(Math.abs(hashCode(currentUser.id)) % 9000 + 1000)}`,
            // No borrowed stock photo: an institution with no logo renders the
            // Building2 placeholder instead of a fake building.
            logo: '',
            city: currentUser.city || parked?.city || '',
            contactEmail: currentUser.email,
            contactPhone: currentUser.phone || '',
            // A brand-new institution is EMPTY. It used to claim 1 student,
            // 1 teacher and a phantom "Batch 1" nobody ever created, which made
            // the sidebar, the banner and the tabs show three different counts.
            totalStudents: 0,
            totalTeachers: 0,
            establishedYear: parked?.establishedYear || 0,
            batches: [],
            teachers: [],
            enrolledStudents: [],
            enrolledTeachers: [],
          });
        }
      } else if (savedInstitution && savedInstitution.id === 'indep') {
        setInstitution(normalizeInstitution(savedInstitution, EMPTY_INSTITUTION));
      } else {
        setInstitution({
          id: 'indep',
          name: 'Independent Candidate',
          type: 'Coaching Institute',
          // 'SC-INDEP-0001' used a 5-letter role token; isValidIdFormat() only
          // accepts STU/PAR/TCH/INS, so this ID failed the app's own validator.
          schoolConnectId: `SC-INS-${String(
            Math.abs(hashCode(currentUser.id)) % 9000 + 1000
          )}`,
          // Placeholder row for accounts that have no institution. It used to
          // borrow a stock photo and claim 1 student and a 2026 founding year,
          // which is the same invented-data bug this file was cleaned of for
          // real institutions.
          logo: '',
          city: 'Independent',
          contactEmail: currentUser.email,
          contactPhone: currentUser.phone || '',
          totalStudents: 0,
          totalTeachers: 0,
          establishedYear: 0,
          batches: [],
          teachers: [],
        });
      }
    }
    setLoadedDataScope(userDataScope);
    // `accountType` / `role` are part of the identity this effect scopes for:
    // a user who signed up as an independent candidate and later became an
    // institution admin (onboarding, or the dev role switcher) kept the
    // "Independent Candidate" placeholder as their institution. Every student
    // they enrolled was then stamped with that placeholder id ('indep'), which
    // is shared by every such account.
  }, [currentUser.id, currentUser.role, currentUser.accountType]);

  // Sync to local storage (user-scoped for real users, shared keys for demo testing)
  useEffect(() => {
    // A demo persona is a VIEW of a sandbox, never "who is signed in here".
    // Caching it would make the next reload boot into a fake identity for a
    // moment before the real session is restored (and, worse, onto a shared
    // lab machine the next visitor would see that persona first).
    if (isDemoUser(currentUser)) return;
    saveLocal('currentUser', currentUser);
  }, [currentUser]);
  // QA-STU-10 (2026-09-14 student sweep): `notificationService` scopes its two
  // keys (`sc_notification_prefs`, `sc_notifications_fired`) by whatever id is
  // set here — prefs were device-global, so one student's muting and their
  // "already notified today" map applied to the next person on the machine.
  // Demo profiles deliberately keep the unscoped keys (that is what the sandbox
  // shows), and a logged-out page does too. Set before any notification can be
  // built, because it tracks `currentUser` rather than a login callback.
  useEffect(() => {
    if (!accountDataReady) return;
    setNotificationScope(
      currentUser?.id && !isDemoUser(currentUser) ? currentUser.id : null
    );
  }, [currentUser.id, accountDataReady]);
  useEffect(() => {
    if (!accountDataReady) return;
    if (isDemoUser(currentUser)) saveLocal('currentExam', currentExam);
    else if (currentUser?.id) saveLocal(`currentExam_${currentUser.id}`, currentExam);
  }, [currentExam, currentUser.id, accountDataReady]);

  // Profile is the source of truth for the exam: a student's targetExam (or,
  // for an enrolled student, the batch's exam) becomes the working exam the
  // moment the profile is known — no second "pick your exam" anywhere.
  useEffect(() => {
    if (!currentUser?.id) return;
    // Parent (local mode, exactly one linked child): the "exam focus" is the
    // child's track — not a device key that stayed on JEE Main while the child
    // is a Class 8 / NEET student. (Cloud mode cannot read the child's row.)
    if (currentUser.role === 'parent') {
      if (getStorageModeFromConfig() === 'supabase') return;
      const codes = (currentUser.linkedChildIds || [])
        .map((c) => String(c || '').trim().toUpperCase())
        .filter((c) => /^SC-STU-\d+$/.test(c));
      if (codes.length !== 1) return;
      let child: ReturnType<typeof findLocalProfileBySchoolConnectId> = null;
      try { child = findLocalProfileBySchoolConnectId(codes[0]); } catch { child = null; }
      const childExam = child ? effectiveExamFor(child) : undefined;
      if (childExam) setCurrentExamState((prev) => (prev === childExam ? prev : childExam));
      return;
    }
    if (currentUser.role !== 'student') return;
    let fromProfile: string | undefined = effectiveExamFor(currentUser);
    if (!fromProfile && currentUser.institutionId) {
      const enrolled = institution?.enrolledStudents?.find(
        (e) => e.studentId === currentUser.schoolConnectId
      );
      const batch = enrolled ? institution?.batches?.find((b) => b.id === enrolled.batchId) : undefined;
      fromProfile = batch?.targetExam;
    }
    if (!fromProfile) return;
    const next = fromProfile as ExamType;
    // Functional form: runs after the account-isolation re-read above, so the
    // profile value is what survives regardless of what the device key held.
    setCurrentExamState((prev) => (prev === next ? prev : next));
  }, [currentUser.id, currentUser.role, currentUser.targetExam, currentUser.standardClass, currentUser.schoolConnectId, currentUser.institutionId, currentUser.linkedChildIds, institution?.enrolledStudents, institution?.batches]);
  useEffect(() => {
    if (!accountDataReady) return;
    // Per-account key for real users: the shared `institution` key belongs to
    // the demo seed, and writing a real admin's record into it both leaked it
    // to the demo session and meant nothing was ever persisted for real
    // accounts (their batches/rosters disappeared on every reload).
    //
    // Suppressed right after an account wipe: the delete flow clears both
    // institution keys and then signs out, which flips `currentUser` to the
    // demo guest template — and this effect would immediately write the old
    // (or the empty) record straight back to the shared key.
    if (suppressInstitutionSaveRef.current) return;
    if (isDemoUser(currentUser)) saveLocal('institution', institution);
    else if (currentUser?.id) saveLocal(`institution_${currentUser.id}`, institution);
  }, [institution, currentUser, accountDataReady]);
  useEffect(() => {
    if (!accountDataReady) return;
    if (isDemoUser(currentUser)) {
      saveLocal('tests', tests.filter((t) => !t.repositoryBacked));
    } else {
      // User-scoped. This used to merge a real user's tests back into the
      // SHARED `sc_tests` key, which is the demo seed's key — so a real
      // user's papers became visible to the demo account and vice versa.
      //
      // Only THIS user's own papers are persisted (authored tests + practice
      // drills); the platform catalogue (hundreds of PYQ papers) is re-read
      // from the server on boot. Writing the whole list serialised megabytes
      // on every change and silently failed past the ~5 MB localStorage cap.
      const mine = tests.filter((t) => t.authorId === currentUser.id).slice(0, 200);
      saveLocal(`tests_${currentUser.id}`, mine);
    }
  }, [tests, currentUser, accountDataReady]);
  useEffect(() => {
    if (!accountDataReady) return;
    if (getStorageModeFromConfig() === 'supabase') {
      // Cloud mode: the bank is the server's (compact feed cached in IndexedDB
      // by src/services/pyqBank.ts). Keep only this device's own un-synced
      // uploads so they survive a reload — never the 15k-row bank.
      if (isDemoUser(currentUser)) {
        // Demo keeps its seed (and a little hydrated text), never the stub feed.
        saveLocal('questions', questions.filter((q) => !isQuestionStub(q)).slice(0, 300));
      } else {
        const own = questions
          .filter((q) => !isQuestionStub(q) && (q.authorId === currentUser.id || q.teacherId === currentUser.id))
          .slice(0, 500);
        saveLocal(`questions_${currentUser.id}`, own);
      }
      return;
    }
    // A bank can be thousands of rows; the browser refuses the whole write long
    // before it refuses the syllabus. Keep as much as fits, newest first, and say
    // so — the alternative was a thrown error nobody saw, followed by every other
    // bucket on this origin silently failing too.
    const persistQuestions = (key: string, list: Question[]) => {
      const result = writeWithinBudget(
        (json) => localStorage.setItem(`sc_${key}`, json),
        newestFirstVariants(list, [1500, 500, 150]),
      );
      if (result.trimmed) {
        logger.warn(`[storage] question cache trimmed to "${result.written ?? 'nothing'}" to fit this browser`);
      }
    };
    if (isDemoUser(currentUser)) {
      persistQuestions('questions', questions);
    } else {
      persistQuestions(`questions_${currentUser.id}`, questions);
    }
  }, [questions, currentUser, accountDataReady]);
  useEffect(() => {
    if (!accountDataReady) return;
    // Every attempt carries a response per question, so this bucket is the other
    // one that can fill the origin on its own. Newest attempts are the ones the
    // dashboard, streak and results screens actually read; a cloud project still
    // has all of them server-side.
    const persistAttempts = (key: string, list: TestAttempt[]) => {
      const result = writeWithinBudget(
        (json) => localStorage.setItem(`sc_${key}`, json),
        newestFirstVariants(list, [60, 25, 10]),
      );
      if (result.trimmed) {
        logger.warn(`[storage] attempt history trimmed to "${result.written ?? 'nothing'}" to fit this browser`);
      }
    };
    if (isDemoUser(currentUser)) {
      persistAttempts('testAttempts', testAttempts);
    } else {
      persistAttempts(`testAttempts_${currentUser.id}`, testAttempts);
    }
  }, [testAttempts, currentUser, accountDataReady]);
  useEffect(() => {
    if (!accountDataReady) return;
    if (isDemoUser(currentUser)) {
      saveLocal('syllabus', syllabus);
    } else {
      // Progress lives on these rows now, so they are per-user. Writing them to
      // the shared key would hand the next user this user's completions.
      saveLocal(`syllabus_${currentUser.id}`, syllabus);
    }
  }, [syllabus, currentUser, accountDataReady]);
  useEffect(() => {
    if (!accountDataReady) return;
    if (isDemoUser(currentUser)) {
      saveLocal('studentSyllabusRecords', studentSyllabusRecords);
    } else {
      saveLocal(`studentSyllabusRecords_${currentUser.id}`, studentSyllabusRecords);
    }
  }, [studentSyllabusRecords, currentUser, accountDataReady]);
  useEffect(() => {
    if (!accountDataReady) return;
    if (isDemoUser(currentUser)) {
      saveLocal('channels', channels);
    } else {
      saveLocal(`channels_${currentUser.id}`, channels);
    }
  }, [channels, currentUser.id, accountDataReady]);
  useEffect(() => {
    if (!accountDataReady) return;
    if (isDemoUser(currentUser)) saveLocal('activeChannelId', activeChannelId);
    else if (currentUser?.id) saveLocal(`activeChannelId_${currentUser.id}`, activeChannelId);
  }, [activeChannelId, currentUser.id, accountDataReady]);
  useEffect(() => {
    if (!accountDataReady) return;
    if (isDemoUser(currentUser)) {
      // The demo transcript is seeded, synthetic and already lives in a
      // device-wide bucket (like `sc_institution` / `sc_exams`); it is small, so
      // it keeps the plain write and the key stays out of the quota path.
      saveLocal('chatMessages', chatMessages);
      return;
    }
    // Unbounded chat used to blow the ~5 MB origin quota, after which `saveLocal`
    // swallowed the failure and NOTHING was persisted any more. Persist the newest
    // tail instead of losing the whole bucket.
    const result = saveChatMessageBuckets(
      `sc_chatMessages_${currentUser.id}`,
      chatMessages,
      (k, v) => localStorage.setItem(k, v),
    );
    if (result.trimmed) {
      logger.warn('[chat] local transcript was trimmed to fit browser storage');
    }
  }, [chatMessages, currentUser.id, accountDataReady]);
  useEffect(() => {
    if (!accountDataReady) return;
    if (isDemoUser(currentUser)) {
      saveLocal('bookmarks', bookmarks);
    } else {
      saveLocal(`bookmarks_${currentUser.id}`, bookmarks);
    }
  }, [bookmarks, currentUser.id, accountDataReady]);
  useEffect(() => {
    if (!accountDataReady) return;
    if (isDemoUser(currentUser)) {
      saveLocal('dailyGoals', dailyGoals);
    } else {
      saveLocal(`dailyGoals_${currentUser.id}`, dailyGoals);
    }
  }, [dailyGoals, currentUser.id, accountDataReady]);
  useEffect(() => {
    if (!accountDataReady) return;
    if (isDemoUser(currentUser)) {
      saveLocal('marketplaceItems', marketplaceItems);
    } else {
      saveLocal(`marketplaceItems_${currentUser.id}`, marketplaceItems);
    }
  }, [marketplaceItems, currentUser, accountDataReady]);
  /**
   * WRITE THE DEMO BACK INTO ITS OWN STORE.
   *
   * Everything above persists the demo to device keys (`sc_institution`,
   * `sc_tests`, …), which is what a reload of the *same* seed reads — but
   * `demoAppData()` (the thing that re-seeds the app on a lens switch) reads the
   * generated store, not those keys. So a batch created as Principal existed in
   * React state and in localStorage, and nowhere the next hydration looked. One
   * effect now mirrors every collection the demo can edit into the store, which
   * also journals it (see `syncDemoAppData`) so a reload keeps it.
   *
   * Reference comparison means a boot where nothing changed writes nothing.
   */
  useEffect(() => {
    if (!accountDataReady || !isDemoUser(currentUser)) return;
    /**
     * Only mirror data that CAME from the demo school.
     *
     * A late auth hydration can leave the real account's institution in state
     * for one commit while the persona is already on screen. Writing that into
     * the store poisoned the demo (Apex Science Academy appeared inside Sunrise
     * Public School) — and the journal made the poison survive a reload. The
     * hydration flag is set exactly when the demo seeded this identity, so
     * requiring it means the first write always follows a real seed.
     */
    const ownerKey = readDemoSession()?.ownerId || currentUser.id;
    if (demoHydratedRef.current !== ownerKey) return;
    if (demoSeedTickRef.current === renderTickRef.current) return;
    const adopt = demoAdoptRef.current;
    demoAdoptRef.current = false;
    syncDemoAppData({
      institution,
      tests,
      questions,
      testAttempts,
      syllabus,
      studentSyllabusRecords,
      bookmarks,
      dailyGoals,
      marketplaceItems,
      channels,
      chatMessages,
    }, { journal: !adopt });
  }, [
    accountDataReady,
    currentUser,
    institution,
    tests,
    questions,
    testAttempts,
    syllabus,
    studentSyllabusRecords,
    bookmarks,
    dailyGoals,
    marketplaceItems,
    channels,
    chatMessages,
  ]);

  useEffect(() => { saveLocal('exams', exams); try{ window.dispatchEvent(new CustomEvent('sc:exams-updated')); }catch{} }, [exams]);

  // DERIVED EXAM CATALOGUE — see src/lib/examCatalog.ts. The admin-managed
  // `exams` list stays the curated base; any exam with real content (a bank
  // question or a published paper) is offered automatically, so a teacher
  // adding the first question of a new exam needs no admin action. Never
  // persisted on its own: it is recomputed from state on every render.
  const availableExams = React.useMemo(
    () => deriveAvailableExams(exams, questions, tests),
    [exams, questions, tests]
  );
  useEffect(() => saveLocal('classes', classes), [classes]);

  // Write-through to the real backend (Supabase) whenever data changes. These are
  // fire-and-forget — localStorage remains the instant render cache and Supabase
  // is the durable store, so the two stay in sync across devices.
  // FIX: Demo accounts must NEVER write their seeded rows to Supabase — otherwise
  // those rows become "real" data for every user (the 57 students / 8 questions bug).
  useEffect(() => {
    if (!accountDataReady) return;
    if (isDemoUser(currentUser)) return;
    // Only write to the backend when a real authenticated session exists.
    // Without this, a fresh boot with no signed-in user would attempt upserts
    // that RLS rejects (new row violates row-level security policy), flooding
    // the console with errors. The localStorage cache stays intact and syncs
    // once the user signs in.
    if (!browserOnline || !isAuthenticated || currentUser.profileHydrationPending) return;
    upsertCollection('tests', stripDemoRecords(tests.filter(t => !t.localOnly && !t.practiceQuestionIds && !t.id.startsWith('practice_') && !t.repositoryBacked), currentUser) as unknown as Record<string, unknown>[]);
  }, [browserOnline, isAuthenticated, tests, currentUser, accountDataReady]);
  useEffect(() => {
    if (!accountDataReady) return;
    if (isDemoUser(currentUser)) return;
    // Only write to the backend when a real authenticated session exists.
    // Without this, a fresh boot with no signed-in user would attempt upserts
    // that RLS rejects (new row violates row-level security policy), flooding
    // the console with errors. The localStorage cache stays intact and syncs
    // once the user signs in.
    if (!browserOnline || !isAuthenticated || currentUser.profileHydrationPending) return;
    // Migration 005 restricts question writes to teachers/institution_admins only.
    // Students and parents can READ questions but cannot INSERT/UPDATE them.
    // Attempting to upsert as a non-staff user always fails with "permission
    // denied" and pollutes the sync error banner with a permanent error that
    // nothing the user does can fix. Skip the write for non-staff roles.
    if (currentUser.role !== 'teacher' && currentUser.role !== 'institution_admin') return;
    upsertCollection('questions', questions.filter((q) => !q.repositoryBacked) as unknown as Record<string, unknown>[]);
  }, [browserOnline, isAuthenticated, questions, currentUser.role, currentUser.profileHydrationPending, accountDataReady]);
  useEffect(() => {
    if (!accountDataReady) return;
    if (isDemoUser(currentUser)) return;
    // Only write to the backend when a real authenticated session exists.
    if (!browserOnline || !isAuthenticated || currentUser.profileHydrationPending) return;
    upsertCollection(
      'testAttempts',
      stripDemoRecords(testAttempts, currentUser).filter((row) => row.userId === currentUser.id) as unknown as Record<string, unknown>[]
    );
  }, [browserOnline, isAuthenticated, testAttempts, currentUser, accountDataReady]);
  useEffect(() => {
    if (!accountDataReady) return;
    if (isDemoUser(currentUser)) return;
    // Only write to the backend when a real authenticated session exists.
    if (!browserOnline || !isAuthenticated || currentUser.profileHydrationPending) return;
    upsertCollection(
      'bookmarks',
      stripDemoRecords(bookmarks, currentUser) as unknown as Record<string, unknown>[]
    );
  }, [browserOnline, isAuthenticated, bookmarks, currentUser, accountDataReady]);
  useEffect(() => {
    if (!accountDataReady) return;
    if (isDemoUser(currentUser)) return;
    // Only write to the backend when a real authenticated session exists.
    if (!browserOnline || !isAuthenticated || currentUser.profileHydrationPending) return;
    upsertCollection(
      'dailyGoals',
      stripDemoRecords(dailyGoals, currentUser) as unknown as Record<string, unknown>[]
    );
  }, [browserOnline, isAuthenticated, dailyGoals, currentUser, accountDataReady]);
  useEffect(() => {
    if (!accountDataReady) return;
    if (isDemoUser(currentUser)) return;
    // Only write to the backend when a real authenticated session exists.
    // Without this, the initial demo profile would be upserted on every boot,
    // causing RLS rejects since the demo profile has no owning user.
    if (!browserOnline || !isAuthenticated || currentUser.profileHydrationPending) return;
    upsertCollection('currentUser', [currentUser as unknown as Record<string, unknown>]);
  }, [browserOnline, isAuthenticated, currentUser, accountDataReady]);
  // institution is written exactly once, by the single guarded effect below —
  // a second, unguarded writer used to upsert the seeded Apex Academy row
  // (id inst_apex_1) for every signed-in account, which RLS
  // (`id = auth.uid()`) rejected on every boot:
  //   "Upsert to institution_profile rejected: new row violates row-level
  //    security policy for table institution_profile"
  // Chat: write-through messages & channels to Supabase (durable, cross-device).
  // In local/demo mode upsertCollection() is a no-op, so the existing
  // localStorage-only behaviour is preserved. Timestamps are normalised to real
  // ISO instants (the DB columns are timestamptz and would reject the display
  // clock strings the UI uses), and each channel's stored activity time is
  // derived from its newest message so a resync never re-bumps quiet channels.
  //
  // ORDER MATTERS — this is one effect, not two, on purpose. `chat_messages` is
  // guarded by RLS (`message_insert_member`): the insert is only accepted when
  // the channel row ALREADY exists with the sender in `participant_ids`. Two
  // independent effects used to fire in the same commit, so the channel row and
  // its first message raced — and when the message lost, it was rejected once
  // and never retried. That is the bug behind "I added my friend by ID, sent a
  // message, and nothing happened": the conversation existed on my screen only.
  const chatWriteSeqRef = useRef(0);
  /**
   * A row whose only timestamp is a display clock string ("10:34 AM") has no
   * real instant, so the write-through used to substitute `new Date()` — a
   * different value on every run. Two costs: the row's content hash never
   * matched, so the same message was re-upserted forever, and the channel's
   * `lastMessageTime` kept drifting, overwriting the peer's ordering every few
   * seconds. Freezing the first substitute per row id makes both stable.
   */
  const frozenInstantRef = useRef<Map<string, string>>(new Map());
  const frozenInstant = (key: string): string => {
    const frozen = frozenInstantRef.current.get(key);
    if (frozen) return frozen;
    const now = new Date().toISOString();
    frozenInstantRef.current.set(key, now);
    return now;
  };
  /**
   * Content hash of every chat row this device has CONFIRMED on the server.
   *
   * The write-through used to re-upsert the entire local transcript on every
   * state change. Two things were wrong with that: a 500-message history made
   * every single send a 500-row request (slow, and truncation-prone), and — the
   * killer — a bulk upsert is ONE SQL statement, so one rejected row anywhere
   * in that list aborted the batch and the brand-new message never arrived.
   * Rows are now sent only when their content changed or they have never
   * landed, which keeps a send to "this conversation, these rows".
   */
  const chatSeenRef = useRef<{ uid: string; hashes: Map<string, string> }>({
    uid: '',
    hashes: new Map(),
  });
  useEffect(() => {
    if (isDemoUser(currentUser)) return;
    if (getStorageModeFromConfig() !== 'supabase' || !browserOnline || !isAuthenticated || currentUser.profileHydrationPending) return;
    const seq = ++chatWriteSeqRef.current;
    let cancelled = false;

    // Re-keyed when the signed-in account changes, so a second account on this
    // device never inherits "already saved" marks from the first one.
    if (chatSeenRef.current.uid !== currentUser.id) {
      chatSeenRef.current = { uid: currentUser.id, hashes: new Map() };
    }
    const seen = chatSeenRef.current.hashes;

    const channelRows = stripDemoRecords(channels, currentUser)
      // READ SCOPE ≠ WRITE SCOPE. A teacher may SEE every class group of their
      // school and a student may see a channel that lists them as `studentId`,
      // but `channel_member_insert/update` only accepts rows where this uid is
      // in `participant_ids` (or is the moderator). Those rows are still saved
      // by whoever is a member — sending them here would only reject the batch
      // that also carries my new peer DM. See src/lib/chatWriteScope.ts.
      .filter((ch) => canWriteChannelRow(ch, currentUser.id))
      .map((ch) => {
        let lastReal: string | undefined;
        for (const m of chatMessages[ch.id] || []) {
          const t = toStoreIso(m.sentAtIso) || toStoreIso(m.timestamp);
          if (t && (!lastReal || t > lastReal)) lastReal = t;
        }
        // `createdAt` is intentionally not set: ChatChannel has no such field and
        // the DB column has a `now()` default, so it is left for Postgres.
        return {
          ...ch,
          lastMessageTime:
            lastReal || toStoreIso(ch.lastMessageTime) || frozenInstant(`chanInstant:${ch.id}`),
          lastReadAt: toStoreIso(ch.lastReadAt),
        } as Record<string, unknown>;
      });

    // Only this account's OWN messages are written back. RLS restricts every
    // chat_messages write to `sender_id = auth.uid()`, so rows sent by a peer
    // (which are in this account's local transcript too) would be rejected — and
    // they belong to the peer to persist anyway. Filtering here keeps each
    // device authoritative for what it sent and avoids a mixed-owner upsert.
    const messageRows = (Object.values(chatMessages).flat() as ChatMessage[])
      .filter((m) => m.senderId === currentUser.id)
      .map((m) => ({
        ...m,
        timestamp:
          toStoreIso(m.sentAtIso) ||
          toStoreIso(m.timestamp) ||
          frozenInstant(`msgInstant:${m.id}`),
      }));

    // Drop rows the server already holds unchanged (see `chatSeenRef`).
    const newChannelRows = channelRows.filter(
      (row) => seen.get(`chan:${row.id}`) !== rowFingerprint(row)
    );
    const newMessageRows = messageRows.filter(
      (row) => seen.get(`msg:${row.id}`) !== rowFingerprint(row as Record<string, unknown>)
    );
    /** Remember a row as saved once the write covering it succeeded. */
    const markSeen = (rows: Record<string, unknown>[], table: 'chan' | 'msg') => {
      for (const row of rows) seen.set(`${table}:${row.id}`, rowFingerprint(row));
    };

    /** Forget rows that did not land, so the next attempt (or Retry) pushes them. */
    const remember = (
      result: UpsertResult,
      rows: Record<string, unknown>[],
      table: 'chan' | 'msg'
    ) => {
      if (result.ok) markSeen(rows, table);
      else if (result.failed) {
        // Partial: everything except the isolated rows landed.
        const rejected = new Set(result.failed.map((f) => f.id));
        markSeen(rows.filter((row) => !rejected.has(String(row.id))), table);
      }
    };

    void (async () => {
      const channelResult: UpsertResult = newChannelRows.length
        ? await upsertCollectionResult('channels', newChannelRows)
        : { ok: true, skipped: true };
      // Recorded BEFORE the staleness guard: "the server has this exact row" is
      // a fact about the request that just finished, not about the newest
      // render. A superseded run that saved its rows must not have them re-sent
      // by the next one — that regression is what made every send re-write the
      // whole transcript while a previous write was still in flight.
      remember(channelResult, newChannelRows, 'chan');
      if (cancelled || seq !== chatWriteSeqRef.current) return;

      const cleanMessageRows = stripDemoRecords(newMessageRows, currentUser) as unknown as Record<
        string,
        unknown
      >[];
      const messageResult: UpsertResult = cleanMessageRows.length
        ? await upsertCollectionResult('chatMessages', cleanMessageRows)
        : { ok: true, skipped: true };
      remember(messageResult, cleanMessageRows, 'msg');
      if (cancelled || seq !== chatWriteSeqRef.current) return;

      // Which of my messages are NOT on the server after this attempt.
      const hardFail = !messageResult.ok && !messageResult.skipped;
      const rejectedIds = hardFail
        ? new Set(
            // A whole-batch rejection with no per-row list means nothing landed;
            // an isolated one names the exact rows.
            messageResult.failed
              ? messageResult.failed.map((f) => f.id)
              : cleanMessageRows.map((row) => String(row.id))
          )
        : new Set<string>();
      const failedChannelNote = !channelResult.ok
        ? channelResult.failed?.length
          ? `${channelResult.failed.length} conversation(s) could not be saved`
          : 'a conversation could not be saved'
        : '';

      if (hardFail || failedChannelNote) {
        setFailedMessageIds((prev) => {
          const next = [
            ...new Set([
              ...prev,
              ...[...pendingOutgoingRef.current].filter((id) => rejectedIds.has(id)),
            ]),
          ];
          return next.length === prev.length && next.every((id, i) => id === prev[i]) ? prev : next;
        });
        setChatSyncError({
          message:
            (hardFail ? messageResult.error || 'Message could not be delivered.' : '') +
            (hardFail && failedChannelNote ? ' · ' : '') +
            failedChannelNote,
          at: Date.now(),
        });
        if (hardFail) {
          // Keep failed ids pending so a later retry still has something to
          // push; everything the server accepted is no longer pending. (When
          // only the CHANNEL write failed, nothing was ever accepted for those
          // ids, so the pending set must stay as it is.)
          pendingOutgoingRef.current = new Set([
            ...[...pendingOutgoingRef.current].filter((id) => rejectedIds.has(id)),
          ]);
        }
      } else if (!messageResult.skipped || !channelResult.skipped) {
        // Everything this device has sent is now on the server. (A skipped
        // write — no session yet — leaves the ids pending so a later retry
        // still has something to push.)
        pendingOutgoingRef.current.clear();
        // Bail out when there is nothing to clear — this runs after every
        // message, and a fresh `[]` each time would re-render the whole tree.
        setFailedMessageIds((prev) => (prev.length ? [] : prev));
        setChatSyncError((prev) => (prev ? null : prev));
      }
      // Chat failures reach the global banner through the dataService
      // subscription (see the effect near `dataSyncErrors`), including the
      // ones recorded by this write-through.
    })();

    return () => {
      cancelled = true;
    };
  }, [browserOnline, channels, chatMessages, currentUser, chatSyncNonce]);

  /**
   * Self-heal a failed send. `retryChatSync()` is the manual button; this is
   * the automatic half — the moment the network (or the tab) comes back, any
   * message still pending or flagged failed is pushed again. Without it a
   * message sent while offline sat at "⚠️ Not sent" until the user found the
   * button, and a friend who was waiting saw an empty thread.
   */
  useEffect(() => {
    if (getStorageModeFromConfig() !== 'supabase') return;
    const pump = () => {
      if (pendingOutgoingRef.current.size === 0 && failedMessageIdsRef.current.length === 0) return;
      setChatSyncNonce((n) => n + 1);
    };
    const onOnline = () => pump();
    const onVisible = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') pump();
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('focus', onVisible);
    document.addEventListener?.('visibilitychange', onVisible);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('focus', onVisible);
      document.removeEventListener?.('visibilitychange', onVisible);
    };
  }, []);

  // --- Sync the remaining collections that were localStorage-only (issue #1) ---
  // marketplaceItems: ensure each row carries the author id for RLS ownership.
  // FIX: Demo data must never reach Supabase
  useEffect(() => {
    if (isDemoUser(currentUser)) return;
    // Only write to the backend when a real authenticated session exists.
    if (!browserOnline || !isAuthenticated || currentUser.profileHydrationPending) return;
    upsertCollection(
      'marketplaceItems',
      stripDemoRecords(marketplaceItems, currentUser).map(
        (it) => ({ ...it, authorId: it.authorId || currentUser.id }) as unknown as Record<string, unknown>
      )
    );
  }, [browserOnline, isAuthenticated, marketplaceItems, currentUser]);
  // `exam_options` and `class_options` are catalog/reference tables. They are
  // seeded by Supabase migrations and are intentionally read-only for normal
  // students. Do not write a user's local selection back to these global tables:
  // their RLS policies correctly reject that write and used to show a scary
  // "Sync issues: exam_options" banner on every student dashboard. User
  // selections are persisted in the profile/preferences sync instead.
  // institution is a single object -> store as a one-row table keyed by the auth
  // uid (so RLS `id = auth.uid()` holds). The business id stays in schoolConnectId.
  // This is also what persists the enrollment roster/counters across devices.
  useEffect(() => {
    // Signed-out visitors have no usable uid — writing would be an RLS reject.
    if (getStorageModeFromConfig() !== 'supabase' || !browserOnline || !isAuthenticated || currentUser.profileHydrationPending) return;
    // The seeded institution is Apex Academy (inst_apex_1). Writing it under a
    // real user's uid would hand them that organisation's row.
    if (isDemoRecord(institution)) {
      if (isDemoUser(currentUser)) {
        upsertCollection('institution', [{ ...institution, id: currentUser.id } as unknown as Record<string, unknown>]);
      }
      return;
    }
    const { studentFeeLedger: _privateFeeLedger, ...institutionProfile } = institution;
    upsertCollection('institution', [{ ...institutionProfile, id: currentUser.id } as unknown as Record<string, unknown>]);
  }, [browserOnline, institution, currentUser, isAuthenticated]);
  useEffect(() => {
    if (isDemoUser(currentUser)) return;
    // Only write to the backend when a real authenticated session exists.
    if (!browserOnline || !isAuthenticated || currentUser.profileHydrationPending) return;
    upsertCollection(
      'studentSyllabusRecords',
      stripDemoRecords(studentSyllabusRecords, currentUser) as unknown as Record<string, unknown>[]
    );
  }, [browserOnline, isAuthenticated, studentSyllabusRecords, currentUser]);

  // Realtime: subscribe to chat_messages INSERTs so messages sent by OTHER users
  // (a teacher replying from a different device, etc.) appear instantly. We skip
  // our own rows because sendMessage already appended them optimistically — this
  // avoids duplicate bubbles. Unsubscribed on unmount to prevent socket leaks.
  const currentUserIdRef = useRef(currentUser.id);
  useEffect(() => { currentUserIdRef.current = currentUser.id; }, [currentUser.id]);

  // Always-current list of channels, so live handlers can check membership
  // without a stale closure over `channels`.
  const channelsRef = useRef<ChatChannel[]>(channels);
  useEffect(() => { channelsRef.current = channels; }, [channels]);

  /**
   * "Unread FOR ME" — restored on every sign-in, not only for live traffic.
   *
   * A message that arrives while the app is closed only ever bumped the shared
   * `chat_channels.unread_count`, which the other participant's mark-read wipes.
   * So a student opening the app the next morning saw a clean slate. The
   * per-viewer positions in `channel_reads` are the authority now: they are
   * merged onto the channel list, and the few conversations with newer activity
   * than my marker get an exact count from the server.
   */
  const readPositionsRef = useRef<{ uid: string; positions: Record<string, string> } | null>(null);
  const readCountedRef = useRef<{ uid: string; ids: Set<string> }>({ uid: '', ids: new Set() });
  useEffect(() => {
    if (!isAuthenticated || isDemoUser(currentUser)) return;
    if (getStorageModeFromConfig() !== 'supabase' || !browserOnline) return;
    const uid = String(currentUser.id || '');
    if (!uid) return;
    if (readCountedRef.current.uid !== uid) {
      readCountedRef.current = { uid, ids: new Set() };
      readPositionsRef.current = null;
    }
    let cancelled = false;
    void (async () => {
      const cached = readPositionsRef.current;
      const positions = cached && cached.uid === uid ? cached.positions : await fetchMyChannelReads(uid);
      if (cancelled) return;
      if (!cached || cached.uid !== uid) readPositionsRef.current = { uid, positions };
      if (Object.keys(positions).length > 0) {
        setChannels((prev) => applyReadPositions(prev, positions));
      }
      // Only channels with activity newer than my marker, each counted once per
      // session — re-running this as channels arrive must not re-query them all.
      const counted = readCountedRef.current.ids;
      const pending = channelsNeedingUnreadCount(channelsRef.current, positions).filter(
        (channel) => !counted.has(String(channel.id)),
      );
      if (pending.length === 0) return;
      for (const channel of pending) counted.add(String(channel.id));
      const entries = await Promise.all(
        pending.map(async (channel) => {
          try {
            const count = await countUnreadSince(
              channel.id,
              positions[channel.id] || channel.lastReadAt,
              uid,
            );
            return [channel.id, count] as const;
          } catch {
            // A failed count is not a zero, and it must not stay in `counted`:
            // leaving it there marked the channel "already counted" for the
            // whole session, so its badge was stuck on the last value — and one
            // rejection also aborted the sibling counts via Promise.all.
            counted.delete(String(channel.id));
            return [channel.id, null] as const;
          }
        }),
      );
      if (cancelled) return;
      const counts: Record<string, number> = {};
      for (const [id, count] of entries) {
        if (typeof count === 'number' && count >= 0) counts[id] = count;
      }
      if (Object.keys(counts).length > 0) {
        setChannels((prev) => applyUnreadCounts(prev, counts));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, currentUser, browserOnline, channels.length]);

  /**
   * A conversation that exists in Supabase but is missing from this client's
   * list (created by the OTHER person, or a reload after it was created) must
   * be pulled in — otherwise a message never surfaces. Fetches the channel row
   * by id (RLS keeps it private to members) then adds it and backfills history.
   */
  const ensureChannelOnThisDevice = async (channelId: string) => {
    if (!channelId || channelsRef.current.some((c) => c.id === channelId)) return;
    const channel = await fetchChannelById(channelId);
    if (!channel || !canReadChannel(channel, currentUserIdRef.current)) return;
    // Add it, then fill in any messages we may have missed.
    setChannels((prev) => (prev.some((c) => c.id === channel.id) ? prev : [channel, ...prev]));
    const msgs = await fetchRecentChannelMessages(channel.id);
    if (msgs.length) {
      setChatMessages((prev) => {
        const existing = prev[channel.id] || [];
        const seen = new Set(existing.map((m) => m.id));
        const fresh = msgs.filter((m) => m.id && !seen.has(m.id));
        return fresh.length ? { ...prev, [channel.id]: [...existing, ...fresh] } : prev;
      });
    }
  };

  /** A brand-new channel arriving via realtime (someone added you by ID). */
  const absorbIncomingChannel = async (channel: ChatChannel) => {
    if (!channel?.id || !canReadChannel(channel, currentUserIdRef.current)) return;
    if (!channelsRef.current.some((c) => c.id === channel.id)) {
      setChannels((prev) => (prev.some((c) => c.id === channel.id) ? prev : [channel, ...prev]));
    }
    const msgs = await fetchRecentChannelMessages(channel.id);
    if (msgs.length) {
      setChatMessages((prev) => {
        const existing = prev[channel.id] || [];
        const seen = new Set(existing.map((m) => m.id));
        const fresh = msgs.filter((m) => m.id && !seen.has(m.id));
        return fresh.length ? { ...prev, [channel.id]: [...existing, ...fresh] } : prev;
      });
    }
  };

  // Realtime: subscribe to chat_messages INSERTs so messages sent by OTHER users
  // appear instantly. We skip our own rows (sendMessage already appended them).
  // If a message arrives for a channel we have not loaded yet (e.g. a brand-new
  // conversation the other person created), we pull that channel in so it shows.
  useEffect(() => {
    if (getStorageModeFromConfig() !== 'supabase' || !isAuthenticated) return;
    if (!browserOnline) return;
    setMessageRealtimeStatus('connecting');
    const unsubscribe = subscribeToChatMessages((raw, event) => {
      if (!raw?.id || !raw.channelId) return;
      const isNew = event === 'INSERT';
      // Skip our OWN brand-new messages only — sendMessage appended them
      // optimistically, so a realtime echo would duplicate the bubble. We must
      // NOT skip own-row UPDATEs: those carry peer reactions / doubt-resolves
      // made to a message we sent, which no local action produced here.
      if (raw.senderId === currentUserIdRef.current && isNew) return;
      // Realtime delivers the DB row, whose timestamp is an ISO instant; the UI
      // shows short clock strings, so format it (sentAtIso is untouched so a
      // later re-persist keeps the true ordering).
      const incoming: ChatMessage = {
        ...raw,
        timestamp: chatDisplayClock(raw.timestamp),
      } as ChatMessage;

      // Never absorb a transcript row merely because realtime delivered it.
      // Unknown channels are fetched through the channel table first, where both
      // RLS and the explicit participant/moderator check must succeed; that fetch
      // then backfills this message. This prevents a broad/misconfigured feed
      // from placing another user's message in local state or localStorage.
      const knownChannel = channelsRef.current.find((c) => c.id === incoming.channelId);
      if (!knownChannel || !canReadChannel(knownChannel, currentUserIdRef.current)) {
        if (isNew) void ensureChannelOnThisDevice(incoming.channelId);
        return;
      }

      setChatMessages((prev) => {
        const list = prev[incoming.channelId] || [];
        const idx = list.findIndex((m) => m.id === incoming.id);
        if (idx === -1) {
          return { ...prev, [incoming.channelId]: [...list, incoming] };
        }
        // UPDATE or a re-echo of a message we already hold → merge the newest
        // field values (edit text, recall, reactions, resolve) in place.
        const next = [...list];
        next[idx] = { ...next[idx], ...incoming };
        return { ...prev, [incoming.channelId]: next };
      });

      // Only a genuinely new message moves the preview + unread badge. An
      // UPDATE (edit/reaction/recall) is invisible here so it never re-notifies.
      if (!isNew) return;
      setChannels((prev) => {
        const target = prev.find((c) => c.id === incoming.channelId);
        if (!target) return prev; // ensureChannelOnThisDevice will add it
        return prev.map((c) =>
          c.id !== incoming.channelId
            ? c
            : {
                ...c,
                lastMessage: incoming.text || (incoming.attachments?.length ? '📎 Attachment' : c.lastMessage),
                lastMessageTime: incoming.timestamp || c.lastMessageTime,
                isResolved: false,
                // Only a message you are not looking at is unread.
                unreadCount: c.id === activeChannelIdRef.current ? c.unreadCount : (c.unreadCount || 0) + 1,
              }
        );
      });
    },
      // Realtime health: when the socket is not actually subscribed the app
      // keeps working (the poll below covers it) but the UI says so, instead
      // of leaving the user to guess why a reply took five seconds.
      (status) => setMessageRealtimeStatus(status)
    );
    return unsubscribe;
  }, [browserOnline, isAuthenticated]);

  // Realtime: when ANOTHER user adds me to a conversation (they used my unique
  // ID), surface it right away instead of waiting for a reload. Also fires when
  // an existing channel I own is updated to include the peer's real UID — which
  // is what makes the peer's own device notice the new DM live.
  // Channels already in my list are ignored (their own updates are cosmetic and
  // message-level traffic is handled by the chat_messages subscription).
  useEffect(() => {
    if (getStorageModeFromConfig() !== 'supabase' || !isAuthenticated || !browserOnline) return;
    setChannelRealtimeStatus('connecting');
    const unsubscribe = subscribeToNewChannels((channel) => {
      if (!channel?.id) return;
      if (channelsRef.current.some((c) => c.id === channel.id)) return;
      void absorbIncomingChannel(channel);
    }, (status) => setChannelRealtimeStatus(status));
    return unsubscribe;
  }, [browserOnline, isAuthenticated]);

  // -------------------------------------------------------------------------
  // Realtime fallback — a plain poll, so a conversation still works when
  // Realtime does not.
  //
  // Live delivery depends on `chat_channels` / `chat_messages` being in the
  // `supabase_realtime` publication (migration 20260908120000) AND on the
  // websocket surviving the network (corporate/school proxies and some mobile
  // carriers block it). When either is false the socket silently delivers
  // nothing: the sender sees their own bubble, the receiver sees an empty
  // thread until they reload the whole app — which is exactly what "chat is
  // not working" looks like from the outside.
  //
  // Keep a slow backstop while each Realtime stream is live, but return to the
  // original 5s/20s cadence for any stream whose socket disconnects. Reads
  // merge missing rows and edits without duplicating messages. Transport errors
  // also trigger the data service's bounded exponential backoff.
  // -------------------------------------------------------------------------
  const presenceChannelIdRef = useRef<string | null>(null);
  useEffect(() => {
    presenceChannelIdRef.current = presenceChannelId;
  }, [presenceChannelId]);

  useEffect(() => {
    if (getStorageModeFromConfig() !== 'supabase' || !isAuthenticated || !browserOnline) return;
    let cancelled = false;
    let messageInFlight = false;
    let channelListInFlight = false;

    const tabIsHidden = () => typeof document !== 'undefined' && document.hidden;

    /** Pull the newest state of the OPEN conversation. */
    const pullOpenConversation = async () => {
      if (messageInFlight || cancelled || tabIsHidden() || !isBrowserOnline()) return;
      const channelId = presenceChannelIdRef.current;
      if (!channelId) return;
      messageInFlight = true;
      try {
        const remote = await fetchRecentChannelMessages(channelId);
        if (cancelled || !remote.length) return;
        setChatMessages((prev) => {
          const merged = mergeRemoteMessages(prev[channelId] || [], remote);
          return merged === null ? prev : { ...prev, [channelId]: merged };
        });
      } catch {
        /* transport helper applies backoff; the next eligible tick retries */
      } finally {
        messageInFlight = false;
      }
    };

    /** Pull conversations I am not holding yet (someone added me by ID). */
    const pullChannelList = async () => {
      if (channelListInFlight || cancelled || tabIsHidden() || !isBrowserOnline()) return;
      channelListInFlight = true;
      try {
        const remote = await fetchMyChannels();
        if (cancelled) return;
        const known = new Set(channelsRef.current.map((c) => c.id));
        for (const channel of remote) {
          if (!channel?.id || known.has(channel.id)) continue;
          void absorbIncomingChannel(channel);
        }
      } catch {
        /* transport helper applies backoff; the next eligible tick retries */
      } finally {
        channelListInFlight = false;
      }
    };

    const pullAll = () => {
      if (tabIsHidden() || !isBrowserOnline()) return;
      void pullOpenConversation();
      void pullChannelList();
    };

    // Poll each stream according to its own subscription health. A live
    // message feed must not hide a disconnected channel feed (or vice versa).
    const messageTimer = setInterval(pullOpenConversation, chatPollIntervalMs('messages', messageRealtimeStatus));
    const channelTimer = setInterval(pullChannelList, chatPollIntervalMs('channels', channelRealtimeStatus));
    const onWake = () => pullAll();
    if (typeof document !== 'undefined') document.addEventListener('visibilitychange', onWake);
    if (typeof window !== 'undefined') window.addEventListener('focus', onWake);
    // One immediate pass: catches anything Realtime missed while this tab was
    // backgrounded or before the socket finished connecting.
    pullAll();

    return () => {
      cancelled = true;
      clearInterval(messageTimer);
      clearInterval(channelTimer);
      if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', onWake);
      if (typeof window !== 'undefined') window.removeEventListener('focus', onWake);
    };
  }, [browserOnline, isAuthenticated, messageRealtimeStatus, channelRealtimeStatus]);

  // One-time hydration: on a real (non-demo) Supabase session, load my
  // conversations from the backend so a reload shows everything — including
  // conversations other people started. Runs once per signed-in user id.
  const hydratedChatForRef = useRef<string | null>(null);
  useEffect(() => {
    const uid = currentUser.id;
    if (getStorageModeFromConfig() !== 'supabase' || !isAuthenticated) return;
    if (isDemoUser(currentUser)) return;
    if (hydratedChatForRef.current === uid) return;
    hydratedChatForRef.current = uid;
    let cancelled = false;
    (async () => {
      const channelsDb = filterScopedChannels(await fetchMyChannels(), currentUser);
      if (cancelled || !channelsDb.length) return;
      const known = channelsDb.map((c) => c.id);
      setChannels((prev) => {
        const merged = [...channelsDb];
        // Keep local-only channels (created this session, not yet on the server)
        // only while this uid is still an explicit member/moderator.
        for (const c of prev) {
          if (!known.includes(c.id) && canReadChannel(c, uid)) merged.push(c);
        }
        return merged;
      });
      const msgGroups = await Promise.all(
        known.map(async (id) => ({ id, msgs: await fetchRecentChannelMessages(id) }))
      );
      if (cancelled) return;
      setChatMessages((prev) => {
        const next = { ...prev };
        let changed = false;
        for (const { id, msgs } of msgGroups) {
          if (!msgs.length) continue;
          const existing = next[id] || [];
          const seen = new Set(existing.map((m) => m.id));
          const fresh = msgs.filter((m) => m.id && !seen.has(m.id));
          if (fresh.length) { next[id] = [...existing, ...fresh]; changed = true; }
        }
        return changed ? next : prev;
      });
    })();
    return () => { cancelled = true; };
  }, [browserOnline, currentUser.id, isAuthenticated]);

  // L3: typing + online presence, scoped to the OPEN conversation only.
  // (One global topic used to expose every typing signal + the platform-wide
  // online roster to every signed-in client.)
  useEffect(() => {
    if (getStorageModeFromConfig() !== 'supabase' || !presenceChannelId || !browserOnline) return;
    const presence = createTypingPresence({
      userId: currentUser.id,
      name: currentUser.name || 'Someone',
      channelId: presenceChannelId,
      onPeer: (peer) => applyRemoteTyping(peer),
    });
    if (!presence) return;
    liveTypingPublishRef.current = (channelId: string, name: string) => presence.publish(channelId, name);
    return () => {
      liveTypingPublishRef.current = null;
      presence.close();
    };
  }, [browserOnline, currentUser.id, presenceChannelId]);

  useEffect(() => {
    if (getStorageModeFromConfig() !== 'supabase' || !presenceChannelId || !browserOnline) {
      setOnlineUserIds([]);
      return;
    }
    const presence = createOnlinePresence({
      userId: currentUser.id,
      channelId: presenceChannelId,
      onSync: (ids) => setOnlineUserIds(ids),
    });
    if (!presence) return;
    return () => presence.close();
  }, [browserOnline, currentUser.id, presenceChannelId]);

  // History/analytics are independent of the question bank, marketplace and
  // institutional queries. Their slowest request must not gate scorecards.
  useEffect(() => {
    if (getStorageModeFromConfig() !== 'supabase' || !isAuthenticated || !browserOnline) return;
    let cancelled = false;
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 8000);
    void fetchCollection<TestAttempt>('testAttempts', getScopedQueryFilter('testAttempts', currentUser), controller.signal)
      .then((rows) => {
        if (cancelled) return;
        const scoped = filterScopedAttempts(rows, currentUser);
        setTestAttempts((prev) => {
          const merged = new Map(scoped.map((row) => [row.id, row]));
          // Keep attempts submitted while this read was in flight, and offline
          // rows waiting to sync. Never import another account's cache.
          for (const row of filterScopedAttempts(prev, currentUser)) merged.set(row.id, row);
          // `completedAt` is a DB column: a legacy row can be missing it, and
          // `undefined.localeCompare` throws inside sort() — which failed the
          // whole merge and left the previous (stale) attempts on screen.
          return [...merged.values()].sort((a, b) => compareText(b.completedAt, a.completedAt));
        });
      }).finally(() => window.clearTimeout(timer));
    return () => { cancelled = true; controller.abort(); window.clearTimeout(timer); };
  }, [browserOnline, currentUser.id, currentUser.role, currentUser.institutionId, isAuthenticated, syncRetryCount]);

  // One-time and user-scoped hydration from the real backend (when Supabase is configured).
  // Automatically scopes requests based on currentUser role and institutionId,
  // ensuring real users never query or receive mock records or other organizations' private data.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const mode = getStorageModeFromConfig();
      if (mode !== 'supabase' || !isAuthenticated || !browserOnline) return;
      const isDemo = isDemoUser(currentUser);
      try {
        const testFilter = getScopedQueryFilter('tests', currentUser);
        const ssrFilter = getScopedQueryFilter('studentSyllabusRecords', currentUser);

        // BUG: bookmarks and daily goals were WRITTEN to Supabase on every
        // change but never read back, so they existed in the database and were
        // invisible on any other device (and gone after a cache clear). Read
        // them with the owner filter that getScopedQueryFilter already defined
        // for exactly this purpose. Demo accounts keep their seeded rows.
        const ownFilter = !isDemo ? { user_id: currentUser.id } : undefined;
        const feeLedgerRequest = !isDemo && hasCampusCap(currentUser, 'C6')
          ? readInstitutionStudentFeeLedger()
          : Promise.resolve<StudentFeeLedgerEntry[] | null>([]);
        // The question bank is NOT read here any more. It used to be a 5,000-row
        // full read on every boot (~4.5 MB after the JEE PYQ import, and still
        // truncated). The compact bank effect below loads id + tags for the
        // current exam once, caches it in IndexedDB under a server version, and
        // screens hydrate text on demand (`hydrateQuestions`).
        const [testsDb, marketplaceDb, examsDb, classesDb, institutionDb, ssrDb, syllabusDb, bookmarksDb, dailyGoalsDb, feeLedgerDb] = await Promise.all([
          fetchCollection('tests', testFilter).then((rows) => dropRetiredRecords(rows)),
          fetchCollection('marketplaceItems'),
          fetchCollection('exams'),
          fetchCollection('classes'),
          // Rows are written with `id = auth.uid()` (the RLS owner key) — the
          // business code lives in `schoolConnectId`. Filtering on
          // `currentUser.institutionId` could never match, so a reload fetched
          // an empty list and the admin's saved institution never came back.
          fetchCollection('institution', !isDemo ? { id: currentUser.id } : undefined),
          fetchCollection('studentSyllabusRecords', ssrFilter),
          // The published curriculum is SHARED content. Pull it in here so a
          // chapter a teacher/admin published actually appears for students —
          // local state alone could never carry it across devices.
          fetchCollection('syllabus'),
          !isDemo ? fetchCollection<BookmarkItem>('bookmarks', ownFilter) : Promise.resolve([] as BookmarkItem[]),
          !isDemo ? fetchCollection<DailyGoal>('dailyGoals', ownFilter) : Promise.resolve([] as DailyGoal[]),
          feeLedgerRequest,
        ]);
        // Activated repository banks publish their papers here (answer-free).
        // Best-effort: a deployment without the activation store simply has
        // none of these, and everything else loads as before.
        const repoPapers = await fetchRepositoryPapers().catch(() => null);
        if (cancelled) return;

        if (isDemo) {
          /**
           * DEMO: the store in memory is the truth — do NOT re-read over it.
           *
           * This block used to push `institutionDb` / `testsDb` / … back into
           * state whenever this effect ran, and it runs on every identity change
           * — including a lens switch. So a batch created as Principal, or a
           * paper published from Examinations, existed in React state and in the
           * edit journal, and was then replaced by the generated row the next
           * time the visitor changed lens. That is the second half of "data
           * reset ho ja raha hai".
           *
           * The seed itself still comes from `demoAppData()` (see the isolation
           * effect) and the visitor's writes go back into that same store
           * through `syncDemoAppData`, so nothing here needs to fetch. Only the
           * shared catalogues (exams, classes) are merged, because they are
           * platform content rather than the school's own rows.
           */
          if (examsDb.length) setExams(mergeCatalogWithDefaults(examsDb.map((r: unknown) => (r as { label: string }).label) as ExamType[], DEFAULT_EXAMS));
          if (classesDb.length) setClasses(mergeCatalogWithDefaults(classesDb.map((r: unknown) => (r as { label: string }).label), DEFAULT_CLASSES));
        } else {
          // Real user mode: strictly enforce role- and organization-scoped boundaries.
          // Real users NEVER see Aarav Sharma's mock scores or external school assessments.
          // Repository papers are PUBLIC platform content — `filterScopedTests`
          // keeps them for students/teachers/parents like any public paper
          // (institution admins get the school view, same rule as the installed
          // platform banks they already see).
          const scopedTests = filterScopedTests(
            [...(testsDb as Test[]), ...((repoPapers?.papers ?? []) as Test[])],
            currentUser,
          );
          // Keep this user's local-only/practice papers AND any paper they
          // authored that the server has not sent back yet (created while
          // offline, or still waiting for its write) — replacing the list
          // outright silently lost freshly created papers on every reconnect.
          setTests(prev => {
            const serverIds = new Set(scopedTests.map(t => t.id));
            const mine = prev.filter(
              t =>
                !serverIds.has(t.id) &&
                t.authorId === currentUser.id
            );
            return dropRetiredRecords([...mine, ...scopedTests]);
          });

          // Same merge rule as questions/tests: the server copy wins for every
          // id it returned, but a resource this user just listed (and whose
          // write has not landed yet) must not be erased by a reconnect.
          const scopedMarketplace = filterScopedMarketplace(marketplaceDb as unknown as ResourceItem[], currentUser);
          setMarketplaceItems((prev) => {
            const serverIds = new Set(scopedMarketplace.map((item) => item.id));
            const mine = prev.filter(
              (item) => !serverIds.has(item.id) && item.authorId === currentUser.id
            );
            return mine.length ? [...mine, ...scopedMarketplace] : scopedMarketplace;
          });

          if (examsDb.length) setExams(mergeCatalogWithDefaults(examsDb.map((r: unknown) => (r as { label: string }).label) as ExamType[], DEFAULT_EXAMS));
          if (classesDb.length) setClasses(mergeCatalogWithDefaults(classesDb.map((r: unknown) => (r as { label: string }).label), DEFAULT_CLASSES));

          // Set real organization details if available from the backend
          if (institutionDb.length && currentUser.institutionId) {
            const serverInstitution: Record<string, unknown> = {
              ...(institutionDb[0] as Record<string, unknown>),
              id: currentUser.institutionId || institution.id,
            };
            if (!isDemo) {
              // The safe view deliberately omits fee records. Only C6 obtains
              // them through the capability-checked RPC; clear stale local
              // snapshots when the current designation has no financial cap.
              if (hasCampusCap(currentUser, 'C6')) {
                if (feeLedgerDb !== null) serverInstitution.studentFeeLedger = feeLedgerDb;
              } else {
                serverInstitution.studentFeeLedger = [];
              }
            }
            setInstitution(normalizeInstitution(serverInstitution, institution));
          }

          // Syllabus progress is a student's OWN work (topic ticks, revision
          // flags). Replacing the list with the server read wiped every tick
          // made since the last successful write — on a reconnect, a Retry, or
          // simply before the first write landed. Keep this student's record
          // when the server did not send one back.
          // Own rows only, merged with anything this device has not synced yet.
          const ownBookmarks = (bookmarksDb as BookmarkItem[]).filter((b) => b.userId === currentUser.id);
          if (ownBookmarks.length) {
            setBookmarks((prev) => {
              const serverIds = new Set(ownBookmarks.map((b) => b.id));
              const local = prev.filter((b) => b.userId === currentUser.id && !serverIds.has(b.id));
              return [...ownBookmarks, ...local];
            });
          }
          const ownGoals = (dailyGoalsDb as DailyGoal[]).filter((g) => g.userId === currentUser.id);
          if (ownGoals.length) {
            setDailyGoals((prev) => {
              const serverIds = new Set(ownGoals.map((g) => g.id));
              const local = prev.filter((g) => g.userId === currentUser.id && !serverIds.has(g.id));
              return [...ownGoals, ...local];
            });
          }

          const scopedSsr = filterScopedSyllabusRecords(ssrDb as StudentSyllabusProgress[], currentUser);
          setStudentSyllabusRecords((prev) => {
            const serverStudents = new Set(scopedSsr.map((row) => row.studentId));
            const mine = prev.filter(
              (row) => !serverStudents.has(row.studentId) && row.studentId === currentUser.id
            );
            return mine.length ? [...mine, ...scopedSsr] : scopedSsr;
          });

          // Curriculum merge rules (deliberately conservative):
          //  • published chapters win over anything only in this browser;
          //  • a student's OWN topic completions are preserved — course content
          //    must never reset a tick the student already made.
          if (syllabusDb.length) {
            const published = (syllabusDb as unknown as Record<string, unknown>[])
              .map((row) => hydrateSyllabusChapter(row))
              .filter((ch): ch is SyllabusChapter => ch !== null);
            if (published.length) {
              setSyllabus((prev) => mergePublishedSyllabus(prev, published));
            }
          }
        }
        // M16: backend failures surface through the dataService subscription,
        // so this effect no longer has to copy the error map by hand.
      } catch {
        // Fall back gracefully to current scoped state
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [browserOnline, currentUser.id, currentUser.role, currentUser.institutionId, currentUser.accountType, isAuthenticated, syncRetryCount]);
  /**
   * Load the batches a FACULTY member teaches.
   *
   * A teacher who is hired by an institute is linked to it (their profile
   * carries the campus code), but the institute row itself is owner-only, so
   * their batches have to come from the server. Without this their teaching
   * desk said "Independent (no institution)" and showed no batches at all.
   */
  useEffect(() => {
    let cancelled = false;
    const isFaculty = currentUser.role === 'teacher' && !!currentUser.institutionId && currentUser.institutionId !== 'indep';
    if (!isFaculty || getStorageModeFromConfig() !== 'supabase') {
      setLinkedBatches([]);
      setLinkedBatchStudents([]);
      return;
    }
    fetchMyBatchesOnServer(currentUser as unknown as Record<string, unknown>)
      .then((res) => {
        if (cancelled || !res.ok) return;
        setLinkedBatches((res.batches || []) as unknown as Batch[]);
        setLinkedBatchStudents((res.students || []) as unknown as EnrolledStudent[]);
      })
      .catch(() => {
        /* The desk simply stays empty — no invented numbers. */
      });
    return () => {
      cancelled = true;
    };
  }, [currentUser.role, currentUser.institutionId, currentUser.id]);

  /**
   * MY batches — the ones this account teaches.
   *
   * The owner of an institute reads them from the row they own; a faculty
   * member reads them from the server. The ownership check accepts the
   * account uid OR the School-Connect ID, because the roster stores the
   * latter (see `src/lib/batchOwnership.ts`).
   */
  const myBatches = React.useMemo(() => {
    const source = currentUser.role === 'teacher' && linkedBatches.length ? linkedBatches : institution.batches;
    if (!source?.length) return [] as Batch[];
    return source.filter((b) => batchBelongsToTeacher(b, currentUser));
  }, [institution.batches, linkedBatches, currentUser]);

  /** The students sitting in MY batches. */
  const myBatchStudents = React.useMemo(() => {
    if (linkedBatchStudents.length) return linkedBatchStudents;
    const ids = new Set(myBatches.map((b) => b.id));
    return (institution.enrolledStudents || []).filter((r) => ids.has(r.batchId));
  }, [myBatches, linkedBatchStudents, institution.enrolledStudents]);


  // ── Compact question bank (cloud mode) ───────────────────────────────────
  // id + tags for the current exam, from ONE `pyq_bank_stubs` RPC, cached in
  // IndexedDB under the server's version string. A refresh with an unchanged
  // bank costs ~100 bytes; a changed bank ~290 KB (all of JEE Main) instead of
  // the 20–25 MB the old boot + explorer reads moved on every page load.
  // Deploys without the RPC fall back to the bounded paged read.
  const [questionBankStatus, setQuestionBankStatus] = useState<AppContextType['questionBankStatus']>('idle');
  const bankLoadRef = useRef(0);
  const [bankRefreshCount, setBankRefreshCount] = useState(0);
  useEffect(() => {
    const refresh = () => setBankRefreshCount((count) => count + 1);
    // The install event updates the current session. A student in a different
    // tab/device sees changes after returning focus to the app.
    const onFocus = () => { if (document.visibilityState === 'visible') refresh(); };
    window.addEventListener(QUESTION_BANK_CHANGED_EVENT, refresh);
    window.addEventListener('focus', onFocus);
    return () => {
      window.removeEventListener(QUESTION_BANK_CHANGED_EVENT, refresh);
      window.removeEventListener('focus', onFocus);
    };
  }, []);
  useEffect(() => {
    const mode = getStorageModeFromConfig();
    if (mode !== 'supabase' || !isAuthenticated || !browserOnline) return;
    const seq = ++bankLoadRef.current;
    let cancelled = false;
    setQuestionBankStatus('loading');
    (async () => {
      const exam = String(currentExam || 'All');
      const isDemo = isDemoUser(currentUser);
      let serverRows: Question[] | null = null;
      let preserveHydrated = false;
      let status: AppContextType['questionBankStatus'] = 'ready';
      try {
        const [stubs, repoStubs] = await Promise.all([
          loadPyqBankStubs(exam).catch(() => null),
          loadRepositoryStubs(exam).catch(() => null),
        ]);
        if (cancelled || seq !== bankLoadRef.current) return;
        if (stubs || repoStubs) {
          // Two feeds, one directory: Supabase-stored content (legacy + JEE
          // Main/WBJEE/NEET) plus the activated repository banks (BITSAT …).
          serverRows = [...(stubs?.questions ?? []), ...(repoStubs?.questions ?? [])];
          // Only reuse hydrated text when BOTH feeds say nothing changed
          // (or we're temporarily on the offline cache).
          preserveHydrated =
            (stubs ? stubs.source !== 'network' : true) &&
            (repoStubs ? repoStubs.source !== 'network' : true);
        } else {
          serverRows = (await fetchQuestionsSafe()) as Question[];
          if (cancelled || seq !== bankLoadRef.current) return;
          status = getCollectionErrors().questions ? 'error' : 'fallback';
        }
      } catch {
        status = 'error';
      }
      if (cancelled || seq !== bankLoadRef.current) return;
      setQuestionBankStatus(status);
      if (status === 'error' || !serverRows) {
        // The failure is already in the shared error store; the subscription
        // above owns the banner copy.
        return;
      }
      const safeBank = stripDemoRecords(serverRows, currentUser);
      // Demo accounts keep their seeded questions when the database is empty.
      if (isDemo && safeBank.length === 0) return;
      setQuestions((prev) => mergeBankDirectory(prev, safeBank, currentUser.id, preserveHydrated));
    })();
    return () => { cancelled = true; };
  }, [currentExam, browserOnline, currentUser.id, currentUser.role, isAuthenticated, syncRetryCount, bankRefreshCount]);

  const hydrateQuestions = useCallback(async (rows: readonly Question[]): Promise<Question[]> => {
    if (getStorageModeFromConfig() !== 'supabase') return rows as Question[];
    const stubs = rows.filter(isQuestionStub);
    if (!stubs.length) return rows as Question[];
    const full = await hydrateStubs(stubs);
    if (full.size) {
      const merged = applyHydration(rows, full);
      setQuestions((prev) => applyHydration(prev, full));
      return merged;
    }
    // Every requested stub came back without text — the rows are unreachable
    // (offline, backend down, or the ids are stale). Callers must hear about
    // it — the chapter view shows a Retry banner; silent blank rows looked
    // like the bank had simply lost its questions.
    throw new Error('Question text could not be loaded. Check your connection and try again.');
  }, []);

  // ── Resume an in-progress paper after a refresh ──────────────────────────
  const activePaperKey = (uid: string) => `active-paper:${uid}`;
  const [resumablePaper, setResumablePaper] = useState<AppContextType['resumablePaper']>(null);
  /** Engine-side saved state (answers + clock) for a test id, if any. */
  const readEngineState = (testId: string): { secondsRemaining?: number; startTimestamp?: number; pausedAt?: number; responses?: Record<string, unknown> } | null => {
    try {
      const raw = localStorage.getItem(`sc_active_test_${testId}`);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  };
  // Keep the open paper in IndexedDB while a test is being sat.
  useEffect(() => {
    if (!activeTest || !currentUser?.id) return;
    if (!Array.isArray(activeTest.questions) || activeTest.questions.length === 0) return;
    if (currentView !== 'cbt-engine' && currentView !== 'cbt-live') return;
    void idbSet(activePaperKey(currentUser.id), { test: activeTest, savedAt: new Date().toISOString() });
  }, [activeTest, currentView, currentUser]);
  // On boot: is there a paper to resume for this account?
  useEffect(() => {
    if (!isAuthenticated || !currentUser?.id) {
      setResumablePaper(null);
      return;
    }
    let cancelled = false;
    void idbGet<{ test: Test; savedAt: string }>(activePaperKey(currentUser.id)).then((saved) => {
      if (cancelled || !saved?.test?.id) return;
      const engine = readEngineState(saved.test.id);
      const started = engine?.startTimestamp;
      const durationMs = (saved.test.durationMinutes || 0) * 60 * 1000;
      // A paused practice paper does not lose time while it is away.
      const now = engine?.pausedAt || Date.now();
      // Expired (clock ran out while away) or already submitted → drop it.
      const attempted = testAttempts.some((a) => a.testId === saved.test.id && a.userId === currentUser.id && new Date(a.completedAt).getTime() >= new Date(saved.savedAt).getTime() - 1000);
      if (attempted || (started && durationMs && now > started + durationMs)) {
        void idbDelete(activePaperKey(currentUser.id));
        return;
      }
      const secondsRemaining = started && durationMs ? Math.max(0, Math.round((started + durationMs - now) / 1000)) : null;
      setResumablePaper({ test: saved.test, savedAt: saved.savedAt, secondsRemaining });
    });
    return () => { cancelled = true; };
    // Only re-evaluate on sign-in / account switch, not on every attempt change.
  }, [isAuthenticated, currentUser?.id]);
  const resumePaper = useCallback(() => {
    if (!resumablePaper) return;
    setResumablePaper(null);
    setTestPaperNotice(null);
    setActiveTest(resumablePaper.test);
    setCurrentView('cbt-engine');
  }, [resumablePaper]);
  const pausePaper = (secondsRemaining: number) => {
    if (!activeTest) return;
    setResumablePaper({ test: activeTest, savedAt: new Date().toISOString(), secondsRemaining });
    setActiveTest(null);
    setCurrentView('dashboard');
  };
  const discardResumablePaper = useCallback(() => {
    if (!resumablePaper) return;
    try { localStorage.removeItem(`sc_active_test_${resumablePaper.test.id}`); } catch { /* ignore */ }
    void idbDelete(activePaperKey(currentUser.id));
    setResumablePaper(null);
  }, [resumablePaper, currentUser.id]);

  // Warm Firebase before the user clicks Google, so the popup opens inside the
  // click's user activation (avoids auth/popup-blocked).
  useEffect(() => {
    const warm = preloadFirebaseAuth();
    if (!warm) return;
    let cancelled = false;
    warm.then(() => {
      if (cancelled) return;
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Live Supabase auth: react to sign-in / sign-out and the Google OAuth redirect
  // callback so `isAuthenticated` + `currentUser` stay in sync with the real
  // session. In demo/local mode (no Supabase) this is a no-op.
  const intentionalSignOutUntilRef = useRef(0);
  const markIntentionalSignOut = () => {
    // Supabase emits SIGNED_OUT asynchronously. Keep a tiny grace window so that
    // ONLY our own logout/delete flow is treated as explicit; random SDK
    // null-session events still get a chance to recover the persisted JWT.
    intentionalSignOutUntilRef.current = Date.now() + 10_000;
  };

  // ---------------------------------------------------------------------------
  // Silent session repair — "device-only session → real Supabase session".
  //
  // A Google/phone sign-in whose server bridge could not mint a Supabase token
  // leaves the app signed in with nothing server-verifiable behind it. That is
  // a REPAIRABLE state, not a dead account: Firebase still holds the verified
  // identity, so `upgradeLocalSessionToSupabase()` can re-run the bridge with a
  // fresh ID token. Until it succeeds the user keeps working on this device —
  // the app must never log them out for it (that was the auto-logout loop).
  // ---------------------------------------------------------------------------

  /** Is the signed-in shell backed only by a device-local session? */
  const isLocalBackedShell = (): boolean => {
    if (getStorageModeFromConfig() !== 'supabase') return false;
    // Both sources: what THIS mount decided, and what is actually in storage (a
    // session another tab — or an older build — wrote).
    return sessionBackingRef.current === 'local' || hasLocalFallbackSession();
  };

  /** One repair attempt per 5 minutes; the watchdog ticks far more often. */
  const SESSION_UPGRADE_MIN_INTERVAL_MS = 5 * 60_000;
  const sessionUpgradeAtRef = useRef(0);
  const sessionUpgradeInFlightRef = useRef(false);

  // One-shot URL cleanup, and the reason is not cosmetic: a replayed OAuth
  // callback (?code= / #access_token=) always fails its exchange, and auth-js
  // then returns from _initialize() without ever running _recoverAndRefresh().
  // The page loses INITIAL_SESSION (subscribeAuth stays silent) and, worse, the
  // token auto-refresh timer — so the JWT ages out and the next revalidate tick
  // reports "server rejected this session" for somebody who never signed out.
  // Cleaning the address bar once boot has decided there IS a shell puts the
  // next load back on the normal recovery path.
  // Runs only when signed in: LoginPage does its own cleanup while signed out,
  // because it still needs those params to show the handshake and to fall back
  // to Firebase.
  useEffect(() => {
    if (isAuthLoading || !isAuthenticated) return;
    if (consumeOAuthCallbackParams() && import.meta.env.DEV) {
      logger.info('[auth] OAuth callback params cleaned from the address bar');
    }
  }, [isAuthLoading, isAuthenticated]);

  const attemptSessionUpgrade = async (source: string, force = false): Promise<boolean> => {
    if (getStorageModeFromConfig() !== 'supabase') return false;
    // A real session already backs the shell — nothing to repair.
    if (sessionBackingRef.current === 'supabase') return false;
    if (sessionUpgradeInFlightRef.current) return false;
    const now = Date.now();
    if (!force && now - sessionUpgradeAtRef.current < SESSION_UPGRADE_MIN_INTERVAL_MS) return false;

    sessionUpgradeInFlightRef.current = true;
    sessionUpgradeAtRef.current = now;
    try {
      const result = await upgradeLocalSessionToSupabase(source);
      if (result.ok) {
        // Either we just minted one, or one appeared meanwhile (another tab).
        // supabase-js fires SIGNED_IN and the normal hydration path takes over.
        noteSessionBacking('supabase');
        return true;
      }
      // `no-persisted-firebase-user` is the ordinary case for an email/password
      // account — not worth a warning on every tick.
      if (result.reason && result.reason !== 'no-persisted-firebase-user') {
        logger.warn(
          `[auth] device session could not be upgraded to a Supabase session (${source}): ${result.reason}`
        );
      }
      return false;
    } catch (err) {
      logger.warn('[auth] session upgrade attempt threw; keeping the device session:', err);
      return false;
    } finally {
      sessionUpgradeInFlightRef.current = false;
    }
  };

  /** The banner's "Connect now" button: retry immediately, ignoring the throttle. */
  const retrySessionUpgrade = async (): Promise<boolean> =>
    attemptSessionUpgrade('manual-retry', true);

  // ---------------------------------------------------------------------------
  // Server-side session verification — the "account deleted in the Supabase
  // dashboard" case.
  //
  // WHY THIS HAS TO EXIST AT ALL
  // ----------------------------
  // `supabase.auth.getSession()` is a **localStorage read**. In auth-js 2.112.4
  // `GoTrueClient.__loadSession()` hands back the stored session untouched
  // whenever `expires_at` is still in the future — it makes NO network call.
  // Deleting the user from the dashboard changes nothing in this browser: the
  // JWT stays cryptographically valid until it expires, so every refresh
  // re-authenticates an account that no longer exists. `onAuthStateChange`
  // never fires either, because supabase-js only emits SIGNED_OUT when *it*
  // removes the session.
  //
  // Worse, the still-valid JWT means PostgREST still accepts writes, so
  // `ensureProfile()` would silently RE-CREATE the deleted `profiles` row
  // (`profile_insert_own`, migration 017: `WITH CHECK (id = auth.uid())`).
  //
  // The only call that actually asks the server is `auth.getUser()`, so the
  // shell asks it before it trusts a cached session.
  // ---------------------------------------------------------------------------
  const sessionVerifiedAtRef = useRef(0);
  /**
   * Hard ceiling on one verification. This gate sits ON the boot path, so a
   * slow or hanging `/auth/v1/user` must never hold the spinner hostage —
   * without a ceiling the app would sit on the loading screen for as long as
   * the browser is willing to wait on the socket. On timeout we answer "not
   * dead" and let the 2-minute poll / tab-focus check catch it later, which is
   * the same optimistic trade the rest of the auth layer already makes.
   */
  const SESSION_VERIFY_TIMEOUT_MS = 4000;

  /**
   * Confirm with Supabase that the cached JWT still belongs to a LIVE account.
   *
   * Returns `dead: true` only when the server rejected the session TWICE in a
   * row (~400ms apart). A network failure is NEVER treated as dead — that
   * distinction is what caused the "baar baar logout ho jaata hai" bug — and
   * the second opinion also absorbs a token that expires between the two calls.
   *
   * THIRD VERDICT (`unsupported`): there is no Supabase session at all AND the
   * signed-in shell is backed by a device-only session. Nothing was rejected —
   * there was nothing to ask about — so this is NOT dead. Reporting it as dead
   * is precisely what logged Google/phone fallback users out every two minutes.
   */
  const confirmSessionIsDead = async (): Promise<{
    dead: boolean;
    reason?: string;
    noLocalSession?: boolean;
    /** Signed in on this device, but no Supabase session exists to validate. */
    unsupported?: boolean;
  }> => {
    if (getStorageModeFromConfig() !== 'supabase') return { dead: false };
    // One answer per 15s. Boot and onAuthStateChange's INITIAL_SESSION fire
    // back-to-back for the same session; without this each would run its own
    // pair of round-trips, and a tab-focus storm would hammer /auth/v1/user.
    if (Date.now() - sessionVerifiedAtRef.current < 15_000) return { dead: false };

    const verify = async (): Promise<{
      dead: boolean;
      reason?: string;
      noLocalSession?: boolean;
      unsupported?: boolean;
    }> => {
      // A server-confirmed healthy session is the ONLY thing that resets the
      // automatic sign-out budget — not mere hydration. A loop re-hydrates the
      // same session on every boot, so resetting on hydration would let the
      // loop run forever; resetting on proof lets a recovered account act again.
      // `transient` (network blip, 5xx) is not proof either way.
      const confirmed = (r: { valid?: boolean; transient?: boolean }): boolean =>
        Boolean(r.valid) && !r.transient;
      const first = await revalidateSession();
      if (first.valid || first.transient) {
        if (confirmed(first)) {
          sessionVerifiedAtRef.current = Date.now();
          clearAutomaticSignOutLog();
        }
        return { dead: false, reason: first.reason };
      }
      await new Promise((resolve) => setTimeout(resolve, 400));
      const second = await revalidateSession();
      if (second.valid || second.transient) {
        if (confirmed(second)) {
          sessionVerifiedAtRef.current = Date.now();
          clearAutomaticSignOutLog();
        }
        return { dead: false, reason: second.reason };
      }
      const noLocalSession = Boolean(first.noLocalSession && second.noLocalSession);
      // No Supabase session behind a device-backed shell is NOT a rejection:
      // the account was never asked about. Keep the user signed in and let the
      // repair path (attemptSessionUpgrade) do its job.
      if (noLocalSession && isLocalBackedShell()) {
        return {
          dead: false,
          unsupported: true,
          reason: second.reason || first.reason,
          noLocalSession: true,
        };
      }
      return {
        dead: true,
        reason: second.reason || first.reason,
        noLocalSession,
      };
    };

    let ceiling: ReturnType<typeof setTimeout> | undefined;
    try {
      return await Promise.race([
        verify(),
        new Promise<{ dead: boolean; reason: string }>((resolve) => {
          ceiling = setTimeout(
            () => resolve({ dead: false, reason: 'session check timed out' }),
            SESSION_VERIFY_TIMEOUT_MS
          );
        }),
      ]);
    } catch (err) {
      // A throwing check is not proof the account is gone.
      logger.warn('[auth] session verification threw; keeping the session:', err);
      return { dead: false, reason: (err as Error)?.message || 'verification error' };
    } finally {
      if (ceiling) clearTimeout(ceiling);
    }
  };

  /**
   * Tear the session down after the server proved it is dead.
   *
   * `signout()` calls `auth.signOut()`, and auth-js clears `sb-*-auth-token`
   * even when GoTrue answers "User from sub claim in JWT does not exist" (its
   * `_signOut` treats 401/403/404 as "already gone"). That matters: leaving the
   * stale JWT in storage would let the very next refresh sign the deleted
   * account straight back in.
   */
  const hardSignOutDeadSession = async (reason?: string): Promise<void> => {
    // Circuit breaker. A genuine "this account is gone" verdict signs the user
    // out the first time — that is budget entry one. What must never happen
    // again is the REPETITION (signed in → tick → signed out → boot restores →
    // signed in → …), because repetition is the whole bug. When the budget is
    // spent we keep the device session, say so on the banner, and let the
    // silent repair path keep working.
    const guard = requestAutomaticSignOut();
    if (!guard.allowed) {
      logger.error(
        `[auth] refusing automatic sign-out #${guard.recent + 1} within 30 minutes${
          reason ? ` (${reason})` : ''
        } — keeping the device session instead. Something is rejecting this session in a loop; automatic sign-out resumes in ~${Math.max(
          1,
          Math.round(guard.retryInMs / 60_000)
        )} min.`
      );
      // Refusing only helps if there IS a shell to refuse for. Boot asks the
      // server before hydrating, so at this point nothing may be signed in yet
      // — put the device session up explicitly when the device still has one.
      let kept = sessionBackingRef.current !== 'none';
      try {
        const fallback = restoreLocalSession();
        if (fallback && !shouldClearStaleDemoOnMount(fallback, false)) {
          adoptRealProfile(fallback);
          setIsAuthenticated(true);
          setNeedsOnboarding(!isOnboardingComplete(fallback.id));
          kept = true;
        }
      } catch {
        /* nothing on the device to keep */
      }
      // Say out loud what is holding the shell up: the banner explains the
      // limited sync, and the watchdog reads "device-only" instead of counting
      // towards another sign-out.
      noteSessionBacking(kept ? 'local' : 'none');
      // Back off for a full verify interval so nothing hammers the server.
      sessionVerifiedAtRef.current = Date.now();
      setIsAuthLoading(false);
      if (kept) void attemptSessionUpgrade('signout-guard');
      return;
    }
    logger.warn(
      `[auth] server rejected this session${reason ? ` (${reason})` : ''} — signing out`
    );
    markIntentionalSignOut();
    try {
      await signout();
    } catch {
      // Network error on /logout — clearSession() below still drops the local
      // copy, which is what stops the next refresh from re-hydrating.
    }
    clearSession();
    sessionVerifiedAtRef.current = 0;
    // The shell is signed out: nothing backs it any more, and a later repair
    // attempt must not be blocked by the throttle from the session we just
    // threw away.
    noteSessionBacking('none');
    sessionUpgradeAtRef.current = 0;
    setIsAuthenticated(false);
    setNeedsOnboarding(false);
    setCurrentUser(INITIAL_PROFILES.student);
    setCurrentView('dashboard');
    setIsAuthLoading(false);
  };

  useEffect(() => {
    let mounted = true;
    // Track whether we have ever seen a valid session in this mount. If we
    // have, a subsequent null-session event is more likely transient (token
    // refresh race, network blip) and should not instantly sign the user out.
    let hasSeenSession = false;

    // Helper: raw Supabase token still in storage even though getSession() returned null.
    // This is the signal that INITIAL_SESSION's null is a transient refresh race,
    // not a real logout. Scanning for sb-*-auth-token is safe - Supabase JS uses
    // localStorage with that prefix and the value is a JSON containing access_token.
    const hasRawSupabaseToken = (): boolean => {
      try {
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i) || '';
          if (k.startsWith('sb-') && k.endsWith('-auth-token')) {
            const v = localStorage.getItem(k);
            if (v && v.includes('access_token')) return true;
          }
        }
        for (let i = 0; i < sessionStorage.length; i++) {
          const k = sessionStorage.key(i) || '';
          if (k.startsWith('sb-') && k.endsWith('-auth-token')) {
            const v = sessionStorage.getItem(k);
            if (v && v.includes('access_token')) return true;
          }
        }
      } catch {
        /* storage unavailable */
      }
      return false;
    };

    const hydrateSupabaseSession = async (activeSession: Session, source: string): Promise<boolean> => {
      if (!activeSession?.user) return false;

      // GATE: never trust a session the server has not confirmed. Without this
      // a deleted account keeps getting hydrated on every INITIAL_SESSION /
      // TOKEN_REFRESHED, because getSession() only reads localStorage.
      const verdict = await confirmSessionIsDead();
      if (!mounted) return true;
      if (verdict.dead) {
        await hardSignOutDeadSession(verdict.reason);
        return true;
      }

      hasSeenSession = true;
      const authId = activeSession.user.id;

      // A real, server-confirmed Supabase session backs the shell from here on.
      // Stamped BEFORE the profile fetch so a slow/failing ensureProfile round
      // trip can never leave the watchdog thinking this is a device-only session.
      noteSessionBacking('supabase');
      markSessionSupabaseBacked(authId, activeSession.user.email);

      // Route EVERY hydration through ensureProfile — never
      // `getProfileByUserId() || ensureProfile()`. The `||` short-circuits,
      // so an already-existing row skipped the name reconciliation, and an
      // existing row is exactly the cross-device case: the phone created it
      // from the Gmail prefix while the typed name stayed on the laptop.
      // ensureProfile reads the existing row itself, creates it from the
      // pending sign-up payload when it is missing, and repairs a
      // placeholder name in both cases.
      const profile = await ensureProfile(
        authId,
        activeSession.user.email || undefined,
        (activeSession.user.user_metadata as Record<string, unknown>) || null
      );

      if (!mounted) return true;

      if (profile) {
        // Never yank a demo persona off the screen for a token refresh.
        adoptRealProfile(profile);
        setIsAuthenticated(true);
        // D: only send the user to onboarding when it genuinely was never
        // completed for THIS account — not on every token refresh.
        const done = isOnboardingComplete(authId);
        if (import.meta.env.DEV) logger.info(`[auth] session for ${profile.email || authId}: profile ready via ${source}, onboardingComplete=${done}`);
        setNeedsOnboarding(!done);
        if (mounted) setIsAuthLoading(false);
        return true;
      }

      // Nothing usable from `profiles` (offline / RPC or RLS deployment gap).
      // Keep the VALID authenticated identity, but never leave the seeded guest
      // profile in its place: that scoped every NCERT progress write and route
      // decision to the wrong uid after an otherwise successful sign-in.
      logger.warn('[auth] profile unavailable; using an auth-identity shell while hydration retries');
      const fallback = buildProfileHydrationFallback(
        authId,
        activeSession.user.email,
        (activeSession.user.user_metadata as Record<string, unknown>) || null
      );
      adoptRealProfile(fallback);
      setIsAuthenticated(true);
      setNeedsOnboarding(false);
      if (mounted) setIsAuthLoading(false);
      return true;
    };

    const recoverPersistedSupabaseSession = async (event: string): Promise<Session | null> => {
      const supabase = getSupabase();
      if (!supabase) return null;
      try {
        const { data } = await supabase.auth.getSession();
        return data.session ?? null;
      } catch (err) {
        logger.warn(`[auth] could not re-read persisted session after ${event}; leaving auth state unchanged if possible:`, err);
        return null;
      }
    };

    const unsubscribe = subscribeAuth(async (session, event) => {
      try {
        if (session?.user) {
          await hydrateSupabaseSession(session, event);
          return;
        }

        // Supabase can emit INITIAL_SESSION + null while _recoverAndRefresh() is
        // still hiccuping on the network, even though the valid JWT remains in
        // localStorage. Do NOT trust that null blindly: re-read getSession()
        // (local persisted cache) and recover if a real session is present.
        const explicitSignOut = event === 'SIGNED_OUT' && intentionalSignOutUntilRef.current > Date.now();
        if (!explicitSignOut) {
          const recovered = await recoverPersistedSupabaseSession(event);
          if (recovered?.user) {
            if (import.meta.env.DEV) logger.warn(`[auth] ${event} delivered a null session, but a persisted Supabase session exists — recovering instead of logging out`);
            await hydrateSupabaseSession(recovered, `${event}/recovered`);
            return;
          }
          // No Supabase session — but maybe a local fallback exists (Firebase
          // phone/google that fell back to sc_auth_session because server did
          // not mint a Supabase token). Keeping that user signed in on refresh
          // is better than a mysterious logout, even though Supabase RLS won't
          // work until the session is repaired.
          try {
            const fallback = restoreLocalSession();
            if (fallback && !shouldClearStaleDemoOnMount(fallback, false)) {
              logger.info('[auth] subscribeAuth: no Supabase session, restoring local fallback');
              adoptRealProfile(fallback);
              setIsAuthenticated(true);
              // Say out loud what this shell is backed by, so the session
              // watchdog reads "device-only session" instead of "the server
              // rejected this account" — and then try to repair it.
              noteSessionBacking('local');
              setNeedsOnboarding(!isOnboardingComplete(fallback.id));
              if (mounted) setIsAuthLoading(false);
              // Two different repairs, both wanted: hand the API a credential
              // for this identity now, then try to upgrade the device-only
              // session to a real Supabase one in the background (a no-op
              // outside Supabase mode).
              void adoptServerSessionFor(fallback);
              void attemptSessionUpgrade('subscribeAuth-fallback');
              return;
            }
          } catch {
            /* ignore fallback errors */
          }
          // Still nothing — but if raw token exists on INITIAL_SESSION, it's a
          // transient refresh race. Don't log out yet; retry once after a short
          // delay while keeping the spinner (so user doesn't see a flash login).
          if (event === 'INITIAL_SESSION' && hasRawSupabaseToken()) {
            logger.warn('[auth] INITIAL_SESSION null but raw token present — transient, retrying in 900ms');
            setTimeout(async () => {
              if (!mounted) return;
              const retry = await recoverPersistedSupabaseSession('retry');
              if (retry?.user) {
                await hydrateSupabaseSession(retry, 'retry');
                return;
              }
              // Retry also found fallback?
              try {
                const fb2 = restoreLocalSession();
                if (fb2 && !shouldClearStaleDemoOnMount(fb2, false)) {
                  adoptRealProfile(fb2);
                  setIsAuthenticated(true);
                  noteSessionBacking('local');
                  setNeedsOnboarding(!isOnboardingComplete(fb2.id));
                  setIsAuthLoading(false);
                  void attemptSessionUpgrade('subscribeAuth-retry');
                  return;
                }
              } catch {}
              // Truly no session after retry
              if (mounted) {
                noteSessionBacking('none');
                setIsAuthenticated(false);
                setIsAuthLoading(false);
              }
            }, 900);
            return;
          }
        } else {
          intentionalSignOutUntilRef.current = 0;
        }

        // If we have already seen a valid session and this is a non-sign-out
        // null (TOKEN_REFRESHED / USER_UPDATED races), treat it as transient.
        // A SIGNED_OUT event with no recoverable cached session means the
        // session was really removed (logout in this tab/another tab), so it
        // should still land on the login page immediately.
        if (hasSeenSession && event !== 'SIGNED_OUT' && !explicitSignOut) {
          logger.warn(`[auth] session went null during ${event} — deferring to revalidation poll instead of signing out`);
          if (mounted) setIsAuthLoading(false);
          return;
        }

        // No Supabase session on this device and no local fallback.
        if (import.meta.env.DEV) logger.info(`[auth] no Supabase session (event=${event}) — real sign-in required`);
        noteSessionBacking('none');
        setIsAuthenticated(false);
        if (mounted) setIsAuthLoading(false);
      } catch (err) {
        // Never force onboarding because a network call failed — that is what sent
        // already-onboarded users back to the Welcome screen (D).
        logger.warn('[auth] onAuthStateChange handler failed; leaving session state untouched:', err);
        if (mounted) setIsAuthLoading(false);
      }
    });

    // Failsafe only: the handler above (INITIAL_SESSION) and the boot effect's
    // eager restore normally clear the spinner first. Kept generous (5s) so a slow
    // profile fetch (ensureProfile round-trip) never flashes the login page.
    const timer = setTimeout(() => {
      if (mounted) setIsAuthLoading(false);
    }, 5000);

    return () => {
      mounted = false;
      clearTimeout(timer);
      unsubscribe();
    };
  }, []);

  // Server-side session revalidation (issue: "user deleted from Supabase but the
  // app still shows them logged in").
  //
  // Boot already asks the server once (see confirmSessionIsDead above), so this
  // poll is the BACKSTOP for a tab that stays open: it re-asks every 2 minutes
  // and, critically, every time the tab becomes visible again — which is exactly
  // the "delete the user in the Supabase dashboard, switch back to the app"
  // flow. Without the focus check that flow could sit unnoticed for 2 minutes.
  //
  // GRACE PERIOD: `confirmSessionIsDead()` is the grace period now. It only
  // reports dead after TWO server rejections in a row, and never counts a
  // network failure — so a hiccup or a transient 500 cannot kick the user out
  // (that was the root cause of the "baar baar logout ho jaata hai" bug). The
  // old "3 consecutive failures" counter could not work at all: it lived in the
  // effect closure, so every page refresh reset it to 0 and a user who kept
  // refreshing never reached the third strike.
  //
  // WHAT THIS POLL MAY NEVER DO: sign out a shell that is backed by a
  // DEVICE-ONLY session (Google/phone sign-in whose server bridge could not
  // mint a Supabase token). There is no session for the server to reject, so
  // "No local session" is not a verdict on the account — and boot restores that
  // very session on the next load, so signing out here produced an endless
  // "signed in → logged out ~2 minutes later → signed in again" loop
  // (`[auth] no Supabase session behind the signed-in shell, tick 1/3 …`).
  // `confirmSessionIsDead()` reports that state as `unsupported` instead of
  // `dead`, and this poll answers it with a background repair attempt.
  //
  // Runs only in Supabase mode; local/demo mode has no server to ask and
  // revalidateSession() reports valid immediately there.

  // Revalidation only makes sense while the app believes the user is signed in.
  // When logged out, revalidateSession() answers "No local session" on every
  // tick and the poll would log a spurious "session validation failed" warning
  // (and eventually call signout() on an already-signed-out visitor).
  const isAuthenticatedRef = useRef(isAuthenticated);
  useEffect(() => { isAuthenticatedRef.current = isAuthenticated; }, [isAuthenticated]);

  useEffect(() => {
    let cancelled = false;
    let inFlight = false;
    // Only used for the "there is no Supabase session at all" verdict WHILE the
    // shell is NOT device-backed — i.e. a Supabase session that vanished from
    // under a signed-in shell (expired refresh token, storage cleared by the
    // browser). That gets 3 ticks of patience, then an honest single sign-out.
    // A device-backed shell never reaches this counter: it is `unsupported`.
    let noSessionTicks = 0;

    const check = async () => {
      // Runs only in Supabase mode. A `mode:'local'` sc_auth_session must NOT
      // skip this poll here: the poll is also what keeps repairing it. Local
      // mode has no server to ask, so there we return early and stay as-is.
      if (getStorageModeFromConfig() !== 'supabase') return;

      // Not signed in (or never restored) → nothing to revalidate; stay silent.
      if (!isAuthenticatedRef.current) {
        noSessionTicks = 0;
        return;
      }

      // The 15s cache inside confirmSessionIsDead already de-dupes rapid
      // focus/visibility storms; this guard just stops two overlapping calls.
      if (inFlight) return;
      inFlight = true;
      try {
        const verdict = await confirmSessionIsDead();
        if (cancelled) return;

        // Signed in on this device with no Supabase session behind it. Keep the
        // user signed in and try to repair the session (rate-limited to one
        // attempt per 5 minutes inside attemptSessionUpgrade).
        if (verdict.unsupported) {
          noSessionTicks = 0;
          if (sessionBackingRef.current !== 'local') noteSessionBacking('local');
          void attemptSessionUpgrade('watchdog');
          return;
        }

        if (!verdict.dead) {
          noSessionTicks = 0;
          return;
        }
        if (verdict.noLocalSession) {
          noSessionTicks += 1;
          if (noSessionTicks < 3) {
            logger.warn(
              `[auth] Supabase session disappeared behind the signed-in shell, tick ${noSessionTicks}/3`
            );
            return;
          }
        }
        // The SERVER rejected a real session (deleted account, revoked/expired
        // JWT), or a session vanished with nothing on this device to fall back
        // to. Either way this is an honest, single sign-out — and because
        // hardSignOutDeadSession() clears the stored session and stamps the
        // backing 'none', nothing restores it, so it cannot loop.
        await hardSignOutDeadSession(verdict.reason);
      } catch (err) {
        // `check()` is fired with `void` from a timer, focus and visibility
        // listener. Anything thrown here was an unhandled rejection on every
        // tick; the watchdog can simply try again next time.
        logger.warn('[auth] session watchdog tick failed', err);
      } finally {
        inFlight = false;
      }
    };

    // Delay the first check by 5 seconds to give the session time to fully
    // hydrate (token refresh etc.) before we ask the server about it.
    const initialTimer = setTimeout(() => {
      if (!cancelled) void check();
    }, 5000);

    const id = setInterval(() => void check(), 120_000);

    // "Deleted the account in another tab, came back here" must not wait for
    // the next 2-minute tick. Guarded the same way the chat-poll wake listeners
    // are (above), so a non-DOM render never throws on `window`/`document`.
    const onFocus = () => {
      if (!cancelled) void check();
    };
    const onVisibility = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') onFocus();
    };
    if (typeof window !== 'undefined') window.addEventListener('focus', onFocus);
    if (typeof document !== 'undefined') document.addEventListener('visibilitychange', onVisibility);

    return () => {
      cancelled = true;
      clearTimeout(initialTimer);
      clearInterval(id);
      if (typeof window !== 'undefined') window.removeEventListener('focus', onFocus);
      if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  // Keep the address bar in step with the current view so Back/Forward work.
  //
  // Navigation in this app is plain React state — setCurrentView() never touched
  // the history stack, so every screen shared one single history entry. Back
  // therefore either did nothing or left the app entirely. Each view change now
  // pushes a real entry, and popstate drives the state back the other way.
  const viewSyncedRef = useRef(false);
  const suppressPushRef = useRef(false);

  useEffect(() => {
    // Consume the flag first, whatever else happens. Leaving it set would make
    // the *next* user-driven navigation replace instead of push, silently
    // swallowing a back step.
    const fromPopState = suppressPushRef.current;
    suppressPushRef.current = false;

    if (syncViewToUrl(currentView, { replace: fromPopState || !viewSyncedRef.current })) {
      viewSyncedRef.current = true;
    }
  }, [currentView]);

  useEffect(() => {
    const onPopState = () => {
      const next = viewFromUrl();
      if (!next) return;
      // FIX(C2) / QA-STU-17: a hand-edited or Back-navigated ?view= must not open
      // another role's portal — and refusing it must leave the ADDRESS BAR honest
      // too. This used to `return` and lean on the render gate + correction effect,
      // which left the URL, the history entry and the user's understanding out of
      // sync. One rule, one behaviour: a foreign entry goes through the same
      // guarded setter, so Back/Forward cannot leave the address bar advertising a
      // portal that the state guard refuses to render (that silent divergence was
      // QA-STU-17 — `return` here looked safe but left URL, history and the user's
      // understanding all out of sync).
      if (!isViewAllowedForUser(currentUser, next)) {
        setCurrentView(next);
        return;
      }
      suppressPushRef.current = true; // browser moved us; do not push again
      setCurrentView(next);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
    // F2: re-subscribe when the guarded setter changes (role change) — a []
    // here would pin the FIRST role's guard for the whole session, so Back
    // after a role switch would navigate with stale permissions.
  }, [setCurrentView]);

  // F2: correct a disallowed deep link (?view=…) or a stale view after a role
  // change. Skipped while logged out (LoginPage owns the screen) and during
  // onboarding (the wizard owns the screen; completeOnboarding lands on the
  // role home explicitly).
  //
  // MERGE NOTE: the narrower FIX(C2) that used to live in App.tsx is gone. main's
  // PR #67 landed the same guard independently and returns <NotFoundView /> for a
  // cross-role ?view=, which is the stronger posture - a 404 does not confirm the
  // other role's screen exists, whereas our RoleDeniedView named it. That gate is
  // still the cold-load backstop: the initial view is read from the URL before the
  // session resolves, so it never passes through the guarded setter.
  //
  // QA-STU-20: three layers, ONE rule. This used to be a genuine disagreement —
  // the popstate handler filtered with main's prefix denylist (`ROLE_SCOPED_PREFIXES`),
  // this effect corrected with the per-role allowlist, and `App.tsx` kept a third
  // hand-copied `Set` per role, so `?view=student-marketplace` as a parent was
  // allowed by two of the three and denied by the third: a flash of the wrong
  // portal, then a bounce, and a Back button that replayed the argument.
  // `VIEW_ROLES` in `src/lib/viewRoute.ts` is now the single source; the setter,
  // this effect, the popstate listener and the render gate all call it (the
  // prefix rule survives only as an alias for importers that still use the old
  // name). `sidebarNavMatchesViewRoles.test.tsx` pins the map against the
  // Sidebar's own menus, and `studentRoleGuard.test.ts` pins that every
  // `AppView` has an owner and that the aliases cannot drift apart.
  /**
   * The identity whose view has already been reconciled once.
   *
   * Boot and a role/persona switch both arrive with a view that belonged to the
   * PREVIOUS identity (the demo's stored URL, the last sidebar entry, the
   * default `dashboard`). Correcting that is the point of the effect below —
   * but announcing it is not: a demo visitor who switched to the teacher lens
   * was greeted by "dashboard is a screen for another part of School-Connect…
   * stayed locked for your teacher account" before they had asked for
   * anything. A refusal is only news when the visitor actually asked for that
   * screen on purpose — and that path (`setCurrentView` / popstate) sets the
   * notice itself.
   */
  const reconciledIdentityRef = useRef('');

  useEffect(() => {
    if (!isAuthenticated || needsOnboarding) return;
    if (
      !isViewAllowedForUser(currentUser, currentView) ||
      !trackViewAllowed(currentView, currentUser)
    ) {
      // Boot / role-change path (a stale or hand-typed `?view=` the setter never
      // saw). Correct the state + URL — and NOT via `setCurrentView`, whose
      // allowed branch would clear a notice in the same batch.
      const identity = `${currentUser.id}|${currentUser.role}`;
      const isSettling = reconciledIdentityRef.current !== identity;
      reconciledIdentityRef.current = identity;
      if (!isSettling) setBlockedView(currentView);
      const home = ROLE_HOME[currentUser.role];
      setCurrentViewState(home);
      syncViewToUrl(home, { replace: true });
      return;
    }
    reconciledIdentityRef.current = `${currentUser.id}|${currentUser.role}`;
  }, [isAuthenticated, needsOnboarding, currentUser.id, currentUser.role, currentView, setCurrentView]);

  // Institute Discovery: ask the server, once per signed-in identity, whether
  // this account holds the platform-admin capability. Failures stay silent and
  // keep the flag false — the capability is invisible-by-default, and every
  // admin API re-verifies regardless of what this UI flag says.
  React.useEffect(() => {
    if (!isAuthenticated || !platformAdminAccount.id) {
      setPlatformAdminStatus({ identity: '', isAdmin: false });
      return;
    }
    const identity = `${platformAdminAccount.id}:${platformAdminAccount.email.trim().toLowerCase()}`;
    // A DEMO LENS is not an account: the request's bearer token is still the
    // owner's, and `/api/platform-admin/status` answers from that token (the
    // route is lens-exempt). So the question stays "is the OWNER the platform
    // admin?" — otherwise entering the demo as a teacher would hide the one
    // screen where demo access is granted.
    if (!demo.activeLens && isDemoUser(currentUser)) {
      // Seeded local demo profiles are not server-authorized owners. Keep the
      // real capability false; the local preview flag controls shell visibility.
      setPlatformAdminStatus({ identity, isAdmin: false });
      return;
    }
    // Real registered users must be verified against server-side PLATFORM_ADMIN_EMAIL(S)
    let alive = true;
    setPlatformAdminStatus({ identity, isAdmin: false });
    fetchPlatformAdminStatus({ id: platformAdminAccount.id, email: platformAdminAccount.email })
      .then((isAdmin) => {
        if (alive) setPlatformAdminStatus({ identity, isAdmin });
      })
      .catch(() => {
        if (alive) setPlatformAdminStatus({ identity, isAdmin: false });
      });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated, platformAdminAccount.id, platformAdminAccount.email, demo.activeLens]);

  // B3: the name to show when a parent/teacher screen refers to "the child".
  // Derived from the linked child directory; falls back to the signed-in user so
  // nothing renders a hardcoded demo name.
  const childDisplayName = React.useMemo(() => {
    const linkedId = (currentUser.linkedChildIds?.[0] || '').trim().toUpperCase();
    if (linkedId) {
      // Real link first: the accepted sent-entry carries the server-stamped
      // child name (the parent cannot read the child's row — RLS forbids it).
      const fromLink = (currentUser.sentChildRequests || []).find(
        (r) =>
          (r.studentSchoolConnectId || r.childId || '').trim().toUpperCase() === linkedId &&
          r.status === 'accepted'
      )?.childName;
      if (fromLink) return fromLink;
      // The showcase directory is a DEMO fixture. Real IDs are minted from the
      // same `SC-STU-1000..9999` space it occupies, so an ungated lookup let a
      // real parent whose child's ID collided with a seeded one see the FIXTURE's
      // name as their own child. Gate it to demo sessions; a real user falls
      // through to the code, which is the honest "name unknown yet" answer.
      const fromDirectory = isDemoUser(currentUser)
        ? STUDENT_PARENT_DIRECTORY.find((s) => s.studentSchoolConnectId === linkedId)?.studentName ||
          CLASSMATE_DIRECTORY.find((c) => c.schoolConnectId === linkedId)?.name
        : undefined;
      if (fromDirectory) return fromDirectory;
      /**
       * The DEMO school's own roster.
       *
       * The two fixtures above are static sample rows; the demo school builds
       * its 195 students fresh on every load, so none of them is listed there.
       * A demo parent therefore saw "SC-STU-51788140's learning overview" under
       * their own child's scorecards while the roster right beside it had the
       * name, the class and the guardian.
       */
      if (isDemoUser(currentUser)) {
        const fromSchool = currentDemoSchool()
          ?.profiles.find((p) => p.schoolConnectId === linkedId)?.name;
        if (fromSchool) return fromSchool;
      }
      // Linked but name unknown (e.g. fresh link on another device): show the
      // code rather than a wrong name.
      return linkedId;
    }
    return currentUser.role === 'parent' ? 'your child' : currentUser.name;
  }, [currentUser, currentUser.linkedChildIds, currentUser.sentChildRequests, currentUser.name, currentUser.role]);

  // -------------------------------------------------------------------------
  // Boot session restore. (Demo mode has been removed.)
  //
  // There is no auto-login any more: no `?demo=1`, no `sc_dev_demo` flag, no
  // seeded demo student in dev builds. Every visitor — locally and in
  // production — starts on the login page and must sign in for real.
  //
  // All this effect does is (a) scrub demo leftovers a previous build stored in
  // this browser, and (b) let a genuine local session (used when no Supabase
  // project is configured) through without re-authenticating.
  // -------------------------------------------------------------------------
  useEffect(() => {
    // Intentionally NO "run once" ref here. React StrictMode mounts, unmounts
    // and remounts effects in development/live preview; a ref guard cancels the
    // first restore and then skips the real second restore, which leaves users
    // looking logged out after refresh. The per-run `cancelled` flags below
    // already make this safe and idempotent.

    // Drop `sc_dev_demo` / `?demo=1` so an old bookmark or a tab that once ran
    // the demo cannot resurrect it.
    clearDemoArtifacts();

    // SUPABASE MODE — restore the persisted session EAGERLY, before the loading
    // screen is dismissed. The old flow relied solely on onAuthStateChange's
    // async INITIAL_SESSION, while this effect cleared `isAuthLoading` right
    // away — so on every refresh the app first painted the login page and only
    // later (if the session restored cleanly) flipped back to the dashboard.
    // That flash was exactly the "baar baar logout / refresh par dobara login"
    // experience. Reading getSession() here and hydrating the profile keeps the
    // spinner up until we actually know whether the visitor is signed in.
    if (getStorageModeFromConfig() === 'supabase') {
      let cancelled = false;
      // Track whether THIS effect has resolved auth; if not, subscribeAuth is
      // the safety net and must be allowed to clear the spinner.
      let bootResolved = false;
      (async () => {
        try {
          const supabase = getSupabase();
          const { data } = supabase
            ? await supabase.auth.getSession()
            : { data: { session: null } };
          if (cancelled) return;

          const authUser = data.session?.user;
          if (authUser) {
            // Ask the server BEFORE hydrating. This is the fix for "Supabase
            // mein user delete kiya, refresh karne par bhi logged in dikha":
            // getSession() above never left the browser, so on its own it would
            // happily re-authenticate a deleted account — and ensureProfile()
            // would then re-create the deleted `profiles` row.
            const verdict = await confirmSessionIsDead();
            if (cancelled) return;
            if (verdict.dead) {
              await hardSignOutDeadSession(verdict.reason);
              bootResolved = true;
              return;
            }

            const profile = await ensureProfile(
              authUser.id,
              authUser.email || undefined,
              (authUser.user_metadata as Record<string, unknown>) || null
            );
            if (cancelled) return;
            // A real Supabase session backs this shell (see sessionBacking).
            noteSessionBacking('supabase');
            markSessionSupabaseBacked(authUser.id, authUser.email);
            if (profile) {
              // Boot is a hydration path too: a reload inside the demo must not
              // paint the owner's dashboard for a frame (that flash is the
              // "account refresh ho gaya" the visitor reported).
              adoptRealProfile(profile);
              setIsAuthenticated(true);
              setNeedsOnboarding(!isOnboardingComplete(profile.id));
            } else {
              // JWT is valid but the profile row is temporarily unreadable. Keep
              // the real auth uid — never authenticate the seeded guest profile.
              adoptRealProfile(
                buildProfileHydrationFallback(
                  authUser.id,
                  authUser.email,
                  (authUser.user_metadata as Record<string, unknown>) || null
                )
              );
              setIsAuthenticated(true);
              setNeedsOnboarding(false);
              logger.warn('[auth] boot: profile unavailable; using an auth-identity shell while hydration retries');
            }
            bootResolved = true;
            if (!cancelled) setIsAuthLoading(false);
            return;
          }
          // No Supabase session — check for a local fallback (Firebase Google/Phone
          // sign-in that wrote only sc_auth_session because the server did not mint
          // a Supabase token). Without this, those users ALWAYS log out on refresh
          // in Supabase mode because boot and subscribeAuth both ignore sc_auth_session.
          try {
            const fallback = restoreLocalSession();
            if (fallback && !shouldClearStaleDemoOnMount(fallback, false)) {
              if (cancelled) return;
              adoptRealProfile(fallback);
              setIsAuthenticated(true);
              // Device-only session: the watchdog must read it as "no Supabase
              // session to validate" and NEVER as "the server rejected this
              // account" — that misreading logged these users out on a timer.
              noteSessionBacking('local');
              setNeedsOnboarding(!isOnboardingComplete(fallback.id));
              bootResolved = true;
              if (!cancelled) setIsAuthLoading(false);
              logger.info('[auth] boot: restored local fallback session in supabase mode');
              // Re-attach the API credential the login route signed for this
              // identity (a no-op when the stored token is still valid)...
              void adoptServerSessionFor(fallback);
              // ...and repair the backing session in the background: Firebase
              // still holds the verified identity, so the bridge can usually
              // mint a real Supabase session.
              void attemptSessionUpgrade('boot');
              return;
            }
          } catch {
            /* ignore fallback read errors */
          }
          // No session at all — let subscribeAuth's INITIAL_SESSION + recovery
          // decide. Do NOT clear spinner here; its recovery (getSession re-read)
          // may still find a session that this getSession missed due to token
          // refresh timing. A failsafe timer below guarantees we don't spin forever.
        } catch (err) {
          // subscribeAuth remains the safety net — never crash the boot over a
          // failed eager restore.
          logger.warn('[auth] boot session restore failed; relying on onAuthStateChange:', err);
          if (!cancelled && !bootResolved) setIsAuthLoading(false);
          return;
        }
        // If we reach here, boot did not resolve auth (no session). Schedule a
        // failsafe so spinner doesn't hang if subscribeAuth never fires
        // (e.g., getSupabase() is null because runtime config failed).
        if (!bootResolved && !cancelled) {
          setTimeout(() => {
            if (!cancelled) setIsAuthLoading((prev) => (prev ? false : prev));
          }, 4000);
        }
      })();
      return () => {
        cancelled = true;
      };
    }

    // LOCAL MODE — no Supabase project is configured, so a `mode:'local'`
    // session in sc_auth_session IS the session: there is no server to mint a
    // JWT and nothing to revalidate against. (In Supabase mode the same marker
    // means "device-only session": it is restored above as `sessionBacking:
    // 'local'` and repaired in the background, never treated as authenticated
    // by the watchdog.)
    const restored = restoreLocalSession();

    // If the stored session is the seeded demo profile (Aarav), drop it: demo
    // sessions no longer exist, and leaving it in place would open the app on
    // the demo dashboard and make real logins fail with "No matching demo
    // account" — the stale demo session occupies the session key. A real
    // sign-up never uses this id (buildProfile uses `user_<timestamp>`), so
    // genuine accounts are untouched.
    if (shouldClearStaleDemoOnMount(restored, false)) {
      clearSession();
      noteSessionBacking('none');
      setIsAuthenticated(false);
      setCurrentUser(INITIAL_PROFILES.student);
      setIsAuthLoading(false);
      return;
    }

    // A real session wins. In local mode (no Supabase project) nothing else
    // will ever hydrate it — `subscribeAuth` is a no-op without a client — so
    // the stored profile is applied here.
    if (restored) {
      adoptRealProfile(restored);
      setIsAuthenticated(true);
      noteSessionBacking('local');
      setNeedsOnboarding(!isOnboardingComplete(restored.id));
      // Hand the API a credential for this restored session. Without it a
      // returning (remembered) user was signed in everywhere except the server,
      // and the first protected button they pressed answered "Invalid or expired
      // session token." Fire-and-forget: local data works either way.
      void adoptServerSessionFor(restored);
    } else {
      // Nothing restored: say so explicitly, or the session watchdog is left
      // guessing between "no session" and "a session the server rejected".
      noteSessionBacking('none');
    }
    setIsAuthLoading(false);
  }, []);

  // A valid Supabase identity can outlive a transient profiles RPC/network
  // failure. While the marked auth shell keeps curriculum and on-device
  // progress usable, retry hydration with bounded backoff so durable sync does
  // not remain paused until the next token refresh (which may be nearly an hour).
  useEffect(() => {
    if (
      getStorageModeFromConfig() !== 'supabase' ||
      !isAuthenticated ||
      !currentUser.profileHydrationPending
    ) return;

    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let delayMs = 2500;

    const schedule = () => {
      if (cancelled) return;
      timer = setTimeout(() => void retry(), delayMs);
      delayMs = Math.min(delayMs * 2, 30_000);
    };

    const retry = async () => {
      try {
        const supabase = getSupabase();
        const session = supabase ? (await supabase.auth.getSession()).data.session : null;
        if (cancelled) return;
        if (!session?.user || session.user.id !== currentUser.id) return;
        const profile = await ensureProfile(
          session.user.id,
          session.user.email || undefined,
          (session.user.user_metadata as Record<string, unknown>) || null
        );
        if (cancelled) return;
        if (!profile) {
          schedule();
          return;
        }
        clearPendingSignup(profile.email);
        adoptRealProfile(profile);
        setNeedsOnboarding(!isOnboardingComplete(profile.id));
        if (import.meta.env.DEV) logger.info('[auth] delayed profile hydration recovered; durable sync resumed');
      } catch {
        schedule();
      }
    };

    schedule();
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [isAuthenticated, currentUser.id, currentUser.profileHydrationPending]);

  /**
   * DEV ROLE PREVIEW = THE DEMO SCHOOL, NOT A THIN MOCK.
   *
   * The "Preview Student/Teacher/Parent/Institute" buttons on the login page
   * (and the sidebar's Switch Role rows) used to swap in `INITIAL_PROFILES` —
   * the pre-demo mock story. That story has no forum threads, no friends, no
   * study groups, no school test series, no book-store catalogue and no
   * institute directory, so every preview opened on half-empty screens while
   * the demo school built for exactly this purpose sat unloaded in its module
   * store. The preview now does what the button promises — "Development mock
   * school: choose a connected profile to preview" — by building the school in
   * this browser and entering the matching LENS (`enterDemoLens`), which also
   * writes the demo session so every collection hydrates from one story.
   * The old INITIAL_PROFILES path survives only as the fallback below.
   */
  const PREVIEW_LENS_FOR_ROLE: Record<UserRole, DemoLens> = {
    student: 'student',
    parent: 'parent',
    teacher: 'teacher',
    institution_admin: 'admin',
  };

  const switchRole = (role: UserRole) => {
    // Role preview exists ONLY where there is no real Supabase backend (local
    // mode): the account is on this device, so swapping in another role's
    // local profile is safe and instantly reachable. In Supabase mode the role
    // comes from the authenticated JWT and RLS enforces it — impersonation
    // there would either break every write or fake access the account must not
    // have, so the switcher is hidden there entirely (canSwitchRoles(), the
    // exact rule the Navbar / ProfileModal / RoleSwitcherBottomSheet gates use,
    // so the UI and the action never disagree — no button that silently does
    // nothing).
    if (!canSwitchRoles()) {
      logger.warn('[switchRole] Role switching is disabled in Supabase mode — sign in as that role instead.');
      return;
    }
    if (INITIAL_PROFILES[role]) {
      void enterPreviewLens(PREVIEW_LENS_FOR_ROLE[role], role);
    }
  };

  /** Enter the demo school's lens for a DEV preview role (see switchRole). */
  const enterPreviewLens = async (lens: DemoLens, role: UserRole) => {
    try {
      // The school must be OWNED by a stable id or the demo session cannot be
      // restored. A lens persona is never the owner; the signed-in real
      // account is, and before any sign-in the seeded dev student stands in.
      const ownerId =
        realProfileRef.current?.id ||
        (!isDemoUser(currentUserRef.current) ? currentUserRef.current?.id : '') ||
        readDemoSession()?.ownerId ||
        INITIAL_PROFILES.student.id;
      // Already wearing this exact lens on this exact school? Then this is a
      // no-op re-tap, not a re-entry — rebuilding the session and re-rendering
      // the whole app for it made the preview buttons feel stuck under double
      // taps and made every repeated press pay the full school hydration.
      const activeSession = readDemoSession();
      if (
        activeSession &&
        activeSession.lens === lens &&
        activeSession.ownerId === ownerId &&
        demoLensRef.current === lens &&
        currentUserRef.current?.id === activeSession.personaId &&
        isDemoUser(currentUserRef.current)
      ) {
        setIsAuthenticated(true);
        setNeedsOnboarding(false);
        return;
      }
      if (!demoStoreLoaded(ownerId)) {
        // A (re)built school is a fresh story: drop the one-hydration-per-owner
        // flag so the seed actually lands in this tab's collections.
        demoHydratedRef.current = null;
        ensureDemoStore(ownerId);
      }
      rememberDemoAllowed(ownerId);
      // Local preview = immediate access (no credentials needed — everything
      // stays on this device), same as the old INITIAL_PROFILES path.
      setIsAuthenticated(true);
      setNeedsOnboarding(false);
      const entered = await enterDemoLens(
        lens,
        ownerId,
        realProfileRef.current?.email || currentUserRef.current?.email || ''
      );
      if (entered.ok) return;
    } catch (err) {
      logger.warn('[switchRole] demo-school preview failed; falling back to the mock profile', err);
    }
    // Fallback: the thin mock preview — still better than a dead button.
    if (INITIAL_PROFILES[role]) {
      setCurrentUser(INITIAL_PROFILES[role]);
      setIsAuthenticated(true);
      if (role === 'parent') setCurrentView('parent-mirror');
      else if (role === 'institution_admin') setCurrentView('institution-portal');
      else if (role === 'teacher') setCurrentView('teacher-portal');
      else setCurrentView('dashboard');
    }
  };

  const updateUserProfile = (updates: Partial<UserProfile>) => {
    setCurrentUser((prev) => {
      const next = { ...prev, ...updates };
      // Local (demo) mode has no backend: write the profile back into the
      // on-device account registry so link requests/accepts and every other
      // profile edit survive a sign-out instead of living only in this tab.
      if (getStorageModeFromConfig() !== 'supabase' && prev?.id) {
        patchLocalProfileById(prev.id, updates);
      }
      return next;
    });
  };

  /**
   * CHANGE THE INSTITUTE DESIGNATION.
   *
   * A designation grants permissions, so it is NOT a profile field the browser
   * may write: the `profiles` UPDATE policy is permissive, and a coordinator
   * who could set their own designation could hand themselves the faculty
   * roster and the public listing.
   *
   * The change therefore goes through the server (service role), which
   * enforces the product rule:
   *   - you may take TEACHING power for yourself (it is your own craft);
   *   - you may not take CAMPUS power you do not already hold;
   *   - the owner of the institute may set any designation on themselves.
   */
  const changeInstituteDesignation = async (
    next: InstituteDesignation
  ): Promise<{ ok: boolean; message: string }> => {
    if (currentUser.role !== 'institution_admin') {
      return { ok: false, message: 'Only an institute account has a designation.' };
    }
    if (designationOf(currentUser) === next) {
      return { ok: true, message: 'No change to save.' };
    }
    if (getStorageModeFromConfig() === 'supabase') {
      const res = await changeDesignationOnServer(
        next,
        undefined,
        currentUser as unknown as Record<string, unknown>
      );
      if (!res.ok) return { ok: false, message: res.message };
    } else {
      // Local (demo) mode: the same rule, applied on the device. There is one
      // admin account per demo institute, so the owner may set any
      // designation on themselves.
      if (!canSelfChangeDesignation(currentUser, next) && designationOf(currentUser) !== 'owner') {
        return {
          ok: false,
          message: 'You cannot give yourself more campus powers. Ask the institute owner for that.',
        };
      }
    }
    updateUserProfile({ instituteDesignation: next });
    return { ok: true, message: 'Designation updated.' };
  };

  /**
   * "Become a founder" — the Independent Teacher upgrade.
   *
   * A teacher who runs their own tuition or coaching centre needs the campus
   * console (batches, roster, staff, public listing) AND the teaching desk
   * (papers, tests, doubts) from ONE account. This turns the account they
   * already have into the institute they run — no second login, no lost
   * history.
   *
   * The role string becomes 'institution_admin' (that is what the data layer
   * trusts for "owns an institution row") and `instituteDesignation` becomes
   * 'teacher' — the FOUNDER flag that opens the teaching desk on top of the
   * campus console. See `src/lib/designations.ts`.
   *
   * In Supabase mode the promotion runs on the server: `profiles.role` is
   * immutable to browser clients (migration 016 — a student must not be able
   * to promote themselves), so the browser cannot write this row itself.
   */
  const becomeInstituteFounder = async (payload: {
    name: string;
    type: Institution['type'];
    city?: string;
    establishedYear?: number;
  }): Promise<{ ok: boolean; message: string }> => {
    const name = payload.name.trim();
    if (!name) return { ok: false, message: 'Please enter your institute name.' };
    const city = payload.city?.trim() || undefined;

    // The institution basics are parked under the account's email, exactly
    // like the sign-up path does — the institution scaffold effect reads this
    // key to pick the type and city of the new record.
    const parkBasics = () => {
      saveLocal(`pendingInstitution_${(currentUser.email || '').trim().toLowerCase()}`, {
        type: payload.type,
        city,
        establishedYear: payload.establishedYear,
      });
    };

    if (getStorageModeFromConfig() === 'supabase') {
      const res = await becomeInstituteFounderOnServer(
        { name, type: payload.type, city, establishedYear: payload.establishedYear },
        currentUser as unknown as Record<string, unknown>
      );
      if (!res.ok) return { ok: false, message: res.message };
      const promoted = res.profile;
      if (promoted) {
        updateUserProfile({
          role: promoted.role,
          accountType: promoted.accountType,
          instituteDesignation: promoted.instituteDesignation,
          institutionId: promoted.institutionId,
          institutionName: promoted.institutionName,
          schoolConnectId: promoted.schoolConnectId,
          city: promoted.city || city,
        });
      }
      parkBasics();
      // The role changed in THIS tick, so the guarded setter would still see
      // the old (teacher) role and bounce the navigation back to the Faculty
      // Desk. The view is legitimate for the NEW role, so write it directly
      // and keep the address bar honest.
      setCurrentViewState('institution-portal');
      syncViewToUrl('institution-portal', { replace: true });
      setBlockedView(null);
      return { ok: true, message: res.message };
    }

    // Local (demo) mode: there is no backend to protect, so the promotion is
    // a plain profile edit on this device.
    const instituteCode = makeSchoolConnectId('INS');
    updateUserProfile({
      role: 'institution_admin',
      accountType: 'institution',
      instituteDesignation: 'teacher',
      institutionId: instituteCode,
      institutionName: name,
      schoolConnectId: instituteCode,
      city,
      designation: currentUser.designation || 'Teacher',
    });
    parkBasics();
    setCurrentViewState('institution-portal');
    syncViewToUrl('institution-portal', { replace: true });
    setBlockedView(null);
    return {
      ok: true,
      message: `${name} is set up — you now have the campus console and the teaching desk.`,
    };
  };

  // --- Auth handlers (Supabase when configured, local demo otherwise) ---

  /**
   * Apply a successful auth result to app state (B1/B3).
   *
   * Every sign-in path (password, Google, email-verification code, login OTP)
   * returns the real profile — it must land in `currentUser`, otherwise the app
   * keeps rendering whatever was in localStorage (the demo "Aarav Sharma"
   * profile) and the Welcome screen shows the wrong email.
   */
  // M7/M14: every sign-in/up used to land on the (student) 'dashboard' no
  // matter the role — a parent had no path to Parent Mirror. Route to the
  // role's home instead; an explicit ?view= deep link still wins.
  const routeToRoleHome = (role: UserRole | undefined): void => {
    if (viewFromUrl()) return;
    if (role === 'parent') setCurrentView('parent-mirror');
    else if (role === 'teacher') setCurrentView('teacher-portal');
    else if (role === 'institution_admin') setCurrentView('institution-portal');
    else setCurrentView('dashboard');
  };

  const applyAuthResult = (result: AuthResult): void => {
    if (!result.ok || !result.user) return;
    const profile = result.user;
    // A fresh sign-in owns its own institution record again — the wipe-time
    // write block must not survive into the next account.
    suppressInstitutionSaveRef.current = false;
    if (import.meta.env.DEV) {
      // Dev-only: this line writes the signed-in user's email to the console,
      // which is fine on a laptop and not fine on a shared lab machine.
      logger.info(`[auth] applying profile ${profile.email || profile.id} (role=${profile.role})`);
    }
    setCurrentUser(profile);
    setIsAuthenticated(true);
    // A returning user with a completed profile never sees onboarding again (D).
    if (profile.role && profile.schoolConnectId) {
      markOnboardingComplete(profile.id);
      setNeedsOnboarding(false);
    }
    // Record WHAT backs this new session. Supabase sign-ins are followed by
    // SIGNED_IN → hydrateSupabaseSession (which stamps 'supabase'); a Google or
    // phone sign-in whose bridge could not mint a token has only a device
    // session, and the watchdog must be told that instead of discovering it two
    // minutes later and logging the user out.
    void resolveSessionBackingAfterSignIn();
  };

  /**
   * Look at what the just-finished sign-in actually produced and stamp
   * `sessionBacking` accordingly.
   *
   * The delay absorbs the magic-link exchange (`verifyOtp`) that the Google and
   * phone bridges run right before returning: reading the session in the same
   * tick would report "no session" for a sign-in that is one await away from
   * having a real one.
   */
  const resolveSessionBackingAfterSignIn = async (): Promise<void> => {
    if (getStorageModeFromConfig() !== 'supabase') {
      noteSessionBacking('local');
      return;
    }
    await new Promise((resolve) => setTimeout(resolve, 1500));
    let hasSupabaseSession = false;
    try {
      const supabase = getSupabase();
      hasSupabaseSession = Boolean(supabase && (await supabase.auth.getSession()).data.session);
    } catch {
      hasSupabaseSession = false;
    }
    if (hasSupabaseSession) {
      noteSessionBacking('supabase');
      return;
    }
    if (!isAuthenticatedRef.current) return; // signed out again meanwhile
    noteSessionBacking('local');
    // The sign-in path itself just tried the bridge, so don't hammer it again —
    // only remember when it was tried. The watchdog/boot retries on schedule.
    sessionUpgradeAtRef.current = Date.now();
  };

  // When Firebase Google sign-in used the REDIRECT flow (because the browser
  // blocked the popup), the user comes back on the site URL with the result in
  // Firebase's redirect cache. Complete that session here on mount.
  const firebaseRedirectDoneRef = useRef(false);
  useEffect(() => {
    if (firebaseRedirectDoneRef.current) return;
    firebaseRedirectDoneRef.current = true;
    let cancelled = false;
    (async () => {
      try {
        const result = await completeFirebaseGoogleRedirect();
        if (!cancelled && result.ok && result.user) {
          applyAuthResult(result);
          if (!isOnboardingComplete(result.user.id)) setNeedsOnboarding(true);
          routeToRoleHome(result.user.role);
          trackEvent('login', { method: 'google' });
          setIsAuthLoading(false);
        }
      } catch (err) {
        logger.warn('[auth] Firebase Google redirect completion failed:', err);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const registerAccount = async (payload: SignupPayload): Promise<AuthResult> => {
    const result = await signup(payload);
    // Institution basics typed at sign-up (type / city / established year) are
    // parked per e-mail: the institution record itself is only scaffolded once
    // the admin is signed in (after confirmation), see the DATA ISOLATION effect.
    if (result.ok && payload.role === 'institution_admin') {
      saveLocal(`pendingInstitution_${payload.email.trim().toLowerCase()}`, {
        type: payload.institutionType,
        city: payload.city?.trim() || undefined,
        establishedYear: payload.establishedYear,
      });
    }

    if (result.ok && result.user) {
      applyAuthResult(result);
      markOnboardingComplete(result.user.id);
      routeToRoleHome(result.user.role);
      trackEvent('signup', { role: result.user.role });
      return result;
    }

    // Email confirmation required: there is no session (and no profile row) yet,
    // but the verification / onboarding screens must already show the identity the
    // user just typed — not the demo profile (B1/B3).
    if (result.ok && result.needsConfirmation) {
      const roleCode =
        payload.role === 'parent' ? 'PAR' : payload.role === 'teacher' ? 'TCH'
          : payload.role === 'institution_admin' ? 'INS' : 'STU';
      setCurrentUser((prev) => ({
        ...prev,
        id: `pending_${payload.email.toLowerCase()}`,
        name: payload.name.trim(),
        email: payload.email.trim().toLowerCase(),
        role: payload.role,
        accountType: payload.accountType,
        targetExam: (payload.targetExam || prev.targetExam) as ExamType,
        standardClass: payload.standardClass || prev.standardClass,
        institutionName: payload.institutionName,
        subject: payload.subject || prev.subject,
        qualifications: payload.qualifications || prev.qualifications,
        experience: payload.experience || prev.experience,
        designation: payload.designation || prev.designation,
        // The institute-side designation the person picked — the confirmation
        // screen shows the identity they typed, and the account that is
        // created carries the same one.
        instituteDesignation:
          payload.role === 'institution_admin'
            ? payload.instituteDesignation || prev.instituteDesignation
            : prev.instituteDesignation,
        city: payload.city || prev.city,
        schoolConnectId: `SC-${roleCode}-0000`,
      }));
      setIsAuthenticated(false);
      trackEvent('signup', { role: payload.role, confirmed: false });
    }

    return result;
  };

  const loginAccount = async (email: string, password: string): Promise<AuthResult> => {
    const result = await signin(email, password);
    if (result.ok && result.user) {
      applyAuthResult(result);
      routeToRoleHome(result.user.role);
      trackEvent('login', { method: 'email', role: result.user.role });
    }
    return result;
  };

  const loginWithGoogle = async (): Promise<AuthResult> => {
    const result = await signInWithGoogle();
    if (result.ok && result.user) {
      applyAuthResult(result);
      // Ask role/class before showing a dashboard — but only if this account has
      // not completed onboarding before (D).
      if (!isOnboardingComplete(result.user.id)) {
        setNeedsOnboarding(true);
      }
      routeToRoleHome(result.user.role);
      trackEvent('login', { method: 'google' });
    }
    return result;
  };

  // Finish onboarding after Google sign-in: persist the chosen role/class and
  // route to the matching dashboard.
  const completeOnboarding = (data: {
    role: UserRole;
    targetExam?: ExamType;
    /**
     * Prep track chosen in the wizard. `[]` = "not preparing for any exam"
     * (school/class only) and is a real answer, not a missing one: it hides
     * every exam surface instead of parking the student on the JEE Main
     * default. `undefined` keeps whatever the profile already had.
     */
    enrolledExams?: ExamType[];
    standardClass?: string;
    name?: string;
    subject?: SubjectName;
    qualifications?: string;
    experience?: string;
    designation?: string;
    instituteDesignation?: InstituteDesignation;
    relationship?: ParentRelationship;
    /** Institution-admin onboarding: the institution record they run. */
    institution?: {
      name: string;
      type: Institution['type'];
      city: string;
      contactEmail: string;
      contactPhone: string;
      establishedYear?: number;
    };
  }) => {
    const roleCode = data.role === 'parent' ? 'PAR' : data.role === 'teacher' ? 'TCH' : data.role === 'institution_admin' ? 'INS' : 'STU';
    const newSchoolConnectId = makeSchoolConnectId(roleCode);
    const randomSuffix = newSchoolConnectId.slice(-8);
    setCurrentUser((prev) => {
      // D: remember that this account finished onboarding, so a later token
      // refresh cannot bounce it back to the Welcome screen.
      markOnboardingComplete(prev.id);
      // Prep track: an explicit list wins (an empty list is the school-only
      // answer); otherwise the wizard's single exam choice becomes the list.
      // `targetExam` stays the ACTIVE exam so every exam-scoped screen, the SEO
      // copy and the exam-schedule helper keep working unchanged.
      const nextEnrolledExams = Array.isArray(data.enrolledExams)
        ? data.enrolledExams
        : data.targetExam
          ? [data.targetExam]
          : prev.enrolledExams;
      const next = {
        ...prev,
        name: data.name?.trim() || prev.name,
        role: data.role,
        accountType: data.role === 'institution_admin' ? 'institution' : prev.accountType || 'independent',
        // The institute-side role. 'teacher' = a founder: this account runs
        // the campus AND teaches there, so it gets both portals.
        instituteDesignation:
          data.role === 'institution_admin'
            ? data.instituteDesignation || prev.instituteDesignation
            : prev.instituteDesignation,
        targetExam:
          (nextEnrolledExams && nextEnrolledExams.length ? nextEnrolledExams[0] : undefined) ||
          data.targetExam ||
          prev.targetExam,
        enrolledExams: nextEnrolledExams,
        standardClass: data.standardClass || prev.standardClass,
        subject: data.subject || prev.subject,
        qualifications: data.qualifications?.trim() || prev.qualifications,
        experience: data.experience?.trim() || prev.experience,
        designation: data.designation?.trim() || prev.designation,
        relationship: data.relationship || prev.relationship,
        // Never keep the 0000 placeholder from a pending sign-up.
        schoolConnectId:
          !prev.schoolConnectId || prev.schoolConnectId.endsWith('-0000')
            ? newSchoolConnectId
            : prev.schoolConnectId,
      };
      // FIX(C1): onboarding used to stop at setCurrentUser(), so the name /
      // subject / qualifications / experience the teacher typed lived ONLY in
      // this tab. Sign out -> sign in rebuilt the profile from the account
      // registry and every one of those answers was gone for good (onboarding
      // is never re-run). Mirror what updateUserProfile() does: in local mode
      // write the finished profile back into the on-device registry too.
      // Idempotent, so a StrictMode double-invoke is harmless.
      if (getStorageModeFromConfig() !== 'supabase' && prev?.id) {
        patchLocalProfileById(prev.id, {
          name: next.name,
          role: next.role,
          accountType: next.accountType,
          instituteDesignation: next.instituteDesignation,
          targetExam: next.targetExam,
          enrolledExams: next.enrolledExams,
          standardClass: next.standardClass,
          subject: next.subject,
          qualifications: next.qualifications,
          experience: next.experience,
          designation: next.designation,
          relationship: next.relationship,
          schoolConnectId: next.schoolConnectId,
        });
      }
      return next;
    });
    // Institution admins own an institution record. Without this the portal
    // opens on the shared demo institution (or the empty placeholder), so the
    // admin could not actually run their own organisation.
    if (data.role === 'institution_admin' && data.institution?.name?.trim()) {
      setInstitution((prev) => ({
        ...prev,
        name: data.institution!.name.trim(),
        type: data.institution!.type,
        schoolConnectId:
          prev.schoolConnectId && prev.schoolConnectId !== EMPTY_INSTITUTION.schoolConnectId
            ? prev.schoolConnectId
            : `SC-INS-${randomSuffix}`,
        city: data.institution!.city.trim(),
        contactEmail: data.institution!.contactEmail.trim(),
        contactPhone: data.institution!.contactPhone.trim(),
        establishedYear: data.institution!.establishedYear || prev.establishedYear,
      }));
    }

    setNeedsOnboarding(false);
    if (data.role === 'parent') setCurrentView('parent-mirror');
    else if (data.role === 'teacher') setCurrentView('teacher-portal');
    else if (data.role === 'institution_admin') setCurrentView('institution-portal');
    else setCurrentView('dashboard');
  };

  const logoutAccount = async (): Promise<void> => {
    markIntentionalSignOut();
    // Forget what the sync layer believes is already on the server — the next
    // account must never inherit this one's write memory.
    clearAllCollectionErrors();
    await signout();
    // Scrub any leftover demo flag from an older build so sign-out always
    // returns to the clean login page.
    sessionStorage.removeItem('sc_dev_demo');
    noteSessionBacking('none');
    sessionUpgradeAtRef.current = 0;
    setIsAuthenticated(false);
    // Reset to the default guest template so no private data lingers on screen.
    setCurrentUser(INITIAL_PROFILES.student);
    // Raw setter on purpose: the guarded one would read this render's STALE
    // role (state updates queue) and bounce 'dashboard' to the old role's
    // home. Cosmetic either way — logged-out always renders LoginPage — but
    // the plain value keeps the next boot's deep-link logic honest.
    setCurrentViewState('dashboard');
  };

  // Complete User Account & Data Deletion Flow (Privacy & Right to Erasure).
  //
  // Two phases, strictly in order:
  //   1. VERIFY — the caller passes the ownership proof the user just gave
  //      (their current password, or the OTP code from their own email/phone).
  //      No proof, no wipe — a stolen session alone can never delete anyone.
  //   2. WIPE — every trace of the account is removed:
  //        • Supabase mode: the server hard-deletes ALL owned rows, the
  //          profile row and the auth user itself (DELETE /api/auth/account),
  //          so the account can never log back in. If the server cannot be
  //          reached, a best-effort client-side wipe runs instead.
  //        • Every mode: ALL on-device buckets for the account (app data, the
  //          study layer, AI chat history, pending codes, the registry record)
  //          are purged and the session is torn down.
  //   3. LAND ON THE LOGIN PAGE — the app signs out (`isAuthenticated=false`),
  //      so the user sees LoginPage. The old code forgot this flag and reset
  //      the state to the DEMO seed, which is exactly how a deleted account
  //      "landed in the demo account".
  const verifiedDeletePermitRef = useRef<{
    userId: string;
    token: string;
    expiresAt: number;
  } | null>(null);

  const deleteCurrentUserData = async (
    verification: DeleteVerification
  ): Promise<{ ok: boolean; error?: string }> => {
    if (!verification) {
      return { ok: false, error: 'Please confirm your password or the OTP code to delete your account.' };
    }

    // If a Demo School lens is active, `realProfileRef.current` holds the actual
    // signed-in account while `currentUser` holds the `demo_*` persona.
    const departingProfile = realProfileRef.current ?? currentUser;
    const wasDemo = isDemoUser(departingProfile);
    const uid = departingProfile.id;

    // --- Phase 1: prove ownership RIGHT NOW ---
    // Reuse a still-fresh `deleteToken` when retrying after a transient Phase-2
    // failure so a burned 6-digit OTP is NOT re-submitted to `verify-code`
    // (which used to fail with "Invalid or expired code" on retry).
    const cachedPermit = verifiedDeletePermitRef.current;
    let deleteToken: string | undefined =
      getStorageModeFromConfig() === 'supabase' &&
      cachedPermit &&
      cachedPermit.userId === uid &&
      cachedPermit.expiresAt > Date.now()
        ? cachedPermit.token
        : undefined;

    if (!deleteToken) {
      if (verification.kind === 'password') {
        const check = await verifyDeleteAccountPassword(verification.password);
        if (!check.ok) return { ok: false, error: check.error || 'Verification failed.' };
        deleteToken = check.deleteToken;
      } else {
        const check = await verifyDeleteAccountCode(
          verification.contact,
          verification.channel,
          verification.code
        );
        if (!check.ok) return { ok: false, error: check.error || 'Verification failed.' };
        deleteToken = check.deleteToken;
      }
      if (deleteToken) {
        verifiedDeletePermitRef.current = {
          userId: uid,
          token: deleteToken,
          expiresAt: Date.now() + 9 * 60 * 1000,
        };
      }
    }

    // --- Phase 2a: server-side wipe (Supabase mode) ---
    if (getStorageModeFromConfig() === 'supabase') {
      let serverWiped = false;
      if (deleteToken) {
        const res = await deleteAccountOnServer(deleteToken);
        serverWiped = res.ok;
        if (!res.ok && res.partial) {
          // The rows are gone but the AUTH IDENTITY survived. Signing out here
          // would tell the user the account is deleted while that identity can
          // still log in — and, worse, the next sign-up on the same Gmail would
          // inherit it (the "role student me wapas chala gaya" bug). Keep the
          // session and report the truth so the user can retry.
          verifiedDeletePermitRef.current = res.retryDeleteToken
            ? {
                userId: uid,
                token: res.retryDeleteToken,
                expiresAt: Date.now() + 9 * 60 * 1000,
              }
            : null;
          logger.warn('[delete] server erased the data but could not remove the identity:', res.error);
          return {
            ok: false,
            error:
              res.error ||
              'Your data was erased, but the sign-in identity could not be removed. Please retry in a minute.',
          };
        }
        if (!res.ok && res.code === 'DELETE_PERMIT_INVALID') {
          verifiedDeletePermitRef.current = null;
          // The ownership proof did not reach this server instance (or expired).
          // Nothing was deleted; the code was already spent, so the way forward
          // is a FRESH code — say exactly that instead of the bare 403 text.
          logger.warn('[delete] permit rejected by the server:', res.error);
          return {
            ok: false,
            error:
              'That verification is no longer valid. Tap "Resend code", enter the fresh 6-digit code and try again.',
          };
        }
        if (!res.ok && !res.unavailable) {
          // The server has a working service key but the wipe failed. Falling
          // back here would delete the rows the owner is allowed to delete and
          // then sign out — telling the user the account is gone while it is
          // not. Report it and let them retry.
          logger.warn('[delete] server wipe failed:', res.error);
          return { ok: false, error: res.error || 'Account deletion failed. Please try again.' };
        }
        if (!res.ok) {
          logger.warn('[delete] server wipe unavailable, falling back to client-side wipe:', res.error);
        } else if (res.failures?.length) {
          logger.warn('[delete] server wipe reported partial failures:', res.failures.join(', '));
        }
      }
      verifiedDeletePermitRef.current = null;
      if (!serverWiped) {
        // Fallback: remove whatever the owner RLS DELETE policies allow, directly.
        await Promise.allSettled([
          deleteOwnedRows('testAttempts', 'user_id', uid),
          deleteOwnedRows('dailyGoals', 'user_id', uid),
          deleteOwnedRows('bookmarks', 'user_id', uid),
          deleteOwnedRows('tests', 'author_id', uid),
          deleteOwnedRows('questions', 'author_id', uid),
          deleteOwnedRows('chatMessages', 'sender_id', uid),
          deleteOwnedRows('marketplaceItems', 'author_id', uid),
          deleteOwnedRows('flashcards', 'user_id', uid),
          deleteOwnedRows('mindMaps', 'user_id', uid),
          deleteOwnedRows('studySessions', 'user_id', uid),
          deleteOwnedRows('friends', 'user_id', uid),
          deleteOwnedRows('studyGroups', 'user_id', uid),
          deleteOwnedRows('forumThreads', 'user_id', uid),
          deleteOwnedRows('studentSyllabusRecords', 'student_id', uid),
          deleteOwnedRows('institution', 'id', uid),
          deleteOwnedRows('currentUser', 'id', uid),
        ]);
      }
    } else {
      // F5: scrub me from every SURVIVING profile's link state, or the other
      // side keeps a ghost (an accepted entry + roster code pointing at an
      // account that no longer exists).
      purgeLinkCounterparts(departingProfile);
    }

    // Local/demo mode: the account itself lives in the on-device registry —
    // remove it, or the "deleted" account could sign straight back in. This runs
    // in Supabase mode too: a device that once held a local-mode (or Firebase
    // Google fallback) record for this email would otherwise keep a whole
    // second copy of the account — with its old role — after the server copy is
    // gone. Deletion must leave NOTHING that can rebuild the account.
    purgeLocalAccountRecords(departingProfile);

    // --- Phase 2b: purge EVERYTHING this account owns on this device ---
    // Keep the institution write-through effect quiet from here on: one render
    // later `signout()` swaps in the guest (demo) profile, and the effect would
    // otherwise re-create `sc_institution` with the just-deleted record.
    suppressInstitutionSaveRef.current = true;
    // The keys this account actually owns. Everything the isolation layer
    // persists for a real user is namespaced by user id, so a wipe has to target
    // those — clearing only the shared `sc_*` keys deleted the DEMO dataset and
    // left the departing user's own rows behind.
    const SCOPED_COLLECTIONS = [
      'preparation_v1',
      'tests',
      'testAttempts',
      'questions',
      'bookmarks',
      'dailyGoals',
      'syllabus',
      'studentSyllabusRecords',
      'marketplaceItems',
      'channels',
      'chatMessages',
      // Study layer (StudyContext buckets) — these used to survive a wipe.
      'flashcards',
      'mindMaps',
      'studySessions',
      'friends',
      'studyGroups',
      'forumThreads',
      'focusTimer',
      // QA-STU-11: single-value keys, but per-account all the same.
      'currentExam',
      'activeChannelId',
    ] as const;

    try {
      if (wasDemo) {
        // Demo sessions write to the shared keys, so that is what to clear.
        for (const key of SCOPED_COLLECTIONS) localStorage.removeItem(`sc_${key}`);
        localStorage.removeItem('sc_institution');
      } else {
        for (const key of SCOPED_COLLECTIONS) localStorage.removeItem(`sc_${key}_${uid}`);
      }
      localStorage.removeItem('sc_currentAttempt');
      localStorage.removeItem('sc_activeChannelId');
      // The institution record (name, contact details, batches, rosters) is
      // per-account for real users and shared for demo sessions — leaving it
      // behind meant a deleted admin's whole school stayed on the device and
      // could be inherited by whoever signed in next.
      localStorage.removeItem('sc_institution');
      localStorage.removeItem(`sc_institution_${uid}`);
      localStorage.removeItem('sc_exams');
      localStorage.removeItem('sc_classes');
      // AI chat history is namespaced per user id (`aiChat_<uid>`).
      localStorage.removeItem(`sc_aiChat_${uid}`);
      // Focus-timer stats and daily-challenge XP/coins are per account too
      // (see src/lib/accountScopedStorage.ts) — leaving them behind handed
      // the next person on this device somebody else's totals.
      for (const key of accountScopedKeysFor(uid)) localStorage.removeItem(key);
      localStorage.removeItem(onboardingKey(uid));
      localStorage.removeItem('sc_currentUser');
      try {
        sessionStorage.removeItem('sc_google_route');
      } catch {
        /* ignore */
      }
      // CATCH-ALL: every per-account bucket the isolation layer writes ends in
      // `_<uid>` (`sc_aiChatHistory_<uid>`, `sc_teacher_records_<uid>`, …). The
      // explicit lists above drift — the AI chat HISTORY key was missed for
      // exactly this reason and survived a delete (found by the teacher audit:
      // "1 data bucket(s) for the deleted teacher were NOT purged"). Sweeping
      // the suffix closes the whole class instead of one key at a time.
      if (!wasDemo) {
        for (const key of Object.keys(localStorage)) {
          if (key.endsWith(`_${uid}`)) localStorage.removeItem(key);
        }
      }
      // No live code may survive on a browser the account just left.
      clearAllLocalCodes();
      clearPendingSignup();
      void idbDelete(activePaperKey(uid)).catch(() => undefined);
    } catch {
      // Ignore
    }

    // Tear down any active Demo School lens / sandbox tied to this account so
    // the next login never inherits a deleted owner's demo state.
    demoLensRef.current = null;
    realProfileRef.current = null;
    demoHydratedRef.current = null;
    clearDemoSession();
    clearDemoStore();
    forgetDemoAllowed(uid);
    setDemo((prev) => ({
      ...prev,
      activeLens: null,
      ownerId: '',
      ownerEmail: '',
      dataset: null,
      canUseDemo: false,
      progress: '',
      error: '',
    }));

    // --- Phase 2c: tear down the session and land on the LOGIN page ---
    // signout() owns the session key and also ends the Supabase session, so it
    // is used instead of touching the key directly.
    markIntentionalSignOut();
    await signout();
    // Scrub any leftover demo flag from an older build so delete always
    // returns to the clean login page.
    try {
      sessionStorage.removeItem('sc_dev_demo');
    } catch {
      /* ignore */
    }

    // Reset in-memory state to EMPTY (not the demo seed) and, critically, mark
    // the session signed out — that is what renders the login page.
    noteSessionBacking('none');
    sessionUpgradeAtRef.current = 0;
    setIsAuthenticated(false);
    setNeedsOnboarding(false);
    setCurrentUser(INITIAL_PROFILES.student);
    setTestAttempts([]);
    setBookmarks([]);
    setDailyGoals([]);
    setSyllabus([] as SyllabusChapter[]);
    setQuestions([]);
    setMarketplaceItems([]);
    setChannels([]);
    setChatMessages({});
    setActiveChannelId('');
    setTests([]);
    setStudentSyllabusRecords([]);
    setCurrentAttempt(null);
    // Wipe the institution record too — otherwise the deleted account's school
    // is still the value the next sign-in mounts with.
    setInstitution(EMPTY_INSTITUTION);
    setCurrentView('dashboard');
    setIsProfileModalOpen(false);
    return { ok: true };
  };

  const updateInstitution = (updates: Partial<Institution>) => {
    // F2: campus-only. Both real callers are already view-gated at the UI
    // (InstitutionDashboard + ProfileModal's isAdmin section); this stops any
    // future cross-role path from rewriting the shared institution.
    // The gate is the CAPABILITY (any campus cap), not the role string: a
    // coordinator runs the campus, so they may edit it.
    if (!hasCampusCap(currentUser, 'C1')) return;
    // Student financial records require C6 even when a caller bypasses the
    // Payments tab/profile UI. Keep the authority check at the shared write
    // boundary as well as the visible component gate.
    if (Object.prototype.hasOwnProperty.call(updates, 'studentFeeLedger') && !hasCampusCap(currentUser, 'C6')) return;
    setInstitution((prev) => ({ ...prev, ...updates }));
  };

  const recordStudentFeeLedgerEntry = async (entry: StudentFeeLedgerEntry): Promise<boolean> => {
    if (!hasCampusCap(currentUser, 'C6')) return false;
    const [cleanEntry] = validStudentFeeEntries([entry]);
    if (!cleanEntry) return false;

    // A preview or demo office has no server ledger to append to.
    if (isDemoUser(currentUser)) rememberDemoFee(currentUser, cleanEntry);
    else if (getStorageModeFromConfig() === 'supabase') {
      // Server-side row locking makes the append safe across devices; a stale
      // client snapshot can no longer overwrite another office's new payment.
      const updatedLedger = await appendInstitutionStudentFeeLedgerEntry(cleanEntry);
      if (!updatedLedger) return false;
      setInstitution((prev) => ({ ...prev, studentFeeLedger: updatedLedger }));
      return true;
    }

    // Functional append uses the latest local snapshot. Constructing an array
    // in the component from a captured render could drop a payment when two
    // quick submissions happened before React committed the first update.
    setInstitution((prev) => {
      const rawLedger = Array.isArray(prev.studentFeeLedger) ? prev.studentFeeLedger : [];
      const existing = validStudentFeeEntries(rawLedger);
      if (existing.some((row) => row.id === cleanEntry.id)) return prev;
      // Preserve legacy/malformed snapshots in place rather than silently
      // deleting them; the UI simply excludes invalid entries from totals.
      return { ...prev, studentFeeLedger: [...rawLedger, cleanEntry] };
    });
    return true;
  };

  // Never keep a previously loaded private fee ledger in a lower-capability
  // account's context or per-user local cache after a designation switch.
  useEffect(() => {
    if (currentUser.profileHydrationPending || hasCampusCap(currentUser, 'C6')) return;
    setInstitution((prev) => prev.studentFeeLedger?.length
      ? { ...prev, studentFeeLedger: [] }
      : prev);
  }, [currentUser.id, currentUser.role, currentUser.instituteDesignation, currentUser.profileHydrationPending]);

  // Unique ID Linking
  // Validates the ID before linking. A parent may only link a real student ID
  // (format check + known-directory check in demo mode). This prevents a user
  // from blindly accepting any random string as a valid "child."
  // NOTE: the old direct `linkChildById` (typed ID → instant link, no consent,
  // validated only against the demo directories) was removed. The verified
  // request → student-accept flow (sendChildLinkRequest /
  // acceptChildLinkRequest) is the only linking path.

  // Parent sends a child-link REQUEST (not a direct link). It becomes pending
  // until the student accepts it, so a parent can't silently read a child's data.
  //
  // Delivery is real in both modes: Supabase mode posts to the server (which
  // writes into the OTHER profile's row with the service-role key — RLS keeps
  // every `profiles` row owner-only, so the browser cannot do it directly);
  // local mode delivers straight into the on-device account registry.
  const sendChildLinkRequest = async (
    schoolConnectId: string
  ): Promise<{ ok: boolean; message: string }> => {
    const cleanId = schoolConnectId.trim().toUpperCase();
    const check = validateLinkedId(cleanId, { expected: 'STU' });
    if (!check.valid) return { ok: false, message: check.message };
    if (currentUser.role !== 'parent') {
      return { ok: false, message: 'Only a parent account can send a link request.' };
    }
    if (cleanId === currentUser.schoolConnectId) return { ok: false, message: 'You cannot add your own ID.' };
    if ((currentUser.linkedChildIds || []).includes(cleanId)) {
      return { ok: false, message: 'This child is already linked.' };
    }
    const alreadyPending = (currentUser.sentChildRequests || []).some(
      (r) => (r.studentSchoolConnectId || r.childId) === cleanId && (!r.status || r.status === 'pending')
    );
    if (alreadyPending) return { ok: false, message: 'Request already sent. Waiting for the student to accept.' };

    if (getStorageModeFromConfig() === 'supabase') {
      const res = await requestParentLink(cleanId, currentUser.id, currentUser as unknown as Record<string, unknown>);
      if (res.ok) {
        // Optimistic copy — the server copy is authoritative and arrives on
        // the next profile load; this keeps the UI truthful right now.
        const req: ChildLinkRequest = {
          id: `req_${Date.now()}`,
          childId: cleanId,
          studentSchoolConnectId: cleanId,
          parentId: currentUser.id,
          parentName: currentUser.name,
          parentSchoolConnectId: currentUser.schoolConnectId,
          requestedAt: new Date().toISOString(),
          status: 'pending',
        };
        updateUserProfile({ sentChildRequests: [...(currentUser.sentChildRequests || []), req] });
      }
      return res;
    }

    // Local mode: the child must be a real registered account on this device.
    const child = findLocalProfileBySchoolConnectId(cleanId);
    if (!child) {
      return { ok: false, message: `No account found with School Connect ID ${cleanId}. Check the ID and retry.` };
    }
    if (child.id === currentUser.id) return { ok: false, message: 'You cannot add your own ID.' };
    // linkedChildIds holds SC-ID codes (see filterScopedAttempts), never UIDs.
    if ((currentUser.linkedChildIds || []).some((c) => c.trim().toUpperCase() === cleanId)) {
      return { ok: false, message: 'This child is already linked.' };
    }
    const childPending = (child.incomingChildRequests || []).some(
      (r) => r.parentId === currentUser.id && r.status !== 'rejected'
    );
    if (childPending) return { ok: false, message: 'Request already sent. Waiting for the student to accept.' };

    const req: ChildLinkRequest = {
      id: `req_${Date.now()}`,
      childId: child.id,
      studentSchoolConnectId: cleanId,
      parentId: currentUser.id,
      parentName: currentUser.name,
      parentSchoolConnectId: currentUser.schoolConnectId,
      requestedAt: new Date().toISOString(),
      status: 'pending',
    };
    patchLocalProfileById(child.id, {
      incomingChildRequests: [...(child.incomingChildRequests || []), req],
    });
    updateUserProfile({ sentChildRequests: [...(currentUser.sentChildRequests || []), req] });
    return { ok: true, message: `Link request sent to ${child.name}. They will appear here once they accept it.` };
  };

  // Student accepts a parent's incoming request → the PARENT's roster gains
  // this student (server-side in Supabase mode, registry-side in local mode).
  const acceptChildLinkRequest = async (
    requestId: string
  ): Promise<{ ok: boolean; message: string }> => {
    const req = (currentUser.incomingChildRequests || []).find((r) => r.id === requestId);
    if (!req) return { ok: false, message: 'This request no longer exists. It may already be handled.' };

    if (getStorageModeFromConfig() === 'supabase') {
      const res = await respondParentLink(currentUser.id, requestId, true, currentUser as unknown as Record<string, unknown>);
      if (res.ok) {
        updateUserProfile({
          incomingChildRequests: (currentUser.incomingChildRequests || []).filter((r) => r.id !== requestId),
        });
      }
      return res;
    }

    if (req.parentId) {
      const parent = findLocalProfileById(req.parentId);
      if (parent) {
        const childCode = (currentUser.schoolConnectId || '').trim().toUpperCase();
        patchLocalProfileById(parent.id, {
          linkedChildIds: Array.from(new Set([...(parent.linkedChildIds || []), childCode].filter(Boolean))),
          sentChildRequests: (parent.sentChildRequests || []).map((r) =>
            r.id === requestId || (r.studentSchoolConnectId || r.childId) === childCode
              ? { ...r, studentSchoolConnectId: childCode, childName: currentUser.name, status: 'accepted' as const }
              : r
          ),
        });
      }
    }
    updateUserProfile({
      incomingChildRequests: (currentUser.incomingChildRequests || []).filter((r) => r.id !== requestId),
    });
    return { ok: true, message: req.parentName ? `You are now linked with ${req.parentName}.` : 'Parent linked.' };
  };

  // Student rejects a parent's request — recorded on both sides.
  const rejectChildLinkRequest = async (
    requestId: string
  ): Promise<{ ok: boolean; message: string }> => {
    const req = (currentUser.incomingChildRequests || []).find((r) => r.id === requestId);
    if (!req) return { ok: false, message: 'This request no longer exists. It may already be handled.' };

    if (getStorageModeFromConfig() === 'supabase') {
      const res = await respondParentLink(currentUser.id, requestId, false, currentUser as unknown as Record<string, unknown>);
      if (res.ok) {
        updateUserProfile({
          incomingChildRequests: (currentUser.incomingChildRequests || []).filter((r) => r.id !== requestId),
        });
      }
      return res;
    }

    if (req.parentId) {
      const parent = findLocalProfileById(req.parentId);
      if (parent) {
        const childCode = (currentUser.schoolConnectId || '').trim().toUpperCase();
        patchLocalProfileById(parent.id, {
          sentChildRequests: (parent.sentChildRequests || []).filter(
            (r) => r.id !== requestId && (r.studentSchoolConnectId || r.childId) !== childCode
          ),
        });
      }
    }
    updateUserProfile({
      incomingChildRequests: (currentUser.incomingChildRequests || []).filter((r) => r.id !== requestId),
    });
    return { ok: true, message: 'Request declined.' };
  };

  /**
   * Parent-mirror event notifier (H8): test scores, link transitions, child
   * doubts. Gated by the parent's OWN profile `notificationPrefs` — absent
   * means ON (accounts predating the field keep every alert). The transport
   * (`show`) applies quiet-hours + toast/browser delivery.
   */
  const notifyParentEvent = (
    kind: 'testScore' | 'linkUpdates' | 'doubtRaised' | 'attendanceLow',
    title: string,
    body: string,
    url?: string
  ) => {
    if (currentUser.role !== 'parent') return;
    if (currentUser.notificationPrefs?.[kind] === false) return;
    const type =
      kind === 'testScore' ? 'test_score'
      : kind === 'linkUpdates' ? 'link_update'
      : kind === 'attendanceLow' ? 'attendance_low'
      : 'child_doubt';
    notificationService.show(type, title, { body, tag: type, url });
  };

  /** Campus-office alert notifier: same contract as the faculty/parent ones. */
  const notifyInstitutionEvent = (
    kind: 'joinRequests' | 'feeOverdue' | 'batchAttendance' | 'publicReviews',
    title: string,
    body: string,
    url?: string
  ) => {
    if (currentUser.role !== 'institution_admin') return;
    if (currentUser.notificationPrefs?.[kind] === false) return;
    notificationService.show('institution_alert', title, { body, tag: `institution_${kind}`, url });
  };

  /**
   * Faculty alert notifier. Same contract as notifyParentEvent: gated by the
   * teacher's own profile `notificationPrefs` (absent means ON) and delivered
   * through the shared transport, so quiet-hours apply.
   */
  const notifyTeacherEvent = (
    kind: 'doubtRaised' | 'parentMessage' | 'testPublished' | 'lowAttendance',
    title: string,
    body: string,
    url?: string
  ) => {
    if (currentUser.role !== 'teacher') return;
    if (currentUser.notificationPrefs?.[kind] === false) return;
    notificationService.show('teacher_alert', title, { body, tag: `teacher_${kind}`, url });
  };

  // Faculty chat triggers: a student's doubt in a student↔teacher channel and a
  // parent's message in a parent↔teacher channel. Same 72h age gate and
  // per-account id dedupe as the parent triggers, so history never floods.
  const fireTeacherChatTriggers = () => {
    if (currentUser.role !== 'teacher') return;
    const key = `sc_notified_teacher_chat_${currentUser.id}`;
    const seen = readNotifiedStore(key);
    const now = Date.now();
    const windowMs = 72 * 3600 * 1000;
    let fired = 0;
    for (const ch of channels) {
      if (ch.type !== 'student_teacher' && ch.type !== 'parent_teacher') continue;
      for (const m of chatMessages[ch.id] || []) {
        if (!m?.id || m.senderId === currentUser.id || seen.has(m.id)) continue;
        seen.add(m.id);
        const isDoubtFromStudent = ch.type === 'student_teacher' && Boolean(m.isDoubt);
        const isParentMessage = ch.type === 'parent_teacher';
        if (!isDoubtFromStudent && !isParentMessage) continue;
        if (fired >= 3) continue;
        const at = Date.parse(m.sentAtIso || '');
        if (!Number.isFinite(at) || now - at > windowMs || at > now + 60000) continue;
        fired += 1;
        const text = (m.text || '').slice(0, 140);
        if (isDoubtFromStudent) {
          notifyTeacherEvent('doubtRaised', `❓ ${m.senderName || 'A student'} raised a doubt`, text, '/?view=doubt-chat');
        } else {
          notifyTeacherEvent('parentMessage', `✉️ ${m.senderName || 'A parent'} messaged you`, text, '/?view=doubt-chat');
        }
      }
    }
    writeNotifiedStore(key, seen);
  };

  // Faculty low-attendance alert: a batch whose marked days this month sit
  // under the threshold. Reads the teacher's own register; once per batch per
  // month via a dedupe key.
  const fireTeacherLowAttendance = () => {
    if (currentUser.role !== 'teacher') return;
    if (currentUser.notificationPrefs?.lowAttendance === false) return;
    const records = readTeacherRecords(currentUser.id);
    const month = new Date().toISOString().slice(0, 7);
    for (const [batchId, byDate] of Object.entries(records.attendance || {})) {
      const rows: { date: string; status: string }[] = [];
      for (const [date, byStudent] of Object.entries(byDate || {})) {
        for (const status of Object.values(byStudent || {})) rows.push({ date, status });
      }
      const reading = lowAttendanceReading(rows.filter((r) => r.date.startsWith(month)));
      if (!reading) continue;
      const safe = (v: unknown) => String(v ?? '').replace(/[^\w-]/g, '').slice(0, 60);
      const dedupe = `sc_teacher_low_att_${safe(currentUser.id)}_${safe(batchId)}_${month}`;
      try {
        if (localStorage.getItem(dedupe)) continue;
        localStorage.setItem(dedupe, new Date().toISOString());
      } catch {
        /* private mode: at most one alert per mount */
      }
      notifyTeacherEvent(
        'lowAttendance',
        '📉 Batch attendance is low',
        `A batch is at ${reading.percentage}% across ${reading.marked} marked days this month (alert below 75%).`,
        '/?view=teacher-batches'
      );
    }
  };

  // Parent withdraws a still-pending request. Both sides are cleaned (the
  // child never sees a phantom request), and the same ID can be re-sent
  // afterwards — before this a typo'd request sat in the list forever (C8).
  const cancelChildLinkRequest = async (
    requestId: string
  ): Promise<{ ok: boolean; message: string }> => {
    if (currentUser.role !== 'parent') {
      return { ok: false, message: 'Only a parent account can cancel a link request.' };
    }
    const req = (currentUser.sentChildRequests || []).find((r) => r.id === requestId);
    if (!req) return { ok: false, message: 'This request no longer exists.' };
    if (req.status && req.status !== 'pending') {
      return { ok: false, message: 'Only a pending request can be cancelled.' };
    }

    if (getStorageModeFromConfig() === 'supabase') {
      const res = await cancelParentLink(currentUser.id, requestId, currentUser as unknown as Record<string, unknown>);
      if (res.ok) {
        updateUserProfile({
          sentChildRequests: (currentUser.sentChildRequests || []).filter((r) => r.id !== requestId),
        });
      }
      return res;
    }

    // Local: remove from the child's incoming list in the registry, then ours.
    const childCode = (req.studentSchoolConnectId || req.childId || '').trim().toUpperCase();
    const child = (/^SC-STU-/i.test(childCode) ? findLocalProfileBySchoolConnectId(childCode) : null)
      || (req.childId ? findLocalProfileById(req.childId) : null);
    if (child) {
      patchLocalProfileById(child.id, {
        incomingChildRequests: (child.incomingChildRequests || []).filter((r) => r.id !== requestId),
      });
    }
    updateUserProfile({
      sentChildRequests: (currentUser.sentChildRequests || []).filter((r) => r.id !== requestId),
    });
    return { ok: true, message: 'Request cancelled. You can send it again any time.' };
  };

  // Break an accepted parent↔child link from the parent side (C8): the child
  // leaves the parent's roster AND the parent leaves the child's incoming
  // list, in both modes. Chat history is intentionally kept.
  const unlinkChild = async (
    childSchoolConnectId: string
  ): Promise<{ ok: boolean; message: string }> => {
    if (currentUser.role !== 'parent') {
      return { ok: false, message: 'Only a parent account can unlink a child.' };
    }
    const cleanId = (childSchoolConnectId || '').trim().toUpperCase();
    if (!cleanId) return { ok: false, message: 'Pick a linked child to unlink.' };
    const linked =
      (currentUser.linkedChildIds || []).some((c) => (c || '').trim().toUpperCase() === cleanId) ||
      (currentUser.sentChildRequests || []).some(
        (r) =>
          r.status === 'accepted' &&
          ((r.studentSchoolConnectId || '').trim().toUpperCase() === cleanId ||
            (r.childId || '').trim().toUpperCase() === cleanId)
      );
    if (!linked) return { ok: false, message: 'This child is not linked to your account.' };
    const stripLocal = () => {
      const keepCode = (c: string) => (c || '').trim().toUpperCase() !== cleanId;
      const keepReq = (r: ChildLinkRequest) =>
        (r.studentSchoolConnectId || '').trim().toUpperCase() !== cleanId &&
        (r.childId || '').trim().toUpperCase() !== cleanId;
      updateUserProfile({
        linkedChildIds: (currentUser.linkedChildIds || []).filter(keepCode),
        sentChildRequests: (currentUser.sentChildRequests || []).filter(keepReq),
      });
    };

    if (getStorageModeFromConfig() === 'supabase') {
      const res = await unlinkParentLink(currentUser.id, cleanId, currentUser as unknown as Record<string, unknown>);
      if (res.ok) {
        stripLocal();
        // Re-hydrate so the child's attempts/syllabus rows leave state too.
        setSyncRetryCount((c) => c + 1);
      }
      return res;
    }

    const child = findLocalProfileBySchoolConnectId(cleanId);
    if (child) {
      patchLocalProfileById(child.id, {
        incomingChildRequests: (child.incomingChildRequests || []).filter(
          (r) => r.parentId !== currentUser.id && (r.parentSchoolConnectId || '') !== currentUser.schoolConnectId
        ),
      });
    }
    stripLocal();
    refreshChildMirror();
    return { ok: true, message: 'Child unlinked. Their data no longer appears on your dashboard.' };
  };

  /**
   * Re-read link state without signing out (C8/H20). A child accepting on
   * another device used to stay "pending" on the parent's screen until a full
   * logout-login; this pulls the fresh profile (Supabase RPC / local registry),
   * applies newly-accepted/rejected transitions, refreshes the local data
   * mirror, and notifies about transitions when the parent opted in.
   */
  const refreshLinkStatus = async (): Promise<{ ok: boolean; message: string }> => {
    const role = currentUser.role;
    if (role !== 'parent' && role !== 'student') {
      return { ok: false, message: 'Link status only applies to parent and student accounts.' };
    }
    const beforeSent = currentUser.sentChildRequests || [];
    const beforeIncoming = currentUser.incomingChildRequests || [];
    let fresh: UserProfile | null = null;
    if (getStorageModeFromConfig() === 'supabase') {
      try {
        fresh = await ensureProfile(currentUser.id, currentUser.email);
      } catch {
        fresh = null;
      }
      if (!fresh) return { ok: false, message: 'Could not reach the server. Check your connection and retry.' };
    } else {
      fresh = findLocalProfileById(currentUser.id);
      if (!fresh) return { ok: false, message: 'Your on-device profile could not be read. Try signing in again.' };
    }

    const afterSent = fresh.sentChildRequests || [];
    const afterIncoming = fresh.incomingChildRequests || [];
    const notes: string[] = [];
    if (role === 'parent') {
      for (const after of afterSent) {
        const before = beforeSent.find((r) => r.id === after.id);
        const code = (after.studentSchoolConnectId || after.childId || '').trim().toUpperCase();
        // The server mints its own request id on accept in some paths, so a
        // "new" accepted row for a code we had pending also counts.
        const wasPending =
          before?.status === 'pending' ||
          (!before && beforeSent.some((r) => (r.studentSchoolConnectId || r.childId) === code && (!r.status || r.status === 'pending')));
        if (after.status === 'accepted' && wasPending) {
          const who = after.childName || code || 'Your child';
          notes.push(`${who} accepted your link request.`);
          notifyParentEvent('linkUpdates', '✅ Child linked!', `${who} accepted your link request. Their progress is now on your dashboard.`, '/?view=parent-mirror');
        } else if (after.status === 'rejected' && wasPending) {
          notes.push(`The request to ${code || 'your child'} was declined.`);
          notifyParentEvent('linkUpdates', 'Link request declined', `The student ${code} declined your link request. You can send it again later.`, '/?view=parent-link');
        }
      }
      /**
       * Re-check WHOM we are about to write.
       *
       * The read above starts on the real account, but a demo lens can be
       * entered while it is in flight (this is exactly what happens on boot:
       * the resume effect wears the persona before the link poll's write
       * lands). A demo persona has no row in the on-device account registry, so
       * `fresh.linkedChildIds` is `undefined` — and writing it here overwrote
       * the persona's two children with an empty list. The parent lens then
       * said "No child linked yet" while the demo school had a full student
       * behind it. The demo's links are rows in the demo school; the registry
       * has no opinion on them.
       */
      const live = currentUserRef.current;
      if (isDemoUser(live) || demoLensRef.current) {
        return {
          ok: true,
          message: 'Demo school: the linked children come from the demo roster, not a device account.',
        };
      }
      const linkedChanged =
        JSON.stringify([...(currentUser.linkedChildIds || [])].sort()) !==
        JSON.stringify([...(fresh.linkedChildIds || [])].sort());
      updateUserProfile({
        sentChildRequests: afterSent,
        linkedChildIds: fresh.linkedChildIds || [],
      });
      refreshChildMirror();
      if (linkedChanged && getStorageModeFromConfig() === 'supabase') {
        // Newly linked child's rows are not in state yet — re-hydrate.
        setSyncRetryCount((c) => c + 1);
      }
      if (notes.length) return { ok: true, message: notes.join(' ') };
      const pending = afterSent.filter((r) => !r.status || r.status === 'pending').length;
      return {
        ok: true,
        message: pending
          ? `Link status is up to date — still waiting on ${pending} request${pending === 1 ? '' : 's'}.`
          : 'Link status is up to date.',
      };
    }
    // Student side: surface newly-arrived requests without a re-login.
    const freshArrivals = afterIncoming.filter((r) => !beforeIncoming.some((b) => b.id === r.id));
    updateUserProfile({ incomingChildRequests: afterIncoming });
    if (freshArrivals.length) {
      const names = freshArrivals.map((r) => r.parentName || 'A parent').join(', ');
      return { ok: true, message: `${names} sent you a link request — review it below.` };
    }
    return { ok: true, message: 'Link status is up to date.' };
  };
  // Latest-closure ref so the auto-refresh interval below never runs stale.
  const refreshLinkStatusRef = useRef(refreshLinkStatus);
  refreshLinkStatusRef.current = refreshLinkStatus;

  // Auto-refresh link state where it matters (C8): once whenever a parent
  // opens the link page or dashboard, plus a quiet 60s poll while the link
  // page stays open — an accept lands without a logout-login either way.
  useEffect(() => {
    if (currentUser.role !== 'parent') return;
    if (currentView !== 'parent-link' && currentView !== 'parent-mirror') return;
    void refreshLinkStatusRef.current();
    if (currentView !== 'parent-link') return;
    const timer = setInterval(() => {
      void refreshLinkStatusRef.current();
    }, 60000);
    return () => clearInterval(timer);
  }, [currentView, currentUser.id, currentUser.role]);

  // ---- H8: parent-mirror event triggers ----------------------------------
  // The profile toggles (testScore / doubtRaised) used to be pure placebo —
  // nothing ever read them. These fire real notifications for (a) a linked
  // child's CBT attempt the parent has not been told about yet, and (b) an
  // `isDoubt` message the child posted in the family channel. Both age-gate
  // (72h) and id-dedupe through per-account stores, so linking a child never
  // replays months of history as a toast flood.
  const readNotifiedStore = (key: string): Set<string> => {
    try {
      const raw = JSON.parse(localStorage.getItem(key) || '[]');
      return new Set(Array.isArray(raw) ? raw.filter((v): v is string => typeof v === 'string') : []);
    } catch {
      return new Set();
    }
  };
  const writeNotifiedStore = (key: string, seen: Set<string>) => {
    try {
      localStorage.setItem(key, JSON.stringify([...seen].slice(-300)));
    } catch {
      /* ignore */
    }
  };
  const fireTestScoreTriggers = (attempts: TestAttempt[]) => {
    if (currentUser.role !== 'parent' || !attempts.length) return;
    const key = `sc_notified_scores_${currentUser.id}`;
    const seen = readNotifiedStore(key);
    const now = Date.now();
    const windowMs = 72 * 3600 * 1000;
    let fired = 0;
    for (const a of attempts) {
      if (!a?.id || seen.has(a.id)) continue;
      seen.add(a.id);
      if (fired >= 3) continue;
      const at = Date.parse(a.completedAt || '');
      if (!Number.isFinite(at) || now - at > windowMs || at > now + 60000) continue;
      fired += 1;
      const who = a.userName || 'Your child';
      const pct = a.maxScore ? Math.round((a.score / a.maxScore) * 100) : Math.round(a.accuracy || 0);
      notifyParentEvent(
        'testScore',
        `📊 ${who}'s test result`,
        `${a.testTitle || 'Test'}: ${a.score}/${a.maxScore} (${pct}%) — ${a.correctAnswers}/${a.attemptedQuestions} correct.`,
        '/?view=parent-mirror'
      );
    }
    writeNotifiedStore(key, seen);
  };
  const fireDoubtTriggers = () => {
    if (currentUser.role !== 'parent') return;
    const famIds = new Set(channels.filter((c) => c.type === 'student_parent').map((c) => c.id));
    if (!famIds.size) return;
    const key = `sc_notified_doubts_${currentUser.id}`;
    const seen = readNotifiedStore(key);
    const now = Date.now();
    const windowMs = 72 * 3600 * 1000;
    let fired = 0;
    for (const [chId, list] of Object.entries(chatMessages)) {
      if (!famIds.has(chId) || !Array.isArray(list)) continue;
      for (const m of list) {
        if (!m?.id || m.senderId === currentUser.id || !m.isDoubt || seen.has(m.id)) continue;
        seen.add(m.id);
        if (fired >= 3) continue;
        const at = Date.parse(m.sentAtIso || '');
        if (!Number.isFinite(at) || now - at > windowMs || at > now + 60000) continue;
        fired += 1;
        notifyParentEvent(
          'doubtRaised',
          `❓ ${m.senderName || 'Your child'} raised a doubt`,
          (m.text || '').slice(0, 140),
          '/?view=doubt-chat'
        );
      }
    }
    writeNotifiedStore(key, seen);
  };
  useEffect(() => {
    if (currentUser.role !== 'parent') return;
    if (getStorageModeFromConfig() === 'supabase') {
      // In Supabase mode `testAttempts` already arrive child-scoped via RLS.
      fireTestScoreTriggers(testAttempts);
    } else {
      fireTestScoreTriggers(Object.values(childMirror).flatMap((m) => m.testAttempts));
    }
    fireDoubtTriggers();
  }, [currentUser.id, currentUser.role, currentUser.notificationPrefs, testAttempts, childMirror, chatMessages, channels]);

  useEffect(() => {
    if (currentUser.role !== 'teacher') return;
    fireTeacherChatTriggers();
    fireTeacherLowAttendance();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUser.id, currentUser.role, currentUser.notificationPrefs, chatMessages, channels]);

  // ─── Institution ↔ student affiliation helpers (approval-gated) ──────────
  //
  // NOTHING links instantly any more. Admin "Add Student" sends an INVITE the
  // student must accept; a student's join request stays PENDING until an
  // admin approves it. These helpers carry the shared machinery for both
  // directions (validation, snapshots, cross-profile stamping).

  const refreshInstitutionLinks = async (): Promise<{ ok: boolean; message: string }> => {
    // Demo personas own an in-browser sandbox even when the deployment has a
    // Supabase backend. Never send their synthetic identity to live link APIs.
    if (getStorageModeFromConfig() === 'supabase' && !isDemoUser(currentUser)) {
      const result = await institutionLinkPost('/api/institution-link/refresh', {}, currentUser as unknown as Record<string, unknown>);
      if (!result.ok) return result;
      const p = result.profile;
      if (p) updateUserProfile({ institutionId: p.institution_id || undefined, institutionName: p.institution_name || undefined,
        enrolledBatches: p.enrolled_batches || [], sentInstitutionRequest: p.sent_institution_request,
        incomingInstitutionInvites: p.incoming_institution_invites || [] });
      if (result.institution) {
        const row = Object.fromEntries(Object.entries(result.institution).map(([k,v]) => [k.replace(/_([a-z])/g, (_, c) => c.toUpperCase()), v]));
        setInstitution(normalizeInstitution({ ...row, id: p?.institution_id || `inst_${currentUser.id}` }, institution));
      }
      return result;
    }
    const p = findLocalProfileById(currentUser.id);
    if (p) updateUserProfile({ institutionId: p.institutionId, institutionName: p.institutionName, enrolledBatches: p.enrolledBatches,
      sentInstitutionRequest: p.sentInstitutionRequest, incomingInstitutionInvites: p.incomingInstitutionInvites });
    if (currentUser.role === 'institution_admin') {
      const inst = readLocalInstitutionById(institution.id);
      if (inst) setInstitution(inst);
    }
    return { ok: true, message: 'Status refreshed.' };
  };

  /** Snapshot of a student used to render the admin's approval decision.
   * Deliberately identity + fit only — never scores/attempts/chats. */
  const buildStudentSnapshot = (p: Partial<UserProfile>): Partial<InstitutionLinkRequest> => ({
    studentName: p.name,
    studentSchoolConnectId: p.schoolConnectId,
    studentClass: p.standardClass,
    studentTargetExam: p.targetExam,
    studentCity: p.city,
    studentAvatar: p.avatar,
    studentAttemptYear: p.attemptYear,
    studentAttemptStatus: p.attemptStatus,
    studentMemberSince: p.createdAt,
    studentMaskedEmail: p.email?.replace(/^(.).*(@.*)$/, "$1***$2"),
  });

  /**
   * Finalize an enrollment once EITHER side has approved: write the roster
   * row (this admin's own institution record) and stamp the student's
   * profile. In Supabase mode the cross-profile stamp goes through the
   * existing service-role enroll endpoint; locally we patch the registry.
   */
  const finalizeStudentEnrollment = async (
    req: InstitutionLinkRequest,
    batchId?: string
  ): Promise<{ ok: boolean; message: string }> => {
    const cleanId = (req.studentSchoolConnectId || '').toUpperCase();
    if (!cleanId) return { ok: false, message: 'This request is missing the student ID.' };
    const freshStudent = req.studentId ? findLocalProfileById(req.studentId) : null;
    // Demo inbox entries are deliberately profile snapshots, not invented auth
    // accounts. Let the demo exercise the decision locally, while real local
    // accounts still require the student's pending request to exist.
    const demoSnapshot = isDemoUser(currentUser) && /^(demo_|req_mock_)/.test(req.id);
    if (!freshStudent && !demoSnapshot) return { ok: false, message: 'Request no longer pending. Refresh status.' };
    if (
      freshStudent &&
      (freshStudent.sentInstitutionRequest?.id !== req.id || freshStudent.sentInstitutionRequest.status !== 'pending')
    ) {
      return { ok: false, message: 'Request no longer pending. Refresh status.' };
    }
    if (freshStudent?.institutionId && freshStudent.institutionId !== 'indep') return { ok: false, message: 'Student is already linked.' };
    const roster = institution.enrolledStudents || [];
    if (roster.find((r) => (r.studentId || '').toUpperCase() === cleanId)) {
      return { ok: false, message: `${cleanId} is already enrolled.` };
    }
    const batch = institution.batches.find((b) => b.id === (batchId || req.batchId));
    const record: EnrolledStudent = {
      studentId: cleanId,
      studentName: req.studentName || cleanId,
      batchId: batch?.id || '',
      batchName: batch?.name,
      enrolledAt: new Date().toISOString(),
    };
    const prev = readLocalInstitutionById(institution.id) || institution;
    const next = {
      ...prev,
      enrolledStudents: [...(prev.enrolledStudents || []), record],
      totalStudents: (prev.enrolledStudents || []).length + 1,
      batches: batch
        ? prev.batches.map((b) =>
            b.id === batch.id ? { ...b, studentCount: b.studentCount + 1 } : b
          )
        : prev.batches,
      joinRequests: (prev.joinRequests || []).filter((r) => r.id !== req.id),
      pendingInvites: (prev.pendingInvites || []).filter((r) => r.id !== req.id),
    };
    // Demo state is persisted by the demo-store sync effect below; it is not a
    // local institution bucket and must never be written to a live backend.
    if (!isDemoUser(currentUser) && !writeLocalInstitution(institution.id, next)) {
      return { ok: false, message: 'Could not save enrollment. Please retry.' };
    }
    setInstitution(next);

    if (req.studentId) {
      const local = findLocalProfileById(req.studentId);
      if (local) patchLocalProfileById(req.studentId, {
        institutionId: institution.id, institutionName: institution.name,
        // The student joined AFTER signing up, so the signup-time `accountType`
        // was never updated — it stayed 'independent' while `institutionId` was
        // set. Every school-side rule now reads `institutionId` (see
        // trackRules.isSchoolLinked), but stamp the column too so the profile
        // is not internally contradictory in the admin directory.
        accountType: local.role === 'student' ? 'institution' : local.accountType,
        enrolledBatches: batch ? [batch.id] : [], sentInstitutionRequest: null,
        incomingInstitutionInvites: (local.incomingInstitutionInvites || []).filter(i => i.id !== req.id),
      });
    }

    logAdminAction('add_student', 'institution_profile', institution.id, undefined, record, currentUser.id, currentUser.role);
    return {
      ok: true,
      message: `✅ ${record.studentName} (${cleanId}) joined${batch ? ` ${batch.name}` : ' your institution'}.`,
    };
  };

  /**
   * ADMIN → STUDENT (invite direction). "Add Student" no longer links
   * instantly: it verifies the ID, then sends an enrollment INVITE that stays
   * pending until the student accepts it from their dashboard.
   */
  const addStudentToInstitution = async (
    studentId: string,
    batchId: string
  ): Promise<{ ok: boolean; message: string }> => {
    // C2 (Students) — the capability, not the role: a coordinator runs the
    // roster, a principal does not need a second rule to remember.
    if (!hasCampusCap(currentUser, 'C2')) {
      return { ok: false, message: 'Your designation does not include managing students.' };
    }
    const useServer = getStorageModeFromConfig() === 'supabase' && !isDemoUser(currentUser);
    const cleanId = studentId.trim().toUpperCase();
    const batch = institution.batches.find((b) => b.id === batchId);
    if (!batch) return { ok: false, message: 'Please choose a valid batch first.' };
    const roster = institution.enrolledStudents || [];
    const dupe = roster.find((r) => r.studentId.toUpperCase() === cleanId);
    if (dupe) {
      const where = dupe.batchName || dupe.batchId;
      return { ok: false, message: `${cleanId} is already enrolled (${where}).` };
    }
    const alreadyInvited = (institution.pendingInvites || []).some(
      (i) => (i.studentSchoolConnectId || '').toUpperCase() === cleanId && i.status === 'pending'
    );
    if (alreadyInvited) {
      return { ok: false, message: `Invite already sent to ${cleanId} — waiting for them to accept.` };
    }

    // Verify the student exists. Local mode checks the on-device registry;
    // Supabase mode checks the real profiles table.
    let studentName: string | null = null;
    /** The student's own account id — needed to deliver the invite. */
    let studentUid: string | null = null;
    let studentProfile: Partial<UserProfile> = {};
    if (useServer) {
      const hit = await findProfileBySchoolConnectId(cleanId);
      if (!hit) return { ok: false, message: `No account found with ID ${cleanId}.` };
      if (hit.role !== 'student') {
        return { ok: false, message: `${cleanId} belongs to a ${hit.role} account, not a student.` };
      }
      studentName = hit.name;
      studentUid = (hit as { id?: string }).id || null;
      studentProfile = hit as Partial<UserProfile>;
    } else {
      const local = findLocalProfileBySchoolConnectId(cleanId);
      if (local) {
        if (local.role !== 'student') {
          return { ok: false, message: `${cleanId} belongs to a ${local.role} account, not a student.` };
        }
        studentName = local.name;
        studentUid = local.id;
        studentProfile = local;
        if (local.institutionId && local.institutionId !== 'indep') {
          return { ok: false, message: `${cleanId} is already part of your institution.` };
        }
      } else if (isDemoUser(currentUser)) {
        const dirHit =
          CLASSMATE_DIRECTORY.find((c) => c.schoolConnectId === cleanId)?.name ||
          STUDENT_PARENT_DIRECTORY.find((s) => s.studentSchoolConnectId === cleanId)?.studentName;
        if (!dirHit) return { ok: false, message: `No account found with ID ${cleanId}.` };
        return {
          ok: false,
          message: `${dirHit} is a showcase student — invites need a real registered account that can accept them.`,
        };
      } else {
        return { ok: false, message: `No account found with ID ${cleanId}. The student must register on this device first.` };
      }
    }

    const invite: InstitutionLinkRequest = {
      id: `inv_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      studentId: studentUid || undefined,
      ...buildStudentSnapshot(studentProfile),
      institutionId: institution.id,
      institutionCode: institution.schoolConnectId,
      institutionName: institution.name,
      institutionCity: institution.city,
      institutionType: institution.type,
      institutionBatchCount: institution.batches.length,
      institutionStudentCount: (institution.enrolledStudents || []).length,
      adminId: currentUser.id,
      adminName: currentUser.name,
      batchId: batch.id,
      batchName: batch.name,
      requestedAt: new Date().toISOString(),
      status: 'pending',
    };

    if (useServer) {
      // Cross-profile write: the invite lands on the STUDENT's row, which RLS
      // keeps owner-only — so it goes through the service-role endpoint.
      const res = await inviteStudentOnServer(
        currentUser.id,
        cleanId,
        invite as unknown as Record<string, unknown>,
        currentUser as unknown as Record<string, unknown>
      );
      if (!res.ok) return { ok: false, message: res.message };
      await refreshInstitutionLinks();
      return res;
    } else if (studentUid) {
      const local = findLocalProfileById(studentUid);
      if (local) {
        patchLocalProfileById(studentUid, {
          incomingInstitutionInvites: [...(local.incomingInstitutionInvites || []), invite],
        });
      }
    }

    setInstitution((prev) => ({
      ...prev,
      pendingInvites: [...(prev.pendingInvites || []), invite],
    }));
    logAdminAction('invite_student', 'institution_profile', institution.id, undefined, invite, currentUser.id, currentUser.role);
    return {
      ok: true,
      message: `⏳ Invite sent to ${studentName || cleanId} (${cleanId}) for ${batch.name} — they join once they accept it.`,
    };
  };

  /**
   * Resolve an institution code to a real institution before anything is
   * filed — a typo must never silently "link" a student to nothing.
   * Local mode scans this device's institution records; Supabase mode asks
   * the join-request endpoint to resolve it (it validates anyway).
   */
  const lookupInstitutionByCode = async (
    code: string
  ): Promise<{ ok: boolean; institutionName?: string; message: string }> => {
    const cleanCode = code.trim().toUpperCase();
    if (!isValidIdFormat(cleanCode) || getRoleFromId(cleanCode) !== 'INS') {
      return { ok: false, message: 'That does not look like a School-Connect institution ID (format: SC-INS-1234).' };
    }
    if (getStorageModeFromConfig() === 'supabase') {
      return institutionLinkPost('/api/institution-link/lookup', { institutionCode: cleanCode }, currentUser as unknown as Record<string, unknown>);
    }
    const hit = findLocalInstitutionByCode(cleanCode);
    if (!hit) {
      return { ok: false, message: `No institution found with ID ${cleanCode}. Ask your admin for the exact code shown in their Campus console.` };
    }
    return { ok: true, institutionName: hit.name || cleanCode, message: `Found: ${hit.name}` };
  };

  /**
   * STUDENT → INSTITUTION (join-request direction). Files a PENDING request;
   * the student stays independent until an admin approves it.
   */
  const requestInstitutionLink = async (
    code: string,
    note?: string
  ): Promise<{ ok: boolean; message: string }> => {
    if (currentUser.role !== 'student') {
      return { ok: false, message: 'Only a student account can join an institution.' };
    }
    if (currentUser.institutionId && currentUser.institutionId !== 'indep') {
      return { ok: false, message: 'You are already linked to an institution. Unlink it first to join a different one.' };
    }
    const cleanCode = code.trim().toUpperCase();
    if (!isValidIdFormat(cleanCode) || getRoleFromId(cleanCode) !== 'INS') {
      return { ok: false, message: 'That does not look like a School-Connect institution ID (format: SC-INS-1234).' };
    }
    const pending = currentUser.sentInstitutionRequest;
    if (pending && pending.status === 'pending') {
      return { ok: false, message: `You already have a request waiting with ${pending.institutionName || 'an institution'}.` };
    }

    const cleanNote = (note || '').trim().slice(0, 140);
    const base: InstitutionLinkRequest = {
      id: `jreq_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      studentId: currentUser.id,
      ...buildStudentSnapshot(currentUser),
      studentName: currentUser.name,
      studentSchoolConnectId: currentUser.schoolConnectId,
      studentClass: currentUser.standardClass,
      studentTargetExam: currentUser.targetExam,
      studentCity: currentUser.city,
      studentAvatar: currentUser.avatar,
      studentNote: cleanNote || undefined,
      institutionCode: cleanCode,
      requestedAt: new Date().toISOString(),
      status: 'pending',
    };

    if (getStorageModeFromConfig() === 'supabase') {
      const res = await requestInstitutionJoinOnServer(
        cleanCode,
        currentUser.id,
        base as unknown as Record<string, unknown>,
        currentUser as unknown as Record<string, unknown>
      );
      if (!res.ok) return { ok: false, message: res.message };
      updateUserProfile({
        sentInstitutionRequest: res.request || { ...base, institutionName: res.institutionName },
      });
      return {
        ok: true,
        message: `⏳ Request sent to ${res.institutionName || cleanCode} — you'll be linked once they approve it.`,
      };
    }

    // Local mode: the institution record must exist ON THIS DEVICE.
    const hit = findLocalInstitutionByCode(cleanCode);
    if (!hit) {
      return { ok: false, message: `No institution found with ID ${cleanCode}. Ask your admin for the exact code shown in their Campus console.` };
    }
    const adminUid = hit.__ownerUid as string | undefined;
    const request: InstitutionLinkRequest = {
      ...base,
      institutionId: hit.id,
      institutionName: hit.name,
      institutionCity: hit.city,
      institutionType: hit.type,
      adminId: adminUid,
    };
    if (!writeLocalInstitutionJoinRequest(hit.id, request)) {
      return { ok: false, message: 'Could not deliver the request to that institution record. Please retry.' };
    }
    updateUserProfile({ sentInstitutionRequest: request });
    return {
      ok: true,
      message: `⏳ Request sent to ${hit.name} — you'll be linked once they approve it.`,
    };
  };

  /** Student withdraws their pending join request — cleaned on both sides. */
  const cancelInstitutionRequest = async (): Promise<{ ok: boolean; message: string }> => {
    const req = currentUser.sentInstitutionRequest;
    if (!req || req.status !== 'pending') {
      return { ok: false, message: 'There is no pending request to cancel.' };
    }
    if (getStorageModeFromConfig() !== 'supabase') {
      // Remove it from the institution's local record (if reachable).
      if (req.institutionId) removeLocalInstitutionJoinRequest(req.institutionId, req.id);
    }
    if (getStorageModeFromConfig() === 'supabase') {
      const result = await institutionLinkPost('/api/institution-link/cancel', {}, currentUser as unknown as Record<string, unknown>);
      if (!result.ok) return result;
    }
    updateUserProfile({ sentInstitutionRequest: null });
    return { ok: true, message: 'Request cancelled.' };
  };

  /**
   * Student dismisses the "your request was declined" notice.
   *
   * Cloud mode has to go through the approval API: `sent_institution_request`
   * is a guarded column that browser writes never touch, so clearing it in
   * memory hid the notice only until the next reload — the declined request
   * sat in the row forever and came straight back.
   */
  const dismissRejectedInstitutionRequest = async (): Promise<{ ok: boolean; message: string }> => {
    const notice = currentUser.sentInstitutionRequest;
    if (!notice || notice.status === 'pending') {
      return { ok: false, message: 'There is no declined request to dismiss.' };
    }
    if (getStorageModeFromConfig() === 'supabase') {
      const result = await institutionLinkPost(
        '/api/institution-link/dismiss',
        {},
        currentUser as unknown as Record<string, unknown>,
      );
      // Server refused (offline / backend not configured): keep showing the
      // notice instead of pretending it is gone — it would be back on the
      // next load anyway.
      if (!result.ok) return result;
    }
    updateUserProfile({ sentInstitutionRequest: null });
    return { ok: true, message: 'Notice dismissed. You can send a fresh request.' };
  };

  /**
   * STUDENT answers an admin's enrollment invite. Accept → the enrollment is
   * finalized (roster + profile stamp); decline → both sides cleaned.
   */
  const respondToInstitutionInvite = async (
    inviteId: string,
    accept: boolean
  ): Promise<{ ok: boolean; message: string }> => {
    if (currentUser.role !== 'student') return { ok: false, message: 'Only the student can respond.' };
    if (accept && currentUser.institutionId && currentUser.institutionId !== 'indep') return { ok: false, message: 'Already linked to an institution.' };
    const invite = (currentUser.incomingInstitutionInvites || []).find((i) => i.id === inviteId);
    if (!invite) return { ok: false, message: 'This invite no longer exists. It may already be handled.' };

    if (getStorageModeFromConfig() === 'supabase') {
      const res = await respondInstitutionInviteOnServer(
        currentUser.id,
        inviteId,
        accept,
        currentUser as unknown as Record<string, unknown>
      );
      if (!res.ok) return { ok: false, message: res.message };
      await refreshInstitutionLinks();
      return res;
    }

    if (accept) {
      // Local mode: finalize here — stamp own profile and write the admin's
      // institution record (roster row), both via this device's storage.
      const inst = invite.institutionId ? readLocalInstitutionById(invite.institutionId) : null;
      const record: EnrolledStudent = {
        studentId: (currentUser.schoolConnectId || '').toUpperCase(),
        studentName: currentUser.name,
        batchId: invite.batchId || '',
        batchName: invite.batchName,
        enrolledAt: new Date().toISOString(),
      };
      if (!inst) return { ok: false, message: 'Institution no longer exists.' };
      if (!(inst.pendingInvites || []).some(i => i.id === inviteId)) return { ok: false, message: 'Invite was withdrawn.' };
      if (currentUser.sentInstitutionRequest?.institutionId) removeLocalInstitutionJoinRequest(currentUser.sentInstitutionRequest.institutionId, currentUser.sentInstitutionRequest.id);
      if (inst) {
        if (currentUser.sentInstitutionRequest?.institutionId === inst.id) inst.joinRequests = (inst.joinRequests || []).filter(r => r.id !== currentUser.sentInstitutionRequest?.id);
        const already = (inst.enrolledStudents || []).some(
          (r) => (r.studentId || '').toUpperCase() === record.studentId
        );
        if (!already) {
          const batch = (inst.batches || []).find((b) => b.id === invite.batchId);
          const saved = writeLocalInstitution(inst.id, {
            ...inst,
            enrolledStudents: [...(inst.enrolledStudents || []), record],
            totalStudents: (inst.enrolledStudents || []).length + 1,
            batches: batch
              ? inst.batches.map((b) => (b.id === batch.id ? { ...b, studentCount: b.studentCount + 1 } : b))
              : inst.batches,
            pendingInvites: (inst.pendingInvites || []).filter((i) => i.id !== inviteId),
          });
          if (!saved) return { ok: false, message: 'Could not save enrollment. Please retry.' };
        }
      }
      updateUserProfile({
        sentInstitutionRequest: null,
        institutionId: invite.institutionId,
        institutionName: invite.institutionName,
        // A student who ACCEPTS an invite joined after signup; keep the
        // account-type column consistent with the school link (see the same
        // stamp in the admin-approval path).
        accountType: currentUser.role === 'student' ? 'institution' : currentUser.accountType,
        enrolledBatches: invite.batchId
          ? Array.from(new Set([...(currentUser.enrolledBatches || []), invite.batchId]))
          : currentUser.enrolledBatches,
        incomingInstitutionInvites: (currentUser.incomingInstitutionInvites || []).filter((i) => i.id !== inviteId),
      });
      return { ok: true, message: `🎉 You are now enrolled at ${invite.institutionName || 'the institution'}!` };
    }

    // Decline — remove from own list and from the institution's pending list.
    if (invite.institutionId) removeLocalInstitutionInvite(invite.institutionId, inviteId);
    updateUserProfile({
      incomingInstitutionInvites: (currentUser.incomingInstitutionInvites || []).filter((i) => i.id !== inviteId),
    });
    return { ok: true, message: 'Invite declined.' };
  };

  /** ADMIN approves a pending student join request. */
  const approveStudentJoinRequest = async (
    requestId: string,
    batchId?: string
  ): Promise<{ ok: boolean; message: string }> => {
    if (!hasCampusCap(currentUser, 'C2')) {
      return { ok: false, message: 'Your designation does not include approving join requests.' };
    }
    const req = (institution.joinRequests || []).find((r) => r.id === requestId);
    if (!req) return { ok: false, message: 'This request no longer exists. It may already be handled.' };

    if (getStorageModeFromConfig() === 'supabase' && !isDemoUser(currentUser)) {
      // Cross-profile stamp (student's institution_id) goes through the
      // service-role endpoint; the roster row is written below client-side.
      const res = await respondInstitutionJoinOnServer(
        currentUser.id,
        requestId,
        true,
        batchId,
        institution.batches.find((b) => b.id === batchId)?.name,
        currentUser as unknown as Record<string, unknown>
      );
      if (!res.ok) return { ok: false, message: res.message };
      await refreshInstitutionLinks();
      return res;
    }

    return finalizeStudentEnrollment(req, batchId);
  };

  /** ADMIN rejects a pending student join request. */
  const rejectStudentJoinRequest = async (
    requestId: string
  ): Promise<{ ok: boolean; message: string }> => {
    if (!hasCampusCap(currentUser, 'C2')) {
      return { ok: false, message: 'Your designation does not include rejecting join requests.' };
    }
    const req = (institution.joinRequests || []).find((r) => r.id === requestId);
    if (!req) return { ok: false, message: 'This request no longer exists.' };

    // Tell the student their request was declined (so the UI can say so).
    try {
      if (getStorageModeFromConfig() !== 'supabase' && !isDemoUser(currentUser) && req.studentId) {
        const student = findLocalProfileById(req.studentId);
        if (student?.sentInstitutionRequest?.id === req.id) {
          patchLocalProfileById(req.studentId, {
            sentInstitutionRequest: { ...student.sentInstitutionRequest, status: 'rejected', decidedAt: new Date().toISOString() },
          });
        }
      }
      // Supabase mode: the student re-reads their profile; the reject route
      // marks their copy there.
      if (getStorageModeFromConfig() === 'supabase' && !isDemoUser(currentUser)) {
        const res = await respondInstitutionJoinOnServer(
          currentUser.id,
          requestId,
          false,
          undefined,
          undefined,
          currentUser as unknown as Record<string, unknown>
        );
        if (!res.ok) return { ok: false, message: res.message };
      }
    } catch {
      // The roster-side cleanup below still proceeds.
    }

    setInstitution((prev) => ({
      ...prev,
      joinRequests: (prev.joinRequests || []).filter((r) => r.id !== requestId),
    }));
    logAdminAction('reject_join_request', 'institution_profile', institution.id, req, undefined, currentUser.id, currentUser.role);
    return { ok: true, message: `Request from ${req.studentName || 'the student'} declined.` };
  };

  /** ADMIN withdraws an enrollment invite they sent. */
  const withdrawInstitutionInvite = async (
    inviteId: string
  ): Promise<{ ok: boolean; message: string }> => {
    if (currentUser.role !== 'institution_admin') {
      return { ok: false, message: 'Only an institution admin can withdraw invites.' };
    }
    const invite = (institution.pendingInvites || []).find((i) => i.id === inviteId);
    if (!invite) return { ok: false, message: 'This invite no longer exists.' };

    if (getStorageModeFromConfig() === 'supabase' && !isDemoUser(currentUser)) {
      const result = await institutionLinkPost('/api/institution-link/withdraw', { inviteId }, currentUser as unknown as Record<string, unknown>);
      if (!result.ok) return result;
      await refreshInstitutionLinks();
      return result;
    }
    if (getStorageModeFromConfig() !== 'supabase' && invite.studentId) {
      const student = findLocalProfileById(invite.studentId);
      if (student) {
        patchLocalProfileById(invite.studentId, {
          incomingInstitutionInvites: (student.incomingInstitutionInvites || []).filter((i) => i.id !== inviteId),
        });
      }
    }
    setInstitution((prev) => ({
      ...prev,
      pendingInvites: (prev.pendingInvites || []).filter((i) => i.id !== inviteId),
    }));
    return { ok: true, message: `Invite to ${invite.studentName || invite.studentSchoolConnectId || 'the student'} withdrawn.` };
  };

  /**
   * Real faculty onboarding, mirroring `addStudentToInstitution`: the ID is
   * verified against a real profile, the role must actually be a teacher,
   * duplicates are rejected, and one roster row is written so the Faculty tab
   * has something true to render (the old version returned a bare boolean and
   * stored only an ID, so no name ever appeared).
   */
  /**
   * The faculty count of this campus.
   *
   * The owner counts as faculty when their designation makes them teach — a
   * one-person tuition must never advertise "0 teachers".
   */
  const facultyCountNow = facultyCountWithOwner(institution, currentUser);

  const addTeacherToInstitution = async (
    teacherId: string
  ): Promise<{ ok: boolean; message: string }> => {
    const cleanId = teacherId.trim().toUpperCase();
    // Capability gate — hiring faculty is C4. The role alone is not enough
    // any more: a coordinator runs batches and students, but not the roster.
    if (!hasCampusCap(currentUser, 'C4')) {
      return { ok: false, message: 'Your designation does not include managing the faculty roster.' };
    }
    if (!cleanId) return { ok: false, message: 'Enter the teacher’s School-Connect ID.' };

    const roster = institution.enrolledTeachers || [];
    const current = Array.isArray(institution.teachers) ? institution.teachers : [];
    const already =
      roster.find((r) => (r.teacherId || '').toUpperCase() === cleanId) ||
      current.find((id) => (id || '').toUpperCase() === cleanId);
    if (already) return { ok: false, message: `${cleanId} is already on this institution’s faculty roster.` };

    // Verify the teacher exists. Local mode checks the on-device registry;
    // demo sessions may also onboard from the showcase directory; Supabase mode
    // checks the real profiles table.
    type FacultyHit = {
      name?: string;
      subject?: string;
      qualifications?: string;
      experience?: string;
      avatar?: string;
    };
    let profile: FacultyHit | null = null;
    /** The teacher's own account id — needed to link them to this campus. */
    let teacherUid: string | null = null;
    if (getStorageModeFromConfig() === 'supabase') {
      const hit = await findProfileBySchoolConnectId(cleanId);
      if (!hit) return { ok: false, message: `No account found with ID ${cleanId}.` };
      if (hit.role !== 'teacher' && hit.role !== 'institution_admin') {
        return { ok: false, message: `${cleanId} belongs to a ${hit.role} account, not a teacher.` };
      }
      profile = hit as unknown as FacultyHit;
      teacherUid = (hit as { id?: string }).id || null;
    } else {
      const local = findLocalProfileBySchoolConnectId(cleanId);
      if (local) {
        if (local.role !== 'teacher' && local.role !== 'institution_admin') {
          return { ok: false, message: `${cleanId} belongs to a ${local.role} account, not a teacher.` };
        }
        profile = local as unknown as FacultyHit;
        teacherUid = local.id || null;
      } else if (isDemoUser(currentUser)) {
        const dirHit = TEACHERS_DIRECTORY.find((t) => (t.schoolConnectId || '').toUpperCase() === cleanId);
        if (!dirHit) return { ok: false, message: `No account found with ID ${cleanId}.` };
        profile = dirHit as FacultyHit;
      } else {
        return {
          ok: false,
          message: `No account found with ID ${cleanId}. The teacher must register on this device first.`,
        };
      }
    }

    // LINK THE TEACHER TO THE INSTITUTE.
    //
    // The roster row below lives on the OWNER's institute row, but the
    // teacher's own account has to learn that it now belongs to a campus —
    // otherwise their teaching desk still says "Independent (no institution)"
    // and their batches stay invisible. That is a write on ANOTHER account's
    // profile, so it goes through the server's service role.
    if (getStorageModeFromConfig() === 'supabase') {
      const linked = await linkFacultyOnServer(cleanId, currentUser as unknown as Record<string, unknown>);
      if (!linked.ok) return { ok: false, message: linked.message };
    } else if (teacherUid) {
      patchLocalProfileById(teacherUid, {
        institutionId: institution.schoolConnectId || institution.id,
        institutionName: institution.name,
      });
    }

    const record: EnrolledTeacher = {
      teacherId: cleanId,
      teacherName: profile?.name || cleanId,
      subject: profile?.subject,
      qualifications: profile?.qualifications,
      experience: profile?.experience,
      avatar: profile?.avatar,
      addedAt: new Date().toISOString(),
    };

    setInstitution((prev) => {
      const prevTeachers = Array.isArray(prev.teachers) ? prev.teachers : [];
      return {
        ...prev,
        // The owner counts as faculty when they teach, so the campus never
        // advertises "0 teachers" for a tuition that runs on one person.
        totalTeachers: facultyCountWithOwner({ enrolledTeachers: prev.enrolledTeachers }, currentUser) + 1,
        teachers: [...prevTeachers, record.teacherId],
        enrolledTeachers: [...(prev.enrolledTeachers || []), record],
      };
    });
    logAdminAction('add_teacher', 'institution_profile', institution.id, undefined, record, currentUser.id, currentUser.role);
    return { ok: true, message: `Added ${record.teacherName} (${cleanId}) to the faculty roster.` };
  };

  /** Remove a faculty member from this institution's roster (the inverse). */
  const removeTeacherFromInstitution = async (
    teacherId: string
  ): Promise<{ ok: boolean; message: string }> => {
    const cleanId = teacherId.trim().toUpperCase();
    if (!hasCampusCap(currentUser, 'C4')) {
      return { ok: false, message: 'Your designation does not include managing the faculty roster.' };
    }
    const row = (institution.enrolledTeachers || []).find((r) => (r.teacherId || '').toUpperCase() === cleanId);
    if (!row) return { ok: false, message: `${cleanId} is not on the faculty roster.` };

    // Unlink the teacher's account too, so they are not left pointing at a
    // campus that no longer has them on its roster.
    if (getStorageModeFromConfig() === 'supabase') {
      await unlinkFacultyOnServer(cleanId, currentUser as unknown as Record<string, unknown>);
    } else {
      const local = findLocalProfileBySchoolConnectId(cleanId);
      if (local?.id) {
        patchLocalProfileById(local.id, { institutionId: undefined, institutionName: undefined });
      }
    }
    setInstitution((prev) => ({
      ...prev,
      totalTeachers: Math.max(0, facultyCountNow - 1),
      teachers: (Array.isArray(prev.teachers) ? prev.teachers : []).filter((id) => (id || '').toUpperCase() !== cleanId),
      enrolledTeachers: (prev.enrolledTeachers || []).filter((r) => (r.teacherId || '').toUpperCase() !== cleanId),
    }));
    logAdminAction('remove_teacher', 'institution_profile', institution.id, row, undefined, currentUser.id, currentUser.role);
    return { ok: true, message: `${row.teacherName} removed from the faculty roster.` };
  };

  /**
   * Unenrol a student: the inverse of `addStudentToInstitution`, which
   * previously had none — a student enrolled into the wrong batch was stuck
   * there permanently, with no way to move or remove them.
   */
  /**
   * Move an enrolled student to another batch of this institution (M4).
   *
   * Both sides of the link move: the roster row here, and the student's own
   * `enrolled_batches` — otherwise the student's app would keep showing the old
   * batch while the admin's roster showed the new one.
   */
  const moveStudentToBatch = async (
    studentId: string,
    toBatchId: string
  ): Promise<{ ok: boolean; message: string }> => {
    const cleanId = studentId.trim().toUpperCase();
    if (!hasCampusCap(currentUser, 'C2')) {
      return { ok: false, message: 'Your designation does not include moving students.' };
    }
    const roster = institution.enrolledStudents || [];
    const row = roster.find((r) => (r.studentId || '').toUpperCase() === cleanId);
    if (!row) return { ok: false, message: `${cleanId} is not on this institution’s roster.` };
    const target = institution.batches.find((b) => b.id === toBatchId);
    if (!target) return { ok: false, message: 'Please choose a valid batch first.' };
    if (row.batchId === toBatchId) {
      return { ok: false, message: `${cleanId} is already in ${target.name}.` };
    }
    const fromBatchId = row.batchId;
    // Prefer the live batch list over the row's copy of the name: a batch can be
    // renamed after a student joined it.
    const fromName =
      institution.batches.find((b) => String(b.id) === String(fromBatchId))?.name ||
      row.batchName ||
      row.batchId;

    setInstitution((prev) => ({
      ...prev,
      enrolledStudents: (prev.enrolledStudents || []).map((r) =>
        (r.studentId || '').toUpperCase() === cleanId
          ? { ...r, batchId: target.id, batchName: target.name }
          : r
      ),
      batches: (prev.batches || []).map((b) => {
        if (b.id === target.id) return { ...b, studentCount: (b.studentCount || 0) + 1 };
        if (b.id === fromBatchId) return { ...b, studentCount: Math.max(0, (b.studentCount || 0) - 1) };
        return b;
      }),
    }));

    // Mirror onto the student's own profile (best effort, same as enrollment).
    try {
      if (getStorageModeFromConfig() === 'supabase') {
        const res = await moveStudentOnServer(
          cleanId,
          institution.id,
          fromBatchId,
          target.id,
          currentUser as unknown as Record<string, unknown>
        );
        if (!res.ok) logger.warn('[institution] could not move the student profile:', res.message);
      } else {
        const local = findLocalProfileBySchoolConnectId(cleanId);
        if (local) {
          const batches = (local.enrolledBatches || []).filter((b) => b !== fromBatchId);
          patchLocalProfileById(local.id, {
            institutionId: institution.id,
            enrolledBatches: batches.includes(target.id) ? batches : [...batches, target.id],
          });
        }
      }
    } catch {
      /* the roster row already moved — the mirror is best-effort */
    }

    logAdminAction('move_student', 'institution_profile', institution.id, { ...row, batchId: fromBatchId }, { batchId: target.id }, currentUser.id, currentUser.role);
    return { ok: true, message: `${row.studentName} (${cleanId}) moved from ${fromName} to ${target.name}.` };
  };

  /**
   * Record an institution action in the audit trail.
   *
   * The portal mutates batches through `updateInstitution`, so those writes had
   * no way to reach `logAdminAction` and the Activity Log stayed empty for the
   * most common admin actions (create / rename / delete a batch).
   */
  const logInstitutionEvent = (
    action: string,
    entityId: string,
    before?: unknown,
    after?: unknown
  ): void => {
    logAdminAction(
      action,
      'institution_profile',
      entityId,
      before,
      after,
      currentUser.id,
      currentUser.role
    );
  };

  const removeStudentFromInstitution = (studentId: string): { ok: boolean; message: string } => {
    const cleanId = studentId.trim().toUpperCase();
    if (!hasCampusCap(currentUser, 'C2')) {
      return { ok: false, message: 'Your designation does not include removing students.' };
    }
    const row = (institution.enrolledStudents || []).find((r) => (r.studentId || '').toUpperCase() === cleanId);
    if (!row) return { ok: false, message: `${cleanId} is not on this institution’s roster.` };
    setInstitution((prev) => ({
      ...prev,
      enrolledStudents: (prev.enrolledStudents || []).filter(
        (r) => (r.studentId || '').toUpperCase() !== cleanId
      ),
      totalStudents: Math.max(0, (prev.enrolledStudents || []).length - 1),
      batches: (prev.batches || []).map((b) =>
        b.id === row.batchId ? { ...b, studentCount: Math.max(0, (b.studentCount || 0) - 1) } : b
      ),
    }));
    // Best effort: drop the batch from the student's own profile — and, when
    // they have no batch left here, the institution link itself. Without the
    // second half the student's dashboard kept saying "Enrolled at <school>"
    // long after the admin had removed them.
    try {
      if (getStorageModeFromConfig() === 'supabase') {
        void unenrollStudentOnServer(
          cleanId,
          institution.id,
          row.batchId,
          currentUser as unknown as Record<string, unknown>
        ).catch((err) => {
          logger.warn('[institution] could not unlink the student profile:', (err as Error)?.message);
        });
      } else {
        const local = findLocalProfileBySchoolConnectId(cleanId);
        if (local) {
          const remaining = (local.enrolledBatches || []).filter((b) => b !== row.batchId);
          patchLocalProfileById(local.id, {
            enrolledBatches: remaining,
            ...(remaining.length === 0 ? { institutionId: '', institutionName: '' } : {}),
          });
        }
      }
    } catch {
      /* the roster row is already removed — the mirror is best-effort */
    }
    logAdminAction('remove_student', 'institution_profile', institution.id, row, undefined, currentUser.id, currentUser.role);
    return { ok: true, message: `${row.studentName} (${cleanId}) removed from ${row.batchName || row.batchId}.` };
  };

  // Test Actions
  const startCBTTest = (test: Test) => {
    // H9: a parent can never sit a CBT — an attempt written under a parent's
    // id would pollute both the child's mirror and the parent's own history.
    // (Teachers keep preview access; students are unaffected. The engine
    // itself also guards, so a deep link can never bypass this.)
    if (currentUser.role === 'parent') {
      setCurrentView('parent-mirror');
      return;
    }
    // A scheduled paper stays shut until its time (migration 043 enforces the
    // same rule in the database; this is so the student gets a sentence
    // instead of a failed request). Author + staff preview as before.
    if (isTestEmbargoed(test, currentUser)) {
      setTestPaperNotice(embargoMessage(test));
      return;
    }
    // Lifecycle + attempt policy (migration 20261020110000). Students only —
    // staff preview is a rehearsal and never counts against the paper.
    if (currentUser.role === 'student') {
      if (test.status === 'closed') {
        setTestPaperNotice('This paper has closed. Earlier attempts are in My Tests History.');
        return;
      }
      const closeMs = test.closesAt ? Date.parse(test.closesAt) : NaN;
      if (Number.isFinite(closeMs) && closeMs < Date.now()) {
        setTestPaperNotice('This paper closed on ' + new Date(closeMs).toLocaleString() + '.');
        return;
      }
      const cap = Number(test.maxAttempts);
      if (Number.isFinite(cap) && cap > 0) {
        const used = (testAttempts || []).filter(
          (attempt) => attempt.testId === test.id && attempt.userId === currentUser.id,
        ).length;
        if (used >= cap) {
          setTestPaperNotice(
            `This paper allows ${cap} attempt${cap === 1 ? '' : 's'} — you have already used ${used}.`,
          );
          return;
        }
      }
    }
    // Class / batch / draft targeting — the SAME rule the lists build. The
    // lists hide what this viewer may not see, but a card can outlive a batch
    // change or arrive from a stale quick-launch, and this function never
    // checked targeting: a student could sit a paper aimed at another batch.
    // (Server RLS stays the final authority; this makes the refusal legible.)
    const refusal = startRefusalFor(currentUser, institution, test);
    if (refusal) {
      setTestPaperNotice(refusal);
      return;
    }
    setTestPaperNotice(null);
    setActiveTest(test);
    setCurrentView('cbt-engine');
    // Cloud mode hands out the paper itself only through `test_paper()` — the
    // row the list was built from carries every other column but no questions.
    void hydrateTestPaper(test);
  };

  /**
   * Pull `tests.questions` for a test that is open, and merge it into state.
   *
   * Local/demo mode already holds the paper, and so does the teacher who just
   * wrote it; this is the read path for everybody else now that the column is
   * not client-readable (043).
   */
  const hydrateTestPaper = async (test: Test): Promise<void> => {
    if (getStorageModeFromConfig() !== 'supabase') return;
    if (Array.isArray(test.questions) && test.questions.length > 0) return;
    setTestPaperLoading(true);
    let result: Awaited<ReturnType<typeof fetchTestPaper>>;
    try {
      result = test.repositoryBacked
        ? ((await fetchRepositoryPaper(test.id)) as unknown as Awaited<ReturnType<typeof fetchTestPaper>>)
        : await fetchTestPaper(test.id);
    } catch {
      /**
       * The student is ALREADY sitting in the engine with a paper that has no
       * questions (cloud mode hands them out only through `test_paper()`). A
       * thrown fetch used to leave them there: submitting an empty paper scores
       * zero and burns an attempt. Send them back with the reason instead.
       */
      setTestPaperNotice('Paper load nahi hua — server se connection nahi bana. Dobara try karein.');
      setActiveTest(null);
      setCurrentView('test-series');
      return;
    } finally {
      setTestPaperLoading(false);
    }
    if (!result.ok) {
      // `locked` should not happen (the caller checked), but if the clocks
      // disagree the database wins — say so rather than showing an empty paper.
      if (result.reason === 'locked') {
        setTestPaperNotice(embargoMessage(test));
        setActiveTest(null);
        setCurrentView('test-series');
      }
      return;
    }
    const paper = result.questions as unknown as Test['questions'];
    if (!Array.isArray(paper) || paper.length === 0) return;
    setTests((prev) => prev.map((t) => (t.id === test.id ? { ...t, questions: paper } : t)));
    setActiveTest((prev) => (prev && prev.id === test.id ? { ...prev, questions: paper } : prev));
  };

  const submitTestAttempt = (attempt: TestAttempt) => {
    if (attempt.userId !== currentUser.id || attempt.isSample) return;
    void idbDelete(activePaperKey(currentUser.id));
    setResumablePaper(null);
    const key = isDemoUser(currentUser) ? 'testAttempts' : `testAttempts_${currentUser.id}`;
    const cached = loadLocal<TestAttempt[]>(key, []);
    saveLocal(key, [attempt, ...cached.filter((row) => row.id !== attempt.id)]);
    setTestAttempts((prev) => [attempt, ...prev.filter((row) => row.id !== attempt.id)]);
    setCurrentAttempt(attempt);
    setActiveTest(null);
    setCurrentView('test-result');
    trackEvent('test_submit', { testId: attempt.testId, score: attempt.score });
    // Optional enrichment happens AFTER durable completion and navigation.
    // Update only this attempt, so a late AI response cannot select an old
    // scorecard or leak across an account switch.
    if (!attempt.aiAnalysis) {
      void getWeaknessAnalysis(attempt, currentUser).then((aiAnalysis) => {
        setTestAttempts((prev) => prev.map((row) => row.id === attempt.id && row.userId === attempt.userId ? { ...row, aiAnalysis } : row));
        setCurrentAttempt((prev) => prev?.id === attempt.id && prev.userId === attempt.userId ? { ...prev, aiAnalysis } : prev);
      }).catch(() => { /* The saved scorecard and its solutions remain available. */ });
    }
  };

  const viewAttemptResult = (attempt: TestAttempt) => {
    setCurrentAttempt(attempt);
    setCurrentView('test-result');
  };

  const addNewQuestion = (q: Question) => {
    // Stamp the BANK the row belongs to before it is stored. The server's
    // trigger is authoritative (migration 20261021150000), but a local/demo
    // session has no trigger, and the picker's "whose question is this?" test
    // must behave identically in both. Platform scope is never set here — only
    // the admin importer, which runs as the service role, may write it.
    setQuestions((prev) => [scopeQuestion(q, currentUser) as Question, ...prev]);
  };

  /**
   * Ownership test shared by updateQuestion/deleteQuestion.
   *
   * `Question` carries two attribution fields — `authorId` (current) and the
   * legacy `teacherId` alias that older rows and TeacherDashboard filters still
   * use — so a question authored before the alias existed must remain editable
   * by its author. Institution admins can moderate any question, matching the
   * rule `deleteTest` already applies.
   */
  const ownsQuestion = (q: Question): boolean =>
    canManageQuestion(q, {
      id: currentUser.id,
      institutionId: currentUser.institutionId,
      role: currentUser.role,
    });

  // FIX(T-001): edit an owned question. Mutating `questions` state is enough to
  // persist — the existing `upsertCollection('questions', questions)` effect
  // (line ~1151) writes the whole collection through on the next tick, and the
  // local-storage effect does the same for demo/offline mode.
  const updateQuestion = (questionId: string, patch: Partial<Question>): boolean => {
    const target = questions.find((q) => q.id === questionId);
    if (!target || !ownsQuestion(target)) return false;
    // Strip identity/ownership fields: a patch must never re-point a question at
    // another author or duplicate it under a new id.
    const safe: Partial<Question> = { ...patch };
    delete safe.id;
    delete safe.authorId;
    delete safe.teacherId;
    delete safe.authorName;
    setQuestions((prev) => prev.map((q) => (q.id === questionId ? { ...q, ...safe } : q)));
    logAdminAction(
      'update_question',
      'questions',
      questionId,
      {
        questionText: target.questionText,
        difficulty: target.difficulty,
        correctOptionIndex: target.correctOptionIndex,
        correctOptionIndices: target.correctOptionIndices,
      },
      {
        questionText: safe.questionText,
        difficulty: safe.difficulty,
        correctOptionIndex: safe.correctOptionIndex,
        correctOptionIndices: safe.correctOptionIndices,
      },
      currentUser.id,
      currentUser.role
    );
    return true;
  };

  // FIX(T-002): withdraw an owned question. Soft-delete in Supabase mode so the
  // row can be restored; plain filter in local/demo mode (same split deleteTest
  // already uses).
  const deleteQuestion = (questionId: string): boolean => {
    const target = questions.find((q) => q.id === questionId);
    if (!target || !ownsQuestion(target)) return false;
    if (supportsSoftDelete('questions')) softDeleteRow('questions', questionId);
    setQuestions((prev) => prev.filter((q) => q.id !== questionId));
    logAdminAction(
      'delete_question',
      'questions',
      questionId,
      { questionText: target.questionText, authorId: target.authorId },
      undefined,
      currentUser.id,
      currentUser.role
    );
    return true;
  };

  // Backend-less deployments: pull the bundled papers (JEE Main, WBJEE PYQ, NEET) into
  // this device once per session so the Test Series / PYQ Explorer are not
  // empty. The server only answers this route when it has no Supabase.
  const localSeedDoneRef = useRef<string | null>(null);
  useEffect(() => {
    if (!isAuthenticated || !currentUser?.id || getStorageModeFromConfig() !== 'local') return;
    if (typeof fetch !== 'function' || localSeedDoneRef.current === currentUser.id) return;
    localSeedDoneRef.current = currentUser.id;
    let cancelled = false;
    (async () => {
      try {
        // authorizedFetch, not fetch: the route needs a session (it hands out
        // the answer key) and this also self-heals an expired app session.
        const res = await authorizedFetch('/api/question-banks/local-seed', {}, {
          profile: currentUser as unknown as Record<string, unknown>,
        });
        if (!res.ok) return;
        const data = (await res.json()) as { ok?: boolean; tests?: Test[]; questions?: Question[] };
        const tests = Array.isArray(data?.tests) ? data.tests.filter((t) => t && typeof t.id === 'string' && Array.isArray(t.questions)) : [];
        const questions = Array.isArray(data?.questions) ? data.questions.filter((q) => q && typeof q.id === 'string' && typeof q.questionText === 'string') : [];
        if (cancelled || data?.ok !== true || (!tests.length && !questions.length)) return;
        importQuestionBank({ tests, questions });
      } catch {
        /* offline or not a backend-less deployment — nothing to seed */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, currentUser?.id]);

  const importQuestionBank = (payload: { tests: Test[]; questions: Question[] }) => {
    const incomingTests = Array.isArray(payload?.tests) ? payload.tests : [];
    const incomingQuestions = Array.isArray(payload?.questions) ? payload.questions : [];
    if (incomingQuestions.length) {
      const ids = new Set(incomingQuestions.map((q) => q.id));
      setQuestions((prev) => [...incomingQuestions, ...prev.filter((q) => !ids.has(q.id))]);
    }
    if (incomingTests.length) {
      const ids = new Set(incomingTests.map((t) => t.id));
      // Platform content: public, no institution — the same shape the server
      // writes, so `filterScopedTests` keeps it for every role.
      const owned = incomingTests.map((t) => ({ ...t, isPublic: true, institutionId: undefined }));
      setTests((prev) => [...owned, ...prev.filter((t) => !ids.has(t.id))]);
    }
  };

  // Create a new test (teacher/institution). Adds to the shared test list so it
  // appears in the Test Series, is takeable in the CBT engine, and flows into
  // attempt/report data. Persists via the existing `tests` effect.
  const createTest = (test: Test) => {
    // A4: author / institution / visibility must be set here — `filterScopedTests`
    // reads exactly these fields, and since migration 013 they survive the trip to
    // Supabase. Without them a freshly created test vanished from the Test Series.
    // F2: only staff may publish. Students legitimately call this too (the
    // bookmark practice-set builder), but their papers must stay private even
    // if a future UI path forgets to say so — the old `??` default stamped
    // every independent author's paper PUBLIC.
    const isStaff = currentUser.role === 'teacher' || currentUser.role === 'institution_admin';
    const owned: Test = {
      ...test,
      authorId: test.authorId || currentUser.id,
      authorName: test.authorName || currentUser.name,
      institutionId: test.institutionId ?? currentUser.institutionId,
      // Independent STAFF authors publish to everyone; institution authors stay
      // scoped to their institution_id; everyone else is forced private.
      isPublic: isStaff ? test.isPublic ?? !currentUser.institutionId : false,
    };
    setTests((prev) => [owned, ...prev]);
  };

  // Remove a test from the list (used by owners of authored tests). Ownership
  // check: only the author (or an institution admin) may delete it. The real
  // enforcement lives in the DB RLS; this is a client-side guard + UX.
  const deleteTest = (testId: string) => {
    const target = tests.find((t) => t.id === testId);
    if (!target) return;
    // F10: ownership by stable id only — the old display-name clause let any
    // same-name local/demo user delete someone else's paper.
    const isOwner =
      target.authorId === currentUser.id ||
      currentUser.role === 'institution_admin';
    if (!isOwner) return;
    // Soft-delete in Supabase mode (row kept, hidden via deleted_at) so an
    // accidental delete can be restored. Local/demo mode uses simple filter.
    if (supportsSoftDelete('tests')) softDeleteRow('tests', testId);
    setTests((prev) => prev.filter((t) => t.id !== testId));
    const before = { title: target.title, authorId: target.authorId };
    logAdminAction('delete_test', 'tests', testId, before, undefined, currentUser.id, currentUser.role);
  };

  /**
   * Duplicate a test as a private draft.
   *
   * Everything that made it a paper is copied (questions, duration, marks,
   * negative marking, exam, audience scope); everything that belonged to the
   * ORIGINAL is reset (id, attempt statistics, schedule, published status).
   * A copy that inherited `attemptsCount` would report a history it never had.
   */
  const duplicateTest = (testId: string): Test | null => {
    const source = tests.find((t) => t.id === testId);
    if (!source) return null;
    const isOwner =
      source.authorId === currentUser.id || currentUser.role === 'institution_admin';
    if (!isOwner) return null;
    const copy: Test = {
      ...source,
      id: `test-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
      title: `${source.title} (copy)`,
      status: 'draft',
      authorId: currentUser.id,
      authorName: currentUser.name,
      institutionId: currentUser.institutionId ?? source.institutionId,
      createdAt: new Date().toISOString(),
      attemptsCount: 0,
      avgScore: 0,
      // A copy is not live: a schedule and an audience would make it appear to
      // students the moment it is saved.
      scheduledAt: undefined,
      closesAt: undefined,
    };
    setTests((prev) => [copy, ...prev]);
    logAdminAction('duplicate_test', 'tests', copy.id, { from: testId, title: source.title }, { title: copy.title }, currentUser.id, currentUser.role);
    return copy;
  };

  /**
   * Grade the written answers of one attempt.
   *
   * Cloud mode PATCHes through the server route, because a teacher is not the
   * author of the student's attempt row and RLS would (correctly) refuse a
   * browser write. Local/demo mode has no server, so the same rule is applied
   * locally: the caller must own the paper.
   */
  const gradeAttempt = async (
    attemptId: string,
    grades: Record<string, number>,
  ): Promise<TestAttempt | null> => {
    const target = testAttempts.find((row) => row.id === attemptId);
    if (!target) return null;
    const paper = tests.find((row) => row.id === target.testId);
    const isOwner =
      paper?.authorId === currentUser.id || currentUser.role === 'institution_admin';
    if (!isOwner) return null;

    let updated: TestAttempt | null = null;
    if (getStorageModeFromConfig() === 'supabase') {
      try {
        const res = await authorizedFetch('/api/grading/marks', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ attemptId, grades }),
        });
        const data = await res.json().catch(() => null);
        if (!res.ok || !data?.ok) return null;
        if (data.attempt) updated = data.attempt as TestAttempt;
      } catch {
        return null;
      }
    }
    if (!updated) {
      updated = applyGrades(target, grades, currentUser.id, Number(paper?.marksPerQuestion) || 5);
    }
    setTestAttempts((prev) => prev.map((row) => (row.id === attemptId ? updated! : row)));
    setCurrentAttempt((prev) => (prev?.id === attemptId ? updated! : prev));
    logAdminAction('grade_attempt', 'test_attempts', attemptId, undefined, { graded: Object.keys(grades).length }, currentUser.id, currentUser.role);
    return updated;
  };

  /**
   * File the questions tagged with a free-text chapter under the canonical one.
   *
   * OWNERSHIP IS PART OF THE RULE. The question list is the union of the
   * platform bank and every school's rows, so the previous version rewrote a
   * PLATFORM question when a school admin mapped "Ray Optics" — a school
   * tidying its own curriculum must never rewrite what every other school (and
   * every independent student) reads. `canManageQuestion` is the same guard the
   * authoring form uses, so "may I edit this" has one answer.
   *
   * The return value is what actually changed, not what matched, so the panel
   * can tell "nothing to do" apart from "these rows are not yours".
   */
  const mapQuestionChapter = (
    fromChapter: string,
    target: { id: string; name: string; subject?: Question['subject']; standardClass?: string },
  ): number => {
    const wanted = String(fromChapter || '').trim().toLowerCase();
    if (!wanted || !target.id) return 0;
    const viewer = { id: currentUser.id, institutionId: currentUser.institutionId, role: currentUser.role };
    let changed = 0;
    setQuestions((prev) =>
      prev.map((row) => {
        if (String(row.chapter || '').trim().toLowerCase() !== wanted) return row;
        if ((row as Question & { chapterId?: string }).chapterId === target.id) return row;
        if (!canManageQuestion(row, viewer)) return row;
        changed += 1;
        return {
          ...row,
          chapter: target.name,
          ...(target.subject ? { subject: target.subject } : {}),
          ...(target.standardClass ? { standardClass: target.standardClass } : {}),
          chapterId: target.id,
        } as Question;
      }),
    );
    return changed;
  };

  // FIX(T-003): edit an owned test in place. Ownership mirrors deleteTest exactly
  // so the two helpers can never disagree about who may touch a row. Persistence
  // rides the existing `upsertCollection('tests', ...)` effect.
  // the display-name clause ("authorName === name")
  // used to live here — two users sharing a display name could each edit the
  // other's paper. Deletion had already moved to id-only; editing does too.
  // "Who authored this" is an id question, never a name question.
  const updateTest = (testId: string, patch: Partial<Test>): boolean => {
    const target = tests.find((t) => t.id === testId);
    if (!target) return false;
    const isOwner =
      target.authorId === currentUser.id ||
      currentUser.role === 'institution_admin';
    if (!isOwner) return false;
    // A published paper is immutable in the fields that define scoring. The
    // caller offers "duplicate & edit" instead; allowing this would rewrite
    // what already-recorded attempts were scored against.
    if (target.status === 'published') {
      const paperFields: (keyof Test)[] = [
        'questions',
        'questionCount',
        'durationMinutes',
        'totalMarks',
        'negativeMarks',
        'difficulty',
        'testType',
        'targetExam',
      ];
      if (paperFields.some((field) => field in patch)) return false;
    }
    const safe: Partial<Test> = { ...patch };
    delete safe.id;
    delete safe.authorId;
    delete safe.authorName;
    // Attempt statistics belong to the students who sat the test, not to the
    // editor — stripping them means an edit can never reset a test's history.
    delete safe.attemptsCount;
    delete safe.avgScore;
    setTests((prev) => prev.map((t) => (t.id === testId ? { ...t, ...safe } : t)));
    if (target.status !== 'published' && safe.status === 'published') {
      notifyTeacherEvent(
        'testPublished',
        `📝 "${safe.title || target.title}" is live`,
        'Your test is now published and visible to its batch.',
        '/?view=teacher-portal'
      );
    }
    logAdminAction(
      'update_test',
      'tests',
      testId,
      { title: target.title, durationMinutes: target.durationMinutes, totalMarks: target.totalMarks, questionCount: target.questions?.length },
      { title: safe.title, durationMinutes: safe.durationMinutes, totalMarks: safe.totalMarks, questionCount: safe.questions?.length },
      currentUser.id,
      currentUser.role
    );
    return true;
  };

  // Market place: add a teacher-authored resource (real, persisted).
  const addMarketplaceItem = (item: ResourceItem) => {
    setMarketplaceItems((prev) => [{ ...item, authorId: item.authorId || currentUser.id }, ...prev]);
  };

  // Market place: remove a teacher-authored resource. Ownership: only the author
  // may delete (or an institution admin). Real enforcement via RLS author_id.
  const removeMarketplaceItem = (itemId: string) => {
    const target = marketplaceItems.find((i) => i.id === itemId);
    if (!target) return;
    const isOwner =
      !target.authorId ||
      target.authorId === currentUser.id ||
      currentUser.role === 'institution_admin';
    if (!isOwner) return;
    if (supportsSoftDelete('marketplaceItems')) softDeleteRow('marketplaceItems', itemId);
    setMarketplaceItems((prev) => prev.filter((i) => i.id !== itemId));
    const before = { title: target.title, price: target.price, authorId: target.authorId };
    logAdminAction('remove_marketplace_item', 'marketplace_items', itemId, before, undefined, currentUser.id, currentUser.role);
  };

  // FIX(T-004): edit an owned listing in place. Ownership mirrors
  // removeMarketplaceItem, so create/edit/remove can never disagree. Persistence
  // rides the existing marketplaceItems effect (local + Supabase write-through).
  const updateMarketplaceItem = (itemId: string, patch: Partial<ResourceItem>): boolean => {
    const target = marketplaceItems.find((i) => i.id === itemId);
    if (!target) return false;
    const isOwner =
      !target.authorId ||
      target.authorId === currentUser.id ||
      currentUser.role === 'institution_admin';
    if (!isOwner) return false;
    const safe: Partial<ResourceItem> = { ...patch };
    delete safe.id;
    delete safe.authorId;
    delete safe.authorName;
    delete safe.createdAt;
    // downloads/rating are earned from buyers, not typed by the seller.
    delete safe.downloads;
    delete safe.rating;
    setMarketplaceItems((prev) => prev.map((i) => (i.id === itemId ? { ...i, ...safe } : i)));
    logAdminAction(
      'update_marketplace_item',
      'marketplace_items',
      itemId,
      { title: target.title, price: target.price, contentType: target.contentType },
      { title: safe.title, price: safe.price, contentType: safe.contentType },
      currentUser.id,
      currentUser.role
    );
    return true;
  };

  // Syllabus Actions
  const toggleTopicCompletion = (chapterId: string, topicId: string) => {
    const sourceChapter = syllabus.find((ch) => ch.id === chapterId);
    setSyllabus((prev) =>
      prev.map((ch) => {
        if (ch.id !== chapterId) return ch;
        const updatedTopics = ch.topics.map((t) =>
          t.id === topicId ? { ...t, completed: !t.completed } : t
        );
        const completedCount = updatedTopics.filter((t) => t.completed).length;
        let newStatus: SyllabusChapter['status'] = 'In Progress';
        if (completedCount === 0) newStatus = 'Not Started';
        else if (completedCount === updatedTopics.length) newStatus = 'Completed';

        return {
          ...ch,
          topics: updatedTopics,
          status: newStatus,
        };
      })
    );

    // Also sync to studentSyllabusRecords for the current student — creating my
    // own record on first use. Without the bootstrap a real student never HAS
    // a record (seed stripped, nothing mints one), so this `.map()` updated
    // nothing, no row ever reached Supabase, and the parent mirror stayed
    // empty. Students only: other roles tracking curricula must not mint rows.
    setStudentSyllabusRecords((prev) => {
      let rows = prev;
      if (currentUser.role === 'student' && !prev.some((r) => r.studentId === currentUser.id)) {
        rows = [...prev, buildEmptyStudentSyllabusRecord(currentUser)];
      }
      return rows.map((record) => {
        if (record.studentId !== currentUser.id) return record;
        // A newly published chapter may not be in the student's older record.
        // Add it before updating so its progress is persisted for this student.
        const matches = (ch: SyllabusChapter) => ch.id === chapterId || Boolean(sourceChapter && ch.standardClass === sourceChapter.standardClass && ch.subject === sourceChapter.subject && ch.name === sourceChapter.name);
        const chapters = sourceChapter && !record.chapters.some(matches)
          ? [...record.chapters, { ...sourceChapter, topics: sourceChapter.topics.map((t) => ({ ...t })) }]
          : record.chapters;
        const updatedChapters = chapters.map((ch) => {
          if (!matches(ch)) return ch;
          const currentChapter = sourceChapter ? mergeChapterProgress(sourceChapter, ch) : ch;
          const updatedTopics = currentChapter.topics.map((t) =>
            t.id === topicId ? { ...t, completed: !t.completed } : t
          );
          const completedCount = updatedTopics.filter((t) => t.completed).length;
          let newStatus: SyllabusChapter['status'] = 'In Progress';
          if (completedCount === 0) newStatus = 'Not Started';
          else if (completedCount === updatedTopics.length) newStatus = 'Completed';

          return { ...currentChapter, topics: updatedTopics, status: newStatus };
        });

        // Recalculate subject progress
        const targetChapter = updatedChapters.find(matches);
        const subject = targetChapter?.subject || 'Physics';
        const subChapters = updatedChapters.filter((c) => c.subject === subject);
        const totalTopics = subChapters.reduce((acc, c) => acc + c.topics.length, 0);
        const completedTopics = subChapters.reduce(
          (acc, c) => acc + c.topics.filter((t) => t.completed).length,
          0
        );
        const percentage = totalTopics > 0 ? Math.round((completedTopics / totalTopics) * 100) : 0;

        return {
          ...record,
          chapters: updatedChapters,
          subjectProgress: {
            ...record.subjectProgress,
            [subject]: {
              totalTopics,
              completedTopics,
              percentage,
              needsRevisionCount: record.subjectProgress[subject]?.needsRevisionCount || 0,
              lastActiveDate: 'Just now',
            },
          },
        };
      });
    });
  };

  const updateStudentSyllabusTopic = (studentId: string, chapterId: string, topicId: string) => {
    setStudentSyllabusRecords((prev) =>
      prev.map((record) => {
        if (record.studentId !== studentId) return record;
        const updatedChapters = record.chapters.map((ch) => {
          if (ch.id !== chapterId) return ch;
          const updatedTopics = ch.topics.map((t) =>
            t.id === topicId ? { ...t, completed: !t.completed } : t
          );
          const completedCount = updatedTopics.filter((t) => t.completed).length;
          let newStatus: SyllabusChapter['status'] = 'In Progress';
          if (completedCount === 0) newStatus = 'Not Started';
          else if (completedCount === updatedTopics.length) newStatus = 'Completed';

          return { ...ch, topics: updatedTopics, status: newStatus };
        });

        const targetChapter = updatedChapters.find((c) => c.id === chapterId);
        const subject = targetChapter?.subject || 'Physics';
        const subChapters = updatedChapters.filter((c) => c.subject === subject);
        const totalTopics = subChapters.reduce((acc, c) => acc + c.topics.length, 0);
        const completedTopics = subChapters.reduce(
          (acc, c) => acc + c.topics.filter((t) => t.completed).length,
          0
        );
        const percentage = totalTopics > 0 ? Math.round((completedTopics / totalTopics) * 100) : 0;

        return {
          ...record,
          chapters: updatedChapters,
          subjectProgress: {
            ...record.subjectProgress,
            [subject]: {
              totalTopics,
              completedTopics,
              percentage,
              needsRevisionCount: record.subjectProgress[subject]?.needsRevisionCount || 0,
              lastActiveDate: 'Just now',
            },
          },
        };
      })
    );
  };

  const updateChapterStatus = (chapterId: string, status: SyllabusChapter['status']) => {
    const sourceChapter = syllabus.find((ch) => ch.id === chapterId);
    setSyllabus((prev) => prev.map((ch) => (ch.id === chapterId ? { ...ch, status } : ch)));
    if (currentUser.role !== 'student' || !sourceChapter) return;
    setStudentSyllabusRecords((prev) => {
      const rows = prev.some((r) => r.studentId === currentUser.id) ? prev : [...prev, buildEmptyStudentSyllabusRecord(currentUser)];
      return rows.map((record) => {
        if (record.studentId !== currentUser.id) return record;
        const matches = (ch: SyllabusChapter) => ch.id === chapterId || (ch.standardClass === sourceChapter.standardClass && ch.subject === sourceChapter.subject && ch.name === sourceChapter.name);
        const chapters = record.chapters.some(matches) ? record.chapters : [...record.chapters, sourceChapter];
        return { ...record, chapters: chapters.map((ch) => matches(ch) ? { ...mergeChapterProgress(sourceChapter, ch), status } : ch) };
      });
    });
  };

  /**
   * Publish (or edit) one curriculum chapter.
   *
   * The curriculum is SHARED content — what a teacher or admin publishes has to
   * reach every student of that class/exam. Two things used to stop that: the
   * write was state+localStorage only (so it stayed on the author's device),
   * and RLS on `syllabus_chapters` accepts only teacher/institution_admin
   * profiles, which silently refused the platform owner. Both are fixed by
   * sending the row through POST /api/syllabus/chapters, which re-verifies the
   * caller and writes with the service role.
   *
   * The local state is updated FIRST so the studio reacts instantly, then
   * rolled back if the server refuses — a chapter that only exists on one
   * screen is worse than an honest error.
   */
  const addSyllabusChapter = async (chapter: SyllabusChapter): Promise<CatalogMutationResult> => {
    const previous = syllabus;
    setSyllabus((prev) => {
      const idx = prev.findIndex((c) => c.id === chapter.id);
      if (idx !== -1) {
        const next = [...prev];
        next[idx] = { ...next[idx], ...chapter };
        return next;
      }
      return [...prev, chapter];
    });
    const saved = await persistSyllabusChapter('publish', chapter);
    if (!saved.ok) setSyllabus(previous);
    return saved;
  };

  /**
   * Whose syllabus row is this, and may the current user write to it?
   *
   *   platform row (no owner)  → only the platform admin edits it in place
   *   another school's row     → nobody but that school (and the admin)
   *   my school's row          → me
   *
   * School staff editing a PLATFORM chapter get a copy instead (copy-on-write),
   * because "Ray Optics" belongs to every school at once: one admin tidying up
   * the topic list must not rewrite the curriculum the others bought.
   */
  const syllabusWriteMode = (
    chapter: SyllabusChapter | undefined
  ): 'in_place' | 'copy' | 'foreign' | 'missing' => {
    if (!chapter) return 'missing';
    const owner = (chapter as SyllabusChapter & { institutionId?: string | null }).institutionId || '';
    const mine = currentUser?.institutionId || '';
    if (!owner) return platformAdmin || !mine ? 'in_place' : 'copy';
    if (owner === mine) return 'in_place';
    return platformAdmin ? 'in_place' : 'foreign';
  };

  const updateSyllabusChapter = async (
    chapterId: string,
    updates: Partial<SyllabusChapter>
  ): Promise<CatalogMutationResult> => {
    const existing = syllabus.find((c) => c.id === chapterId);
    const mode = syllabusWriteMode(existing);
    if (mode === 'missing') return { ok: true, message: '' };
    if (mode === 'foreign') {
      return {
        ok: false,
        message: 'Yeh chapter kisi doosre school ka hai — ise edit nahi kar sakte.',
      };
    }
    if (mode === 'copy' && existing) {
      // A school editing the shared syllabus: save its own copy, leave the
      // platform row exactly as every other reader sees it.
      const freshId = `ch_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
      const copy = copyOnWriteChapter(existing, currentUser.institutionId || '', {
        id: freshId,
        name: (updates.name || existing.name) as string,
      });
      const merged = { ...copy, ...updates, id: freshId } as SyllabusChapter;
      // Topics edited here are the school's own; their ids must not collide with
      // the platform row's topic ids in any aggregate view.
      merged.topics = (updates.topics || copy.topics).map((topic) => ({ ...topic }));
      merged.institutionId = currentUser.institutionId;
      merged.sourceChapterId = existing.id;
      const saved = await addSyllabusChapter(merged);
      if (!saved.ok) return saved;
      return {
        ok: true,
        message: `"${merged.name}" aapke school ka apna chapter ban gaya — default syllabus waise hi rahega.`,
      };
    }
    const previous = syllabus;
    const merged = existing ? { ...existing, ...updates } : null;
    setSyllabus((prev) => prev.map((ch) => (ch.id === chapterId ? { ...ch, ...updates } : ch)));
    if (!merged) return { ok: true, message: '' };
    const saved = await persistSyllabusChapter('publish', merged);
    if (!saved.ok) setSyllabus(previous);
    return saved;
  };

  const deleteSyllabusChapter = async (chapterId: string): Promise<CatalogMutationResult> => {
    const existing = syllabus.find((ch) => ch.id === chapterId);
    const mode = syllabusWriteMode(existing);
    if (mode === 'foreign') {
      return {
        ok: false,
        message: 'Yeh chapter kisi doosre school ka hai — ise delete nahi kar sakte.',
      };
    }
    if (mode === 'copy') {
      // Deleting a platform chapter must never remove it for everybody; a
      // school that does not want it can simply leave it alone.
      return {
        ok: false,
        message: 'Yeh default (platform) chapter hai — school ise delete nahi kar sakta.',
      };
    }
    const previous = syllabus;
    setSyllabus((prev) => prev.filter((ch) => ch.id !== chapterId));
    const saved = await persistSyllabusChapter('remove', chapterId);
    if (!saved.ok) setSyllabus(previous);
    return saved;
  };

  /**
   * CSV/JSON bulk import (the admin uploader). Publishes every chapter to the
   * shared curriculum and reports how many actually reached the server, so a
   * partially-refused upload cannot be announced as a full success.
   */
  const importSyllabusBatch = async (incoming: SyllabusChapter[]): Promise<CatalogMutationResult> => {
    if (!incoming.length) return { ok: false, message: 'File me koi valid chapter nahi mila.' };
    setSyllabus((prev) => {
      const map = new Map(prev.map((c) => [c.id, c]));
      for (const ch of incoming) {
        const existing = map.get(ch.id);
        if (existing) {
          const existingTopics = new Map(existing.topics.map((t) => [t.name.toLowerCase(), t]));
          const mergedTopics = [...existing.topics];
          for (const tp of ch.topics) {
            if (!existingTopics.has(tp.name.toLowerCase())) {
              mergedTopics.push(tp);
            }
          }
          map.set(ch.id, {
            ...existing,
            ...ch,
            topics: mergedTopics,
          });
        } else {
          map.set(ch.id, ch);
        }
      }
      return Array.from(map.values());
    });

    if (getStorageModeFromConfig() !== 'supabase') {
      return { ok: true, message: `${incoming.length} chapters publish ho gaye (is device par).` };
    }
    const results = await Promise.all(
      incoming.map((ch) => mutatePlatformSyllabus('publish', ch, currentUser as unknown as Record<string, unknown>))
    );
    const failed = results.filter((r) => !r.ok);
    if (failed.length === incoming.length) {
      return { ok: false, message: failed[0]?.message || 'Syllabus upload save nahi hua.' };
    }
    return {
      ok: true,
      message:
        failed.length === 0
          ? `${incoming.length} chapters (${incoming.reduce((n, c) => n + c.topics.length, 0)} micro-topics) publish ho gaye — sabhi students ko dikhenge.`
          : `${incoming.length - failed.length}/${incoming.length} chapters publish hue, ${failed.length} fail hue — dobara try karein.`,
    };
  };

  // ---------------------------------------------------------------------------
  // Live-chat transport.
  //
  // `liveBusRef` mirrors chat traffic between tabs of the same browser (local /
  // demo mode — no server involved). `liveTypingPublishRef` is filled in by the
  // Supabase Realtime presence effect below, so the same call sites work in both
  // modes without any component knowing which mode it is in.
  // ---------------------------------------------------------------------------
  const liveBusRef = useRef<BroadcastChannel | null>(null);
  const liveTypingPublishRef = useRef<((channelId: string, name: string) => void) | null>(null);
  // Auth uids currently connected (Supabase presence). Empty in local mode.
  const [onlineUserIds, setOnlineUserIds] = useState<string[]>([]);
  const activeChannelIdRef = useRef<string>('');
  useEffect(() => {
    activeChannelIdRef.current = activeChannelId;
  }, [activeChannelId]);

  // Always-current transcript for building AI request history. Reading
  // `aiMessages` inside an async handler captures the render it started in, which
  // silently drops the messages that arrived since.
  useEffect(() => {
    aiMessagesRef.current = aiMessages;
  }, [aiMessages]);

  const postLiveEvent = (payload: Record<string, unknown>) => {
    try {
      liveBusRef.current?.postMessage(payload);
    } catch {
      /* BroadcastChannel unavailable (older Safari) — the app is simply not multi-tab live */
    }
  };

  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return;
    const bus = new BroadcastChannel('sc_live_chat');
    liveBusRef.current = bus;
    bus.onmessage = (event: MessageEvent) => {
      const data = event?.data as {
        type?: string;
        message?: ChatMessage;
        channelId?: string;
        messageId?: string;
        text?: string;
        emoji?: string;
        userId?: string;
        name?: string;
        at?: number;
      } | null;
      if (!data || typeof data !== 'object') return;
      switch (data.type) {
        case 'message':
          if (data.message) applyRemoteMessage(data.message);
          break;
        case 'typing':
          if (data.channelId && data.userId) {
            applyRemoteTyping({
              channelId: data.channelId,
              userId: data.userId,
              name: data.name || 'Member',
              at: data.at || Date.now(),
            });
          }
          break;
        case 'edit':
          if (data.channelId && data.messageId && typeof data.text === 'string') {
            applyRemotePatch(data.channelId, data.messageId, { text: data.text, isEdited: true });
          }
          break;
        case 'recall':
          if (data.channelId && data.messageId) {
            applyRemotePatch(data.channelId, data.messageId, { isDeleted: true, text: '', attachments: undefined });
          }
          break;
        case 'react':
          if (data.channelId && data.messageId && data.emoji && data.userId) {
            applyRemoteReaction(data.channelId, data.messageId, data.emoji, data.userId);
          }
          break;
          break;
        default:
          break;
      }
    };
    return () => {
      try {
        bus.close();
      } catch {
        /* already closed */
      }
      liveBusRef.current = null;
    };
  }, [currentUser.id]);

  /**
   * LOCAL-mode cross-account delivery (the C4/C5 companion).
   *
   * Chat buckets are per-account (`sc_channels_<uid>`), so a message appended
   * only to the sender's state sits in the sender's bucket forever — the peer
   * (child, parent, group member) would never receive a single word. This
   * mirrors the channel row + message into the peer's buckets: id-deduped, so
   * re-delivery is harmless, and unread is bumped so the peer sees a badge.
   * Supabase mode never calls this (the server + Realtime carry the traffic).
   */
  const mirrorChatToLocalPeer = (peerUid: string, channel: ChatChannel, message?: ChatMessage) => {
    if (getStorageModeFromConfig() === 'supabase') return;
    if (!peerUid || peerUid === currentUser.id || isDemoUser(currentUser)) return;
    try {
      const chanKey = `sc_channels_${peerUid}`;
      const list: ChatChannel[] = JSON.parse(localStorage.getItem(chanKey) || '[]');
      const rows = Array.isArray(list) ? list : [];
      const idx = rows.findIndex((c) => c?.id === channel.id);
      const prev = idx === -1 ? undefined : rows[idx];
      const row: ChatChannel = {
        ...channel,
        lastMessage: message ? message.text || (message.attachments?.length ? '📎 Attachment' : channel.lastMessage) : channel.lastMessage,
        lastMessageTime: message?.timestamp || channel.lastMessageTime,
        unreadCount: (prev?.unreadCount || 0) + (message ? 1 : 0),
      };
      if (idx === -1) rows.unshift(row);
      else rows[idx] = { ...prev, ...row };
      localStorage.setItem(chanKey, JSON.stringify(rows));
      if (message?.id) {
        const msgKey = `sc_chatMessages_${peerUid}`;
        const buckets = JSON.parse(localStorage.getItem(msgKey) || '{}') as Record<string, ChatMessage[]>;
        const thread = Array.isArray(buckets[channel.id]) ? buckets[channel.id] : [];
        if (!thread.some((m) => m?.id === message.id)) {
          buckets[channel.id] = [...thread, message];
          localStorage.setItem(msgKey, JSON.stringify(buckets));
        }
      }
    } catch {
      /* quota / private mode — the sender's own copy still works */
    }
  };

  /**
   * Pull-then-push: fold any peer-delivered messages waiting in MY bucket into
   * state before appending. Normally the BroadcastChannel already delivered
   * them live, but where it is unavailable (older Safari) the write-through
   * save below would otherwise overwrite the peer's delivery with stale state.
   */
  const pullLocalPeerDeliveries = (channelId: string) => {
    if (getStorageModeFromConfig() === 'supabase' || isDemoUser(currentUser)) return;
    try {
      const buckets = JSON.parse(
        localStorage.getItem(`sc_chatMessages_${currentUser.id}`) || '{}'
      ) as Record<string, ChatMessage[]>;
      const waiting = buckets[channelId];
      if (!Array.isArray(waiting) || !waiting.length) return;
      setChatMessages((prev) => {
        const have = new Set((prev[channelId] || []).map((m) => m.id));
        const fresh = waiting.filter((m) => m?.id && !have.has(m.id));
        return fresh.length ? { ...prev, [channelId]: [...(prev[channelId] || []), ...fresh] } : prev;
      });
    } catch {
      /* ignore — worst case the live channel already has them */
    }
  };

  /** Channel snapshot attached to the live `message` event so a peer tab that
   * has never seen this conversation can absorb the channel, not just the text. */
  const liveChannelSnapshot = (channelId: string, msg: ChatMessage): ChatChannel | undefined => {
    const ch = channels.find((c) => c.id === channelId);
    if (!ch) return undefined;
    return { ...ch, lastMessage: msg.text || ch.lastMessage, lastMessageTime: msg.timestamp || ch.lastMessageTime };
  };

  // Doubt Chat System Actions
  const sendMessage = (
    channelId: string,
    text: string,
    attachments?: ChatAttachment[],
    doubtMeta?: { isDoubt?: boolean; subject?: SubjectName; questionId?: string },
    replyTo?: { senderName: string; text: string }
  ) => {
    // F6: never post a content-free bubble (no text + no attachments). Every
    // caller already guards its own way; this is the backstop.
    if (!text.trim() && !(attachments && attachments.length)) return;
    // API-level membership guard: a hidden/stale channel id must not be enough
    // to append or upload a message. The matching SQL policy is the server-side
    // boundary, while this protects local mode and optimistic state.
    const targetChannel = channels.find((c) => c.id === channelId);
    if (!targetChannel || !canReadChannel(targetChannel, currentUser.id)) return;
    // Same ceiling as `editChatMessage`: a message this device shows in full but
    // cannot re-save identically is a lie about what was sent.
    const bodyText = text.slice(0, CHAT_TEXT_MAX);
    pullLocalPeerDeliveries(channelId);
    const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const newMsg: ChatMessage = {
      id: uniqueLocalId('msg'),
      channelId,
      senderId: currentUser.id,
      senderName: currentUser.name,
      senderRole: currentUser.role,
      senderAvatar: currentUser.avatar,
      text: bodyText,
      timestamp: timeStr,
      sentAtIso: new Date().toISOString(),
      attachments,
      isDoubt: doubtMeta?.isDoubt,
      subject: doubtMeta?.subject,
      questionId: doubtMeta?.questionId,
      replyTo,
    };
    trackOutgoingMessage(newMsg.id);

    setChatMessages((prev) => ({
      ...prev,
      [channelId]: [...(prev[channelId] || []), newMsg],
    }));

    // Multi-tab / multi-device mirror, and reading is implicit in typing.
    // The channel snapshot lets a peer tab that has never seen this
    // conversation absorb it (not just the text) — see applyRemoteMessage.
    postLiveEvent({ type: 'message', message: newMsg, channel: liveChannelSnapshot(channelId, newMsg) });
    setChannels((prev) =>
      prev.map((ch) =>
        ch.id === channelId ? { ...ch, unreadCount: 0, lastReadAt: new Date().toISOString() } : ch
      )
    );

    const previewSnippet = bodyText || (attachments?.[0]?.title ? `📎 ${attachments[0].title}` : 'Sent an attachment');

    setChannels((prev) =>
      prev.map((ch) =>
        ch.id === channelId
          ? {
              ...ch,
              lastMessage: previewSnippet,
              lastMessageTime: timeStr,
              isResolved: doubtMeta?.isDoubt ? false : ch.isResolved,
              // FIX(C5): a doubt raised at runtime set `isDoubt` on the MESSAGE
              // and `isResolved:false` on the channel, but never flipped
              // `isDoubtChannel` — a flag that was otherwise only ever set in
              // mockData.ts. The teacher's Doubt Resolution Queue filters on
              // exactly that flag (TeacherDashboard openDoubts), so a real doubt
              // could never reach it.
              isDoubtChannel: doubtMeta?.isDoubt ? true : ch.isDoubtChannel,
              ...(doubtMeta?.subject ? { subject: doubtMeta.subject } : {}),
            }
          : ch
      )
    );

    // Realistic Real-Time Auto-Response Simulator for Instant Feedback.
    // DEMO/LOCAL-ONLY: never script a fake reply in Supabase (real) mode —
    // there the other real user answers instead.
    // LOCAL-mode duplex: hand every message to each peer's own buckets, or the
    // conversation is one-sided (buckets are per-account — nothing else carries
    // the traffic in local mode). Group channels fan out to all member uids.
    if (getStorageModeFromConfig() !== 'supabase' && !isDemoUser(currentUser) && targetChannel) {
      const delivered = {
        ...targetChannel,
        lastMessage: previewSnippet,
        lastMessageTime: timeStr,
        isResolved: doubtMeta?.isDoubt ? false : targetChannel.isResolved,
        // FIX(C5): the peer's own bucket needs the flag too, or the doubt is
        // marked on this side only and the teacher still sees an empty queue.
        isDoubtChannel: doubtMeta?.isDoubt ? true : targetChannel.isDoubtChannel,
        ...(doubtMeta?.subject ? { subject: doubtMeta.subject } : {}),
      };
      for (const pid of targetChannel.participantIds || []) {
        if (pid && pid !== currentUser.id) mirrorChatToLocalPeer(pid, delivered, newMsg);
      }
    }
    // Demo sessions only: a real student's faculty chat must stay silent until
    // a real human answers — never a scripted 'Dr. Vandana Rao'.
    if (targetChannel && currentUser.role === 'student' && isDemoUser(currentUser)) {
      setTimeout(() => {
        let replyText = '';
        let replySender = 'Dr. Vandana Rao';
        let replyRole: UserRole = 'teacher';
        let replyAvatar = 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150&auto=format&fit=crop&q=80';

        if (targetChannel.type === 'student_parent') {
          replySender = 'Rajesh Sharma (Papa)';
          replyRole = 'parent';
          replyAvatar = 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=150&auto=format&fit=crop&q=80';
          replyText = 'Received, beta! Keep focusing on concepts and remember to take short breaks between study sessions.';
        } else if (targetChannel.type === 'student_teacher') {
          if (targetChannel.subject === 'Chemistry') {
            replySender = 'Prof. Alok Mukherjee';
            replyAvatar = 'https://images.unsplash.com/photo-1537368910025-700350fe46c7?w=150&auto=format&fit=crop&q=80';
            replyText = 'Got your doubt! Review the step-by-step reaction intermediate mechanism. I’ll also review this in tomorrow’s class.';
          } else if (targetChannel.subject === 'Mathematics') {
            replySender = 'Er. Tarun Bansal';
            replyAvatar = 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80';
            replyText = 'Checked! Remember to apply symmetry properties when bounds are -a to a.';
          } else {
            replyText = 'Good question! Always pay close attention to optical medium refractive indices and sign conventions in Ray Optics.';
          }
        } else if (targetChannel.type === 'class_group') {
          replySender = targetChannel.moderatorName || 'Dr. Vandana Rao';
          replyRole = 'teacher';
          replyText = 'Thanks for bringing this up in the class group. Everyone please review chapter NCERT exemplar problem 3 as well.';
        }

        if (replyText) {
          const autoMsg: ChatMessage = {
            id: uniqueLocalId('msg_auto'),
            channelId,
            senderId: targetChannel.type === 'student_parent' ? 'user_par_1' : 'user_tch_1',
            senderName: replySender,
            senderRole: replyRole,
            senderAvatar: replyAvatar,
            text: replyText,
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            sentAtIso: new Date().toISOString(),
          };

          setChatMessages((prev) => ({
            ...prev,
            [channelId]: [...(prev[channelId] || []), autoMsg],
          }));

          setChannels((prev) =>
            prev.map((ch) =>
              ch.id === channelId
                ? {
                    ...ch,
                    lastMessage: replyText,
                    lastMessageTime: 'Just now',
                  }
                : ch
            )
          );
        }
      }, 1400);
    }
  };

  const resolveDoubt = (channelId: string, messageId?: string) => {
    setChannels((prev) =>
      // A single resolved doubt must not close the whole thread when the caller
      // passed a messageId — only mark the channel resolved for a channel-level
      // resolve.
      prev.map((ch) => (ch.id === channelId && !messageId ? { ...ch, isResolved: true } : ch))
    );

    if (messageId) {
      setChatMessages((prev) => ({
        ...prev,
        [channelId]: (prev[channelId] || []).map((m) =>
          m.id === messageId ? { ...m, isResolved: true } : m
        ),
      }));
    }
  };

  // ---------------------------------------------------------------------------
  // Live-chat polish: channel creation, message edit/recall, reactions, read
  // state and typing presence.
  //
  // Transport: Supabase mode streams INSERTs over Realtime (below). Local mode
  // has no server, so tabs of the same browser are treated as separate devices
  // and mirrored over a BroadcastChannel — same-origin only, nothing leaves the
  // machine, and it is a genuine multi-tab live demo.
  // ---------------------------------------------------------------------------

  const addChannel = (channel: ChatChannel) => {
    setChannels((prev) => (prev.some((c) => c.id === channel.id) ? prev : [channel, ...prev]));
  };

  // Keep the current device's cached chat list aligned with a group membership
  // change. The database RPC remains authoritative across devices.
  const syncStudyGroupChannel = (groupId: string, memberIds: string[] | null, storedChannelId?: string) => {
    const channelId = storedChannelId || `ch_grp_${groupId}`;
    const update = (rows: ChatChannel[], ownerId: string) => rows.flatMap(ch => {
      if (ch.id !== channelId) return [ch];
      return memberIds && memberIds.includes(ownerId) ? [{ ...ch, participantIds:memberIds }] : [];
    });
    setChannels(prev => update(prev, currentUser.id));
    if (!memberIds || !memberIds.includes(currentUser.id)) {
      setActiveChannelId(prev => prev === channelId ? '' : prev);
      setChatMessages(prev => { const next = { ...prev }; delete next[channelId]; return next; });
    }
    if (getStorageModeFromConfig() !== 'supabase' || isDemoUser(currentUser)) {
      try {
        for (let i=0; i<localStorage.length; i++) {
          const key=localStorage.key(i);
          if (!key || key === `sc_channels_${currentUser.id}` || key === `sc_chatMessages_${currentUser.id}`) continue;
          if (key.startsWith('sc_channels_')) {
            const rows = JSON.parse(localStorage.getItem(key) || '[]');
            if (Array.isArray(rows)) localStorage.setItem(key, JSON.stringify(update(rows, key.slice('sc_channels_'.length))));
          } else if (key.startsWith('sc_chatMessages_') && (!memberIds || !memberIds.includes(key.slice('sc_chatMessages_'.length)))) {
            const messages = JSON.parse(localStorage.getItem(key) || '{}');
            if (messages && typeof messages === 'object') { delete messages[channelId]; localStorage.setItem(key, JSON.stringify(messages)); }
          }
        }
      } catch { /* Local cache may be unavailable; group operation already succeeded. */ }
    }
  };

  const editChatMessage = (channelId: string, messageId: string, text: string) => {
    const body = text.trim().slice(0, CHAT_TEXT_MAX);
    if (!body) return;
    const patchMessages = (rows: ChatMessage[] | undefined) =>
      (rows || []).map((m) => (m.id === messageId && m.senderId === currentUser.id ? { ...m, text: body, isEdited: true } : m));
    setChatMessages((prev) => ({ ...prev, [channelId]: patchMessages(prev[channelId]) }));
    setChannels((prev) =>
      prev.map((ch) =>
        ch.id === channelId && (ch.lastMessage || '').startsWith(body.slice(0, 24))
          ? { ...ch, lastMessage: body }
          : ch
      )
    );
    postLiveEvent({ type: 'edit', channelId, messageId, text: body });
  };

  const deleteChatMessage = (channelId: string, messageId: string) => {
    const patchMessages = (rows: ChatMessage[] | undefined) =>
      (rows || []).map((m) =>
        m.id === messageId && m.senderId === currentUser.id
          ? { ...m, isDeleted: true, text: '', attachments: undefined, isDoubt: false }
          : m
      );
    setChatMessages((prev) => ({ ...prev, [channelId]: patchMessages(prev[channelId]) }));
    setChannels((prev) =>
      prev.map((ch) => (ch.lastMessage && ch.id === channelId ? { ...ch, lastMessage: '🚫 Message deleted' } : ch))
    );
    postLiveEvent({ type: 'recall', channelId, messageId });
  };

  const toggleMessageReaction = (channelId: string, messageId: string, emoji: string) => {
    const me = currentUser.id;
    setChatMessages((prev) => ({
      ...prev,
      [channelId]: (prev[channelId] || []).map((m) => {
        if (m.id !== messageId) return m;
        const who = new Set(m.reactions?.[emoji] || []);
        if (who.has(me)) who.delete(me);
        else who.add(me);
        const reactions = { ...(m.reactions || {}) };
        if (who.size) reactions[emoji] = Array.from(who);
        else delete reactions[emoji];
        return { ...m, reactions };
      }),
    }));
    // Mirror to other tabs of this browser instantly.
    postLiveEvent({ type: 'react', channelId, messageId, emoji, userId: me });
    // Persist across real users via the DB reaction function (RLS-safe). The
    // write-through cannot do this: reactions mutate a row a NON-sender owns,
    // which plain table RLS forbids. Fire-and-forget — Realtime merges the
    // authoritative result back to every participant, including this device.
    if (getStorageModeFromConfig() === 'supabase') {
      void toggleChatReaction(messageId, emoji);
    }
  };

  const markChannelRead = (channelId: string) => {
    const at = new Date().toISOString();
    setChannels((prev) => {
      const target = prev.find((c) => c.id === channelId);
      if (!target) return prev;
      if (!target.unreadCount && target.lastReadAt) return prev; // nothing to clear
      return prev.map((c) =>
        c.id === channelId ? { ...c, unreadCount: 0, lastReadAt: at } : c
      );
    });
    // MY position, in my own row — never on the shared conversation row, where it
    // would clear the other participant's badge.
    void saveChannelRead(currentUser.id, channelId, at);
  };

  const [typingPeers, setTypingPeers] = useState<Record<string, { name: string; at: number }[]>>({});
  const typingPulseRef = useRef<Record<string, number>>({});

  const publishTyping = (channelId: string) => {
    const name = currentUser.name || 'Someone';
    postLiveEvent({ type: 'typing', channelId, userId: currentUser.id, name, at: Date.now() });
    if (liveTypingPublishRef.current) liveTypingPublishRef.current(channelId, name);
  };

  /** Throttled: at most one signal per 2.5 s per channel, so typing is not a flood. */
  const notifyTyping = (channelId: string) => {
    const last = typingPulseRef.current[channelId] || 0;
    const now = Date.now();
    if (now - last < 2500) return;
    typingPulseRef.current[channelId] = now;
    publishTyping(channelId);
  };

  // Drop typing markers nobody has refreshed in the last 5 seconds.
  //
  // Deliberately mounted once rather than re-created whenever `typingPeers`
  // changes: with the old dependency list every inbound pulse tore the interval
  // down and started a fresh one, so a steadily-typing peer could keep the stale
  // "…" marker alive far longer than the intended five seconds.
  useEffect(() => {
    const timer = window.setInterval(() => {
      const cutoff = Date.now() - 5000;
      setTypingPeers((prev) => {
        if (Object.keys(prev).length === 0) return prev;
        let changed = false;
        const next: Record<string, { name: string; at: number }[]> = {};
        for (const [channelId, peers] of Object.entries(prev)) {
          const live = peers.filter((peer) => peer.at > cutoff);
          if (live.length !== peers.length) changed = true;
          if (live.length) next[channelId] = live;
        }
        return changed ? next : prev;
      });
    }, 2500);
    return () => window.clearInterval(timer);
  }, []);

  const applyRemoteTyping = (payload: { channelId: string; userId: string; name: string; at: number }) => {
    if (!payload?.channelId || payload.userId === currentUser.id) return;
    setTypingPeers((prev) => ({
      ...prev,
      [payload.channelId]: [
        ...(prev[payload.channelId] || []).filter((peer) => peer.name !== payload.name),
        { name: payload.name, at: payload.at || Date.now() },
      ],
    }));
  };

  const applyRemoteMessage = (incoming: ChatMessage, channel?: ChatChannel) => {
    if (!incoming?.id || incoming.senderId === currentUser.id) return;
    setChatMessages((prev) => {
      if ((prev[incoming.channelId] || []).some((m) => m.id === incoming.id)) return prev;
      return { ...prev, [incoming.channelId]: [...(prev[incoming.channelId] || []), incoming] };
    });
    setChannels((prev) => {
      if (prev.some((ch) => ch.id === incoming.channelId)) {
        return prev.map((ch) =>
          ch.id === incoming.channelId
            ? {
                ...ch,
                lastMessage: incoming.text || '📎 Attachment',
                lastMessageTime: incoming.timestamp,
                // A message you are not looking at is an unread message.
                unreadCount: ch.id === activeChannelIdRef.current ? ch.unreadCount : (ch.unreadCount || 0) + 1,
              }
            : ch
        );
      }
      // A brand-new conversation from another tab (e.g. the child's first
      // reply in a parent↔child DM): absorb the channel so the message has a
      // home — but only when I am actually a participant of it.
      if (
        channel?.id === incoming.channelId &&
        (channel.participantIds || []).includes(currentUser.id)
      ) {
        return [
          {
            ...channel,
            lastMessage: incoming.text || '📎 Attachment',
            lastMessageTime: incoming.timestamp,
            unreadCount: incoming.channelId === activeChannelIdRef.current ? 0 : 1,
          },
          ...prev,
        ];
      }
      return prev;
    });
  };

  const applyRemotePatch = (channelId: string, messageId: string, patch: Partial<ChatMessage>) => {
    setChatMessages((prev) => ({
      ...prev,
      [channelId]: (prev[channelId] || []).map((m) => (m.id === messageId ? { ...m, ...patch } : m)),
    }));
  };

  /** Mirror a *peer's* reaction toggle onto the shared transcript (same-browser
   *  tabs via BroadcastChannel). Mirrors what toggleMessageReaction does locally,
   *  but from the reacting user's id, not ours. */
  const applyRemoteReaction = (channelId: string, messageId: string, emoji: string, userId: string) => {
    setChatMessages((prev) => ({
      ...prev,
      [channelId]: (prev[channelId] || []).map((m) => {
        if (m.id !== messageId) return m;
        const who = new Set(m.reactions?.[emoji] || []);
        if (who.has(userId)) who.delete(userId);
        else who.add(userId);
        const reactions = { ...(m.reactions || {}) };
        if (who.size) reactions[emoji] = Array.from(who);
        else delete reactions[emoji];
        return { ...m, reactions };
      }),
    }));
  };


  const openChatWithTeacherUnsafe = async (
    subject: SubjectName,
    _teacherName?: string,
    doubtText?: string,
    questionRef?: Question
  ): Promise<{ ok: boolean; message: string }> => {
    // Exact-subject faculty DM first; never silently dump a subject doubt into
    // an unrelated group.
    const exact = channels.find((c) => c.type === 'student_teacher' && c.subject === subject);
    let chan = exact || channels.find((c) => c.type === 'student_teacher');

    // FIX(C5): no channel yet — resolve a REAL teacher of this subject and
    // create one, instead of telling the student to ask an institution that
    // (a) may not exist and (b) had no way to create the channel either.
    if (!chan) {
      const seed = doubtText || `Sir/Ma'am, I need clarification on a ${subject} doubt.`;
      if (getStorageModeFromConfig() === 'supabase') {
        const rows = await findTeacherDirectory(50).catch(() => []);
        const hit = rows.find((t) => t.schoolConnectId);
        if (hit) return openDirectChat(hit.schoolConnectId, hit.name, seed);
      } else if (!isDemoUser(currentUser)) {
        const faculty = listLocalProfilesByRole('teacher').filter(
          (t) => (t.schoolConnectId || '').toUpperCase() !== (currentUser.schoolConnectId || '').toUpperCase()
        );
        const sameSubject = faculty.find((t) => primarySubject(t) === subject);
        const hit = sameSubject || faculty[0];
        if (hit?.schoolConnectId) {
          const res = await openDirectChat(hit.schoolConnectId, hit.name, seed);
          if (res.ok && !sameSubject) {
            return {
              ok: true,
              message: `No ${subject} faculty registered yet — opened a chat with ${hit.name} instead.`,
            };
          }
          return res;
        }
      }
      return {
        ok: false,
        message: `No ${subject} faculty is registered yet. Ask your teacher for their School-Connect ID and add it under Chat → Teachers.`,
      };
    }

    setActiveChannelId(chan.id);
    setCurrentView('doubt-chat');

    if (doubtText || questionRef) {
      const attachments: ChatAttachment[] = questionRef
        ? [
            {
              id: `att_${Date.now()}`,
              type: 'question_ref',
              title: `Question Ref: ${questionRef.chapter} (${questionRef.examType} ${questionRef.year})`,
              content: questionRef.questionText,
            },
          ]
        : [];

      // Routed to a different subject's faculty: say so inside the message.
      const routedNote = exact ? '' : `[Intended for ${subject} faculty — routed via “${chan.title}”] `;
      sendMessage(
        chan.id,
        routedNote + (doubtText || `Sir/Ma'am, I need clarification on this question from ${subject}.`),
        attachments,
        { isDoubt: true, subject, questionId: questionRef?.id }
      );
    }
    return { ok: true, message: exact ? 'opened' : `No ${subject} faculty chat — routed via “${chan.title}”.` };
  };

  /** Subject-doubt → teacher chat; never rejects (see openDirectChat). */
  const openChatWithTeacher = async (
    subject: SubjectName,
    teacherName?: string,
    doubtText?: string,
    questionRef?: Question
  ): Promise<{ ok: boolean; message: string }> => {
    try {
      return await openChatWithTeacherUnsafe(subject, teacherName, doubtText, questionRef);
    } catch {
      return {
        ok: false,
        message: 'Could not reach the chat service. Check your connection and try again.',
      };
    }
  };

  /**
   * Internal building block for `openParentChat` (the published entry point).
   * Student → their linked parent.
   *
   * This used to be `() => void` and silently did nothing whenever no
   * `student_parent` channel happened to exist — i.e. for every student who had
   * never been added by a teacher first. A button wired to it could only ever
   * look broken. It now opens the existing channel, CREATES one from an accepted
   * parent link when there is none, and otherwise says exactly what is missing.
   */
  const openChatWithParent = (): { ok: boolean; message: string } => {
    const existing = channels.find((c) => c.type === 'student_parent');
    if (existing) {
      setActiveChannelId(existing.id);
      setCurrentView('doubt-chat');
      return { ok: true, message: `Chat with ${existing.title} opened.` };
    }

    // An accepted parent link carries everything needed to start the chat.
    const accepted = (currentUser.incomingChildRequests || []).find(
      (r) => r.status === 'accepted' && (r.parentSchoolConnectId || r.parentId)
    );
    if (accepted?.parentSchoolConnectId) {
      // Reuse the generic peer opener: it resolves the real profile (name +
      // avatar) by School-Connect ID in both modes and reconciles the channel so
      // the parent actually sees it.
      return {
        ok: true,
        message: 'Opening the chat with your parent…',
        // The caller awaits `openDirectChat` for the real result; see
        // `openParentChat()` below which chains the two.
        pendingParentId: accepted.parentSchoolConnectId,
      } as { ok: boolean; message: string };
    }
    if (accepted?.parentName) {
      const chanId = 'chan_parent_' + Date.now();
      const channel: ChatChannel = {
        id: chanId,
        type: 'student_parent',
        title: accepted.parentName,
        subtitle: 'Parent',
        participantIds: [currentUser.id, accepted.parentId].filter(Boolean) as string[],
        participantSchoolConnectIds: [currentUser.schoolConnectId, accepted.parentSchoolConnectId].filter(
          Boolean
        ) as string[],
        avatar: 'https://api.dicebear.com/7.x/bottts/svg?seed=' + (accepted.parentId || accepted.parentName),
        lastMessage: 'Chat started.',
        lastMessageTime: 'Just now',
        unreadCount: 0,
      };
      // Built once so the sender's bubble and the peer's delivered copy share
      // one id (reactions/edits key off it).
      const firstMsg: ChatMessage = {
        id: 'msg_init_' + Date.now(),
        channelId: chanId,
        senderId: currentUser.id,
        senderName: currentUser.name,
        senderRole: currentUser.role,
        senderAvatar: currentUser.avatar,
        text: `Hi ${accepted.parentName}, this is ${currentUser.name}.`,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        sentAtIso: new Date().toISOString(),
      };
      setChannels((prev) => [channel, ...prev]);
      setChatMessages((prev) => ({ ...prev, [chanId]: [firstMsg] }));
      setActiveChannelId(chanId);
      setCurrentView('doubt-chat');
      // Local duplex for this path too: `parentId` is a uid here (the SC-ID
      // path goes through openDirectChat instead), so deliver when it is
      // uid-shaped rather than code-shaped.
      if (accepted.parentId && !/^SC-/i.test(accepted.parentId)) {
        mirrorChatToLocalPeer(accepted.parentId, channel, firstMsg);
      }
      return { ok: true, message: `Chat with ${accepted.parentName} started.` };
    }

    return {
      ok: false,
      message:
        'No parent is linked to your account yet. Ask them to sign in as a Parent and send a link request with your School-Connect ID (' +
        (currentUser.schoolConnectId || 'your ID') +
        '); you will see it here to accept.',
    };
  };

  /**
   * Async wrapper the UI actually calls: opens the parent chat, creating the
   * channel through the peer resolver when we only have their School-Connect ID.
   */
  const openParentChat = async (): Promise<{ ok: boolean; message: string }> => {
    const first = openChatWithParent() as { ok: boolean; message: string; pendingParentId?: string };
    if (first.pendingParentId) {
      return openDirectChat(first.pendingParentId, undefined, `Hi! This is ${currentUser.name}.`);
    }
    return first;
  };

  /**
   * The raw implementation. Called only through `openDirectChat` below, which
   * converts a throw into a reportable failure: the peer lookup goes to the
   * network in Supabase mode, and a rejected promise used to travel straight out
   * of the click handler — every "Message" button that awaited this became a
   * dead button on a flaky connection, with nothing on screen to explain it.
   */
  const openDirectChatUnsafe = async (
    peerSchoolConnectId: string,
    displayName?: string,
    seedText?: string
  ): Promise<{ ok: boolean; message: string }> => {
    const cleanId = (peerSchoolConnectId || '').trim().toUpperCase();
    const fmt = validateLinkedId(cleanId);
    if (!fmt.valid) return { ok: false, message: fmt.message };
    if (cleanId === (currentUser.schoolConnectId || '').trim().toUpperCase()) {
      return { ok: false, message: 'You cannot chat with your own ID.' };
    }

    // Reuse any existing conversation with this peer (whatever its type).
    const existing = channels.find((c) =>
      (c.participantSchoolConnectIds || []).some((s) => (s || '').trim().toUpperCase() === cleanId)
    );
    if (existing) {
      setActiveChannelId(existing.id);
      setCurrentView('doubt-chat');
      return { ok: true, message: 'Chat opened.' };
    }

    // Resolve the peer's REAL profile first (uid + role), in both modes: the
    // channel type, the link requirement and the peer's bucket address all
    // depend on knowing WHO the other side is — not just their display name.
    let peerUid: string | null = null;
    let peerRole: UserRole | null = null;
    let peerName = (displayName || '').trim();
    let peerAvatar = 'https://api.dicebear.com/7.x/bottts/svg?seed=' + cleanId;
    let demoDirectoryHit = false;
    if (getStorageModeFromConfig() === 'supabase') {
      const hit = await findProfileBySchoolConnectId(cleanId);
      if (!hit) return { ok: false, message: 'No account found with ID ' + cleanId + '.' };
      peerUid = hit.id || null;
      peerRole = (hit.role as UserRole) || null;
      peerName = hit.name || peerName;
      if (hit.avatar) peerAvatar = hit.avatar;
    } else {
      const local = findLocalProfileBySchoolConnectId(cleanId);
      if (local) {
        peerUid = local.id || null;
        peerRole = local.role || null;
        peerName = local.name || peerName;
        if (local.avatar) peerAvatar = local.avatar;
      } else if (isDemoUser(currentUser)) {
        const dirName =
          CLASSMATE_DIRECTORY.find((c) => c.schoolConnectId === cleanId)?.name ||
          STUDENT_PARENT_DIRECTORY.find((s) => s.studentSchoolConnectId === cleanId)?.studentName;
        const dirAvatar = CLASSMATE_DIRECTORY.find((c) => c.schoolConnectId === cleanId)?.avatar;
        if (dirName) {
          peerName = dirName;
          demoDirectoryHit = true;
        }
        if (dirAvatar) peerAvatar = dirAvatar;
      } else if (!displayName) {
        return { ok: false, message: 'No account found with ID ' + cleanId + '. They must register on this device first.' };
      }
    }
    // Scripted demo peers and legacy caller-hint peers carry no role; the ID
    // prefix tells us which account type the code was issued for.
    if (!peerRole && /^SC-STU-/i.test(cleanId)) peerRole = 'student';
    if (!peerRole && /^SC-PAR-/i.test(cleanId)) peerRole = 'parent';
    if (!peerRole && /^SC-TCH-/i.test(cleanId)) peerRole = 'teacher';

    // ---- FAMILY + ROLE-AWARE CHANNEL TYPES (C5) ----
    // A parent↔child DM must be `student_parent`: that is the only 1:1 type
    // the parent's chat list renders AND the student's Family tab renders.
    // The old code hardcoded `peer_student`, so the chat vanished from the
    // parent's own list and landed in the student's Classmates tab.
    const iAmParent = currentUser.role === 'parent';
    const iAmStudent = currentUser.role === 'student';
    const isFamilyPairing =
      (iAmParent && peerRole === 'student') || (iAmStudent && peerRole === 'parent');
    let channelType: ChatChannel['type'] = 'peer_student';
    let peerKind = 'Peer';
    if (isFamilyPairing) {
      channelType = 'student_parent';
      peerKind = iAmParent ? 'Child' : 'Parent';
    } else if (iAmParent && peerRole === 'teacher') {
      channelType = 'parent_teacher';
      peerKind = 'Teacher';
    } else if (iAmStudent && peerRole === 'teacher') {
      channelType = 'student_teacher';
      peerKind = 'Teacher';
    } else if (currentUser.role === 'teacher' && peerRole === 'student') {
      // FIX(C5): this branch only set `peerKind` and left channelType at the
      // default 'peer_student'. The teacher's 🎓 Students tab filters on
      // `ch.type === 'student_teacher'` (DoubtChatSystem visibleChannels), so a
      // student the teacher added by ID vanished from that tab — and the doubt
      // queue's ownership check keys off teacherId/studentId, which a
      // 'peer_student' channel never carried.
      channelType = 'student_teacher';
      peerKind = 'Student';
    } else if (currentUser.role === 'teacher') {
      peerKind = 'Student';
    } else if (iAmParent) {
      peerKind = 'Child';
    }
    if (!peerName) peerName = peerKind + ' (' + cleanId + ')';

    // ---- NO GHOST FAMILY CHATS (C4) ----
    // A parent↔child conversation requires an ACCEPTED link in that direction.
    // Before this, the caller always passed a display name (`childName`), which
    // skipped the not-found guard and minted a channel with `participantIds:
    // [parent]` only — a chat with nobody on the other side and no error.
    // Scripted demo peers bypass the check (they can never be "linked").
    if (isFamilyPairing && !demoDirectoryHit) {
      if (iAmParent) {
        const linked =
          (currentUser.linkedChildIds || []).some((c) => (c || '').trim().toUpperCase() === cleanId) ||
          (currentUser.sentChildRequests || []).some(
            (r) =>
              r.status === 'accepted' &&
              ((r.studentSchoolConnectId || '').trim().toUpperCase() === cleanId ||
                (r.childId || '').trim().toUpperCase() === cleanId)
          );
        if (!linked) {
          return {
            ok: false,
            message:
              'Link with this child first — send them a link request from Parent Link and they must accept it before you can chat.',
          };
        }
      } else {
        const linked = (currentUser.incomingChildRequests || []).some(
          (r) =>
            r.status === 'accepted' &&
            ((r.parentSchoolConnectId || '').trim().toUpperCase() === cleanId ||
              (r.parentId || '').trim().toUpperCase() === cleanId)
        );
        if (!linked) {
          return {
            ok: false,
            message: 'This parent is not linked to your account, so the chat cannot be opened.',
          };
        }
      }
    }

    const newChannelId = 'chan_peer_' + Date.now();
    const newPeerChannel: ChatChannel = {
      id: newChannelId,
      type: channelType,
      title: peerName,
      subtitle: peerKind + ' • ' + cleanId,
      peerSchoolConnectId: cleanId,
      // FIX(C5): attribution. Without teacherId/studentId the channel is invisible
      // to the teacher's doubt queue (`ch.teacherId === currentUser.id`) and to
      // every screen that scopes faculty channels by subject.
      ...(channelType === 'student_teacher'
        ? currentUser.role === 'teacher'
          ? {
              teacherId: currentUser.id,
              teacherName: currentUser.name,
              studentId: peerUid || cleanId,
              studentName: peerName,
              ...(primarySubject(currentUser) ? { subject: primarySubject(currentUser) } : {}),
              isDoubtChannel: true,
            }
          : {
              // A student adding a teacher by ID: the peer is the faculty.
              teacherId: peerUid || cleanId,
              teacherName: peerName,
              studentId: currentUser.id,
              studentName: currentUser.name,
              ...(primarySubject(currentUser) ? { subject: primarySubject(currentUser) } : {}),
              isDoubtChannel: true,
            }
        : {}),
      // The peer uid goes in UPFRONT (no reconcile wait): in Supabase mode RLS
      // needs it for the peer to read the channel, and in local mode it is the
      // peer's bucket address for delivery below.
      participantIds: peerUid ? [currentUser.id, peerUid] : [currentUser.id],
      participantSchoolConnectIds: [currentUser.schoolConnectId, cleanId],
      avatar: peerAvatar,
      lastMessage: seedText || 'Chat initiated. Say hello!',
      lastMessageTime: 'Just now',
      unreadCount: 0,
    };
    const initialMsg: ChatMessage = {
      id: 'msg_init_' + Date.now(),
      channelId: newChannelId,
      senderId: currentUser.id,
      senderName: currentUser.name,
      senderRole: currentUser.role,
      senderAvatar: currentUser.avatar,
      text: seedText || ('Hi ' + peerName + '! I started this chat via School-Connect.'),
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      sentAtIso: new Date().toISOString(),
    };
    trackOutgoingMessage(initialMsg.id);
    setChannels((prev) => [newPeerChannel, ...prev]);
    setChatMessages((prev) => ({ ...prev, [newChannelId]: [initialMsg] }));
    setActiveChannelId(newChannelId);
    setCurrentView('doubt-chat');
    // Local mode: the peer's buckets would otherwise never see this channel.
    if (peerUid) mirrorChatToLocalPeer(peerUid, newPeerChannel, initialMsg);
    reconcilePeerOnChannel(newPeerChannel, cleanId);
    return { ok: true, message: 'Chat with ' + peerName + ' opened.' };
  };

  /** Open-or-create a direct chat; never rejects. */
  const openDirectChat = async (
    peerSchoolConnectId: string,
    displayName?: string,
    seedText?: string
  ): Promise<{ ok: boolean; message: string }> => {
    try {
      return await openDirectChatUnsafe(peerSchoolConnectId, displayName, seedText);
    } catch {
      return {
        ok: false,
        message: 'Could not reach the chat service. Check your connection and try again.',
      };
    }
  };

  const openClassGroupChat = (subject: SubjectName = 'Physics') => {
    const chan =
      channels.find((c) => c.type === 'class_group' && c.subject === subject) ||
      channels.find((c) => c.type === 'class_group') ||
      channels[0];
    if (chan) {
      setActiveChannelId(chan.id);
      setCurrentView('doubt-chat');
    }
  };

  /**
   * Cross-user wiring: when a conversation is created toward a School-Connect
   * ID, the other party's real Supabase UID must land in `participant_ids` or
   * RLS will never let them read the channel (and they will never see the chat).
   *
   * This is fire-and-forget: the channel is added optimistically, then we look
   * up the peer profile by SC-ID and patch the persisted row. The write-through
   * effect re-saves the channel as soon as `participantIds` changes, so both
   * sides converge on `[uidA, uidB]` regardless of which one started it.
   */
  // Channels whose peer-uid wiring FAILED and still needs a retry (M8). Without
  // this the fire-and-forget reconcile below could fail silently and the peer
  // would never receive the chat, with no error anywhere.
  const pendingReconcilesRef = useRef<{ channelId: string; peerSc: string }[]>([]);
  const reconcilePeerOnChannel = (channel: ChatChannel, peerSchoolConnectId?: string) => {
    if (getStorageModeFromConfig() !== 'supabase') return;
    const cleanSc = (peerSchoolConnectId || '').trim().toUpperCase();
    const selfSc = (currentUser.schoolConnectId || '').trim().toUpperCase();
    if (!cleanSc || cleanSc === selfSc) return;
    const channelId = channel.id;
    const existingParticipants = channel.participantIds || [];
    const existingScIds = channel.participantSchoolConnectIds || [];
    const failReconcile = (why: string) => {
      if (!pendingReconcilesRef.current.some((p) => p.channelId === channelId)) {
        pendingReconcilesRef.current.push({ channelId, peerSc: cleanSc });
      }
      setChatSyncError({
        message: `Chat with ${cleanSc} may not have reached them (${why}). Use Retry sync to try again.`,
        at: Date.now(),
      });
    };
    void (async () => {
      let peer: { id: string; name?: string; avatar?: string } | null = null;
      try {
        peer = await findProfileBySchoolConnectId(cleanSc);
      } catch {
        failReconcile('profile lookup failed');
        return;
      }
      if (!peer) {
        failReconcile('profile lookup failed');
        return;
      }
      // already resolved → drop any stale pending entry and stop.
      pendingReconcilesRef.current = pendingReconcilesRef.current.filter((p) => p.channelId !== channelId);
      if (existingParticipants.includes(peer.id)) return;
      const placeholder =
        !channel.title || /^(Student|Parent|Faculty)\s*\(/.test(channel.title) ||
        !channel.avatar || channel.avatar.includes('dicebear');
      setChannels((prev) =>
        prev.map((c) =>
          c.id !== channelId
            ? c
            : {
                ...c,
                participantIds: Array.from(new Set([...existingParticipants, peer.id])),
                participantSchoolConnectIds: Array.from(new Set([...existingScIds, cleanSc])),
                title: placeholder && peer.name ? peer.name : c.title,
                avatar: placeholder && peer.avatar ? peer.avatar : c.avatar,
              }
        )
      );
    })();
  };

  // Re-drive failed peer reconciles when the user hits "Retry sync" (M8).
  // `retryChatSync` bumps `chatSyncNonce`; this picks up every channel that
  // failed wiring and tries again with fresh closures.
  useEffect(() => {
    if (chatSyncNonce === 0) return;
    const pending = pendingReconcilesRef.current.splice(0);
    for (const p of pending) {
      const ch = channelsRef.current.find((c) => c.id === p.channelId);
      if (ch) reconcilePeerOnChannel(ch, p.peerSc);
      else pendingReconcilesRef.current.push(p);
    }
  }, [chatSyncNonce]);

  const addPeerChatByUniqueId = async (
    uniqueIdInput: string
  ): Promise<{ success: boolean; channelId?: string; message: string }> => {
    const cleanId = uniqueIdInput.trim().toUpperCase();
    if (!cleanId) {
      return { success: false, message: 'Please enter a valid School-Connect Unique ID.' };
    }

    if (cleanId === currentUser.schoolConnectId) {
      return { success: false, message: 'You cannot initiate a chat with your own Unique ID.' };
    }

    // Check if channel already exists.
    // FIX(M15): this was pinned to `c.type === 'peer_student'`, so once a
    // teacher↔student chat is (correctly) a `student_teacher` channel, adding
    // the same ID again would mint a duplicate instead of reopening it.
    const existing = channels.find(
      (c) =>
        c.peerSchoolConnectId === cleanId ||
        (c.participantSchoolConnectIds || []).some((x) => (x || '').trim().toUpperCase() === cleanId)
    );

    if (existing) {
      setActiveChannelId(existing.id);
      setCurrentView('doubt-chat');
      return { success: true, channelId: existing.id, message: `Chat with ${existing.title} opened.` };
    }

    // Resolve the peer against REAL accounts. Unknown IDs are rejected — no
    // more fake "Connected!" channels to accounts that do not exist.
    let peerName = `Student (${cleanId})`;
    let peerAvatar = `https://api.dicebear.com/7.x/bottts/svg?seed=${cleanId}`;
    let peerSubtitle = `Classmate • ${cleanId}`;
    let peerUid: string | null = null;
    // FIX(M15): the peer's ROLE decides the channel type. Without it every
    // addition was forced into `peer_student`, so a teacher adding a student
    // produced a channel the teacher's own 🎓 Students tab filters out.
    let peerRole: UserRole | null = null;
    if (getStorageModeFromConfig() === 'supabase') {
      const hit = await findProfileBySchoolConnectId(cleanId);
      if (!hit) {
        return { success: false, message: `No account found with ID ${cleanId}. Check the ID and retry.` };
      }
      peerName = hit.name || peerName;
      if (hit.avatar) peerAvatar = hit.avatar;
      if (hit.standardClass) peerSubtitle = `Classmate • ${cleanId} (${hit.standardClass})`;
      peerUid = hit.id;
      peerRole = (hit.role as UserRole) || null;
    } else {
      const local = findLocalProfileBySchoolConnectId(cleanId);
      if (local) {
        peerName = local.name || peerName;
        if (local.avatar) peerAvatar = local.avatar;
        if (local.standardClass) peerSubtitle = `Classmate • ${cleanId} (${local.standardClass})`;
        peerUid = local.id;
        peerRole = local.role || null;
      } else if (isDemoUser(currentUser)) {
        const foundClassmate = CLASSMATE_DIRECTORY.find((cm) => cm.schoolConnectId === cleanId);
        const foundTeacher = TEACHERS_DIRECTORY.find((teacher) => teacher.schoolConnectId === cleanId);
        if (!foundClassmate && !foundTeacher) {
          return { success: false, message: `No account found with ID ${cleanId}.` };
        }
        if (foundTeacher) {
          peerName = foundTeacher.name;
          peerAvatar = foundTeacher.avatar;
          peerSubtitle = `${foundTeacher.subject} Faculty • ${cleanId}`;
          peerUid = foundTeacher.id;
          peerRole = 'teacher';
        } else if (foundClassmate) {
          peerName = foundClassmate.name;
          peerAvatar = foundClassmate.avatar;
          peerSubtitle = `Classmate • ${cleanId} (${foundClassmate.standardClass})`;
          peerUid = foundClassmate.id;
          peerRole = 'student';
        }
      } else {
        // Local mode has no shared directory: the only accounts that exist are
        // the ones created in THIS browser. Say that plainly — "they must
        // register on this device" reads like a bug in the other person's
        // account rather than a missing backend connection.
        return {
          success: false,
          message: `No account found with ID ${cleanId}. This app is running without its account database, so only accounts created on this device can be found.`,
        };
      }
    }

    // Ids must be unique ACROSS accounts, not just inside this tab — see
    // src/lib/localId.ts. `chat_channels.id` is the primary key of a table every
    // account upserts into, so two `Date.now()`-only ids minted in the same
    // millisecond turn one student's new DM into a rejected UPDATE of another
    // student's row.
    const newChannelId = uniqueLocalId('chan_peer');
    // FIX(M15/C5): a teacher adding a student must produce `student_teacher` —
    // the type the teacher's Students tab, the doubt queue and the syllabus
    // roster all key off. A parent adding a teacher produces `parent_teacher`.
    // Everything else keeps the old peer behaviour.
    const iAmTeacher = currentUser.role === 'teacher';
    const isFacultyPairing =
      (iAmTeacher && (peerRole === 'student' || /^SC-STU-/i.test(cleanId))) ||
      (currentUser.role === 'student' && (peerRole === 'teacher' || /^SC-TCH-/i.test(cleanId)));
    const channelType: ChatChannel['type'] = isFacultyPairing ? 'student_teacher' : 'peer_student';
    const teacherSideIsMe = iAmTeacher;
    const newPeerChannel: ChatChannel = {
      id: newChannelId,
      type: channelType,
      title: peerName,
      subtitle: isFacultyPairing
        ? `${teacherSideIsMe ? 'Student' : 'Teacher'} • ${cleanId}`
        : peerSubtitle,
      peerSchoolConnectId: cleanId,
      participantIds: peerUid ? [currentUser.id, peerUid] : [currentUser.id],
      participantSchoolConnectIds: [currentUser.schoolConnectId, cleanId],
      avatar: peerAvatar,
      lastMessage: 'Chat initiated. Say hello!',
      lastMessageTime: 'Just now',
      unreadCount: 0,
      isOnline: false,
      // Attribution so the doubt queue (`ch.teacherId === currentUser.id`) and
      // the subject-scoped faculty screens can actually find this channel.
      ...(isFacultyPairing
        ? teacherSideIsMe
          ? {
              teacherId: currentUser.id,
              teacherName: currentUser.name,
              studentId: peerUid || cleanId,
              studentName: peerName,
              ...(primarySubject(currentUser) ? { subject: primarySubject(currentUser) } : {}),
              isDoubtChannel: true,
            }
          : {
              teacherId: peerUid || cleanId,
              teacherName: peerName,
              studentId: currentUser.id,
              studentName: currentUser.name,
              isDoubtChannel: true,
            }
        : {}),
    };

    const initialMsg: ChatMessage = {
      id: uniqueLocalId('msg_init'),
      channelId: newChannelId,
      senderId: currentUser.id,
      senderName: currentUser.name,
      senderRole: currentUser.role,
      senderAvatar: currentUser.avatar,
      text: `👋 Hi! I added you via School-Connect Unique ID (${cleanId}). Let’s share notes and discuss doubts!`,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      sentAtIso: new Date().toISOString(),
    };
    trackOutgoingMessage(initialMsg.id);

    setChannels((prev) => [newPeerChannel, ...prev]);
    setChatMessages((prev) => ({
      ...prev,
      [newChannelId]: [initialMsg],
    }));

    setActiveChannelId(newChannelId);
    setCurrentView('doubt-chat');
    reconcilePeerOnChannel(newPeerChannel, cleanId);

    return {
      success: true,
      channelId: newChannelId,
      message: `Connected with ${peerName} (${cleanId})!`,
    };
  };

  /**
   * Open a faculty conversation for either a student or a parent.
   *
   * The historical name is kept for context compatibility, but the old body
   * unconditionally minted `parent_teacher`. As a result, a student selecting a
   * teacher from the chat page created a parent channel that immediately
   * disappeared from the student's Teachers tab. The role now decides both the
   * channel type and its attribution fields.
   */
  const openChatWithTeacherForParent = (teacher: TeacherDirectoryItem) => {
    const studentSide = currentUser.role === 'student';
    const expectedType: ChatChannel['type'] = studentSide ? 'student_teacher' : 'parent_teacher';
    const existing = channels.find(
      (c) =>
        c.type === expectedType &&
        (c.teacherId === teacher.id ||
          c.teacherName === teacher.name ||
          c.participantSchoolConnectIds?.some(
            (id) => (id || '').trim().toUpperCase() === teacher.schoolConnectId.trim().toUpperCase()
          ))
    );

    if (existing) {
      setActiveChannelId(existing.id);
      setCurrentView('doubt-chat');
      return existing.id;
    }

    const knownSubject = teacher.subject !== 'General';
    const newChanId = uniqueLocalId(studentSide ? 'chan_stu_tch' : 'chan_par_tch');
    const newChannel: ChatChannel = {
      id: newChanId,
      type: expectedType,
      title: knownSubject ? `${teacher.name} (${teacher.subject})` : teacher.name,
      subtitle: studentSide
        ? knownSubject
          ? `${teacher.subject} Faculty • Direct doubt chat`
          : 'Faculty • Direct doubt chat'
        : knownSubject
          ? `${teacher.subject} Teacher of ${childDisplayName}`
          : `Faculty member of ${childDisplayName}`,
      ...(knownSubject ? { subject: teacher.subject as SubjectName } : {}),
      teacherName: teacher.name,
      teacherId: teacher.id,
      studentName: studentSide ? currentUser.name : childDisplayName,
      studentId: studentSide ? currentUser.id : currentUser.linkedChildIds?.[0] || 'unknown_student',
      ...(studentSide
        ? { isDoubtChannel: true }
        : { parentName: currentUser.name, parentId: currentUser.id }),
      ...(currentUser.standardClass ? { standardClass: currentUser.standardClass } : {}),
      participantIds: Array.from(new Set([currentUser.id, teacher.id].filter(Boolean))),
      participantSchoolConnectIds: Array.from(
        new Set([currentUser.schoolConnectId, teacher.schoolConnectId].filter(Boolean))
      ),
      avatar: teacher.avatar,
      lastMessage: studentSide ? 'Direct faculty doubt chat connected.' : 'Direct parent-faculty channel connected.',
      lastMessageTime: 'Just now',
      unreadCount: 0,
      isOnline: false,
    };

    const initialMsg: ChatMessage = {
      id: uniqueLocalId(studentSide ? 'msg_st_init' : 'msg_pt_init'),
      channelId: newChanId,
      senderId: currentUser.id,
      senderName: currentUser.name,
      senderRole: currentUser.role,
      senderAvatar: currentUser.avatar,
      text: studentSide
        ? `Hello ${teacher.name}, I would like to discuss a ${knownSubject ? teacher.subject : 'subject'} doubt.`
        : `Namaste ${teacher.name}, I am ${currentUser.name} (Parent of ${childDisplayName}). Connecting with you regarding ${childDisplayName}’s academic progress${knownSubject ? ` in ${teacher.subject}` : ''}.`,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      sentAtIso: new Date().toISOString(),
    };
    trackOutgoingMessage(initialMsg.id);

    setChannels((prev) => [newChannel, ...prev]);
    setChatMessages((prev) => ({ ...prev, [newChanId]: [initialMsg] }));
    setActiveChannelId(newChanId);
    setCurrentView('doubt-chat');
    // Local duplex: without this the faculty account's bucket never sees the
    // conversation. Real Supabase rows already carry the exact teacher uid.
    if (teacher.id && !/^SC-/i.test(teacher.id)) mirrorChatToLocalPeer(teacher.id, newChannel, initialMsg);
    reconcilePeerOnChannel(newChannel, teacher.schoolConnectId);
    return newChanId;
  };

  const openChatWithParentForTeacher = (item: StudentParentDirectoryItem) => {
    // Look for existing channel with this parent
    const existing = channels.find(
      (c) =>
        c.type === 'parent_teacher' &&
        (c.parentId === item.parentId ||
          c.participantSchoolConnectIds?.includes(item.parentSchoolConnectId) ||
          c.studentId === item.studentId)
    );

    if (existing) {
      setActiveChannelId(existing.id);
      setCurrentView('doubt-chat');
      return;
    }

    const newChanId = uniqueLocalId('chan_tch_par');
    // The teacher's own subject/profile institution when known — never a
    // hardcoded "Physics Faculty at Apex Academy".
    const ownSubject = primarySubject(currentUser);
    const rawInstitutionName = currentUser.institutionName || (!isDemoRecord(institution) ? institution?.name : '') || '';
    const teacherInstitutionName = rawInstitutionName.trim();
    const facultyLabel = [ownSubject ? `${ownSubject} Faculty` : 'Faculty', teacherInstitutionName ? `at ${teacherInstitutionName}` : '']
      .filter(Boolean)
      .join(' ');
    const newChannel: ChatChannel = {
      id: newChanId,
      type: 'parent_teacher',
      title: `${item.parentName} (${item.parentRelation})`,
      subtitle: `${item.parentRelation} of ${item.studentName} • ${item.standardClass} (${item.rollNo})`,
      ...(ownSubject ? { subject: ownSubject } : {}),
      teacherName: currentUser.name,
      teacherId: currentUser.id,
      studentName: item.studentName,
      studentId: item.studentId,
      parentName: item.parentName,
      parentId: item.parentId,
      standardClass: item.standardClass,
      classId: item.classId,
      batchName: item.batchName,
      participantIds: [currentUser.id, item.parentId],
      participantSchoolConnectIds: [currentUser.schoolConnectId, item.parentSchoolConnectId],
      avatar: item.parentAvatar,
      lastMessage: `Connected with parent of ${item.studentName}.`,
      lastMessageTime: 'Just now',
      unreadCount: 0,
      isOnline: item.status === 'Online',
    };

    const initialMsg: ChatMessage = {
      id: uniqueLocalId('msg_tp_init'),
      channelId: newChanId,
      senderId: currentUser.id,
      senderName: currentUser.name,
      senderRole: 'teacher',
      senderAvatar: currentUser.avatar,
      text: `Namaste ${item.parentName}, I am ${currentUser.name}${facultyLabel ? ` (${facultyLabel})` : ''}. Reaching out regarding ${item.studentName}’s test performance and syllabus progress${ownSubject ? ` in ${ownSubject}` : ''}.`,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      sentAtIso: new Date().toISOString(),
    };
    trackOutgoingMessage(initialMsg.id);

    setChannels((prev) => [newChannel, ...prev]);
    setChatMessages((prev) => ({
      ...prev,
      [newChanId]: [initialMsg],
    }));

    setActiveChannelId(newChanId);
    setCurrentView('doubt-chat');
    // Local duplex: without this the parent's buckets never see the channel.
    if (item.parentId && !/^SC-/i.test(item.parentId)) mirrorChatToLocalPeer(item.parentId, newChannel, initialMsg);
    reconcilePeerOnChannel(newChannel, item.parentSchoolConnectId || item.studentSchoolConnectId);
  };

  const addTeacherChatByUniqueId = async (
    uniqueIdInput: string
  ): Promise<{ success: boolean; channelId?: string; message: string }> => {
    const cleanId = uniqueIdInput.trim().toUpperCase();
    if (!cleanId) {
      return { success: false, message: 'Please enter a valid Teacher School-Connect ID.' };
    }
    if (cleanId === (currentUser.schoolConnectId || '').trim().toUpperCase()) {
      return { success: false, message: 'You cannot chat with your own ID.' };
    }

    // Demo sessions may use the showcase directory; everyone else resolves a
    // REAL teacher account. Unknown IDs are rejected, never faked.
    if (isDemoUser(currentUser)) {
      const foundTeacher = TEACHERS_DIRECTORY.find((t) => t.schoolConnectId === cleanId);
      if (foundTeacher) {
        const channelId = openChatWithTeacherForParent(foundTeacher);
        return {
          success: true,
          channelId,
          message: `Connected with ${foundTeacher.name} (${foundTeacher.subject} Faculty)!`,
        };
      }
    }

    let teacherUid: string | null = null;
    let teacherName: string | null = null;
    let teacherAvatar: string | null = null;
    let teacherSubject: SubjectName | 'General' = 'General';
    if (getStorageModeFromConfig() === 'supabase') {
      const hit = await findProfileBySchoolConnectId(cleanId);
      if (!hit) {
        return { success: false, message: `No account found with ID ${cleanId}. Check the ID and retry.` };
      }
      if (hit.role !== 'teacher') {
        return { success: false, message: `That ID belongs to a ${hit.role} account, not a teacher.` };
      }
      teacherUid = hit.id;
      teacherName = hit.name;
      teacherAvatar = hit.avatar || null;
    } else {
      const local = findLocalProfileBySchoolConnectId(cleanId);
      if (!local) {
        return { success: false, message: `No account found with ID ${cleanId}. They must register on this device first.` };
      }
      if (local.role !== 'teacher') {
        return { success: false, message: `That ID belongs to a ${local.role} account, not a teacher.` };
      }
      teacherUid = local.id;
      teacherName = local.name;
      teacherAvatar = local.avatar || null;
      teacherSubject = primarySubject(local) || 'General';
    }

    const resolvedTeacher: TeacherDirectoryItem = {
      // Exact auth uid: chat channel RLS and local peer delivery both use this.
      // The old synthetic `user_tch_SC-…` id made a successful-looking chat
      // unreadable to the actual faculty account.
      id: teacherUid || `teacher_${cleanId}`,
      name: teacherName || `Faculty (${cleanId})`,
      subject: teacherSubject,
      schoolConnectId: cleanId,
      qualifications: 'School Faculty',
      experience: 'Faculty',
      avatar: teacherAvatar || `https://api.dicebear.com/7.x/bottts/svg?seed=${cleanId}`,
      rating: 0,
      totalReviews: 0,
      bio: 'School faculty member',
      assignedChildName: childDisplayName,
      status: 'Offline',
    };
    const channelId = openChatWithTeacherForParent(resolvedTeacher);
    return {
      success: true,
      channelId,
      message: `Connected with ${resolvedTeacher.name}!`,
    };
  };

  const addParentChatByUniqueId = async (
    uniqueIdInput: string
  ): Promise<{ success: boolean; channelId?: string; message: string }> => {
    const cleanId = uniqueIdInput.trim().toUpperCase();
    if (!cleanId) {
      return { success: false, message: 'Please enter a valid Parent School-Connect ID.' };
    }
    if (cleanId === (currentUser.schoolConnectId || '').trim().toUpperCase()) {
      return { success: false, message: 'You cannot chat with your own ID.' };
    }

    // Demo sessions may use the showcase directory; everyone else resolves a
    // REAL parent account. Unknown IDs are rejected, never faked.
    if (isDemoUser(currentUser)) {
      const foundItem = STUDENT_PARENT_DIRECTORY.find(
        (sp) => sp.parentSchoolConnectId === cleanId || sp.studentSchoolConnectId === cleanId
      );
      if (foundItem) {
        openChatWithParentForTeacher(foundItem);
        return {
          success: true,
          message: `Connected with ${foundItem.parentName} (Parent of ${foundItem.studentName})!`,
        };
      }
    }

    let parentName: string | null = null;
    let parentAvatar: string | null = null;
    if (getStorageModeFromConfig() === 'supabase') {
      const hit = await findProfileBySchoolConnectId(cleanId);
      if (!hit) {
        return { success: false, message: `No account found with ID ${cleanId}. Check the ID and retry.` };
      }
      if (hit.role === 'student') {
        return { success: false, message: 'That ID belongs to a student. Enter their parent\u2019s ID instead.' };
      }
      if (hit.role !== 'parent') {
        return { success: false, message: `That ID belongs to a ${hit.role} account, not a parent.` };
      }
      parentName = hit.name;
    } else {
      const local = findLocalProfileBySchoolConnectId(cleanId);
      if (!local) {
        return { success: false, message: `No account found with ID ${cleanId}. They must register on this device first.` };
      }
      if (local.role === 'student') {
        return { success: false, message: 'That ID belongs to a student. Enter their parent\u2019s ID instead.' };
      }
      if (local.role !== 'parent') {
        return { success: false, message: `That ID belongs to a ${local.role} account, not a parent.` };
      }
      parentName = local.name;
      parentAvatar = local.avatar || null;
    }

    const resolvedItem: StudentParentDirectoryItem = {
      id: `sp_${cleanId}`,
      studentId: `stu_${cleanId}`,
      studentName: 'Student',
      studentAvatar: `https://api.dicebear.com/7.x/bottts/svg?seed=${cleanId}`,
      studentSchoolConnectId: cleanId,
      parentId: `par_${cleanId}`,
      parentName: parentName || `Parent (${cleanId})`,
      parentAvatar: parentAvatar || `https://api.dicebear.com/7.x/bottts/svg?seed=${cleanId}_par`,
      parentSchoolConnectId: cleanId,
      parentRelation: 'Guardian',
      parentPhone: '',
      standardClass: 'Class not set',
      classId: '',
      batchName: '',
      rollNo: '\u2014',
      status: 'Offline',
    };
    openChatWithParentForTeacher(resolvedItem);
    return {
      success: true,
      message: `Connected with ${resolvedItem.parentName}!`,
    };
  };

  // Bookmarks
  const updateBookmark = (bookmarkId: string, patch: { note?: string; tag?: string }) => {
    setBookmarks((prev) =>
      prev.map((b) => (b.id === bookmarkId ? { ...b, ...(patch.note !== undefined ? { note: patch.note } : {}), ...(patch.tag ? { tag: patch.tag } : {}) } : b))
    );
  };

  const toggleBookmark = (question: Question, note: string = '', tag: string = 'Important') => {
    setBookmarks((prev) => {
      const existing = prev.find((b) => b.questionId === question.id);
      if (existing) {
        return prev.filter((b) => b.questionId !== question.id);
      } else {
        const newBm: BookmarkItem = {
          id: uniqueLocalId('bm'),
          userId: currentUser.id,
          questionId: question.id,
          question,
          note,
          tag,
          // Keep the complete instant. Date-only values made every bookmark
          // saved on the same day indistinguishable and "Newest first" unstable.
          savedAt: nextBookmarkSavedAt(prev),
        };
        return [newBm, ...prev];
      }
    });
  };

  const isBookmarked = (questionId: string) => {
    return bookmarks.some((b) => b.questionId === questionId);
  };

  const removeBookmark = (bookmarkId: string) => {
    setBookmarks((prev) => prev.filter((b) => b.id !== bookmarkId));
  };

  // Daily Goals
  const toggleGoal = (goalId: string) => {
    setDailyGoals((prev) =>
      prev.map((g) => {
        if (g.id === goalId) {
          const isDone = !g.isDone;
          return {
            ...g,
            isDone,
            completedCount: isDone ? g.targetCount : Math.max(0, g.completedCount - 1),
          };
        }
        return g;
      })
    );
  };

  const stepDailyGoal = (goalId: string, delta: number) => {
    setDailyGoals((prev) => prev.map((g) => (g.id === goalId ? stepGoal(g, delta) : g)));
  };

  const addDailyGoal = (goal: Omit<DailyGoal, 'id' | 'userId'>) => {
    const newGoal: DailyGoal = {
      ...goal,
      id: uniqueLocalId('dg'),
      userId: currentUser.id,
    };
    setDailyGoals((prev) => [newGoal, ...prev]);
  };

  const deleteDailyGoal = (goalId: string) => {
    setDailyGoals((prev) => prev.filter((g) => g.id !== goalId));
  };

  // AI Chat
  const renderedAiGeneration = aiGenerationRef.current;
  const addAIMessage = (msg: Omit<AIChatMessage, 'id' | 'timestamp'>, generation = renderedAiGeneration) => {
    // Ignore late replies from a conversation that was closed/cleared/switched.
    if (msg.sender === 'ai' && generation !== aiGenerationRef.current) return;
    const newMsg: AIChatMessage = {
      ...msg,
      id: uniqueLocalId('msg_ai'),
      createdAt: Date.now(),
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };
    aiMessagesRef.current = [...aiMessagesRef.current, newMsg];
    setAiMessages(aiMessagesRef.current);
  };

  // POST the prompt to the server-side AI (full history so it keeps context) and
  // append the assistant reply. Used by every quick-prompt / booster / formula
  // button so they ALWAYS produce a real response (previously they only added the
  // user message and never got an answer).
  const runAIAssistant = async (promptText: string, options: { fresh?: boolean } = {}) => {
    /**
     * A quick prompt is a NEW question, not a continuation.
     *
     * `startNewAiChat()` runs BEFORE the generation is captured, so the reply to
     * this prompt belongs to the thread it is actually shown in — archiving the
     * old conversation while a request was in flight used to make the answer
     * vanish into the previous generation.
     */
    if (options.fresh !== false) startNewAiChat();
    const requestGeneration = aiGenerationRef.current;
    const userMsg: Omit<AIChatMessage, 'id' | 'timestamp'> = { sender: 'user', text: promptText };
    addAIMessage(userMsg);
    setIsAILoading(true);
    try {
      // Same gate as the full assistant: quick prompts are AI chat too, so they
      // share the plan's daily allowance and can be answered by the caller's own
      // key. Without this branch a booster/formula button was a free bypass of
      // the quota the meters advertise.
      const quota = checkAndConsumeAiQuota(currentUser, 'aiChat', institution ?? null, false);
      if (!quota.allowed) {
        addAIMessage({
          sender: 'ai',
          text:
            quota.reason ||
            'Your AI quota for now is used up. Add your own free AI key from the assistant panel, or try again after the daily reset.',
        });
        setIsAILoading(false);
        return;
      }
      const answer = await sendAIChatMessage(
        aiMessagesRef.current.filter((m) => m.sender === 'user' || m.sender === 'ai'),
        currentUser.role,
        currentExam,
        currentUser.id,
        undefined,
        undefined,
        quota.byokKey
      );
      checkAndConsumeAiQuota(currentUser, 'aiChat', institution ?? null, true, aiQuotaPinFrom(quota));
      addAIMessage({
        sender: 'ai',
        text: answer.text,
        source: answer.source,
        note: answer.note,
        check: answer.check,
      }, requestGeneration);
    } catch (err) {
      // Honest failure, not a made-up "quick take" dressed up as an answer.
      const why = String((err as Error)?.message || 'the AI service did not respond').slice(0, 160);
      addAIMessage({
        sender: 'ai',
        // The env-var instruction is for whoever runs the server; a student only
        // needs to know it was not their prompt and that they can ask again.
        text: forViewer(
          `That request did not go through — ${why}. Ask again, or set GEMINI_API_KEY / FREEAI_API_KEY in .env and restart the server.`,
          `That request did not go through — ${userFacingMessage(why, 'the AI service did not respond')}. Please ask again in a moment.`
        ),
      }, requestGeneration);
    } finally {
      setIsAILoading(false);
    }
  };

  /**
   * Open the panel where it can actually mount.
   *
   * `chat`, `doubt-chat`, `teacher-doubts` and the two CBT views render
   * full-screen and deliberately do not mount the assistant (a live test must
   * not have a second panel over it). A launcher that fires there used to set
   * the open flag, answer into a thread nobody could see, and then have that
   * thread archived by the next real open — a silent no-op. These views do not
   * render any "solve with AI" button today; this keeps that true if one is ever
   * added, instead of losing the student's answer.
   */
  const openAssistantForQuickPrompt = () => {
    if (NO_ASSISTANT_VIEWS.has(currentView)) setCurrentView(ROLE_HOME[currentUser.role]);
    setIsAIAssistantOpen(true);
  };

  const triggerAIQuickPrompt = (promptText: string, options: { fresh?: boolean; stay?: boolean } = {}) => {
    if (!options.stay) openAssistantForQuickPrompt();
    // Fire-and-forget — the reply is appended when it resolves.
    runAIAssistant(promptText, { fresh: options.fresh !== false });
  };

  // Launch a targeted "booster practice" analysis for a given test attempt.
  const launchAIBoosterPractice: AppContextType['launchAIBoosterPractice'] = (attempt) => {
    openAssistantForQuickPrompt();
    const testTitle = attempt?.testTitle || 'Mock Test';
    // M2: a parent tapping "Analyze" on the child's attempt must not send a
    // first-person ("my performance / I scored") message as if they took it.
    const prompt =
      currentUser.role === 'parent'
        ? `Analyze ${childDisplayName}'s performance in "${testTitle}" for ${currentExam}. ` +
          `${childDisplayName} scored ${attempt?.score ?? '?'} with ${attempt?.correctAnswers ?? 0} correct. ` +
          `Give targeted booster practice and a mistake-revision plan for ${childDisplayName}'s weak topics, written so I can guide my child.`
        : `Analyze my performance in "${testTitle}" for ${currentExam}. ` +
          `I scored ${attempt?.score ?? '?'} with ${attempt?.correctAnswers ?? 0} correct. ` +
          `Give me targeted booster practice and a mistake-revision plan for my weak topics.`;
    runAIAssistant(prompt, { fresh: true });
  };

  // Launch a "formula sheet" request for a topic (or the current exam).
  const launchAIFormulaSheet = (topic?: string) => {
    openAssistantForQuickPrompt();
    const prompt = `Give me a compact formula sheet / cheat sheet for ${topic || currentExam} covering all high-yield formulas with their conditions.`;
    runAIAssistant(prompt, { fresh: true });
  };

  return (
    <AppContext.Provider
      value={{
        currentView,
        setCurrentView,
        blockedView,
        dismissBlockedView,
        currentUser,
        setCurrentUser,
        childDisplayName,
        switchRole,
        updateUserProfile,
        deleteCurrentUserData,
        isAuthLoading,
        isAuthenticated,
        sessionBacking,
        platformAdmin,
        platformAdminPreview,
        demo,
        loadDemoSchool,
        removeDemoSchool,
        switchDemoLens,
        exitDemoLens,
        refreshDemoStatus,
        isSessionDegraded,
        retrySessionUpgrade,
        registerAccount,
        loginAccount,
        applyAuthResult,
        loginWithGoogle,
        logoutAccount,
        needsOnboarding,
        completeOnboarding,
        isAuthModalOpen,
        setIsAuthModalOpen,
        isProfileModalOpen,
        setIsProfileModalOpen,
        isRoleSheetOpen,
        setIsRoleSheetOpen,
        currentExam,
        setCurrentExam,
        enrollExam,
        updateStudentTrack,
        institution,
        updateInstitution,
        recordStudentFeeLedgerEntry,
        myBatches,
        myBatchStudents,
        becomeInstituteFounder,
        sendChildLinkRequest,
        acceptChildLinkRequest,
        rejectChildLinkRequest,
        cancelChildLinkRequest,
        notifyParentEvent,
        notifyInstitutionEvent,
        unlinkChild,
        refreshLinkStatus,
        childMirror,
        refreshChildMirror,
        changeInstituteDesignation,
        addStudentToInstitution,
        addTeacherToInstitution,
        removeTeacherFromInstitution,
        removeStudentFromInstitution,
        moveStudentToBatch,
        logInstitutionEvent,
        refreshInstitutionLinks,
        lookupInstitutionByCode,
        requestInstitutionLink,
        cancelInstitutionRequest,
        dismissRejectedInstitutionRequest,
        respondToInstitutionInvite,
        approveStudentJoinRequest,
        rejectStudentJoinRequest,
        withdrawInstitutionInvite,
        tests: accountDataReady ? tests : [],
        activeTest,
        startCBTTest,
        testPaperNotice,
        testPaperLoading,
        clearTestPaperNotice: () => setTestPaperNotice(null),
        currentAttempt: accountDataReady ? currentAttempt : null,
        submitTestAttempt,
        dataSyncErrors,
        refreshSyncErrors,
        viewAttemptResult,
        testAttempts: accountDataReady ? testAttempts : [],
        questions: accountDataReady ? questions : [],
        hydrateQuestions,
        questionBankStatus,
        resumablePaper,
        resumePaper,
        discardResumablePaper,
        pausePaper,
        addNewQuestion,
        updateQuestion,
        deleteQuestion,
        importQuestionBank,
        createTest,
        deleteTest,
        duplicateTest,
        gradeAttempt,
        mapQuestionChapter,
        updateTest,
        marketplaceItems: accountDataReady ? marketplaceItems : [],
        addMarketplaceItem,
        removeMarketplaceItem,
        updateMarketplaceItem,
        exams,
        availableExams,
        classes,
        addExam,
        removeExam,
        addClass,
        removeClass,
        syllabus: accountDataReady ? syllabus : [],
        studentSyllabusRecords: accountDataReady ? studentSyllabusRecords : [],
        toggleTopicCompletion,
        updateChapterStatus,
        updateStudentSyllabusTopic,
        addSyllabusChapter,
        updateSyllabusChapter,
        deleteSyllabusChapter,
        importSyllabusBatch,
        channels: accountDataReady ? channels : [],
        activeChannelId,
        setActiveChannelId,
        chatMessages: accountDataReady ? chatMessages : {},
        onlineUserIds,
        setPresenceChannel: setPresenceChannelId,
        sendMessage,
        failedMessageIds,
        chatSyncError,
        retryChatSync,
        chatRealtimeStatus,
        resolveDoubt,
        openChatWithTeacher,
        openParentChat,
        openDirectChat,
        openClassGroupChat,
        addPeerChatByUniqueId,
        openChatWithTeacherForParent,
        openChatWithParentForTeacher,
        addTeacherChatByUniqueId,
        addParentChatByUniqueId,        addChannel, syncStudyGroupChannel,
        editChatMessage,
        deleteChatMessage,
        toggleMessageReaction,
        markChannelRead,
        notifyTyping,
        typingPeers,
        bookmarks: accountDataReady ? bookmarks : [],
        toggleBookmark,
        updateBookmark,
        isBookmarked,
        removeBookmark,
        dailyGoals: accountDataReady ? dailyGoals : [],
        toggleGoal,
        stepDailyGoal,
        addDailyGoal,
        deleteDailyGoal,
        ncertResources,
        isSidebarOpen,
        setIsSidebarOpen,
        toggleSidebar,
        isAIAssistantOpen,
        setIsAIAssistantOpen,
        aiMessages,
        clearAiChat,
        startNewAiChat,
        aiChatHistory,
        openAiChatThread,
        deleteAiChatThread,
        addAIMessage,
        triggerAIQuickPrompt,
        isAILoading,
        setIsAILoading,
        launchAIBoosterPractice,
        launchAIFormulaSheet,
      }}
    >
      <PreparationProvider>{children}</PreparationProvider>
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
};

/** Like `useApp()`, but returns `undefined` outside the provider instead of throwing. */
export const useOptionalApp = () => useContext(AppContext);
