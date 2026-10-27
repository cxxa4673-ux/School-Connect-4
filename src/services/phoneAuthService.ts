/**
 * @dev-text-gated-downstream
 * Firebase/Supabase Phone provider ke console steps, env-var naam aur reCAPTCHA internals — ye sab DEPLOYER ke liye hai, visitor ke liye nahi.
 *
 * Contract: is file ki koi bhi dev-facing string UI tak SIRF sanitizer se
 * pahunchti hai — `displayError()` / `userFacingMessage()` / `forViewer()`
 * (src/lib/userFacingError.ts). Dev gate band hone par (normal visitor) wo
 * helper dev hissa hata kar saaf copy, ya diye gaye fallback, ko render karta
 * hai. Yahan detailed string add karna theek hai; use bina sanitizer ke render
 * karna nahi — src/lib/__tests__/devTextHidden.test.tsx pakad lega.
 */
/**
 * Phone / SMS OTP sign-in, with three interchangeable providers:
 *
 *   'firebase'  Firebase Phone Auth (invisible reCAPTCHA + Firebase SMS), then
 *               the Firebase ID token is handed to OUR server, which verifies
 *               it and returns the app session (+ a one-time Supabase session
 *               token when Supabase is configured, so RLS/data work too).
 *               PRIMARY by default — the owner's rule is "pehle Firebase, agar
 *               Firebase na ho to Supabase", and it needs no paid sender.
 *               ⚠️ It is NOT a promise of an SMS: Firebase asks Google to
 *               deliver, and Google chooses the channel. Where its SMS route is
 *               filtered (Indian operators + TRAI/DLT: the normal case here),
 *               the code arrives as a reCAPTCHA challenge or an automated VOICE
 *               CALL instead, and no setting in the Firebase console or this
 *               codebase changes that. See PHONE_OTP_PROVIDER below.
 *
 *   'supabase'  Supabase's own phone provider: signInWithOtp({ phone }) +
 *               verifyOtp({ phone, token, type: 'sms' }). Produces a REAL
 *               Supabase session directly. Used only when this build has no
 *               Firebase config, or as the reverse-fallback when Firebase Phone
 *               is itself switched off / region-blocked.
 *
 *   'server'    OUR server mints the 6-digit code and texts it through
 *               Twilio or 2Factor (`SMS_PROVIDER`), then verifies it at
 *               /api/auth/verify-login-otp. The only channel that IS an SMS by
 *               construction. LAST in the default order, but it becomes the
 *               primary the moment the deployment sets `PHONE_OTP_PROVIDER=sms`
 *               — the switch for "mujhe call nahi, SMS OTP chahiye". A pinned
 *               channel is a preference, never a dead end: if it refuses, the
 *               remaining channels are tried (and every refusal is reported).
 *
 * ── What this deliberately does NOT do ──────────────────────────────────────
 * A common snippet for this flow "syncs" Firebase with Supabase by signing in to
 * a synthetic account whose email is built from the phone number and whose
 * "password" is a fixed prefix plus the Firebase UID. That is not a sync, it is a
 * back door: Firebase UIDs are not secret (they appear in ID tokens, REST
 * responses and analytics exports), so anyone who learns one UID can compute that
 * password and sign in as that user — and whoever registers a phone number first
 * owns the synthetic account forever.
 *
 * So: no password is ever derived in the browser, no phantom internal-email
 * accounts are created, and the Firebase ID token (short-lived, signed,
 * single-purpose) is the only thing handed over — to our server, where the
 * signature is actually verified.
 *
 * ── Session state ──────────────────────────────────────────────────────────
 * The verifier/confirmation live in module scope, not `window`. `window.*`
 * globals survive component unmounts and StrictMode remounts, which leaves a
 * consumed reCAPTCHA verifier attached to a destroyed DOM node — Firebase then
 * fails every later attempt with `auth/argument-error` until a hard reload.
 * `resetPhoneOtpFlow()` is the explicit, testable way to drop that state.
 */

import { logger } from '../lib/logger';
import { getStorageMode, isFirebaseConfigured, isServerSmsAvailable, isSupabaseConfigured } from '../lib/config';
import { getSupabase } from '../lib/supabase';
import { issueLocalCode, checkLocalCode } from '../lib/localOtp';
import {
  forgetPhoneChallenge,
  readPhoneChallenge,
  rememberPhoneChallenge,
} from '../lib/phoneOtpPending';
import type { AuthResult } from './authService';
import {
  // Union of both branches' needs: absorbLoginServerSession + syncServerSession
  // adopt the server-minted app session a phone login is handed (without it the
  // user was signed in everywhere except the API), writeFallbackSession is the
  // local-registry fallback for a verified number, and requestLoginOtp /
  // verifyLoginOtp drive the 'server' SMS channel (Twilio/2Factor).
  absorbLoginServerSession,
  ensureProfile,
  findLocalPhoneAccount,
  localSchoolConnectIds,
  pickUnusedScId,
  rememberLocalPhoneAccount,
  requestLoginOtp,
  syncServerSession,
  verifyLoginOtp,
  writeFallbackSession,
  writeSession,
} from './authService';
import type { UserProfile } from '../types';
import { loadFirebaseAuth, type FirebaseConfirmationResult, type FirebaseRecaptchaVerifier } from '../firebaseClient';
import { normalizePhoneE164 } from '../lib/phoneE164';
import { getPhoneOtpChannelPreference } from '../lib/phoneOtpChannel';
import { exchangeMintedTokenHash } from './supabaseSessionExchange';

