/**
 * Phone-number normalisation — shared by the browser AND the server.
 *
 * Both ends of the OTP flow have to agree on the exact digits a code was sent
 * to, because that string is the key of the pending-code store: if the browser
 * stores `+919876543210` and the server looks up `9876543210`, verification
 * fails with "invalid code" for a code that was delivered correctly.
 *
 * Deliberately dependency-free (no firebase, no supabase imports) so server.ts
 * can use it without dragging the browser SDKs into the server bundle.
 */

export type NormalizedPhone = { ok: true; value: string } | { ok: false; error: string };

/**
 * Normalise to E.164 (`+919876543210`). Firebase, Supabase and Twilio all
 * reject anything else, and the two failure modes users actually hit are a bare
 * 10-digit Indian number and spaces/dashes copied from a contact card.
 */
export function normalizePhoneE164(raw: string, defaultCountryCode = '+91'): NormalizedPhone {
  const cleaned = String(raw || '').replace(/[\s\-().]/g, '');
  if (!cleaned) return { ok: false, error: 'Enter your mobile number.' };

  let candidate = cleaned;
  if (candidate.startsWith('00')) candidate = `+${candidate.slice(2)}`;
  if (!candidate.startsWith('+')) {
    // Bare national digits: assume the default country, never a silent guess
    // when the user already typed a '+'-less international form with a country
    // code that does not match (they must type '+', that is the only safe rule).
    if (/^\d{10}$/.test(candidate)) candidate = `${defaultCountryCode}${candidate}`;
    else return { ok: false, error: 'Include the country code, e.g. +91 98765 43210.' };
  }

  if (!/^\+\d{8,15}$/.test(candidate)) {
    return { ok: false, error: 'That does not look like a valid international mobile number.' };
  }
  return { ok: true, value: candidate };
}
