/**
 * One AI interface, four providers, automatic fallback.
 *
 * Why this file exists
 * --------------------
 * The AI routes used to call Gemini (`@google/genai`) directly, with free.ai
 * bolted on as a special case in two of them. That meant:
 *
 *   1. one provider down (bad key, quota, 404 on a retired model) = every AI
 *      button in the app silently answered from a canned local fallback;
 *   2. adding a third key meant editing six routes in `server.ts`.
 *
 * Now every AI call goes through `generateWithFallback()`: it walks a provider
 * chain and returns the first provider that actually answers.
 *
 * The chain (default, configurable):
 *
 *     1. groq    — GroqCloud           (GROQ_API_KEY, OpenAI-compatible)
 *     2. nvidia  — build.nvidia.com    (NVIDIA_API_KEY, OpenAI-compatible)
 *     3. gemini  — Google AI Studio    (GEMINI_API_KEY, @google/genai)
 *     4. freeai  — api.free.ai         (FREEAI_API_KEY)
 *
 * Text requests use `AI_PROVIDER_ORDER=groq,nvidia,gemini,freeai` by default.
 * Image requests intentionally use Groq → Gemini → free.ai → NVIDIA, retaining
 * only providers enabled in the configured order. Providers without a key are
 * skipped, and a provider that errors is skipped for that request (the next one
 * is tried), never surfaced to the student as a 500.
 *
 * SECURITY: keys are read from `process.env` on the server only. Nothing from
 * this file may be imported into browser code, and no key is ever returned by
 * any function here (only `{ configured: boolean }` flags).
 *
 * A note on reading env lazily: `dotenv.config()` runs in `server.ts` AFTER
 * this module is imported (ESM evaluates imports first), so every value must be
 * read inside a function — module-level constants would be empty strings.
 */

import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import { cleanApiKey } from '../lib/apiKey';
import { envValue, envValueState } from '../lib/envValue';

export type AiProviderName = 'groq' | 'nvidia' | 'gemini' | 'freeai';

/** A conversation turn in provider-neutral form. */
export interface AiTurn {
  /** `user` = the person, `assistant` = the AI. */
  role: 'user' | 'assistant';
  text: string;
}

export interface AiImagePayload {
  /** Base64 image bytes (a `data:image/...;base64,` prefix is stripped). */
  data: string;
  mimeType: string;
}

export interface AiRequest {
  /** Only these providers participate (used by /api/ai/probe). */
  only?: AiProviderName[];
  /** System/persona instruction (sent as a system message where supported). */
  system?: string;
  /** The current user prompt. */
  prompt?: string;
  /** Earlier turns of the conversation, oldest first. */
  history?: AiTurn[];
  /** Attached image (vision-capable providers only). */
  image?: AiImagePayload | null;
  /** Ask for structured JSON output (best effort — not every model enforces it). */
  json?: boolean;
  temperature?: number;
  maxTokens?: number;
  /** Per-call timeout; defaults to AI_TIMEOUT_MS (45s). */
  timeoutMs?: number;
  /** Reserve time for a configured backup instead of letting the first stall consume the deadline. */
  reserveFallbackMs?: number;
  /**
   * A key the CALLER brought (BYOK / community pool / campus key), used for
   * this one request instead of the platform's Gemini key.
   *
   * `checkAndConsumeAiQuota()` on the client already enforces the per-key daily
   * limits and hands back the key it selected; the server only needs to spend
   * that key for the duration of this call. It is never persisted, never
   * echoed in a response and never logged — see `configForRequest()`.
   */
  geminiKeyOverride?: string;
  /**
   * Wall-clock budget for the WHOLE chain walk, as an absolute epoch ms.
   *
   * Why a deadline and not just a per-call timeout: on a serverless platform the
   * function is killed at its own limit, so a chain of three 45s attempts is not
   * "three chances" — it is one killed request and a canned fallback with healthy
   * logs. With a deadline, each provider gets up to `timeoutMs` but never more
   * than what is left of the budget, so the LAST attempt cannot be the one that
   * gets cut off by the platform.
   */
  deadlineMs?: number;
  /** Short label used in logs, e.g. 'chat' / 'weakness-analysis'. */
  label?: string;
}

export interface AiResult {
  text: string;
  provider: AiProviderName;
  model: string;
  /** Total tokens when the provider reports usage (for the per-user cap). */
  tokens?: number;
  /**
   * The provider stopped at the output token cap, so the answer is cut mid-flow.
   * A truncated derivation has no other way to announce itself: it ends like a
   * finished one. Callers append a notice when this is true.
   */
  truncated?: boolean;
  /**
   * WHOSE key paid for this answer.
   *
   * `byok` = the caller-supplied key (own / community / campus) answered.
   * `platform` = a platform key answered — either no caller key was sent, or the
   * caller's key was tried and refused (then `byokError` says why).
   *
   * The client must label the answer from THIS field, never from "a key exists
   * in storage": that guess is what told a student "your own key" while Groq on
   * the platform key answered.
   */
  keySource?: 'platform' | 'byok';
  /** Redacted reason the caller's key was refused (present only with `platform`). */
  byokError?: string;
}

/** True when an OpenAI-compatible response was cut off at `max_tokens`. */
export function providerHitTokenCap(data: any): boolean {
  return String(data?.choices?.[0]?.finish_reason || '').toLowerCase() === 'length';
}

interface ProviderConfig {
  groq: { key: string; base: string; model: string; visionModel: string };
  nvidia: {
    key: string;
    base: string;
    model: string;
    visionModel: string;
    autoModel: boolean;
    modelRefreshMs: number;
  };
  gemini: { key: string; model: string; enableSearch: boolean };
  freeai: { key: string; base: string; model: string };
  timeoutMs: number;
  order: AiProviderName[];
}

const DEFAULT_GROQ_BASE = 'https://api.groq.com/openai/v1';
// A production Groq model with a developer-plan rate limit. Deployments may
// override it with any model that is enabled for their Groq project.
const DEFAULT_GROQ_MODEL = 'openai/gpt-oss-20b';
const DEFAULT_NVIDIA_BASE = 'https://integrate.api.nvidia.com/v1';
// This is a live chat model at the time of writing. `NVIDIA_AUTO_MODEL` also
// recovers automatically when an operator-pinned model is retired.
const DEFAULT_NVIDIA_MODEL = 'z-ai/glm-5.3-flash';
const DEFAULT_NVIDIA_MODEL_REFRESH_MS = 6 * 60 * 60 * 1000;
// Kept identical to `server.ts`'s GEMINI_MODEL default: adding a provider must
// not silently change which Gemini model answers.
const DEFAULT_GEMINI_MODEL = 'gemini-3.7-flash';
const DEFAULT_FREEAI_BASE = 'https://api.free.ai';
const DEFAULT_FREEAI_MODEL = 'qwen7b';
// Normal text chat: Groq first, then NVIDIA, Gemini, and free.ai.
const DEFAULT_ORDER: AiProviderName[] = ['groq', 'nvidia', 'gemini', 'freeai'];
// Vision requests receive a purpose-specific sequence. free.ai stays in the
// configured sequence but is skipped safely because it does not support image
// input; NVIDIA is only reached with an explicitly set vision model.
const IMAGE_PROVIDER_ORDER: AiProviderName[] = ['groq', 'gemini', 'freeai', 'nvidia'];
const PROVIDER_NAMES: AiProviderName[] = ['groq', 'nvidia', 'gemini', 'freeai'];

