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

/** National digit counts for the country codes offered by the phone login UI. */
const NATIONAL_NUMBER_LENGTHS: Record<string, number> = {
  '+1': 10,
  '+44': 10,
  '+61': 9,
  '+65': 8,
  '+91': 10,
  '+971': 9,
};

/**
 * Normalise to E.164 (`+919876543210`). Firebase, Supabase and Twilio all
 * reject anything else. A bare national number is interpreted using the
 * selected/default country code; this covers the 10-digit Indian flow as well
 * as the 8/9-digit numbers in the country selector. Fully international numbers
 * should normally include `+` (or the international `00` prefix); a bare full
 * international number is also recognised when it starts with the selected code.
 */
export function normalizePhoneE164(raw: string, defaultCountryCode = '+91'): NormalizedPhone {
  const cleaned = String(raw || '').replace(/[\s\-().]/g, '');
  if (!cleaned) return { ok: false, error: 'Enter your mobile number.' };

  let countryPrefix = String(defaultCountryCode || '+91').trim().replace(/[\s\-().]/g, '');
  if (!countryPrefix.startsWith('+')) countryPrefix = `+${countryPrefix}`;
  if (!/^\+\d{1,3}$/.test(countryPrefix)) countryPrefix = '+91';

  let candidate = cleaned;
  if (candidate.startsWith('00')) candidate = `+${candidate.slice(2)}`;
  if (!candidate.startsWith('+')) {
    if (!/^\d+$/.test(candidate)) {
      return { ok: false, error: 'Include a valid mobile number for the selected country code.' };
    }

    const expectedNationalLength = NATIONAL_NUMBER_LENGTHS[countryPrefix];
    const countryDigits = countryPrefix.slice(1);
    // Accept a complete international number without '+' rather than prefixing
    // the selected country a second time (e.g. 919876543210 with +91 selected).
    if (
      expectedNationalLength &&
      candidate.length === expectedNationalLength + countryDigits.length &&
      candidate.startsWith(countryDigits)
    ) {
      candidate = `+${candidate}`;
    } else {
      // Indian, UK, Australian and UAE national dialling formats include a trunk
      // zero (e.g. 09876543210 in India) which must not be sent in E.164.
      const allowsTrunkZero = ['+44', '+61', '+91', '+971'].includes(countryPrefix);
      if (
        expectedNationalLength &&
        allowsTrunkZero &&
        candidate.length === expectedNationalLength + 1 &&
        candidate.startsWith('0')
      ) {
        candidate = candidate.slice(1);
      }

      const hasExpectedLength = expectedNationalLength
        ? candidate.length === expectedNationalLength
        : candidate.length >= 6 && candidate.length <= 15 - countryPrefix.length + 1;
      if (!hasExpectedLength) {
        return { ok: false, error: 'Include a valid mobile number for the selected country code.' };
      }
      candidate = `${countryPrefix}${candidate}`;
    }
  }

  if (!/^\+\d{8,15}$/.test(candidate)) {
    return { ok: false, error: 'That does not look like a valid international mobile number.' };
  }

  // Strip a trunk '0' that followed an explicit country prefix too (e.g. when a
  // UI prepends '+91' to '09876543210' → '+9109876543210').
  for (const prefix of ['+44', '+61', '+91', '+971']) {
    const expectedLen = NATIONAL_NUMBER_LENGTHS[prefix];
    if (
      expectedLen &&
      candidate.startsWith(`${prefix}0`) &&
      candidate.length === prefix.length + expectedLen + 1
    ) {
      candidate = `${prefix}${candidate.slice(prefix.length + 1)}`;
      break;
    }
  }

  return { ok: true, value: candidate };
}
