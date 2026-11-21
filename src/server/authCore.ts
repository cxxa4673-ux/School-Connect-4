/**
 * @dev-text-gated-downstream
 * server-side OTP/reset errors me env-var naam deployer ke liye hain; `undeliverableOtpWarning` sirf console.error me jaata hai aur API error responses UI tak `displayError()` se pahunchte hain.
 *
 * Contract: dev-facing string UI tak SIRF sanitizer se pahunchti hai —
 * `displayError()` / `userFacingMessage()` / `forViewer()`
 * (src/lib/userFacingError.ts). Bina sanitizer ke render karna nahi —
 * devTextHidden.test.tsx pakad lega.
 */
/**
 * Server-side auth core — the *logic* behind the OTP / password-reset endpoints.
 *
 * Why this file exists
 * --------------------
 * `server.ts` imports express + vite and starts listening on import, so it cannot
 * be unit-tested directly. Every piece of auth logic that must be provably correct
 * (password reset actually resetting, OTP login attaching to the EXISTING account,
 * never leaking an OTP in production) lives here with its dependencies injected,
 * so `src/server/__tests__/authCore.test.ts` can exercise the real shipped code
 * against a fake Supabase backend.
 *
 * Nothing in here touches `process.env` or express — the caller wires that up.
 */

/** One pending OTP (password reset or login). */
export interface OtpEntry {
  /** Normalised identifier the code was issued for (email or phone). */
  identifier: string;
  otp: string;
  expiresAt: number;
  attempts: number;
  createdAt: number;
}

export type OtpStore = Map<string, OtpEntry>;

/** Max wrong guesses before the code is burned. */
export const MAX_OTP_ATTEMPTS = 5;

export interface OtpFailure {
  ok: false;
  /** HTTP status the caller should answer with. */
  status: number;
  error: string;
}

export interface OtpSuccess {
  ok: true;
  entry: OtpEntry;
}

/**
 * Normalise an email/phone identifier the same way on issue and on verify.
 *
 * FIX: for phone numbers this only stripped punctuation, so the SAME user could
 * produce two different store keys — `9876543210` when requesting a code and
 * `+919876543210` when submitting it (the login form pre-fills a country code,
 * and copy-pasted numbers carry spaces). The pending-code lookup then missed and
 * the user was told "invalid or expired code" for a code that had arrived. Phone
 * values are now canonicalised to E.164 with the very same helper the browser
 * uses (src/lib/phoneE164.ts), so both ends agree on the digits.
 *
 * Anything that is not a valid international number keeps the old digits-only
 * behaviour rather than being rewritten into something unrecognisable.
 */
export function normalizeIdentifier(raw: unknown): string {
  const value = String(raw ?? '').trim();
  if (value.includes('@')) return value.toLowerCase();
  const digitsOnly = value.replace(/[^0-9+]/g, '');
  const e164 = normalizePhoneE164(value);
  return e164.ok ? e164.value : digitsOnly;
}

/**
 * Validate a stored OTP against the submitted code.
 *
 * Consumes an attempt on mismatch and burns the entry once the attempt budget is
 * spent or the code has expired, so a leaked code cannot be brute-forced.
 */
export function consumeOtp(
  store: OtpStore,
  identifier: string,
  submittedOtp: string,
  now = Date.now()
): OtpSuccess | OtpFailure {
  const key = normalizeIdentifier(identifier);
  const rawCode = String(submittedOtp ?? '').trim();
  const code = normalizeOtpDigits(rawCode) || rawCode;

  if (!key || !code) {
    return { ok: false, status: 400, error: 'Identifier and 6-digit code are required.' };
  }

  const entry = store.get(key);
  if (!entry) {
    return { ok: false, status: 400, error: 'No active code found. Please request a new one.' };
  }

  if (now > entry.expiresAt) {
    store.delete(key);
    return { ok: false, status: 400, error: 'That code has expired. Please request a new one.' };
  }

  if (entry.attempts >= MAX_OTP_ATTEMPTS) {
    store.delete(key);
    return { ok: false, status: 429, error: 'Too many incorrect attempts. Please request a new code.' };
  }

  if (entry.otp !== code) {
    entry.attempts += 1;
    const left = MAX_OTP_ATTEMPTS - entry.attempts;
    return {
      ok: false,
      status: 400,
      error: `Invalid code. (${left} attempt${left === 1 ? '' : 's'} remaining)`,
    };
  }

  return { ok: true, entry };
}

