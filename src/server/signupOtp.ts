/**
 * NOTE: this file deliberately does NOT declare the "dev text gated downstream"
 * marker. It has no deployer string in *code* — env-var names, template names
 * and provider names live only in comments (which the dev-text sweep strips).
 * Visitor-facing copy (`signupDeliveryMessage`) says what happened and what to
 * do next, and nothing about how the sausage is made; the sweep therefore keeps
 * watching every string in here.
 *
 * ---------------------------------------------------------------------------
 * Sign-up confirmation codes — the pure half.
 *
 * WHY THIS FILE EXISTS (the real "Gmail par OTP hi nahi aata" root cause)
 * ----------------------------------------------------------------------
 * Two things made the sign-up step a dead end on a Supabase deployment, and
 * NEITHER of them is a bug in this repository — they are how Supabase ships:
 *
 *   1. The built-in mailer is not a production mailer: it is hard-limited
 *      (~2 mails/hour/project) and, on many projects, only delivers to the
 *      team's own addresses.
 *   2. The default "Confirm signup" template carries `{{ .ConfirmationURL }}`
 *      (a link) but NOT `{{ .Token }}` (the 6-digit code) — and this app's
 *      confirm screen asks for a 6-digit code. So even a mail that DOES arrive
 *      has no code in it to type.
 *
 * Both fixes used to be dashboard homework for the owner (custom SMTP + editing
 * three email templates). That homework is optional now: the server can mint and
 * mail the code itself through whatever transport it already has
 * (`EMAIL_API_KEY` — Brevo/Resend/SendGrid), exactly like the login-code flow
 * has done for a while (`/api/auth/send-login-otp`). Supabase's own mailer stays
 * as the fallback when no provider is configured.
 *
 * This module holds everything that can be decided WITHOUT I/O, so it is unit
 * tested: the email/meta normalisation, the resend cooldown, the mail body and
 * the honest response copy. `server.ts` only wires the store + the transports.
 */

/** How long a sign-up code stays valid (same 20 minutes as the reset flow). */
export const SIGNUP_OTP_TTL_MS = 20 * 60 * 1000;

/**
 * Minimum gap between two code requests for the same address. Long enough to
 * stop a double-tap from burning the provider's rate limit, short enough that a
 * student who mistyped their address is not stuck.
 */
export const SIGNUP_OTP_RESEND_COOLDOWN_MS = 45 * 1000;

/** Where a sign-up code was delivered (and therefore where it is verified). */
export type SignupOtpDelivery = 'provider' | 'supabase';

/** Roles a new account may claim through the sign-up form. */
export const SIGNUP_OTP_ROLES = ['student', 'parent', 'teacher', 'institution_admin'] as const;
export type SignupOtpRole = (typeof SIGNUP_OTP_ROLES)[number];

export const SIGNUP_OTP_ACCOUNT_TYPES = ['independent', 'institution'] as const;
export type SignupOtpAccountType = (typeof SIGNUP_OTP_ACCOUNT_TYPES)[number];

/**
 * The identity a sign-up parked with its code request. Stored server-side (never
 * trusted from the "verify" call) so the account is created with exactly what
 * was typed when the code was asked for — a client cannot swap in a different
 * name/role between the two steps.
 */
import { isInstituteDesignation } from '../lib/designations';

export interface SignupOtpMeta {
  name: string;
  role: SignupOtpRole;
  accountType: SignupOtpAccountType;
  targetExam?: string;
  standardClass?: string;
  institutionName?: string;
  subject?: string;
  qualifications?: string;
  experience?: string;
  designation?: string;
  city?: string;
  /**
   * The INSTITUTE-side designation (the six keys). It is the only thing that
   * says "this account runs the campus", "…and teaches there", "…or only
   * teaches", so it has to survive the sign-up code round trip — otherwise
   * the person who picked "Teacher / Owner-Teacher" at sign-up lands on a
   * campus-only account.
   */
  instituteDesignation?: string;
}

/** A trimmed, length-capped string from untrusted input ('' when unusable). */
function safeString(raw: unknown, maxLength = 120): string {
  if (typeof raw !== 'string') return '';
  return raw.replace(/\s+/g, ' ').trim().slice(0, maxLength);
}

