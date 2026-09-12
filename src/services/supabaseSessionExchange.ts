/**
 * ONE shared exchange for the server-minted, single-use magic-link token.
 *
 * The login bridge (server.ts `mintSupabaseSession`) hands the browser a
 * one-time token hash from Supabase's admin `generateLink`. The browser turns
 * it into a real Supabase session with `verifyOtp({ token_hash, type })`.
 *
 * WHY THIS IS ONE FUNCTION (and not four copies)
 * ----------------------------------------------
 * PR #50 added a `type: 'email'` fallback to three of the four exchange sites
 * (Google bridge, email-OTP bridge, phone bridge) but MISSED the fourth —
 * `upgradeLocalSessionToSupabase()`, the watchdog repair this module's callers
 * lean on. There, a `magiclink` verify that failed once could never be
 * repaired, so the "Device session" banner stayed up forever while the app
 * "kept retrying on its own" with the same doomed call. Centralising the
 * exchange makes that class of drift impossible again.
 *
 * WHY THE 'email' RETRY EXISTS
 * ----------------------------
 * GoTrue buckets admin-minted magic-link tokens under the recovery-token
 * one-time-token type; `verifyOtp({ token_hash, type: 'magiclink' })` searches
 * exactly that bucket. Older GoTrue builds (and some template flows) record
 * the same hash under the confirmation bucket instead — `type: 'email'`
 * searches BOTH, so the retry rescues a token the first lookup could not find.
 * A genuinely expired/used token fails both attempts, which is the honest
 * answer the caller gets back.
 */

import type { SupabaseClient } from '@supabase/supabase-js';

export interface MintedTokenExchangeResult {
  ok: boolean;
  /** The failing `verifyOtp` message, for logs and the session banner. */
  error?: string;
}

/**
 * Exchange a minted token hash for a real Supabase session.
 *
 * Attempt order:
 *   1. `type: 'magiclink'` — the canonical bucket for admin-minted links.
 *   2. `type: 'email'`     — searches the confirmation bucket too, covering
 *      GoTrue builds that file the minted hash there.
 *
 * The first attempt that yields a session wins; a failed attempt does not
 * invalidate the token (GoTrue only burns it on SUCCESS), so the retry is safe.
 */
export async function exchangeMintedTokenHash(
  supabase: SupabaseClient,
  tokenHash: string
): Promise<MintedTokenExchangeResult> {
  const attempts: Array<'magiclink' | 'email'> = ['magiclink', 'email'];
  let lastError = '';

  for (const type of attempts) {
    try {
      const { error, data } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type });
      if (!error && data?.session) return { ok: true };
      lastError = error?.message || 'verifyOtp returned no session';
    } catch (err) {
      lastError = (err as Error)?.message || 'verifyOtp threw';
    }
    if (!lastError) break;
  }

  return { ok: false, error: lastError || 'token exchange failed' };
}
