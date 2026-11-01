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

import {
  API_KEY_SHAPE as SHARED_KEY_SHAPE,
  cleanApiKey,
  keyFingerprint,
  looksLikeApiKey as looksLikeApiKeyShared,
} from '../lib/apiKey';
import dns from 'node:dns';
import https from 'node:https';
import net from 'node:net';

/**
 * Baseline sanity only — deliberately NOT tied to a prefix.
 *
 * Google has shipped at least two API-key formats (`AIza…`, `AQ.…`) and can ship
 * more; the only authority on whether a key works is Google. This regex rejects
 * the two things that are always wrong — a value with spaces/newlines in it
 * (a broken copy-paste) and an implausible length — and nothing else.
 */
export const API_KEY_SHAPE = SHARED_KEY_SHAPE;

/** Kept for older callers/tests: the same, prefix-agnostic check. */
export const GEMINI_KEY_SHAPE = API_KEY_SHAPE;

/** Same test the routes use, so browser and server agree on "looks like a key". */
export function looksLikeApiKey(value: unknown): value is string {
  return looksLikeApiKeyShared(value);
}

/** @deprecated name only — keys are not required to start with `AIza` any more. */
export const looksLikeGeminiKey = looksLikeApiKey;

export { normalizeApiKey, API_KEY_MAX_CHARS } from '../lib/apiKey';
export { cleanApiKey, keyFingerprint };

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
  /**
   * Short, redacted technical cause (`fetch failed`, `ENOTFOUND`, `timeout 12000ms`).
   * Shown as small print so a network problem can be told apart from a bad key
   * instead of the student being told their key is wrong.
   */
  detail?: string;
}

interface CheckOptions {
  /** Model to prefer. Defaults to the deployment's configured Gemini model. */
  model?: string;
  /** Per-request timeout. A key check must never hang a save button. */
  timeoutMs?: number;
  /** Wall-clock budget for the WHOLE check (all attempts). Defaults to 25s. */
  totalBudgetMs?: number;
  /** Injectable for tests. */
  fetchImpl?: typeof fetch;
  /** Injectable IPv4-pinned https transport (tests). */
  httpsImpl?: typeof nodeHttpsText;
  /** Injectable reachability probe (tests). */
  probeImpl?: () => Promise<string>;
  /** Override the API root (tests). */
  baseUrl?: string;
}

const DEFAULT_BASE = 'https://generativelanguage.googleapis.com/v1beta';
const DEFAULT_TIMEOUT_MS = 12_000;
/**
 * Whole check must fit inside a serverless request; retries included.
 * Production measurement (2026-10-30): a hung route used the entire 25s budget
 * and the student waited half a minute for a "try again" sentence. 12s per
 * attempt / 20s total answers the same questions and gives up sooner.
 */
const DEFAULT_TOTAL_BUDGET_MS = 20_000;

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
      return 'Google ne request accept ki par AI ne is baar khaali jawab diya (thinking/limit ki wajah se) — isliye abhi activate nahi kar rahe. Dobara "Test key" dabayein.';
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
    // Thinking models put their reasoning in parts flagged `thought: true`.
    // Reading those would "prove" the key with the model talking to itself.
    .filter((part: any) => part?.thought !== true)
    .map((part: any) => (typeof part?.text === 'string' ? part.text : ''))
    .filter(Boolean)
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Why a 200 response carried no text (MAX_TOKENS, SAFETY, RECITATION…). */
function finishReasonOf(json: any): string {
  return String(json?.candidates?.[0]?.finishReason || json?.promptFeedback?.blockReason || '').trim();
}

/** A raw HTTP exchange, independent of `fetch`. */
interface RawHttp {
  status: number;
  text: string;
}

/**
 * One request over `node:https`, optionally pinned to an IP family.
 *
 * This exists because `fetch` cannot choose a family. On a host that publishes
 * AAAA records but has no working IPv6 route, the connection does not fail — it
 * HANGS until the timeout. That looks exactly like "Google tak nahi pahunch
 * paye" for a key that answers instantly in AI Studio, which is the report this
 * was written for (2026-10-30): the server sent two attempts, both sat until the
 * budget was gone, and the student was told their (working) key could not be
 * tested. Pinning IPv4 gives the request a path that actually exists.
 */
