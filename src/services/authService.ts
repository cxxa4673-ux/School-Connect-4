/**
 * @dev-text-gated-downstream
 * Google/Supabase/Firebase ke detailed fix steps, env-var naam aur /api endpoints — ye sab DEPLOYER ke liye hai, visitor ke liye nahi.
 *
 * Contract: is file ki koi bhi dev-facing string UI tak SIRF sanitizer se
 * pahunchti hai — `displayError()` / `userFacingMessage()` / `forViewer()`
 * (src/lib/userFacingError.ts). Dev gate band hone par (normal visitor) wo
 * helper dev hissa hata kar saaf copy, ya diye gaye fallback, ko render karta
 * hai. Yahan detailed string add karna theek hai; use bina sanitizer ke render
 * karna nahi — src/lib/__tests__/devTextHidden.test.tsx pakad lega.
 */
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
 *   - Passwords are NEVER stored in plaintext, in either mode. In Supabase mode
 *     the credential lives server-side and this file only ever sees a JWT. In
 *     demo mode the sign-up password is reduced to a salted digest in
 *     `localStorage['sc_demo_accounts']` so that logging out does not delete your
 *     account (see DEMO_ACCOUNTS_KEY). That registry is a convenience for a
 *     backend-less demo, not a security boundary — it is why demo mode can never
 *     be promoted to production.
 *   - "Remember me" controls WHERE the session lives: localStorage (survives a
 *     restart) vs sessionStorage (cleared when the tab closes).
 */

import { FORM_DRAFT_KEY_PREFIX } from '../constants/storageKeys';
import { logger } from '../lib/logger';
import type { Session, User } from '@supabase/supabase-js';
import { UserProfile, UserRole, ExamType, ChildLinkRequest, SubjectName, Institution, InstituteDesignation } from '../types';
import {
  getStorageMode,
  isFirebaseConfigured,
  isServerEmailAvailable,
  isSupabaseConfigured,
  getSupabaseUrl,
} from '../lib/config';
import { getSupabase, createEphemeralAuthClient } from '../lib/supabase';
import { validatePassword, type ScIdRole } from '../lib/validate';
import { makeSchoolConnectId } from '../lib/schoolConnectId';
import { uniqueLocalId } from '../lib/localId';
import { isInstituteDesignation } from '../lib/designations';
import { issueLocalCode, checkLocalCode } from '../lib/localOtp';
import { normalizePhoneE164 } from './phoneAuthService';
import {
  loadFirebaseAuth,
  getPersistedFirebaseUser,
  signOutOfFirebase,
  type FirebaseGoogleUser,
} from '../firebaseClient';
import { insertNewProfileWithIdRetry } from './dataService';
import { googleRedirectUriChecklist } from '../lib/oauthErrors';
import {
  getCachedGoogleLoginCheck,
  googleRouteAdvice,
  rememberedBrokenRoute,
  rememberBrokenGoogleRoute,
} from '../lib/googleLoginCheck';
import {
  nameFromUserMetadata,
  resolveProfileName,
  shouldReplaceStoredName,
} from '../lib/profileName';
import {
  absorbServerAuthPayload,
  clearStoredServerSession,
  ensureServerToken,
  mintServerSession,
  readStoredServerSession,
  recoverServerToken,
  revokeStoredServerSession,
  serverTokenIsValid,
} from '../lib/appSessionClient';
import { normalizeOtpDigits } from '../lib/otpNormalize';
import { exchangeMintedTokenHash } from './supabaseSessionExchange';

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

export function clearSession(): void {
  const candidateStorages = [
    typeof localStorage !== 'undefined' ? localStorage : null,
    typeof sessionStorage !== 'undefined' ? sessionStorage : null,
  ];
  for (const browserStore of candidateStorages) {
    if (!browserStore) continue;
    try {
      browserStore.removeItem(SESSION_KEY);
      // One-shot navigation requests can contain a student's searches or deck
      // names. Do not let a different account inherit them on a shared tab.
      if (typeof sessionStorage !== 'undefined' && browserStore === sessionStorage) {
        for (const key of [
          'sc_last_ai_deck', 'sc_pending_pyq_open', 'sc_pending_revision_open',
          'sc_pending_study_open', 'sc_pending_analytics_open', 'sc_ncert_subject_focus', 'sc_pending_parent_syllabus_child', 'sc_parent_active_child',
          'sc:libraryFocus', 'sc:libraryManageIntent', 'sc:referenceBooksFocus',
        ]) browserStore.removeItem(key);
      }
      for (const storageKey of Object.keys(browserStore)) {
        if (storageKey.startsWith(FORM_DRAFT_KEY_PREFIX)) {
          browserStore.removeItem(storageKey);
        }
      }
    } catch {
      // Storage inaccessible (sandboxed iframe / private mode)
    }
  }
  logger.debug('[auth] cleared browser session and transient form drafts');
  // The API credential belongs to the same login — dropping one without the
  // other left a signed-out browser still able to call protected endpoints.
  clearStoredServerSession();
}

// ---------------------------------------------------------------------------
// Server session (the API credential)
//
// Every protected endpoint needs a bearer token. Supabase mode gets one from
// supabase-js; every other login — a backend-less deployment, a Google/phone
// fallback, an OTP login whose Supabase exchange failed — gets one the SERVER
// signed for the identity it just verified. Keeping that in step with the app
// session is what stops a visibly signed-in user from being told their session
// is invalid the moment they press a button that talks to the API.
// ---------------------------------------------------------------------------

/** The non-secret slice of a profile the server is willing to keep. */
function sessionProfilePayload(profile: UserProfile): Record<string, unknown> {
  const p = profile as unknown as Record<string, unknown>;
  const keys = [
    'id', 'name', 'email', 'phone', 'role', 'accountType', 'schoolConnectId', 'avatar',
    'targetExam', 'enrolledExams', 'standardClass', 'subject', 'subjects', 'institutionId',
    'institutionName', 'linkedChildIds', 'purchasedItems', 'createdAt',
  ];
  const out: Record<string, unknown> = {};
  for (const k of keys) if (p[k] !== undefined && p[k] !== null) out[k] = p[k];
  return out;
}

/**
 * Make sure the API has a credential for this signed-in profile.
 *
 * Best effort and never fatal: with no server reachable the app still runs on
 * local data exactly as before. `credentials` (email + password) lets a
 * backend-less deployment register/verify the account properly; without them we
 * fall back to adopting the profile this device is already signed in as.
 */
export async function syncServerSession(
  profile: UserProfile | null | undefined,
  opts: { credentials?: { email: string; password: string }; kind?: 'signup' | 'signin' } = {}
): Promise<boolean> {
  if (!profile) return false;
  try {
    const slim = sessionProfilePayload(profile);
    const creds = opts.credentials;
    const result = creds
      ? await mintServerSession({
          [opts.kind === 'signup' ? 'signup' : 'signin']: {
            email: creds.email,
            password: creds.password,
            profile: slim,
          },
          profile: slim,
          remember: rememberMe,
        } as Parameters<typeof mintServerSession>[0])
      : await mintServerSession({ profile: slim, remember: rememberMe });
    return result.ok;
  } catch {
    return false;
  }
}

/** Store a session a login route already returned (Google / phone / OTP / dev). */
export function absorbLoginServerSession(payload: unknown, profile?: UserProfile | null): boolean {
  return absorbServerAuthPayload(payload, {
    remember: rememberMe,
    profile: profile ? sessionProfilePayload(profile) : null,
  });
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
  /**
   * The email is already registered (signup only). The UI uses this to route
   * the user straight to Sign In instead of the confirmation-code screen —
   * Supabase never sends a code for an already-confirmed account, so showing
   * the code screen would strand them waiting for mail that never arrives.
   */
  accountExists?: boolean;
  /** The server matched an EXISTING account (login OTP) rather than minting one. */
  newAccount?: boolean;
  /**
   * This email already has an UNCONFIRMED signup from this device with a
   * different name/role (signup only). The caller must route to the
   * confirmation-code screen (like needsConfirmation) WITHOUT overwriting the
   * first attempt's identity — one email makes one account.
   */
  alreadyPending?: boolean;
  /**
   * Human-readable success/info text (used with needsConfirmation /
   * alreadyPending). Kept separate from `error` so the UI can style guidance
   * as guidance instead of a failure.
   */
  message?: string;
  /**
   * The confirmation/sign-in code itself, so the UI can show a "demo inbox"
   * chip. Returned by the server ONLY outside production and only when no mail
   * provider is configured (see `shouldExposeDevOtp` server-side), so a real
   * deployment never sees this field.
   */
  devOtp?: string;
  /**
   * Sign-up only — which mailer carried the 6-digit confirmation code:
   *  • 'server'   — this deployment's own mailer (the reliable path),
   *  • 'supabase' — Supabase's mail service (the fallback),
   *  • 'none'     — nothing could be sent; see `otpMailError`.
   * The confirm screen uses it to say what to expect ("check your inbox" vs
   * "resend"), instead of leaving the visitor to guess.
   */
  otpMail?: 'server' | 'supabase' | 'none';
  /** Sign-up only — why no code mail went out (visitor-safe sentence). */
  otpMailError?: string;
}

export interface SignupPayload {
  name: string;
  email: string;
  password: string;
  role: UserRole;
  accountType: 'independent' | 'institution';
  targetExam?: ExamType | string;
  /**
   * Prep track as a LIST, so "no exam" (`[]`) survives the sign-up hop the same
   * way a chosen exam does. Without it, a school-only student was rebuilt from
   * the JEE Main default on hydration — the exact bug this field exists to end.
   */
  enrolledExams?: ExamType[];
  /** Student's class at sign-up (Class 6 … 12 / Dropper / Graduate) — drives NCERT / syllabus defaults. */
  standardClass?: string;
  institutionName?: string;
  /** Teacher: primary subject, qualifications, experience (same fields as onboarding). */
  subject?: SubjectName;
  qualifications?: string;
  experience?: string;
  /** Institution admin: their designation + the institution's basics. */
  designation?: string;
  /**
   * Institute-side role: 'admin' runs the campus, 'teacher' is a founder who
   * teaches there AND runs it. Only meaningful for an institute account.
   */
  instituteDesignation?: InstituteDesignation;
  city?: string;
  institutionType?: Institution['type'];
  establishedYear?: number;
}

/** Sign-up extras that ride along as Supabase user metadata (and the local profile). */
function signupMetadata(p: SignupPayload): Record<string, unknown> {
  const out: Record<string, unknown> = { name: p.name, role: p.role, accountType: p.accountType };
  const extras: Record<string, unknown> = {
    targetExam: p.targetExam,
    standardClass: p.standardClass,
    institutionName: p.institutionName,
    subject: p.subject,
    qualifications: p.qualifications,
    experience: p.experience,
    designation: p.designation,
    city: p.city,
    instituteDesignation: p.instituteDesignation,
  };
  for (const [k, v] of Object.entries(extras)) {
    if (typeof v === 'string' && v.trim()) out[k] = v.trim();
  }
  // Arrays (the prep track) are copied verbatim — INCLUDING `[]`, which is the
  // deliberate "only my school / class" answer and must not read as "unset".
  if (Array.isArray(p.enrolledExams)) out.enrolledExams = [...p.enrolledExams];
  return out;
}

/** Read the optional profile strings a sign-up parked in user metadata. */
export function metadataProfileExtras(userMetadata?: Record<string, unknown> | null): Partial<UserProfile> {
  const str = (...keys: string[]): string | undefined => {
    for (const k of keys) {
      const v = userMetadata?.[k];
      if (typeof v === 'string' && v.trim()) return v.trim();
    }
    return undefined;
  };
  const subject = str('subject');
  const instituteRole = str('instituteDesignation', 'institute_designation');
  // Prep track (see UserProfile.enrolledExams): `[]` is a real answer, so this
  // is read as an ARRAY and NOT filtered for emptiness — a school-only signup
  // must survive hydration instead of being rebuilt as a JEE aspirant.
  const rawExams = userMetadata?.enrolledExams ?? userMetadata?.enrolled_exams;
  const enrolledExams = Array.isArray(rawExams)
    ? ([...new Set(rawExams.filter((e): e is ExamType => typeof e === 'string' && !!e.trim()))] as ExamType[])
    : undefined;
  return {
    enrolledExams,
    standardClass: str('standardClass', 'standard_class'),
    institutionName: str('institutionName', 'institution_name'),
    subject: subject && ['Physics', 'Chemistry', 'Mathematics', 'Biology'].includes(subject) ? (subject as SubjectName) : undefined,
    qualifications: str('qualifications'),
    experience: str('experience'),
    designation: str('designation'),
    city: str('city'),
    // Only the SIX known designations are honoured — a hand-edited metadata
    // blob must not be able to invent a seventh, and a real one must never be
    // dropped: a 'director' read back as "no designation" silently demoted
    // them to a legacy principal on the next page load.
    instituteDesignation: isInstituteDesignation(instituteRole) ? instituteRole : undefined,
  };
}

/**
 * The four roles an account may actually have.
 *
 * `user_metadata` is CLIENT-WRITABLE (anyone can call
 * `supabase.auth.updateUser({ data: { role: … } })`), so it is untrusted input:
 * a value read out of it must be narrowed to this list before it can become a
 * `profiles.role`. Anything else — `'admin'`, an object, a 200-char string —
 * normalises to `null` and the caller falls back to a real role.
 */
export const APP_ROLES: readonly UserRole[] = ['student', 'parent', 'teacher', 'institution_admin'];

/** Narrow an untrusted value (auth metadata, cached JSON) to a real app role. */
export function normalizeUserRole(value: unknown): UserRole | null {
  if (typeof value !== 'string') return null;
  const clean = value.trim().toLowerCase().replace(/[\s-]+/g, '_');
  return (APP_ROLES as readonly string[]).includes(clean) ? (clean as UserRole) : null;
}

