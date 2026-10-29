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
 */

/** Google AI Studio keys: `AIza` + 30–70 URL-safe characters. */
export const GEMINI_KEY_SHAPE = /^AIza[0-9A-Za-z_-]{30,70}$/;

/** Same test the routes use, so browser and server agree on "looks like a key". */
export function looksLikeGeminiKey(value: unknown): value is string {
  return typeof value === 'string' && GEMINI_KEY_SHAPE.test(value.trim());
}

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
  /** Not shaped like an AI Studio key at all — never sent to Google. */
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
      return 'Ye Google AI Studio key jaisi nahi dikhti (AIza se shuru honi chahiye, ~39 characters). Key copy karke dobara paste karein.';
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
    case 'valid':
      return 'Key test pass — asli jawab aa gaya.';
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

/**
 * Live-check a Google AI Studio key.
 *
 * Two calls, both tiny:
 *   1. `GET /models` — cheap, no tokens, and it is the ONLY way to tell
 *      "key is dead" apart from "model name is wrong";
 *   2. `POST /models/<model>:generateContent` with a 5-word prompt — proves a
 *      generation really completes, which is what the app needs.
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
    retryable: verdict === 'quota' || verdict === 'network' || verdict === 'blocked',
    ...extra,
    // Our own sentence always wins: `extra.message` is the provider's English
    // wording, which is never rendered to a student (and could echo the key).
    message: messageFor(verdict, extra.status),
  });

  if (!looksLikeGeminiKey(clean)) return fail('shape');

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const call = async (url: string, init?: RequestInit) => {
    const res = await doFetch(url, {
      ...init,
      signal: controller.signal,
      headers: { 'content-type': 'application/json', ...(init?.headers || {}) },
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
    const models = await call(`${base}/models?key=${encodeURIComponent(clean)}`);
    if (models.status !== 200) {
      const apiStatus = String(models.json?.error?.status || '');
      const apiMessage = String(models.json?.error?.message || models.text || '');
      const verdict = classify(models.status, apiStatus, apiMessage);
      return fail(verdict, { status: models.status, message: apiMessage });
    }

    const list: ModelsListEntry[] = Array.isArray(models.json?.models) ? models.json.models : [];
    const preferred = String(opts.model || '').trim();
    const model = pickModel(list, preferred);
    if (!model) {
      return fail('model', {
        status: 200,
        message: 'is key ke project me koi generateContent model nahi mila',
      });
    }

    // 2. Can it actually generate? (The only proof the chain will work.)
    const gen = await call(`${base}/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(clean)}`, {
      method: 'POST',
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: 'Reply with exactly: OK' }] }],
        generationConfig: { temperature: 0, maxOutputTokens: 8 },
      }),
    });

    if (gen.status !== 200) {
      const apiStatus = String(gen.json?.error?.status || '');
      const apiMessage = String(gen.json?.error?.message || gen.text || '');
      const verdict = classify(gen.status, apiStatus, apiMessage);
      return fail(verdict, { status: gen.status, model, message: apiMessage });
    }

    const text = String(
      gen.json?.candidates?.[0]?.content?.parts?.map((p: any) => p?.text).filter(Boolean).join(' ') || '',
    ).trim();
    if (!text) {
      // 200 with no candidate means a safety/empty stop — the key works, the
      // model answered with nothing. Still a real round-trip.
      return {
        ok: true,
        verdict: 'valid',
        provider: 'gemini',
        model,
        latencyMs: Date.now() - started,
        fingerprint,
        retryable: false,
        message: `Key test pass (${model}) — Google ne request accept ki.`,
      };
    }
    return {
      ok: true,
      verdict: 'valid',
      provider: 'gemini',
      model,
      latencyMs: Date.now() - started,
      fingerprint,
      retryable: false,
      message: `Key test pass — ${model} se asli jawab aaya.`,
    };
  } catch (err) {
    const aborted = (err as Error)?.name === 'AbortError';
    const detail = redactApiKey(String((err as Error)?.message || err || ''), clean).slice(0, 180);
    return fail('network', {
      message: aborted ? `Google ${Math.round(timeoutMs / 1000)}s me jawab nahi diya` : detail,
    });
  } finally {
    clearTimeout(timer);
  }
}

export default checkGeminiKey;
