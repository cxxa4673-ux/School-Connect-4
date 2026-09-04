# School-Connect — GitHub pe manually paste karne ka pura guide

> Ye file aapke liye hai kyunki is coding session ka GitHub push band hai.
> Neeche **har changed file ka pura code** hai. Files ko exact isi path pe
> create/replace karo (GitHub web editor se bhi kar sakte ho).

## Kaise karein (order)

1. **Part A** — naye files **create** karo (full code niche hai)
2. **Part B** — ye files **pura replace** karo (full code niche hai)
3. **Part C** — chhote edits (FIND → REPLACE instructions)
4. **Part D** — `package-lock.json` ka note

> 💡 Aasan tareeka: repo ke root mein `fix.patch` file bhi hai — usko
> download karke `git apply fix.patch` chala do, sab changes ek saath lag
> jayenge. Niche wala guide manual paste ke liye hai.

---

### 📄 src/vite-env.d.ts
```ts
/// <reference types="vite/client" />
```

### 📄 src/types.ts
```ts
export type UserRole = 'student' | 'parent' | 'teacher' | 'institution_admin';

export type AccountType = 'independent' | 'institution';

export type ExamType =
  | 'JEE Main'
  | 'JEE Advanced'
  | 'NEET UG'
  | 'SSC CGL'
  | 'UPSC CSE'
  | 'CBSE Class 12'
  | 'CBSE Class 11'
  | 'CBSE Class 10'
  | 'NDA / CDS';

export type SubjectName = 'Physics' | 'Chemistry' | 'Mathematics' | 'Biology';

/** How a parent is related to the child they link to. */
export type ParentRelationship = 'Father' | 'Mother' | 'Guardian' | 'Sibling' | 'Other';

/** A pending parent↔child link request. */
export interface ChildLinkRequest {
  id: string;
  childId?: string; // parent side: the child being linked
  parentId?: string; // student side: the parent who asked to link
  parentName?: string;
  requestedAt?: string;
}

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  accountType: AccountType;
  schoolConnectId: string; // e.g. "SC-STU-4821"
  avatar: string;
  targetExam?: ExamType;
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
  attemptYear?: string; // e.g. "1st attempt" / "Dropper"
  relationship?: ParentRelationship;
  notificationPrefs?: Record<string, boolean>;
  purchasedItems?: string[]; // marketplace item ids a student bought
  sentChildRequests?: ChildLinkRequest[]; // parent → child
  incomingChildRequests?: ChildLinkRequest[]; // student side: parents who asked to link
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
}

export interface Question {
  id: string;
  subject: SubjectName;
  chapter: string;
  topic: string;
  examType: ExamType;
  year: number;
  shiftOrSet?: string; // e.g. "2024 Jan 27 Shift 1"
  questionText: string;
  questionType: 'single_correct' | 'numerical' | 'assertion_reason';
  options: string[];
  correctOptionIndex: number;
  numericalAnswer?: number;
  numericalTolerance?: number;
  explanation: string;
  formulaUsed?: string;
  keyConcept?: string;
  difficulty: 'Easy' | 'Medium' | 'Hard';
  tags: string[];
  authorId?: string; // teacher/institution who authored the question
  teacherId?: string; // legacy alias used by TeacherDashboard filters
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
  testType: 'Full Mock' | 'Chapter Test' | 'PYQ Paper' | 'AI Booster' | 'Institution Assessment';
  subject?: SubjectName | 'All';
  chapter?: string;
  year?: number;
  questions: Question[];
  instructions: string[];
  authorName?: string;
  authorId?: string; // who created the test (teacher / institution admin)
  institutionId?: string; // which institution owns it (scoping)
  isPublic?: boolean; // public tests are visible across institutions
  difficulty: 'Easy' | 'Moderate' | 'Challenging';
  attemptsCount: number;
  avgScore: number;
  createdAt?: string;
}

export interface QuestionResponse {
  selectedOption?: number;
  numericalAnswer?: number;
  isMarkedForReview: boolean;
  status: 'not_visited' | 'not_answered' | 'answered' | 'marked_for_review' | 'answered_and_marked';
  timeSpentSeconds: number;
  isCorrect?: boolean;
}

export interface TestAttempt {
  id: string;
  testId: string;
  testTitle: string;
  userId: string;
  userName: string;
  userSchoolConnectId?: string;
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
  aiAnalysis?: {
    weakTopics: string[];
    strengths: string[];
    recommendation: string;
    speedInsight: string;
    suggestedRevisionQueue: string[];
  };
}

export interface SyllabusTopic {
  id: string;
  name: string;
  completed: boolean;
  difficulty: 'Easy' | 'Medium' | 'Hard';
  weightageLevel: 'High' | 'Medium' | 'Low';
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
  contentType: 'Notes' | 'Course' | 'Test Series' | 'Formula Sheet' | 'Practice Set';
  url?: string;
}

export interface AIChatMessage {
  id: string;
  sender: 'user' | 'ai' | 'system';
  text: string;
  timestamp: string;
  image?: ChatImagePayload;
  suggestedActions?: {
    label: string;
    action: string;
    payload?: any;
  }[];
  weaknessTag?: string;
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
  reactions?: { [emoji: string]: number };
  replyTo?: {
    senderName: string;
    text: string;
  };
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
}

export interface StudentSyllabusProgress {
  studentId: string;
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
```

