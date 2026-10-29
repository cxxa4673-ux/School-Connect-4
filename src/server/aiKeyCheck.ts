/**
 * "Ye key sach me kaam karti hai?" — a REAL check before a key is trusted.
 *
 * Why this file exists (bug report, 2026-10-29)
 * ---------------------------------------------
 * A student pasted their own Google AI Studio key, the app said
 * "Own AI Key Active ✓", they then DELETED the key in Google AI Studio, and the
 * panel kept saying "Your own key" for every answer. Two separate defects made
 * that possible:
 *
 *   1. nothing ever tested the key — `saveUserByokGeminiKey()` accepted any
 *      string of 12+ characters, so a dead key was "active" forever;
 *   2. the panel's label was guessed from storage before the call instead of
 *      read from what actually answered (Groq, on the platform's key).
 *
 * This module fixes (1): the shape check, then a live round-trip to Google —
 * list models (proves the key is accepted) and one tiny generateContent call
 * (proves it can actually answer with a model this deployment can use). Only a
 * `verdict: 'valid'` result may activate a key; everything else says WHY.
 *
 * Rules kept on purpose:
 *   - the key is never logged and never returned; only a `…abcd` fingerprint;
 *   - any provider/network message echoed back is redacted of the key first;
 *   - a quota-limited key is reported as `quota`, not `valid` — it cannot
 *     answer right now, and "activated but useless" is the bug we are fixing;
 *   - `fetch` is injectable so the classification is unit-testable offline.
 *
 * THE SHAPE RULE IS PREFIX-AGNOSTIC (fixed 2026-10-29, second report)
 * ----------------------------------------------------------------
 * This file used to demand `^AIza…`. Google AI Studio now also issues keys in a
 * different format (`AQ.Ab8RN6…`), so a student pasted a perfectly good key and
 * was told "this does not look like a key" — the app never even asked Google.
 * A prefix is not a security property and not a validity test, so it is gone:
 *
 *   shape  = printable, no whitespace, 20–300 chars (catches a mistyped paste)
 *   valid  = Google answered a REAL QUESTION with that key
 *
 * Anything else about the key is decided by Google, by asking it something.
 */

/**
 * Baseline sanity only — deliberately NOT tied to a prefix.
 *
 * Google has shipped at least two API-key formats (`AIza…`, `AQ.…`) and can ship
 * more; the only authority on whether a key works is Google. This regex rejects
 * the two things that are always wrong — a value with spaces/newlines in it
 * (a broken copy-paste) and an implausible length — and nothing else.
 */
export const API_KEY_SHAPE = /^[A-Za-z0-9._~+\/-]{20,300}$/;

/** Kept for older callers/tests: the same, prefix-agnostic check. */
export const GEMINI_KEY_SHAPE = API_KEY_SHAPE;

/** Same test the routes use, so browser and server agree on "looks like a key". */
export function looksLikeApiKey(value: unknown): value is string {
  return typeof value === 'string' && API_KEY_SHAPE.test(value.trim());
}

/** @deprecated name only — keys are not required to start with `AIza` any more. */
export const looksLikeGeminiKey = looksLikeApiKey;

/** `…4f2a` — enough to tell two keys apart in a UI, useless to an attacker. */
export function keyFingerprint(key: string): string {
  const clean = String(key || '').trim();
  return clean.length >= 4 ? `…${clean.slice(-4)}` : '';
}

/** Remove every occurrence of the key from a message we are about to return. */
export function redactApiKey(text: string, key: string): string {
  const clean = String(key || '').trim();
  const source = String(text || '');
  if (!clean) return source;
  let out = source.split(clean).join(`AIza${'*'.repeat(8)}`);
  // Google sometimes echoes only the tail of a key; do not leak that either.
  const tail = clean.slice(-6);
  if (tail.length === 6) out = out.split(tail).join('******');
  return out;
}

