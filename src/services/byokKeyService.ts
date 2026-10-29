/**
 * BYOK key verification + honest attribution — client side.
 *
 * Two jobs, both from the same bug report (2026-10-29):
 *
 *  1. **Prove the key before trusting it.** `/api/ai/key-check` really calls
 *     Google with the pasted key; only a `valid` verdict saves it. A deleted,
 *     revoked, restricted, quota-hit or wrongly-pasted key is refused with a
 *     reason the student can act on, so "Own AI Key Active ✓" can no longer be
 *     said about a key that nothing has ever used.
 *
 *  2. **Label the answer from what actually answered.** The server tags every
 *     reply with `keySource` (`byok` / `platform`) and, when the caller's key
 *     was refused, `keyError`. `settleAiReplyKeySource()` turns that into three
 *     honest things: the badge, a warning line, and the bookkeeping (refund the
 *     BYOK unit, charge the plan, retire the dead key). Without it a student saw
 *     "Your own key" while the answer block said `groq`.
 */

import { authorizedFetch } from './serverAuth';
import {
  chargePlanForAiReply,
  checkAndConsumeAiQuota,
  clearCampusKeyFailure,
  loadUserSubscription,
  markCampusKeyFailure,
  markCommunityKeyVerified,
  refundByokUsage,
  retireCommunityKey,
  saveUserByokGeminiKey,
  setByokKeyStatus,
} from './monetizationService';
import {
  describeAiKeySource,
  type AiKeyBadge,
  type AiKeyQuotaLike,
} from '../lib/aiKeySource';
import type { UserProfile } from '../types';

/**
 * Baseline sanity only — deliberately NOT tied to a prefix.
 *
 * This used to be `^AIza…`, and that rejected real keys: Google AI Studio now
 * also issues keys in the `AQ.Ab8RN6…` format, so a student with a perfectly
 * good key was told "this does not look like a key" before Google was ever
 * asked. A prefix proves nothing — only a real answer from the model does.
 *
 * So: printable, no whitespace (a broken copy-paste always has one), plausible
 * length. Everything else is Google's verdict via `/api/ai/key-check`.
 */
export const API_KEY_SHAPE = /^[A-Za-z0-9._~+\/-]{20,300}$/;

/** Kept for existing imports/tests: same prefix-agnostic check. */
export const GEMINI_KEY_SHAPE = API_KEY_SHAPE;

export type AiKeyVerdict = 'valid' | 'invalid' | 'blocked' | 'quota' | 'model' | 'network' | 'noreply' | 'shape';

/**
 * Verdicts that say NOTHING about the key itself.
 *
 * `network` (we could not reach Google), `quota` (rate limited) and `noreply`
 * (the request was accepted but no answer came back) are all "try again later".
 * Treating them as a rejection is what produced the reported screen: the small
 * print said "Key galat nahi hai — thodi der baad test karein" while the line
 * above it said "Key rejected". A key may only be called rejected when Google
 * actually said no.
 */
export const TRANSIENT_KEY_VERDICTS: ReadonlySet<AiKeyVerdict> = new Set<AiKeyVerdict>([
  'network',
  'quota',
  'noreply',
]);

/** True when this verdict is a "could not test right now", not a verdict on the key. */
export function isTransientKeyVerdict(verdict: AiKeyVerdict | undefined): boolean {
  return Boolean(verdict && TRANSIENT_KEY_VERDICTS.has(verdict));
}

export interface AiKeyCheckResponse {
  ok: boolean;
  verdict: AiKeyVerdict;
  provider?: 'gemini';
  model?: string;
  latencyMs?: number;
  message: string;
  fingerprint?: string;
  retryable?: boolean;
  /** The question the server put to the model (proof for the UI). */
  question?: string;
  /** The model's actual answer, trimmed. */
  answer?: string;
  answeredCorrectly?: boolean;
  /** Redacted technical cause when the check could not reach Google. */
  detail?: string;
}

export interface ByokSaveResult {
  ok: boolean;
  /** The question the server asked the model, when the check actually ran. */
  question?: string;
  /** What the model answered — the proof shown to the student. */
  answer?: string;
  /** Redacted technical cause (network/DNS/timeout) — small print, never the key. */
  detail?: string;
  /** True when the user emptied the box (key removed, nothing to verify). */
  removed?: boolean;
  /** Message the UI shows verbatim (Hinglish, names the next action). */
  message: string;
  model?: string;
  fingerprint?: string;
  verdict?: AiKeyVerdict;
  /** True when retrying later could succeed (quota/network), false otherwise. */
  retryable?: boolean;
}

/**
 * Ask the server to run a real generation with this key.
 *
 * Never throws: a network failure becomes `verdict: 'network'` so the save
 * button always has something honest to say.
 */