/**
 * Boolean env flag with a default. Only an explicit off/on word changes the
 * default — a typo falls back instead of silently flipping the behaviour.
 */
function envFlag(name: string, fallback: boolean): boolean {
  const raw = String(envValue(name) || '').trim().toLowerCase();
  if (['false', '0', 'no', 'off'].includes(raw)) return false;
  if (['true', '1', 'yes', 'on'].includes(raw)) return true;
  return fallback;
}

/** Clamp a numeric env var into a sane range (a typo must not become 0ms). */
function envNumber(name: string, fallback: number, min: number, max: number): number {
  const raw = envValue(name);
  if (!raw) return fallback; // unset must not collapse to 0 and then to `min`
  const value = Number(raw);
  if (!Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, value));
}

/** Read the whole provider configuration. Called per request, so `.env` edits + hot reload work. */
export function aiProviderConfig(): ProviderConfig {
  return {
    groq: {
      key: envValue('GROQ_API_KEY'),
      base: (envValue('GROQ_BASE_URL') || DEFAULT_GROQ_BASE).replace(/\/+$/, ''),
      model: envValue('GROQ_MODEL') || DEFAULT_GROQ_MODEL,
      // Groq's text models are not assumed to see images. Set this explicitly
      // (for example `qwen/qwen3.8-27b`) only when that model is enabled in the
      // Groq project; photo questions otherwise keep moving to Gemini.
      visionModel: envValue('GROQ_VISION_MODEL') || '',
    },
    nvidia: {
      key: envValue('NVIDIA_API_KEY'),
      base: (envValue('NVIDIA_BASE_URL') || DEFAULT_NVIDIA_BASE).replace(/\/+$/, ''),
      model: envValue('NVIDIA_MODEL') || DEFAULT_NVIDIA_MODEL,
      // Only needed if you want NVIDIA to handle image questions: point this at a
      // vision model from your catalog (e.g. meta/llama-3.2-90b-vision-instruct).
      visionModel: envValue('NVIDIA_VISION_MODEL') || '',
      // Set NVIDIA_MODEL=auto to resolve a live text-chat model from /v1/models
      // before requests. This safety net is also used after an operator-pinned
      // model is reported as retired/unavailable (unless explicitly disabled).
      autoModel: envFlag('NVIDIA_AUTO_MODEL', true),
      // Discovery is cached per server instance to avoid a /v1/models call for
      // every student message. A shorter refresh can be used while testing.
      modelRefreshMs: envNumber('NVIDIA_MODEL_REFRESH_MS', DEFAULT_NVIDIA_MODEL_REFRESH_MS, 60_000, 86_400_000),
    },
    gemini: {
      key: envValue('GEMINI_API_KEY'),
      model: envValue('GEMINI_MODEL') || DEFAULT_GEMINI_MODEL,
      // Google Search grounding for free-form chat turns: without it the model
      // answers current-affairs questions (office holders, election results,
      // recent events) from its training cutoff and states stale — or invented
      // — "facts" with full confidence. Kill switch: GEMINI_ENABLE_SEARCH=false.
      enableSearch: envFlag('GEMINI_ENABLE_SEARCH', true),
    },
    freeai: {
      key: envValue('FREEAI_API_KEY'),
      base: (envValue('FREEAI_BASE_URL') || DEFAULT_FREEAI_BASE).replace(/\/+$/, ''),
      model: envValue('FREEAI_MODEL') || DEFAULT_FREEAI_MODEL,
    },
    timeoutMs: envNumber('AI_TIMEOUT_MS', 45_000, 5_000, 180_000),
    order: aiProviderOrder(),
  };
}

/**
 * The provider config for ONE request, with a caller-supplied Gemini key patched
 * in when the request carries one.
 *
 * Why this exists: the client has always had a BYOK box ("add your own free
 * Gemini key for unlimited AI") and a shared community/campus key pool, and the
 * quota engine picked one of those keys for every chat. Nothing ever sent it,
 * so the platform key paid for every call while the UI said "Unlimited (Own
 * Key)".
 *
 * FIX(2026-10-29, BYOK mislabel): swapping `gemini.key` was NOT enough. The
 * chain still started at Groq on the PLATFORM key, so a request "using your own
 * key" was normally answered by Groq — the panel said "Your own key" while the
 * answer block said `groq`, and the learner's key was never spent (nor tested:
 * a key deleted in AI Studio still looked "active"). Therefore:
 *
 *   1. a request carrying a caller key now walks **gemini first** — the key the
 *      user brought is the one that answers, which is what the UI promises;
 *   2. if that key is refused, the chain continues on platform providers and the
 *      result is tagged `keySource: 'platform'` (+ `byokError`), so the client
 *      can label the answer honestly instead of guessing before the call.
 *
 * Models, search grounding and every other provider stay exactly as configured.
 * Callers pass a value that already passed shape validation server-side, and it
 * is used transiently: no storage, no logging.
 */
export function configForRequest(
  req: Pick<AiRequest, 'geminiKeyOverride'>,
  cfg: ProviderConfig = aiProviderConfig()
): ProviderConfig {
  // Cleaned, not just trimmed: a key stored by an older build could still carry
  // a newline, and a newline in an HTTP header throws before Google sees it.
  const override = cleanApiKey(req.geminiKeyOverride);
  if (!override) return cfg;
  return {
    ...cfg,
    gemini: { ...cfg.gemini, key: override },
    order: byokFirstOrder(cfg.order),
  };
}

/** Which provider a caller-supplied key belongs to. */
export const BYOK_PROVIDER: AiProviderName = 'gemini';

/** The configured order with the caller-key provider moved to the front (once). */
export function byokFirstOrder(order: AiProviderName[]): AiProviderName[] {
  const rest = order.filter((name) => name !== BYOK_PROVIDER);
  // An empty configured order still has one usable provider: the caller's key.
  // Returning `[]` here would make a student's working key a no-op.
  return [BYOK_PROVIDER, ...rest];
}

/**
 * The text fallback chain, from `AI_PROVIDER_ORDER` (default
 * `groq,nvidia,gemini,freeai`).
 *
 * Unknown names are dropped and duplicates removed, so a typo like
 * `groq, gemin, freeai` degrades to `groq,freeai` instead of throwing at boot.
 * Anything left out of the list is never called.
 */
export function aiProviderOrder(): AiProviderName[] {
  // Read `process.env` directly (not `envValue`) on purpose: envValue treats any
  // value containing whitespace as unfilled template text, and
  // `AI_PROVIDER_ORDER = groq, gemini, nvidia, freeai` — the natural way to write it —
  // would then be silently ignored. Unknown names are dropped below anyway, so
  // the placeholder filter buys nothing here.
  const raw =
    typeof process === 'undefined' || !process.env
      ? ''
      : String(process.env.AI_PROVIDER_ORDER || '').replace(/\s+/g, '');
  if (!raw) return [...DEFAULT_ORDER];
  const parsed = raw
    .split(',')
    .map((part) => part.toLowerCase())
    .filter((part): part is AiProviderName => (PROVIDER_NAMES as string[]).includes(part));
  const unique = Array.from(new Set(parsed));
  return unique.length ? unique : [...DEFAULT_ORDER];
}