/** Narrow an untrusted account type to the two the app understands. */
export function normalizeAccountType(value: unknown): 'independent' | 'institution' {
  if (typeof value !== 'string') return 'independent';
  const clean = value.trim().toLowerCase();
  return clean === 'institution' ? 'institution' : 'independent';
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
function roleCode(role: UserRole): ScIdRole {
  return role === 'parent' ? 'PAR' : role === 'teacher' ? 'TCH' : role === 'institution_admin' ? 'INS' : 'STU';
}

// ---------------------------------------------------------------------------
// Demo-mode account registry
// ---------------------------------------------------------------------------
//
// Before this existed, `signin()` in demo mode could only ever match the session
// that was already in storage — so signing up, then signing out (or opening the
// app with a non-remembered session) left you with "No matching demo account.
// Create one first." and no way back in. Accounts created in demo mode are now
// remembered locally, with a salted digest instead of the password itself.
//
// This is deliberately NOT a real KDF: it is a browser-only demo, and anything
// an attacker can read from this origin's localStorage is already theirs. The
// rule that matters is the one the rest of this file follows — never write the
// raw password anywhere.
const DEMO_ACCOUNTS_KEY = 'sc_demo_accounts';

interface DemoAccountRecord {
  profile: UserProfile;
  salt: string;
  hash: string;
  algo: 'pbkdf2-100k' | 'sha256' | 'fnv1a-1000';
  updatedAt: string;
  /**
   * Email-confirmation gate. Accounts created before the gate existed (and
   * any record lacking the field) are treated as confirmed so nobody gets
   * locked out of an account they already use.
   */
  confirmed: boolean;
}

function readDemoAccounts(): Record<string, DemoAccountRecord> {
  try {
    const raw = localStorage.getItem(DEMO_ACCOUNTS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const out: Record<string, DemoAccountRecord> = {};
    for (const [key, value] of Object.entries(parsed as Record<string, unknown>)) {
      const rec = value as Partial<DemoAccountRecord> | null;
      if (rec && typeof rec.hash === 'string' && typeof rec.salt === 'string' && rec.profile) {
        out[key] = {
          profile: rec.profile as UserProfile,
          salt: rec.salt,
          hash: rec.hash,
          algo: rec.algo === 'pbkdf2-100k' ? 'pbkdf2-100k' : rec.algo === 'sha256' ? 'sha256' : 'fnv1a-1000',
          updatedAt: typeof rec.updatedAt === 'string' ? rec.updatedAt : '',
          confirmed: rec.confirmed !== false,
        };
      }
    }
    return out;
  } catch {
    return {};
  }
}

function writeDemoAccounts(accounts: Record<string, DemoAccountRecord>): boolean {
  try {
    localStorage.setItem(DEMO_ACCOUNTS_KEY, JSON.stringify(accounts));
    return true;
  } catch {
    // Private mode / quota. The profile still works for this session; the
    // account simply will not survive a sign-out, exactly as before.
    return false;
  }
}

/**
 * Local-mode only: find a registered profile by School-Connect ID (detached
 * copy). Used by parent↔child linking, which needs the OTHER profile's row.
 */
export function findLocalProfileBySchoolConnectId(scId: string): UserProfile | null {
  const clean = scId.trim().toUpperCase();
  if (!clean) return null;
  for (const rec of Object.values(readDemoAccounts())) {
    if (rec.profile?.schoolConnectId?.toUpperCase() === clean) return { ...rec.profile };
  }
  return null;
}

/** Local-mode only: find a registered profile by user id (detached copy). */
export function findLocalProfileById(id: string): UserProfile | null {
  if (!id) return null;
  for (const rec of Object.values(readDemoAccounts())) {
    if (rec.profile?.id === id) return { ...rec.profile };
  }
  return null;
}

/**
 * Local-mode only: every registered profile with a given role (detached
 * copies). Powers real teacher discovery for parents on-device — the
 * alternative was an empty directory with no way to find a teacher's ID.
 */
export function listLocalProfilesByRole(role: UserProfile['role']): UserProfile[] {
  try {
    return Object.values(readDemoAccounts())
      .map((rec) => rec.profile)
      .filter((p): p is UserProfile => !!p && p.role === role)
      .map((p) => ({ ...p }));
  } catch {
    return [];
  }
}

/** Local-mode only: merge a patch into a registered profile (matched by user
 * id) and persist it, so link requests/accepts and profile edits survive a
 * sign-out. Returns false when no record matched.
 */
export function patchLocalProfileById(id: string, patch: Partial<UserProfile>): boolean {
  if (!id) return false;
  const accounts = readDemoAccounts();
  for (const [key, rec] of Object.entries(accounts)) {
    if (rec.profile?.id === id) {
      accounts[key] = {
        ...rec,
        profile: { ...rec.profile, ...patch },
        updatedAt: new Date().toISOString(),
      };
      return writeDemoAccounts(accounts);
    }
  }
  return false;
}

function randomSalt(): string {
  const bytes = new Uint8Array(16);
  const c = (globalThis as { crypto?: Crypto }).crypto;
  if (c && typeof c.getRandomValues === 'function') c.getRandomValues(bytes);
  else for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

/** Two 32-bit FNV-1a lanes, iterated — the fallback when WebCrypto is absent (jsdom, older Safari). */
function fnv1aRounds(seed: string, rounds = 1000): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  let text = seed;
  for (let round = 0; round < rounds; round++) {
    for (let i = 0; i < text.length; i++) {
      h1 = (Math.imul(h1 ^ text.charCodeAt(i), 0x01000193)) >>> 0;
      h2 = (Math.imul(h2 + text.charCodeAt(i), 0x85ebca6b) ^ (h2 >>> 13)) >>> 0;
    }
    text = (h1 >>> 0).toString(16) + (h2 >>> 0).toString(16);
  }
  return (h1 >>> 0).toString(16).padStart(8, '0') + (h2 >>> 0).toString(16).padStart(8, '0');
}

// L8: local demo-mode credentials now use PBKDF2-HMAC-SHA256 (100k rounds, a
// real KDF) instead of a single salted SHA-256 / FNV pass. The old algos stay
// readable so existing accounts keep working, and upgrade transparently on the
// next successful sign-in (see findDemoAccount).
const PBKDF2_ITERATIONS = 100_000;

async function deriveDemoHash(algo: DemoAccountRecord['algo'], password: string, salt: string): Promise<string> {
  const subtle = (globalThis as { crypto?: Crypto }).crypto?.subtle;
  if (algo === 'pbkdf2-100k' && subtle?.importKey) {
    try {
      const key = await subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
      const bits = await subtle.deriveBits(
        { name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode(salt), iterations: PBKDF2_ITERATIONS },
        key,
        256
      );
      return Array.from(new Uint8Array(bits), (b) => b.toString(16).padStart(2, '0')).join('');
    } catch {
      /* fall through to the synchronous digest */
    }
  }
  if (algo === 'sha256') {
    const subtle = (globalThis as { crypto?: Crypto }).crypto?.subtle;
    if (subtle?.digest) {
      try {
        const data = new TextEncoder().encode(`${salt}:${password}`);
        const digest = await subtle.digest('SHA-256', data);
        return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
      } catch {
        /* fall through to the synchronous digest */
      }
    }
  }
  return fnv1aRounds(`${salt}:${password}`);
}

/** Remember (or re-hash on password change) a demo-mode account. */
async function saveDemoAccount(
  email: string,
  profile: UserProfile,
  password: string,
  existing?: DemoAccountRecord,
  confirmed?: boolean
): Promise<void> {
  const accounts = readDemoAccounts();
  const subtleAvailable = Boolean((globalThis as { crypto?: Crypto }).crypto?.subtle?.importKey);
  const algo: DemoAccountRecord['algo'] = existing?.algo ?? (subtleAvailable ? 'pbkdf2-100k' : 'fnv1a-1000');
  const salt = existing?.salt ?? randomSalt();
  accounts[email] = {
    profile,
    salt,
    hash: await deriveDemoHash(algo, password, salt),
    algo,
    updatedAt: new Date().toISOString(),
    confirmed: confirmed ?? existing?.confirmed ?? true,
  };
  writeDemoAccounts(accounts);
}

// ---------------------------------------------------------------------------
// Local-mode email confirmation
// ---------------------------------------------------------------------------
//
// Demo mode has no mailbox, but "account created → straight to the dashboard"
// taught users that confirmation is decorative. Local sign-up therefore mints
// a real 6-digit code exactly like Supabase's "Confirm email": no session is
// written until `verifyEmailOtp` accepts the code. The code is surfaced in the
// UI as a "demo inbox" chip (same convention as the server's devOtp for
// password resets) because there is genuinely no email to deliver it.
//
// The code store itself lives in src/lib/localOtp.ts, shared with the demo
// SMS fallback (phoneAuthService) and profile contact-linking below.

const confirmKey = (email: string) => `confirm:${email}`;

/** Mint (or re-mint) a 6-digit confirmation code for a local-mode account. */
function issueLocalConfirmationCode(email: string): string {
  return issueLocalCode(confirmKey(email));
}

/** Return the record whose stored digest matches `password`, else null. */
async function findDemoAccount(email: string, password: string): Promise<DemoAccountRecord | null> {
  const accounts = readDemoAccounts();
  const record = accounts[email];
  if (!record) return null;
  const candidate = await deriveDemoHash(record.algo, password, record.salt);
  // Not constant-time; in a browser-only demo there is no oracle to race.
  if (candidate !== record.hash) return null;
  // Transparent upgrade: a correct legacy digest is re-hashed with PBKDF2.
  if (record.algo !== 'pbkdf2-100k') {
    try {
      const subtle = (globalThis as { crypto?: Crypto }).crypto?.subtle;
      if (subtle?.importKey) {
        const upgraded = await deriveDemoHash('pbkdf2-100k', password, record.salt);
        accounts[email] = { ...record, algo: 'pbkdf2-100k', hash: upgraded, updatedAt: new Date().toISOString() };
        localStorage.setItem(DEMO_ACCOUNTS_KEY, JSON.stringify(accounts));
        return accounts[email];
      }
    } catch {
      // Keep the legacy record working — the upgrade is best-effort.
    }
  }
  return record;
}

/** Registry entry for a phone-created local account (no password). */
export function rememberLocalPhoneAccount(profile: UserProfile): void {
  const accounts = readDemoAccounts();
  const key = `phone:${(profile.phone || '').replace(/\D/g, '')}`;
  accounts[key] = {
    profile,
    salt: '',
    hash: '',
    algo: 'fnv1a-1000',
    updatedAt: new Date().toISOString(),
    confirmed: true,
  };
  writeDemoAccounts(accounts);
}

/** The demo-registry record for a phone number, if a local account owns it. */
export function findLocalPhoneAccount(phone: string): { key: string; profile: UserProfile } | null {
  const n = normalizePhoneE164(phone);
  const key = `phone:${(n.ok ? n.value : phone).replace(/\D/g, '')}`;
  const rec = readDemoAccounts()[key];
  return rec ? { key, profile: rec.profile } : null;
}

/**
 * Every School-Connect ID already used by a local account on this device.
 *
 * Local sign-ups mint an ID (`SC-STU-1234` from four random digits), and four
 * digits have only 9000 values: with a few dozen demo accounts two students end
 * up with the SAME id, and a parent typing it links whichever record is found
 * first. Callers that mint an id pass this set through `pickUnusedScId()` so a
 * new account never lands on a taken one.
 */
export function localSchoolConnectIds(): Set<string> {
  const ids = new Set<string>();
  for (const record of Object.values(readDemoAccounts())) {
    const id = String(record?.profile?.schoolConnectId || '').trim().toUpperCase();
    if (id) ids.add(id);
  }
  return ids;
}

/**
 * An `SC-STU-nnnn` id that is not in `taken`.
 *
 * Tries random four-digit codes (the format the product already prints), and
 * when the space is genuinely crowded widens to six digits before giving up on
 * the "short code" promise rather than handing back a duplicate.
 */
export function pickUnusedScId(taken: Set<string>, random: () => number = Math.random): string {
  for (let attempt = 0; attempt < 400; attempt += 1) {
    const code = String(Math.floor(1000 + random() * 9000));
    if (!taken.has(`SC-STU-${code}`)) return `SC-STU-${code}`;
  }
  for (let n = 100000; n <= 999999; n += 1) {
    if (!taken.has(`SC-STU-${n}`)) return `SC-STU-${n}`;
  }
  return `SC-STU-${Date.now().toString().slice(-8)}`;
}

/** Registry entry for a Google-created local account (no password). */
export function rememberLocalGoogleAccount(profile: UserProfile): void {
  const accounts = readDemoAccounts();
  const key = `google:${profile.id}`;
  accounts[key] = {
    profile,
    salt: '',
    hash: '',
    algo: 'fnv1a-1000',
    updatedAt: new Date().toISOString(),
    confirmed: true,
  };
  writeDemoAccounts(accounts);
}

/** The demo-registry record for a Google account, if one exists. */
export function findLocalGoogleAccount(uid: string): { key: string; profile: UserProfile } | null {
  const key = `google:${String(uid || '').trim()}`;
  const rec = readDemoAccounts()[key];
  return rec ? { key, profile: rec.profile } : null;
}

/** The email of the currently stored demo session, if any. */
function readSessionEmail(): string {
  const raw = readSession();
  if (!raw) return '';
  try {
    const session = JSON.parse(raw);
    return typeof session?.email === 'string' ? session.email.trim().toLowerCase() : '';
  } catch {
    return '';
  }
}

/** True when the demo registry already holds this email (used to reject duplicates). */
export function demoAccountExists(email: string): boolean {
  return Boolean(readDemoAccounts()[email.trim().toLowerCase()]);
}

/** Build a profile for a brand-new account. */
/**
 * F8: every signup used to get the SAME stock photo as their avatar — the
 * chat list then showed an identical face for every user. Seed a DiceBear
 * robot per identifier instead (same style the chat already uses), stable
 * across sessions for the same account.
 */
export function defaultAvatarFor(seed: string): string {
  const clean = seed.trim().toLowerCase() || 'schoolconnect';
  return `https://api.dicebear.com/7.x/bottts/svg?seed=${encodeURIComponent(clean)}`;
}

/** Build a profile for a brand-new account. */
function buildProfile(p: SignupPayload, id?: string): UserProfile {
  const schoolConnectId = makeSchoolConnectId(roleCode(p.role));
  const suffix = schoolConnectId.slice(-8);
  // A founder is an institute account that also TEACHES — so the teaching
  // fields (subject / qualifications / experience) belong on the profile even
  // though the role string stays 'institution_admin'.
  const isFounder = p.role === 'institution_admin' && p.instituteDesignation === 'teacher';
  const teaches = p.role === 'teacher' || isFounder;
  return {
    // `Date.now()` alone gave two accounts created in the same millisecond the
    // same id — and an id is the storage key for every bucket this app writes,
    // so the two sign-ups would share each other's attempts and chats.
    id: id || uniqueLocalId('user'),
    name: p.name.trim(),
    email: p.email.trim().toLowerCase(),
    role: p.role,
    accountType: p.accountType,
    instituteDesignation: p.role === 'institution_admin' ? p.instituteDesignation : undefined,
    schoolConnectId,
    avatar: defaultAvatarFor(p.email),
    targetExam: (p.targetExam || 'JEE Main') as ExamType,
    enrolledExams: Array.isArray(p.enrolledExams) ? [...p.enrolledExams] : undefined,
    standardClass: p.role === 'student' ? p.standardClass || undefined : undefined,
    subject: teaches ? p.subject : undefined,
    qualifications: teaches ? p.qualifications?.trim() || undefined : undefined,
    experience: teaches ? p.experience?.trim() || undefined : undefined,
    designation: p.role === 'institution_admin' ? p.designation?.trim() || undefined : undefined,
    city: p.city?.trim() || undefined,
    institutionName: p.institutionName,
    institutionId: p.accountType === 'institution' ? `SC-INS-${suffix}` : undefined,
    createdAt: new Date().toISOString(),
  };
}

/**
 * Map a Supabase `profiles` row (snake_case) to the app's UserProfile.
 *
 * Exported so the read path can be pinned by a test: a designation that the
 * server stored must survive the trip back into the app, or a director
 * silently becomes a legacy principal after a reload.
 */
export function mapProfileRow(p: Record<string, unknown>): UserProfile {
  return {
    id: String(p.id ?? ''),
    name: String(p.name ?? ''),
    email: String(p.email ?? ''),
    role: (p.role as UserRole) || 'student',
    accountType: (p.account_type as 'independent' | 'institution') || 'independent',
    // The founder flag. A row that predates the column (or carries anything
    // else) is a plain admin — the flag is opt-in, never inferred.
    // The same six-key rule as the metadata path: every real designation
    // survives the round trip, a junk value never becomes one.
    instituteDesignation: isInstituteDesignation(p.institute_designation)
      ? p.institute_designation
      : undefined,
    schoolConnectId: String(p.school_connect_id ?? ''),
    avatar: String(p.avatar ?? ''),
    targetExam: (p.target_exam as ExamType) || undefined,
    // NULL (never set) and '{}' (school-only) are different states — only a
    // real array becomes a list, so a legacy row keeps the targetExam fallback.
    enrolledExams: Array.isArray(p.enrolled_exams) ? (p.enrolled_exams as ExamType[]) : undefined,
    standardClass: p.standard_class ? String(p.standard_class) : undefined,
    institutionName: p.institution_name ? String(p.institution_name) : undefined,
    institutionId: p.institution_id ? String(p.institution_id) : undefined,
    linkedChildIds: Array.isArray(p.linked_child_ids) ? (p.linked_child_ids as string[]) : undefined,
    sentChildRequests: Array.isArray(p.sent_child_requests) ? (p.sent_child_requests as ChildLinkRequest[]) : undefined,
    sentInstitutionRequest: p.sent_institution_request as UserProfile['sentInstitutionRequest'],
    incomingInstitutionInvites: p.incoming_institution_invites as UserProfile['incomingInstitutionInvites'],
    incomingChildRequests: Array.isArray(p.incoming_child_requests) ? (p.incoming_child_requests as ChildLinkRequest[]) : undefined,
    purchasedItems: Array.isArray(p.purchased_items) ? (p.purchased_items as string[]) : undefined,
    bio: p.bio ? String(p.bio) : undefined,
    qualifications: p.qualifications ? String(p.qualifications) : undefined,
    rating: typeof p.rating === 'number' ? p.rating : undefined,
    totalRatings: typeof p.total_ratings === 'number' ? p.total_ratings : undefined,
    bloodGroup: p.blood_group ? String(p.blood_group) : undefined,
    phone: p.phone ? String(p.phone) : undefined,
    city: p.city ? String(p.city) : undefined,
    attemptYear: p.attempt_year ? String(p.attempt_year) : undefined,
    attemptStatus: p.attempt_status ? String(p.attempt_status) : undefined,
    createdAt: String(p.created_at ?? new Date().toISOString()),
    enrolledBatches: Array.isArray(p.enrolled_batches) ? (p.enrolled_batches as string[]) : undefined,
  };
}

/** Persist the typed sign-up name so a DIFFERENT device can repair the profile name. */
/** A signup attempt parked on THIS device while its email is unconfirmed. */
export interface PendingSignup {
  email: string;
  name: string;
  role?: UserRole;
  accountType?: 'independent' | 'institution';
  /**
   * The institute-side designation the visitor picked at sign-up. It is parked
   * with the rest of the identity so a cold start (the server lost the code
   * record) still stamps the account with the right designation instead of
   * dropping it.
   */
  instituteDesignation?: InstituteDesignation;
  /** Epoch ms when the attempt was parked (0 = written by an older build). */
  at?: number;
}

/**
 * How long a parked signup blocks a DIFFERENT identity for the same email.
 * Past this the attempt counts as abandoned and a fresh signup may replace it —
 * otherwise a user who never confirmed could never correct a typo'd name.
 */
const PENDING_IDENTITY_TTL_MS = 24 * 60 * 60 * 1000;

function writePendingSignup(
  email: string,
  name: string,
  role?: UserRole,
  accountType?: PendingSignup['accountType'],
  instituteDesignation?: InstituteDesignation
): void {
  try {
    const payload: PendingSignup = {
      email: email.trim().toLowerCase(),
      name: name.trim(),
      at: Date.now(),
    };
    if (role) payload.role = role;
    if (accountType) payload.accountType = accountType;
    if (instituteDesignation) payload.instituteDesignation = instituteDesignation;
    localStorage.setItem(PENDING_SIGNUP_KEY, JSON.stringify(payload));
  } catch {
    /* ignore */
  }
}

/** Read the pending sign-up payload written at sign-up on THIS device. */
function readPendingSignup(): PendingSignup | null {
  try {
    const raw = localStorage.getItem(PENDING_SIGNUP_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PendingSignup> | null;
    if (parsed && typeof parsed.email === 'string' && typeof parsed.name === 'string') {
      return {
        email: parsed.email,
        name: parsed.name,
        role: typeof parsed.role === 'string' ? (parsed.role as UserRole) : undefined,
        accountType: parsed.accountType === 'independent' || parsed.accountType === 'institution' ? parsed.accountType : undefined,
        instituteDesignation: isInstituteDesignation(parsed.instituteDesignation)
          ? parsed.instituteDesignation
          : undefined,
        at: typeof parsed.at === 'number' && Number.isFinite(parsed.at) ? parsed.at : 0,
      };
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * The parked signup for `email`, or null when there is none, it belongs to a
 * DIFFERENT email, or it is older than the identity TTL (abandoned).
 *
 * The email gate matters: `ensureProfile` used to apply the parked name to
 * WHATEVER account signed in next, so a parent-signup attempt for one address
 * could rename a student's account on another. A parked payload is evidence
 * about exactly one email address — never a global "latest typed name".
 */
export function readPendingSignupFor(email: string): PendingSignup | null {
  const clean = String(email || '').trim().toLowerCase();
  if (!clean) return null;
  const pending = readPendingSignup();
  if (!pending) return null;
  if (pending.email.trim().toLowerCase() !== clean) return null;
  const at = typeof pending.at === 'number' ? pending.at : 0;
  if (at > 0 && Date.now() - at > PENDING_IDENTITY_TTL_MS) return null;
  // Payloads written before `at` existed (at === 0): fresh enough to repair a
  // name, but never fresh enough to BLOCK a new signup (see signup()).
  return pending;
}

/**
 * True when a parked, still-fresh signup already claims `email` with a
 * different identity (name or role) than `payload`. Re-signing-up then would
 * build a MIXED account (first attempt's role + second attempt's name), which
 * is exactly the "role student raha, naam parent wala ho gaya" bug.
 */
function pendingIdentityConflict(email: string, payload: SignupPayload): PendingSignup | null {
  const pending = readPendingSignupFor(email);
  if (!pending || !pending.at) return null; // none, or a legacy payload that cannot block
  const sameName = pending.name.trim().toLowerCase() === payload.name.trim().toLowerCase();
  const sameRole = !pending.role || pending.role === payload.role;
  const sameAccountType = !pending.accountType || pending.accountType === payload.accountType;
  return sameName && sameRole && sameAccountType ? null : pending;
}

/** Guidance shown when one email is (re-)used for a second identity. */
function alreadyPendingMessage(): string {
  return (
    'This email already has a signup waiting for confirmation. One email makes one account — ' +
    'check your inbox for the confirmation code and finish that signup first ' +
    '(or just sign in if you already confirmed it on another device). ' +
    'A parent account needs its own email address, then link your child from the Parent Dashboard.'
  );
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
  // Single password policy shared with the form and the reset endpoint.
  const pwCheck = validatePassword(payload.password);
  if (!pwCheck.valid) {
    return { ok: false, error: pwCheck.message };
  }
  if (!payload.name.trim()) {
    return { ok: false, error: 'Please enter your full name.' };
  }

  if (getStorageMode() === 'supabase') {
    // One email = one account: a fresh parked signup with a DIFFERENT
    // name/role blocks this retry BEFORE any backend call. Proceeding would
    // park the new name over the old one while the server keeps the FIRST
    // attempt's role — the mixed account ("role student raha, naam parent
    // wala") this guard exists to prevent. (Local mode checks the record
    // itself below, where the registry — not the parked payload — is truth.)
    const conflict = pendingIdentityConflict(email, payload);
    if (conflict) {
      return { ok: true, needsConfirmation: true, alreadyPending: true, message: alreadyPendingMessage() };
    }
    const supabase = getSupabase();
    if (!supabase) return { ok: false, error: 'Supabase is not reachable.' };
    try {
      const { data, error } = await supabase.auth.signUp({
        email,
        password: payload.password,
        options: {
          // Exam / class / subject etc. ride along as metadata so the profile
          // row created after e-mail confirmation carries what was typed here.
          data: signupMetadata(payload),
          // The confirm link returns to THIS app's origin (preview or live
          // Vercel domain alike) instead of only the configured Site URL.
          emailRedirectTo: window.location.origin + '/',
        },
      });
      if (error) return { ok: false, error: error.message };
      if (!data.user) return { ok: false, error: 'Sign up failed. Please try again.' };

      // Already-registered email: Supabase deliberately hides account existence
      // (anti-enumeration) and answers with an obfuscated user that has NO
      // session and an EMPTY `identities` array. Without this check the caller
      // lands on the 6-digit confirm screen waiting for a code Supabase will
      // never send for an already-confirmed account.
      // (Product decision: surface "already exists" for better UX, accepting
      // that registered emails become probbable — the standard consumer-app
      // trade-off.)
      const identities = (data.user as unknown as { identities?: unknown }).identities;
      if (Array.isArray(identities) && identities.length === 0) {
        // The account is real and confirmed: a parked payload for this email
        // is either stale or from this very attempt — either way it must not
        // survive to "repair" (clobber) the existing account's name later.
        clearPendingSignup(email);
        return {
          ok: false,
          accountExists: true,
          error: 'An account with this email already exists. Sign in instead.',
        };
      }

      // Email confirmation is enabled → no session yet.
      if (!data.session) {
        // Park the typed identity ONLY now that this attempt is the live one
        // (no conflict above, no duplicate here), so a failed/duplicate
        // signup can never overwrite another attempt's name.
        writePendingSignup(email, payload.name, payload.role, payload.accountType, payload.instituteDesignation);
        // PERMANENT FIX for "Gmail par OTP hi nahi aata": also ask OUR server to
        // mail its own 6-digit code. Supabase's built-in mailer is rate-limited
        // and its default "Confirm signup" template has no `{{ .Token }}`, so
        // the mail either never arrives or carries no code to type. This is
        // best-effort on purpose — if the server cannot send, Supabase's own
        // confirmation mail (with its link) is still the fallback, so a mail
        // hiccup must never block a sign-up. The confirm screen shows what
        // happened via `otpMail` / `otpMailError`.
        const codeMail = await requestSignupCode(email, payload);
        return {
          ok: true,
          needsConfirmation: true,
          message: codeMail.ok ? codeMail.message : undefined,
          devOtp: codeMail.devOtp,
          otpMail: codeMail.ok ? codeMail.delivery ?? 'server' : 'none',
          otpMailError: codeMail.ok ? undefined : codeMail.error,
        };
      }

      const profile = buildProfile(payload, data.user.id);
      const saved = await insertNewProfileWithIdRetry(profile, roleCode(profile.role));
      // Keep the auth identity's metadata in step with the row just written.
      // If this profile is ever lost (or deleted from the dashboard), the next
      // hydration rebuilds it from `user_metadata` — which must therefore carry
      // the identity the user actually chose, not an older one from the same
      // address. Best-effort: the account is already usable.
      try {
        await supabase.auth.updateUser({ data: signupMetadata(payload) });
      } catch (err) {
        logger.warn('[authService] signup metadata refresh failed (best-effort):', err);
      }
      writeSession(JSON.stringify({ mode: 'supabase', userId: data.user.id, email }));
      // Immediate session (confirmation disabled): the account exists, so any
      // parked payload for it is consumed, not left to haunt a later flow.
      clearPendingSignup(email);
      return { ok: true, user: saved };
    } catch (err) {
      return { ok: false, error: (err as Error)?.message || 'Sign up failed.' };
    }
  }

  // --- Demo (local) mode ---
  // Confirmation is mandatory here too: the account is stored UNconfirmed and
  // NO session is written — the dashboard stays locked until verifyEmailOtp
  // accepts the 6-digit code, mirroring Supabase's "Confirm email" behaviour.
  const existing = readDemoAccounts()[email];
  if (existing && existing.confirmed) {
    clearPendingSignup(email);
    return { ok: false, accountExists: true, error: 'An account with this email already exists. Sign in instead.' };
  }
  if (existing && !existing.confirmed) {
    // Same rule as Supabase mode, enforced against the record itself: an
    // unconfirmed retry with a DIFFERENT name/role must not overwrite the
    // first attempt (that silently flipped names, roles, passwords and even
    // the user id). An identical retry re-mints the code, as before.
    const sameIdentity =
      existing.profile.name.trim().toLowerCase() === payload.name.trim().toLowerCase() &&
      existing.profile.role === payload.role &&
      existing.profile.accountType === payload.accountType;
    if (!sameIdentity) {
      return { ok: true, needsConfirmation: true, alreadyPending: true, message: alreadyPendingMessage() };
    }
  }
  // An unconfirmed account may re-sign-up with the SAME identity (same as
  // Supabase letting you retry): the record is refreshed and a fresh code is
  // minted.
  const profile = buildProfile(payload);
  await saveDemoAccount(email, profile, payload.password, existing, false);
  writePendingSignup(email, payload.name, payload.role, payload.accountType, payload.instituteDesignation);
  // Register the account on the server too, so the API knows this login exists
  // (and so the protected endpoints have a credential once the code is
  // redeemed). Best effort — an unreachable server must not block sign-up.
  await syncServerSession(profile, { credentials: { email, password: payload.password }, kind: 'signup' });
  const code = issueLocalConfirmationCode(email);
  return { ok: true, needsConfirmation: true, devOtp: code };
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
      // The profile hydrated (any pending-name repair already applied above),
      // so consume the parked payload — but ONLY on success. If hydration
      // failed (offline/RLS), the payload must survive for the retry.
      if (profile) clearPendingSignup(cleanEmail);
      // Authentication itself succeeded. Returning `{ok:true}` with NO user made
      // the form close as if login worked while AppContext had nothing to apply,
      // leaving the visitor on the seeded guest identity. Use a marked,
      // non-writeable auth shell until the private profile read can be retried.
      return {
        ok: true,
        user: profile || buildProfileHydrationFallback(data.user.id, data.user.email || cleanEmail, data.user.user_metadata),
      };
    } catch (err) {
      return { ok: false, error: (err as Error)?.message || 'Sign in failed.' };
    }
  }

  // --- Demo (local) mode: verify against the local registry, then the session ---
  // Unconfirmed accounts cannot sign in — the confirmation gate applies to the
  // password path too, exactly like Supabase's "Email not confirmed" error.
  const registryRecord = readDemoAccounts()[cleanEmail];
  if (registryRecord && !registryRecord.confirmed) {
    return {
      ok: false,
      needsConfirmation: true,
      error: 'This account is not confirmed yet. Enter the 6-digit code we sent to unlock it.',
    };
  }
  const record = await findDemoAccount(cleanEmail, password);
  if (record) {
    // Keep the persisted profile fresh (name/role edits survive a sign-out).
    const sessionRaw = readSession();
    if (sessionRaw) {
      try {
        const session = JSON.parse(sessionRaw);
        if (session?.mode === 'local' && session?.profile?.id === record.profile.id) {
          // NC1: NEVER blind-write the session profile over the registry. The
          // session is a login-time snapshot that in-app edits never refresh
          // (updateUserProfile writes memory + registry only), while the
          // registry holds newer cross-tab / cross-account state — an accepted
          // child link lives ONLY there. The old write-back silently destroyed
          // accepted links on any same-account re-sign-in (both sides ended up
          // with no record of the link). Merge with the registry winning, and
          // refresh the session to the merged profile so it stops being stale.
          const merged = { ...(session.profile as UserProfile), ...record.profile };
          await saveDemoAccount(cleanEmail, merged, password, record);
          writeSession(JSON.stringify({ ...session, profile: merged, email: cleanEmail }));
          await syncServerSession(merged, {
            credentials: { email: cleanEmail, password },
            kind: 'signin',
          });
          return { ok: true, user: merged };
        }
      } catch {
        /* fall through to the stored profile */
      }
    }
    writeSession(JSON.stringify({ mode: 'local', profile: record.profile, email: cleanEmail }));
    // The API credential for this login. Without it every protected button in a
    // backend-less deployment answered "Invalid or expired session token."
    await syncServerSession(record.profile, { credentials: { email: cleanEmail, password }, kind: 'signin' });
    return { ok: true, user: record.profile };
  }

  // A registered account must produce the right password. Without this guard the
  // session check below would accept ANY password for an email that merely
  // happens to be remembered in storage.
  if (demoAccountExists(cleanEmail)) {
    return { ok: false, error: 'Incorrect password for this account.' };
  }

  // Legacy demo accounts (created before the local registry existed) can still be
  // recovered from the session their own sign-up wrote.
  const raw = readSession();
  if (raw) {
    try {
      const session = JSON.parse(raw);
      // `origin: 'supabase-fallback'` markers are written by a Supabase-mode
      // sign-in the SERVER verified (Google / phone / email OTP) whose Supabase
      // token could not be minted. They are not demo accounts, and this branch
      // accepts ANY password — so they are explicitly out of scope here.
      const isServerVerifiedFallback = session?.origin === 'supabase-fallback';
      if (
        session?.mode === 'local' &&
        !isServerVerifiedFallback &&
        session?.email === cleanEmail &&
        session?.profile
      ) {
        const profile = session.profile as UserProfile;
        // Re-register so the next sign-out is not the last chance to get back in.
        await saveDemoAccount(cleanEmail, profile, password);
        await syncServerSession(profile, { credentials: { email: cleanEmail, password }, kind: 'signin' });
        return { ok: true, user: profile };
      }
    } catch {
      /* corrupt session → fall through */
    }
  }
  // Generic on purpose. The old wording ("No matching demo account") both
  // confirmed to a stranger that an email is NOT registered (user enumeration)
  // and leaked internal demo terminology into production.
  return { ok: false, error: 'Incorrect email or password. Please check and try again.' };
}

function profileNameFromGoogle(user: FirebaseGoogleUser): string {
  const name = (user.displayName || '').trim();
  if (name) return name;
  const email = (user.email || '').trim();
  if (email) return email.split('@')[0].replace(/[._-]+/g, ' ').trim() || 'Student';
  return 'Student';
}

function profileFromGoogle(user: FirebaseGoogleUser, existing?: UserProfile | null): UserProfile {
  return {
    id: existing?.id || `user_google_${String(user.uid).replace(/[^A-Za-z0-9_-]/g, '')}`,
    name: existing?.name || profileNameFromGoogle(user),
    email: existing?.email || user.email || '',
    role: existing?.role || 'student',
    accountType: existing?.accountType || 'independent',
    schoolConnectId: existing?.schoolConnectId || makeSchoolConnectId('STU'),
    avatar: existing?.avatar || user.photoURL || '',
    targetExam: existing?.targetExam || 'JEE Main',
    createdAt: existing?.createdAt || new Date().toISOString(),
  };
}

/**
 * Exchange a Firebase Google ID token for an app + Supabase session.
 *
 * Firebase-backup path: the browser has just signed in to Google through Firebase.
 * The signed ID token is POSTed to OUR server (/api/auth/google-session), which
 * verifies the signature, resolves the real profile row and (when Supabase is
 * configured) returns a single-use magic-link token we exchange for a real
 * Supabase session — so a Firebase Google user has working RLS/data, not just a
 * localStorage session. No synthetic email and no derived password is ever used.
 *
 * Failure policy:
 *   - 401 / invalid token → fail outright (the sign-in itself is not trusted).
 *   - server unreachable / 503 / no token hash → fall back to the LOCAL app
 *     session, so the user is still signed in on this device (matches the old
 *     behaviour for deployments without the bridge configured).
 */
async function exchangeFirebaseGoogleSession(
  googleUser: FirebaseGoogleUser
): Promise<AuthResult> {
  const localProfile = ((): UserProfile => {
    const existing = findLocalGoogleAccount(googleUser.uid);
    return profileFromGoogle(googleUser, existing?.profile);
  })();

  const idToken = googleUser.idToken || '';

  // No token to exchange (older firebase build) → keep the purely local session.
  if (!idToken || getStorageMode() !== 'supabase') {
    rememberLocalGoogleAccount(localProfile);
    // writeFallbackSession (not a bare writeSession) so the session carries its
    // `origin` marker — that is what stops local-mode legacy recovery from
    // handing this server-verified identity to anyone who types the email.
    // syncServerSession then gives the API a credential for it; without that
    // the user was signed in everywhere except every protected endpoint.
    writeFallbackSession(localProfile, localProfile.email || `google:${googleUser.uid}`);
    await syncServerSession(localProfile);
    return { ok: true, user: localProfile };
  }

  try {
    const res = await fetch('/api/auth/google-session', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken }),
    });
    const payload = (await res.json().catch(() => null)) as
      | {
          ok?: boolean;
          error?: string;
          user?: UserProfile;
          newAccount?: boolean;
          supabaseTokenHash?: string | null;
          supabaseRedirectTo?: string | null;
          appToken?: string | null;
          appRefreshToken?: string | null;
          appTokenExpiresAt?: number | null;
        }
      | null;

    if (res.status === 401) {
      return { ok: false, error: payload?.error || 'Google sign-in could not be verified.' };
    }
    if (!res.ok || !payload || payload.ok === false) {
      // 503 / server gap: degrade to the local session instead of locking out.
      rememberLocalGoogleAccount(localProfile);
      // See the note on the sibling fallback paths: origin marker + API credential.
      writeFallbackSession(localProfile, localProfile.email || `google:${googleUser.uid}`);
      await syncServerSession(localProfile);
      return { ok: true, user: localProfile };
    }

    // The server resolved the real profile row (by email). Prefer it.
    const profile: UserProfile = payload.user || localProfile;

    // Establish a REAL Supabase session from the one-time magic-link token.
    // After this succeeds, supabase-js fires onAuthStateChange and the app
    // hydrates the profile under the Supabase auth uid (ensureProfile).
    if (payload.supabaseTokenHash) {
      const supabase = getSupabase();
      if (supabase) {
        const exchange = await exchangeMintedTokenHash(supabase, payload.supabaseTokenHash);
        if (!exchange.ok) {
          logger.warn('[auth] Google → Supabase session exchange failed:', exchange.error);
        }
      }
    }

    // The server verified this Google identity, so it also signed an app
    // session for it. Storing that is what keeps a Google user authenticated to
    // the API when the Supabase magic-link exchange below fails or is absent —
    // previously they were signed in everywhere except the endpoints, and every
    // protected button answered "Invalid or expired session token."
    absorbLoginServerSession(payload, profile);

    // Keep the local session as a fallback cache (used when Supabase is not
    // configured server-side, i.e. no token hash came back).
    if (!payload.supabaseTokenHash) {
      rememberLocalGoogleAccount(profile);
      writeFallbackSession(profile, profile.email || `google:${googleUser.uid}`);
    }
    return { ok: true, user: profile, newAccount: Boolean(payload.newAccount) };
  } catch {
    // Network/bridge unavailable — keep the local app session.
    rememberLocalGoogleAccount(localProfile);
    // writeFallbackSession (not a bare writeSession) so the session carries its
    // `origin` marker — that is what stops local-mode legacy recovery from
    // handing this server-verified identity to anyone who types the email.
    // syncServerSession then gives the API a credential for it; without that
    // the user was signed in everywhere except every protected endpoint.
    writeFallbackSession(localProfile, localProfile.email || `google:${googleUser.uid}`);
    await syncServerSession(localProfile);
    return { ok: true, user: localProfile };
  }
}

/** Persist a Firebase Google redirect/popup result as an app session.
 *  Async so it can exchange the ID token for a real Supabase session. */
async function applyFirebaseGoogleUser(googleUser: FirebaseGoogleUser): Promise<AuthResult> {
  return exchangeFirebaseGoogleSession(googleUser);
}

/** An actionable Firebase setup error that names the EXACT host this build is on. */
function firebaseNotReadyMessage(): string {
  let host = '';
  try {
    host = typeof window !== 'undefined' ? window.location.host : '';
  } catch {
    /* ignore */
  }
  const lines = [
    'Google is configured in the app, but Firebase Authentication is not ready for THIS host.',
    '1) Open Firebase Console → Authentication → Sign-in method → enable Google.',
    '2) Then Authentication → Settings → Authorized domains → add this exact domain:',
    host || '(open in the browser and copy the current host)',
    '3) Save and click "Continue with Google" again.',
  ];
  return lines.filter(Boolean).join('\n');
}

/** Read the Firebase redirect result when the user returns from Google. */
export async function completeFirebaseGoogleRedirect(): Promise<AuthResult> {
  if (!isFirebaseConfigured()) {
    clearGoogleFallbackTried();
    return { ok: false, error: 'Firebase is not configured.' };
  }
  try {
    const fb = await loadFirebaseAuth();
    const googleUser = await fb.getGoogleRedirectResult();
    // A Firebase redirect cycle has now resolved, successfully or not. The
    // guard must not block a later, deliberate Google attempt in this tab.
    clearGoogleFallbackTried();
    if (!googleUser) return { ok: false, error: 'No Google redirect result.' };
    return applyFirebaseGoogleUser(googleUser);
  } catch (err: unknown) {
    clearGoogleFallbackTried();
    const raw = err instanceof Error ? err.message : String(err || '');
    if (/configuration-not-found|operation-not-allowed|unauthorized-domain|api-key-not-valid/i.test(raw)) {
      return { ok: false, error: firebaseNotReadyMessage() };
    }
    return { ok: false, error: raw || 'Google redirect sign-in failed.' };
  }
}

/** Sign in with Google via Firebase when no Supabase project is configured. */
export async function signInWithGoogleViaFirebase(): Promise<AuthResult> {
  if (!isFirebaseConfigured()) {
    return {
      ok: false,
      error:
        'Google sign-in is not connected yet. Add the VITE_FIREBASE_* values to your deployment and enable Google under Firebase Authentication → Sign-in method.',
    };
  }
  try {
    const fb = await loadFirebaseAuth();
    const googleUser = await fb.signInWithGooglePopup();
    return applyFirebaseGoogleUser(googleUser);
  } catch (err: unknown) {
    const raw = err instanceof Error ? err.message : String(err || '');
    if (/popup-closed-by-user|user-cancelled|canceled-popup-request/i.test(raw)) {
      // "The popup closed" is ALSO what Firebase reports when Google refused the
      // request inside that popup — the block page is cross-origin, so the SDK
      // can only see that nothing came back. Telling the user "you cancelled"
      // hides a deployment bug (Error 400: redirect_uri_mismatch) behind an
      // accusation, which is exactly how this project lost two rounds to it.
      const report = getCachedGoogleLoginCheck();
      const firebaseRoute = report?.routes?.find((r) => r.route === 'firebase');
      if (firebaseRoute?.verdict === 'mismatch') {
        rememberBrokenGoogleRoute('firebase');
        return { ok: false, error: googleMismatchError(firebaseRoute.detail) };
      }
      return { ok: false, error: 'Google sign-in was cancelled.' };
    }
    if (/popup-blocked/i.test(raw)) {
      // Browser blocked the popup. Use the redirect flow instead, which does not
      // depend on a popup window and is the most reliable path here.
      try {
        const fb = await loadFirebaseAuth();
        await fb.signInWithGoogleRedirect();
        return { ok: true };
      } catch (redirectErr: unknown) {
        const redirectRaw = redirectErr instanceof Error ? redirectErr.message : String(redirectErr || '');
        if (/configuration-not-found|operation-not-allowed|unauthorized-domain|api-key-not-valid/i.test(redirectRaw)) {
          return { ok: false, error: firebaseNotReadyMessage() };
        }
        return {
          ok: false,
          error: `Google popup was blocked by the browser. Please allow popups for this site and try again (${redirectRaw || raw}).`,
        };
      }
    }
    if (/configuration-not-found|operation-not-allowed|unauthorized-domain|api-key-not-valid/i.test(raw)) {
      return { ok: false, error: firebaseNotReadyMessage() };
    }
    return { ok: false, error: raw || 'Google sign-in failed.' };
  }
}

/** Remembers, across the OAuth redirect, that this attempt went through Supabase. */
const GOOGLE_ROUTE_KEY = 'sc_google_route';

function rememberGoogleRoute(route: 'supabase' | 'firebase'): void {
  try {
    sessionStorage.setItem(GOOGLE_ROUTE_KEY, route);
  } catch {
    /* private mode — the fallback still works, it just cannot be labelled */
  }
}

/** Clear the route marker once an attempt has been fully resolved. */
export function clearGoogleRoute(): void {
  try {
    sessionStorage.removeItem(GOOGLE_ROUTE_KEY);
  } catch {
    /* ignore */
  }
}

/** The loop guard belongs to one OAuth cycle; clear it for later attempts. */
const GOOGLE_FALLBACK_TRIED_KEY = 'sc_google_fb_fallback';

export function googleFallbackAlreadyTried(): boolean {
  try {
    return sessionStorage.getItem(GOOGLE_FALLBACK_TRIED_KEY) === '1';
  } catch {
    return false;
  }
}

export function markGoogleFallbackTried(): void {
  try {
    sessionStorage.setItem(GOOGLE_FALLBACK_TRIED_KEY, '1');
  } catch {
    /* ignore */
  }
}

export function clearGoogleFallbackTried(): void {
  try {
    sessionStorage.removeItem(GOOGLE_FALLBACK_TRIED_KEY);
  } catch {
    /* ignore */
  }
}

/**
 * The exact redirect URIs THIS build needs in Google Cloud Console, as text.
 *
 * Both routes are listed on purpose. Google's "Access blocked: This app's
 * request is invalid" page does not say which client or which callback it
 * rejected, and this app can reach Google through Supabase OR Firebase
 * depending on how the deployment is configured — naming only one of them is
 * how the wrong URL ends up pasted into the console.
 */
export function googleRedirectUriHelpText(): string {
  const rows = googleRedirectUriChecklist({
    supabaseUrl: isSupabaseConfigured() ? getSupabaseUrl() : '',
  });
  if (!rows.length) return '';
  return rows.map((row) => `   • [${row.route}] ${row.url}`).join('\n');
}

/**
 * The message shown when GOOGLE — not this app — refused the request with
 * `Error 400: redirect_uri_mismatch`.
 *
 * It has to be actionable by whoever owns the Google Cloud project, so it names
 * the console path and the exact URL(s), and it points at the live verdict
 * endpoint that re-asks Google on demand.
 */
export function googleMismatchError(detail?: string): string {
  const required = googleRedirectUriHelpText();
  return [
    'Error 400: redirect_uri_mismatch — Google ne is app ki request block kar di.',
    detail ? `Server check: ${detail}` : '',
    'Fix (2 min, ek hi baar): Google Cloud Console → Credentials → OAuth 2.0 Client ID (Web) →',
    '"Authorized redirect URIs" → + ADD URI → ye EXACT URL paste karo:',
    required || '   • (is build me koi Google route configured nahi hai)',
    'SAVE → 5 minute wait karo → "Continue with Google" dobara dabao.',
    'Live verify: apni site par /api/auth/google-check kholo (server Google se pooch kar batata hai).',
    'Tab tak email + password se login kar sakte ho; Google sign-in route ko neeche diye gaye check se verify karo.',
  ]
    .filter((line) => line !== '')
    .join('\n');
}

/**
 * Read the route verdict the login screen prefetched before the click.
 *
 * This is deliberately synchronous: never fetch from the click handler. A
 * missing/slow preflight therefore cannot delay navigation or lose the browser
 * gesture. When there is no verdict, the configured Supabase redirect is the
 * default and Firebase is the backup.
 */
function resolveGoogleRouteAdvice(): 'supabase' | 'firebase' | null {
  return googleRouteAdvice();
}

/** Start Google OAuth with Supabase's top-level redirect. */
async function signInWithGoogleViaSupabase(): Promise<AuthResult> {
  const supabase = getSupabase();
  if (getStorageMode() !== 'supabase' || !supabase) {
    return {
      ok: false,
      error: 'Google sign-in is not connected to this app yet. Please contact support.',
    };
  }
  try {
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: window.location.origin + '/', skipBrowserRedirect: true },
    });
    if (error) {
      return { ok: false, error: `Supabase Google sign-in could not start: ${error.message || 'request failed'}.` };
    }
    if (!data?.url) {
      return { ok: false, error: 'Supabase did not return a Google authorization URL.' };
    }
    rememberGoogleRoute('supabase');
    window.location.assign(data.url);
    return { ok: true }; // browser navigates away; the session arrives via onAuthStateChange
  } catch (err) {
    return {
      ok: false,
      error: `Supabase Google sign-in could not start: ${(err as Error)?.message || 'unexpected error'}.`,
    };
  }
}