export async function verifyAiKey(apiKey: string): Promise<AiKeyCheckResponse> {
  const key = String(apiKey || '').trim();
  if (!key) {
    return { ok: false, verdict: 'shape', message: 'Key box khaali hai — AI Studio se key paste karein.' };
  }
  if (!API_KEY_SHAPE.test(key)) {
    return {
      ok: false,
      verdict: 'shape',
      message:
        'Key me kuch galat hai — space/newline aa gaya lagta hai, ya key bahut chhoti hai. Poori key ek hi line me dobara copy karein (AI Studio jo bhi format de: AIza… ya AQ…, dono chalte hain).',
    };
  }
  try {
    const res = await authorizedFetch('/api/ai/key-check', {
      method: 'POST',
      body: JSON.stringify({ key }),
    });
    if (res.status === 429) {
      return {
        ok: false,
        verdict: 'quota',
        retryable: true,
        message: 'Bahut zyada key checks ho gaye. Kuch minute baad dobara try karein.',
      };
    }
    const data = (await res.json().catch(() => null)) as AiKeyCheckResponse | null;
    if (!data || typeof data.message !== 'string') {
      return {
        ok: false,
        verdict: 'network',
        retryable: true,
        message: 'Server ne key check ka jawab nahi diya. Thodi der baad dobara try karein.',
      };
    }
    // Trust the verdict, not the flag: `ok` must mean "Google really answered".
    return { ...data, ok: data.ok === true && data.verdict === 'valid' };
  } catch (err) {
    // The browser could not even reach OUR server: that is not a statement about
    // the key, so the wording must not blame it.
    return {
      ok: false,
      verdict: 'network',
      retryable: true,
      detail: String((err as Error)?.message || 'network').slice(0, 120),
      message:
        'Server tak pahunch nahi paye — key galat nahi hai. Internet check karke "Test key" dobara dabayein.',
    };
  }
}

/**
 * Verify, then save. A key is NEVER activated on trust.
 *
 * - empty box → the key is removed (that is a valid action, not an error);
 * - bad shape → refused before a request is wasted;
 * - anything but `valid` → refused, nothing saved, the reason is returned;
 * - `valid` → saved WITH its proof (`byokKeyStatus`), so the quota engine and
 *   the badge can both tell a proven key from a hopeful one.
 */
export async function verifyAndSaveByokKey(opts: {
  userId: string;
  apiKey: string;
  contributeToCommunity?: boolean;
  userName?: string;
  standardClass?: string;
}): Promise<ByokSaveResult> {
  const key = String(opts.apiKey || '').trim();
  if (!key) {
    // No `standardClass` here: removing a key must never be blocked by the
    // Class 9+ guard (a junior who somehow has one still needs to clear it).
    saveUserByokGeminiKey(opts.userId, '', false, opts.userName, undefined, null);
    return {
      ok: true,
      removed: true,
      message: 'Key hata di gayi — ab platform AI aapke plan quota se chalega.',
    };
  }

  const check = await verifyAiKey(key);
  if (!check.ok) {
    // Do not overwrite a working key with a broken one; just report the truth.
    return {
      ok: false,
      verdict: check.verdict,
      message: check.message,
      retryable: check.retryable,
      question: check.question,
      detail: check.detail,
    };
  }

  const checkedAt = new Date().toISOString();
  try {
    saveUserByokGeminiKey(
      opts.userId,
      key,
      Boolean(opts.contributeToCommunity),
      opts.userName,
      opts.standardClass,
      {
        state: 'valid',
        checkedAt,
        model: check.model,
        fingerprint: check.fingerprint,
      },
    );
  } catch (err) {
    // `saveUserByokGeminiKey` refuses personal keys for Class 1-8 students.
    // The check already passed, so this is a policy refusal, not a bad key —
    // say so instead of leaving an unhandled rejection in the click handler.
    return {
      ok: false,
      verdict: 'blocked',
      message:
        'Ye key valid hai, lekin Class 1-8 ke liye personal key allowed nahi hai. Apne school se licensed AI use karein.',
    };
  }
  return {
    ok: true,
    verdict: 'valid',
    model: check.model,
    fingerprint: check.fingerprint,
    question: check.question,
    answer: check.answer,
    // Show the exchange, not just a claim: "asks a question and the AI answered"
    // is the whole definition of a working key.
    message: check.answer
      ? `Key tested ✓ — AI ne "${check.question}" ka jawab diya: "${check.answer}". Ab aapki AI requests isi key se jayengi.`
      : 'Key tested ✓ — AI ne asli jawab diya. Ab aapki AI requests isi key se jayengi.',
  };
}

/** Re-test the key already saved for this user (the "Test key" button). */
export async function retestSavedByokKey(userId: string): Promise<ByokSaveResult> {
  const sub = loadUserSubscription(userId);
  const key = sub.byokGeminiKey?.trim();
  if (!key) {
    return { ok: false, verdict: 'shape', message: 'Koi saved key nahi hai — pehle key add karein.' };
  }
  const result = await verifyAndSaveByokKey({ userId, apiKey: key });
  if (!result.ok) {
    if (isTransientKeyVerdict(result.verdict)) {
      // Google was unreachable / rate-limited / silent. We learned nothing about
      // the key, so the stored proof is cleared (back to "not tested yet") — and
      // the key is definitely NOT marked rejected.
      setByokKeyStatus(userId, null);
    } else {
      setByokKeyStatus(userId, {
        state: 'invalid',
        checkedAt: new Date().toISOString(),
        reason: result.message.slice(0, 240),
      });
    }
  }
  return result;
}