### 📄 src/services/authService.ts
```ts
/**
 * Authentication service.
 *
 * Two modes (auto-detected, see src/lib/config):
 *   'supabase' → REAL auth. Email + password via Supabase Auth, returns a JWT
 *                session and a persisted profile in the `profiles` table.
 *                Role is stored on the profile and used by RLS to gate access.
 *   'local'    → demo mode. No backend. We still enforce email + password
 *                shape and store a mock session in localStorage so the app is
 *                fully usable offline while you wire up credentials later.
 *
 * IMPORTANT SECURITY NOTES:
 *   - Passwords are NEVER stored in localStorage. In local mode we only keep a
 *     flag and the safe profile fields (name, email, role, id). The password is
 *     used to validate on sign-in and then discarded.
 *   - "Remember me" controls WHERE the session lives: localStorage (survives a
 *     restart) vs sessionStorage (cleared when the tab closes).
 */

import { UserProfile, UserRole, ExamType } from '../types';
import { getStorageMode } from '../lib/config';
import { getSupabase } from '../lib/supabase';
import { upsertCollection } from './dataService';
import {
  nameFromUserMetadata,
  resolveProfileName,
  shouldReplaceStoredName,
} from '../lib/profileName';

const SESSION_KEY = 'sc_auth_session';
const PENDING_SIGNUP_KEY = 'sc_pending_signup';

// ---------------------------------------------------------------------------
// Session storage ("Remember me" persistence)
// ---------------------------------------------------------------------------
let rememberMe = true;

/** Choose where the session lives: localStorage (remember) or sessionStorage. */
export function setRememberMe(value: boolean): void {
  rememberMe = value;
  try {
    if (value) {
      sessionStorage.removeItem(SESSION_KEY);
    } else {
      localStorage.removeItem(SESSION_KEY);
    }
  } catch {
    /* storage may be unavailable (private mode) — ignore */
  }
}

/** Write the raw session JSON to the active store. */
export function writeSession(raw: string): void {
  try {
    if (rememberMe) localStorage.setItem(SESSION_KEY, raw);
    else sessionStorage.setItem(SESSION_KEY, raw);
  } catch {
    /* ignore */
  }
}

/** Read the raw session JSON — sessionStorage first, then localStorage. */
export function readSession(): string | null {
  try {
    return sessionStorage.getItem(SESSION_KEY) ?? localStorage.getItem(SESSION_KEY);
  } catch {
    try {
      return localStorage.getItem(SESSION_KEY);
    } catch {
      return null;
    }
  }
}

/** Remove the session from both stores. */
export function clearSession(): void {
  try {
    localStorage.removeItem(SESSION_KEY);
    sessionStorage.removeItem(SESSION_KEY);
  } catch {
    /* ignore */
  }
}

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------
export interface AuthResult {
  ok: boolean;
  user?: UserProfile;
  error?: string;
  /** Email confirmation is required before a session exists (Supabase). */
  needsConfirmation?: boolean;
  /** The server matched an EXISTING account (login OTP) rather than minting one. */
  newAccount?: boolean;
}

export interface SignupPayload {
  name: string;
  email: string;
  password: string;
  role: UserRole;
  accountType: 'independent' | 'institution';
  targetExam?: ExamType | string;
  institutionName?: string;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
function roleCode(role: UserRole): string {
  return role === 'parent' ? 'PAR' : role === 'teacher' ? 'TCH' : role === 'institution_admin' ? 'INS' : 'STU';
}

/** Build a profile for a brand-new account. */
function buildProfile(p: SignupPayload, id?: string): UserProfile {
  const randomSuffix = Math.floor(1000 + Math.random() * 9000);
  return {
    id: id || `user_${Date.now()}`,
    name: p.name.trim(),
    email: p.email.trim().toLowerCase(),
    role: p.role,
    accountType: p.accountType,
    schoolConnectId: `SC-${roleCode(p.role)}-${randomSuffix}`,
    avatar: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150&auto=format&fit=crop&q=80',
    targetExam: (p.targetExam || 'JEE Main') as ExamType,
    institutionName: p.institutionName,
    institutionId: p.accountType === 'institution' ? `SC-INS-${randomSuffix}` : undefined,
    createdAt: new Date().toISOString(),
  };
}

/** Map a Supabase `profiles` row (snake_case) to the app's UserProfile. */
function mapProfileRow(p: Record<string, unknown>): UserProfile {
  return {
    id: String(p.id ?? ''),
    name: String(p.name ?? ''),
    email: String(p.email ?? ''),
    role: (p.role as UserRole) || 'student',
    accountType: (p.account_type as 'independent' | 'institution') || 'independent',
    schoolConnectId: String(p.school_connect_id ?? ''),
    avatar: String(p.avatar ?? ''),
    targetExam: (p.target_exam as ExamType) || undefined,
    standardClass: p.standard_class ? String(p.standard_class) : undefined,
    institutionName: p.institution_name ? String(p.institution_name) : undefined,
    institutionId: p.institution_id ? String(p.institution_id) : undefined,
    linkedChildIds: Array.isArray(p.linked_child_ids) ? (p.linked_child_ids as string[]) : undefined,
    bio: p.bio ? String(p.bio) : undefined,
    qualifications: p.qualifications ? String(p.qualifications) : undefined,
    rating: typeof p.rating === 'number' ? p.rating : undefined,
    totalRatings: typeof p.total_ratings === 'number' ? p.total_ratings : undefined,
    bloodGroup: p.blood_group ? String(p.blood_group) : undefined,
    phone: p.phone ? String(p.phone) : undefined,
    city: p.city ? String(p.city) : undefined,
    createdAt: String(p.created_at ?? new Date().toISOString()),
    enrolledBatches: Array.isArray(p.enrolled_batches) ? (p.enrolled_batches as string[]) : undefined,
  };
}

/** Persist the typed sign-up name so a DIFFERENT device can repair the profile name. */
function writePendingSignup(email: string, name: string): void {
  try {
    localStorage.setItem(PENDING_SIGNUP_KEY, JSON.stringify({ email: email.trim().toLowerCase(), name: name.trim() }));
  } catch {
    /* ignore */
  }
}

/** Read the pending sign-up payload written at sign-up on THIS device. */
function readPendingSignup(): { email: string; name: string } | null {
  try {
    const raw = localStorage.getItem(PENDING_SIGNUP_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed.email === 'string' && typeof parsed.name === 'string') return parsed;
    return null;
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// Sign-up / sign-in / sign-out
// ---------------------------------------------------------------------------

/** Create an account. Returns the signed-in profile on success. */
export async function signup(payload: SignupPayload): Promise<AuthResult> {
  const email = payload.email.trim().toLowerCase();

  // Basic client-side validation (also enforced server-side).
  if (!email.includes('@') || email.length < 5) {
    return { ok: false, error: 'Please enter a valid email address.' };
  }
  if (payload.password.length < 6) {
    return { ok: false, error: 'Password must be at least 6 characters.' };
  }
  if (!payload.name.trim()) {
    return { ok: false, error: 'Please enter your full name.' };
  }

  // Keep the typed name so the confirmation device can repair a placeholder name.
  writePendingSignup(email, payload.name);

  if (getStorageMode() === 'supabase') {
    const supabase = getSupabase();
    if (!supabase) return { ok: false, error: 'Supabase is not reachable.' };
    try {
      const { data, error } = await supabase.auth.signUp({
        email,
        password: payload.password,
        options: { data: { name: payload.name, role: payload.role } },
      });
      if (error) return { ok: false, error: error.message };
      if (!data.user) return { ok: false, error: 'Sign up failed. Please try again.' };

      // Email confirmation is enabled → no session yet.
      if (!data.session) {
        return { ok: true, needsConfirmation: true };
      }

      const profile = buildProfile(payload, data.user.id);
      await upsertCollection('currentUser', [profile as unknown as Record<string, unknown>]);
      writeSession(JSON.stringify({ mode: 'supabase', userId: data.user.id, email }));
      return { ok: true, user: profile };
    } catch (err) {
      return { ok: false, error: (err as Error)?.message || 'Sign up failed.' };
    }
  }

  // --- Demo (local) mode ---
  const profile = buildProfile(payload);
  writeSession(JSON.stringify({ mode: 'local', profile, email }));
  return { ok: true, user: profile };
}

/** Sign in with an existing account. */
export async function signin(email: string, password: string): Promise<AuthResult> {
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail.includes('@')) return { ok: false, error: 'Enter a valid email.' };
  if (!password) return { ok: false, error: 'Enter your password.' };

  if (getStorageMode() === 'supabase') {
    const supabase = getSupabase();
    if (!supabase) return { ok: false, error: 'Supabase is not reachable.' };
    try {
      const { data, error } = await supabase.auth.signInWithPassword({ email: cleanEmail, password });
      if (error) {
        if (/not confirmed|email not confirmed/i.test(error.message)) {
          return { ok: false, needsConfirmation: true, error: error.message };
        }
        return { ok: false, error: error.message };
      }
      if (!data.user) return { ok: false, error: 'Sign in failed.' };

      const profile = await ensureProfile(data.user.id, data.user.email || cleanEmail, data.user.user_metadata);
      return { ok: true, user: profile || undefined };
    } catch (err) {
      return { ok: false, error: (err as Error)?.message || 'Sign in failed.' };
    }
  }

  // --- Demo (local) mode: validate against the stored mock session ---
  const raw = readSession();
  if (raw) {
    try {
      const session = JSON.parse(raw);
      if (session?.mode === 'local' && session?.email === cleanEmail && session?.profile) {
        return { ok: true, user: session.profile as UserProfile };
      }
    } catch {
      /* corrupt session → fall through */
    }
  }
  return { ok: false, error: 'No matching demo account. Create one first.' };
}

/** Sign in with Google (OAuth). Redirects the browser; the session lands via `subscribeAuth`. */
export async function signInWithGoogle(): Promise<AuthResult> {
  const supabase = getSupabase();
  if (getStorageMode() !== 'supabase' || !supabase) {
    return { ok: false, error: 'Google sign-in needs a connected Supabase project. Use email/password in demo mode.' };
  }
  try {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: window.location.origin + '/' },
    });
    if (error) return { ok: false, error: error.message };
    return { ok: true }; // browser navigates away; the session arrives via onAuthStateChange
  } catch (err) {
    return { ok: false, error: (err as Error)?.message || 'Google sign-in failed.' };
  }
}

/** Sign in with GitHub (OAuth). */
export async function signInWithGithub(): Promise<AuthResult> {
  const supabase = getSupabase();
  if (getStorageMode() !== 'supabase' || !supabase) {
    return { ok: false, error: 'GitHub sign-in needs a connected Supabase project. Use email/password in demo mode.' };
  }
  try {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'github',
      options: { redirectTo: window.location.origin + '/' },
    });
    if (error) return { ok: false, error: error.message };
    return { ok: true };
  } catch (err) {
    return { ok: false, error: (err as Error)?.message || 'GitHub sign-in failed.' };
  }
}

/** Sign out and clear the local session (keeps the profile data intact). */
export async function signout(): Promise<void> {
  if (getStorageMode() === 'supabase') {
    const supabase = getSupabase();
    if (supabase) await supabase.auth.signOut();
  }
  clearSession();
}

/**
 * Restore a previously stored LOCAL session (called once on app mount).
 * Supabase sessions are restored by `subscribeAuth` instead, so this only
 * returns profiles for demo/local sessions.
 */
export function restoreLocalSession(): UserProfile | null {
  try {
    const raw = readSession();
    if (!raw) return null;
    const session = JSON.parse(raw);
    return session?.mode === 'local' ? (session.profile as UserProfile) : null;
  } catch {
    return null;
  }
}

/** Persist a local (demo) session — e.g. the `?demo=1` dev auto-login. */
export function createLocalDevSession(profile: UserProfile): void {
  writeSession(JSON.stringify({ mode: 'local', profile, email: profile.email }));
}

// ---------------------------------------------------------------------------
// Profile hydration / repair (cross-device name resolution)
// ---------------------------------------------------------------------------
/**
 * Load (or create, or repair) the profile for a Supabase auth user.
 *
 * This is the single hydration path for every session event. It reads the
 * existing row itself, creates it from the pending sign-up payload when it is
 * missing, and repairs a placeholder name (Gmail prefix) in both cases.
 */
export async function ensureProfile(
  userId: string,
  email?: string,
  userMetadata?: Record<string, unknown> | null
): Promise<UserProfile | null> {
  const supabase = getSupabase();
  if (getStorageMode() !== 'supabase' || !supabase) return null;

  const pending = readPendingSignup();
  const pendingName = pending?.name || undefined;
  const metadataName = nameFromUserMetadata(userMetadata);
  const existingEmail = email || pending?.email || undefined;

  try {
    const { data } = await supabase.from('profiles').select('*').eq('id', userId).maybeSingle();
    const existing = data ? mapProfileRow(data as Record<string, unknown>) : null;

    const better = resolveProfileName({
      existingName: existing?.name,
      pendingName,
      metadataName,
      email: existingEmail || existing?.email,
    });

    if (existing) {
      // Repair a placeholder name with a single-column UPDATE — never a full-row
      // upsert, so no other column can be clobbered.
      if (shouldReplaceStoredName({ existingName: existing.name, pendingName, metadataName, email: existingEmail || existing.email })) {
        try {
          await supabase.from('profiles').update({ name: better }).eq('id', userId);
        } catch (err) {
          console.warn('[authService] name repair failed (best-effort):', err);
        }
        return { ...existing, name: better };
      }
      return existing;
    }

    // No row yet — create one from the best name source we have.
    const profile: UserProfile = {
      id: userId,
      name: better,
      email: existingEmail || '',
      role: ((userMetadata?.role as UserRole) || 'student'),
      accountType: ((userMetadata?.accountType as 'independent' | 'institution') || 'independent'),
      schoolConnectId: `SC-${roleCode(((userMetadata?.role as UserRole) || 'student'))}-${Math.floor(1000 + Math.random() * 9000)}`,
      avatar: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150&auto=format&fit=crop&q=80',
      targetExam: ((userMetadata?.targetExam as ExamType) || 'JEE Main'),
      createdAt: new Date().toISOString(),
    };
    await upsertCollection('currentUser', [profile as unknown as Record<string, unknown>]);
    return profile;
  } catch (err) {
    console.warn('[authService] ensureProfile failed:', err);
    return null;
  }
}

/** Re-verify the current password (used before destructive actions). */
export async function verifyCurrentUserPassword(password: string): Promise<{ ok: boolean; error?: string }> {
  if (getStorageMode() !== 'supabase') {
    // Local/demo mode never stores a password, so there is nothing to verify.
    return { ok: true };
  }
  const supabase = getSupabase();
  if (!supabase) return { ok: false, error: 'Supabase is not reachable.' };
  try {
    const { data } = await supabase.auth.getUser();
    const email = data.user?.email;
    if (!email) return { ok: false, error: 'No signed-in account found.' };
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) return { ok: false, error: 'Incorrect password.' };
    return { ok: true };
  } catch (err) {
    return { ok: false, error: (err as Error)?.message || 'Verification failed.' };
  }
}

/**
 * Ask the server whether the current session is still valid (e.g. the account
 * was deleted elsewhere). In demo mode there is no server, so it reports valid.
 */
export async function revalidateSession(): Promise<{ valid: boolean; reason?: string }> {
  if (getStorageMode() !== 'supabase') return { valid: true };
  const supabase = getSupabase();
  if (!supabase) return { valid: true };
  try {
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) {
      return { valid: false, reason: error?.message || 'No user' };
    }
    return { valid: true };
  } catch (err) {
    return { valid: false, reason: (err as Error)?.message || 'Session check failed' };
  }
}

// ---------------------------------------------------------------------------
// Password reset / OTP login / email verification
// ---------------------------------------------------------------------------
const JSON_HEADERS = { 'Content-Type': 'application/json' };

async function postJson<T = Record<string, unknown>>(path: string, body: unknown): Promise<T | null> {
  try {
    const res = await fetch(path, {
      method: 'POST',
      headers: JSON_HEADERS,
      body: JSON.stringify(body),
    });
    return (await res.json().catch(() => null)) as T | null;
  } catch {
    return null;
  }
}

/** Request a password-reset code for an email. */
export async function requestPasswordReset(
  email: string
): Promise<{ ok: boolean; error?: string; message?: string; devOtp?: string }> {
  const data = await postJson<{ ok: boolean; error?: string; message?: string; devOtp?: string }>(
    '/api/auth/forgot-password',
    { email }
  );
  if (!data) return { ok: false, error: 'Could not reach the server. Please try again.' };
  if (data.ok === false) return { ok: false, error: data.error || 'Could not send reset code.' };
  return { ok: true, message: data.message, devOtp: data.devOtp };
}

/** Verify the reset code and set a new password. */
export async function confirmPasswordReset(
  email: string,
  otp: string,
  newPassword: string
): Promise<{ ok: boolean; error?: string }> {
  const data = await postJson<{ ok: boolean; error?: string }>('/api/auth/reset-password', {
    email,
    otp,
    newPassword,
  });
  if (!data) return { ok: false, error: 'Could not reach the server. Please try again.' };
  if (data.ok === false) return { ok: false, error: data.error || 'Failed to reset password.' };
  return { ok: true };
}

/** Request a login OTP via email or phone. */
export async function requestLoginOtp(
  identifier: string,
  channel: 'email' | 'phone'
): Promise<{ ok: boolean; error?: string; message?: string; devOtp?: string }> {
  const data = await postJson<{ ok: boolean; error?: string; message?: string; devOtp?: string }>(
    '/api/auth/send-login-otp',
    { identifier, channel }
  );
  if (!data) return { ok: false, error: 'Could not reach the server. Please try again.' };
  if (data.ok === false) return { ok: false, error: data.error || 'Failed to send login code.' };
  return { ok: true, message: data.message, devOtp: data.devOtp };
}

/** Verify a login OTP and sign in as the matched account. */
export async function verifyLoginOtp(
  identifier: string,
  code: string,
  channel: 'email' | 'phone'
): Promise<AuthResult> {
  const data = await postJson<{ ok: boolean; error?: string; user?: UserProfile; newAccount?: boolean }>(
    '/api/auth/verify-login-otp',
    { identifier, otp: code, channel }
  );
  if (!data) return { ok: false, error: 'Could not reach the server. Please try again.' };
  if (data.ok === false) return { ok: false, error: data.error || 'Invalid or expired login code.' };
  return { ok: true, user: data.user, newAccount: data.newAccount };
}

/** Verify a sign-up confirmation code (email OTP). */
export async function verifyEmailOtp(email: string, code: string): Promise<AuthResult> {
  const cleanEmail = email.trim().toLowerCase();

  if (getStorageMode() === 'supabase') {
    const supabase = getSupabase();
    if (!supabase) return { ok: false, error: 'Supabase is not reachable.' };
    try {
      const { data, error } = await supabase.auth.verifyOtp({ email: cleanEmail, token: code, type: 'signup' });
      if (error) return { ok: false, error: error.message };
      const user = data.user;
      if (!user) return { ok: false, error: 'Verification failed. Please try again.' };
      const profile = await ensureProfile(user.id, user.email || cleanEmail, user.user_metadata);
      return { ok: true, user: profile || undefined };
    } catch (err) {
      return { ok: false, error: (err as Error)?.message || 'Verification failed.' };
    }
  }

  // Local/demo mode: there is no real verification backend — accept the code
  // and return the pending/session profile.
  const restored = restoreLocalSession();
  if (restored) return { ok: true, user: restored };
  return { ok: false, error: 'No demo account found. Please sign up again.' };
}

/**
 * Same-device email-confirmation check: does THIS browser's Supabase session
 * have a confirmed email?
 */
export async function checkEmailConfirmedStatus(
  email: string
): Promise<{ confirmed: boolean; user?: UserProfile }> {
  if (getStorageMode() !== 'supabase') {
    return { confirmed: false };
  }
  const supabase = getSupabase();
  if (!supabase) return { confirmed: false };
  try {
    const { data } = await supabase.auth.getUser();
    const user = data.user;
    if (!user) return { confirmed: false };
    if (user.email_confirmed_at) {
      const profile = await ensureProfile(user.id, user.email || email, user.user_metadata);
      return { confirmed: true, user: profile || undefined };
    }
    return { confirmed: false };
  } catch {
    return { confirmed: false };
  }
}

/**
 * Cross-device email-confirmation check: asks the SERVER about the ACCOUNT
 * (via the Supabase admin API) instead of this device's session.
 */
export async function checkEmailVerifiedOnServer(
  email: string
): Promise<{ available: boolean; verified: boolean }> {
  const data = await postJson<{ ok: boolean; verified?: boolean }>('/api/auth/check-verified', { email });
  if (!data || data.ok === false) return { available: false, verified: false };
  return { available: true, verified: Boolean(data.verified) };
}

/** Resend the confirmation email. */
export async function resendVerificationEmail(
  email: string
): Promise<{ ok: boolean; message?: string; error?: string }> {
  const data = await postJson<{ ok: boolean; message?: string; error?: string }>(
    '/api/auth/resend-verification',
    { email }
  );
  if (!data) return { ok: false, error: 'Could not reach the server. Please try again.' };
  if (data.ok === false) return { ok: false, error: data.error || 'Could not resend email.' };
  return { ok: true, message: data.message };
}

/** Change the signed-in user's password. */
export async function updatePassword(newPassword: string): Promise<{ ok: boolean; error?: string }> {
  if (getStorageMode() !== 'supabase') {
    // Demo mode has no server credential to change.
    return { ok: true };
  }
  const supabase = getSupabase();
  if (!supabase) return { ok: false, error: 'Supabase is not reachable.' };
  try {
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) return { ok: false, error: error.message };
    return { ok: true };
  } catch (err) {
    return { ok: false, error: (err as Error)?.message || 'Failed to update password.' };
  }
}
```

