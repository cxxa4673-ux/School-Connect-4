/**
 * User ko kya dikhana hai — aur developer ko kya.
 *
 * Problem: is app ke error messages do alag logon ke liye likhe gaye the aur ek
 * hi string me mil gaye the. Ek visitor ko "Error 400: redirect_uri_mismatch —
 * Google Cloud Console → Credentials → OAuth 2.0 Client ID → Authorized redirect
 * URIs me ye EXACT URL paste karo" dikhta tha, jabki uske liye sirf itna kaafi
 * tha: "Google sign-in abhi complete nahi hua; dobara try karo ya email/password se sign in karo."
 *
 * Isliye ab ek hi choke point hai:
 *
 *   `userFacingMessage(raw, fallback)` — dev-only hissa hata kar saaf copy deta
 *                                        hai; kuch bachta hi nahi to fallback.
 *   `devDetail(raw)`                   — wahi poori string, sirf dev panel /
 *                                        console ke liye.
 *
 * Ye jaan-boojh kar conservative hai: koi bhi sentence jisme env-var ka naam,
 * provider ka internal, endpoint, console ka step ya deploy ki baat ho, user se
 * chhupa diya jata hai. Jo sentence saaf hai (jaise "That email is already
 * registered") waisa hi rehta hai.
 */

import { isDevPanelEnabled } from './devPanel';

/** Ek sentence "deployment ke liye likha gaya hai" — ye pehchaan. */
const DEV_MARKER = new RegExp(
  [
    // env vars aur files
    '\\b[A-Z][A-Z0-9]*(?:_[A-Z0-9]+)+\\b', // VITE_FIREBASE_API_KEY, EMAIL_FROM_EMAIL …
    '\\.env\\b',
    '\\bnpm (run|i|install)\\b',
    '\\bnode_modules\\b',
    // endpoints / internals
    '/api/[a-z0-9\\-_/]+',
    '\\b(PostgREST|IndexedDB|sessionStorage|localStorage|JWT|reCAPTCHA|recaptcha)\\b',
    '\\b(redirect_uri_mismatch|redirect URI|callback URL|OAuth client|client secret|anon key|service[ _-]role key|authorized (redirect URIs|domains|JavaScript origins)|whitelisted)\\b',
    // providers / consoles
    '\\b(Supabase|Firebase|Brevo|Resend|SendGrid|Twilio|Vercel|MessageBird|SMTP|Postgres)\\b',
    '(console\\.cloud\\.google\\.com|supabase\\.com/dashboard|console\\.firebase\\.google\\.com|dashboard\\.brevo\\.com)',
    // deploy / build ki baat
    '\\b(deploy|deployment|redeploy|bundle|this build|is build|env var|environment variable|localhost|127\\.0\\.0\\.1|restart the server|server restart)\\b',
    // database internals — Postgres/PostgREST error text names tables, columns
    // and the query PLAN. None of it is actionable for a student, and all of it
    // tells a visitor how the deployment's schema is built. This group exists
    // because the "Sync issue: chats" banner printed a planner diagnostic
    // verbatim into every user's screen:
    //   FULL JOIN is only supported with merge-joinable or hash-joinable join
    //   conditions
    // (root cause + fix: supabase/migrations/030_fix_channel_institution_stamp.sql).
    // Wordings are matched narrowly — `column x.y does not exist`, not bare
    // `does not exist`, which legitimate copy uses ("This ID does not exist").
    '\\b(FULL|LEFT|RIGHT|INNER|CROSS)\\s+(?:OUTER\\s+)?JOIN\\b',
    '\\b(merge-joinable|hash-joinable|join conditions?)\\b',
    '\\b(PL/pgSQL|plpgsql|SQLSTATE|schema cache|query plan|execution plan|nested loop)\\b',
    '\\bsyntax error at or near\\b',
    '\\b(?:column|relation|table|function|schema|view)\\s+"?[A-Za-z_][A-Za-z0-9_."()]*"?\\s+does not exist\\b',
    '\\bpermission denied for (?:table|relation|column|schema|database|function)\\b',
    '\\b(?:violates not-null constraint|duplicate key value|check constraint)\\b',
    // dev jargon
    '\\b(diagnostic|diagnostics|verdict|endpoint|payload|API key|configured nahi|not configured|configuration gap|provider (enabled|disabled|OFF|ON))\\b',
    '\\b(demo mode|demo inbox|demo account|demo batch|dev code|devOtp)\\b',
    'docs/',
  ].join('|'),
  'i'
);