export type PhoneOtpProvider = 'supabase' | 'firebase' | 'server' | 'local';

export interface PhoneOtpSendResult {
  ok: boolean;
  provider?: PhoneOtpProvider;
  message?: string;
  error?: string;
  /** The provider the app tried is not usable here (e.g. SMS not enabled in the
   *  Supabase dashboard). The UI offers the other provider when available. */
  providerUnavailable?: boolean;
  /** Supabase confirmed the address but requires the code before a session exists. */
  needsCode?: boolean;
  /** The E.164 number the code was actually sent to (what the UI should echo). */
  sentTo?: string;
  /** Demo/local mode only: the code itself, for the "demo inbox" chip. */
  devOtp?: string;
}

export interface PhoneOtpVerifyResult extends AuthResult {
  provider?: PhoneOtpProvider;
  /** True when the account had to be created while verifying. */
  newAccount?: boolean;
}

// ---------------------------------------------------------------------------
// Phone number handling
// ---------------------------------------------------------------------------

/**
 * Normalisation now lives in `src/lib/phoneE164.ts` so the SERVER can use the
 * exact same rule when it stores and looks up a pending SMS code (a mismatch
 * there shows up as "invalid code" for a code that arrived fine). Re-exported
 * here so every existing caller keeps working.
 */
export { normalizePhoneE164 } from '../lib/phoneE164';
export type { NormalizedPhone } from '../lib/phoneE164';

// ---------------------------------------------------------------------------
// Provider selection
// ---------------------------------------------------------------------------

/**
 * Which provider to use BY DEFAULT — and what that default costs.
 *
 * FIREBASE-FIRST (product decision — the owner asked for "pehle Firebase se
 * hoga, agar Firebase na ho tab Supabase se"): when the Firebase web config is
 * present, the OTP goes through Firebase Phone Auth, regardless of whether a
 * Supabase project is also configured. Only when this build has no Firebase
 * config do we fall back to Supabase's phone provider (Twilio/MessageBird sender
 * in the Supabase dashboard), and then to the server's own SMS sender.
 *
 * ⚠️ This order chooses WHO SENDS, not HOW the code is delivered. Firebase Phone
 * Auth sends nothing itself — it asks Google, and GOOGLE picks the channel: an
 * SMS where the carrier accepts it, otherwise a reCAPTCHA challenge or an
 * automated voice call that reads the code out. There is no setting for that, in
 * the Firebase console or in the SDK, so an app on this path cannot promise an
 * SMS. In India, where operators drop unregistered international SMS routes
 * (TRAI/DLT), "OTP call par aa raha hai" is precisely what a WORKING Firebase
 * setup looks like from the user's side: nothing fails loudly, the channel was
 * simply never ours to choose.
 *
 * 'server' is the only channel in this file that is SMS by construction: the
 * server mints the 6-digit code and posts it to Twilio / 2Factor (an Indian DLT
 * route that can legally text), then verifies it at
 * /api/auth/verify-login-otp — the session bridge a Firebase login gets, it gets
 * too (that mint was fixed in the previous audit). It works with no card and no
 * Firebase Blaze (a 2Factor key + UPI recharge is enough), and it is available
 * when the boot-time /api/public-config reported `smsAvailable`. Pin it with
 * `PHONE_OTP_PROVIDER=sms` — see `resolvePhoneProvider()`.
 *
 * Send-time safety net: on any path, if the chosen provider reports itself
 * unusable (provider OFF, the SMS region is not allowed, or the Spark/free-plan
 * billing block — the exact "OTP box aata hai par SMS nahi aata" trap),
 * `sendSmsOtp` walks the remaining channels instead of handing the user a dead
 * end. `null` means phone sign-in is not wired up on this deployment at all —
 * the UI must say so rather than pretend.
 */
export function activePhoneProvider(): PhoneOtpProvider | null {
  if (isFirebaseConfigured()) return 'firebase';
  if (getStorageMode() === 'supabase' && isSupabaseConfigured()) return 'supabase';
  if (isServerSmsAvailable()) return 'server';
  return null;
}

/**
 * Can this deployment text a code at all? Components use this to decide whether
 * to offer the phone tab, rather than showing a form that can only fail.
 */
export function isPhoneOtpUsable(): boolean {
  return activePhoneProvider() !== null;
}