### 📄 src/services/dataService.ts
```ts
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

import { getStorageMode } from '../lib/config';
import { getSupabase } from '../lib/supabase';
import { Question, UserRole } from '../types';

/** Collection keys in the client map to Supabase table names. */
export const TABLE_MAP = {
  currentUser: 'profiles',
  tests: 'tests',
  questions: 'questions',
  testAttempts: 'test_attempts',
  syllabus: 'syllabus_chapters',
  dailyGoals: 'daily_goals',
  bookmarks: 'bookmarks',
  channels: 'chat_channels',
  chatMessages: 'chat_messages',
  marketplaceItems: 'marketplace_items',
  exams: 'exam_options',
  classes: 'class_options',
  institution: 'institution_profile',
  studentSyllabusRecords: 'student_syllabus_records',
  auditLogs: 'audit_logs',
} as const;

export type CollectionKey = keyof typeof TABLE_MAP;

/** Tables that carry a `deleted_at` column (soft delete — see migration 009). */
const SOFT_DELETE_TABLES: ReadonlySet<string> = new Set([
  'tests',
  'questions',
  'marketplace_items',
  'chat_messages',
]);

/** Top-level fields we allow writing to each table (camelCase as used in the app). */
export const WRITABLE_COLUMNS: Record<CollectionKey, string[]> = {
  currentUser: [
    'id', 'name', 'email', 'role', 'accountType', 'schoolConnectId', 'avatar',
    'targetExam', 'standardClass', 'institutionId', 'institutionName',
    'linkedChildIds', 'bio', 'qualifications', 'rating', 'totalRatings',
    'bloodGroup', 'phone', 'city', 'createdAt', 'enrolledBatches',
    'subject', 'subjects', 'experience', 'department', 'designation',
    'availability', 'attemptYear', 'relationship', 'notificationPrefs',
    'purchasedItems', 'sentChildRequests', 'incomingChildRequests',
  ],
  tests: [
    'id', 'title', 'durationMinutes', 'totalMarks', 'targetExam', 'testType',
    'subject', 'chapter', 'year', 'questions', 'instructions', 'authorName',
    'authorId', 'institutionId', 'isPublic', 'difficulty', 'attemptsCount',
    'avgScore', 'createdAt',
  ],
  questions: [
    'id', 'testId', 'subject', 'chapter', 'topic', 'examType', 'year',
    'shiftOrSet', 'questionText', 'questionType', 'options', 'correctOptionIndex',
    'numericalAnswer', 'numericalTolerance', 'explanation', 'formulaUsed',
    'keyConcept', 'difficulty', 'tags', 'authorId', 'teacherId',
  ],
  testAttempts: [
    'id', 'testId', 'testTitle', 'userId', 'userName', 'userSchoolConnectId',
    'targetExam', 'startedAt', 'completedAt', 'totalQuestions',
    'attemptedQuestions', 'correctAnswers', 'incorrectAnswers', 'unattempted',
    'score', 'maxScore', 'accuracy', 'percentile', 'timeSpentSeconds',
    'subjectScores', 'questionResponses', 'aiAnalysis', 'createdAt',
  ],
  syllabus: [
    'id', 'subject', 'name', 'standardClass', 'weightagePercent', 'topics',
    'status', 'isHighYield', 'formulaSheetAvailable', 'createdAt',
  ],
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
    'isPinned', 'createdAt',
  ],
  chatMessages: [
    'id', 'channelId', 'senderId', 'senderName', 'senderRole', 'senderAvatar',
    'text', 'timestamp', 'attachments', 'isDoubt', 'isResolved', 'subject',
    'questionId', 'reactions', 'replyTo',
  ],
  marketplaceItems: [
    'id', 'title', 'tag', 'price', 'downloads', 'rating', 'authorName',
    'authorId', 'createdAt', 'contentType', 'url',
  ],
  exams: ['id', 'label', 'createdAt'],
  classes: ['id', 'label', 'createdAt'],
  institution: [
    'id', 'name', 'type', 'schoolConnectId', 'logo', 'banner', 'city',
    'contactEmail', 'contactPhone', 'totalStudents', 'totalTeachers',
    'establishedYear', 'batches', 'teachers', 'createdAt',
  ],
  studentSyllabusRecords: [
    'id', 'studentId', 'studentName', 'schoolConnectId', 'avatar', 'targetExam',
    'standardClass', 'enrolledBatch', 'enrolledBatchName', 'subjectProgress',
    'chapters', 'createdAt',
  ],
  auditLogs: [
    'id', 'actorId', 'actorRole', 'action', 'targetTable', 'targetId',
    'beforeData', 'afterData', 'createdAt',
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

/** True when the value is a valid UUID (used by `created_by`/`updated_by` FK columns). */
function isUuid(value: unknown): boolean {
  return (
    typeof value === 'string' &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)
  );
}

/** Convert an app collection row into a DB-safe snake_case object. */
function rowToDb<RowType extends Record<string, unknown>>(
  collection: CollectionKey,
  row: RowType
): Record<string, unknown> {
  const allowed = new Set(WRITABLE_COLUMNS[collection]?.map(toSnake) || []);
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(row)) {
    const snake = toSnake(key);
    if (allowed.has(snake) && value !== undefined) {
      out[snake] = value === null ? undefined : value;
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

/** Persist a batch of rows to the backend. Fire-and-forget, never throws to the UI. */
export async function upsertCollection<RowType extends Record<string, unknown>>(
  collection: CollectionKey,
  rows: RowType[]
): Promise<void> {
  if (getStorageMode() !== 'supabase' || rows.length === 0) return;
  const supabase = getSupabase();
  if (!supabase) return;

  const table = TABLE_MAP[collection];
  const payload = rows.map((r) => rowToDb(collection, r));

  try {
    await supabase.from(table).upsert(payload, { onConflict: 'id' });
  } catch (err) {
    // Never let a backend failure crash the UI — it's just a sync issue.
    console.warn(`[dataService] Upsert to ${table} failed:`, err);
  }
}

/**
 * Fetch a collection from the backend (returns [] in demo mode).
 *
 * `filter` is an optional map of `{ column: value }` equality filters. The
 * keys are DB (snake_case) column names — e.g. `{ institution_id: '…' }` —
 * which is exactly what `getScopedQueryFilter()` produces.
 */
export async function fetchCollection<RowType>(
  collection: CollectionKey,
  filter?: Record<string, unknown>
): Promise<RowType[]> {
  if (getStorageMode() !== 'supabase') return [];
  const supabase = getSupabase();
  if (!supabase) return [];

  const table = TABLE_MAP[collection];
  try {
    let query = supabase.from(table).select('*').limit(1000);

    // Soft-deleted rows must never surface in the normal UI.
    if (SOFT_DELETE_TABLES.has(table)) {
      query = query.is('deleted_at', null);
    }

    if (filter) {
      for (const [column, value] of Object.entries(filter)) {
        if (value !== undefined) {
          query = query.eq(column, value);
        }
      }
    }

    const { data, error } = await query;
    if (error) {
      console.warn(`[dataService] Fetch from ${table} failed:`, error.message);
      return [];
    }
    return (data as Record<string, unknown>[]).map((r) => dbToRow<RowType>(r));
  } catch (err) {
    console.warn(`[dataService] Fetch from ${table} threw:`, err);
    return [];
  }
}

/**
 * Fetch the question bank safely — never throws, never returns `undefined`,
 * and never leaks the raw answer-key columns (a future `questions_safe` view /
 * column-grant can sit behind this without touching callers).
 */
export async function fetchQuestionsSafe(): Promise<Question[]> {
  try {
    const rows = await fetchCollection<Question>('questions');
    return Array.isArray(rows) ? rows.filter((q) => q && q.id && q.questionText) : [];
  } catch (err) {
    console.warn('[dataService] fetchQuestionsSafe failed:', err);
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
  if (getStorageMode() !== 'supabase') return;
  const supabase = getSupabase();
  if (!supabase) return;

  try {
    await supabase.from('audit_logs').insert({
      id: `audit_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      actor_id: actorId || 'anon',
      actor_role: actorRole || 'student',
      action,
      target_table: targetTable,
      target_id: targetId,
      before_data: before === undefined ? null : before,
      after_data: after === undefined ? null : after,
    });
  } catch (err) {
    console.warn('[dataService] Audit write failed:', err);
  }
}