/** Kya is text me developer-only hissa hai? */
export function hasDevDetail(text: string): boolean {
  return DEV_MARKER.test(String(text ?? ''));
}

/** Sentence-ish tukde (`.`, `!`, `?`, newline, ya bullet par todo). */
function splitSentences(text: string): string[] {
  return String(text)
    .split(/(?<=[.!?।])\s+|\n+|(?<=\s)•\s*/)
    .map((s) => s.trim())
    .filter(Boolean);
}

const DEFAULT_FALLBACK = 'Something went wrong. Please try again.';

/**
 * Dev-only hissa hata kar user ke layak message.
 *
 * @param raw      jo string service/server ne di
 * @param fallback jab poora message hi dev-only ho tab dikhane wali saaf copy
 */
export function userFacingMessage(raw?: string | null, fallback: string = DEFAULT_FALLBACK): string {
  const text = String(raw ?? '').trim();
  if (!text) return fallback;

  const kept = splitSentences(text).filter((s) => !DEV_MARKER.test(s));
  if (!kept.length) return fallback;

  const out = kept.join(' ').replace(/\s{2,}/g, ' ').trim();
  // Ek adhura tukda (jaise sirf "Fix:") dikhane se behtar hai fallback.
  return out.length < 8 ? fallback : out;
}

/**
 * Do copy ek saath: developer wala detailed text aur visitor wala saaf text.
 * Service-layer messages ke liye — jahan ek hi string dono ko dikhti thi.
 */
export function forViewer(devText: string, userText: string): string {
  return isDevPanelEnabled() ? devText : userText;
}

/** Poori raw string — sirf dev panel/console ke liye, kabhi user ke saamne nahi. */
export function devDetail(raw?: string | null): string {
  return String(raw ?? '').trim();
}

/**
 * Render-time choke point: `{displayError(error)}`.
 *
 * Dev gate khula ho (`?dev=1` / local dev build) to poori raw string — deployer
 * ko env-var aur console steps chahiye. Band ho to sirf saaf copy. Isse ye
 * guarantee banti hai ki service layer chahe jo bhi detailed message throw kare,
 * wo screen par kabhi nahi pahunchta.
 */
export function displayError(raw?: string | null, fallback?: string): string {
  const text = String(raw ?? '');
  if (!text.trim()) return '';
  if (isDevPanelEnabled()) return text;
  return userFacingMessage(text, fallback);
}

/* ------------------------------------------------------------------------- */
/*  Ready-made friendly copy for the failures users actually hit              */
/* ------------------------------------------------------------------------- */

/** Google OAuth config toota hua hai — user ki galti nahi. */
export const GOOGLE_UNAVAILABLE =
  'Google sign-in could not complete. Please try again, or sign in with your email and password.';

/** Email bhejne wala provider kaam nahi kar raha. */
export const EMAIL_UNAVAILABLE =
  "We could not send that code right now. Please try again in a little while, or sign in with your mobile number instead.";

/** SMS bhejne ka koi rasta nahi. */
export const SMS_UNAVAILABLE =
  'Mobile OTP is not available right now. Please sign in with your email and password instead.';

/** AI provider key missing. */
export const AI_UNAVAILABLE =
  'The AI assistant is temporarily unavailable. Everything else keeps working — please try again later.';

/** Success/notice strip ka fallback — jab poora message hi dev-only nikle. */
export const NOTICE_OK = 'Done — you can continue.';

/** Backend (database) connect nahi — data sirf isi device par. */
export const OFFLINE_DEVICE_ONLY =
  'You are seeing data saved on this device only. Changes will sync once the connection is back.';
