/**
 * Pure helpers for the secure Supabase session bridge
 * (server.ts `mintSupabaseSession`).
 *
 * Kept free of imports so both server.ts and vitest can use them — PR #50
 * "tested" this logic by COPYING it into a test and asserting against the
 * copy, which proved nothing about the shipping code. These functions are the
 * shipping code; the tests import them directly.
 */

/** The shape supabase-js v2 returns from `auth.admin.generateLink`. */
export interface GenerateLinkData {
  properties?: {
    action_link?: string | null;
    email_otp?: string | null;
    hashed_token?: string | null;
    redirect_to?: string | null;
    verification_type?: string | null;
  } | null;
  /** Older supabase-js builds returned the hash flat on the data object. */
  hashed_token?: string | null;
  [key: string]: unknown;
}

/**
 * Pull the one-time `hashed_token` out of a generateLink response.
 *
 * Order (first hit wins):
 *   1. `properties.hashed_token` — every supabase-js v2 we support
 *      (`_generateLinkResponse` nests it there);
 *   2. flat `hashed_token`       — very old shapes;
 *   3. `action_link`'s `token=`  — LAST RESORT only. GoTrue's action link
 *      carries the plain one-time code (`email_otp`) in that param, not the
 *      hash, so a token obtained this way usually fails `verifyOtp`. It beats
 *      aborting the login outright: the client still gets one honest attempt.
 */
export function extractGenerateLinkTokenHash(link: GenerateLinkData | null | undefined): string | null {
  if (!link || typeof link !== 'object') return null;

  const nested = link.properties?.hashed_token;
  if (typeof nested === 'string' && nested.trim()) return nested;

  const flat = (link as { hashed_token?: unknown }).hashed_token;
  if (typeof flat === 'string' && flat.trim()) return flat;

  const actionLink = link.properties?.action_link;
  if (typeof actionLink === 'string' && actionLink) {
    const token = actionLink.match(/[?&]token=([^&]+)/)?.[1];
    if (token) {
      // Action links are URL-encoded; the hash itself is hex so this is a
      // no-op for real tokens, but %xx sequences must not survive.
      try {
        return decodeURIComponent(token);
      } catch {
        return token;
      }
    }
  }
  return null;
}

/**
 * True when a GoTrue error means "this email already has an auth user".
 *
 * `createUser` hitting this is SUCCESS for the bridge — the user exists, so
 * `generateLink` can mint for them. The message is GoTrue's
 * "User already registered"; the alternatives cover older builds and proxies
 * that rephrase it ("email address is already in use", "already been
 * registered"). Anything else that matches "already" + one of these words is
 * treated as a duplicate too — a false positive only means we skip a
 * redundant createUser, which generateLink tolerates either way.
 */
export function isDuplicateEmailError(message: string): boolean {
  return /already[ _-]*(been[ _-]*)?(registered|exists|in[ _-]?use)|user[ _-]+already[ _-]+registered|email[ _-]+address[ _-]+is[ _-]+already/i.test(
    message || ''
  );
}