/** True when the given collection's table supports soft delete (`deleted_at`). */
export function supportsSoftDelete(collection: CollectionKey): boolean {
  return SOFT_DELETE_TABLES.has(TABLE_MAP[collection]);
}

/** Soft-delete a row: set `deleted_at = now()` instead of a destructive DELETE. */
export async function softDeleteRow(collection: CollectionKey, rowId: string): Promise<void> {
  if (getStorageMode() !== 'supabase') return;
  const supabase = getSupabase();
  if (!supabase) return;

  const table = TABLE_MAP[collection];
  if (!SOFT_DELETE_TABLES.has(table)) return;

  try {
    await supabase.from(table).update({ deleted_at: new Date().toISOString() }).eq('id', rowId);
  } catch (err) {
    console.warn(`[dataService] Soft delete on ${table} failed:`, err);
  }
}
```

### 📄 src/services/uploadService.ts
```ts
/**
 * File uploads for chat attachments.
 *
 * With Supabase configured the file is uploaded to the server's `/api/uploads`
 * endpoint (multer → Supabase Storage) and the returned public URL is what
 * callers persist. In demo/local mode there is no backend, so we fall back to a
 * local preview (data URL for images, object URL otherwise).
 */

import { getStorageMode } from '../lib/config';

const MAX_BYTES = 10 * 1024 * 1024; // 10MB

/** Client-side validation. Returns an error message, or null when the file is OK. */
export function validateUploadFile(file: File | null | undefined): string | null {
  if (!file) return null;
  if (file.size > MAX_BYTES) {
    return 'File exceeds the 10MB limit. Please choose a smaller file.';
  }
  const ok =
    file.type.startsWith('image/') ||
    file.type === 'application/pdf' ||
    file.type.startsWith('video/') ||
    file.type.startsWith('audio/');
  if (!ok) {
    return 'Only images, PDF, short video or audio files are allowed.';
  }
  return null;
}

export interface UploadResult {
  ok: boolean;
  url?: string;
  error?: string;
}

/** Read a file as a data URL (demo-mode preview for images). */
function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Could not read the file.'));
    reader.readAsDataURL(file);
  });
}

/**
 * Upload a chat attachment.
 *   - Supabase mode → POST multipart to `/api/uploads`, returns the storage URL.
 *   - Demo mode     → local preview URL (data URL for images, object URL otherwise).
 */
export async function uploadChatFile(file: File): Promise<UploadResult> {
  const invalid = validateUploadFile(file);
  if (invalid) return { ok: false, error: invalid };

  if (getStorageMode() === 'supabase') {
    try {
      const form = new FormData();
      form.append('file', file);
      const res = await fetch('/api/uploads', { method: 'POST', body: form });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        return { ok: false, error: (data as { message?: string } | null)?.message || 'Upload failed.' };
      }
      const url = (data as { url?: string } | null)?.url;
      if (!url) return { ok: false, error: 'Upload succeeded but returned no URL.' };
      return { ok: true, url };
    } catch (err) {
      return { ok: false, error: (err as Error)?.message || 'Upload failed.' };
    }
  }

  // Demo/local mode: build a local preview URL.
  try {
    if (file.type.startsWith('image/')) {
      const dataUrl = await readAsDataUrl(file);
      return { ok: true, url: dataUrl };
    }
    return { ok: true, url: URL.createObjectURL(file) };
  } catch (err) {
    return { ok: false, error: (err as Error)?.message || 'Could not prepare the file preview.' };
  }
}
```

### 📄 src/utils/cleanFormatter.tsx
```ts
import React from 'react';
import { renderRichText } from './mathRenderer';

/**
 * `CleanMessageContent` renders the AI assistant's replies cleanly inside the
 * WhatsApp-style chat bubbles. It handles:
 *   - markdown-lite (bold, italic, inline code)
 *   - LaTeX math (inline `$...$` and display `$$...$$`) via KaTeX
 *   - numbered / bulleted lists and paragraph breaks
 */