export function nodeHttpsText(
  url: string,
  opts: {
    method?: string;
    headers?: Record<string, string>;
    body?: string;
    timeoutMs: number;
    family?: 4 | 6;
  },
): Promise<RawHttp> {
  return new Promise((resolve, reject) => {
    let target: URL;
    try {
      target = new URL(url);
    } catch (err) {
      reject(err);
      return;
    }

    let settled = false;
    const finish = (fn: () => void) => {
      if (settled) return;
      settled = true;
      fn();
    };

    const req = https.request(
      {
        protocol: target.protocol,
        hostname: target.hostname,
        port: target.port || 443,
        path: `${target.pathname}${target.search}`,
        method: opts.method || 'GET',
        headers: opts.headers,
        ...(opts.family ? { family: opts.family } : {}),
      },
      (res) => {
        const chunks: Buffer[] = [];
        res.on('data', (chunk) => chunks.push(Buffer.from(chunk)));
        res.on('end', () =>
          finish(() =>
            resolve({ status: res.statusCode || 0, text: Buffer.concat(chunks).toString('utf8') }),
          ),
        );
        res.on('error', (err) => finish(() => reject(err)));
      },
    );

    req.setTimeout(Math.max(1_000, opts.timeoutMs), () => {
      req.destroy(new Error(`timeout ${Math.max(1_000, opts.timeoutMs)}ms`));
    });
    req.on('error', (err) => finish(() => reject(err)));
    if (opts.body) req.write(opts.body);
    req.end();
  });
}

/** TCP reachability for one address, so a hang can be attributed to v4 or v6. */
function tcpProbe(host: string, port: number, capMs: number): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = net.connect({ host, port });
    let settled = false;
    const done = (ok: boolean) => {
      if (settled) return;
      settled = true;
      socket.removeAllListeners();
      socket.destroy();
      resolve(ok);
    };
    socket.setTimeout(capMs, () => done(false));
    socket.once('connect', () => done(true));
    socket.once('error', () => done(false));
  });
}

/**
 * `dns 2x4/2x6 tcp4 ok 41ms tcp6 no 3500ms` — why the connection went nowhere.
 *
 * Deliberately key-free and short: it is shown as small print and published on
 * `/api/ai/status` so "works in AI Studio, not on the site" can be diagnosed
 * without reading server logs.
 */