/**
 * Supabase can fail before the browser leaves the app (provider disabled,
 * missing URL, transient SDK/network error). If Firebase is configured, try it
 * immediately rather than returning a dead end. A Google error returned after
 * the Supabase redirect is handled once by LoginPage's matching fallback.
 */
async function googleFallbackToFirebase(reason: string): Promise<AuthResult> {
  if (!isFirebaseConfigured()) return { ok: false, error: reason };

  logger.warn(`[auth] Supabase Google unavailable (${reason}) — switching to Firebase.`);
  rememberGoogleRoute('firebase');
  const firebaseResult = await signInWithGoogleViaFirebase();
  if (!firebaseResult.ok && firebaseResult.error) {
    return {
      ok: false,
      error: `Supabase Google: ${reason}. Firebase Google: ${firebaseResult.error}`,
    };
  }
  return firebaseResult;
}

/**
 * Sign in with Google. Prefer the verified Supabase top-level redirect: it
 * creates the app's normal Supabase session and does not depend on popup
 * behavior. Firebase is the automatic backup when Supabase is rejected,
 * unavailable, or the preflight check says only Firebase can work.
 *
 * Route advice is read from the login page's background preflight/cache and is
 * never fetched from this click handler. If that check is still pending or
 * unavailable, prefer Supabase when configured. A complete check that marks
 * every configured route unusable is respected; the app will not repeatedly
 * send the user to a route it already knows Google rejects.
 */