/**
 * Ordering for a photo/question-image. It preserves the configured provider
 * subset, but puts the requested vision path first: Groq → Gemini → free.ai →
 * NVIDIA. `canHandle()` below still refuses to pass an image to free.ai, or to
 * NVIDIA unless NVIDIA_VISION_MODEL is explicit, so no provider answers blind.
 */
export function aiImageProviderOrder(configuredOrder: AiProviderName[] = aiProviderOrder()): AiProviderName[] {
  return IMAGE_PROVIDER_ORDER.filter((name) => configuredOrder.includes(name));
}

/**
 * Detects a "who holds this office / position RIGHT NOW" question — a Chief
 * Minister, PM, President, captain, chairman, etc. — as opposed to a clearly
 * historical one ("who WAS the first CM of Bihar").
 *
 * This exists because of a real, reported miss: a student asked for Bihar's
 * CM on a deployment with BOTH a Groq key (first in the default
 * `AI_PROVIDER_ORDER`) and a Gemini key (which gets Google Search grounding,
 * see `enableSearch` above). Groq answered first — confidently, and from its
 * training cutoff — with "Nitish Kumar", who had already left the post months
 * earlier. The Gemini key the operator added for exactly this reason was
 * never even tried, because `AI_PROVIDER_ORDER` ranks providers by cost/speed,
 * not by "can this one check". `aiProviderOrderForRequest()` below uses this
 * to try the search-grounded provider FIRST for this one shape of question,
 * regardless of the configured order.
 */
export function looksLikeCurrentAffairsQuery(text?: string | null): boolean {
  if (!text) return false;
  const t = text.toLowerCase();
  // Plainly historical phrasing ("who WAS...", "the FIRST CM...", "FORMER
  // president") — training data is fine here, do not force a reorder.
  if (/\b(was|were|former|previous|first|last|used to be|history of|कौन था|पहले)\b/.test(t)) return false;
  const office =
    /(chief minister|\bcm\b|prime minister|\bpm\b|\bpresident\b|governor|captain of|chairman|\bceo\b|chief justice|speaker of|mukhyamantri|मुख्यमंत्री|प्रधानमंत्री|राष्ट्रपति)/;
  if (!office.test(t)) return false;
  const asksWhoIs = /\bwho\s+is\b|\bkaun\s+hai\b|कौन\s*है/;
  const saysCurrent = /\b(current|present-day|right now|as of (today|now)|latest|abhi|vartaman|वर्तमान|अभी)\b/;
  return asksWhoIs.test(t) || saysCurrent.test(t);
}

/**
 * The applicable chain for this particular request.
 *
 * Two reorderings happen here, both for the same reason — the default order
 * is tuned for cost/speed, not for which provider can actually be RIGHT about
 * this specific question:
 *  - an attached image always needs a vision path first (unchanged);
 *  - a "who holds this office right now" question needs the search-grounded
 *    provider first, see `looksLikeCurrentAffairsQuery` above.
 */
export function aiProviderOrderForRequest(
  req: Pick<AiRequest, 'image' | 'prompt'>,
  configuredOrder: AiProviderName[] = aiProviderOrder(),
): AiProviderName[] {
  if (req.image?.data) return aiImageProviderOrder(configuredOrder);
  if (configuredOrder.includes('gemini') && looksLikeCurrentAffairsQuery(req.prompt)) {
    return ['gemini', ...configuredOrder.filter((name) => name !== 'gemini')];
  }
  return configuredOrder;
}


/** True when this provider has a usable key in the current configuration. */
export function isProviderConfigured(name: AiProviderName, cfg: ProviderConfig = aiProviderConfig()): boolean {
  if (name === 'groq') return Boolean(cfg.groq.key);
  if (name === 'nvidia') return Boolean(cfg.nvidia.key);
  if (name === 'gemini') return Boolean(cfg.gemini.key);
  return Boolean(cfg.freeai.key);
}

/** Which model a provider would use for this request (vision can change it). */
export function providerModel(name: AiProviderName, cfg: ProviderConfig, withImage = false): string {
  if (name === 'groq') return withImage && cfg.groq.visionModel ? cfg.groq.visionModel : cfg.groq.model;
  if (name === 'nvidia') return withImage && cfg.nvidia.visionModel ? cfg.nvidia.visionModel : cfg.nvidia.model;
  if (name === 'gemini') return cfg.gemini.model;
  return cfg.freeai.model;
}

/**
 * Can this provider see the attached image?
 *
 * A text-only model given a data-URI image either errors or — worse — answers
 * as if it had seen it. So: Gemini always; Groq and NVIDIA only when an
 * explicitly configured vision model is available; free.ai never.
 */
export function providerSupportsVision(name: AiProviderName, cfg: ProviderConfig): boolean {
  if (name === 'groq') return Boolean(cfg.groq.visionModel);
  if (name === 'nvidia') return Boolean(cfg.nvidia.visionModel);
  if (name === 'gemini') return true;
  return false;
}

// ---------------------------------------------------------------------------
// Diagnostics — what `/api/ai/status` reports.
//
// "Which key answered the last call?" is the question you actually have when an
// AI button misbehaves, so the last success and the last error per provider are
// kept here (short strings only, no payloads).
// ---------------------------------------------------------------------------
interface ProviderDiagnostics {
  lastSuccessProvider: AiProviderName | null;
  lastSuccessAt: string | null;
  lastError: Partial<Record<AiProviderName, { message: string; at: string }>>;
}

const diagnostics: ProviderDiagnostics = {
  lastSuccessProvider: null,
  lastSuccessAt: null,
  lastError: {},
};

function noteSuccess(provider: AiProviderName): void {
  diagnostics.lastSuccessProvider = provider;
  diagnostics.lastSuccessAt = new Date().toISOString();
}

/**
 * Scrub anything key-shaped out of an upstream error before it is logged or
 * returned by `/api/ai/status`.
 *
 * Provider SDKs occasionally echo a request back inside an error message, and
 * `/api/ai/status` is readable without auth — a key must never be one request
 * away from the public.
 */
function redact(text: string): string {
  return String(text || '')
    .replace(/gsk_[A-Za-z0-9_-]+/g, 'gsk_***')
    .replace(/nvapi-[A-Za-z0-9_-]+/g, 'nvapi-***')
    .replace(/AIza[0-9A-Za-z_-]{10,}/g, 'AIza***')
    .replace(/(Bearer\s+)[A-Za-z0-9._-]+/gi, '$1***')
    .replace(/([?&](?:key|api[_-]?key)=)[^&\s]+/gi, '$1***');
}

function noteFailure(provider: AiProviderName, err: unknown): void {
  diagnostics.lastError[provider] = {
    message: redact(String((err as Error)?.message || err || 'unknown error')).slice(0, 300),
    at: new Date().toISOString(),
  };
}

