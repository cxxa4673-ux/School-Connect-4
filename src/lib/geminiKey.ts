/**
 * What a usable Google AI Studio (Gemini) key looks like — one definition.
 *
 * WHY THIS MODULE EXISTS
 * ----------------------
 * The panel promised "Key saved! Unlimited AI unlocked", the quota engine
 * counted the key as BYOK (any string of 12+ characters), and the badge said
 * **"Your own key"** — while `sendAIChatMessage` / `runStudyTool` silently
 * dropped anything that was not shaped like a Gemini key before sending it. So
 * the request was answered by the platform (or community) key, the student's key
 * was never spent, and the one thing the panel promised — *whose* key answers —
 * was wrong. A pasted key that is not usable must be refused at save time, in
 * the same place the promise is made, not discovered later by a wrong badge.
 *
 * The shape is a single constant here so the saver, the quota engine and the two
 * request builders cannot drift apart again. Real keys are `AIza` followed by 35
 * URL-safe characters; the range leaves room for the shorter test keys Google
 * has issued without ever accepting an arbitrary string.
 */

/** Google AI Studio key shape. Anything else cannot answer a request. */
export const GEMINI_KEY_PATTERN = /^AIza[0-9A-Za-z_-]{30,70}$/;

/** True only for a value that every AI request builder will actually send. */
export function isGeminiKey(value: unknown): value is string {
  return typeof value === 'string' && GEMINI_KEY_PATTERN.test(value.trim());
}

/** The trimmed key when it is usable, otherwise `undefined`. */
export function usableGeminiKey(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const clean = value.trim();
  return isGeminiKey(clean) ? clean : undefined;
}

/**
 * Why a pasted key was refused — shown next to the field the person typed in.
 *
 * Empty input is not a refusal: clearing the field is how a key is removed.
 */
export function geminiKeyProblem(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const clean = value.trim();
  if (!clean) return null;
  if (GEMINI_KEY_PATTERN.test(clean)) return null;
  if (!clean.startsWith('AIza')) {
    return 'That does not look like a Google AI Studio key. Keys start with "AIza" — copy it from aistudio.google.com/app/apikey.';
  }
  if (clean.length < 34) {
    return 'That key looks cut short. Copy the whole key (it is about 39 characters) from aistudio.google.com/app/apikey.';
  }
  return 'That key has characters a Google AI Studio key never contains. Copy it again straight from aistudio.google.com/app/apikey.';
}

/** The one sentence the "save key" buttons show when the pasted value is unusable. */
export const GEMINI_KEY_REFUSED =
  'Ye key Google AI Studio ki format me nahi hai, isliye save nahi hui. aistudio.google.com/app/apikey se poori key copy karein (AIza se shuru hoti hai).';