export async function signInWithGoogle(): Promise<AuthResult> {
  const report = getCachedGoogleLoginCheck();
  const advice = resolveGoogleRouteAdvice();
  const supabaseAvailable = getStorageMode() === 'supabase' && Boolean(getSupabase());
  const firebaseAvailable = isFirebaseConfigured();

  const routeMayWork = (route: 'supabase' | 'firebase'): boolean => {
    const check = report?.routes?.find((candidate) => candidate.route === route);
    const rememberedFailure = rememberedBrokenRoute() === route;
    if (rememberedFailure && check?.verdict !== 'ok') return false;
    if (!check) return true; // no check for this route: try it if configured
    return Boolean(
      check.configured &&
        check.verdict !== 'mismatch' &&
        check.verdict !== 'provider_disabled' &&
        check.verdict !== 'not_configured'
    );
  };
  const shouldTryAlternative = (error: string): boolean =>
    /operation-not-allowed|configuration-not-found|unauthorized-domain|api-key-not-valid|invalid-api-key|popup-blocked|popup.blocked|not configured|not ready|provider|disabled|not enabled|redirect_uri_mismatch|authorization URL/i.test(
      error
    );

  // Do not ignore a complete preflight report that has already ruled out both
  // providers. A fresh user action after the owner fixes configuration can
  // refresh the report from the login card.
  if (report?.routes?.length && !advice) {
    return {
      ok: false,
      error: 'Google sign-in is not available right now. Please try again later or contact support.',
    };
  }

  const remembered = rememberedBrokenRoute();
  const defaultRoute =
    remembered === 'supabase'
      ? (firebaseAvailable ? 'firebase' : null)
      : remembered === 'firebase'
        ? (supabaseAvailable ? 'supabase' : null)
        : supabaseAvailable
          ? 'supabase'
          : firebaseAvailable
            ? 'firebase'
            : null;
  const route = advice ?? defaultRoute;
  if (!route) {
    return {
      ok: false,
      error: 'Google sign-in is not connected to this app yet. Please contact support.',
    };
  }

  if (route === 'supabase' && supabaseAvailable) {
    rememberGoogleRoute('supabase');
    const supabaseResult = await signInWithGoogleViaSupabase();
    if (supabaseResult.ok || !supabaseResult.error) return supabaseResult;

    // A local config/provider rejection is useful memory across the next
    // attempt. Transient network errors are not persisted as route failures.
    if (/provider|disabled|not enabled|redirect_uri_mismatch|authorization URL|not configured/i.test(supabaseResult.error)) {
      rememberBrokenGoogleRoute('supabase');
    }
    // No provider page was opened yet, so any Supabase SDK/setup/network error
    // is safe to retry through the other verified route.
    if (firebaseAvailable && routeMayWork('firebase')) {
      return googleFallbackToFirebase(supabaseResult.error);
    }
    return supabaseResult;
  }

  if (route === 'firebase' && firebaseAvailable) {
    rememberGoogleRoute('firebase');
    const firebaseResult = await signInWithGoogleViaFirebase();
    if (
      !firebaseResult.ok &&
      firebaseResult.error &&
      supabaseAvailable &&
      routeMayWork('supabase') &&
      shouldTryAlternative(firebaseResult.error)
    ) {
      return signInWithGoogleViaSupabase();
    }
    return firebaseResult;
  }

  // Runtime config can differ briefly from the cached server report. Only try
  // the other route if that report and this browser do not already know it is
  // broken; never turn a known failure back into the user's next attempt.
  if (route === 'supabase' && firebaseAvailable && routeMayWork('firebase')) {
    return googleFallbackToFirebase('Supabase Google is not configured in this build.');
  }
  if (route === 'firebase' && supabaseAvailable && routeMayWork('supabase')) {
    return signInWithGoogleViaSupabase();
  }
  return {
    ok: false,
    error: 'Google sign-in is not connected to this app yet. Please contact support.',
  };
}

/** Sign out and clear the local session (keeps the profile data intact). */
export async function signout(): Promise<void> {
  if (getStorageMode() === 'supabase') {
    const supabase = getSupabase();
    if (supabase) await supabase.auth.signOut();
  }
  // Firebase keeps its OWN persisted identity (IndexedDB), completely separate
  // from `sc_auth_session`. Leaving it signed in would let the next boot
  // silently re-mint a session for an account the user just left, so a logout
  // ends both. The `typeof` guard keeps partially-mocked test harnesses safe.
  try {
    if (typeof signOutOfFirebase === 'function') await signOutOfFirebase();
  } catch {
    /* a Firebase teardown failure must never keep the local session alive */
  }
  // Kill the SERVER-side session too. Without this, "sign out" only forgot the
  // token on this device: the same string kept working everywhere else for 12
  // hours, and its 30-day refresh token could mint a fresh one after that.
  // Must run before clearSession(), which deletes the token we need to present.
  try {
    await revokeStoredServerSession();
  } catch {
    /* the local session is cleared regardless — the server copy ages out */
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

/**
 * True when the signed-in shell is backed ONLY by a device-local session.
 *
 * This is the state the session watchdog used to mistake for a dead account:
 * in Supabase mode such a session carries no Supabase JWT, so
 * `revalidateSession()` answers "No local session". That answer is TRUE, and it
 * is NOT evidence that the server rejected anything. Callers must be able to
 * tell the two apart — otherwise a Google/phone fallback user is logged out
 * every couple of minutes (the "website apne aap logout ho jaata hai" loop).
 */
export function hasLocalFallbackSession(): boolean {
  return restoreLocalSession() !== null;
}

/**
 * Record that the session on this device IS Supabase-backed.
 *
 * Called whenever a real Supabase session hydrates. It overwrites any leftover
 * `mode:'local'` marker a Google/phone fallback wrote earlier, so
 * `hasLocalFallbackSession()` can never again report a server-backed session as
 * "device-only" — the misreading that made the watchdog log healthy users out.
 * The shape matches what `signup` already stores.
 */
export function markSessionSupabaseBacked(userId: string, email?: string | null): void {
  if (!userId) return;
  writeSession(JSON.stringify({ mode: 'supabase', userId, email: email || '' }));
}

/** Result of a silent "device session → real Supabase session" upgrade. */
export interface SessionUpgradeResult {
  ok: boolean;
  /** Why it did not work. A retry reason, never a user-facing error. */
  reason?: string;
  /** A real Supabase session already existed; nothing needed doing. */
  alreadySignedIn?: boolean;
}

/**
 * Turn a device-only session into a REAL Supabase session without asking the
 * user to sign in again.
 *
 * HOW: Firebase still holds the verified identity (Google popup/redirect or
 * phone OTP) in its own persisted storage. We take a FRESH Firebase ID token,
 * post it to the same bridge the original sign-in used
 * (`/api/auth/google-session` or `/api/auth/phone-session`), and exchange the
 * single-use magic-link token that comes back for a Supabase session. The
 * server re-verifies the token signature on every call — no credential is
 * trusted from localStorage and nothing is derived from an email address.
 *
 * WHEN: on boot, and from the session watchdog whenever it finds a signed-in
 * shell with no Supabase session behind it. On success supabase-js fires
 * SIGNED_IN and the normal hydration path takes over (profile row, RLS,
 * realtime — all of it).
 *
 * On failure the caller MUST keep the user signed in: this is a repair attempt,
 * not a verdict on the account.
 */
export async function upgradeLocalSessionToSupabase(
  source = 'unknown'
): Promise<SessionUpgradeResult> {
  if (getStorageMode() !== 'supabase') return { ok: false, reason: 'not-supabase-mode' };
  const supabase = getSupabase();
  if (!supabase) return { ok: false, reason: 'no-supabase-client' };

  // Already server-backed? Nothing to repair — PROVIDED the session belongs to
  // the account this device session is showing. A JWT left behind by a
  // different sign-in on this device is worse than no session at all: every
  // write is stamped with the device profile's id while `auth.uid()` resolves
  // to the OTHER account, so owner-scoped RLS rejects every batch
  // ("new row violates row-level security policy for table …") and the
  // sync-issue banner pins on a state the app otherwise never repairs — this
  // exact short-circuit hid the mismatch forever. Detach the stale session
  // (LOCAL scope only: the other account stays signed in on its own devices),
  // then fall through and mint the correct one from the Firebase identity.
  try {
    const { data } = await supabase.auth.getSession();
    if (data.session) {
      const localProfile = restoreLocalSession();
      const sessionUserId = data.session.user?.id;
      if (!localProfile?.id || !sessionUserId || localProfile.id === sessionUserId) {
        return { ok: true, alreadySignedIn: true };
      }
      logger.warn(
        '[auth] the stored Supabase session belongs to a different account than the active ' +
          'device session — detaching it (writes were failing RLS) and re-minting.'
      );
      try {
        // `scope: 'local'` clears ONLY this browser — no server sign-out, so
        // the other account's sessions elsewhere are untouched. supabase-js
        // emits SIGNED_OUT; the shell is local-backed, so the subscriber
        // restores the device profile and re-enters this repair via
        // `attemptSessionUpgrade` (which the in-flight ref dedupes).
        await supabase.auth.signOut({ scope: 'local' });
      } catch {
        // Could not clear the stored session — do NOT mint another identity on
        // top of it (that would re-arm the same mismatch). Report and stop.
        return { ok: false, reason: 'stale-session-detach-failed' };
      }
    }
  } catch {
    return { ok: false, reason: 'session-read-failed' };
  }

  const fbUser = await getPersistedFirebaseUser();
  if (!fbUser) return { ok: false, reason: 'no-persisted-firebase-user' };
  if (!fbUser.idToken) return { ok: false, reason: 'no-firebase-id-token' };

  const isPhone =
    Boolean(fbUser.phoneNumber) || String(fbUser.providerId || '').toLowerCase() === 'phone';
  const endpoint = isPhone ? '/api/auth/phone-session' : '/api/auth/google-session';

  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken: fbUser.idToken }),
    });
    const payload = (await res.json().catch(() => null)) as
      | { ok?: boolean; error?: string; supabaseTokenHash?: string | null }
      | null;

    if (!res.ok || !payload || payload.ok === false) {
      return { ok: false, reason: payload?.error || `bridge answered HTTP ${res.status}` };
    }
    if (!payload.supabaseTokenHash) {
      // This deployment cannot mint Supabase sessions (no
      // SUPABASE_SERVICE_ROLE_KEY on the server). The device session stays —
      // it is the honest best available, and it must not be logged out.
      return { ok: false, reason: 'bridge-has-no-supabase-token' };
    }

    // Same exchange the inline sign-in flows use (magiclink first, then the
    // 'email' bucket retry). This is the repair path the "Device session"
    // banner's automatic retry leans on — keeping it in lock-step with the
    // sign-in flows is the whole point of the shared helper.
    const exchange = await exchangeMintedTokenHash(supabase, payload.supabaseTokenHash);
    if (!exchange.ok) return { ok: false, reason: exchange.error || 'token exchange failed' };

    logger.info(`[auth] device session upgraded to a real Supabase session (via ${source})`);
    return { ok: true };
  } catch (err) {
    return { ok: false, reason: (err as Error)?.message || 'upgrade-failed' };
  }
}

/** Persist a local session for a profile (local/no-backend mode and tests). */
export function createLocalDevSession(profile: UserProfile): void {
  writeSession(JSON.stringify({ mode: 'local', profile, email: profile.email }));
  // Fire-and-forget: the caller stays synchronous, but the API still learns
  // about the session so protected endpoints accept it.
  void syncServerSession(profile);
}

/**
 * Adopt a restored local session with the API.
 *
 * Called once on boot when the app wakes up already signed in (a remembered
 * session, a Google/phone fallback, or an account created before the server
 * registry existed). Without it a returning user had a token-less session and
 * hit "Invalid or expired session token." on the first protected button they
 * pressed — the exact complaint this whole path exists to remove.
 */
export async function adoptServerSessionFor(profile: UserProfile | null): Promise<boolean> {
  if (!profile?.id) return false;
  // Already holding a valid token for THIS account? Then there is nothing to do
  // — posting on every boot meant a network round-trip per page load (and a new
  // server record write) for a session that was perfectly good.
  const existing = readStoredServerSession();
  if (existing && serverTokenIsValid(existing) && existing.userId === profile.id) return true;
  return syncServerSession(profile);
}

/**
 * Persist a DEVICE-ONLY session for an identity that WAS verified, but whose
 * Supabase session could not be minted (server bridge down / no
 * SUPABASE_SERVICE_ROLE_KEY on this deployment).
 *
 * Every sign-in path that can end up in that state uses this, so the shell and
 * the session watchdog always agree on what backs the session:
 *   - Google (Firebase)  — `exchangeFirebaseGoogleSession`
 *   - Phone / SMS OTP    — `phoneAuthService.verifySmsOtp`
 *   - Email login OTP    — `verifyLoginOtp` (server channel)
 *
 * `origin: 'supabase-fallback'` marks it as "born in Supabase mode". Local
 * mode's legacy recovery (see `signin`) hands a stored `mode:'local'` profile
 * to anyone who types the matching email — correct for a demo-mode sign-up,
 * wrong for an identity this server verified — so that path skips these.
 */
export function writeFallbackSession(profile: UserProfile, emailKey?: string): void {
  if (!profile?.id) return;
  writeSession(
    JSON.stringify({
      mode: 'local',
      origin: getStorageMode() === 'supabase' ? 'supabase-fallback' : 'local-signin',
      profile,
      email: emailKey || profile.email || '',
    })
  );
}

// ---------------------------------------------------------------------------
// Profile hydration / repair (cross-device name resolution)
// ---------------------------------------------------------------------------