/**
 * Runtime override for this tab (a settings toggle / test seam). It wins over
 * the deployment-level pin below.
 */
let forcedProvider: PhoneOtpProvider | 'auto' = 'auto';
export function setPhoneOtpProviderPreference(pref: PhoneOtpProvider | 'auto'): void {
  forcedProvider = pref;
}

/**
 * The channel to use HERE, honouring the deployment's `PHONE_OTP_PROVIDER` pin.
 *
 * Order of precedence:
 *   1. `forcedProvider` — in-app override for this tab.
 *   2. the pinned channel from `/api/public-config` (`PHONE_OTP_PROVIDER=sms` →
 *      'server', i.e. a real SMS through the server's own sender).
 *   3. `activePhoneProvider()` — the Firebase-first default above.
 *
 * A pin is honoured only when that channel can actually send on this build
 * ('server' needs `smsAvailable`, 'firebase' needs the Firebase config,
 * 'supabase' needs Supabase), so a wrong env value degrades to the default
 * instead of breaking sign-in. `sendSmsOtp` then walks the remaining channels if
 * the pinned one refuses, so pinning is a preference, never a dead end.
 */
export function resolvePhoneProvider(): PhoneOtpProvider | null {
  const pinned: PhoneOtpProvider | 'auto' =
    forcedProvider !== 'auto' ? forcedProvider : getPhoneOtpChannelPreference() ?? 'auto';
  if (pinned === 'supabase' && isSupabaseConfigured()) return 'supabase';
  if (pinned === 'firebase' && isFirebaseConfigured()) return 'firebase';
  if (pinned === 'server' && isServerSmsAvailable()) return 'server';
  return activePhoneProvider();
}

// ---------------------------------------------------------------------------
// Module-scoped flow state
// ---------------------------------------------------------------------------

let verifier: FirebaseRecaptchaVerifier | null = null;
let verifierLoading: Promise<FirebaseRecaptchaVerifier> | null = null;
let confirmation: FirebaseConfirmationResult | null = null;
/** The number a code is pending for; also the value verify() must be called with. */
let pendingPhone: string | null = null;
/**
 * The provider that ACTUALLY sent the pending code, or null when none is pending.
 *
 * Verification must follow this rather than re-running `resolvePhoneProvider()`:
 * `sendSmsOtp` can fall back from Supabase to Firebase at send time (see the
 * "Phone provider is switched off" branch), and a Firebase code handed to
 * `supabase.auth.verifyOtp` can never match. Pinning the provider that did the
 * sending keeps send and verify on the same channel.
 */
let sentVia: PhoneOtpProvider | null = null;

/**
 * Create (once) the invisible reCAPTCHA verifier Firebase needs before it will
 * text anything. Kept module-level and REUSED by sendSmsOtp: constructing a
 * second verifier for the same container is the classic `auth/argument-error`,
 * and a consumed verifier cannot be reused either — which is why every failure
 * path in this file calls resetPhoneOtpFlow().
 *
 * `containerId` must point at an element that is ALREADY in the document.
 */
export async function initRecaptcha(containerId = 'recaptcha-container'): Promise<FirebaseRecaptchaVerifier> {
  if (verifier) return verifier;
  if (verifierLoading) return verifierLoading;

  verifierLoading = (async () => {
    const fb = await loadFirebaseAuth();
    if (typeof document !== 'undefined' && !document.getElementById(containerId)) {
      const el = document.createElement('div');
      el.id = containerId;
      document.body.appendChild(el);
    }
    verifier = new fb.RecaptchaVerifierCtor(
      containerId,
      { size: 'invisible', callback: () => undefined },
      fb.auth
    );
    return verifier;
  })().catch((err: unknown) => {
    verifierLoading = null;
    verifier = null;
    throw err instanceof Error ? err : new Error(String(err));
  });

  return verifierLoading;
}

/**
 * Throw away everything about the in-flight attempt.
 *
 * The verifier MUST be cleared and rebuilt before a retry: a reCAPTCHA token is
 * single-use, so reusing it makes every subsequent send fail with
 * `auth/argument-error`. Call this on error, on unmount, and on "use a
 * different number".
 */
export function resetPhoneOtpFlow(): void {
  try {
    verifier?.clear();
  } catch {
    /* already consumed */
  }
  verifier = null;
  verifierLoading = null;
  confirmation = null;
  pendingPhone = null;
  sentVia = null;
  // The tab-level memory must go with it, or a reset form would still offer the
  // old number's code step after the next reload.
  forgetPhoneChallenge();
}

/** Test seam: drop all module state between cases. */
export function __resetPhoneAuthForTests(): void {
  resetPhoneOtpFlow();
}

/** Read-only view for the UI: the number a code is pending for, or null. */
export function phoneOtpPendingFor(): string | null {
  return pendingPhone;
}

// ---------------------------------------------------------------------------
// Send
// ---------------------------------------------------------------------------

