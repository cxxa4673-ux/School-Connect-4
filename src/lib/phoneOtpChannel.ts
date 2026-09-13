/**
 * @dev-text-gated-downstream
 * describePhoneOtpChannel() ki copy (vendor names: Twilio/2Factor/Firebase/Supabase) dev-facing hai.
 *
 * Contract: abhi ka single consumer `src/server/authDiagnostics.ts` hai — uska payload production
 * me `devDiagnosticsGate` ke peeche 404 deta hai, yani visitor ko ye copy dikhti hi nahi. Naya
 * consumer chahiye ho to string sanitizer (`displayError` / `userFacingMessage`,
 * src/lib/userFacingError.ts) se guzarne ke baad hi render ho — bina uske
 * devTextHidden.test.tsx fail karega.
 */
/**
 * Phone-OTP channel preference — the ONE rule both sides read.
 *
 * WHY THIS FILE EXISTS (2026-09-13, "OTP call par aa raha hai, SMS par nahi"):
 * `activePhoneProvider()` is deliberately Firebase-first, and Firebase Phone
 * Auth hands the *delivery* to Google: Google decides whether the code goes as
 * an SMS, a WhatsApp-ish message or an automated VOICE CALL, and there is no
 * toggle anywhere in the Firebase console for that. In India the SMS leg is
 * routinely dropped by operators (TRAI/DLT — an unregistered international
 * sender cannot text an Indian number), so the request "succeeds" and the code
 * arrives by call. That is not a bug in this app — it is the only channel
 * choice Firebase exposes.
 *
 * The server's own sender (`'server'` — Twilio or 2Factor, an Indian DLT route)
 * always sends a plain SMS, so deployments that have one can pin the flow to it
 * with `PHONE_OTP_PROVIDER=sms`. This module parses that value; `server.ts`
 * serves it on `/api/public-config`, `src/lib/config.ts` stores it, and
 * `resolvePhoneProvider()` in `phoneAuthService` acts on it (with the usual
 * fallbacks, so a pinned channel that cannot send still reaches the user).
 *
 * Lives in its own file because BOTH the browser bundle and the Node server
 * need the exact same aliases — a server that accepted `twilio` while the
 * client only understood `sms` would put the two on different channels, which
 * is how you get "code aaya par invalid hai".
 */

/** The channels a phone OTP can be delivered through (same ids as PhoneOtpProvider). */
export type PhoneOtpChannel = 'server' | 'firebase' | 'supabase';

/**
 * Parse a preference value. Returns `null` for anything unusable — including
 * `auto`, a typo, or an empty string — and the caller then keeps the default
 * order. A bad value must NEVER disable phone sign-in; it just means "no pin".
 *
 * Aliases are accepted on purpose: `SMS_PROVIDER` already speaks `twilio` /
 * `twofactor`, and an operator who sets `PHONE_OTP_PROVIDER=twilio` means "text
 * me through that sender", not "fail".
 */
export function normalizePhoneOtpChannel(raw?: string | null): PhoneOtpChannel | null {
  const v = String(raw ?? '').trim().toLowerCase();
  if (!v || v === 'auto' || v === 'default' || v === 'off') return null;
  // The server's own sender, under every name operators actually type.
  if (v === 'server' || v === 'sms' || v === 'twilio' || v === 'twofactor' || v === '2factor' || v === '2fa') {
    return 'server';
  }
  if (v === 'firebase' || v === 'phone' || v === 'google') return 'firebase';
  if (v === 'supabase' || v === 'gotrue') return 'supabase';
  return null;
}

/** A label for the dev diagnostics panel / login doctor. Never a secret. */
export function describePhoneOtpChannel(channel: PhoneOtpChannel | null): string {
  if (channel === 'server') return 'server SMS sender (Twilio/2Factor — real SMS, DLT route)';
  if (channel === 'supabase') return 'Supabase Phone provider';
  if (channel === 'firebase') return 'Firebase Phone Auth (Google picks SMS or voice call)';
  return 'auto (Firebase first, then Supabase Phone, then the server SMS sender)';
}

// ---------------------------------------------------------------------------
// The pinned channel, in one module-level variable.
//
// WHY NOT read it from `src/lib/config.ts` at the call site: `phoneAuthService`
// must work in unit tests that mock the whole config module, and the server
// needs the same value it computed for `/api/public-config`. One setter, one
// getter, no import tangle: whoever learns the value first (build-time VITE_
// var, then the boot-time runtime config) writes it here, and
// `resolvePhoneProvider()` reads it here.
// ---------------------------------------------------------------------------

let pinnedChannel: PhoneOtpChannel | null = null;

/**
 * Store a preference. Garbage is dropped rather than guessed — the caller keeps
 * the default order. Returns what was actually stored.
 */
export function setPhoneOtpChannelPreference(raw?: string | null): PhoneOtpChannel | null {
  pinnedChannel = normalizePhoneOtpChannel(raw);
  return pinnedChannel;
}

/** The pinned channel, or null = "no preference, use the default order". */
export function getPhoneOtpChannelPreference(): PhoneOtpChannel | null {
  return pinnedChannel;
}

/** Test hook: forget any pinned channel (config's resetRuntimeConfig uses it). */
export function resetPhoneOtpChannelPreference(): void {
  pinnedChannel = null;
}