/** Snapshot for `/api/ai/status`. Never includes a key. */
export function aiProviderStatus(): Record<string, unknown> {
  const cfg = aiProviderConfig();
  const cachedNvidiaResolution = resolvedNvidiaModelForStatus(cfg);
  const chain = cfg.order.map((name) => ({
    name,
    configured: isProviderConfigured(name, cfg),
    // A cached discovered model is the one NVIDIA will use for text requests;
    // expose that safe identifier so operators can see recovery succeeded.
    model: name === 'nvidia' && cachedNvidiaResolution ? cachedNvidiaResolution : providerModel(name, cfg),
    vision: providerSupportsVision(name, cfg),
  }));
  const active = chain.find((p) => p.configured) || null;
  // A key can be present but still be absent from AI_PROVIDER_ORDER. Expose the
  // provider name (never its key) so a status response immediately explains why
  // that provider is not taking part in chatbot fallback.
  const configuredButExcluded = PROVIDER_NAMES.filter(
    (name) => isProviderConfigured(name, cfg) && !cfg.order.includes(name)
  );
  return {
    // Backwards-compatible fields the client already reads.
    configured: Boolean(active),
    model: active?.model || cfg.gemini.model,
    freeaiConfigured: isProviderConfigured('freeai', cfg),
    // Text chain, and the purpose-specific ordering used for image requests.
    order: cfg.order,
    imageOrder: aiImageProviderOrder(cfg.order),
    chain,
    configuredButExcluded,
    activeProvider: active?.name || null,
    groqConfigured: isProviderConfigured('groq', cfg),
    nvidiaConfigured: isProviderConfigured('nvidia', cfg),
    // Configuration and a resolved public model ID only — never the NVIDIA key.
    nvidiaModelAuto: nvidiaModelIsAuto(cfg),
    nvidiaAutoRecovery: cfg.nvidia.autoModel,
    nvidiaResolvedModel: cachedNvidiaResolution,
    geminiConfigured: isProviderConfigured('gemini', cfg),
    timeoutMs: cfg.timeoutMs,
    lastSuccessProvider: diagnostics.lastSuccessProvider,
    lastSuccessAt: diagnostics.lastSuccessAt,
    lastError: { ...diagnostics.lastError },
    // Why a provider that the operator SWEARS they configured still reads as
    // unset: the raw env var state, and the last upstream error per provider.
    keyStates: aiProviderKeyStates(),
  };
}

// ---------------------------------------------------------------------------
// fetch with a hard timeout — one hung provider must not hang the request.
// ---------------------------------------------------------------------------
async function fetchWithTimeout(url: string, init: RequestInit, timeoutMs: number): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, { ...init, signal: controller.signal });
    // fetch resolves at headers. Buffer the non-streaming completion while the
    // abort timer is still alive, otherwise a stalled body consumes the whole
    // study budget and the backup provider never gets a turn.
    const body = await response.text();
    return new Response([204, 205, 304].includes(response.status) ? null : body, {
      status: response.status,
      statusText: response.statusText,
      headers: response.headers,
    });
  } finally {
    clearTimeout(timer);
  }
}

/** Base64 bytes without a `data:...;base64,` prefix. */
function cleanBase64(input: string): string {
  return String(input || '').includes('base64,') ? String(input).split('base64,')[1] : String(input || '');
}

/**
 * Reduce a model reply to its JSON object, when there is one.
 *
 * Models that are not running in a strict JSON mode like to write
 * "Here is the JSON you asked for: {…}". The caller's `parseAiJson` handles
 * fenced blocks; this handles prose around the object. Matching the first `{`
 * to the last `}` is safe here because every other brace in the payload is
 * nested inside that object (including LaTeX like `\frac{a}{b}`).
 */
export function tightenJson(text: string): string {
  const raw = String(text || '').trim();
  if (!raw) return '';
  const first = raw.indexOf('{');
  const last = raw.lastIndexOf('}');
  if (first === -1 || last <= first) return raw;
  return raw.slice(first, last + 1);
}

// ---------------------------------------------------------------------------
// OpenAI-compatible request shape shared by Groq and NVIDIA.
// ---------------------------------------------------------------------------
interface OpenAIMessage {
  role: 'system' | 'user' | 'assistant';
  content: string | Array<{ type: string; text?: string; image_url?: { url: string } }>;
}

function buildOpenAIMessages(req: AiRequest, withImage: boolean): OpenAIMessage[] {
  const messages: OpenAIMessage[] = [];
  if (req.system) messages.push({ role: 'system', content: req.system });

  for (const turn of req.history || []) {
    const text = String(turn?.text || '').slice(0, 4000);
    if (!text) continue;
    messages.push({ role: turn.role === 'assistant' ? 'assistant' : 'user', content: text });
  }

  const parts: Array<{ type: string; text?: string; image_url?: { url: string } }> = [];
  if (withImage && req.image?.data) {
    parts.push({
      type: 'image_url',
      image_url: { url: `data:${req.image.mimeType || 'image/jpeg'};base64,${cleanBase64(req.image.data)}` },
    });
  }
  const prompt = String(req.prompt || '');
  if (prompt) parts.push({ type: 'text', text: prompt });

  if (parts.length === 1 && parts[0].type === 'text') {
    messages.push({ role: 'user', content: prompt });
  } else if (parts.length) {
    messages.push({ role: 'user', content: parts });
  }
  return messages;
}

/** Pull the assistant text out of an OpenAI-shaped chat completion. */
export function extractOpenAIText(data: any): string {
  const message = data?.choices?.[0]?.message;
  return String(
    message?.content ??
      // Reasoning models (DeepSeek-R1, Kimi thinking, …) put the reasoning in
      // `reasoning_content` and may leave `content` null/empty.
      message?.reasoning_content ??
      data?.choices?.[0]?.text ??
      ''
  ).trim();
}

// ---------------------------------------------------------------------------
// NVIDIA model discovery / retirement recovery
// ---------------------------------------------------------------------------
// NVIDIA's catalogue changes over time.  A pinned model can disappear without a
// code deployment, so the server can ask the authenticated `/v1/models` catalog
// for a currently advertised chat model and retry the same request once.
//
// We deliberately do not treat every 4xx as a retirement: a 401/403 is a key or
// account problem, and a 429 is a quota problem. Replacing the model in either
// case would hide the actionable cause and spend an unnecessary request.
const NVIDIA_NON_CHAT_MODEL =
  /(embed|rerank|tts|asr|whisper|speech|translate|moderati|guard|safety|classif|diffusion|video|voice|music|clip|detect|segment|depth|pose|ocr|gliner|kumo|vision|vlm|multimodal|(?:^|[-_/])vl(?:[-_/]|$))/i;
const NVIDIA_PREFERRED_CHAT_MODELS = [
  'z-ai/glm-5.3-flash',
  'z-ai/glm-5.3',
  'nvidia/llama-3.3-nemotron-super-49b-v1.5',
  'nvidia/llama-3.3-nemotron-super-49b-v1',
  'nvidia/nemotron-3.5-lightning-30b-a3b',
  'deepseek-ai/deepseek-v4-flash',
  'openai/gpt-oss-20b',
  'meta/llama-3.1-70b-instruct',
  'meta/llama-3.1-8b-instruct',
] as const;