export type AiKeyVerdict =
  /** Accepted, and a real generation came back. The only verdict that activates. */
  | 'valid'
  /** Google rejected the key itself (deleted, revoked, typo, wrong project). */
  | 'invalid'
  /** Key accepted but this project/key is not allowed to use the API (restrictions, API disabled). */
  | 'blocked'
  /** Key accepted, but it is rate-limited / out of quota right now. */
  | 'quota'
  /** Key accepted, but no model this deployment can use is available to it. */
  | 'model'
  /** Google could not be reached (offline, DNS, TLS, timeout). */
  | 'network'
  /** Google accepted the call but returned no answer at all (empty/safety stop). */
  | 'noreply'
  /** Nothing that could be a key (empty, spaces, absurd length) — never sent to Google. */
  | 'shape';

export interface AiKeyCheckResult {
  /** True ONLY for `verdict: 'valid'`. */
  ok: boolean;
  verdict: AiKeyVerdict;
  provider: 'gemini';
  /** The model the check actually used (may differ from the configured one). */
  model?: string;
  latencyMs: number;
  /** Short, user-safe explanation. Key already redacted. */
  message: string;
  /** `…abcd` — never the key. */
  fingerprint: string;
  /** True when the key is real but cannot answer right now (quota/blocked/network). */
  retryable: boolean;
  /** HTTP status of the failing step, when there was one. */
  status?: number;
  /** The question actually asked of the model (shown in the UI as proof). */
  question?: string;
  /** What the model answered, trimmed and capped. Never the key. */
  answer?: string;
  /** True when the answer matched the check question's expected value. */
  answeredCorrectly?: boolean;
}

interface CheckOptions {
  /** Model to prefer. Defaults to the deployment's configured Gemini model. */
  model?: string;
  /** Per-request timeout. A key check must never hang a save button. */
  timeoutMs?: number;
  /** Injectable for tests. */
  fetchImpl?: typeof fetch;
  /** Override the API root (tests). */
  baseUrl?: string;
}

const DEFAULT_BASE = 'https://generativelanguage.googleapis.com/v1beta';
const DEFAULT_TIMEOUT_MS = 12_000;

/** Google's own wording → our verdict. Kept as data so it is reviewable. */
function classify(status: number, apiStatus: string, apiMessage: string): AiKeyVerdict {
  const blob = `${apiStatus} ${apiMessage}`.toLowerCase();
  if (status === 400 && /api key not valid|api_key_invalid|invalid api key/.test(blob)) return 'invalid';
  if (status === 401) return 'invalid';
  if (status === 403) {
    // A key that Google refuses outright vs. one whose project/API/restrictions
    // block the call. Both are "this key cannot answer", but the fixes differ.
    if (/api key not valid|api_key_invalid/.test(blob)) return 'invalid';
    return 'blocked';
  }
  if (status === 429) return 'quota';
  if (status === 404) return 'model';
  if (status >= 500) return 'network';
  if (status === 400) return 'invalid';
  return 'network';
}

function messageFor(verdict: AiKeyVerdict, status: number | undefined): string {
  // Every sentence here is rendered to a student, so it stays in Hinglish and
  // never repeats the provider's own English wording back at them.
  switch (verdict) {
    case 'shape':
      return 'Key box me kuch aisa hai jo valid key nahi ho sakta (khaali, space/newline ke saath, ya bahut chhoti). Poori key ek hi line me dobara copy-paste karein.';
    case 'invalid':
      return 'Google ne ye key reject kar di — key delete/revoke ho chuki hai ya galat paste hui hai. AI Studio me nayi key banayein, phir dobara test karein.';
    case 'blocked':
      return 'Key exist karti hai par Google ise use nahi karne de raha. AI Studio me key restrictions aur project me "Generative Language API" enable hai ya nahi — ye check karein.';
    case 'quota':
      return 'Key sahi hai par abhi limit lagi hui hai. 1-2 minute baad "Test key" dobara dabayein.';
    case 'model':
      return 'Key sahi hai par abhi koi AI model aapki key se available nahi hai. Thodi der baad dobara test karein.';
    case 'network':
      return `Google tak nahi pahunch paye${status ? ` (HTTP ${status})` : ''}. Key galat nahi hai — thodi der baad test karein.`;
    case 'noreply':
      return 'Key ne request accept ki par AI ne koi jawab nahi diya — isliye abhi activate nahi kar rahe. Dobara "Test key" dabayein.';
    case 'valid':
      return 'Key test pass — AI ne sawal ka asli jawab diya.';
  }
}

