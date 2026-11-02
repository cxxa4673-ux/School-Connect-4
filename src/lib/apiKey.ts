/**
 * One definition of "what a pasted API key looks like", shared by the browser,
 * the server and the tests.
 *
 * Why a module instead of the two copies this replaces
 * ---------------------------------------------------
 * The check lived twice (client service + server module) and drifted: the server
 * stored the key with `sanitizeString(key, 200)` while the shape allowed 300
 * chars, so a 250-character key was silently truncated and then reported as
 * "sirf 200 characters" garbage. Two copies of a rule is one copy too many.
 *
 * The rules, deliberately prefix-agnostic (Google has shipped `AIza…` and
 * `AQ.…`):
 *   - invisible characters are REMOVED, not rejected: a key copied from Google's
 *     console routinely carries a trailing newline or a zero-width space, and a
 *     student should not be told "your key has a space in it" for that;
 *   - after cleaning, the value must be 20–300 harmless characters. A prefix is
 *     not a validity test — Google decides that by answering a question.
 */

/**
 * Characters that can never be part of a key and that a copy-paste ADDS: a
 * newline from a terminal/PDF wrap, a tab, a zero-width space from a chat app, a
 * non-breaking space from a web page.
 *
 * A plain space (0x20) is deliberately NOT in this set. Stripping it too would
 * turn "sk not a google key at all 1234" into something that looks like a key and
 * waste a live request on it; a paste that is wrapped at 80 columns never gains
 * an interior space, only newlines.
 */
const INVISIBLE = /[\u0000-\u001f\u007f\u00a0\u1680\u180e\u2000-\u200f\u2028\u2029\u202f\u205f\u2060\u3000\ufeff]/g;

/** Strip whitespace/invisible characters from anywhere inside a pasted key. */
export function cleanApiKey(value: unknown): string {
  if (typeof value !== 'string') return '';
  // Invisibles first (a wrapped paste), then the ordinary surrounding spaces a
  // copy always drags along. Interior spaces are kept on purpose (see INVISIBLE).
  return value.replace(INVISIBLE, '').trim();
}

/** A key after cleaning: 20–300 characters of URL/header-safe alphabet. */
export const API_KEY_SHAPE = /^[A-Za-z0-9._~+/-]{20,300}$/;

/** Hard cap used when reading a key from a request body (matches the shape). */
export const API_KEY_MAX_CHARS = 300;

/** Back-compat alias — keys are not required to start with `AIza`. */
export const GEMINI_KEY_SHAPE = API_KEY_SHAPE;

/** True when `value` is usable as an API key once cleaned. */
export function looksLikeApiKey(value: unknown): boolean {
  return API_KEY_SHAPE.test(cleanApiKey(value));
}

/**
 * What a paste needs before it reaches a provider.
 *
 * `cleaned` is what will actually be sent and stored. `changed` lets the UI tell
 * the student that whitespace was stripped instead of letting them wonder why
 * their key suddenly works.
 */
export function normalizeApiKey(raw: unknown): {
  cleaned: string;
  changed: boolean;
  ok: boolean;
  reason?: 'empty' | 'too-short' | 'too-long' | 'bad-chars';
} {
  const source = typeof raw === 'string' ? raw : '';
  const cleaned = cleanApiKey(source);
  const changed = cleaned !== source.trim();
  if (!cleaned) return { cleaned, changed, ok: false, reason: 'empty' };
  if (cleaned.length < 20) return { cleaned, changed, ok: false, reason: 'too-short' };
  if (cleaned.length > API_KEY_MAX_CHARS) return { cleaned, changed, ok: false, reason: 'too-long' };
  if (!API_KEY_SHAPE.test(cleaned)) return { cleaned, changed, ok: false, reason: 'bad-chars' };
  return { cleaned, changed, ok: true };
}

/** `…4f2a` — enough to tell two keys apart in a UI, useless to an attacker. */
export function keyFingerprint(key: string): string {
  const clean = cleanApiKey(key);
  return clean.length >= 4 ? `…${clean.slice(-4)}` : '';
}