interface NvidiaResolvedModel {
  cacheKey: string;
  model: string;
  expiresAt: number;
  discoveredAt: string;
}

let resolvedNvidiaModel: NvidiaResolvedModel | null = null;
let nvidiaDiscoveryInFlight: { cacheKey: string; promise: Promise<string> } | null = null;

function nvidiaModelSetting(cfg: ProviderConfig): string {
  return String(cfg.nvidia.model || '').trim();
}

function nvidiaModelIsAuto(cfg: ProviderConfig): boolean {
  return nvidiaModelSetting(cfg).toLowerCase() === 'auto';
}

function nvidiaModelCacheKey(cfg: ProviderConfig): string {
  // No key is included: this is only process-local coordination, and config
  // changes to base URL/model must invalidate an earlier discovery.
  return `${cfg.nvidia.base}|${nvidiaModelSetting(cfg).toLowerCase()}`;
}

function cachedNvidiaModel(cfg: ProviderConfig): string | null {
  if (!resolvedNvidiaModel) return null;
  if (resolvedNvidiaModel.cacheKey !== nvidiaModelCacheKey(cfg)) return null;
  if (resolvedNvidiaModel.expiresAt <= Date.now()) return null;
  return resolvedNvidiaModel.model;
}

function resolvedNvidiaModelForStatus(cfg: ProviderConfig): string | null {
  return cachedNvidiaModel(cfg);
}

function modelIdFromCatalogEntry(entry: unknown): string {
  if (typeof entry === 'string') return entry.trim();
  if (entry && typeof entry === 'object' && typeof (entry as { id?: unknown }).id === 'string') {
    return String((entry as { id: string }).id).trim();
  }
  return '';
}

function isSafeNvidiaTextCatalogEntry(entry: unknown, id: string): boolean {
  if (NVIDIA_NON_CHAT_MODEL.test(id)) return false;
  if (!entry || typeof entry !== 'object') return true;
  // Some OpenAI-compatible catalogues expose capabilities/input modalities in
  // addition to an ID. Reject a vision/media capability even when the model ID
  // itself happens not to contain a recognisable "vision" or "vl" marker.
  try {
    const metadata = JSON.stringify(entry).slice(0, 12_000);
    return !NVIDIA_NON_CHAT_MODEL.test(metadata);
  } catch {
    // If a malformed entry cannot be inspected, the conservative choice is not
    // to auto-select it. Operators can still explicitly pin a model.
    return false;
  }
}

/** Pick a capable general chat model, never an embedding/safety/media endpoint. */
export function selectNvidiaChatModel(entries: unknown[], excluded: readonly string[] = []): string | null {
  const blocked = new Set(excluded.map((model) => String(model).trim().toLowerCase()));
  const candidates = Array.from(
    new Set(
      entries
        .map((entry) => ({ entry, id: modelIdFromCatalogEntry(entry) }))
        .filter(
          ({ entry, id }) =>
            id && id.length <= 160 && !blocked.has(id.toLowerCase()) && isSafeNvidiaTextCatalogEntry(entry, id)
        )
        .map(({ id }) => id)
    )
  );
  if (!candidates.length) return null;

  const rank = (id: string): number => {
    const preferredAt = NVIDIA_PREFERRED_CHAT_MODELS.indexOf(id as (typeof NVIDIA_PREFERRED_CHAT_MODELS)[number]);
    if (preferredAt !== -1) return 10_000 - preferredAt;
    let score = 0;
    if (/instruct|chat|flash|nemotron|glm|deepseek|gpt-oss|kimi|mistral/i.test(id)) score += 100;
    if (/coder/i.test(id)) score -= 10; // tutoring is general chat, not code-only by default
    return score;
  };

  return candidates.sort((a, b) => rank(b) - rank(a) || a.localeCompare(b))[0] || null;
}

