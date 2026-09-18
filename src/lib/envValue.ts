/**
 * One rule for "is this environment variable actually configured?"
 *
 * Shared by the browser config (`src/lib/config.ts`) and `server.ts` on purpose:
 * the two must never disagree about what counts as set, or the client will
 * switch out of demo mode while the server still thinks it is in it.
 *
 * A value that still carries tutorial placeholder text (`your_supabase_url`,
 * `changeme`, `<paste me>`) is a to-do, not a configuration. Treating it as real
 * produces the worst failure mode there is: the app believes a backend exists,
 * routes every request at a URL that is not one, and reports a network/provider
 * error for what was really a paste that never happened. So placeholders are
 * read as unset, which lands the app in the honest state — demo mode locally, an
 * explicit "not configured" 503 on the server.
 *
 * Real values are never filtered: Supabase URLs are `https://…`, keys are
 * `eyJ…`/`sb_…`, Firebase ids are alphanumeric plus `-`, `_`, `:` and `.`.
 */

/**
 * Note on `x{3,}$`: this used to be `x+`, which matches ANY value that merely
 * STARTS with the letter x — so every Brevo credential was read as unfilled
 * template text and silently discarded (`xkeysib-…` is the Brevo API key format,
 * `xsmtpsib-…` its SMTP password). The consequence was invisible: `hasEmailProvider()`
 * reported false, `sendEmail()` returned false without a single network call, and
 * every login OTP "sent" to an email address simply never left the server. The
 * pattern is now anchored to the end and requires three x's, so it still catches
 * `xxx` / `xxxxxxxx` filler but leaves real keys alone.
 */
const PLACEHOLDER_TEXT =
  /^(?:your[_-]|paste[_-]?|changeme|change[_-]?me|replace[_-]?me|placeholder|sample|dummy|todo|fixme|tbd|none|null|undefined|n\/a|x{3,}$|<)/i;

/** The trimmed value, or '' when it is missing, blank, quoted, or a placeholder. */
export const configuredValue = (raw?: string | null): string => {
  const value = String(raw ?? '').trim();
  if (!value) return '';
  // Quotes, angle brackets, braces or whitespace mean it was never a credential.
  if (/[\s"'`<>{}]/.test(value)) return '';
  return PLACEHOLDER_TEXT.test(value) ? '' : value;
};

/** Read `process.env` through the same rule. Safe to import in the browser (returns ''). */
export const envValue = (name: string): string =>
  typeof process === 'undefined' || !process.env
    ? ''
    : configuredValue(process.env[name] as string | undefined);

/**
 * Diagnostics for an env var that `configuredValue()` refused.
 *
 * The rule above is strict on purpose, and strictness has a failure mode of its
 * own: an operator pastes a real key into a deploy panel, the paste carries a
 * trailing newline or a quote, `configuredValue()` reads it as "never filled in"
 * and the app answers with a generic offline fallback. Nothing anywhere says
 * "you did set this". `VERCEL_AI_KEY_TRAPS`-style silence is how a configured
 * system looks exactly like an unconfigured one.
 *
 * Reports only the *state* and the offending character class — never a slice of
 * the value, so this is safe to expose on an unauthenticated status route.
 */
export type EnvValueState = 'unset' | 'empty' | 'rejected' | 'ok';

export const envValueState = (name: string): { state: EnvValueState; why?: string } => {
  const raw =
    typeof process === 'undefined' || !process.env ? undefined : (process.env[name] as string | undefined);
  if (raw === undefined) return { state: 'unset' };
  const trimmed = String(raw).trim();
  if (!trimmed) return { state: 'empty' };
  if (/["'`<>{}]/.test(trimmed)) return { state: 'rejected', why: 'wrapped in quotes or braces' };
  if (/\s/.test(trimmed)) return { state: 'rejected', why: 'contains a space or newline inside the value' };
  // A stray leading/trailing newline is trimmed away and the key works — but say
  // it was seen, so "I definitely pasted it" and "the app says unset" can both be
  // true without anyone guessing which of the two happened.
  // Whitespace-only difference: `configuredValue()` trims, so the key is used.
  if (raw !== trimmed) return { state: 'ok', why: 'had leading/trailing whitespace (trimmed before use)' };
  return envValue(name) ? { state: 'ok' } : { state: 'rejected', why: 'looks like placeholder text' };
};