export type AiReplyKeySource = 'platform' | 'byok' | undefined;

export interface AiReplySettlement {
  /** Badge to show for the answer that just arrived (already honest). */
  badge: AiKeyBadge;
  /** Amber warning to render next to the badge, when the key did not answer. */
  warning?: string;
  /** True when this reply proved the stored key dead. */
  keyInvalidated: boolean;
  /** Fresh quota snapshot after refund/charge, for meters. */
  quota: AiKeyQuotaLike;
}

/**
 * Reconcile the badge with the key that ACTUALLY answered.
 *
 * `peeked` is the quota the UI selected before the request (what the old code
 * also displayed as the final answer). When the server says a platform key
 * answered anyway:
 *   - the reply is charged to the plan (not to the free BYOK allowance),
 *   - the dead own key is marked invalid / the dead community key is retired,
 *   - and the badge + warning tell the student the truth.
 */
export function settleAiReplyKeySource(opts: {
  user: Pick<UserProfile, 'id' | 'role' | 'schoolConnectId' | 'institutionId' | 'standardClass'> | null | undefined;
  kind: 'aiChat' | 'aiTools' | 'aiPhoto' | 'aiVoice';
  peeked: AiKeyQuotaLike | null | undefined;
  actual: AiReplyKeySource;
  keyError?: string;
  institution?: Parameters<typeof checkAndConsumeAiQuota>[2];
}): AiReplySettlement {
  const { user, kind, peeked, actual, keyError, institution } = opts;
  const pickedSource = peeked?.usingByok ? peeked.byokSource : undefined;

  // No verdict from the server (older deployment, or a cached/local reply):
  // keep the pre-call badge rather than inventing one.
  if (actual === undefined) {
    return {
      badge: describeAiKeySource(peeked),
      quota: peeked || {},
      keyInvalidated: false,
    };
  }

  // The key we picked really answered — the promise was kept.
  if (actual === 'byok') {
    if (user && pickedSource === 'user' && loadUserSubscription(user.id).byokKeyStatus?.state !== 'valid') {
      // First real success on an unverified (legacy) key: record the proof.
      const sub = loadUserSubscription(user.id);
      if (sub.byokGeminiKey) {
        setByokKeyStatus(user.id, {
          state: 'valid',
          checkedAt: new Date().toISOString(),
          fingerprint: sub.byokGeminiKey.slice(-4) ? `…${sub.byokGeminiKey.slice(-4)}` : undefined,
        });
      }
    }
    if (user && pickedSource === 'campus') clearCampusKeyFailure(user.id);
    // A shared key that just produced a real answer is proven — same standard as
    // the paste-time check, but from an actual conversation.
    if (pickedSource === 'community' && peeked?.byokKey) markCommunityKeyVerified(String(peeked.byokKey));
    const quota = user
      ? checkAndConsumeAiQuota(user, kind, institution ?? null, false)
      : peeked || {};
    return { badge: describeAiKeySource(quota), quota, keyInvalidated: false };
  }

  // A platform key answered. Undo the BYOK bookkeeping and tell the truth.
  let keyInvalidated = false;
  if (user) {
    if (pickedSource === 'user') {
      refundByokUsage(user.id, kind, 'user');
      const sub = loadUserSubscription(user.id);
      if (sub.byokGeminiKey && sub.byokKeyStatus?.state !== 'invalid') {
        setByokKeyStatus(user.id, {
          state: 'invalid',
          checkedAt: new Date().toISOString(),
          reason: (keyError || 'Google ne ye key accept nahi ki').slice(0, 240),
        });
        keyInvalidated = true;
      }
    } else if (pickedSource === 'community' && peeked?.byokKey) {
      // The pool handed out a dead key: retire it so nobody else draws it.
      retireCommunityKey(String(peeked.byokKey));
    } else if (pickedSource === 'campus') {
      refundByokUsage(user.id, kind, 'campus');
      // The school owns this key; skip it for a while instead of retrying a
      // dead key on every request from every student at that campus.
      markCampusKeyFailure(user.id, keyError);
    }
    if (pickedSource) chargePlanForAiReply(user.id, kind);
  }

  const quota = user ? checkAndConsumeAiQuota(user, kind, institution ?? null, false) : peeked || {};
  const badge = describeAiKeySource(quota);
  const pickedLabel =
    pickedSource === 'user'
      ? 'Aapki apni saved key'
      : pickedSource === 'community'
        ? 'Community key'
        : pickedSource === 'campus'
          ? 'Campus key'
          : 'Aapki key';

  return {
    badge,
    quota,
    keyInvalidated,
    // Only a request that EXPECTED a key needs this notice; a normal
    // platform-plan reply is not a mismatch and must not nag the student.
    warning: pickedSource
      ? `${pickedLabel} ne jawab nahi diya${keyError ? ` (${keyError})` : ''}, isliye ye jawab platform AI ne diya aur aapke plan quota me gina gaya. Key hataiye ya badal kar "Test key" dabaiye.`
      : undefined,
  };
}