/** Stable four-digit suffix used only by the temporary hydration shell. */
function fallbackSchoolConnectSuffix(userId: string): number {
  let hash = 2166136261;
  for (let index = 0; index < userId.length; index++) {
    hash ^= userId.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return 1000 + (Math.abs(hash >>> 0) % 9000);
}

/**
 * Build a safe, stable shell from an already authenticated Supabase identity
 * when the private `profiles` row is temporarily unreadable.
 *
 * A valid password/JWT must never leave the app rendering the seeded guest
 * profile. At the same time this shell must not be written back over the real
 * row, so `profileHydrationPending` lets AppContext keep remote profile writes
 * paused until ensureProfile succeeds on a later auth event.
 */
export function buildProfileHydrationFallback(
  userId: string,
  email?: string | null,
  userMetadata?: Record<string, unknown> | null
): UserProfile {
  try {
    const raw = localStorage.getItem('sc_currentUser');
    const cached = raw ? (JSON.parse(raw) as Partial<UserProfile>) : null;
    if (cached?.id === userId && cached.email && cached.role && cached.schoolConnectId) {
      return { ...(cached as UserProfile), profileHydrationPending: true };
    }
  } catch {
    /* use identity metadata below */
  }

  const cleanEmail = String(email || '').trim().toLowerCase();
  const pending = cleanEmail ? readPendingSignupFor(cleanEmail) : null;
  // The parked sign-up wins: it is THIS attempt's choice. Auth metadata is only
  // the fallback, because Supabase keeps `user_metadata` from an older identity
  // that used the same address (see ensureProfile).
  const role: UserRole = normalizeUserRole(pending?.role) ?? normalizeUserRole(userMetadata?.role) ?? 'student';
  const accountType = pending?.accountType ||
    (userMetadata?.accountType === 'institution' || userMetadata?.account_type === 'institution' ? 'institution' : 'independent');
  const metadataScId = String(userMetadata?.schoolConnectId || userMetadata?.school_connect_id || '').trim().toUpperCase();
  const name = resolveProfileName({
    pendingName: pending?.name,
    metadataName: nameFromUserMetadata(userMetadata),
    email: cleanEmail,
  });
  const targetExam = (userMetadata?.targetExam || userMetadata?.target_exam) as ExamType | undefined;

  return {
    id: userId,
    name,
    email: cleanEmail,
    role,
    accountType,
    schoolConnectId: metadataScId || `SC-${roleCode(role)}-${fallbackSchoolConnectSuffix(userId)}`,
    avatar: String(userMetadata?.avatar || userMetadata?.avatar_url || '') || defaultAvatarFor(cleanEmail || userId),
    targetExam: targetExam || 'JEE Main',
    ...metadataProfileExtras(userMetadata),
    createdAt: String(userMetadata?.createdAt || userMetadata?.created_at || '') || new Date().toISOString(),
    profileHydrationPending: true,
  };
}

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

  const cleanEmail = String(email || '').trim().toLowerCase() || undefined;
  // The parked payload is gated to THIS email (see readPendingSignupFor): it
  // used to apply to whatever account hydrated next, so one address's signup
  // attempt could rename a different address's account.
  const pending = cleanEmail ? readPendingSignupFor(cleanEmail) : null;
  const pendingName = pending?.name || undefined;
  const metadataName = nameFromUserMetadata(userMetadata);
  const existingEmail = cleanEmail || undefined;

  try {
    // Migration 018 narrows the authenticated column-level SELECT on `profiles`
    // to the public directory columns only, so a plain select('*') can no longer
    // return the private own-row fields the app needs (email, phone, bio,
    // child-link requests, purchased items, …). Own-row hydration therefore goes
    // through the SECURITY DEFINER get_my_profile() RPC, which returns the full
    // row — but ONLY for the caller's own id. If that function isn't deployed yet
    // (older DB), fall back to a direct own-row read so sign-in still works.
    let data: unknown = null;
    let rpcFailed = false;
    try {
      const rpc = await supabase.rpc('get_my_profile');
      if (rpc.error) {
        rpcFailed = true;
      } else {
        data = rpc.data ?? null;
      }
    } catch {
      rpcFailed = true;
    }
    if (rpcFailed) {
      const direct = await supabase.from('profiles').select('*').eq('id', userId).maybeSingle();
      data = direct.data ?? null;
    }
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
          logger.warn('[authService] name repair failed (best-effort):', err);
        }
        return { ...existing, name: better };
      }
      return existing;
    }

    // No row yet — create one from the best identity source we have.
    //
    // ROLE ORDER MATTERS (live bug): a deleted account used to leave Supabase's
    // `auth.users.user_metadata` behind (`role: 'student'`). Re-signing up on the
    // same Gmail as a teacher then created the row from that STALE metadata, so
    // the brand-new teacher account silently turned back into a student "kuch
    // der baad" — the moment hydration ran. The parked sign-up payload is the
    // current attempt's own choice and is gated to this exact email (see
    // readPendingSignupFor), so it wins; auth metadata is only the fallback and
    // is now narrowed to a real role instead of being cast blindly.
    const role = normalizeUserRole(pending?.role) ?? normalizeUserRole(userMetadata?.role) ?? 'student';
    const accountType = pending?.accountType || normalizeAccountType(userMetadata?.accountType ?? userMetadata?.account_type);
    const profile: UserProfile = {
      id: userId,
      name: better,
      email: existingEmail || '',
      role,
      accountType,
      schoolConnectId: makeSchoolConnectId(roleCode(role)),
      avatar: defaultAvatarFor(existingEmail || userId),
      targetExam: ((userMetadata?.targetExam as ExamType) ||
        (Array.isArray(userMetadata?.enrolledExams ?? userMetadata?.enrolled_exams)
          ? ((userMetadata?.enrolledExams ?? userMetadata?.enrolled_exams) as ExamType[])[0]
          : undefined) ||
        'JEE Main'),
      ...metadataProfileExtras(userMetadata),
      // The designation the visitor picked at sign-up, when the code flow parked
      // it on this device (it is not part of the auth metadata on every path).
      ...(pending?.instituteDesignation && !isInstituteDesignation(userMetadata?.instituteDesignation)
        ? { instituteDesignation: pending.instituteDesignation }
        : {}),
      createdAt: new Date().toISOString(),
    };
    const created = await insertNewProfileWithIdRetry(profile, roleCode(profile.role));
    // Make the choice survive on OTHER devices too. The row is now the truth,
    // but a device that has never seen this profile builds it from
    // `user_metadata` — which still carries the old identity when the parked
    // payload supplied a different role. The caller owns this session, so the
    // update is allowed; failures are cosmetic (the row already exists).
    const metadataRole = normalizeUserRole(userMetadata?.role);
    if (created && pending && pending.role && metadataRole !== role) {
      try {
        await supabase.auth.updateUser({
          data: {
            ...(userMetadata || {}),
            name: better,
            role,
            accountType,
            ...(pending.instituteDesignation
              ? { instituteDesignation: pending.instituteDesignation }
              : {}),
          },
        });
      } catch (err) {
        logger.warn('[authService] metadata refresh after profile creation failed (best-effort):', err);
      }
    }
    return created;
  } catch (err) {
    logger.warn('[authService] ensureProfile failed:', err);
    return null;
  }
}

/**
 * Re-verify the current password (used before destructive actions).
 *
 * The password is checked on a THROWAWAY client, not the app's session client.
 * Using the app client meant every password check called
 * `signInWithPassword`, which:
 *
 *   1. overwrote the stored session — a second login for the same user,
 *   2. rotated the refresh token, invalidating tokens held by other
 *      devices/tabs of the same account,
 *   3. fired a `SIGNED_IN` event that every `onAuthStateChange` subscriber
 *      reacted to, causing profile refetches from a modal that only wanted a
 *      yes/no answer.
 *
 * The ephemeral client persists nothing and refreshes nothing, so the check
 * stays a read-only round trip. Its one-shot session is revoked on the way out
 * so the account does not accumulate orphan refresh tokens.
 */
export async function verifyCurrentUserPassword(password: string): Promise<{ ok: boolean; error?: string }> {
  if (getStorageMode() !== 'supabase') {
    // FIX(C3): this used to short-circuit with `return { ok: true }` on the
    // claim that "local mode never stores a password". That claim is false —
    // saveDemoAccount() writes a salted digest (pbkdf2-100k) into
    // sc_demo_accounts, and findDemoAccount() can verify it. The result was
    // that ProfileModal's "prove it is really you" step accepted ANY current
    // password, so an unlocked session alone could rotate the account password
    // and take the account over. Note the account-DELETION flow already proved
    // the password for real via /api/auth/delete-account/verify-password, so
    // the two flows disagreed.
    const email = readSessionEmail();
    if (!email) return { ok: false, error: 'No signed-in account found.' };
    const record = readDemoAccounts()[email];
    // Phone- and Google-created local accounts are registered with an empty
    // digest (rememberLocalPhoneAccount / rememberLocalGoogleAccount): there is
    // no password secret on them to prove, so there is nothing to check.
    if (!record || !record.hash) return { ok: true };
    if (!password) return { ok: false, error: 'Enter your current password.' };
    const found = await findDemoAccount(email, password);
    if (!found) return { ok: false, error: 'Current password is incorrect.' };
    return { ok: true };
  }
  const supabase = getSupabase();
  if (!supabase) return { ok: false, error: 'Supabase is not reachable.' };

  let probe: ReturnType<typeof createEphemeralAuthClient> = null;
  try {
    // Reading the email from the live session is side-effect free.
    const { data } = await supabase.auth.getUser();
    const email = data.user?.email;
    if (!email) return { ok: false, error: 'No signed-in account found.' };

    probe = createEphemeralAuthClient();
    if (!probe) return { ok: false, error: 'Supabase is not reachable.' };

    const { error } = await probe.auth.signInWithPassword({ email, password });
    if (error) return { ok: false, error: 'Incorrect password.' };
    return { ok: true };
  } catch (err) {
    return { ok: false, error: (err as Error)?.message || 'Verification failed.' };
  } finally {
    // Best effort: revoke the throwaway session so no refresh token is left
    // behind on the account. A failure here must never mask the verdict.
    if (probe) {
      await probe.auth.signOut().catch(() => undefined);
    }
  }
}

/**
 * Ask the server whether the current session is still valid (e.g. the account
 * was deleted elsewhere). In demo mode there is no server, so it reports valid.
 *
 * IMPORTANT: This function distinguishes between NETWORK errors (transient —
 * the session might still be valid) and AUTH errors (the server explicitly
 * rejected the session). Only auth errors produce `valid: false`.
 * Network errors produce `valid: true` with a `transient: true` flag so the
 * caller can log but NOT sign the user out.
 */
export async function revalidateSession(): Promise<{
  valid: boolean;
  reason?: string;
  transient?: boolean;
  /**
   * True when the verdict comes from the ABSENCE of a stored Supabase session
   * rather than from the server rejecting one. The two need different handling
   * upstream: a server rejection means the account is gone, while "no Supabase
   * session" is also what a Firebase/Google fallback login (which writes only
   * `sc_auth_session`) looks like — and that session is restored on purpose.
   */
  noLocalSession?: boolean;
}> {
  if (getStorageMode() !== 'supabase') return { valid: true };
  const supabase = getSupabase();
  if (!supabase) return { valid: true };

  // Check local session first — if there's no stored session at all, it's a
  // definitive "not signed in" (no network call needed).
  try {
    const { data: sessionData } = await supabase.auth.getSession();
    if (!sessionData.session) {
      return { valid: false, reason: 'No local session', noLocalSession: true };
    }
  } catch {
    // Even getSession failing is a transient issue (storage access denied etc.)
    return { valid: true, transient: true };
  }

  try {
    const { data, error } = await supabase.auth.getUser();
    if (error) {
      const msg = (error.message || '').toLowerCase();
      const status = (error as { status?: number }).status;
      const code = String((error as { code?: string }).code || '').toLowerCase();

      // GoTrue's explicit "this session can never work again" answers. The one
      // that matters for the dashboard-delete flow is 403 `user_deleted`,
      // whose message is "User from sub claim in JWT does not exist" — note it
      // does NOT contain "invalid" or "not found", so matching the MESSAGE
      // alone silently misses it and the deleted account stays signed in.
      //   401 → JWT expired / bad signature / no longer an active session
      //   403 → user_deleted, user_banned, session_expired
      //   400 → some deployments report invalid_grant for a purged refresh token
      const DEFINITIVE_CODES = [
        'user_deleted',
        'user_not_found',
        'session_not_found',
        'session_expired',
        'refresh_token_not_found',
        'bad_jwt',
        'invalid_jwt',
      ];
      const definitive =
        status === 401 ||
        status === 403 ||
        DEFINITIVE_CODES.includes(code) ||
        /user.*(deleted|not found|does not exist|is banned)|invalid.*(token|claim|jwt|session)|session.*(expired|not found)|refresh[_ ]token.*not found|not.*authenticated|email.*not confirmed/.test(
          msg
        );

      if (definitive) {
        return { valid: false, reason: error.message };
      }
      // Any other error (network timeout, 500, DNS failure, etc.) is transient.
      // The session is probably still valid — don't sign the user out.
      return { valid: true, transient: true, reason: error.message };
    }
    if (!data.user) {
      return { valid: false, reason: 'No user returned from server' };
    }
    return { valid: true };
  } catch (err) {
    // Network-level failure (fetch threw). Transient — don't logout.
    return { valid: true, transient: true, reason: (err as Error)?.message || 'Session check failed' };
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

/** Verify a password-reset OTP and receive a short-lived single-use resetToken. */
export async function verifyPasswordResetOtp(
  email: string,
  otp: string
): Promise<{ ok: boolean; resetToken?: string; error?: string }> {
  const data = await postJson<{ ok: boolean; resetToken?: string; error?: string }>(
    '/api/auth/verify-otp',
    { email, otp }
  );
  if (!data) return { ok: false, error: 'Could not reach the server. Please try again.' };
  if (data.ok === false) return { ok: false, error: data.error || 'Invalid verification code.' };
  return { ok: true, resetToken: data.resetToken };
}

/** Verify the reset code (or resetToken from verifyPasswordResetOtp) and set a new password. */
export async function confirmPasswordReset(
  email: string,
  otp: string,
  newPassword: string,
  resetToken?: string
): Promise<{ ok: boolean; error?: string }> {
  const data = await postJson<{ ok: boolean; error?: string }>('/api/auth/reset-password', {
    email,
    otp,
    ...(resetToken ? { resetToken } : {}),
    newPassword,
  });
  if (!data) return { ok: false, error: 'Could not reach the server. Please try again.' };
  if (data.ok === false) return { ok: false, error: data.error || 'Failed to reset password.' };
  return { ok: true };
}

// ---------------------------------------------------------------------------
// EMAIL LOGIN-OTP DELIVERY ROUTING
//
// TWO mailers can send a login code on a Supabase-mode deployment:
//
//   'server'   → our own POST /api/auth/send-login-otp. Mails through the
//                deployment's transactional provider (EMAIL_API_KEY: Brevo /
//                Resend / SendGrid) and, if that provider is missing or rejects
//                the send, falls back to Supabase's mailer SERVER-side. The code
//                is verified by POST /api/auth/verify-login-otp, which already
//                knows which of the two actually delivered it.
//   'supabase' → supabase.auth.signInWithOtp from the browser (Supabase's own
//                mailer), verified by supabase.auth.verifyOtp.
//
// WHY THE CHOICE IS REMEMBERED: a code is only valid at the mailer that produced
// it. The old code hard-coded the 'supabase' route whenever storage mode was
// Supabase, so a deployment with a perfectly good Brevo/Resend key behind its
// own API still mailed through Supabase's rate-limited default SMTP — the exact
// "Gmail par OTP hi nahi aata" report. Now the deployment's own mailer is tried
// first when `/api/public-config` says it exists, the other route is the
// fallback on a send failure, and verification follows whoever delivered.
// ---------------------------------------------------------------------------

/** Which mailer sent a pending email login code. */
export type EmailOtpDelivery = 'server' | 'supabase';

const EMAIL_DELIVERY_KEY = 'sc_email_otp_delivery';
/** Long enough to cover "request code → switch tab → open mail → type it". */
const EMAIL_DELIVERY_TTL_MS = 15 * 60 * 1000;

let lastEmailDelivery: { email: string; delivery: EmailOtpDelivery; at: number } | null = null;

/** Remember where the pending email code came from (verification must match). */
export function rememberEmailOtpDelivery(email: string, delivery: EmailOtpDelivery): void {
  const entry = { email: email.trim().toLowerCase(), delivery, at: Date.now() };
  lastEmailDelivery = entry;
  try {
    sessionStorage.setItem(EMAIL_DELIVERY_KEY, JSON.stringify(entry));
  } catch {
    /* private mode — the in-memory copy is enough for this tab */
  }
}

/** Which mailer sent the pending code for this address, or null when unknown. */
export function emailOtpDeliveryFor(email: string): EmailOtpDelivery | null {
  const wanted = email.trim().toLowerCase();
  const parse = (raw: string | null): EmailOtpDelivery | null => {
    if (!raw) return null;
    try {
      const parsed = JSON.parse(raw) as { email?: string; delivery?: string; at?: number };
      if (!parsed?.at || Date.now() - parsed.at > EMAIL_DELIVERY_TTL_MS) return null;
      if ((parsed.email || '').trim().toLowerCase() !== wanted) return null;
      return parsed.delivery === 'server' || parsed.delivery === 'supabase' ? parsed.delivery : null;
    } catch {
      return null;
    }
  };
  let stored: string | null = null;
  try {
    stored = sessionStorage.getItem(EMAIL_DELIVERY_KEY);
  } catch {
    stored = null;
  }
  return parse(stored) ?? parse(lastEmailDelivery ? JSON.stringify(lastEmailDelivery) : null);
}

/**
 * The still-fresh pending EMAIL login code, for restoring the code step after a
 * reload — same idea as lib/phoneOtpPending for SMS. Verification already
 * follows this record (`emailOtpDeliveryFor`); this only lets a form put the
 * visitor back on the step they were on instead of the start.
 */
export function pendingEmailOtpChallenge(): { email: string; delivery: EmailOtpDelivery; at: number } | null {
  const parse = (raw: string | null): { email: string; delivery: EmailOtpDelivery; at: number } | null => {
    if (!raw) return null;
    try {
      const parsed = JSON.parse(raw) as { email?: string; delivery?: string; at?: number };
      const email = (parsed?.email || '').trim().toLowerCase();
      const at = typeof parsed?.at === 'number' && Number.isFinite(parsed.at) ? parsed.at : 0;
      if (!email || !at || Date.now() - at > EMAIL_DELIVERY_TTL_MS) return null;
      if (parsed.delivery !== 'server' && parsed.delivery !== 'supabase') return null;
      return { email, delivery: parsed.delivery, at };
    } catch {
      return null;
    }
  };
  let stored: string | null = null;
  try {
    stored = sessionStorage.getItem(EMAIL_DELIVERY_KEY);
  } catch {
    stored = null;
  }
  return parse(stored) ?? parse(lastEmailDelivery ? JSON.stringify(lastEmailDelivery) : null);
}

/** Drop the record once the code has been spent (or the flow was abandoned). */
export function clearEmailOtpDelivery(): void {
  lastEmailDelivery = null;
  try {
    sessionStorage.removeItem(EMAIL_DELIVERY_KEY);
  } catch {
    /* nothing to clear */
  }
}

/**
 * True when an error means "that code is wrong/expired" rather than "this
 * route could not be reached". A wrong digit must NOT trigger the fallback
 * mailer — that would spend the other provider's rate limit on every typo.
 */
function isDefiniteCodeRejection(message?: string): boolean {
  const msg = String(message || '');
  if (!msg) return false;
  if (/rate|too many|security purposes|network|fetch|unreachable|timed out|timeout|server error|\b5\d\d\b/i.test(msg)) {
    return false;
  }
  return /invalid|expired|incorrect|not valid|mismatch|already been used|wrong code/i.test(msg);
}

/** The most useful of the route errors (skips the generic "try again" copy). */
function pickEmailOtpError(errors: string[]): string {
  const useful = errors.filter(
    (e) => e && !/could not send a code|could not text|try again in a little while/i.test(e)
  );
  return (useful[0] || errors.find(Boolean) || '').trim() || 'Could not send the login code.';
}

/** One attempt at mailing a login code, whichever provider made it. */
interface EmailSendAttempt {
  ok: boolean;
  error?: string;
  message?: string;
  devOtp?: string;
  smsUnavailable?: boolean;
}

/** Server-mailed login code (own provider, with Supabase fallback behind it). */
async function sendEmailOtpViaServer(email: string): Promise<EmailSendAttempt> {
  const data = await postJson<{
    ok: boolean;
    error?: string;
    message?: string;
    devOtp?: string;
    smsUnavailable?: boolean;
  }>('/api/auth/send-login-otp', { identifier: email, channel: 'email' });
  if (!data) return { ok: false, error: 'Could not reach the server. Please try again.' };
  if (data.ok === false) {
    return {
      ok: false,
      error: data.error || 'Failed to send login code.',
      smsUnavailable: data.smsUnavailable === true,
    };
  }
  return { ok: true, message: data.message, devOtp: data.devOtp };
}

// ---------------------------------------------------------------------------
// SIGN-UP CONFIRMATION CODES
//
// THE PERMANENT FIX for "Gmail par OTP hi nahi aata": on a Supabase deployment
// the sign-up step used to depend entirely on Supabase's own confirmation mail —
// a mailer that is hard-rate-limited (~2/hour/project) and whose DEFAULT
// "Confirm signup" template carries no `{{ .Token }}`, so the 6-digit code this
// app's confirm screen asks for is not even in the message. Both fixes used to
// be dashboard homework for the owner (custom SMTP + template editing).
//
// Instead, the server now mints the code itself and mails it through whatever
// transport the deployment already has (`POST /api/auth/send-signup-otp`, backed
// by EMAIL_API_KEY with Supabase's mailer as the fallback), and the code is
// redeemed at `POST /api/auth/confirm-signup-otp`, which marks the account
// confirmed through the Supabase admin API. No link to click, no template to
// edit, no mailer quota to fight — the same machinery the login-code flow has
// used since 2026-09-17.
// ---------------------------------------------------------------------------

/** The sign-up identity parked with a code request (mirrors SignupPayload). */
export interface SignupCodeMeta {
  name?: string;
  role?: string;
  accountType?: string;
  targetExam?: string;
  standardClass?: string;
  institutionName?: string;
  subject?: string;
  qualifications?: string;
  experience?: string;
  designation?: string;
  city?: string;
  /** The institute-side designation (the six keys) — see `src/lib/designations`. */
  instituteDesignation?: string;
}

/**
 * Defensive read of `channels.email`: unit tests (and any older config module)
 * mock `src/lib/config` without this field, and a `TypeError` there would break
 * sign-up itself. A missing answer means "no signal" → the caller keeps both
 * routes available.
 */
function serverEmailChannelAvailable(): boolean {
  try {
    return isServerEmailAvailable() === true;
  } catch {
    return false;
  }
}

/** POST /api/auth/send-signup-otp — mint + mail a 6-digit confirmation code. */
async function sendSignupOtpViaServer(
  email: string,
  meta?: SignupCodeMeta
): Promise<EmailSendAttempt & { delivery?: EmailOtpDelivery }> {
  const data = await postJson<{
    ok: boolean;
    error?: string;
    message?: string;
    devOtp?: string;
    deliveredVia?: string | null;
  }>('/api/auth/send-signup-otp', { email, profile: meta ?? {} });
  if (!data) return { ok: false, error: 'Could not reach the server. Please try again.' };
  if (data.ok === false) {
    return { ok: false, error: data.error || 'Could not send the sign-up code.' };
  }
  return {
    ok: true,
    message: data.message,
    devOtp: data.devOtp,
    // `deliveredVia: null` (development code, no provider) is still OUR code,
    // and our code is verified at our own endpoint.
    delivery: data.deliveredVia === 'supabase' ? 'supabase' : 'server',
  };
}

/**
 * Ask the server for a sign-up code and remember which mailer produced it —
 * the confirm screen verifies against that mailer (a code only exists at the
 * one that sent it). Best-effort by design: Supabase's own confirmation mail
 * still works when this fails, so a mail hiccup must never block sign-up.
 */
export async function requestSignupCode(
  email: string,
  meta?: SignupCodeMeta
): Promise<{ ok: boolean; delivery?: EmailOtpDelivery; message?: string; devOtp?: string; error?: string }> {
  const cleanEmail = email.trim().toLowerCase();
  const attempt = await sendSignupOtpViaServer(cleanEmail, meta);
  if (!attempt.ok) return { ok: false, error: attempt.error };
  if (attempt.delivery) rememberEmailOtpDelivery(cleanEmail, attempt.delivery);
  return { ok: true, delivery: attempt.delivery, message: attempt.message, devOtp: attempt.devOtp };
}

/** POST /api/auth/confirm-signup-otp — confirm the account + open a session. */
async function confirmSignupOtpViaServer(email: string, code: string): Promise<AuthResult> {
  const cleanEmail = email.trim().toLowerCase();
  // The device parks the typed identity at sign-up (`sc_pending_signup`). Send it
  // with the code so a server instance that lost the code record (serverless
  // cold start) can still stamp the account with the name/role the user typed.
  const parked = readPendingSignupFor(cleanEmail);
  const data = await postJson<{
    ok: boolean;
    error?: string;
    message?: string;
    user?: UserProfile | null;
    newAccount?: boolean;
    supabaseTokenHash?: string | null;
    supabaseRedirectTo?: string | null;
    appToken?: string | null;
    appRefreshToken?: string | null;
    appTokenExpiresAt?: number | null;
  }>('/api/auth/confirm-signup-otp', {
    email: cleanEmail,
    otp: code,
    ...(parked
      ? {
          profile: {
            name: parked.name,
            role: parked.role,
            accountType: parked.accountType,
            instituteDesignation: parked.instituteDesignation,
          },
        }
      : {}),
  });

  if (!data) return { ok: false, error: 'Could not reach the server. Please try again.' };
  if (data.ok === false) {
    return { ok: false, error: data.error || 'That code is invalid or has expired.' };
  }

  // Store the server-signed app session BEFORE the Supabase exchange, which can
  // fail silently — the API credential must not depend on it (same order as the
  // login-code flow).
  absorbLoginServerSession(data, data.user ?? null);

  let supabaseSessionReady = false;
  if (data.supabaseTokenHash && getStorageMode() === 'supabase') {
    const supabase = getSupabase();
    if (supabase) {
      const exchange = await exchangeMintedTokenHash(supabase, data.supabaseTokenHash);
      if (exchange.ok) supabaseSessionReady = true;
      else logger.warn('[auth] sign-up code: Supabase session exchange failed:', exchange.error);
    }
  }

  // With a real session in place, build/repair the profile row through the SAME
  // path every other confirmation uses — the server stamped name/role/exam onto
  // the account's metadata, so this produces the identical profile a
  // link-confirmed sign-up would have.
  let profile: UserProfile | null = data.user ?? null;
  if (supabaseSessionReady) {
    const supabase = getSupabase();
    if (supabase) {
      try {
        const { data: userData } = await supabase.auth.getUser();
        const authUser = userData?.user;
        if (authUser) {
          const ensured = await ensureProfile(
            authUser.id,
            authUser.email || cleanEmail,
            authUser.user_metadata
          );
          if (ensured) profile = ensured;
        }
      } catch (err) {
        logger.warn('[auth] sign-up code: profile hydration failed:', err);
      }
    }
  } else if (getStorageMode() === 'supabase' && data.user?.id) {
    // No Supabase session yet — keep a device session so a refresh does not drop
    // a user who just proved ownership of the inbox (upgrade retries on boot).
    try {
      writeFallbackSession(data.user, data.user.email || cleanEmail);
    } catch (err) {
      logger.warn('[auth] sign-up code: could not persist the device session:', err);
    }
  }

  clearPendingSignup(cleanEmail);
  return {
    ok: true,
    user: profile ?? undefined,
    newAccount: data.newAccount,
    message: data.message,
  };
}

/** Supabase's own mailer (native OTP flow). */
async function sendEmailOtpViaSupabase(
  supabase: NonNullable<ReturnType<typeof getSupabase>>,
  email: string
): Promise<EmailSendAttempt> {
  try {
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: { shouldCreateUser: true, emailRedirectTo: window.location.origin + '/' },
    });
    if (error) return { ok: false, error: error.message };
    return { ok: true, message: 'A 6-digit login code has been sent to your email.' };
  } catch (err) {
    return { ok: false, error: (err as Error)?.message || 'Failed to send login code.' };
  }
}