async function discoverNvidiaChatModel(cfg: ProviderConfig, excluded: readonly string[] = []): Promise<string> {
  const cacheKey = nvidiaModelCacheKey(cfg);
  const cached = !excluded.length ? cachedNvidiaModel(cfg) : null;
  if (cached) return cached;
  const discoveryKey = `${cacheKey}|${excluded.map((model) => String(model).toLowerCase()).sort().join(',')}`;

  // Coalesce concurrent requests after a model retirement. Otherwise a busy
  // classroom can create one catalog lookup per message at precisely the time
  // the provider is already changing its fleet. The rejected-model exclusion
  // is part of this key, so callers never share an incompatible result.
  if (nvidiaDiscoveryInFlight?.cacheKey === discoveryKey) {
    return nvidiaDiscoveryInFlight.promise;
  }

  const lookup = (async () => {
    const res = await fetchWithTimeout(
      `${cfg.nvidia.base}/models`,
      {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${cfg.nvidia.key}`,
          'Content-Type': 'application/json',
        },
      },
      Math.min(cfg.timeoutMs, 10_000)
    );
    if (!res.ok) {
      const detail = await res.text().catch(() => '');
      throw new Error(`nvidia model discovery ${res.status}: ${detail.slice(0, 160)}`);
    }
    const data = await res.json().catch(() => null);
    const entries = Array.isArray(data?.data) ? data.data : [];
    const model = selectNvidiaChatModel(entries, excluded);
    if (!model) throw new Error('nvidia model discovery found no usable text-chat model');

    resolvedNvidiaModel = {
      cacheKey,
      model,
      expiresAt: Date.now() + cfg.nvidia.modelRefreshMs,
      discoveredAt: new Date().toISOString(),
    };
    return model;
  })();

  nvidiaDiscoveryInFlight = { cacheKey: discoveryKey, promise: lookup };
  try {
    return await lookup;
  } finally {
    if (nvidiaDiscoveryInFlight?.promise === lookup) nvidiaDiscoveryInFlight = null;
  }
}

async function nvidiaTextModelForRequest(cfg: ProviderConfig): Promise<string> {
  const cached = cachedNvidiaModel(cfg);
  if (cached) return cached;
  if (!nvidiaModelIsAuto(cfg)) return nvidiaModelSetting(cfg);
  return discoverNvidiaChatModel(cfg);
}

function nvidiaModelUnavailable(status: number, detail: string): boolean {
  if (status === 404 || status === 410) return true;
  // Some NVIDIA endpoints use 400 for an unknown/retired model. Do not mistake
  // unrelated malformed-prompt errors for a model change.
  return status === 400 && /model.*(?:not found|unknown|unavailable|retired|does not exist|end[- ]of[- ]life)|(?:not found|unknown|unavailable|retired|does not exist).*model/i.test(detail);
}

/** Test hook: clear process-local model discovery state. */
export function resetNvidiaModelResolution(): void {
  resolvedNvidiaModel = null;
  nvidiaDiscoveryInFlight = null;
}

// ---------------------------------------------------------------------------
// 1. Groq — GroqCloud (OpenAI-compatible /v1/chat/completions)
// ---------------------------------------------------------------------------
async function callGroq(req: AiRequest, cfg: ProviderConfig, withImage: boolean): Promise<AiResult> {
  const model = providerModel('groq', cfg, withImage);
  const messages = buildOpenAIMessages(req, withImage);
  if (!messages.length) throw new Error('empty prompt');

  const body: Record<string, unknown> = {
    model,
    messages,
    // Groq's OpenAI-compatibility layer accepts normal chat-completions input.
    // `max_completion_tokens` is the current field in Groq's model catalogue.
    temperature: req.temperature ?? 0.6,
    max_completion_tokens: req.maxTokens ?? 2048,
    stream: false,
  };

  const post = async (jsonMode: boolean): Promise<Response> => {
    const payload = jsonMode ? { ...body, response_format: { type: 'json_object' } } : body;
    return fetchWithTimeout(
      `${cfg.groq.base}/chat/completions`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${cfg.groq.key}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      },
      req.timeoutMs ?? cfg.timeoutMs
    );
  };

  // A few model/account combinations reject JSON mode. The prompt continues to
  // request JSON, so retrying once without response_format preserves the useful
  // fallback behaviour instead of skipping Groq immediately.
  let res = await post(Boolean(req.json));
  if (!res.ok && req.json && res.status === 400) res = await post(false);
  if (!res.ok) {
    const detail = await res.text().catch(() => '');
    throw new Error(`groq ${res.status}: ${detail.slice(0, 200)}`);
  }

  const data = await res.json();
  const text = extractOpenAIText(data);
  if (!text) throw new Error('groq returned an empty completion');
  const tokens = Number(data?.usage?.total_tokens) || 0;
  return {
    text: req.json ? tightenJson(text) : text,
    provider: 'groq',
    model,
    tokens: tokens || undefined,
    truncated: providerHitTokenCap(data) || undefined,
  };
}

// ---------------------------------------------------------------------------
// 2. NVIDIA — build.nvidia.com (OpenAI-compatible /v1/chat/completions)
// ---------------------------------------------------------------------------
async function callNvidia(req: AiRequest, cfg: ProviderConfig, withImage: boolean): Promise<AiResult> {
  const messages = buildOpenAIMessages(req, withImage);
  if (!messages.length) throw new Error('empty prompt');

  const send = async (model: string): Promise<Response> => {
    const body: Record<string, unknown> = {
      model,
      messages,
      temperature: req.temperature ?? 0.6,
      max_tokens: req.maxTokens ?? 2048,
      stream: false,
    };
    const post = async (jsonMode: boolean): Promise<Response> => {
      const payload = jsonMode ? { ...body, response_format: { type: 'json_object' } } : body;
      return fetchWithTimeout(
        `${cfg.nvidia.base}/chat/completions`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${cfg.nvidia.key}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(payload),
        },
        req.timeoutMs ?? cfg.timeoutMs
      );
    };

    // `response_format: json_object` is not supported by every NVIDIA model —
    // retry once without it rather than losing an otherwise-valid request. A
    // model-specific 400 is different: leave it for retirement recovery below
    // so we do not make a needless second request to a removed model.
    let res = await post(Boolean(req.json));
    if (!res.ok && req.json && res.status === 400) {
      let detail = '';
      try {
        detail = await res.clone().text();
      } catch {
        // If an unusual fetch implementation has no clone(), retain the prior
        // compatibility behaviour and let the normal JSON fallback run.
      }
      if (!nvidiaModelUnavailable(res.status, detail)) res = await post(false);
    }
    return res;
  };

  // Image-capable NVIDIA requests use the explicitly configured vision model;
  // the automatic resolver only chooses general text-chat models.
  let model = withImage ? providerModel('nvidia', cfg, true) : await nvidiaTextModelForRequest(cfg);
  let res = await send(model);

  if (!res.ok) {
    const detail = await res.clone().text().catch(() => '');
    const mayRecover = !withImage && cfg.nvidia.autoModel && nvidiaModelUnavailable(res.status, detail);
    if (mayRecover) {
      // Do not try the rejected model again; use the freshly listed model for
      // this request and cache it for subsequent requests on this instance.
      model = await discoverNvidiaChatModel(cfg, [model]);
      res = await send(model);
    }

    if (!res.ok) {
      const finalDetail = await res.text().catch(() => '');
      const hint =
        nvidiaModelUnavailable(res.status, finalDetail) && !cfg.nvidia.autoModel
          ? ' — automatic model tracking is off; enable automatic tracking or choose automatic model mode'
          : '';
      throw new Error(`nvidia ${res.status}: ${finalDetail.slice(0, 200)}${hint}`);
    }
  }

  const data = await res.json();
  const text = extractOpenAIText(data);
  if (!text) throw new Error('nvidia returned an empty completion');
  const tokens = Number(data?.usage?.total_tokens) || 0;
  return {
    text: req.json ? tightenJson(text) : text,
    provider: 'nvidia',
    model,
    tokens: tokens || undefined,
    truncated: providerHitTokenCap(data) || undefined,
  };
}

// ---------------------------------------------------------------------------
// 3. Gemini — Google AI Studio (@google/genai)
// ---------------------------------------------------------------------------
async function callGemini(req: AiRequest, cfg: ProviderConfig, withImage: boolean): Promise<AiResult> {
  const model = providerModel('gemini', cfg, withImage);
  const ai = new GoogleGenAI({
    apiKey: cfg.gemini.key,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });

  const historyTurns: Array<{ role: string; parts: Array<{ text: string }> }> = (req.history || [])
    .filter((turn) => turn && typeof turn.text === 'string' && turn.text)
    .slice(-8)
    .map((turn) => ({
      role: turn.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: String(turn.text).slice(0, 2000) }],
    }));

  const userParts: Array<{ text?: string; inlineData?: { mimeType: string; data: string } }> = [];
  if (withImage && req.image?.data) {
    userParts.push({
      inlineData: {
        mimeType: String(req.image.mimeType || 'image/jpeg'),
        data: cleanBase64(req.image.data),
      },
    });
  }
  const prompt = String(req.prompt || '');
  if (prompt) userParts.push({ text: prompt });

  const lastTurn = historyTurns[historyTurns.length - 1];
  const contents =
    lastTurn && lastTurn.role === 'user' && !withImage
      ? historyTurns
      : [...historyTurns, { role: 'user', parts: userParts }];

  // Google Search grounding: attach the search tool for free-form chat turns
  // so current-affairs questions are answered from live data instead of the
  // model's training cutoff. JSON-mode analysis calls never get it — those
  // reason over the app's own recorded data and must not mix in web content.
  const searchGrounded = cfg.gemini.enableSearch && !req.json;
  const buildConfig = (withSearch: boolean) => ({
    ...(req.system ? { systemInstruction: req.system } : {}),
    temperature: req.temperature ?? 0.6,
    // LOW thinking = fast chat latency; the old chat route used this too.
    thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
    ...(req.json ? { responseMimeType: 'application/json' } : {}),
    ...(withSearch ? { tools: [{ googleSearch: {} }] } : {}),
    // Hard deadline, same budget as the other providers (Groq/NVIDIA/free.ai
    // all go through fetchWithTimeout): a hung Google endpoint — a blackholed
    // network that never returns a fast error — must not hold the request
    // open until the route middleware gives up. The call rejects instead, and
    // generateWithFallback() moves on to the next provider. The header is
    // repeated because per-request httpOptions replace the client-level ones.
    httpOptions: {
      timeout: req.timeoutMs ?? cfg.timeoutMs,
      headers: { 'User-Agent': 'aistudio-build' },
    },
  });

  let response;
  try {
    response = await ai.models.generateContent({
      model,
      contents: contents as any,
      config: buildConfig(searchGrounded) as any,
    });
  } catch (err) {
    // Some models/plans reject the search tool (400 INVALID_ARGUMENT, or no
    // support for combining it with thinking). Retry once ungrounded rather
    // than losing the whole turn. Real outages (429/503/network) skip the
    // retry and fail through the chain exactly as before.
    const msg = String((err as Error)?.message || err || '');
    if (!searchGrounded || !/400|invalid[ _-]?argument|unsupported|tool|search/i.test(msg)) throw err;
    response = await ai.models.generateContent({
      model,
      contents: contents as any,
      config: buildConfig(false) as any,
    });
  }

  const text = String((response as any)?.text || '').trim();
  if (!text) throw new Error('gemini returned an empty completion');
  const tokens = Number((response as any)?.usageMetadata?.totalTokenCount) || 0;
  // Gemini says the same thing with a different word: MAX_TOKENS means the
  // answer stopped at the output cap.
  const finishReason = String((response as any)?.candidates?.[0]?.finishReason || '').toUpperCase();
  return {
    text: req.json ? tightenJson(text) : text,
    provider: 'gemini',
    model,
    tokens: tokens || undefined,
    truncated: finishReason === 'MAX_TOKENS' || undefined,
  };
}

// ---------------------------------------------------------------------------
// 4. free.ai — api.free.ai (last resort)
// ---------------------------------------------------------------------------
async function callFreeai(req: AiRequest, cfg: ProviderConfig): Promise<AiResult> {
  const model = providerModel('freeai', cfg);
  const system = req.system ? `${req.system}\n\n` : '';
  const history = (req.history || [])
    .filter((turn) => turn && String(turn.text || '').trim())
    .slice(-8)
    .map((turn) => ({
      role: turn.role === 'assistant' ? 'assistant' : 'user',
      content: String(turn.text).slice(0, 2000),
    }));
  const prompt = String(req.prompt || '');
  const jsonHint = req.json ? '\n\nRespond with raw JSON only — no markdown fences, no commentary.' : '';

  const res = await fetchWithTimeout(
    `${cfg.freeai.base}/v1/chat/`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${cfg.freeai.key}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model,
        messages: [...history, { role: 'user', content: `${system}${prompt}${jsonHint}` }],
      }),
    },
    req.timeoutMs ?? cfg.timeoutMs
  );

  if (!res.ok) throw new Error(`freeai ${res.status}`);
  const data = await res.json();
  const text = String(
    data?.choices?.[0]?.message?.content ||
      data?.reply ||
      data?.content ||
      data?.text ||
      data?.message?.content ||
      ''
  ).trim();
  if (!text) throw new Error('freeai returned an empty completion');
  return {
    text: req.json ? tightenJson(text) : text,
    provider: 'freeai',
    model,
    // Same signal as the OpenAI-compatible providers: without it a cut-off
    // answer from the last provider in the chain is indistinguishable from a
    // complete one, and every caller that reports "this answer was truncated"
    // (study tools, chat) would stay silent about it.
    truncated: providerHitTokenCap(data) || undefined,
  };
}

// ---------------------------------------------------------------------------
// The chain.
// ---------------------------------------------------------------------------
/** Non-vision providers must not receive a photo they cannot actually read. */
function canHandle(name: AiProviderName, req: AiRequest, cfg: ProviderConfig): boolean {
  if (!isProviderConfigured(name, cfg)) return false;
  if (req.image?.data && !providerSupportsVision(name, cfg)) return false;
  return true;
}

/** Smallest per-call timeout worth starting: below this the call is wasted. */
const MIN_ATTEMPT_MS = 4_000;

/**
 * The timeout this particular attempt should use: the per-call timeout, or what
 * is left of the caller's deadline — whichever is smaller.
 *
 * `undefined` means "the deadline is already spent": the chain must stop rather
 * than start a call the platform will kill mid-flight. Callers treat that as
 * this provider failing and move on, which is what produces the honest
 * `every provider failed — <name>: no time left` line in the logs.
 */
export function remainingAttemptMs(req: AiRequest, cfg: ProviderConfig): number | undefined {
  const perCall = req.timeoutMs ?? cfg.timeoutMs;
  if (req.deadlineMs === undefined) return perCall;
  const left = req.deadlineMs - Date.now();
  if (left < MIN_ATTEMPT_MS) return undefined;
  return Math.min(perCall, left);
}

/** True when a request carries a deadline that has already run out. */
export function deadlineExhausted(req: AiRequest): boolean {
  return req.deadlineMs !== undefined && req.deadlineMs - Date.now() < MIN_ATTEMPT_MS;
}

async function dispatch(name: AiProviderName, req: AiRequest, cfg: ProviderConfig): Promise<AiResult> {
  const withImage = Boolean(req.image?.data);
  // One place decides every provider's budget: providers read `req.timeoutMs`,
  // and setting it here keeps their own `?? cfg.timeoutMs` fallbacks intact.
  const allowance = remainingAttemptMs(req, cfg);
  if (allowance === undefined) throw new Error('no time left in the request budget');
  const budgeted: AiRequest = { ...req, timeoutMs: allowance };
  if (name === 'groq') return callGroq(budgeted, cfg, withImage);
  if (name === 'nvidia') return callNvidia(budgeted, cfg, withImage);
  if (name === 'gemini') return callGemini(budgeted, cfg, withImage);
  return callFreeai(budgeted, cfg);
}

/**
 * Run one AI request through the provider chain.
 *
 * Returns `null` when no configured provider could answer — callers then use
 * their own honest local fallback (never an invented answer). It never throws:
 * a provider being down is a normal, expected condition here, not an error.
 *
 * An image is dropped from the request for non-vision providers — but only as a
 * last resort (see `imageOptional`), because answering an "is this correct?"
 * photo question from the caption alone is worse than not answering.
 */
export async function generateWithFallback(req: AiRequest): Promise<AiResult | null> {
  const cfg = configForRequest(req);
  const label = req.label || 'ai';
  const attempts: string[] = [];
  const byokKey = String(req.geminiKeyOverride || '').trim();
  /** Why the caller's key did not answer — travels back for an honest label. */
  let byokError: string | undefined;
  const order = aiProviderOrderForRequest(req, cfg.order);
  // A probe names the provider it wants tested; everything else walks the chain.
  const scoped = req.only && req.only.length ? order.filter((n) => req.only!.includes(n)) : order;

  const eligible = scoped.filter((name) => canHandle(name, req, cfg));
  for (const [index, name] of eligible.entries()) {
    // The caller's budget is gone: another attempt would be killed by the
    // platform instead of answered by a provider, so the chain stops here.
    if (deadlineExhausted(req)) {
      console.warn(`[ai:${label}] request deadline reached — skipping ${name} and the rest of the chain`);
      break;
    }
    const onCallerKey = Boolean(byokKey) && name === BYOK_PROVIDER;
    try {
      const hasBackup = index < eligible.length - 1;
      const remaining = req.deadlineMs === undefined ? 0 : req.deadlineMs - Date.now();
      const reserve = Math.max(0, req.reserveFallbackMs || 0);
      // With only one provider it retains the whole budget. Near the deadline,
      // spend the remaining time on the current provider rather than splitting
      // it into attempts too short to produce an answer.
      const attemptReq = hasBackup && reserve && remaining > reserve + MIN_ATTEMPT_MS
        ? { ...req, timeoutMs: Math.min(req.timeoutMs ?? cfg.timeoutMs, remaining - reserve) }
        : req;
      const result = await dispatch(name, attemptReq, cfg);
      noteSuccess(name);
      return {
        ...result,
        keySource: onCallerKey ? 'byok' : 'platform',
        // A platform answer AFTER a refused caller key still reports why, so the
        // UI can say "your key was rejected, platform AI answered".
        byokError: onCallerKey ? undefined : byokError,
      };
    } catch (err) {
      noteFailure(name, err);
      const message = redactKeyFromError(String((err as Error)?.message || err), byokKey);
      attempts.push(`${name}: ${message.slice(0, 160)}`);
      console.warn(`[ai:${label}] ${name} failed —`, message);
      if (onCallerKey) byokError = message.slice(0, 160);
    }
  }

  if (attempts.length) {
    console.warn(`[ai:${label}] every provider failed — ${attempts.join(' | ')}`);
  } else {
    console.info(`[ai:${label}] no AI provider configured — using the local fallback`);
  }
  return null;
}

/**
 * Provider error text with the caller's key removed.
 *
 * A rejected key's message is shown back to the person who pasted it, so it is
 * usually harmless — but a key can end up inside an upstream error string, and
 * that string is returned to the browser. Redact defensively.
 */
export function redactKeyFromError(message: string, key: string): string {
  const clean = String(key || '').trim();
  let out = String(message || '');
  if (!clean) return out;
  out = out.split(clean).join(`AIza${'*'.repeat(8)}`);
  const tail = clean.slice(-6);
  if (tail.length === 6) out = out.split(tail).join('******');
  return out;
}


/** What every provider said, when none of them answered. */
export interface AiAttemptReport {
  text?: string;
  provider?: AiProviderName;
  model?: string;
  tokens?: number;
  truncated?: boolean;
  /** Same contract as `AiResult.keySource`. */
  keySource?: 'platform' | 'byok';
  /** Redacted reason the caller's key was refused, when one was sent. */
  byokError?: string;
  failed: boolean;
  /** `<provider>: <upstream message>` per provider that was tried and refused. */
  attempts: string[];
  latencyMs: number;
}

/**
 * `generateWithFallback()` with the failure detail attached: same chain, same
 * semantics, but a caller that has to EXPLAIN why there is no answer gets the
 * per-provider messages instead of a bare `null`. `/api/ai/probe` uses this; the
 * chat path keeps calling `generateWithFallback()` unchanged.
 *
 * Side effect to know about: each failed attempt is recorded in the shared
 * diagnostics (`lastError`), so a probe also refreshes what `/api/ai/status`
 * reports — which is exactly what an operator wants from a live test.
 */
export async function generateAndReport(req: AiRequest): Promise<AiAttemptReport> {
  const started = Date.now();
  const cfg = configForRequest(req);
  const label = req.label || 'ai-probe';
  const attempts: string[] = [];
  const byokKey = String(req.geminiKeyOverride || '').trim();
  let byokError: string | undefined;
  const order = aiProviderOrderForRequest(req, cfg.order);
  const scoped = req.only && req.only.length ? order.filter((n) => req.only!.includes(n)) : order;

  for (const name of scoped) {
    if (!canHandle(name, req, cfg)) continue;
    const onCallerKey = Boolean(byokKey) && name === BYOK_PROVIDER;
    try {
      const result = await dispatch(name, req, cfg);
      noteSuccess(name);
      return {
        text: result.text,
        provider: result.provider,
        model: result.model,
        tokens: result.tokens,
        truncated: result.truncated,
        keySource: onCallerKey ? 'byok' : 'platform',
        byokError: onCallerKey ? undefined : byokError,
        failed: false,
        attempts: [],
        latencyMs: Date.now() - started,
      };
    } catch (err) {
      noteFailure(name, err);
      const message = redactKeyFromError(String((err as Error)?.message || err), byokKey).slice(0, 200);
      attempts.push(`${name}: ${message}`);
      if (onCallerKey) byokError = message.slice(0, 160);
      console.warn(`[ai:${label}] ${name} failed —`, message);
    }
  }
  return { failed: true, attempts, latencyMs: Date.now() - started };
}

/** True when at least one provider in the chain has a key. */
export function hasAnyAiProvider(cfg: ProviderConfig = aiProviderConfig()): boolean {
  return cfg.order.some((name) => isProviderConfigured(name, cfg));
}

/**
 * "Can this REQUEST be answered?" — the same question as `hasAnyAiProvider()`,
 * asked about the config the caller's own key produces.
 *
 * A route that checked only the platform config answered 503 to a student who
 * had just pasted their own AI key: the whole point of BYOK on a free platform
 * is that the platform key may not exist. Gate on the request, not on the box.
 */
export function hasAnyAiProviderForRequest(
  req: Pick<AiRequest, 'geminiKeyOverride'>,
  cfg: ProviderConfig = aiProviderConfig()
): boolean {
  return hasAnyAiProvider(configForRequest(req, cfg));
}

/** Env var behind each provider key — for the "you DID paste it" diagnostic. */
const KEY_ENV: Record<AiProviderName, string> = {
  groq: 'GROQ_API_KEY',
  nvidia: 'NVIDIA_API_KEY',
  gemini: 'GEMINI_API_KEY',
  freeai: 'FREEAI_API_KEY',
};

/**
 * Per-provider key state, including the one case `configured: false` cannot
 * express: the variable exists but `configuredValue()` refused it (a stray
 * space, a newline, an accidental quote). On a deploy panel that is the most
 * common way a "set" key still produces the offline fallback.
 */
export function aiProviderKeyStates(): Record<string, { state: string; why?: string }> {
  const out: Record<string, { state: string; why?: string }> = {};
  for (const name of PROVIDER_NAMES) out[name] = envValueState(KEY_ENV[name]);
  return out;
}

/** Last recorded error per provider (already key-redacted). For operator UIs. */
export function aiLastProviderErrors(): Record<string, { message: string; at: string }> {
  const out: Record<string, { message: string; at: string }> = {};
  for (const name of PROVIDER_NAMES) {
    const err = diagnostics.lastError[name];
    if (err) out[name] = { message: err.message, at: err.at };
  }
  return out;
}

/** Test hook: forget the recorded successes/failures. */
export function resetAiProviderDiagnostics(): void {
  diagnostics.lastSuccessProvider = null;
  diagnostics.lastSuccessAt = null;
  diagnostics.lastError = {};
  resetNvidiaModelResolution();
}

export default generateWithFallback;