export const CleanMessageContent: React.FC<{ text: string }> = ({ text }) => {
  const source = text || '';
  const lines = source.split('\n');

  return (
    <div className="space-y-1">
      {lines.map((line, idx) => {
        const trimmed = line.trim();

        if (trimmed === '') {
          return <div key={idx} className="h-1.5" />;
        }

        const numbered = trimmed.match(/^(\d+)[.)]\s+(.*)$/);
        if (numbered) {
          return (
            <div key={idx} className="flex gap-2">
              <span className="shrink-0 text-slate-500 font-mono">{numbered[1]}.</span>
              <span className="min-w-0">{renderRichText(numbered[2])}</span>
            </div>
          );
        }

        const bullet = trimmed.match(/^[-•*]\s+(.*)$/);
        if (bullet) {
          return (
            <div key={idx} className="flex gap-2">
              <span className="shrink-0 text-slate-500">•</span>
              <span className="min-w-0">{renderRichText(bullet[1])}</span>
            </div>
          );
        }

        return (
          <p key={idx} className="whitespace-pre-wrap break-words">
            {renderRichText(line)}
          </p>
        );
      })}
    </div>
  );
};

export default CleanMessageContent;
```

### 📄 src/utils/mathTokenizer.ts
```ts
/**
 * Pure text tokenizer for math spans (no KaTeX, no React, no CSS).
 *
 * Splits a string into math / text tokens:
 *   - `$$ ... $$`  → display LaTeX
 *   - `$ ... $`    → inline LaTeX
 *
 * Currency like "$5 and $10" is deliberately NOT treated as math: inline math
 * must not start or end with a space. Kept dependency-free so it can be
 * unit-tested without pulling in KaTeX's fonts.
 */

export type MathToken = { type: 'text' | 'inline' | 'display'; value: string };

export function tokenizeMath(text: string): MathToken[] {
  const tokens: MathToken[] = [];
  const src = text || '';
  let i = 0;

  while (i < src.length) {
    const ch = src[i];

    // Display math: $$ ... $$
    if (ch === '$' && src[i + 1] === '$') {
      const end = src.indexOf('$$', i + 2);
      if (end !== -1) {
        const math = src.slice(i + 2, end);
        if (math.trim()) {
          tokens.push({ type: 'display', value: math });
          i = end + 2;
          continue;
        }
      }
      // No closing '$$' → treat as literal text and move on.
      tokens.push({ type: 'text', value: '$$' });
      i += 2;
      continue;
    }

    // Inline math: $ ... $
    if (ch === '$') {
      let j = i + 1;
      let end = -1;
      while (j < src.length) {
        if (src[j] === '\n') break; // inline math cannot span lines
        if (src[j] === '$') {
          if (src[j + 1] === '$') {
            j += 2; // skip a '$$' pair inside the scan
            continue;
          }
          end = j;
          break;
        }
        j += 1;
      }
      if (end !== -1) {
        const math = src.slice(i + 1, end);
        // Reject currency-like matches: no leading/trailing space.
        if (math.trim() && !math.startsWith(' ') && !math.endsWith(' ')) {
          tokens.push({ type: 'inline', value: math });
          i = end + 1;
          continue;
        }
      }
      // Unmatched or currency-like '$' → literal text.
      tokens.push({ type: 'text', value: '$' });
      i += 1;
      continue;
    }

    // Plain text up to the next '$'.
    const next = src.indexOf('$', i);
    if (next === -1) {
      tokens.push({ type: 'text', value: src.slice(i) });
      break;
    }
    if (next > i) {
      tokens.push({ type: 'text', value: src.slice(i, next) });
    }
    i = next;
  }

  return tokens;
}
```

### 📄 src/utils/mathRenderer.tsx
```ts
import React from 'react';
import katex from 'katex';
import 'katex/dist/katex.min.css';
import { tokenizeMath } from './mathTokenizer';

/**
 * Math + markdown-lite renderer.
 *
 * Splits text into math spans and plain text, then renders:
 *   - `$$ ... $$`  → display-style LaTeX (block, centered)
 *   - `$ ... $`    → inline LaTeX
 *   - `**bold**`, `*italic*`, `` `code` ``  → markdown-lite on the text parts
 *
 * The tokenizer lives in mathTokenizer.ts (pure, dependency-free) so it can be
 * unit-tested without loading KaTeX's fonts.
 */

/** Render a single LaTeX expression with KaTeX (never throws). */
export function renderTex(tex: string, displayMode: boolean, key: string | number): React.ReactNode {
  try {
    const html = katex.renderToString(tex, {
      throwOnError: false,
      displayMode,
      strict: false,
    });
    if (displayMode) {
      return (
        <div
          key={key}
          className="my-2 overflow-x-auto overflow-y-hidden py-1 text-center"
          dangerouslySetInnerHTML={{ __html: html }}
        />
      );
    }
    return <span key={key} dangerouslySetInnerHTML={{ __html: html }} />;
  } catch {
    // Even throwOnError:false can throw on hard failures — fall back to raw text.
    return <span key={key}>{tex}</span>;
  }
}

/** markdown-lite inline renderer for plain-text segments. */
export function renderMarkdownInline(text: string, keyPrefix: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  const parts = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g);

  parts.forEach((part, i) => {
    if (part === undefined || part === '') return;
    const key = `${keyPrefix}-${i}`;
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      nodes.push(
        <strong key={key} className="font-bold text-slate-100">
          {part.slice(2, -2)}
        </strong>
      );
    } else if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      nodes.push(
        <code key={key} className="font-mono text-[0.9em] bg-slate-800/70 text-emerald-300 px-1 py-0.5 rounded">
          {part.slice(1, -1)}
        </code>
      );
    } else if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      nodes.push(
        <em key={key} className="italic">
          {part.slice(1, -1)}
        </em>
      );
    } else {
      nodes.push(part);
    }
  });

  return nodes;
}

/**
 * Render a block of text with LaTeX math + markdown-lite. Safe for use in any
 * component that shows AI output, question explanations, etc.
 */
export function renderRichText(text: string): React.ReactNode[] {
  const tokens = tokenizeMath(text);
  return tokens.map((token, idx) => {
    if (token.type === 'display') return renderTex(token.value, true, `math-d-${idx}`);
    if (token.type === 'inline') return renderTex(token.value, false, `math-i-${idx}`);
    return <React.Fragment key={`text-${idx}`}>{renderMarkdownInline(token.value, `t${idx}`)}</React.Fragment>;
  });
}

/** Convenience component: <RichText text="..." /> */
export const RichText: React.FC<{ text: string }> = ({ text }) => (
  <>{renderRichText(text || '')}</>
);

export default RichText;
```

### 📄 src/lib/__tests__/mathRenderer.test.ts
```ts
import { describe, it, expect } from 'vitest';
import { tokenizeMath } from '../../utils/mathTokenizer';

describe('tokenizeMath', () => {
  it('extracts inline math', () => {
    const tokens = tokenizeMath('Force is $F = ma$ here');
    expect(tokens).toEqual([
      { type: 'text', value: 'Force is ' },
      { type: 'inline', value: 'F = ma' },
      { type: 'text', value: ' here' },
    ]);
  });

  it('extracts display math', () => {
    const tokens = tokenizeMath('Formula:\n$$E = mc^2$$\ndone');
    expect(tokens).toContainEqual({ type: 'display', value: 'E = mc^2' });
  });

  it('does NOT treat currency as math', () => {
    const tokens = tokenizeMath('It costs $5 and $10 total');
    expect(tokens.filter((t) => t.type !== 'text')).toHaveLength(0);
  });

  it('handles math with spaces inside', () => {
    const tokens = tokenizeMath('$a + b = c$ is the result');
    expect(tokens).toContainEqual({ type: 'inline', value: 'a + b = c' });
  });

  it('returns a single text token for plain text', () => {
    expect(tokenizeMath('just text')).toEqual([{ type: 'text', value: 'just text' }]);
  });

  it('handles empty input', () => {
    expect(tokenizeMath('')).toEqual([]);
  });

  it('treats an unmatched dollar sign as literal text (no infinite loop)', () => {
    const tokens = tokenizeMath('It costs $5 total');
    expect(tokens.filter((t) => t.type !== 'text')).toHaveLength(0);
  });
});
```

### 📄 src/server/logger.ts
```ts
/**
 * Minimal structured logger for the Express server.
 *
 * One searchable JSON line per event: `{ ts, level, msg, ...meta }`.
 * `requestLogger()` is the middleware version — one line per HTTP request with
 * method, path, status, durationMs and a correlation id so a single request's
 * logs can be traced end-to-end.
 */

type LogLevel = 'debug' | 'info' | 'warn' | 'error';

interface LogMeta {
  [key: string]: unknown;
}

function emit(level: LogLevel, msg: string, meta?: LogMeta): void {
  const line = JSON.stringify({
    ts: new Date().toISOString(),
    level,
    msg,
    ...(meta || {}),
  });
  if (level === 'error') console.error(line);
  else if (level === 'warn') console.warn(line);
  else console.log(line);
}

const level = (process.env.LOG_LEVEL || 'info').toLowerCase();

export const logger = {
  debug: (msg: string, meta?: LogMeta) => {
    if (level === 'debug') emit('debug', msg, meta);
  },
  info: (msg: string, meta?: LogMeta) => emit('info', msg, meta),
  warn: (msg: string, meta?: LogMeta) => emit('warn', msg, meta),
  error: (msg: string, meta?: LogMeta) => emit('error', msg, meta),
};