/**
 * Email login code, routed to a mailer that can actually deliver it.
 *
 * Order: the deployment's OWN mailer when `/api/public-config` reported one
 * (`channels.email`; it also covers the Supabase fallback server-side), else
 * Supabase's native OTP. Whichever succeeds is remembered, and a failure of one
 * route is retried on the other — so a Supabase rate limit no longer equals "no
 * code at all" on a deployment that has its own provider.
 */
async function requestEmailLoginOtp(email: string): Promise<{
  ok: boolean;
  error?: string;
  message?: string;
  devOtp?: string;
  delivery?: EmailOtpDelivery;
}> {
  const supabase = getStorageMode() === 'supabase' ? getSupabase() : null;

  // The server's own mailer is the better first hop when it exists; with no
  // signal (older deployment) keep the native Supabase route primary so nothing
  // regresses, and still fall back to the server when it refuses.
  const order: EmailOtpDelivery[] = isServerEmailAvailable()
    ? ['server', 'supabase']
    : ['supabase', 'server'];

  const errors: string[] = [];
  for (const route of order) {
    if (route === 'supabase' && !supabase) continue;
    const res: EmailSendAttempt =
      route === 'server'
        ? await sendEmailOtpViaServer(email)
        : await sendEmailOtpViaSupabase(supabase as NonNullable<ReturnType<typeof getSupabase>>, email);
    if (res.ok) {
      rememberEmailOtpDelivery(email, route);
      return {
        ok: true,
        message: res.message || 'A 6-digit login code has been sent to your email.',
        devOtp: res.devOtp,
        delivery: route,
      };
    }
    errors.push(String(res.error || ''));
  }

  if (!errors.length) return { ok: false, error: 'Supabase is not reachable.' };
  return { ok: false, error: pickEmailOtpError(errors) };
}

/** Request a login OTP via email or phone. */
export async function requestLoginOtp(
  identifier: string,
  channel: 'email' | 'phone'
): Promise<{
  ok: boolean;
  error?: string;
  message?: string;
  devOtp?: string;
  smsUnavailable?: boolean;
  delivery?: EmailOtpDelivery;
}> {
  // ── Email: two mailers can serve it — see requestEmailLoginOtp above ────────
  // Supabase's built-in service needs no Brevo/Resend key and auto-creates the
  // account on first verify; the deployment's own provider (when configured)
  // delivers to a Gmail inbox far more reliably than Supabase's default SMTP.
  if (channel === 'email') {
    const email = identifier.trim().toLowerCase();
    if (!email.includes('@')) return { ok: false, error: 'Please enter a valid email address.' };
    return requestEmailLoginOtp(email);
  }

  // ── Phone: server-side OTP (the providers send/verify themselves earlier) ────
  const data = await postJson<{
    ok: boolean;
    error?: string;
    message?: string;
    devOtp?: string;
    smsUnavailable?: boolean;
  }>('/api/auth/send-login-otp', { identifier, channel });
  if (!data) return { ok: false, error: 'Could not reach the server. Please try again.' };
  if (data.ok === false) {
    return {
      ok: false,
      error: data.error || 'Failed to send login code.',
      // Server's "no SMS channel exists" 503 carries this flag; the login UI
      // renders the owner setup guide for it instead of a bare retry loop.
      smsUnavailable: data.smsUnavailable === true,
    };
  }
  return { ok: true, message: data.message, devOtp: data.devOtp };
}

/**
 * Verify an email code at SUPABASE (`type: 'email'` verifies the code
 * `signInWithOtp` mailed and returns a real session). This is the verification
 * half of the 'supabase' delivery — see requestEmailLoginOtp.
 */
async function verifyEmailOtpViaSupabase(
  supabase: NonNullable<ReturnType<typeof getSupabase>>,
  email: string,
  code: string,
  /**
   * Which Supabase mail the code came from:
   *  • 'signup' — the "Confirm signup" template (what `auth.signUp` sends, and
   *               what a `{{ .Token }}` in that template delivers),
   *  • 'email'  — the "Magic Link" template, which is what GoTrue's
   *               `/auth/v1/otp` endpoint mails (the server's fallback).
   * The same 6-digit code is rejected by the wrong type, so the signup confirm
   * screen tries both rather than stranding a user whose mail came from the
   * other template.
   */
  type: 'signup' | 'email' = 'signup'
): Promise<AuthResult> {
  try {
    const { data, error } = await supabase.auth.verifyOtp({
      email,
      token: code.trim(),
      type,
    });
    if (error) return { ok: false, error: error.message || 'Invalid or expired login code.' };
    if (!data.user) return { ok: false, error: 'Verification failed. Please try again.' };

    // Ensure a profiles row exists for the signed-in (possibly brand-new) user.
    const profile = await ensureProfile(
      data.user.id,
      data.user.email || email,
      data.user.user_metadata
    );
    // The account is verified, so a parked sign-up payload for this address has
    // done its job — left in place it could rename the account on the next
    // hydration (there is exactly one account per email).
    clearPendingSignup(email.trim().toLowerCase());
    return { ok: true, user: profile || undefined };
  } catch (err) {
    return { ok: false, error: (err as Error)?.message || 'Verification failed.' };
  }
}

/**
 * Verify a login OTP through OUR server. This is the 'server' delivery (a code
 * the server's own mailer sent — and also the local/demo mode path), and it is
 * the only route for the phone channel: `POST /api/auth/verify-login-otp`
 * resolves the profile, mints the app session and hands back the one-time
 * Supabase token the client exchanges for a real session.
 */
async function verifyLoginOtpViaServer(
  identifier: string,
  code: string,
  channel: 'email' | 'phone'
): Promise<AuthResult> {
  // ── Fallback: server-side OTP (phone channel, or local/demo mode) ───────────
  const data = await postJson<{
    ok: boolean;
    error?: string;
    user?: UserProfile;
    newAccount?: boolean;
    // Single-use magic-link token minted by the server (only present when
    // Supabase is configured) to establish a real, persistent Supabase session.
    supabaseTokenHash?: string | null;
    supabaseRedirectTo?: string | null;
    // The server's own signed session — always present, and the ONLY credential
    // a phone OTP login or a backend-less deployment gets.
    appToken?: string | null;
    appRefreshToken?: string | null;
    appTokenExpiresAt?: number | null;
  }>('/api/auth/verify-login-otp', { identifier, otp: code, channel });

  if (!data) return { ok: false, error: 'Could not reach the server. Please try again.' };
  if (data.ok === false) return { ok: false, error: data.error || 'Invalid or expired login code.' };

  // Store the app session the server signed for this verified identity BEFORE
  // the Supabase exchange (which can fail silently) so the API credential never
  // depends on it.
  absorbLoginServerSession(data, data.user ?? null);

  // Exchange the server-minted, single-use token for a real Supabase session.
  // This is the secure replacement for "signInWithPassword with a dummy
  // password": the token is random, one-time, and never derivable from email.
  // Non-blocking — the app session still works if Supabase isn't configured.
  let supabaseSessionReady = false;
  if (data.supabaseTokenHash && getStorageMode() === 'supabase') {
    const supabase = getSupabase();
    if (supabase) {
      const exchange = await exchangeMintedTokenHash(supabase, data.supabaseTokenHash);
      if (exchange.ok) {
        supabaseSessionReady = true;
      } else {
        logger.warn('[auth] Supabase session exchange failed:', exchange.error);
      }
    }
  }

  // The server verified the code but could not hand back a Supabase session.
  // Persist the verified identity as a device session (same as the Google and
  // phone paths) so a refresh — and the session watchdog — do not drop a user
  // who just proved ownership of this inbox. `upgradeLocalSessionToSupabase()`
  // retries the bridge on every boot.
  if (!supabaseSessionReady && getStorageMode() === 'supabase' && data.user?.id) {
    try {
      writeFallbackSession(data.user, data.user.email || identifier.trim().toLowerCase());
      logger.warn(
        '[auth] no Supabase session from the OTP bridge — keeping a device session ' +
          '(it will be upgraded automatically on the next boot)'
      );
    } catch (err) {
      logger.warn('[auth] could not persist the device session:', err);
    }
  }

  return { ok: true, user: data.user, newAccount: data.newAccount };
}

/**
 * Verify a login OTP and sign in as the matched account.
 *
 * Verification follows the mailer that SENT the code (`emailOtpDeliveryFor`):
 * a code from our server's provider only exists in the server's store, and a
 * code from Supabase only exists inside Supabase — checking the wrong one fails
 * with "invalid code" for a code that arrived perfectly.
 *
 * When the route is unknown (a code requested before this build, a cleared
 * session) the native Supabase route is tried first, then the server. A route
 * that answers "wrong/expired code" ends the attempt — only a transport or
 * config failure moves on to the other mailer, so a typo never spends the
 * second provider's rate limit.
 */
export async function verifyLoginOtp(
  identifier: string,
  code: string,
  channel: 'email' | 'phone'
): Promise<AuthResult> {
  if (channel !== 'email') return verifyLoginOtpViaServer(identifier, code, channel);

  const email = identifier.trim().toLowerCase();
  const supabase = getStorageMode() === 'supabase' ? getSupabase() : null;
  const recorded = emailOtpDeliveryFor(email);
  const order: EmailOtpDelivery[] = recorded
    ? [recorded, recorded === 'server' ? 'supabase' : 'server']
    : supabase
      ? ['supabase', 'server']
      : ['server'];

  let firstFailure: AuthResult | null = null;
  for (const route of order) {
    if (route === 'supabase' && !supabase) continue;
    const res =
      route === 'supabase'
        ? await verifyEmailOtpViaSupabase(
            supabase as NonNullable<ReturnType<typeof getSupabase>>,
            email,
            code
          )
        : await verifyLoginOtpViaServer(identifier, code, channel);

    if (res.ok) {
      clearEmailOtpDelivery();
      return res;
    }
    if (!firstFailure) firstFailure = res;
    if (isDefiniteCodeRejection(res.error)) break;
  }

  return firstFailure ?? { ok: false, error: 'Could not verify the login code. Please request a new one.' };
}

/** Verify a sign-up confirmation code (email OTP). */
export async function verifyEmailOtp(email: string, code: string): Promise<AuthResult> {
  const cleanEmail = email.trim().toLowerCase();

  if (getStorageMode() === 'supabase') {
    const supabase = getSupabase();
    if (!supabase) return { ok: false, error: 'Supabase is not reachable.' };

    /**
     * A sign-up can legitimately have TWO mails in flight: ours (a 6-digit code
     * the confirm screen accepts, minted by /api/auth/send-signup-otp) and
     * Supabase's own confirmation mail. Each is verified by a different route,
     * and a code from one is rejected by the other — so try the recorded route
     * FIRST (never spend the wrong provider's rate limit on the common path) and
     * then the remaining ones. Unlike the login flow, a "wrong code" answer does
     * NOT end the chain: here the user has been told to check their inbox, and a
     * flat "invalid code" for a code that arrived is exactly the dead end this
     * whole flow exists to remove.
     */
    const supabaseAttempt = (type: 'signup' | 'email') => () =>
      verifyEmailOtpViaSupabase(supabase, cleanEmail, code, type);
    const serverAttempt = () => confirmSignupOtpViaServer(cleanEmail, code);

    const recorded = emailOtpDeliveryFor(cleanEmail);
    const attempts: Array<() => Promise<AuthResult>> =
      recorded === 'server'
        ? [serverAttempt, supabaseAttempt('signup'), supabaseAttempt('email')]
        : recorded === 'supabase'
          ? [supabaseAttempt('email'), supabaseAttempt('signup'), serverAttempt]
          : [supabaseAttempt('signup'), supabaseAttempt('email'), serverAttempt];

    let firstFailure: AuthResult | null = null;
    for (const attempt of attempts) {
      const res = await attempt();
      if (res.ok) {
        clearEmailOtpDelivery();
        return res;
      }
      if (!firstFailure) firstFailure = res;
    }
    return (
      firstFailure ?? {
        ok: false,
        error: 'Could not verify the confirmation code. Please request a new one.',
      }
    );
  }

  // Local/demo mode: validate the code minted at sign-up (or by a resend).
  // A wrong code is rejected, an expired code is rejected, five wrong tries
  // invalidate it — and ONLY a correct code writes the session and confirms
  // the account. The dashboard gate is real here, not decorative.
  const accounts = readDemoAccounts();
  const record = accounts[cleanEmail];

  const verdict = checkLocalCode(confirmKey(cleanEmail), code);
  if (!verdict.ok) {
    // Already confirmed (legacy account or re-verification): the password is
    // the only way in — a code was never (or no longer) requested.
    if (record && record.confirmed && /No code was requested/i.test(verdict.error)) {
      const restored = restoreLocalSession();
      if (restored && restored.email === cleanEmail) return { ok: true, user: restored };
      return { ok: false, error: 'This account is already confirmed — sign in with your password.' };
    }
    return { ok: false, error: verdict.error };
  }

  // Correct code: confirm the account and write the session.
  if (!record) {
    return { ok: false, error: 'Account not found. Please sign up again.' };
  }
  accounts[cleanEmail] = { ...record, confirmed: true };
  writeDemoAccounts(accounts);
  writeSession(JSON.stringify({ mode: 'local', profile: record.profile, email: cleanEmail }));
  clearPendingSignup(cleanEmail);
  // The account is confirmed, so the API may now vouch for it too. Sign-up
  // already registered it with its password (and stored the session); this call
  // covers the legacy path where the record predates the server registry, and
  // re-mints a token if the earlier one was dropped.
  await syncServerSession(record.profile);
  return { ok: true, user: record.profile };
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
): Promise<{ ok: boolean; message?: string; error?: string; devOtp?: string }> {
  const cleanEmail = email.trim().toLowerCase();

  // Local/demo mode: no mailbox exists — mint a fresh code and surface it as
  // the demo inbox chip instead of pretending an email was dispatched.
  if (getStorageMode() !== 'supabase') {
    const record = readDemoAccounts()[cleanEmail];
    if (!record) return { ok: false, error: 'No account found for this email.' };
    if (record.confirmed) {
      return { ok: true, message: 'This account is already confirmed — just sign in.' };
    }
    const code = issueLocalConfirmationCode(cleanEmail);
    return {
      ok: true,
      message: `A new confirmation code was issued for ${cleanEmail}.`,
      devOtp: code,
    };
  }

  // Supabase mode: two mailers can send a confirmation code — ours (a 6-digit
  // code the confirm screen accepts, via /api/auth/send-signup-otp) and
  // Supabase's own resend (the link mail). Whichever route sent the FIRST code
  // stays first, so a resend replaces the mail the user is actually looking at;
  // the other is the fallback when one refuses.
  const recorded = emailOtpDeliveryFor(cleanEmail);
  const order: EmailOtpDelivery[] =
    recorded === 'supabase'
      ? ['supabase', 'server']
      : serverEmailChannelAvailable() || recorded === 'server'
        ? ['server', 'supabase']
        : ['supabase', 'server'];

  const errors: string[] = [];
  for (const route of order) {
    if (route === 'server') {
      const res = await requestSignupCode(cleanEmail);
      if (res.ok) return { ok: true, message: res.message, devOtp: res.devOtp };
      errors.push(String(res.error || ''));
      continue;
    }
    const data = await postJson<{ ok: boolean; message?: string; error?: string }>(
      '/api/auth/resend-verification',
      { email: cleanEmail }
    );
    if (!data) {
      errors.push('Could not reach the server. Please try again.');
      continue;
    }
    if (data.ok === false) {
      errors.push(String(data.error || 'Could not resend email.'));
      continue;
    }
    return { ok: true, message: data.message };
  }

  return {
    ok: false,
    error: pickEmailOtpError(errors) || 'Could not resend the confirmation code.',
  };
}