/** Ask the active provider for an SMS code. */
export async function sendSmsOtp(
  rawPhone: string,
  defaultCountryCode = '+91'
): Promise<PhoneOtpSendResult> {
  const phone = normalizePhoneE164(rawPhone, defaultCountryCode);
  if (!phone.ok) return { ok: false, error: phone.error };

  const provider = resolvePhoneProvider();
  if (!provider) {
    // Demo/local deployments usually have no SMS sender. Auto-detect sign-in
    // promises "type a number → get an account", so local mode falls back to a
    // locally minted 6-digit code shown in the demo inbox chip — the gate is
    // still real (verifySmsOtp validates it), only the delivery is simulated.
    if (getStorageMode() === 'local') {
      pendingPhone = phone.value;
      confirmation = null;
      rememberPhoneChallenge(phone.value, 'local');
      const code = issueLocalCode(`sms:${phone.value}`);
      return {
        ok: true,
        provider: 'local',
        needsCode: true,
        sentTo: phone.value,
        devOtp: code,
        message: `Demo SMS — no real text is sent here. Your code for ${phone.value} is shown on the card.`,
      };
    }
    return {
      ok: false,
      providerUnavailable: true,
      error:
        'SMS sign-in is not configured on this deployment. Enable Supabase Phone auth (Dashboard → Authentication → Providers → Phone, plus a Twilio or MessageBird account), ' +
        "or add VITE_FIREBASE_* to .env and turn on the Phone sign-in method in the Firebase console.",
    };
  }

  // --- Firebase send, shared by the normal 'firebase' path and the fallthrough
  //     below when Supabase's Phone provider turns out to be switched off. ---
  const sendViaFirebase = async (): Promise<PhoneOtpSendResult> => {
    try {
      const fb = await loadFirebaseAuth();
      const built = await initRecaptcha();
      confirmation = await fb.signInWithPhoneNumber(fb.auth, phone.value, built);
      pendingPhone = phone.value;
      sentVia = 'firebase';
      rememberPhoneChallenge(phone.value, 'firebase');
      return {
        ok: true,
        provider: 'firebase',
        needsCode: true,
        sentTo: phone.value,
        message: `OTP sent to ${phone.value} — enter the 6-digit code below.`,
      };
    } catch (err) {
      // A failed send consumes the reCAPTCHA token; reset so the retry can work.
      resetPhoneOtpFlow();
      const msg = readable(err, 'Could not send the SMS code.');
      // REVERSE FALLBACK: Firebase's Phone provider can itself be unusable —
      // switched off, region-blocked, or billing-blocked on the Spark/free plan
      // (the live project's "Mobile OTP configured nahi hai" case). Walk the
      // remaining channels (Supabase Phone, then the server's own SMS sender)
      // before handing the user a dead end; every failure is merged into ONE
      // combined message so the deployer sees ALL of them, not just the last.
      // (Deliberately NOT triggered by rate limits: a `too-many-requests` must
      // not silently burn a paid send on another provider.)
      const providerDead =
        // A reCAPTCHA / app-credential failure is the same kind of dead end as a
        // switched-off provider: Firebase asks for the challenge BEFORE any SMS
        // exists, so the error says nothing about delivery — it means THIS
        // browser can never get a code from Firebase. Seen in the wild as a
        // privacy extension blocking the challenge script, or a web API key that
        // does not allow the reCAPTCHA check. It used to end the attempt on a
        // Firebase-only error while a working server SMS sender (2Factor /
        // Twilio) sat unused, which is the "number se login nahi ho raha" shape
        // on a deployment that CAN text.
        //
        // Deliberately NOT widened to every error: `too-many-requests` (a rate
        // limit) and plain network failures must not silently burn a paid send
        // on another provider — the phone form offers that second channel as an
        // explicit button instead.
        /invalid-app-credential|missing-app-credential|invalid-site-key|recaptcha/i.test(msg) ||
        /operation-not-allowed|configuration-not-found|provider.*(disabled|not enabled)|not enabled.*provider|until this region enabled|api-key-not-valid|billing|quota-exceeded|quota exceeded|permission-denied/i.test(
          msg
        );
      if (providerDead) {
        const tried: string[] = [`Firebase SMS: ${firebaseHint(msg)}`];
        if (isSupabaseConfigured() && resolvePhoneProvider() !== 'supabase') {
          const viaSupabase = await sendViaSupabase();
          if (viaSupabase.ok) return viaSupabase;
          tried.push(`Supabase SMS: ${viaSupabase.error}`);
        }
        if (isServerSmsAvailable()) {
          const viaServer = await sendViaServer();
          if (viaServer.ok) return viaServer;
          tried.push(`Server SMS: ${viaServer.error}`);
        }
        // providerUnavailable is the UI's "no channel worked on this
        // deployment" signal (PhoneOtpForm renders the owner setup guide for
        // it). It must fire even when NO other channel exists to try — that is
        // the most common dead end (only Firebase, on the free plan) and the
        // old `tried.length > 1` guard hid it, leaving the user a bare
        // Firebase error with no way forward.
        return {
          ok: false,
          provider: 'firebase',
          providerUnavailable: true,
          error:
            tried.join(' · ') +
            ' — koi bhi SMS channel is deployment par kaam nahi kar raha. Koi EK enable karo: ' +
            '(A) Firebase Console → Authentication → Sign-in method → Phone → ENABLE (+ Blaze plan + SMS region India allow), ya ' +
            '(B) Supabase Dashboard → Authentication → Providers → Phone (+ SMS sender), ya ' +
            '(C) server SMS: TWOFACTOR_API_KEY set karo (+ SMS_PROVIDER=twofactor) — bina card, UPI recharge.',
        };
      }
      return { ok: false, provider: 'firebase', error: firebaseHint(msg) };
    }
  };

  /** Supabase Phone send, extracted so the Firebase path above can fall back to it. */
  const sendViaSupabase = async (): Promise<PhoneOtpSendResult> => {
    const supabase = getSupabase();
    if (!supabase) return { ok: false, providerUnavailable: true, error: 'Supabase client unavailable.' };
    try {
      // Supabase creates the account if the number is new — no separate signup call.
      // No `channel` option: with `phone` set, supabase-js always uses SMS
      // (email OTP is the `{ email }` variant of the same call).
      const { error } = await supabase.auth.signInWithOtp({ phone: phone.value });
      if (error) {
        // GoTrue reports a switched-off Phone provider both as prose ("Phone
        // provider is not enabled") and as a snake_case error code
        // (`phone_provider_not_enabled`, `sms_provider_not_enabled`). The old
        // pattern only matched the prose form, so the code form fell through to
        // the generic error branch and the Firebase fallback below never ran.
        // Normalising underscores first covers both.
        const normalizedMsg = (error.message || '').replace(/_/g, ' ');
        const notEnabled =
          /phone provider|sms provider|phone sign ?in|not enabled|disabled/i.test(normalizedMsg);
        return {
          ok: false,
          provider: 'supabase' as const,
          providerUnavailable: notEnabled,
          error: notEnabled
            ? 'Supabase rejected the request because the Phone provider is switched off. Enable it in Dashboard → Authentication → Providers → Phone and add an SMS sender.'
            : error.message,
        };
      }
      pendingPhone = phone.value;
      sentVia = 'supabase';
      rememberPhoneChallenge(phone.value, 'supabase');
      return {
        ok: true,
        provider: 'supabase' as const,
        needsCode: true,
        sentTo: phone.value,
        message: `A 6-digit code is on its way to ${phone.value}. It expires in 10 minutes.`,
      };
    } catch (err) {
      return { ok: false, provider: 'supabase' as const, error: readable(err, 'Could not send the SMS code.') };
    }
  };

  /** Server send: OUR server mints the code and texts it itself (Twilio/2Factor).
   *  The only channel that is guaranteed to be an SMS — which is why
   *  `PHONE_OTP_PROVIDER=sms` pins to it. Used as the primary when neither
   *  Firebase nor Supabase Phone exists, as the pinned channel when the
   *  deployment asks for it, and as the last fallback when the others report
   *  themselves unusable. */
  const sendViaServer = async (): Promise<PhoneOtpSendResult> => {
    try {
      const res = await requestLoginOtp(phone.value, 'phone');
      if (!res.ok) {
        return {
          ok: false,
          provider: 'server',
          // The server's 503 "cannot text" carries smsUnavailable — surface it
          // as providerUnavailable so the UI's owner setup guide appears.
          providerUnavailable: res.smsUnavailable === true,
          error: res.error || 'Could not send the SMS code.',
        };
      }
      pendingPhone = phone.value;
      sentVia = 'server';
      rememberPhoneChallenge(phone.value, 'server');
      return {
        ok: true,
        provider: 'server',
        needsCode: true,
        sentTo: phone.value,
        devOtp: res.devOtp,
        message: res.message || `OTP sent to ${phone.value} — enter the 6-digit code below.`,
      };
    } catch (err) {
      return { ok: false, provider: 'server', error: readable(err, 'Could not send the SMS code.') };
    }
  };

  if (provider === 'firebase') {
    // FIREBASE-FIRST (owner's rule: "pehle Firebase, agar na ho to Supabase").
    // Firebase sends the real SMS directly to the device. Its catch block (see
    // sendViaFirebase) already walks the remaining channels (Supabase Phone,
    // then the server's own SMS sender) when Firebase reports itself unusable,
    // so nothing more is needed here.
    return await sendViaFirebase();
  }

  if (provider === 'server') {
    // The server's own sender (Twilio / 2Factor) is the SMS-guaranteed channel:
    // primary when neither Firebase nor Supabase Phone exists, and PINNED when
    // the deployment set PHONE_OTP_PROVIDER=sms so that a user gets a text
    // instead of whichever channel Google decides to use.
    const viaServer = await sendViaServer();
    if (viaServer.ok) return viaServer;

    // A refused send (no 2Factor balance, Twilio trial rejection, a non-+91
    // number on the 2Factor route) must not strand someone who is mid-login, so
    // walk the remaining channels the same way the Firebase path walks down to
    // this one. With no other channel configured, the server's own reason is
    // returned untouched — this is not an error message worth rewriting.
    const tried: string[] = [`Server SMS: ${viaServer.error || 'send failed'}`];
    if (isFirebaseConfigured()) {
      const viaFirebase = await sendViaFirebase();
      if (viaFirebase.ok) return viaFirebase;
      tried.push(`Firebase SMS: ${viaFirebase.error || 'send failed'}`);
    }
    if (isSupabaseConfigured() && getStorageMode() === 'supabase') {
      const viaSupabase = await sendViaSupabase();
      if (viaSupabase.ok) return viaSupabase;
      tried.push(`Supabase SMS: ${viaSupabase.error || 'send failed'}`);
    }
    if (tried.length === 1) return viaServer;
    return {
      ok: false,
      provider: 'server',
      providerUnavailable: true,
      error: `${tried.join(' · ')} — koi bhi channel code deliver nahi kar paya.`,
    };
  }

  // --- Supabase (only reached when this build has NO Firebase config) ---
  const result = await sendViaSupabase();
  if (result.ok) return result;

  // Supabase's Phone provider switched off: the server's own SMS sender is the
  // last channel before a dead end (same rule as the Firebase path above).
  if (result.providerUnavailable && isServerSmsAvailable()) {
    const viaServer = await sendViaServer();
    if (viaServer.ok) return viaServer;
    return {
      ok: false,
      provider: 'supabase',
      providerUnavailable: true,
      error: `Supabase SMS: ${result.error} · Server SMS: ${viaServer.error}`,
    };
  }
  return result;
}