export async function transportProfile(host: string, capMs = 3_500): Promise<string> {
  const parts: string[] = [];
  let addrs: Array<{ address: string; family: number }> = [];
  try {
    addrs = (await dns.promises.lookup(host, { all: true, verbatim: true })) as Array<{
      address: string;
      family: number;
    }>;
    const v4 = addrs.filter((a) => a.family === 4).length;
    const v6 = addrs.filter((a) => a.family === 6).length;
    parts.push(`dns ${v4}x4/${v6}x6`);
  } catch (err) {
    parts.push(`dns ${(err as NodeJS.ErrnoException)?.code || 'fail'}`);
    return parts.join(' ');
  }

  for (const family of [4, 6] as const) {
    const address = addrs.find((a) => a.family === family)?.address;
    if (!address) continue;
    const startedAt = Date.now();
    const reached = await tcpProbe(address, 443, capMs);
    parts.push(`tcp${family} ${reached ? 'ok' : 'no'} ${Date.now() - startedAt}ms`);
  }
  return parts.join(' ');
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
  // Whitespace INSIDE a pasted key (a newline from the console, a zero-width
  // space from a chat app) is removed before anything else: it is never part of
  // a key, and it used to turn a valid paste into "key me space aa gaya".
  const clean = cleanApiKey(key);
  const fingerprint = keyFingerprint(clean);
  const base = (opts.baseUrl || DEFAULT_BASE).replace(/\/+$/, '');
  const doFetch = opts.fetchImpl || fetch;
  // Tests inject `fetchImpl` and must stay offline, so the real transports and
  // the live DNS/TCP probe are only installed when nothing was injected.
  const httpsImpl = opts.httpsImpl || (opts.fetchImpl ? undefined : nodeHttpsText);
  const probeImpl =
    opts.probeImpl ||
    (opts.fetchImpl ? undefined : () => transportProfile(new URL(base).hostname));
  /** Whether the IPv4-pinned second transport already ran for this call. */
  let usedHttpsFallback = false;
  const timeoutMs = Math.max(2_000, Math.min(opts.timeoutMs ?? DEFAULT_TIMEOUT_MS, 30_000));
  // Retries must not push the request past the function's budget: every attempt
  // gets `min(per-call timeout, what is left of the total)`.
  const deadline = started + Math.max(timeoutMs, opts.totalBudgetMs ?? DEFAULT_TOTAL_BUDGET_MS);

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

  /** Fetch failure we could not turn into an HTTP status. */
  class TransportError extends Error {
    constructor(
      message: string,
      readonly timedOut: boolean,
    ) {
      super(message);
      this.name = 'TransportError';
    }
  }

  /**
   * One HTTP call with its OWN abort timer.
   *
   * The first version shared a single 12-second budget across both calls, so a
   * slow cold start on the first request could abort the second one and the
   * student was told "Google tak nahi pahunch paye" for a perfectly good key.
   * Each call now gets a fresh deadline, and a transport hiccup is retried once
   * before it is reported — a flaky hop is not evidence about the key.
   */
  /**
   * Send a request, with a defensive fallback for credentials.
   *
   * The normal path puts the key in `x-goog-api-key` (never in the URL, so it
   * cannot reach an access log). If Google ever answers 401/403 with a
   * key/credential complaint for a HEADER-authenticated call, the same request is
   * retried once with `?key=` — a working key must never be reported as wrong
   * because of how the credential travelled.
   */
  const withQueryKey = (url: string) =>
    `${url}${url.includes('?') ? '&' : '?'}key=${encodeURIComponent(clean)}`;

  const call = async (url: string, init?: RequestInit, retries = 1) => {
    let lastError: TransportError | undefined;
    for (let attempt = 0; attempt <= retries; attempt += 1) {
      const remaining = deadline - Date.now();
      if (remaining < 1_000) {
        throw lastError || new TransportError('timeout: out of time budget', true);
      }
      const perCall = Math.min(timeoutMs, remaining);
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), perCall);
      try {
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

        // Header auth refused for credential reasons → try the documented
        // `?key=` form once before drawing any conclusion about the key.
        const apiMessage = String(json?.error?.message || '');
        const credentialComplaint =
          (res.status === 401 || res.status === 403) &&
          /api key|api_key|credential|unauthenticated|missing/i.test(`${apiMessage} ${json?.error?.status || ''}`);
        if (credentialComplaint && !url.includes('key=')) {
          const retryRes = await doFetch(withQueryKey(url), {
            ...init,
            signal: controller.signal,
            headers: { 'content-type': 'application/json', ...(init?.headers || {}) },
          });
          const retryText = await retryRes.text();
          let retryJson: any = null;
          try {
            retryJson = retryText ? JSON.parse(retryText) : null;
          } catch {
            retryJson = null;
          }
          if (retryRes.status === 200) {
            return { status: retryRes.status, json: retryJson, text: redactApiKey(retryText, clean) };
          }
        }

        return { status: res.status, json, text: redactApiKey(text, clean) };
      } catch (err) {
        const aborted =
          (err as Error)?.name === 'AbortError' || (err as Error)?.name === 'TimeoutError';
        const raw = String((err as Error)?.message || err || 'network error');
        lastError = new TransportError(
          redactApiKey(aborted ? `timeout ${perCall}ms` : raw, clean).slice(0, 160),
          aborted,
        );

        // Second transport, tried once per call: the SAME request over
        // `node:https` pinned to IPv4. `fetch` cannot pick a family, so a host
        // whose IPv6 route is blackholed hangs instead of erroring — the exact
        // shape of "Google tak nahi pahunch paye" for a key that answers in AI
        // Studio. Running out of time budget also lands here: the budget only
        // ends when the attempts did.
        const leftForFallback = deadline - Date.now();
        if (httpsImpl && !usedHttpsFallback && leftForFallback > 1_000) {
          usedHttpsFallback = true;
          try {
            const raw2 = await httpsImpl(url, {
              method: (init as RequestInit | undefined)?.method,
              headers: {
                'content-type': 'application/json',
                'x-goog-api-key': clean,
                ...(((init as RequestInit | undefined)?.headers as Record<string, string>) || {}),
              },
              body: typeof init?.body === 'string' ? init.body : undefined,
              timeoutMs: Math.min(timeoutMs, leftForFallback),
              family: 4,
            });
            const text2 = raw2.text;
            let json2: any = null;
            try {
              json2 = text2 ? JSON.parse(text2) : null;
            } catch {
              json2 = null;
            }
            return { status: raw2.status, json: json2, text: redactApiKey(text2, clean) };
          } catch (fallbackErr) {
            lastError = new TransportError(
              redactApiKey(String((fallbackErr as Error)?.message || 'network error'), clean).slice(0, 160),
              true,
            );
          }
        }

        // A timeout is retried too: the second attempt often lands on a warm
        // connection. Only genuine "no" answers from Google are not retried.
        if (attempt < retries) await new Promise((r) => setTimeout(r, 350));
      } finally {
        clearTimeout(timer);
      }
    }
    throw lastError as TransportError;
  };

  const describeTransport = (err: unknown): string => {
    const e = err as TransportError;
    const message = String(e?.message || 'network error');
    const code = /ENOTFOUND|EAI_AGAIN/.test(message)
      ? 'DNS'
      : /ECONNRESET|ECONNREFUSED|socket hang up/i.test(message)
        ? 'connection'
        : /timeout/i.test(message)
          ? 'timeout'
          : /certificate|TLS/i.test(message)
            ? 'TLS'
            : 'network';
    // Our own budget message already reads like `timeout: out of time budget`;
    // prefixing it again produced `timeout: timeout: out of time budget` in the
    // production status payload.
    const labelled = new RegExp(`^${code}:`, 'i').test(message);
    return (labelled ? message : `${code}: ${message}`).slice(0, 160);
  };

  /**
   * The `network` verdict, with the reachability picture attached.
   *
   * "Google tak nahi pahunch paye" on its own is unactionable — it was printed for
   * a key that worked. The profile says whether DNS resolved, and whether IPv4 or
   * IPv6 could open a socket, which is the difference between "our network cannot
   * reach Google" and "Google is slow right now".
   */
  const networkFail = async (transportDetail: string): Promise<AiKeyCheckResult> => {
    const profile = probeImpl ? await probeImpl().catch(() => '') : '';
    const detail = (profile ? `${transportDetail} · ${profile}` : transportDetail).slice(0, 240);
    return fail('network', { detail });
  };

  /** One generation request with a given output budget / thinking setting. */
  const generate = (model: string, budget: number, thinkingOff: boolean) =>
    call(`${base}/models/${encodeURIComponent(model)}:generateContent`, {
      method: 'POST',
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: KEY_CHECK_QUESTION }] }],
        generationConfig: {
          temperature: 0,
          maxOutputTokens: budget,
          // Thinking models (every `gemini-3.x` / `2.5` "thinking" model) spend
          // the OUTPUT budget on internal reasoning. With a small budget they
          // answer with zero text and `finishReason: MAX_TOKENS` — which made a
          // perfectly good key look dead ("Google ne accept kiya par jawab nahi
          // aaya"). Turning thinking off, and keeping a real budget anyway, is
          // what makes the question answerable.
          ...(thinkingOff ? { thinkingConfig: { thinkingBudget: 0 } } : {}),
        },
      }),
    });

  /**
   * Ask the question, avoiding the two ways a valid key looks silent:
   *   - `thinkingConfig` unsupported by an older model → 400, retried without it;
   *   - thinking ate the whole budget → empty text, retried with a bigger budget.
   */
  const ask = async (model: string) => {
    let gen = await generate(model, 512, true);

    if (gen.status === 400) {
      const blob = `${gen.json?.error?.message || gen.text || ''}`.toLowerCase();
      const thinkingRejected =
        blob.includes('thinking') || blob.includes('unknown name') || blob.includes('invalid json payload');
      if (thinkingRejected) gen = await generate(model, 2048, false);
    }

    if (gen.status === 200 && !readAnswer(gen.json)) {
      const reason = finishReasonOf(gen.json);
      // MAX_TOKENS means "it was still writing/thinking" — give it room once.
      if (reason === 'MAX_TOKENS' || !reason) gen = await generate(model, 4096, false);
    }

    return gen;
  };

  const configured = String(opts.model || '').trim();
  /** Model ids to guess when the catalogue is unavailable. */
  const WELL_KNOWN_MODELS = [configured, 'gemini-2.5-flash', 'gemini-2.0-flash', 'gemini-1.5-flash'].filter(
    Boolean,
  ) as string[];

  type PassKind = 'result' | 'model' | 'empty' | 'transport';
  interface Pass {
    kind: PassKind;
    result?: AiKeyCheckResult;
    /** Kept so the final report can say WHY nothing answered. */
    error?: unknown;
    /** `MAX_TOKENS` / `SAFETY` … when the request was accepted but silent. */
    reason?: string;
  }

  /**
   * Ask the question of every model in `models`, in order.
   *
   * Returns as soon as there is a real verdict (a proof, a rejected key, a
   * blocked project…). Model-level misses are collected so the caller can try
   * another source of model ids; a transport failure is remembered too, because
   * "we never reached Google" is a different statement from "the key is wrong".
   */
  const runModels = async (models: string[]): Promise<Pass> => {
    let sawModelMiss = false;
    let sawEmptyAnswer = false;
    let transportError: unknown;
    let emptyReason = '';

    for (const model of models) {
      let gen;
      try {
        gen = await ask(model);
      } catch (err) {
        transportError = err;
        continue;
      }

      if (gen.status !== 200) {
        const apiStatus = String(gen.json?.error?.status || '');
        const apiMessage = String(gen.json?.error?.message || gen.text || '');
        const verdict = classify(gen.status, apiStatus, apiMessage);
        if (verdict === 'model') {
          sawModelMiss = true;
          continue;
        }
        // A dead key, a blocked project or an exhausted quota fails everywhere,
        // so it is reported immediately instead of burning more attempts.
        return {
          kind: 'result',
          result: fail(verdict, { status: gen.status, model, detail: `${gen.status} ${apiStatus}`.trim() }),
        };
      }

      const answer = readAnswer(gen.json).slice(0, 160);
      if (!answer) {
        // Accepted, but nothing answered — not proof of a working key.
        sawEmptyAnswer = true;
        const why = finishReasonOf(gen.json) || 'no text';
        emptyReason = `${model}: ${why}`;
        continue;
      }

      const answeredCorrectly = new RegExp(`\\b${KEY_CHECK_EXPECTED}\\b`).test(answer);
      const quoted = answer.length > 60 ? `${answer.slice(0, 57)}…` : answer;
      return {
        kind: 'result',
        result: {
          ok: true,
          verdict: 'valid',
          provider: 'gemini',
          model,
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
        },
      };
    }

    if (transportError) return { kind: 'transport', error: transportError };
    if (sawEmptyAnswer) return { kind: 'empty', reason: emptyReason };
    if (sawModelMiss) return { kind: 'model', reason: emptyReason };
    return { kind: 'transport' };
  };

  /** Model ids this key can actually use (may fail: it is only a helper). */
  const catalogueIds = async (exclude: string[]): Promise<{ ids: string[]; httpFailure?: AiKeyCheckResult }> => {
    try {
      const models = await call(`${base}/models?pageSize=50`);
      if (models.status !== 200) {
        const apiStatus = String(models.json?.error?.status || '');
        const apiMessage = String(models.json?.error?.message || models.text || '');
        return {
          ids: [],
          httpFailure: fail(classify(models.status, apiStatus, apiMessage), {
            status: models.status,
            detail: `${models.status} ${apiStatus}`.trim(),
          }),
        };
      }
      const list: ModelsListEntry[] = Array.isArray(models.json?.models) ? models.json.models : [];
      return {
        ids: list
          .map((m) => String(m.name || '').replace(/^models\//, ''))
          .filter((id) => id && !/embedding|aqa|imagen|veo|tts/i.test(id))
          .filter((id) => !exclude.includes(id)),
      };
    } catch {
      return { ids: [] };
    }
  };

  // ── 1. Ask the question with the model this deployment would actually use.
  //      This is the test; everything below only helps when that model id is
  //      unknown, so a healthy deployment needs exactly one call.
  const first = await runModels([configured].filter(Boolean) as string[]);
  if (first.kind === 'result') return first.result as AiKeyCheckResult;

  const tried = new Set<string>(configured ? [configured] : []);

  // ── 2. The configured model id is unknown/empty: ask the key what it can run.
  if (first.kind === 'model' || first.kind === 'empty') {
    const catalogue = await catalogueIds([...tried]);
    if (catalogue.httpFailure) return catalogue.httpFailure;
    const fromCatalogue = catalogue.ids.slice(0, 3);
    if (fromCatalogue.length) {
      fromCatalogue.forEach((id) => tried.add(id));
      const viaCatalogue = await runModels(fromCatalogue);
      if (viaCatalogue.kind === 'result') return viaCatalogue.result as AiKeyCheckResult;
      if (viaCatalogue.kind === 'transport') {
        return networkFail(describeTransport(viaCatalogue.error));
      }
    }
  }

  // ── 3. Still nothing conclusive: guess the app's own model names. A single
  //      odd model id must never be reported as "your key does not work".
  const guesses = WELL_KNOWN_MODELS.filter((id) => !tried.has(id)).slice(0, 2);
  if (guesses.length) {
    guesses.forEach((id) => tried.add(id));
    const viaGuess = await runModels(guesses);
    if (viaGuess.kind === 'result') return viaGuess.result as AiKeyCheckResult;
    if (viaGuess.kind === 'transport') {
      return networkFail(describeTransport(viaGuess.error));
    }
    if (viaGuess.kind === 'empty') return fail('noreply', { detail: viaGuess.reason });
    return fail('model', { status: 200 });
  }

  // ── 4. Nothing answered at all.
  if (first.kind === 'transport') {
    // We never got an HTTP answer from Google: that is plumbing, not a verdict
    // about the key — and the message must not blame it.
    return networkFail(describeTransport(first.error));
  }
  if (first.kind === 'empty') return fail('noreply', { detail: first.reason });
  return fail('model', { status: 200, detail: first.reason || undefined });
}

export default checkGeminiKey;