interface ModelsListEntry {
  name?: string;
  supportedGenerationMethods?: string[];
}

function pickModel(list: ModelsListEntry[], preferred: string): string | undefined {
  const ids = list
    .map((m) => String(m.name || '').replace(/^models\//, ''))
    .filter(Boolean)
    .filter((id) => {
      const entry = list.find((m) => String(m.name || '').replace(/^models\//, '') === id);
      const methods = entry?.supportedGenerationMethods;
      return !Array.isArray(methods) || methods.includes('generateContent');
    });
  if (!ids.length) return undefined;
  // The configured model is the one the chain will actually call, so it wins.
  if (ids.includes(preferred)) return preferred;
  const preferredPrefix = preferred.split('-').slice(0, 2).join('-');
  const sibling = ids.find((id) => id.startsWith(preferredPrefix));
  if (sibling) return sibling;
  const flash = ids.find((id) => /flash/i.test(id)) || ids.find((id) => !/embedding|aqa|imagen|veo|tts/i.test(id));
  return flash || ids[0];
}

/** The question the check asks. Fixed, tiny, and has a checkable answer. */
export const KEY_CHECK_QUESTION = 'What is 19 + 23? Reply with the number only.';
/** What a human would call the right answer. */
const KEY_CHECK_EXPECTED = 42;

/** Pull the model's text out of a Gemini response. */
function readAnswer(json: any): string {
  const parts = json?.candidates?.[0]?.content?.parts;
  if (!Array.isArray(parts)) return '';
  return parts
    .map((part: any) => (typeof part?.text === 'string' ? part.text : ''))
    .filter(Boolean)
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Live-check a key by ASKING THE AI A QUESTION.
 *
 * The rule (from the bug report): *"koi question pucho, agar AI sahi jawab de to
 * key theek hai, warna nahi."* A key is therefore activated only when a real
 * generation comes back — never because the string looked right.
 *
 * Three small steps, in this order because each one explains a different failure:
 *   1. `GET /models`   — is the key accepted at all, and which model may I use?
 *                        (this is what tells "dead key" apart from "wrong model")
 *   2. `POST :generateContent` with `KEY_CHECK_QUESTION` — the actual proof.
 *   3. read the answer  — empty answer means the request was accepted but nothing
 *                        answered, which is NOT proof of a working key.
 *
 * The key travels in the `x-goog-api-key` header, not the URL, so it cannot end
 * up in a query-string log. It is never returned: only a `…abcd` fingerprint.
 */
export async function checkGeminiKey(key: string, opts: CheckOptions = {}): Promise<AiKeyCheckResult> {
  const started = Date.now();
  const clean = String(key || '').trim();
  const fingerprint = keyFingerprint(clean);
  const base = (opts.baseUrl || DEFAULT_BASE).replace(/\/+$/, '');
  const doFetch = opts.fetchImpl || fetch;
  const timeoutMs = Math.max(2_000, Math.min(opts.timeoutMs ?? DEFAULT_TIMEOUT_MS, 30_000));

  const fail = (verdict: AiKeyVerdict, extra: Partial<AiKeyCheckResult> = {}): AiKeyCheckResult => ({
    ok: false,
    verdict,
    provider: 'gemini',
    latencyMs: Date.now() - started,
    fingerprint,
    retryable: verdict === 'quota' || verdict === 'network' || verdict === 'blocked' || verdict === 'noreply',
    ...extra,
    // Our own sentence always wins: `extra.message` is the provider's English
    // wording, which is never rendered to a student (and could echo the key).
    message: messageFor(verdict, extra.status),
  });

  if (!looksLikeApiKey(clean)) return fail('shape');

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const call = async (url: string, init?: RequestInit) => {
    const res = await doFetch(url, {
      ...init,
      signal: controller.signal,
      headers: {
        'content-type': 'application/json',
        // Out of the URL on purpose: query strings land in access logs.
        'x-goog-api-key': clean,
        ...(init?.headers || {}),
      },
    });
    const text = await res.text();
    let json: any = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      json = null;
    }
    return { status: res.status, json, text: redactApiKey(text, clean) };
  };

  try {
    // 1. Is the key accepted at all?
    const models = await call(`${base}/models?pageSize=50`);
    if (models.status !== 200) {
      const apiStatus = String(models.json?.error?.status || '');
      const apiMessage = String(models.json?.error?.message || models.text || '');
      const verdict = classify(models.status, apiStatus, apiMessage);
      return fail(verdict, { status: models.status });
    }

    const list: ModelsListEntry[] = Array.isArray(models.json?.models) ? models.json.models : [];
    const preferred = String(opts.model || '').trim();
    const configured = pickModel(list, preferred);
    const fallbacks = list
      .map((m) => String(m.name || '').replace(/^models\//, ''))
      .filter((id) => id && id !== configured && !/embedding|aqa|imagen|veo|tts/i.test(id));

    // 2. Ask a question. A retired/unknown configured model is not the key's
    //    fault, so try the configured one first and then the key's own catalogue
    //    before blaming the key.
    const candidates = configured ? [configured, ...fallbacks].slice(0, 4) : fallbacks.slice(0, 4);
    if (!candidates.length) {
      return fail('model', { status: 200 });
    }

    let model = '';
    let lastStatus = 0;
    let lastVerdict: AiKeyVerdict = 'model';
    for (const candidate of candidates) {
      const gen = await call(`${base}/models/${encodeURIComponent(candidate)}:generateContent`, {
        method: 'POST',
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: KEY_CHECK_QUESTION }] }],
          generationConfig: { temperature: 0, maxOutputTokens: 32 },
        }),
      });

      if (gen.status !== 200) {
        lastStatus = gen.status;
        const apiStatus = String(gen.json?.error?.status || '');
        const apiMessage = String(gen.json?.error?.message || gen.text || '');
        lastVerdict = classify(gen.status, apiStatus, apiMessage);
        // Only a MODEL problem is worth retrying on the next model. A dead key,
        // a blocked project or an exhausted quota will fail identically, so it is
        // reported straight away instead of burning three more calls.
        if (lastVerdict !== 'model') return fail(lastVerdict, { status: gen.status, model: candidate });
        continue;
      }

      const answer = readAnswer(gen.json).slice(0, 160);
      if (!answer) {
        // Accepted, but nothing answered. That is not proof of a working key —
        // exactly the assumption this check exists to avoid.
        lastStatus = gen.status;
        lastVerdict = 'noreply';
        model = candidate;
        continue;
      }

      const answeredCorrectly = new RegExp(`\\b${KEY_CHECK_EXPECTED}\\b`).test(answer);
      const quoted = answer.length > 60 ? `${answer.slice(0, 57)}…` : answer;
      return {
        ok: true,
        verdict: 'valid',
        provider: 'gemini',
        model: candidate,
        latencyMs: Date.now() - started,
        fingerprint,
        retryable: false,
        answeredCorrectly,
        question: KEY_CHECK_QUESTION,
        answer: quoted,
        // The student sees the actual exchange: proof, not a claim.
        message: answeredCorrectly
          ? `Key test pass ✓ — "${KEY_CHECK_QUESTION}" ka AI ne jawab diya: "${quoted}".`
          : `Key test pass ✓ — AI ne jawab diya: "${quoted}". (Sahi jawab ${KEY_CHECK_EXPECTED} hota, par key kaam kar rahi hai.)`,
      };
    }

    return fail(lastVerdict, { status: lastStatus, model: model || undefined });
  } catch (err) {
    // The provider's wording stays in the log-only detail above; the student sees
    // our own sentence (which never contains the key).
    const detail = redactApiKey(String((err as Error)?.message || err || ''), clean).slice(0, 180);
    const aborted = (err as Error)?.name === 'AbortError';
    if (!aborted && detail) console.warn('[ai:key-check] network failure:', detail);
    return fail('network');
  } finally {
    clearTimeout(timer);
  }
}

export default checkGeminiKey;