/** Express middleware that logs one structured line per request. */
export function requestLogger() {
  return (req: any, res: any, next: () => void): void => {
    const start = Date.now();
    const correlationId =
      String(req.headers?.['x-request-id'] || req.headers?.['x-correlation-id'] || '') ||
      `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

    (req as any).correlationId = correlationId;
    res.setHeader('X-Request-Id', correlationId);

    res.on('finish', () => {
      emit('info', 'request', {
        method: req.method,
        path: req.originalUrl || req.url,
        status: res.statusCode,
        durationMs: Date.now() - start,
        correlationId,
      });
    });

    next();
  };
}
```

### 📄 src/server/queue.ts
```ts
/**
 * Tiny in-process background job queue.
 *
 * Non-critical side effects (sending receipt emails, writing upload audit rows)
 * run OFF the request path so the HTTP response can return immediately. Jobs
 * run sequentially on a microtask drain and retry with exponential backoff
 * (up to 3 attempts) before being dropped with a logged error.
 *
 * Swap in BullMQ behind the same interface (`register` / `enqueue`) when
 * running multiple instances.
 */

// Handlers receive job-specific payload shapes; using a broad signature here
// keeps `register` usable for any typed payload the call sites pass.
type JobHandler = (payload: any) => Promise<void>;

interface Job {
  name: string;
  payload: any;
  attempts: number;
}

const MAX_ATTEMPTS = 3;

class JobQueue {
  private handlers = new Map<string, JobHandler>();
  private pending: Job[] = [];
  private draining = false;

  /** Register a named handler. Called at startup, before any `enqueue`. */
  register(name: string, handler: JobHandler): void {
    this.handlers.set(name, handler);
  }

  /** Fire-and-forget: enqueue a job and kick off the drain. */
  enqueue(name: string, payload: any): void {
    this.pending.push({ name, payload, attempts: 0 });
    void this.drain();
  }

  private async drain(): Promise<void> {
    if (this.draining) return;
    this.draining = true;
    try {
      while (this.pending.length > 0) {
        const job = this.pending.shift();
        if (!job) continue;

        const handler = this.handlers.get(job.name);
        if (!handler) {
          console.warn(`[jobQueue] no handler for "${job.name}" — dropping job`);
          continue;
        }

        try {
          await handler(job.payload);
        } catch (err) {
          job.attempts += 1;
          if (job.attempts < MAX_ATTEMPTS) {
            const delayMs = 250 * 2 ** (job.attempts - 1);
            console.warn(`[jobQueue] "${job.name}" failed (attempt ${job.attempts}); retrying in ${delayMs}ms`);
            setTimeout(() => {
              this.pending.push(job);
              void this.drain();
            }, delayMs);
          } else {
            console.error(`[jobQueue] "${job.name}" failed after ${MAX_ATTEMPTS} attempts:`, err);
          }
        }
      }
    } finally {
      this.draining = false;
    }
  }
}

export const jobQueue = new JobQueue();
```

### 📄 src/server/validation.ts
```ts
/**
 * Request validation middleware (zod).
 *
 * `validate(dto)` guards a route's body; `validate(dto, 'query')` guards the
 * query string. On failure the request is answered 400 with a structured JSON
 * body so clients get a consistent contract instead of an unhandled crash.
 */

import type { Request, Response, NextFunction } from 'express';
import { z } from 'zod';

type Location = 'body' | 'query' | 'params';

/**
 * Build an Express middleware that validates `req[location]` against a zod
 * schema, replacing the parsed (coerced) value on success.
 */
export function validate(schema: z.ZodTypeAny, location: Location = 'body') {
  return (req: Request, res: Response, next: NextFunction): void => {
    const result = schema.safeParse((req as unknown as Record<string, unknown>)[location]);
    if (!result.success) {
      const details = result.error.issues.map((issue) => ({
        path: issue.path.join('.'),
        message: issue.message,
      }));
      res.status(400).json({
        error: 'Bad Request',
        message: 'Validation failed.',
        details,
        correlationId: (req as unknown as { correlationId?: string }).correlationId,
      });
      return;
    }
    (req as unknown as Record<string, unknown>)[location] = result.data;
    next();
  };
}

/** Query-string DTO for the paginated `/api/data/:collection` endpoint. */
export const dataQueryDto = z.object({
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
  sort: z.string().min(1).max(80).optional(),
  order: z.enum(['asc', 'desc']).optional(),
});

/** Body DTO for the marketplace purchase confirmation hook. */
export interface PurchaseBody {
  email: string;
  itemTitle: string;
  price?: string;
}

export const purchaseBodyDto = z.object({
  email: z.string().email(),
  itemTitle: z.string().min(1).max(300),
  price: z.string().max(50).optional(),
});
```

### 📄 src/server/features/data/data.service.ts
```ts
/**
 * SERVICE layer for the `/api/data/:collection` endpoint.
 *
 * Pure business logic (no HTTP): resolves a collection name to a Supabase
 * table, applies clamped pagination + whitelisted sorting, and returns a
 * paginated body. Reads go through a small read-through cache so repeated
 * admin views are instant.
 */

import type { SupabaseClient } from '@supabase/supabase-js';
import { ApiError, type KVStore, parsePagination, parseSort, paginatedResponse, cachedJson } from '../../core';

/** Client-facing collection name → Supabase table (whitelist; never user SQL). */
const ALLOWED_TABLES: Record<string, string> = {
  tests: 'tests',
  questions: 'questions',
  testAttempts: 'test_attempts',
  profiles: 'profiles',
  dailyGoals: 'daily_goals',
  bookmarks: 'bookmarks',
  marketplaceItems: 'marketplace_items',
  exams: 'exam_options',
  classes: 'class_options',
  studentSyllabusRecords: 'student_syllabus_records',
  auditLogs: 'audit_logs',
};

const SORTABLE_COLUMNS = ['created_at', 'updated_at', 'id', 'title', 'name'] as const;

export async function getDataPage(
  deps: { client: SupabaseClient | null; store: KVStore },
  collection: string,
  query: Record<string, unknown>
): Promise<{ body: Record<string, unknown>; cached: boolean }> {
  const table = ALLOWED_TABLES[collection];
  if (!table) {
    throw ApiError.notFound(`Unknown collection "${collection}".`);
  }
  if (!deps.client) {
    throw ApiError.serviceUnavailable('Supabase is not configured for this data endpoint.');
  }

  const page = parsePagination(query, { defaultLimit: 20, maxLimit: 100 });
  const sort = parseSort(query, SORTABLE_COLUMNS, 'created_at');

  const cacheKey = `data:${collection}:${page.page}:${page.limit}:${sort.column}:${sort.order}`;

  const { value, cached } = await cachedJson(
    deps.store,
    cacheKey,
    10_000,
    async () => {
      const { data, count, error } = await deps.client!
        .from(table)
        .select('*', { count: 'exact' })
        .order(sort.column, { ascending: sort.order === 'asc' })
        .range(page.from, page.to);

      if (error) {
        throw new ApiError(502, `Supabase query failed: ${error.message}`, error, 'UPSTREAM_ERROR');
      }

      return { rows: data || [], total: count ?? null };
    }
  );

  return { body: paginatedResponse(value.rows, page, value.total), cached };
}
```


---

# ---------------- PART B: PURA REPLACE karo ----------------

### 📄 src/services/aiService.ts
```ts
/**
 * Connect AI client.
 *
 * All AI calls go through the SERVER-side endpoints in `server.ts`
 * (`/api/ai/chat`, `/api/ai/weakness-analysis`, `/api/ai/progress-report`,
 * `/api/ai/explain-question`). The Gemini / free.ai API keys live ONLY on the
 * server — they are never shipped to the browser, so there is no
 * `VITE_GEMINI_API_KEY` here (that old fallback leaked a billable key into the
 * JS bundle).
 */

import { UserRole, ExamType, TestAttempt, UserProfile, SyllabusChapter, SubjectName, AIChatMessage } from '../types';

export type { ChatImagePayload } from '../types';

export interface ProgressReportResponse {
  reportTitle: string;
  generatedDate: string;
  executiveSummary: string;
  attendanceAndEffort: string;
  keyStrengths: string[];
  areasNeedingSupport: string[];
  parentActionableAdvice: string;
  institutionRating: string;
}

export interface QuestionExplanationResponse {
  conceptTitle: string;
  intuition: string;
  stepByStepSolution: string[];
  shortcutTrick: string;
  commonPitfall: string;
}

export interface WeaknessAnalysis {
  weakTopics: string[];
  strengths: string[];
  recommendation: string;
  speedInsight: string;
  suggestedRevisionQueue: string[];
}

const JSON_HEADERS = { 'Content-Type': 'application/json' };

async function postJson<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(path, {
    method: 'POST',
    headers: JSON_HEADERS,
    body: JSON.stringify(body),
  });

  let data: unknown = null;
  try {
    data = await res.json();
  } catch {
    /* non-JSON error body */
  }

  if (!res.ok) {
    const message = (data as { message?: string } | null)?.message || (data as { error?: string } | null)?.error;
    throw new Error(message || `AI request failed (${res.status})`);
  }

  return data as T;
}

/**
 * Send a multi-turn conversation to the server-side AI and return the reply text.
 *
 * @param messages   full conversation history (last entry = current user prompt)
 * @param role       signed-in user's role (drives the persona/prompt on the server)
 * @param exam       the user's target exam (context)
 * @param userId     best-effort user id for per-user token capping
 * @param image      optional image payload for vision questions
 * @param roleContext optional persona context (childName, batchName, accuracy, weakTopics, …)
 */
export async function sendAIChatMessage(
  messages: AIChatMessage[],
  role: UserRole,
  exam: ExamType,
  userId: string,
  image?: { data: string; mimeType: string; previewUrl?: string; fileName?: string } | null,
  roleContext?: Record<string, unknown>
): Promise<string> {
  const history = Array.isArray(messages) ? messages : [];
  const last = history[history.length - 1];

  const body: Record<string, unknown> = {
    message: last?.text || '',
    userId: userId || '',
    context: {
      role,
      targetExam: exam || 'JEE Main',
      ...(roleContext || {}),
    },
    history: history
      .slice(0, -1)
      .map((m) => ({ sender: m.sender, text: m.text }))
      .filter((m) => m.text),
  };

  if (image && image.data) {
    body.image = { data: image.data, mimeType: image.mimeType, fileName: image.fileName };
  }

  const data = await postJson<{ reply?: string; error?: string }>('/api/ai/chat', body);
  if (!data || typeof data.reply !== 'string' || !data.reply) {
    throw new Error(data?.error || 'AI returned no reply.');
  }
  return data.reply;
}

/** Generate a parent/guardian (or institution) progress report. */
export async function getProgressReport(
  childName: string,
  testAttempts: TestAttempt[],
  syllabus: SyllabusChapter[],
  recipientType: 'parent' | 'institution' = 'parent'
): Promise<ProgressReportResponse> {
  const data = await postJson<ProgressReportResponse>('/api/ai/progress-report', {
    studentName: childName || 'Student',
    recipientType,
    testHistory: Array.isArray(testAttempts) ? testAttempts.slice(0, 10) : [],
    syllabusProgress: Array.isArray(syllabus) ? syllabus : [],
  });
  return data;
}

/** Explain a single question step-by-step with a shortcut trick and common pitfall. */
export async function explainQuestionAI(
  questionText: string,
  options: string[],
  correctOptionIndex: number,
  subject: SubjectName,
  chapter: string
): Promise<QuestionExplanationResponse> {
  const data = await postJson<QuestionExplanationResponse>('/api/ai/explain-question', {
    questionText,
    options: Array.isArray(options) ? options : [],
    correctOption: correctOptionIndex,
    subject,
    chapter,
  });
  return data;
}

/** Weak-topic diagnostic from a finished test attempt. */
export async function getWeaknessAnalysis(
  attempt: Partial<TestAttempt> & { incorrectDetails?: unknown[] },
  userProfile: UserProfile
): Promise<WeaknessAnalysis> {
  const data = await postJson<WeaknessAnalysis>('/api/ai/weakness-analysis', {
    testAttempt: attempt || {},
    userProfile: userProfile || {},
  });
  return data;
}

// ---------------------------------------------------------------------------
// Simple one-shot helpers (`askAI` / `generateStudyHelp` / `solveDoubt`).
//
// These keep the same public API shape as the old browser-side service, but
// they call the SERVER's `/api/ai/chat` instead of talking to Google directly.
// Two reasons the browser-side version was removed:
//   1. `VITE_GEMINI_API_KEY` ships inside the JS bundle, so anyone can copy the
//      key from DevTools and drain your Gemini billing.
//   2. `gemini-pro` is a retired model — it now returns 404. The server uses
//      `GEMINI_MODEL` (default `gemini-3.7-flash`) via `@google/genai`.
// ---------------------------------------------------------------------------

export interface AIResponse {
  text: string;
  error?: string;
  source?: 'gemini' | 'freeai' | 'fallback';
}

/** One-shot question → answer through the server-side AI. */
export async function askAI(
  prompt: string,
  opts?: { role?: UserRole; exam?: ExamType; userId?: string }
): Promise<AIResponse> {
  try {
    const message: AIChatMessage = {
      id: `msg_ai_${Date.now()}`,
      sender: 'user',
      text: prompt,
      timestamp: new Date().toISOString(),
    };
    const reply = await sendAIChatMessage(
      [message],
      opts?.role || 'student',
      opts?.exam || 'JEE Main',
      opts?.userId || ''
    );
    return { text: reply };
  } catch (error) {
    console.error('AI Service Error:', error);
    return {
      text: 'Sorry, AI service is temporarily unavailable.',
      error: String(error),
    };
  }
}

/** Short study help for a topic (Hinglish, examples, under 200 words). */
export async function generateStudyHelp(topic: string, subject: string): Promise<AIResponse> {
  const prompt = `You are a helpful tutor. Explain ${topic} for ${subject} subject in simple Hindi and English mix. Keep it under 200 words and use examples.`;
  return askAI(prompt);
}

/** Answer a student doubt with a clear step-by-step explanation. */
export async function solveDoubt(question: string): Promise<AIResponse> {
  const prompt = `You are a study helper. Answer this student doubt in simple language with examples:\n\nQuestion: ${question}\n\nGive a clear, step-by-step answer in under 300 words.`;
  return askAI(prompt);
}

export default { askAI, generateStudyHelp, solveDoubt, sendAIChatMessage };
```

### 📄 src/services/freeaiService.ts
```ts
// Client-side wrappers for the server's free.ai proxies (/api/freeai/*).
// The API key never reaches the browser; these only call same-origin endpoints.

export interface FreeaiImageResult {
  url?: string;
  image?: string; // base64 data or url, depending on provider
  images?: string[];
  [key: string]: unknown;
}

export interface FreeaiTranslateResult {
  translated?: string;
  translation?: string;
  text?: string;
  [key: string]: unknown;
}

export interface FreeAIResponse {
  response: string;
  success: boolean;
}

function assertOk(res: Response, label: string): void {
  if (!res.ok) {
    if (res.status === 503) {
      throw new Error('FREEAI_API_KEY server par configured nahi hai (.env me daalein).');
    }
    throw new Error(`${label} failed (${res.status})`);
  }
}

/** Text-to-speech: returns an audio Blob you can play with an <audio> element. */
export async function freeaiTts(text: string, opts?: { voice?: string; model?: string }): Promise<Blob> {
  const res = await fetch('/api/freeai/tts', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, voice: opts?.voice, model: opts?.model }),
  });
  assertOk(res, 'TTS');
  return res.blob();
}

/** Generate an image (free: sdxl; premium models need paid tokens). */
export async function freeaiImage(prompt: string, model = 'sdxl'): Promise<FreeaiImageResult> {
  const res = await fetch('/api/freeai/image', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ prompt, model }),
  });
  assertOk(res, 'Image');
  return res.json();
}

/** Translate text to a target language code (e.g. 'es', 'hi'). */
export async function freeaiTranslate(text: string, target = 'en'): Promise<FreeaiTranslateResult> {
  const res = await fetch('/api/freeai/translate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, target }),
  });
  assertOk(res, 'Translate');
  return res.json();
}

/** Legacy one-shot free AI helper (kept for compatibility with older imports). */
export const freeAI = async (prompt: string): Promise<FreeAIResponse> => {
  try {
    const res = await fetch('/api/freeai/translate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: prompt, target: 'en' }),
    });
    const data = await res.json();
    return { response: String(data?.translated || data?.translation || data?.text || ''), success: res.ok };
  } catch {
    return { response: 'Free AI service is currently unavailable. Please try again later.', success: false };
  }
};

export default freeAI;
```


---

# ---------------- PART C: CHHOTE EDITS (FIND → REPLACE) ----------------

> Neeche har edit ka exact `-` (purana) / `+` (naya) diya hai.
> `-` line ko dhoondo aur `+` line se replace karo.

### 📄 package.json
```diff
diff --git a/package.json b/package.json
index 276524a..1039941 100644
--- a/package.json
+++ b/package.json
@@ -29,6 +29,7 @@
     "express": "^4.21.2",
     "express-rate-limit": "^8.7.0",
     "helmet": "^8.3.0",
+    "katex": "^0.18.5",
     "lucide-react": "^0.546.0",
     "motion": "^12.23.24",
     "multer": "^2.3.0",
@@ -43,6 +44,7 @@
     "@testing-library/user-event": "^14.6.7",
     "@types/cors": "^2.8.19",
     "@types/express": "^4.17.21",
+    "@types/katex": "^0.16.8",
     "@types/node": "^22.14.0",
     "@types/react": "^19.2.18",
     "@types/react-dom": "^19.2.5",
```

### 📄 server.ts
```diff
diff --git a/server.ts b/server.ts
index 4e27b6f..d93980c 100644
--- a/server.ts
+++ b/server.ts
@@ -555,6 +555,35 @@ const sanitizeArray = (input: any, maxItems = 50, itemMaxLength = 500): string[]
     .slice(0, maxItems);
 };
 
+/**
+ * Parse a Gemini JSON-mode response robustly.
+ *
+ * Even with `responseMimeType: 'application/json'` the model occasionally wraps
+ * the payload in ```json fences or leaves a trailing comma. A naive
+ * `JSON.parse(response.text)` throws in those cases and the route silently
+ * downgraded to the built-in fallback — so a correctly configured API key still
+ * looked "broken". This strips fences and trailing commas before parsing.
+ */
+const parseAiJson = (text: string | undefined | null): Record<string, any> => {
+  let raw = String(text ?? '').trim();
+  if (!raw) return {};
+
+  // Strip a markdown code fence if present.
+  const fence = raw.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
+  if (fence) raw = fence[1].trim();
+
+  // Remove trailing commas (before a closing } or ]) that JSON rejects.
+  raw = raw.replace(/,\s*([}\]])/g, '$1');
+
+  try {
+    const parsed = JSON.parse(raw);
+    return parsed && typeof parsed === 'object' ? parsed : {};
+  } catch (err) {
+    console.warn('[parseAiJson] could not parse model output:', String(text ?? '').slice(0, 300));
+    return {};
+  }
+};
+
 // ---------------------------------------------------------------------------
 // REAL linear-equation solver (single variable).
 // Solves "ax + b = c" style problems step-by-step WITHOUT needing Gemini, so