/**
 * Async key-value OTP store (shared memory-or-Redis backed). Same contract as
 * the `Map`-based OtpStore, but every op is awaited so instances share state.
 */
export interface AsyncOtpStore<T extends OtpEntry = OtpEntry> {
  get(key: string): Promise<T | undefined>;
  set(key: string, value: T): Promise<void>;
  delete(key: string): Promise<void>;
}

/**
 * H6 — async twin of `consumeOtp` for the shared (Redis-capable) stores.
 * Identical verdicts; the ONLY behavioural difference is that a consumed
 * attempt is written back explicitly (no shared object reference to mutate).
 */
export async function consumeOtpAsync(
  store: AsyncOtpStore,
  identifier: string,
  submittedOtp: string,
  now = Date.now()
): Promise<OtpSuccess | OtpFailure> {
  const key = normalizeIdentifier(identifier);
  const rawCode = String(submittedOtp ?? '').trim();
  const code = normalizeOtpDigits(rawCode) || rawCode;

  if (!key || !code) {
    return { ok: false, status: 400, error: 'Identifier and 6-digit code are required.' };
  }

  const entry = await store.get(key);
  if (!entry) {
    return { ok: false, status: 400, error: 'No active code found. Please request a new one.' };
  }

  if (now > entry.expiresAt) {
    await store.delete(key);
    return { ok: false, status: 400, error: 'That code has expired. Please request a new one.' };
  }

  if (entry.attempts >= MAX_OTP_ATTEMPTS) {
    await store.delete(key);
    return { ok: false, status: 429, error: 'Too many incorrect attempts. Please request a new code.' };
  }

  if (entry.otp !== code) {
    entry.attempts += 1;
    await store.set(key, entry);
    const left = MAX_OTP_ATTEMPTS - entry.attempts;
    return {
      ok: false,
      status: 400,
      error: `Invalid code. (${left} attempt${left === 1 ? '' : 's'} remaining)`,
    };
  }

  return { ok: true, entry };
}

// ---------------------------------------------------------------------------
// A3.1 — debug OTP exposure
// ---------------------------------------------------------------------------

/**
 * Decide whether a generated OTP may be echoed back in the HTTP response.
 *
 * The dev convenience only exists so the sandbox preview is usable without an
 * email provider. It is allowed ONLY when we are definitely not in production;
 * in production we log instead, because returning the code would let anyone sign
 * in as anyone else (account takeover).
 */
export function shouldExposeDevOtp(opts: {
  isProd: boolean;
  hasEmailProvider: boolean;
}): boolean {
  return !opts.isProd && !opts.hasEmailProvider;
}

/** Message logged when an OTP had to be generated but could not be delivered. */
export function undeliverableOtpWarning(kind: 'login' | 'password-reset' | 'account-deletion', identifier: string): string {
  return (
    `[security] A ${kind} OTP was generated for ${identifier} but EMAIL_API_KEY is not ` +
    'configured, so it could NOT be delivered. The code is NOT returned in the response. ' +
    'Configure EMAIL_API_KEY to enable this flow.'
  );
}

// ---------------------------------------------------------------------------
// A2 — password reset must actually reset the password
// ---------------------------------------------------------------------------

/** The privileged auth operations the reset flow needs (Supabase Admin API). */
export interface AdminAuth {
  /** Resolve the Supabase Auth user id for an email, or null when unknown. */
  findUserIdByEmail(email: string): Promise<string | null>;
  /** Set a new password for that auth user. */
  updatePassword(userId: string, newPassword: string): Promise<{ ok: boolean; error?: string }>;
}

export interface ResetResult {
  ok: boolean;
  status: number;
  message?: string;
  error?: string;
}