function readable(err: unknown, fallback: string): string {
  const raw = err instanceof Error ? err.message : String(err || '');
  return raw ? raw : fallback;
}

/** Translate the Firebase error codes that developers actually see into fixes. */
function firebaseHint(message: string): string {
  if (/until this region enabled|region/i.test(message)) {
    // THE most common production blocker: the Phone provider is ON, but
    // Firebase's SMS region policy does not yet allow the user's country — the
    // OTP request is rejected so no text is ever sent. Say so plainly, with
    // the exact console path (this is a dashboard setting, not code).
    return (
      `Firebase Phone auth abhi is desh (India) ke liye SMS bhejne se rok raha hai (Firebase ka error: "${message}"). ` +
      'Theek karne ke liye (code me kuch nahi badalna): ' +
      '1) Firebase Console → Authentication → Sign-in method → Phone → ENABLE; ' +
      '2) Authentication → Settings → SMS region policy → "Allow for specific regions" me India (IN) add karo; ' +
      '3) Project Blaze (pay-as-you-go) plan par hona chahiye — free Spark plan ab phone-SMS nahi bhej sakta; ' +
      '4) Authentication → App Check enable karo. Save karke 2-5 minute wait karo, phir dobara Send code dabao.'
    );
  }
  if (/billing|quota-exceeded|quota exceeded/i.test(message)) {
    // The Spark (free) plan block: Firebase refuses to text until the project
    // is on Blaze with a billing card — Google/Supabase email keep working,
    // only SMS stops, which is exactly why "sab chalta hai, number par OTP
    // nahi aata". There is a no-card way out (the server sender below).
    return (
      `Firebase ne billing/quota ki wajah se SMS rok diya (Firebase ka error: "${message}"). ` +
      'Theek karne ke liye (code me kuch nahi badalna) — do me se EK: ' +
      '(1) Firebase project ko Blaze (pay-as-you-go) plan par upgrade karo + SMS region me India allow; ' +
      '(2) bina card: server SMS enable karo (TWOFACTOR_API_KEY + SMS_PROVIDER=twofactor) — phir number-par-OTP usi se jayega.'
    );
  }
  if (/operation-not-allowed|provider.*(disabled|not enabled)|not enabled.*provider/i.test(message)) {
    return (
      `Firebase ka Phone sign-in provider abhi enabled nahi hai (Firebase ka error: "${message}"). ` +
      'Firebase Console → Authentication → Sign-in method → Phone → Enable karo (aur Authorized domains me apni site ka domain add karo).'
    );
  }
  if (/argument-error|invalid-argument/i.test(message)) {
    return `${message} — usually the reCAPTCHA container #recaptcha-container was missing or the verifier was already used. Press "Send again" (it rebuilds the verifier).`;
  }
  if (/too-many-requests/i.test(message)) {
    return 'Too many codes requested for this number. Firebase locks the number for a while — wait a few minutes.';
  }
  if (/invalid-api-key|auth\/configuration-not-found|api-key-not-valid|unauthorized-domain/i.test(message)) {
    return 'Firebase ne is build ki config reject ki. Check karo ki VITE_FIREBASE_API_KEY / VITE_FIREBASE_AUTH_DOMAIN sahi hain, Phone sign-in method enabled hai, aur Authentication → Settings → Authorized domains me apni site ka domain maujood hai.';
  }
  return message;
}

