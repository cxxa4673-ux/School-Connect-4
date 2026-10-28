/**
 * The "bring your own key" value a client sent, and whether it was refused.
 *
 * WHY THIS IS A MODULE
 * --------------------
 * Both AI routes (`/api/ai/chat`, `/api/freeai/study`) carried their own literal
 * copy of the Gemini key regex. Two copies of one rule is a silent-failure
 * machine: `src/lib/geminiKey.ts` grows a character class (Google has issued
 * shorter keys), the panel accepts the key, the quota engine counts it as BYOK —
 * and the server copy drops it, so the answer comes from the platform/community
 * key while the UI still says "your own key". That is the complaint that started
 * this audit, so the predicate now lives in exactly one place and the routes read
 * it from here.
 *
 * `ignored` is the second half of the fix: dropping a supplied key is not an
 * error (the run still answers), but it must be *reportable*, not silent. The
 * routes echo it back as `byokIgnored` so the badge can stop lying.
 *
 * The key itself is never logged, here or by the caller.
 */

import { isGeminiKey } from '../lib/geminiKey';

/** Control characters and stray whitespace from a copy-paste. */
function clean(value: unknown, max: number): string {
  return String(value ?? '')
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .trim()
    .slice(0, max);
}

export interface ByokRead {
  /** The key to spend for this one request. Absent when nothing usable arrived. */
  key?: string;
  /** A key was sent and it does not have the shape that can answer. */
  ignored: boolean;
}

export function readByokKey(value: unknown): ByokRead {
  // 200 matches the body cap the routes already enforced; anything longer is
  // not a Google AI Studio key and is refused below by the shape check anyway.
  const raw = clean(value, 200);
  // No key at all is not a refusal — that is the normal "use the plan's key" case.
  if (!raw) return { ignored: false };
  return isGeminiKey(raw) ? { key: raw, ignored: false } : { ignored: true };
}