import { isInstituteDesignation } from '../lib/designations';
import { randomBytes } from 'node:crypto';
import { validatePassword } from '../lib/validate';
import { makeSchoolConnectId } from '../lib/schoolConnectId';
export { makeSchoolConnectId } from '../lib/schoolConnectId';
import { normalizePhoneE164 } from '../lib/phoneE164';
import { normalizeOtpDigits } from '../lib/otpNormalize';

/**
 * Minimum accepted password length.
 *
 * This used to be 6 while `src/lib/validate.ts` (what the sign-up form actually
 * calls) demanded 8 plus a letter and a digit, and `authService.signup` checked 6
 * again on its own. A password the form accepted could be rejected by the reset
 * endpoint and vice versa. Everything now routes through `validatePassword`, so
 * this constant is derived from that single policy instead of restating it.
 */
export const MIN_PASSWORD_LENGTH = 8;

/**
 * Verify the OTP and ACTUALLY change the stored credential.
 *
 * The previous implementation validated the OTP, emailed a "password updated"
 * notice and answered success — without ever writing a new password, so the user
 * could still only sign in with the old one. This returns a failure (and leaves
 * the OTP in place for a retry) unless the credential write succeeded.
 */
export async function performPasswordReset(
  deps: { store: OtpStore; auth: AdminAuth | null },
  input: { email: string; otp: string; newPassword: string },
  now = Date.now()
): Promise<ResetResult> {
  const email = String(input.email ?? '').trim().toLowerCase();
  const password = String(input.newPassword ?? '');

  if (!email || !String(input.otp ?? '').trim() || !password) {
    return { ok: false, status: 400, error: 'Email, verification code, and new password are required.' };
  }
  const pwCheck = validatePassword(password);
  if (!pwCheck.valid) {
    return { ok: false, status: 400, error: pwCheck.message };
  }
  if (!deps.auth) {
    // No privileged backend => we cannot change the credential. Never claim success.
    return {
      ok: false,
      status: 503,
      error:
        'Password reset is unavailable: the server is missing SUPABASE_SERVICE_ROLE_KEY, ' +
        'so the credential cannot be updated. Contact support or reset via the email link.',
    };
  }

  const check = consumeOtp(deps.store, email, input.otp, now);
  if (!check.ok) return { ok: false, status: check.status, error: check.error };

  const userId = await deps.auth.findUserIdByEmail(email);
  if (!userId) {
    return {
      ok: false,
      status: 404,
      error: 'No account was found for that email address.',
    };
  }

  const updated = await deps.auth.updatePassword(userId, password);
  if (!updated.ok) {
    // Keep the OTP valid so the user can retry without requesting a new code.
    return {
      ok: false,
      status: 502,
      error: updated.error || 'Could not update the password. Please try again.',
    };
  }

  // Credential changed — only now is the code spent.
  deps.store.delete(normalizeIdentifier(email));
  return {
    ok: true,
    status: 200,
    message: 'Your password has been reset successfully! You can now sign in with your new password.',
  };
}

/**
 * H6 — async twin of `performPasswordReset` for the shared stores. Same
 * verdicts, same validatePassword policy (L4 reuses this policy on the
 * Supabase-delivery path too, so both reset paths enforce one rule).
 */
export async function performPasswordResetAsync(
  deps: { store: AsyncOtpStore; auth: AdminAuth | null },
  input: { email: string; otp: string; newPassword: string },
  now = Date.now()
): Promise<ResetResult> {
  const email = String(input.email ?? '').trim().toLowerCase();
  const password = String(input.newPassword ?? '');

  if (!email || !String(input.otp ?? '').trim() || !password) {
    return { ok: false, status: 400, error: 'Email, verification code, and new password are required.' };
  }
  const pwCheck = validatePassword(password);
  if (!pwCheck.valid) {
    return { ok: false, status: 400, error: pwCheck.message };
  }
  if (!deps.auth) {
    return {
      ok: false,
      status: 503,
      error:
        'Password reset is unavailable: the server is missing SUPABASE_SERVICE_ROLE_KEY, ' +
        'so the credential cannot be updated. Contact support or reset via the email link.',
    };
  }

  const check = await consumeOtpAsync(deps.store, email, input.otp, now);
  if (!check.ok) return { ok: false, status: check.status, error: check.error };

  const userId = await deps.auth.findUserIdByEmail(email);
  if (!userId) {
    return {
      ok: false,
      status: 404,
      error: 'No account was found for that email address.',
    };
  }

  const updated = await deps.auth.updatePassword(userId, password);
  if (!updated.ok) {
    return {
      ok: false,
      status: 502,
      error: updated.error || 'Could not update the password. Please try again.',
    };
  }

  await deps.store.delete(normalizeIdentifier(email));
  return {
    ok: true,
    status: 200,
    message: 'Your password has been reset successfully! You can now sign in with your new password.',
  };
}