// ---------------------------------------------------------------------------
// Verify
// ---------------------------------------------------------------------------

/** Verify the code the user typed and complete sign-in. */
export async function verifySmsOtp(code: string): Promise<PhoneOtpVerifyResult> {
  const digits = String(code || '').replace(/\D/g, '');
  if (digits.length !== 6) return { ok: false, error: 'Enter the full 6-digit code.' };

  // A reload (or the phone reclaiming the tab while the visitor is in the SMS
  // app) wipes the module-level challenge. Put it back from sessionStorage
  // BEFORE resolving the provider: a code that really arrived must not be met
  // with "No code is pending. Request one first."
  if (!pendingPhone) {
    const remembered = readPhoneChallenge();
    if (remembered) {
      pendingPhone = remembered.phone;
      // What actually sent beats what settings would pick now — the same rule
      // the in-memory `sentVia` has always followed.
      if (!sentVia) sentVia = remembered.provider;
    }
  }

  // Verify against the provider that ACTUALLY sent the pending code, not against
  // whatever the preference resolves to now: `sendSmsOtp` can fall back from
  // Supabase to Firebase at send time, and a Firebase code handed to
  // `supabase.auth.verifyOtp` can never match.
  const provider = sentVia ?? resolvePhoneProvider();
  if (!provider) {
    // Local demo fallback (mirror of sendSmsOtp's minted code): validate the
    // code, then either sign the number back in or create its account.
    if (getStorageMode() === 'local' && pendingPhone) {
      const phone = pendingPhone;
      const verdict = checkLocalCode(`sms:${phone}`, digits);
      if (!verdict.ok) return { ok: false, provider: 'local', error: verdict.error };
      pendingPhone = null;
      forgetPhoneChallenge();

      const existing = findLocalPhoneAccount(phone);
      if (existing) {
        writeSession(JSON.stringify({ mode: 'local', profile: existing.profile, email: existing.key }));
        // Give the API a credential for this phone login too — otherwise every
        // protected endpoint answered 401 for a user who had just verified a code.
        await syncServerSession(existing.profile);
        return { ok: true, provider: 'local', user: existing.profile, newAccount: false };
      }

      const digitsOnly = phone.replace(/\D/g, '');
      const profile: UserProfile = {
        id: `user_phone_${Date.now()}`,
        name: `Student ${digitsOnly.slice(-4)}`,
        email: '',
        phone,
        role: 'student',
        accountType: 'independent',
        // Four random digits have 9000 values, so a second demo account could
        // land on an id a parent already linked. Never mint a taken one.
        schoolConnectId: pickUnusedScId(localSchoolConnectIds()),
        avatar: '',
        targetExam: 'JEE Main',
        createdAt: new Date().toISOString(),
      };
      rememberLocalPhoneAccount(profile);
      writeSession(JSON.stringify({ mode: 'local', profile, email: `phone:${digitsOnly}` }));
      await syncServerSession(profile);
      return { ok: true, provider: 'local', user: profile, newAccount: true };
    }
    return { ok: false, error: 'SMS sign-in is not configured on this deployment.' };
  }
  if (!pendingPhone) return { ok: false, error: 'No code is pending. Request one first.' };
  const phone = pendingPhone;

  // --- Server: the code was minted by OUR server, so it is verified there too.
  // verifyLoginOtp also exchanges the Supabase magic-link token when the server
  // minted one, so RLS/data works — not just the local app session.
  if (provider === 'server') {
    try {
      const res = await verifyLoginOtp(phone, digits, 'phone');
      if (!res.ok) {
        if (/expired/i.test(res.error || '')) {
          pendingPhone = null;
          sentVia = null;
          forgetPhoneChallenge();
        }
        return { ok: false, provider, error: res.error || 'Verification failed.' };
      }
      pendingPhone = null;
      sentVia = null;
      forgetPhoneChallenge();
      return { ok: true, provider, user: res.user, newAccount: res.newAccount };
    } catch (err) {
      return { ok: false, provider, error: readable(err, 'Verification failed.') };
    }
  }

  if (provider === 'supabase') {
    const supabase = getSupabase();
    if (!supabase) return { ok: false, provider, error: 'Supabase client unavailable.' };
    try {
      const { data, error } = await supabase.auth.verifyOtp({ phone, token: digits, type: 'sms' });
      if (error) {
        // Keep the pending number so a mistyped code can be retried, but drop a
        // definitively expired challenge (the user must request a new SMS).
        if (/expired/i.test(error.message || '')) {
          pendingPhone = null;
          sentVia = null;
          forgetPhoneChallenge();
        }
        return { ok: false, provider, error: error.message };
      }
      if (!data.session || !data.user) {
        return { ok: false, provider, error: 'Supabase accepted the code but returned no session.' };
      }

      // Same hydration path as a password login: the profiles row is created or
      // read by the shared helper, so a phone account is not a second-class user.
      const profile = await ensureProfile(
        data.user.id,
        data.user.email || undefined,
        (data.user.user_metadata as Record<string, unknown>) || null
      );
      pendingPhone = null;
      sentVia = null;
      forgetPhoneChallenge();
      return {
        ok: true,
        provider,
        user: profile || undefined,
        error: profile ? undefined : 'Signed in, but the profile could not be loaded (offline or RLS denied).',
      };
    } catch (err) {
      return { ok: false, provider, error: readable(err, 'Verification failed.') };
    }
  }

  // --- Firebase: confirm the code, then exchange the ID token server-side ---
  if (!confirmation) {
    resetPhoneOtpFlow();
    return { ok: false, provider, error: 'The SMS challenge expired. Request a new code.' };
  }
  try {
    const cred = await confirmation.confirm(digits);
    const firebaseUser = cred?.user;
    if (!firebaseUser?.phoneNumber) {
      resetPhoneOtpFlow();
      return { ok: false, provider, error: 'Firebase returned no phone number for this sign-in.' };
    }
    // The ID token is short-lived and signature-checked server-side; it is the
    // only credential that leaves this browser.
    const idToken = await firebaseUser.getIdToken();

    const res = await fetch('/api/auth/phone-session', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken }),
    });
    const payload = (await res.json().catch(() => null)) as
      | {
          ok?: boolean;
          error?: string;
          user?: AuthResult['user'];
          newAccount?: boolean;
          message?: string;
          supabaseTokenHash?: string | null;
          supabaseRedirectTo?: string | null;
          appToken?: string | null;
          appRefreshToken?: string | null;
          appTokenExpiresAt?: number | null;
        }
      | null;

    if (!res.ok || !payload || payload.ok === false) {
      return {
        ok: false,
        provider,
        error: payload?.error || `The server could not open a session (HTTP ${res.status}).`,
      };
    }

    // The server verified this phone identity itself, so it signed an app
    // session for it. Phone accounts have no email, so the Supabase magic-link
    // exchange below is frequently unavailable — without this token the user was
    // signed in everywhere except the API.
    absorbLoginServerSession(payload, payload.user ?? null);

    // FIREBASE-FIRST bridge: when the server could mint a Supabase session for
    // this verified phone identity, exchange the one-time magic-link token so
    // owner-RLS tables (tests, bookmarks, chat, etc.) work — not just the local
    // app session. Non-blocking: the app session still works without it.
    let supabaseSessionReady = false;
    if (payload.supabaseTokenHash && getStorageMode() === 'supabase') {
      const supabase = getSupabase();
      if (supabase) {
        const exchange = await exchangeMintedTokenHash(supabase, payload.supabaseTokenHash);
        if (exchange.ok) {
          supabaseSessionReady = true;
        } else {
          logger.warn('[phone-auth] Supabase session exchange failed:', exchange.error);
        }
      }
    }

    // The bridge did NOT produce a Supabase session (no service-role key on this
    // deployment, or the exchange failed). Persist the verified identity as a
    // device session anyway — this is exactly what the Google path does. Without
    // it the shell is signed in with NOTHING stored, so the session watchdog
    // finds no Supabase token and logs the user out a couple of minutes later,
    // and a refresh drops them too. `upgradeLocalSessionToSupabase()` retries
    // the bridge on every boot, so this session is a floor, not a dead end.
    if (!supabaseSessionReady && getStorageMode() === 'supabase' && payload.user?.id) {
      const fallback = payload.user;
      try {
        rememberLocalPhoneAccount(fallback);
        writeFallbackSession(fallback, fallback.email || `phone:${phone.replace(/\D/g, '')}`);
        logger.warn(
          '[phone-auth] no Supabase session from the bridge — keeping a device session ' +
            '(it will be upgraded automatically on the next boot)'
        );
      } catch (err) {
        logger.warn('[phone-auth] could not persist the device session:', err);
      }
    }

    resetPhoneOtpFlow();
    return { ok: true, provider, user: payload.user, newAccount: payload.newAccount };
  } catch (err) {
    // A wrong code must NOT drop the challenge (the user may retry within the
    // Firebase session); anything else is unrecoverable, so reset.
    const msg = readable(err, 'Verification failed.');
    if (!/invalid-verification-code|code-does-not-match|confirm/i.test(msg)) resetPhoneOtpFlow();
    return { ok: false, provider, error: firebaseHint(msg) };
  }
}