// ---------------------------------------------------------------------------
// Contact linking — add the missing email / phone to a signed-in profile
// ---------------------------------------------------------------------------
//
// An account created with an email can later attach a mobile number, and a
// phone-created account can later attach an email. Both go through the same
// real code gate (localOtp): the value is only written to the profile after
// the 6-digit code is accepted, so nobody can attach a number/mailbox they do
// not hold. Demo/local mode only — with a Supabase backend the mailbox and
// SMS providers own verification and this returns an explicit notice.

const linkKey = (kind: 'email' | 'phone', value: string) => `link:${kind}:${value}`;

function normalizeLinkValue(kind: 'email' | 'phone', raw: string): { ok: true; value: string } | { ok: false; error: string } {
  if (kind === 'email') {
    const value = raw.trim().toLowerCase();
    if (!value.includes('@') || value.length < 5) return { ok: false, error: 'Enter a valid email address.' };
    return { ok: true, value };
  }
  const n = normalizePhoneE164(raw);
  if (!n.ok) return { ok: false, error: n.error };
  return { ok: true, value: n.value };
}

export interface LinkResult {
  ok: boolean;
  error?: string;
  /** Demo inbox code (local mode only — there is no real mailbox/SMS). */
  devOtp?: string;
  /** The profile with the newly attached contact. */
  user?: UserProfile;
}

/** Issue a verification code for attaching a contact to the signed-in profile. */
export async function sendContactLinkCode(kind: 'email' | 'phone', raw: string): Promise<LinkResult> {
  if (getStorageMode() !== 'local') {
    return { ok: false, error: 'Contact linking runs on demo deployments; on Supabase use the provider dashboard.' };
  }
  const n = normalizeLinkValue(kind, raw);
  if (!n.ok) return { ok: false, error: n.error };
  if (kind === 'email' && readDemoAccounts()[n.value]) {
    return { ok: false, error: 'That email already belongs to an account — sign in with it instead.' };
  }
  return { ok: true, devOtp: issueLocalCode(linkKey(kind, n.value)) };
}

/** Validate the code and attach the contact to the signed-in profile. */
export async function confirmContactLink(kind: 'email' | 'phone', raw: string, code: string): Promise<LinkResult> {
  if (getStorageMode() !== 'local') {
    return { ok: false, error: 'Contact linking runs on demo deployments; on Supabase use the provider dashboard.' };
  }
  const n = normalizeLinkValue(kind, raw);
  if (!n.ok) return { ok: false, error: n.error };

  const verdict = checkLocalCode(linkKey(kind, n.value), code);
  if (!verdict.ok) return { ok: false, error: verdict.error };

  const rawSession = readSession();
  const session = ((): { mode?: string; profile?: UserProfile; email?: string } | null => {
    try {
      return rawSession ? (JSON.parse(rawSession) as { mode?: string; profile?: UserProfile; email?: string }) : null;
    } catch {
      return null;
    }
  })();
  if (!session || session.mode !== 'local' || !session.profile) {
    return { ok: false, error: 'Sign in first, then add your contact details.' };
  }

  const profile: UserProfile = { ...session.profile };
  const accounts = readDemoAccounts();
  const registryKey = session.email || '';

  if (kind === 'email') {
    profile.email = n.value;
    // Phone-created accounts live under `phone:<digits>`; the email becomes the key.
    if (registryKey && accounts[registryKey]) {
      accounts[n.value] = { ...accounts[registryKey], profile, confirmed: true };
      if (registryKey !== n.value) delete accounts[registryKey];
      writeDemoAccounts(accounts);
    }
    writeSession(JSON.stringify({ ...session, profile, email: n.value }));
  } else {
    profile.phone = n.value;
    if (registryKey && accounts[registryKey]) {
      accounts[registryKey] = { ...accounts[registryKey], profile };
      writeDemoAccounts(accounts);
    }
    writeSession(JSON.stringify({ ...session, profile }));
  }
  return { ok: true, user: profile };
}