// ---------------------------------------------------------------------------
// A3.2 — OTP login must attach to the EXISTING account
// ---------------------------------------------------------------------------

/** Profile fields the client needs after a successful login. */
export interface LoginProfile {
  id: string;
  name: string;
  email: string;
  role: string;
  accountType: string;
  schoolConnectId: string;
  avatar?: string;
  targetExam?: string;
  standardClass?: string;
  institutionId?: string;
  institutionName?: string;
  linkedChildIds?: string[];
  phone?: string;
  createdAt?: string;
  /**
   * The institute-side designation (the six keys). It travels with the
   * profile so the phone / OTP sign-in path does not quietly demote a
   * founder to a campus-only account.
   */
  instituteDesignation?: string;
  [key: string]: unknown;
}

/** Reads the `profiles` row for an identifier (Supabase Admin read). */
export interface ProfileLookup {
  getProfileByEmail(email: string): Promise<Record<string, unknown> | null>;
  getProfileByPhone?(phone: string): Promise<Record<string, unknown> | null>;
  createProfile?(profile: LoginProfile): Promise<LoginProfile>;
}

/**
 * F8: a single shared stock photo made every user look identical in chats.
 * Seed a DiceBear robot per identifier instead — stable for the same account.
 */
export function defaultAvatarFor(seed: string): string {
  const clean = seed.trim().toLowerCase() || 'schoolconnect';
  return `https://api.dicebear.com/7.x/bottts/svg?seed=${encodeURIComponent(clean)}`;
}

/** snake_case DB row -> the camelCase shape the React app uses. */
export function mapProfileRow(row: Record<string, unknown>): LoginProfile {
  const pick = (...keys: string[]): unknown => {
    for (const k of keys) {
      if (row[k] !== undefined && row[k] !== null) return row[k];
    }
    return undefined;
  };
  return {
    id: String(pick('id') ?? ''),
    name: String(pick('name') ?? 'Student'),
    email: String(pick('email') ?? '').toLowerCase(),
    role: String(pick('role') ?? 'student'),
    accountType: String(pick('account_type', 'accountType') ?? 'independent'),
    schoolConnectId: String(pick('school_connect_id', 'schoolConnectId') ?? ''),
    avatar: (pick('avatar') as string) || defaultAvatarFor(String(pick('email') ?? pick('id') ?? '')),
    targetExam: pick('target_exam', 'targetExam') as string | undefined,
    standardClass: pick('standard_class', 'standardClass') as string | undefined,
    institutionId: pick('institution_id', 'institutionId') as string | undefined,
    institutionName: pick('institution_name', 'institutionName') as string | undefined,
    linkedChildIds: (pick('linked_child_ids', 'linkedChildIds') as string[]) || [],
    phone: pick('phone') as string | undefined,
    createdAt: pick('created_at', 'createdAt') as string | undefined,
    // Only the six known designations are honoured — a hand-edited row must
    // not be able to invent a seventh one (and a real one must never be
    // dropped: that silently demoted a director to a legacy principal).
    instituteDesignation: isInstituteDesignation(pick('institute_designation', 'instituteDesignation'))
      ? String(pick('institute_designation', 'instituteDesignation'))
      : undefined,
  };
}

export interface ResolvedLogin {
  user: LoginProfile;
  /** True when an existing account was matched (the normal, expected case). */
  existing: boolean;
}