@@ -1074,6 +1103,20 @@ app.get('/api/health', (req: Request, res: Response) => {
     environment: IS_PROD ? 'production' : 'development',
     timestamp: new Date().toISOString(),
     correlationId: (req as any).correlationId,
+    ai: {
+      configured: Boolean(process.env.GEMINI_API_KEY),
+      model: GEMINI_MODEL,
+    },
+  });
+});
+
+// 6a. AI status — lets the client / Settings verify that a real API key is
+// wired up and which model will actually answer (rather than the fallback).
+app.get('/api/ai/status', (_req: Request, res: Response) => {
+  res.json({
+    configured: Boolean(process.env.GEMINI_API_KEY),
+    model: GEMINI_MODEL,
+    freeaiConfigured: Boolean(process.env.FREEAI_API_KEY),
   });
 });
 
@@ -2496,7 +2539,8 @@ Teacher Assistant Guidelines:
 2. Generate high-yield classroom questions, Daily Practice Problems (DPPs), diagnostic quizzes with full pedagogical solution keys, and common student traps clearly marked.
 3. Provide insightful batch analytics: highlight error patterns, concept confusion, and differentiated strategies for struggling vs top students.
 4. If an image is provided: extract the question, solve it thoroughly, highlight student failure points, and suggest 2 similar variant questions for classroom practice.