/** Change the signed-in user's password. */
export async function updatePassword(newPassword: string): Promise<{ ok: boolean; error?: string }> {
  // QA-STU-03: the policy belongs to the SERVICE, not to whichever form called
  // it. Both local mode (which just re-hashes the string) and Supabase (whose
  // project config may allow 6 chars) used to accept anything a UI let through,
  // so an account could end up with a password the app itself refuses to create.
  const check = validatePassword(newPassword);
  if (!check.valid) return { ok: false, error: check.message };

  if (getStorageMode() !== 'supabase') {
    // No server credential, but the local registry holds a digest — rotate it so
    // a "changed" password is not silently ignored on the next sign-in.
    const email = readSessionEmail();
    if (email && newPassword) {
      const accounts = readDemoAccounts();
      const record = accounts[email];
      if (record) {
        await saveDemoAccount(email, record.profile, newPassword, record);
      }
    }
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

// ---------------------------------------------------------------------------
// Account deletion — verified wipe (GDPR Right to Erasure)
//
// Deleting an account ALWAYS proves ownership first: either a 6-digit OTP sent
// to the account's OWN email/phone, or the current password. Only then is the
// wipe allowed to run:
//
//   • Supabase mode → the server burns a single-use `deleteToken` and
//     hard-deletes every owned row, the profile row and the auth user itself
//     (DELETE /api/auth/account). Nothing remains to log back in with.
//   • Local/demo mode → there is no server, so the registry record, the
//     session and every per-user bucket are purged on this device instead.
// ---------------------------------------------------------------------------

function readDeleteCsrfCookie(): string {
  if (typeof document === 'undefined' || typeof document.cookie !== 'string') return '';
  for (const part of document.cookie.split(';')) {
    const eq = part.indexOf('=');
    if (eq <= 0) continue;
    if (part.slice(0, eq).trim() === 'sc_csrf') {
      try {
        return decodeURIComponent(part.slice(eq + 1).trim());
      } catch {
        return part.slice(eq + 1).trim();
      }
    }
  }
  return '';
}

/** POST/DELETE with Bearer + CSRF headers and one automatic 401 token recovery. */
async function authedFetch<T = Record<string, unknown>>(
  path: string,
  method: 'POST' | 'DELETE',
  token: string,
  body?: unknown
): Promise<T | null> {
  const sendOnce = async (bearer: string): Promise<{ status: number; data: T | null } | null> => {
    try {
      const csrf = readDeleteCsrfCookie();
      const headers: Record<string, string> = {
        ...JSON_HEADERS,
        Authorization: `Bearer ${bearer}`,
      };
      if (csrf) headers['X-CSRF-Token'] = csrf;
      const res = await fetch(path, {
        method,
        credentials: 'same-origin',
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      const data = (await res.json().catch(() => null)) as T | null;
      return { status: res.status, data };
    } catch {
      return null;
    }
  };

  const first = await sendOnce(token);
  if (!first) return null;
  if (first.status !== 401) return first.data;

  // One-shot recovery when a tab slept past token expiry right before clicking
  // "Send code" / "Delete account".
  const refreshed = await getDeleteAuthToken({ forceRefresh: true });
  if (refreshed && refreshed !== token) {
    const second = await sendOnce(refreshed);
    if (second) return second.data;
  }
  return first.data;
}

/**
 * The current Bearer token for `/api/auth/delete-account/*` and `DELETE /api/auth/account`.
 *
 * `server.ts`'s `authedDeleteUser` accepts BOTH Supabase JWTs and signed `scs1.`
 * server app-sessions (`resolveAppUser`). Supporting both here fixes a live bug
 * where Mobile OTP, Email OTP, and Firebase-Google fallback users only held an
 * `scs1.` session (no Supabase JWT), causing `getDeleteAuthToken()` to return
 * `null` ("Your session has expired") on a freshly signed-in account.
 */
async function getDeleteAuthToken(opts: { forceRefresh?: boolean } = {}): Promise<string | null> {
  const supabase = getSupabase();
  if (supabase) {
    try {
      const { data: initial } = await supabase.auth.getSession();
      let session = initial.session;
      const nowSec = Math.floor(Date.now() / 1000);
      const expiringSoon =
        Boolean(session?.expires_at) && Number(session?.expires_at) <= nowSec + 60;

      if (session?.refresh_token && (opts.forceRefresh || expiringSoon)) {
        const { data: refreshed } = await supabase.auth.refreshSession();
        if (refreshed.session) session = refreshed.session;
      }

      if (session?.access_token) {
        const { data: userData, error: userError } = await supabase.auth.getUser(session.access_token);
        if (!userError && userData?.user) {
          return session.access_token;
        }
        if (session.refresh_token) {
          const { data: retried } = await supabase.auth.refreshSession();
          if (retried.session?.access_token) {
            return retried.session.access_token;
          }
        }
      }
    } catch {
      /* fall through to server app-session token */
    }
  }

  // Fallback: server-issued `scs1.` session (used by OTP, phone, Firebase fallback,
  // and backend-less local auth).
  try {
    if (opts.forceRefresh) {
      const recovered = await recoverServerToken();
      if (recovered) return recovered;
    }
    const ensured = await ensureServerToken();
    if (ensured) return ensured;
    const stored = readStoredServerSession();
    if (serverTokenIsValid(stored) && stored?.token) return stored.token;
  } catch {
    /* ignore */
  }
  return null;
}

const normalizeDeleteContact = (channel: 'email' | 'phone', contact: string): string => {
  const clean = String(contact || '').trim();
  if (channel === 'email' || clean.includes('@')) return clean.toLowerCase();
  const n = normalizePhoneE164(clean);
  return n.ok ? n.value : clean;
};

const deleteCodeKey = (channel: 'email' | 'phone', contact: string) =>
  `delete:${channel}:${normalizeDeleteContact(channel, contact)}`;

/**
 * Latest signed `scdo1.` OTP challenge token per `(channel, normalisedContact)`.
 * Kept across resends on failure so a 429 cooldown never drops the active
 * challenge token for the code already in the user's inbox.
 */
const deleteChallengeCache = new Map<string, string>();

export function __clearDeleteChallengeCacheForTests(): void {
  deleteChallengeCache.clear();
}

export interface DeleteCodeResult {
  ok: boolean;
  error?: string;
  message?: string;
  /** Demo inbox code (local mode only — there is no real mailbox/SMS). */
  devOtp?: string;
  /** Set to `'supabase'` when Supabase Auth mailed the OTP (2-minute GoTrue TTL). */
  deliveredVia?: 'supabase';
}

export interface DeleteVerificationResult {
  ok: boolean;
  error?: string;
  /**
   * Single-use server permit for DELETE /api/auth/account. Only set in
   * Supabase mode — local mode has no server to present it to.
   */
  deleteToken?: string;
}

/**
 * Send a 6-digit account-deletion OTP to the account's OWN email/phone.
 * The server refuses any contact that is not stored on the signed-in account.
 */
export async function sendDeleteAccountCode(
  contact: string,
  channel: 'email' | 'phone'
): Promise<DeleteCodeResult> {
  const clean = contact.trim();
  if (!clean) return { ok: false, error: 'No contact address found on your account.' };

  // --- Local/demo mode: mint the code on-device (demo-inbox convention) ---
  if (getStorageMode() !== 'supabase') {
    if (channel === 'email') {
      if (!clean.includes('@') || clean.length < 5) return { ok: false, error: 'Enter a valid email address.' };
      return { ok: true, devOtp: issueLocalCode(deleteCodeKey('email', clean)) };
    }
    const n = normalizePhoneE164(clean);
    if (!n.ok) return { ok: false, error: n.error };
    return { ok: true, devOtp: issueLocalCode(deleteCodeKey('phone', n.value)) };
  }

  const normalizedContact = normalizeDeleteContact(channel, clean);
  if (channel === 'phone' && !normalizedContact.startsWith('+')) {
    const n = normalizePhoneE164(clean);
    if (!n.ok) return { ok: false, error: n.error };
  }

  // --- Supabase mode: the server delivers a real email/SMS ---
  const token = await getDeleteAuthToken();
  if (!token) {
    return { ok: false, error: 'Your session has expired. Sign in again and retry.' };
  }
  const data = await authedFetch<{
    ok: boolean;
    error?: string;
    message?: string;
    devOtp?: string;
    deliveredVia?: 'supabase';
    challengeToken?: string;
  }>('/api/auth/delete-account/send-code', 'POST', token, {
    contact: normalizedContact,
    channel,
  });
  if (!data) return { ok: false, error: 'Could not reach the server. Please try again.' };
  if (data.ok === false) return { ok: false, error: data.error || 'Could not send deletion code.' };
  if (typeof data.challengeToken === 'string' && data.challengeToken) {
    deleteChallengeCache.set(deleteCodeKey(channel, normalizedContact), data.challengeToken);
  }
  return {
    ok: true,
    message: data.message,
    devOtp: data.devOtp,
    deliveredVia: data.deliveredVia,
  };
}

/**
 * Verify the deletion OTP. In Supabase mode a successful check returns the
 * single-use `deleteToken` the wipe endpoint demands.
 */
export async function verifyDeleteAccountCode(
  contact: string,
  channel: 'email' | 'phone',
  code: string
): Promise<DeleteVerificationResult> {
  const digits = normalizeOtpDigits(code);
  if (digits.length !== 6) {
    return { ok: false, error: 'Enter the 6-digit code.' };
  }

  if (getStorageMode() !== 'supabase') {
    const key = deleteCodeKey(channel, contact);
    const verdict = checkLocalCode(key, digits);
    if (!verdict.ok) return { ok: false, error: verdict.error };
    return { ok: true };
  }

  const token = await getDeleteAuthToken();
  if (!token) {
    return { ok: false, error: 'Your session has expired. Sign in again and retry.' };
  }
  const normalizedContact = normalizeDeleteContact(channel, contact);
  const cacheKey = deleteCodeKey(channel, normalizedContact);
  const challengeToken = deleteChallengeCache.get(cacheKey);
  const data = await authedFetch<{ ok: boolean; error?: string; deleteToken?: string }>(
    '/api/auth/delete-account/verify-code',
    'POST',
    token,
    {
      contact: normalizedContact,
      channel,
      code: digits,
      ...(challengeToken ? { challengeToken } : {}),
    }
  );
  if (!data) return { ok: false, error: 'Could not reach the server. Please try again.' };
  if (data.ok === false || !data.deleteToken) {
    return { ok: false, error: data.error || 'Verification failed.' };
  }
  deleteChallengeCache.delete(cacheKey);
  return { ok: true, deleteToken: data.deleteToken };
}

/**
 * Verify the CURRENT password as the deletion proof. In Supabase mode the
 * check runs inside Supabase Auth on the server and returns the wipe permit;
 * in local mode the registry digest is compared on-device.
 */
export async function verifyDeleteAccountPassword(password: string): Promise<DeleteVerificationResult> {
  if (!password) return { ok: false, error: 'Please enter your current password.' };

  if (getStorageMode() !== 'supabase') {
    const email = readSessionEmail();
    if (!email) return { ok: false, error: 'No signed-in account found.' };
    const record = readDemoAccounts()[email];
    if (!record || !record.hash) {
      return {
        ok: false,
        error: 'This account has no password (OTP / Google sign-in). Confirm with the OTP code instead.',
      };
    }
    const match = await findDemoAccount(email, password);
    if (!match) return { ok: false, error: 'Incorrect password.' };
    return { ok: true };
  }

  const token = await getDeleteAuthToken();
  if (!token) {
    return { ok: false, error: 'Your session has expired. Sign in again and retry.' };
  }
  const data = await authedFetch<{ ok: boolean; error?: string; deleteToken?: string }>(
    '/api/auth/delete-account/verify-password',
    'POST',
    token,
    { password }
  );
  if (!data) return { ok: false, error: 'Could not reach the server. Please try again.' };
  if (data.ok === false || !data.deleteToken) {
    return { ok: false, error: data.error || 'Verification failed.' };
  }
  return { ok: true, deleteToken: data.deleteToken };
}

/**
 * Run the server-side wipe (Supabase mode). Burns `deleteToken` and deletes
 * every owned row, the profile row and the auth user. Best-effort failures are
 * reported in `failures` but the account itself is still gone.
 */
export async function deleteAccountOnServer(
  deleteToken: string
): Promise<{
  ok: boolean;
  error?: string;
  failures?: string[];
  /** Rows erased, auth identity survived — the account still exists. */
  partial?: boolean;
  /** Fresh single-use permit minted on partial failure so Phase 2 can retry. */
  retryDeleteToken?: string;
  /** The deployment cannot delete accounts at all (no service-role key). */
  unavailable?: boolean;
  /** Server-defined reason code (e.g. DELETE_PERMIT_INVALID). */
  code?: string;
}> {
  const token = await getDeleteAuthToken();
  if (!token) {
    return { ok: false, error: 'Your session has expired. Sign in again and retry.' };
  }
  const data = await authedFetch<{
    ok: boolean;
    error?: string;
    code?: string;
    failures?: string[];
    partial?: boolean;
    retryDeleteToken?: string;
  }>('/api/auth/account', 'DELETE', token, { deleteToken });
  if (!data) return { ok: false, error: 'Could not reach the server. Please try again.' };
  if (data.ok === false) {
    // `partial` = the rows were erased but the auth identity survived. The
    // account still exists, so the caller must NOT sign out and claim success.
    return {
      ok: false,
      partial: data.partial === true,
      retryDeleteToken:
        typeof data.retryDeleteToken === 'string' && data.retryDeleteToken
          ? data.retryDeleteToken
          : undefined,
      unavailable: data.code === 'DELETE_UNAVAILABLE',
      code: data.code,
      error: data.error || 'Account deletion failed.',
      failures: data.failures,
    };
  }
  return { ok: true, failures: data.failures };
}

/**
 * True when the signed-in local account has a password digest in the registry
 * (email + password sign-ups do; phone/Google OTP accounts do not). The delete
 * dialog uses this to decide whether to offer the password option.
 */
export function localAccountHasPassword(): boolean {
  const email = readSessionEmail();
  if (!email) return false;
  const record = readDemoAccounts()[email];
  return Boolean(record && record.hash);
}

/**
 * Purge EVERY registry record that belongs to `profile` — the email key, the
 * phone key and the Google key. Without this a \"deleted\" local account could
 * simply sign straight back in with its old credentials.
 */
export function purgeLocalAccountRecords(profile: UserProfile): void {
  const accounts = readDemoAccounts();
  const emailKey = (profile.email || '').trim().toLowerCase();
  const phoneDigits = (profile.phone || '').replace(/\D/g, '');
  let changed = false;
  for (const key of Object.keys(accounts)) {
    const rec = accounts[key];
    if (emailKey && key === emailKey) {
      delete accounts[key];
      changed = true;
      continue;
    }
    if (phoneDigits && key === `phone:${phoneDigits}`) {
      delete accounts[key];
      changed = true;
      continue;
    }
    // Google-keyed and legacy entries match by the stored profile id.
    if (rec?.profile?.id && rec.profile.id === profile.id) {
      delete accounts[key];
      changed = true;
    }
  }
  if (changed) writeDemoAccounts(accounts);
}

/**
 * F5: scrub a departing account from every OTHER profile's link state.
 *
 * Deletion used to remove only the departing rows — the counterpart kept its
 * accepted `sentChildRequests` entry + `linkedChildIds` code forever, so the
 * parent mirror (which renders purely from link state and never re-validates
 * existence) showed the deleted child as a ghost: 0% progress, chat to
 * nobody. Returns how many counterpart rows were touched.
 */
/* the cross-account chat mirroring
 * (`mirrorChatToLocalPeer` in AppContext) drops MY channel row and MY messages
 * into every peer's bucket — `sc_channels_<peer>`, `sc_chatMessages_<peer>` —
 * and study groups / institution rosters reference peers by account id too.
 * Deleting an account cleared its OWN keys, but the peer-side copies survived:
 * ghost channel members (with unread badges), phantom study-group members and
 * departed teachers parked on a campus roster. This scrubs my id from every
 * other local account's namespaces — best-effort, same contract as the server
 * wipe (a throwing key never aborts the others). */
function scrubSelfFromPeerBuckets(myId: string): number {
  let touched = 0;
  const peers = new Set<string>();
  try {
    for (const rec of Object.values(readDemoAccounts())) {
      const id = (rec as { profile?: { id?: string } } | undefined)?.profile?.id;
      if (typeof id === 'string' && id && id !== myId) peers.add(id);
    }
  } catch {
    /* registry unreadable — nothing to scrub */
  }
  for (const peer of peers) {
    // --- channels + their mirrored messages ---
    try {
      const chanKey = `sc_channels_${peer}`;
      const rows = JSON.parse(localStorage.getItem(chanKey) || '[]') as Array<{
        id?: string; participantIds?: string[]; moderatorId?: string;
      }>;
      if (Array.isArray(rows) && rows.length > 0) {
        const soloDmIds: string[] = [];
        let changed = false;
        const kept = rows
          .map((ch) => {
            const parts = Array.isArray(ch?.participantIds) ? ch.participantIds : [];
            if (parts.length <= 2 && parts.includes(myId)) {
              if (ch?.id) soloDmIds.push(ch.id);
              changed = true;
              return null; // the DM dies with one of its two members — parity with the server wipe
            }
            const isMember = parts.includes(myId);
            const isMod = ch?.moderatorId === myId;
            if (!isMember && !isMod) return ch;
            changed = true;
            return {
              ...ch,
              ...(isMember ? { participantIds: parts.filter((x) => x !== myId) } : {}),
              ...(isMod ? { moderatorId: undefined } : {}),
            };
          })
          .filter(Boolean);
        if (changed) {
          localStorage.setItem(chanKey, JSON.stringify(kept));
          touched++;
          const msgKey = `sc_chatMessages_${peer}`;
          try {
            const buckets = JSON.parse(localStorage.getItem(msgKey) || '{}') as Record<string, unknown>;
            if (buckets && typeof buckets === 'object' && !Array.isArray(buckets)) {
              let msgChanged = false;
              for (const id of soloDmIds) {
                if (buckets[id]) { delete buckets[id]; msgChanged = true; }
              }
              for (const key of Object.keys(buckets)) {
                const list = Array.isArray(buckets[key]) ? (buckets[key] as Array<{ senderId?: string }>) : null;
                if (!list) continue;
                const keptList = list.filter((m) => m?.senderId !== myId);
                if (keptList.length !== list.length) { buckets[key] = keptList; msgChanged = true; }
              }
              if (msgChanged) localStorage.setItem(msgKey, JSON.stringify(buckets));
            }
          } catch { /* messages untouched; the channel scrub already landed */ }
        }
      }
    } catch { /* private mode / quota */ }
    // --- joined study groups: no phantom member ---
    try {
      const gKey = `sc_studyGroups_${peer}`;
      const groups = JSON.parse(localStorage.getItem(gKey) || '[]') as Array<{
        memberIds?: string[]; members?: Array<{ id?: string }>;
      }>;
      if (Array.isArray(groups) && groups.length > 0) {
        let gChanged = false;
        const next = groups.map((g) => {
          const ids = Array.isArray(g?.memberIds) ? g.memberIds : null;
          const mem = Array.isArray(g?.members) ? g.members : null;
          const nIds = ids ? ids.filter((x) => x !== myId) : ids;
          const nMem = mem ? mem.filter((m) => m?.id !== myId) : mem;
          if ((ids && nIds && nIds.length !== ids.length) || (mem && nMem && nMem.length !== mem.length)) {
            gChanged = true;
            return { ...g, ...(nIds ? { memberIds: nIds } : {}), ...(nMem ? { members: nMem } : {}) };
          }
          return g;
        });
        if (gChanged) {
          localStorage.setItem(gKey, JSON.stringify(next));
          touched++;
        }
      }
    } catch { /* ignore */ }
    // --- institution rosters on the peer's own campus record ---
    try {
      const iKey = `sc_institution_${peer}`;
      const inst = JSON.parse(localStorage.getItem(iKey) || 'null') as {
        enrolledTeachers?: Array<{ teacherId?: string }>;
        enrolledStudents?: Array<{ studentId?: string }>;
        batches?: Array<{ teacherId?: string; teacherName?: string }>;
      } | null;
      if (inst && typeof inst === 'object') {
        let iChanged = false;
        const et = Array.isArray(inst.enrolledTeachers) ? inst.enrolledTeachers : null;
        if (et) {
          const n = et.filter((r) => r?.teacherId !== myId);
          if (n.length !== et.length) { inst.enrolledTeachers = n; iChanged = true; }
        }
        const es = Array.isArray(inst.enrolledStudents) ? inst.enrolledStudents : null;
        if (es) {
          const n = es.filter((r) => r?.studentId !== myId);
          if (n.length !== es.length) { inst.enrolledStudents = n; iChanged = true; }
        }
        const bs = Array.isArray(inst.batches) ? inst.batches : null;
        if (bs) {
          let bChanged = false;
          const nb = bs.map((b) => {
            if (b && b.teacherId === myId) {
              bChanged = true;
              // '' is this app's documented "Unassigned" marker (see Batch type).
              return { ...b, teacherId: '', teacherName: 'Unassigned' };
            }
            return b;
          });
          if (bChanged) inst.batches = nb;
          iChanged = iChanged || bChanged;
        }
        if (iChanged) {
          localStorage.setItem(iKey, JSON.stringify(inst));
          touched++;
        }
      }
    } catch { /* ignore */ }
  }
  return touched;
}

export function purgeLinkCounterparts(profile: UserProfile): number {
  const myCode = (profile.schoolConnectId || '').trim().toUpperCase();
  const myId = profile.id;
  if (!myCode && !myId) return 0;
  const accounts = readDemoAccounts();
  let touched = 0;
  for (const [key, rec] of Object.entries(accounts)) {
    const p = rec.profile;
    if (!p || p.id === myId) continue;
    let changed = false;
    // Somebody's parent-side entries pointing at me as the child.
    const sent = (p.sentChildRequests || []).filter((r) => {
      const hit =
        (r.childId || '').trim().toUpperCase() === myCode ||
        (r.studentSchoolConnectId || '').trim().toUpperCase() === myCode;
      if (hit) changed = true;
      return !hit;
    });
    // Somebody's student-side incoming entries from/about me.
    const incoming = (p.incomingChildRequests || []).filter((r) => {
      const hit =
        (myId !== '' && r.parentId === myId) ||
        (r.parentSchoolConnectId || '').trim().toUpperCase() === myCode;
      if (hit) changed = true;
      return !hit;
    });
    // Roster codes.
    const linked = (p.linkedChildIds || []).filter((c) => {
      const hit = (c || '').trim().toUpperCase() === myCode;
      if (hit) changed = true;
      return !hit;
    });
    if (changed) {
      accounts[key] = {
        ...rec,
        profile: { ...p, sentChildRequests: sent, incomingChildRequests: incoming, linkedChildIds: linked },
        updatedAt: new Date().toISOString(),
      };
      touched++;
    }
  }
  if (touched) writeDemoAccounts(accounts);
  // S-3 parity: also scrub me out of every peer's mirrored buckets/rosters.
  if (myId) touched += scrubSelfFromPeerBuckets(myId);
  return touched;
}

/** Forget the pending sign-up payload (account-deletion hygiene). */
/**
 * Drop the parked signup payload. Pass an email to only clear when the parked
 * payload belongs to THAT address (a shared device may park address B while
 * address A's flow is still mid-flight — an unconditional clear would eat it).
 */
export function clearPendingSignup(emailToMatch?: string): void {
  try {
    if (emailToMatch !== undefined) {
      const pending = readPendingSignup();
      if (!pending || pending.email.trim().toLowerCase() !== emailToMatch.trim().toLowerCase()) return;
    }
    localStorage.removeItem(PENDING_SIGNUP_KEY);
  } catch {
    /* ignore */
  }
}

// ---------------------------------------------------------------------------
// Typed helper API for auth components (email + password, and phone OTP)
// ---------------------------------------------------------------------------
//
// `signup` / `signin` above are the app-facing flows: they validate, persist the
// profile row, honour "remember me", and translate Supabase errors into UI text.
// The helpers below are the thin, strictly-typed primitives those flows (and any
// new component) sit on, so nothing has to reach into `getSupabase()` directly.
//
// Deliberate choices:
//   - They THROW a typed AuthError instead of returning `{data, error}`, so a
//     forgotten error check becomes an unhandled rejection the console shows,
//     rather than a silent `undefined.session`.
//   - They never invent a credential. There is no "password built by prefixing
//     the public Firebase UID" derivation anywhere in this repo: a UID is
//     public-ish data (ID tokens, REST responses, analytics exports), so such a
//     password is a back door that lets anyone sign in as anyone. Phone sign-in
//     goes through src/services/phoneAuthService.ts, which exchanges a
//     short-lived, signature-verified ID token instead. The guard test in
//     src/lib/__tests__/bugSweep.test.ts fails the build if that pattern returns.

export interface SupabaseAuthData {
  session: Session | null;
  user: User | null;
  /** True when the provider created the account but a confirmation step is due. */
  needsEmailConfirmation: boolean;
  /**
   * The app's own profile row, when one could be read or created. Components need
   * THIS (name, role, schoolConnectId) to render a dashboard; `user` is the raw
   * auth identity. Callers should pass it to `applyAuthResult`.
   */
  profile?: UserProfile;
  /** The confirmation code, only when no mailbox could deliver one. */
  devOtp?: string;
  /** Which mailer carried the sign-up code — see `AuthResult.otpMail`. */
  otpMail?: 'server' | 'supabase' | 'none';
  /** Why no code mail went out (visitor-safe sentence). */
  otpMailError?: string;
}

/** Everything the create-account form can carry, so the helper is usable alone. */
export interface SignUpInput {
  name?: string;
  role?: UserRole;
  accountType?: 'independent' | 'institution';
  targetExam?: ExamType | string;
  /** Prep track; `[]` = "school / class only" (see UserProfile.enrolledExams). */
  enrolledExams?: ExamType[];
  standardClass?: string;
  institutionName?: string;
  subject?: SubjectName;
  qualifications?: string;
  experience?: string;
  designation?: string;
  city?: string;
  /** The institute-side designation (the six keys) — see `src/lib/designations`. */
  instituteDesignation?: InstituteDesignation;
}

/** Auth failure with the UI-relevant flags already parsed out of the message. */
export class AuthError extends Error {
  readonly code: string;
  readonly needsConfirmation: boolean;

  constructor(message: string, opts: { code?: string; needsConfirmation?: boolean } = {}) {
    super(message);
    this.name = 'AuthError';
    this.code = opts.code || 'auth/error';
    this.needsConfirmation = Boolean(opts.needsConfirmation);
  }
}

function requireSupabaseForPasswordAuth(): NonNullable<ReturnType<typeof getSupabase>> {
  const client = getSupabase();
  if (!client) {
    throw new AuthError(
      'Supabase is not configured, so email + password accounts cannot be created. ' +
        'Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in .env, or keep using the demo account flow.',
      { code: 'auth/not-configured' }
    );
  }
  return client;
}

/**
 * Create an email + password account.
 *
 * With "Confirm email" on (the default, and what the flow here assumes), Supabase
 * returns a user but NO session until the link/OTP is confirmed — that state is
 * reported as `needsEmailConfirmation` rather than being treated as a sign-in.
 *
 * Mode-aware on purpose: with no Supabase project configured it delegates to the
 * app's demo-mode `signup`, so a component can call ONE function and work on a
 * developer's machine, on preview, and in production. A helper that only works
 * once keys exist gets bypassed, and the bypass is where bugs live.
 */
export async function signUpWithEmail(
  email: string,
  password: string,
  input: SignUpInput = {}
): Promise<SupabaseAuthData> {
  const cleanEmail = String(email || '').trim().toLowerCase();
  if (!cleanEmail.includes('@')) throw new AuthError('Enter a valid email address.', { code: 'auth/invalid-email' });

  if (getStorageMode() !== 'supabase') {
    const res = await signup({
      name: input.name || '',
      email: cleanEmail,
      password,
      role: input.role || 'student',
      accountType: input.accountType || 'independent',
      targetExam: input.targetExam,
      enrolledExams: input.enrolledExams,
      standardClass: input.standardClass,
      institutionName: input.institutionName,
      subject: input.subject,
      qualifications: input.qualifications,
      experience: input.experience,
      designation: input.designation,
      city: input.city,
      instituteDesignation: input.instituteDesignation,
    });
    if (!res.ok) {
      throw new AuthError(res.error || 'Sign up failed.', {
        code: 'auth/signup-failed',
        needsConfirmation: Boolean(res.needsConfirmation),
      });
    }
    return {
      session: null,
      user: null,
      profile: res.user,
      needsEmailConfirmation: Boolean(res.needsConfirmation),
      devOtp: res.devOtp,
    };
  }

  // Single password policy shared with the form, signup, and reset endpoint.
  const pwCheck2 = validatePassword(password);
  if (!pwCheck2.valid) throw new AuthError(pwCheck2.message, { code: 'auth/weak-password' });

  // Same one-email-one-account guard as signup(): this helper is a second
  // signup door (standalone form) and must not bypass the pending-identity
  // protection, or the mixed-account bug walks back in through it.
  const conflict = pendingIdentityConflict(cleanEmail, {
    name: input.name || '',
    email: cleanEmail,
    password,
    role: input.role || 'student',
    accountType: input.accountType || 'independent',
  });
  if (conflict) {
    throw new AuthError(alreadyPendingMessage(), { code: 'auth/already-pending', needsConfirmation: true });
  }

  const client = requireSupabaseForPasswordAuth();
  const { data, error } = await client.auth.signUp({
    email: cleanEmail,
    password,
    options: {
      data: {
        name: input.name,
        role: input.role,
        account_type: input.accountType,
        target_exam: input.targetExam,
        enrolled_exams: input.enrolledExams,
        standard_class: input.standardClass,
        institution_name: input.institutionName,
        subject: input.subject,
        qualifications: input.qualifications,
        experience: input.experience,
        designation: input.designation,
        city: input.city,
        // The institute-side designation travels in the user metadata, so the
        // profile row the browser creates carries it (see metadataProfileExtras).
        instituteDesignation: input.instituteDesignation,
      },
      // Confirm link comes back to this app's origin, not just the Site URL.
      emailRedirectTo: window.location.origin + '/',
    },
  });
  if (error) {
    throw new AuthError(error.message, {
      code: error.name || 'auth/signup-failed',
      needsConfirmation: /confirm/i.test(error.message || ''),
    });
  }

  // Already-registered email (same anti-enumeration obfuscation `signup()`
  // handles above: no session + empty `identities`). Throw the typed error so
  // the caller routes to Sign In instead of the confirmation-code screen.
  const identities = (data.user as unknown as { identities?: unknown } | null)?.identities;
  if (data.user && Array.isArray(identities) && identities.length === 0) {
    clearPendingSignup(cleanEmail);
    throw new AuthError('An account with this email already exists. Sign in instead.', {
      code: 'auth/email-already-in-use',
    });
  }

  // No session yet means the mailbox has a link in it — do NOT create a profile
  // row for an identity that has not been proven. Park the typed identity so
  // the confirmation device can repair a placeholder name (same as signup()).
  if (!data.session || !data.user) {
    if (input.name)
      writePendingSignup(cleanEmail, input.name, input.role, input.accountType, input.instituteDesignation);
    // PERMANENT FIX, same as signup(): ask OUR server to mail the 6-digit code
    // too. Otherwise this second signup door would still depend on Supabase's
    // rate-limited mailer and its `{{ .Token }}`-less default template — the
    // exact reason the confirm screen used to sit empty. Best-effort: if the
    // server cannot send, Supabase's own confirmation mail is still in flight.
    const codeMail = await requestSignupCode(cleanEmail, {
      name: input.name,
      role: input.role,
      accountType: input.accountType,
      targetExam: typeof input.targetExam === 'string' ? input.targetExam : undefined,
      standardClass: input.standardClass,
      institutionName: input.institutionName,
      subject: input.subject,
      qualifications: input.qualifications,
      experience: input.experience,
      designation: input.designation,
      city: input.city,
      instituteDesignation: input.instituteDesignation,
    });
    return {
      session: null,
      user: data.user ?? null,
      needsEmailConfirmation: true,
      devOtp: codeMail.devOtp || undefined,
      otpMail: codeMail.ok ? codeMail.delivery ?? 'server' : 'none',
      otpMailError: codeMail.ok ? undefined : codeMail.error,
    };
  }

  const profile = await ensureProfile(
    data.user.id,
    data.user.email || cleanEmail,
    (data.user.user_metadata as Record<string, unknown>) || null
  );
  if (profile) clearPendingSignup(cleanEmail);
  return { session: data.session, user: data.user, profile: profile || undefined, needsEmailConfirmation: false };
}

/**
 * Sign in with an existing email + password account, and hydrate the app profile.
 * Mode-aware for the same reason as `signUpWithEmail`.
 */
export async function loginWithEmailPassword(email: string, password: string): Promise<SupabaseAuthData> {
  const cleanEmail = String(email || '').trim().toLowerCase();
  if (!cleanEmail.includes('@')) throw new AuthError('Enter a valid email address.', { code: 'auth/invalid-email' });
  if (!password) throw new AuthError('Enter your password.', { code: 'auth/missing-password' });

  if (getStorageMode() !== 'supabase') {
    const res = await signin(cleanEmail, password);
    if (!res.ok) {
      throw new AuthError(res.error || 'Sign in failed.', {
        code: 'auth/invalid-login',
        needsConfirmation: Boolean(res.needsConfirmation),
      });
    }
    return { session: null, user: null, profile: res.user, needsEmailConfirmation: false };
  }

  const client = requireSupabaseForPasswordAuth();
  const { data, error } = await client.auth.signInWithPassword({ email: cleanEmail, password });
  if (error) {
    const needsConfirmation = /not confirmed|verify your email/i.test(error.message || '');
    throw new AuthError(error.message, { code: error.name || 'auth/invalid-login', needsConfirmation });
  }
  if (!data.user) throw new AuthError('Sign in returned no user.', { code: 'auth/user-missing' });

  // The profile row is what the app actually renders; create/repair it here so a
  // password login and a phone login land in the same place.
  const profile = await ensureProfile(
    data.user.id,
    data.user.email || cleanEmail,
    (data.user.user_metadata as Record<string, unknown>) || null
  );

  return { session: data.session ?? null, user: data.user, profile: profile || undefined, needsEmailConfirmation: false };
}

// --- Phone / SMS OTP -------------------------------------------------------
// Re-exported under the names the components use, so there is exactly ONE
// implementation of the OTP flow (in phoneAuthService) and one place to fix it.
export {
  initRecaptcha,
  sendSmsOtp as sendPhoneOTP,
  verifySmsOtp as verifyPhoneOTP,
  resetPhoneOtpFlow as resetRecaptcha,
  activePhoneProvider,
  // The channel THIS deployment will actually use (pin from PHONE_OTP_PROVIDER
  // + availability). Anything that labels or branches on the provider must read
  // this and not `activePhoneProvider`, or a pinned SMS channel is displayed as
  // "Firebase SMS" and the reCAPTCHA verifier is built for nothing.
  resolvePhoneProvider,
  isPhoneOtpUsable,
  phoneOtpPendingFor,
  normalizePhoneE164,
  setPhoneOtpProviderPreference,
} from './phoneAuthService';
export type {
  PhoneOtpProvider,
  PhoneOtpSendResult,
  PhoneOtpVerifyResult,
  NormalizedPhone,
} from './phoneAuthService';