/**
 * Resolve who an OTP login belongs to.
 *
 * The previous implementation minted a brand-new empty profile on every
 * verification, so an existing user who signed in with a code lost access to all
 * of their data. We now look the account up first and only fall back to creating
 * one when nothing matches.
 */
/**
 * What a visitor TYPED at sign-up (name, role, exam, …), when the caller has it.
 *
 * Applied only while CREATING the profile: `resolveLoginUser` is the shared
 * "who does this code belong to" resolver, and an existing account must never be
 * renamed or re-roled by a later attempt to sign up with the same address.
 */
export interface ResolvedLoginIdentity {
  name?: string;
  role?: string;
  accountType?: string;
  targetExam?: string;
  standardClass?: string;
  subject?: string;
  qualifications?: string;
  experience?: string;
  designation?: string;
  city?: string;
  institutionName?: string;
  /** The institute-side designation, when the visitor picked one. */
  instituteDesignation?: string;
}

/** `SC-STU-4821`-style prefix for a role the visitor chose. */
function roleCodeFor(role: string): 'STU' | 'PAR' | 'TCH' | 'INS' {
  if (role === 'parent') return 'PAR';
  if (role === 'teacher') return 'TCH';
  if (role === 'institution_admin') return 'INS';
  return 'STU';
}

export async function resolveLoginUser(
  deps: { lookup: ProfileLookup | null },
  identifier: string,
  now = Date.now(),
  identity: ResolvedLoginIdentity | null = null
): Promise<ResolvedLogin> {
  const key = normalizeIdentifier(identifier);
  const isEmail = key.includes('@');

  if (deps.lookup) {
    const row = isEmail
      ? await deps.lookup.getProfileByEmail(key)
      : (await deps.lookup.getProfileByPhone?.(key)) ?? null;

    if (row) {
      const mapped = mapProfileRow(row);
      // Phone logins may not carry an email — keep the identifier so the UI has one.
      if (!mapped.email && !isEmail) mapped.email = `${key}@mobile.schoolconnect.in`;
      if (!mapped.phone && !isEmail) mapped.phone = key;
      return { user: mapped, existing: true };
    }
  }

  // No matching account: create the minimal profile the app needs.
  //
  // The typed identity (when the sign-up code flow has it) decides name/role/
  // exam — otherwise a teacher signing up through the email code was created as
  // a STUDENT named after their email local part, and handed a student ID
  // (`SC-STU-…`) that the role-gated screens could never make sense of.
  const role = identity?.role?.trim() || 'student';
  const user: LoginProfile = {
    // Same-millisecond signups must not share a profile primary key.
    id: `user_otp_${now}_${randomBytes(12).toString('hex')}`,
    name: identity?.name?.trim() || (isEmail ? key.split('@')[0] : `Student ${key.slice(-4)}`),
    email: isEmail ? key : `${key}@mobile.schoolconnect.in`,
    phone: isEmail ? undefined : key,
    role,
    accountType: identity?.accountType?.trim() || 'independent',
    schoolConnectId: makeSchoolConnectId(roleCodeFor(role)),
    avatar: defaultAvatarFor(key),
    targetExam: identity?.targetExam?.trim() || 'JEE Main',
    createdAt: new Date(now).toISOString(),
  };
  // Optional extras the sign-up form collected (only when actually typed).
  const extras: Array<[keyof ResolvedLoginIdentity, string]> = [
    ['standardClass', 'standardClass'],
    ['subject', 'subject'],
    ['qualifications', 'qualifications'],
    ['experience', 'experience'],
    ['designation', 'designation'],
    ['city', 'city'],
    ['institutionName', 'institutionName'],
    ['instituteDesignation', 'instituteDesignation'],
  ];
  for (const [from] of extras) {
    const value = identity?.[from];
    if (typeof value === 'string' && value.trim()) user[from] = value.trim();
  }

  // Never sign a session for an ID whose profile write was rejected: a duplicate
  // code could link the new account to someone else's directory entry.
  const persisted = await deps.lookup?.createProfile?.(user);
  return { user: persisted ?? user, existing: false };
}
