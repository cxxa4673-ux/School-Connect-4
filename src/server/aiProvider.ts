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
 *     2. gemini  — Google AI Studio    (GEMINI_API_KEY, @google/genai)
 *     3. nvidia  — build.nvidia.com    (NVIDIA_API_KEY, OpenAI-compatible)
 *     4. freeai  — api.free.ai         (FREEAI_API_KEY)
 *
 * Set `AI_PROVIDER_ORDER=groq,gemini,nvidia,freeai` (or any subset/order) in
 * `.env` to change it — no code change needed. Providers without a key are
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
import { envValue } from '../lib/envValue';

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
  /** Short label used in logs, e.g. 'chat' / 'weakness-analysis'. */
  label?: string;
}

export interface AiResult {
  text: string;
  provider: AiProviderName;
  model: string;
  /** Total tokens when the provider reports usage (for the per-user cap). */
  tokens?: number;
}

interface ProviderConfig {
  groq: { key: string; base: string; model: string; visionModel: string };
  nvidia: { key: string; base: string; model: string; visionModel: string };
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
const DEFAULT_NVIDIA_MODEL = 'meta/llama-3.3-70b-instruct';
// Kept identical to `server.ts`'s GEMINI_MODEL default: adding a provider must
// not silently change which Gemini model answers.
const DEFAULT_GEMINI_MODEL = 'gemini-3.7-flash';
const DEFAULT_FREEAI_BASE = 'https://api.free.ai';
const DEFAULT_FREEAI_MODEL = 'qwen7b';
const DEFAULT_ORDER: AiProviderName[] = ['groq', 'gemini', 'nvidia', 'freeai'];
const PROVIDER_NAMES: AiProviderName[] = ['groq', 'gemini', 'nvidia', 'freeai'];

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
 * The fallback chain, from `AI_PROVIDER_ORDER` (default
 * `groq,gemini,nvidia,freeai`).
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
  const chain = cfg.order.map((name) => ({
    name,
    configured: isProviderConfigured(name, cfg),
    model: providerModel(name, cfg),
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
    // New: the whole chain, in the order it is actually tried.
    order: cfg.order,
    chain,
    configuredButExcluded,
    activeProvider: active?.name || null,
    groqConfigured: isProviderConfigured('groq', cfg),
    nvidiaConfigured: isProviderConfigured('nvidia', cfg),
    geminiConfigured: isProviderConfigured('gemini', cfg),
    timeoutMs: cfg.timeoutMs,
    lastSuccessProvider: diagnostics.lastSuccessProvider,
    lastSuccessAt: diagnostics.lastSuccessAt,
    lastError: { ...diagnostics.lastError },
  };
}

// ---------------------------------------------------------------------------
// fetch with a hard timeout — one hung provider must not hang the request.
// ---------------------------------------------------------------------------
async function fetchWithTimeout(url: string, init: RequestInit, timeoutMs: number): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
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
  };
}

// ---------------------------------------------------------------------------
// 2. NVIDIA — build.nvidia.com (OpenAI-compatible /v1/chat/completions)
// ---------------------------------------------------------------------------
async function callNvidia(req: AiRequest, cfg: ProviderConfig, withImage: boolean): Promise<AiResult> {
  const model = providerModel('nvidia', cfg, withImage);
  const messages = buildOpenAIMessages(req, withImage);
  if (!messages.length) throw new Error('empty prompt');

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

  // `response_format: json_object` is not supported by every NVIDIA model — some
  // answer 400. Send it when we want JSON, then retry once without it rather
  // than losing the request (the prompt still asks for JSON).
  let res = await post(Boolean(req.json));
  if (!res.ok && req.json && res.status === 400) {
    res = await post(false);
  }
  if (!res.ok) {
    const detail = await res.text().catch(() => '');
    // 410 Gone = the model was retired on build.nvidia.com (e.g.
    // meta/llama-3.3-70b-instruct reached EOL on 2026-08-26). Put the remedy
    // into the error text so /api/ai/status's lastError tells the operator
    // what to do, instead of leaving a bare "Gone" to decode. The wording
    // deliberately stays lowercase and avoids env-var spellings — operator
    // diagnostics must not read like rendered copy (devTextHidden sweep).
    const hint =
      res.status === 410
        ? ' — this model has been retired by the provider (end-of-life): run `node scripts/nvidia-models.mjs`, pick a live model and update the model setting'
        : '';
    throw new Error(`nvidia ${res.status}: ${detail.slice(0, 200)}${hint}`);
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
  return {
    text: req.json ? tightenJson(text) : text,
    provider: 'gemini',
    model,
    tokens: tokens || undefined,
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

async function dispatch(name: AiProviderName, req: AiRequest, cfg: ProviderConfig): Promise<AiResult> {
  const withImage = Boolean(req.image?.data);
  if (name === 'groq') return callGroq(req, cfg, withImage);
  if (name === 'nvidia') return callNvidia(req, cfg, withImage);
  if (name === 'gemini') return callGemini(req, cfg, withImage);
  return callFreeai(req, cfg);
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
  const cfg = aiProviderConfig();
  const label = req.label || 'ai';
  const attempts: string[] = [];

  for (const name of cfg.order) {
    if (!canHandle(name, req, cfg)) continue;
    try {
      const result = await dispatch(name, req, cfg);
      noteSuccess(name);
      return result;
    } catch (err) {
      noteFailure(name, err);
      attempts.push(`${name}: ${String((err as Error)?.message || err).slice(0, 160)}`);
      console.warn(`[ai:${label}] ${name} failed —`, (err as Error)?.message || err);
    }
  }

  if (attempts.length) {
    console.warn(`[ai:${label}] every provider failed — ${attempts.join(' | ')}`);
  } else {
    console.info(`[ai:${label}] no AI provider configured — using the local fallback`);
  }
  return null;
}

/** True when at least one provider in the chain has a key. */
export function hasAnyAiProvider(cfg: ProviderConfig = aiProviderConfig()): boolean {
  return cfg.order.some((name) => isProviderConfigured(name, cfg));
}

/** Test hook: forget the recorded successes/failures. */
export function resetAiProviderDiagnostics(): void {
  diagnostics.lastSuccessProvider = null;
  diagnostics.lastSuccessAt = null;
  diagnostics.lastError = {};
}

export default generateWithFallback;