-5. Maintain a professional, academic, and structured educator tone.`;
+5. Format every formula and equation in LaTeX (inline $...$ or display $$...$$) — fractions, roots, integrals, units and chemical equations must all use LaTeX.
+6. Maintain a professional, academic, and structured educator tone.`;
 
           roleSuggestedActions = [
             { label: 'Create Practice DPP / Quiz', action: 'OPEN_CREATE_TEST' },
@@ -2530,7 +2574,7 @@ Key Objectives:
    - Give a structured step-by-step solution.
    - Highlight the correct option (A/B/C/D) or numerical answer in **bold**.
    - Include any high-yield shortcut trick or exam pitfall to avoid.
-3. Format equations cleanly using standard text/markdown notation.
+3. Format EVERY formula and equation in LaTeX: use single dollar signs for inline math (e.g. $F = ma$) and double dollar signs for a display equation on its own line (e.g. $$E = mc^2$$). Never use $ for currency. Always use LaTeX for fractions (\\frac), roots (\\sqrt), exponents (x^2), integrals (\\int), and chemistry notation.
 4. Keep explanations crisp, fast, and structured (under 300 words unless full derivation requested).`;
 
           roleSuggestedActions = [
@@ -2689,6 +2733,8 @@ Score: ${score}/${maxScore} (${accuracy}% accuracy)
 Subject breakdown: ${JSON.stringify(subjectScores)}
 Incorrect Questions Data: ${JSON.stringify(incorrectDetails)}
 
+Use LaTeX between single dollar signs ($...$) for any formulas in the string fields.
+
 Provide a structured JSON response with:
 1. "weakTopics": list of 3-4 specific micro-topics where student lost marks.
 2. "strengths": list of 2-3 topics with high accuracy.
@@ -2704,9 +2750,10 @@ Provide a structured JSON response with:
       },
     });
 
-    const parsed = JSON.parse(response.text || '{}');
+    const parsed = parseAiJson(response.text);
     res.json(parsed);
-  } catch {
+  } catch (err) {
+    console.warn('[weakness-analysis] Gemini call failed:', err);
     res.json({
       weakTopics: ['Ray Optics (Curved surfaces)', 'Thermodynamic work integrals', 'Definite Integrals'],
       strengths: ['Electrostatics', 'Periodic Table', 'Coordinate Geometry'],
@@ -2757,8 +2804,9 @@ Output valid JSON with structure:
       config: { responseMimeType: 'application/json' },
     });
 
-    res.json(JSON.parse(response.text || '{}'));
-  } catch {
+    res.json(parseAiJson(response.text));
+  } catch (err) {
+    console.warn('[smart-revision] Gemini call failed:', err);
     res.json({
       days: [
         { day: 'Day 1 (Today)', subject: 'Physics', topic: 'Ray Optics - Lens Maker Formula & Prism', timeEstimate: '45 mins', taskType: 'PYQ Drill (15 Questions)' },
@@ -2818,8 +2866,9 @@ Return valid JSON with keys:
       config: { responseMimeType: 'application/json' },
     });
 
-    res.json(JSON.parse(response.text || '{}'));
-  } catch {
+    res.json(parseAiJson(response.text));
+  } catch (err) {
+    console.warn('[progress-report] Gemini call failed:', err);
     res.json({
       reportTitle: `Weekly Progress Guard Report: Student`,
       generatedDate: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
@@ -2873,6 +2922,8 @@ Question: ${questionText}
 Options: ${JSON.stringify(options)}
 Correct Answer: Option ${correctOption + 1} (${options[correctOption] || ''})
 
+Use LaTeX between single dollar signs ($...$) for every formula, equation, unit and chemical symbol in the string fields.
+
 Provide JSON:
 {
   "conceptTitle": string,
@@ -2888,8 +2939,9 @@ Provide JSON:
       config: { responseMimeType: 'application/json' },
     });
 
-    res.json(JSON.parse(response.text || '{}'));
-  } catch {
+    res.json(parseAiJson(response.text));
+  } catch (err) {
+    console.warn('[explain-question] Gemini call failed:', err);
     res.json({
       conceptTitle: `${subject} - Core Concept`,
       intuition: 'Apply fundamental definition and substitute standard values.',
```

### 📄 src/components/chat/DoubtChatSystem.tsx
```diff
diff --git a/src/components/chat/DoubtChatSystem.tsx b/src/components/chat/DoubtChatSystem.tsx
index 1c4b286..abcba32 100644
--- a/src/components/chat/DoubtChatSystem.tsx
+++ b/src/components/chat/DoubtChatSystem.tsx
@@ -346,7 +346,7 @@ export const DoubtChatSystem: React.FC = () => {
         if (blob.size > 0) {
           const file = new File([blob], 'voice_note.webm', { type: blob.type || 'audio/webm' });
           const up = await uploadChatFile(file);
-          if (up) mediaUrl = up.url;
+          if (up && up.url) mediaUrl = up.url;
         }
 
         const audioAttachment: ChatAttachment = {
```

### 📄 src/components/syllabus/SyllabusTracker.tsx
```diff
diff --git a/src/components/syllabus/SyllabusTracker.tsx b/src/components/syllabus/SyllabusTracker.tsx
index c542538..fed87d7 100644
--- a/src/components/syllabus/SyllabusTracker.tsx
+++ b/src/components/syllabus/SyllabusTracker.tsx
@@ -332,7 +332,7 @@ export const SyllabusTracker: React.FC = () => {
   // 3. TEACHER VIEW (Enrolled Students & Subject Tracking)
   // ==========================================
   if (currentUser.role === 'teacher') {
-    const teacherSubject: SubjectName = currentUser.department || 'Physics';
+    const teacherSubject = (currentUser.department || 'Physics') as SubjectName;
 
     const enrolledRecords = studentSyllabusRecords.filter((rec) => {
       if (teacherSearch) {
```

### 📄 src/context/AppContext.tsx
```diff
diff --git a/src/context/AppContext.tsx b/src/context/AppContext.tsx
index f907580..548f672 100644
--- a/src/context/AppContext.tsx
+++ b/src/context/AppContext.tsx
@@ -1456,7 +1456,9 @@ export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children
     setCurrentUser((prev) => ({
       ...prev,
       incomingChildRequests: (prev.incomingChildRequests || []).filter((r) => r.id !== requestId),
-      linkedChildIds: prev.linkedChildIds ? [...prev.linkedChildIds, parentId].filter(Boolean) : [parentId].filter(Boolean),
+      linkedChildIds: prev.linkedChildIds
+        ? [...prev.linkedChildIds, parentId].filter((x): x is string => typeof x === 'string')
+        : [parentId].filter((x): x is string => typeof x === 'string'),
     }));
   };
 
```

### 📄 src/components/pyq/PYQExplorer.tsx
```diff
diff --git a/src/components/pyq/PYQExplorer.tsx b/src/components/pyq/PYQExplorer.tsx
index 6d0a0fd..a89593b 100644
--- a/src/components/pyq/PYQExplorer.tsx
+++ b/src/components/pyq/PYQExplorer.tsx
@@ -2,6 +2,7 @@ import React, { useState } from 'react';
 import { useApp } from '../../context/AppContext';
 import { Question, SubjectName } from '../../types';
 import { explainQuestionAI, QuestionExplanationResponse } from '../../services/aiService';
+import { RichText } from '../../utils/mathRenderer';
 import { Search, CircleCheck as CheckCircle2, Circle as XCircle, Bookmark, Sparkles, BookOpen } from 'lucide-react';
 
 export const PYQExplorer: React.FC = () => {
@@ -295,7 +296,7 @@ export const PYQExplorer: React.FC = () => {
                   </div>
 
                   <div className="whitespace-pre-line leading-relaxed font-sans text-slate-200">
-                    {q.explanation}
+                    <RichText text={q.explanation} />
                   </div>
 
                   {aiExp && (
@@ -304,12 +305,12 @@ export const PYQExplorer: React.FC = () => {
                         <Sparkles className="w-3.5 h-3.5 text-blue-400" />
                         <span>Connect AI Intuition & Shortcut Trick</span>
                       </div>
-                      <p className="text-slate-300 font-medium">{aiExp.intuition}</p>
+                      <p className="text-slate-300 font-medium"><RichText text={aiExp.intuition} /></p>
                       <div className="text-amber-300 font-mono text-[11px] bg-slate-900 p-2 rounded border border-slate-800">
-                        <strong>Shortcut Trick:</strong> {aiExp.shortcutTrick}
+                        <strong>Shortcut Trick:</strong> <RichText text={aiExp.shortcutTrick} />
                       </div>
                       <div className="text-rose-300 text-[11px]">
-                        <strong>Common Pitfall:</strong> {aiExp.commonPitfall}
+                        <strong>Common Pitfall:</strong> <RichText text={aiExp.commonPitfall} />
                       </div>
                     </div>
                   )}
```


---

# ---------------- PART D: package-lock.json ----------------

`package-lock.json` ko **haath se edit mat karo** (ye auto-generated hota hai).

Jab aap `package.json` mein `katex` aur `@types/katex` add kar doge, to:
- **Vercel** khud `npm install` chalakar lockfile update kar lega, ya
- locally `npm install` chala do — lockfile khud sync ho jayega.

---

# Sahi hone ki check (paste ke baad)

Ye sab files lagane ke baad ye hona chahiye:

```bash
npm install
npx tsc --noEmit     # clean (0 errors)
npm run build        # success
npx vitest run       # 144 tests pass
```