/**
 * Normalise the address a code is being issued for. Returns '' when the value
 * cannot be an email — the caller answers 400 with that.
 */
export function normalizeSignupEmail(raw: unknown): string {
  const value = String(raw ?? '').trim().toLowerCase();
  if (value.length < 5 || value.length > 254) return '';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return '';
  return value;
}

/**
 * Seconds the caller must still wait before another code may be sent for this
 * address (`0` = go ahead). `createdAt` is undefined for a first request.
 */
export function signupResendWaitSeconds(
  createdAt: number | undefined,
  now: number
): number {
  if (!createdAt) return 0;
  const elapsed = now - createdAt;
  if (elapsed >= SIGNUP_OTP_RESEND_COOLDOWN_MS) return 0;
  return Math.ceil((SIGNUP_OTP_RESEND_COOLDOWN_MS - elapsed) / 1000);
}

/**
 * Whitelist + clamp the sign-up payload that rides along with a code request.
 *
 * Anything unknown is dropped rather than stored: this value ends up as Supabase
 * `user_metadata` on the new account, so an unvalidated `role: 'admin'` (or a
 * 10 MB `name`) must never reach it. A missing/blank name falls back to the
 * email's local part so the account is never nameless.
 */
export function sanitizeSignupMeta(raw: unknown, email = ''): SignupOtpMeta {
  const src = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;

  const roleRaw = safeString(src.role, 32).toLowerCase().replace(/[\s-]+/g, '_');
  const role = (SIGNUP_OTP_ROLES as readonly string[]).includes(roleRaw)
    ? (roleRaw as SignupOtpRole)
    : 'student';

  const typeRaw = safeString(src.accountType, 32).toLowerCase();
  const accountType = (SIGNUP_OTP_ACCOUNT_TYPES as readonly string[]).includes(typeRaw)
    ? (typeRaw as SignupOtpAccountType)
    : 'independent';

  const name = safeString(src.name, 80) || String(email || '').split('@')[0] || 'Student';

  const meta: SignupOtpMeta = { name, role, accountType };
  const writable = meta as unknown as Record<string, unknown>;
  const optional: Array<[keyof SignupOtpMeta, unknown, number]> = [
    ['targetExam', src.targetExam, 40],
    ['standardClass', src.standardClass, 24],
    ['institutionName', src.institutionName, 120],
    ['subject', src.subject, 40],
    ['qualifications', src.qualifications, 120],
    ['experience', src.experience, 60],
    ['designation', src.designation, 60],
    ['city', src.city, 60],
  ];
  for (const [key, value, max] of optional) {
    const text = safeString(value, max);
    if (text) writable[key as string] = text;
  }
  // The designation is NOT free text: only the six known keys are honoured, so
  // a hand-crafted request cannot invent a seventh one.
  if (isInstituteDesignation(src.instituteDesignation)) {
    writable.instituteDesignation = String(src.instituteDesignation).trim();
  }
  return meta;
}

/**
 * The Supabase `user_metadata` shape for a brand-new account.
 *
 * Keys match `signupMetadata()` in `src/services/authService.ts` on purpose: the
 * browser's `ensureProfile()` builds the `profiles` row from exactly these, so a
 * code-confirmed sign-up produces the same profile as a link-confirmed one
 * (name, role, account type, exam/class/subject extras).
 */
export function signupUserMetadata(meta: SignupOtpMeta): Record<string, unknown> {
  const out: Record<string, unknown> = {
    name: meta.name,
    role: meta.role,
    accountType: meta.accountType,
    email_verified_via: 'signup-code',
  };
  const extras: Array<[string, unknown]> = [
    ['targetExam', meta.targetExam],
    ['standardClass', meta.standardClass],
    ['institutionName', meta.institutionName],
    ['subject', meta.subject],
    ['qualifications', meta.qualifications],
    ['experience', meta.experience],
    ['designation', meta.designation],
    ['city', meta.city],
    // The browser reads the designation back out of the user metadata when it
    // builds the `profiles` row (see metadataProfileExtras in authService).
    ['instituteDesignation', meta.instituteDesignation],
  ];
  for (const [key, value] of extras) {
    if (typeof value === 'string' && value.trim()) out[key] = value.trim();
  }
  return out;
}

