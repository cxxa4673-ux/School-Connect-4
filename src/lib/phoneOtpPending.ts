/**
 * The pending SMS challenge, remembered OUTSIDE module memory.
 *
 * `sendSmsOtp` keeps `pendingPhone` / `sentVia` / `confirmation` in module-level
 * variables. Those survive re-renders but NOT a page reload — and on a phone a
 * reload is the NORMAL case: the visitor leaves the browser to read the SMS,
 * Android reclaims the tab, and coming back the flow has forgotten both the
 * number and which provider sent the code. The code the visitor is holding then
 * cannot be entered at all ("No code is pending. Request one first." — a lie
 * about a code that does exist and is still valid).
 *
 * So the number + the channel that actually sent are mirrored here at send time:
 *   - `verifySmsOtp` restores them, which makes a `server`-channel or
 *     `supabase`-channel code verifiable again after a reload (both keep the
 *     challenge on their own side);
 *   - `usePhoneOtp` restores the CODE STEP, so the visitor lands where they were
 *     instead of retyping the number and burning a second SMS.
 *
 * sessionStorage, deliberately: the challenge belongs to THIS tab's sign-in
 * attempt and dies with the tab. A Firebase challenge cannot be rebuilt from it
 * (the web SDK's confirmation object is per-page), so the honest "request a new
 * code" answer stays exactly as it was.
 */

export const PHONE_CHALLENGE_KEY = 'sc_phone_otp_pending';

/**
 * How long a remembered challenge may be restored. Providers expire codes in
 * ~10 minutes; this is only the ceiling for "do not even offer the code box",
 * never a substitute for the provider's own expiry check.
 */
export const PHONE_CHALLENGE_TTL_MS = 15 * 60 * 1000;

export type PhoneChallengeProvider = 'supabase' | 'firebase' | 'server' | 'local';

export interface PhoneChallenge {
  /** E.164 as the provider received it. */
  phone: string;
  /** The channel that actually sent the code — never re-derived from settings. */
  provider: PhoneChallengeProvider;
  at: number;
}

const PROVIDERS: readonly PhoneChallengeProvider[] = ['supabase', 'firebase', 'server', 'local'];

function storage(): Storage | null {
  try {
    return typeof sessionStorage === 'undefined' ? null : sessionStorage;
  } catch {
    /* blocked by privacy settings — the flow still works without the memory */
    return null;
  }
}

export function rememberPhoneChallenge(
  phone: string,
  provider: PhoneChallengeProvider,
  at: number = Date.now()
): void {
  const store = storage();
  if (!store || !phone) return;
  try {
    store.setItem(PHONE_CHALLENGE_KEY, JSON.stringify({ phone, provider, at } satisfies PhoneChallenge));
  } catch {
    /* quota/full storage: not worth failing a send over */
  }
}

/** The still-fresh challenge for this tab, or null (expired records are dropped). */
export function readPhoneChallenge(now: number = Date.now()): PhoneChallenge | null {
  const store = storage();
  if (!store) return null;
  try {
    const raw = store.getItem(PHONE_CHALLENGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PhoneChallenge> | null;
    const phone = typeof parsed?.phone === 'string' ? parsed.phone.trim() : '';
    const at = typeof parsed?.at === 'number' && Number.isFinite(parsed.at) ? parsed.at : 0;
    const provider = PROVIDERS.includes(parsed?.provider as PhoneChallengeProvider)
      ? (parsed?.provider as PhoneChallengeProvider)
      : null;
    if (!phone || !provider || !at) {
      store.removeItem(PHONE_CHALLENGE_KEY);
      return null;
    }
    if (now - at > PHONE_CHALLENGE_TTL_MS) {
      store.removeItem(PHONE_CHALLENGE_KEY);
      return null;
    }
    return { phone, provider, at };
  } catch {
    return null;
  }
}

export function forgetPhoneChallenge(): void {
  const store = storage();
  if (!store) return;
  try {
    store.removeItem(PHONE_CHALLENGE_KEY);
  } catch {
    /* ignore */
  }
}

/**
 * Seconds left of the resend cooldown for a restored challenge — the visitor
 * does not get a fresh 30 seconds just because the page reloaded, which would
 * otherwise let a double-tap fire two SMS to the same number.
 */
export function phoneChallengeCooldownLeft(
  challenge: PhoneChallenge,
  windowSec: number,
  now: number = Date.now()
): number {
  const elapsed = Math.max(0, Math.floor((now - challenge.at) / 1000));
  return Math.max(0, windowSec - elapsed);
}