/** HTML-escape a value that is interpolated into the mail body. */
function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * The sign-up confirmation mail: a 6-digit code the confirm screen can actually
 * accept, in the same dark card style as the login/reset mails.
 */
export function buildSignupCodeEmail(opts: {
  code: string;
  email: string;
  name?: string;
  appHost?: string;
  ttlMinutes?: number;
}): { subject: string; html: string; text: string } {
  const name = safeString(opts.name, 80);
  const greeting = name ? `Hi ${escapeHtml(name)},` : 'Hi,';
  const ttl = opts.ttlMinutes ?? Math.round(SIGNUP_OTP_TTL_MS / 60000);
  const subject = `School-Connect · Your sign-up code: ${opts.code}`;
  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; background: #0f172a; color: #f8fafc; border-radius: 16px; border: 1px solid #334155;">
      <div style="text-align: center; margin-bottom: 24px;">
        <div style="display: inline-block; width: 44px; height: 44px; line-height: 44px; border-radius: 12px; background: #2563eb; color: #ffffff; font-size: 22px; font-weight: bold;">SC</div>
        <h1 style="font-size: 20px; font-weight: 800; margin: 12px 0 4px; color: #ffffff;">Confirm your School-Connect account</h1>
        <p style="font-size: 13px; color: #94a3b8; margin: 0;">Academic Ecosystem &amp; CBT Test Portal</p>
      </div>

      <p style="font-size: 14px; line-height: 1.6; color: #e2e8f0;">
        ${greeting}<br/>
        Use this 6-digit code to finish creating the account for
        <strong>${escapeHtml(opts.email)}</strong>. You do not need to click any link.
      </p>

      <div style="background: #1e293b; border: 1px solid #3b82f6; border-radius: 12px; padding: 20px; text-align: center; margin: 20px 0;">
        <span style="font-size: 11px; font-weight: 700; letter-spacing: 1px; color: #60a5fa; text-transform: uppercase;">Sign-up code</span>
        <div style="font-size: 36px; font-weight: 800; letter-spacing: 8px; color: #ffffff; font-family: monospace; margin-top: 8px;">
          ${escapeHtml(opts.code)}
        </div>
        <p style="font-size: 12px; color: #94a3b8; margin: 8px 0 0;">Valid for ${ttl} minutes</p>
      </div>

      <p style="font-size: 12px; line-height: 1.5; color: #94a3b8;">
        Never share this code with anyone — School-Connect staff will never ask for it.
        If you did not create an account, you can ignore this message.
      </p>
      ${opts.appHost ? `<p style="font-size: 11px; color: #64748b; margin-top: 16px;">${escapeHtml(opts.appHost)}</p>` : ''}
    </div>
  `;
  const text =
    `School-Connect sign-up code for ${opts.email}: ${opts.code}\n` +
    `It is valid for ${ttl} minutes. Never share this code with anyone.`;
  return { subject, html, text };
}

/**
 * What the visitor is told after a code request. Written from the visitor's
 * point of view — no provider, env var or template name ever appears here (see
 * `deployerDetail` in server.ts for the operator-facing half).
 */
export function signupDeliveryMessage(
  delivery: SignupOtpDelivery | null,
  email: string,
  /** True when the caller is also handing the visitor the code itself. */
  devCodeOnScreen = false
): string {
  if (delivery === 'provider' || delivery === 'supabase') {
    return `A 6-digit sign-up code has been sent to ${email}. Enter it below to finish — check the spam folder too if it is not there in a minute.`;
  }
  if (devCodeOnScreen) {
    // Telling someone "we could not send a code" while the code sits right there
    // on screen is the kind of half-truth that keeps them waiting by the inbox.
    return `No email could be delivered in this session, so the code is on this screen — enter it below to finish.`;
  }
  return `We could not send a sign-up code to ${email} right now. Please try again in a little while.`;
}

/**
 * True when a delivery verdict means "the user really has a code" — used to
 * decide between an honest 200 and a 503.
 */
export function signupCodeWasDelivered(delivery: SignupOtpDelivery | null): boolean {
  return delivery === 'provider' || delivery === 'supabase';
}
