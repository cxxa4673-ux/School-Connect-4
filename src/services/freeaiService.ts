// Client-side wrappers for the server's free.ai proxies (/api/freeai/*).
// The API key never reaches the browser; these only call same-origin endpoints.

import { authJsonHeaders } from './serverAuth';

export interface FreeaiImageResult {
  url?: string;
  image?: string; // base64 data or url, depending on provider
  images?: string[];
  [key: string]: unknown;
}

export interface FreeaiTranslateResult {
  translated?: string;
  translation?: string;
  text?: string;
  [key: string]: unknown;
}

export interface FreeAIResponse {
  response: string;
  success: boolean;
}

/** How long the browser waits for the proxy before giving up. */
const REQUEST_TIMEOUT_MS = 60_000;

function deadlineSignal(): AbortSignal | undefined {
  const ctor = (globalThis as { AbortSignal?: { timeout?: (ms: number) => AbortSignal } }).AbortSignal;
  return typeof ctor?.timeout === 'function' ? ctor.timeout(REQUEST_TIMEOUT_MS) : undefined;
}

/**
 * `fetch` rejects with a TypeError whose message is just "fetch failed" when
 * the network is down. That told the student nothing, so name the real cause.
 */
function describeNetworkError(err: unknown): Error {
  const name = (err as Error)?.name;
  const message = String((err as Error)?.message || err);
  if (name === 'AbortError' || /timed out/i.test(message)) {
    return new Error(
      `Server ne ${Math.round(REQUEST_TIMEOUT_MS / 1000)} second me jawab nahi diya — thodi der baad try karein.`
    );
  }
  return new Error(`Server se connect nahi ho paya (${message || 'network error'}). Internet check karke retry karein.`);
}

/**
 * Turn a failed proxy call into a message worth showing.
 *
 * The server now sends back `detail` (the upstream free.ai error) alongside its
 * own `error` text; showing only "failed (502)" told the student nothing and
 * sent them looking for a bug that was really an account/quota problem upstream.
 */
async function assertOk(res: Response, label: string): Promise<void> {
  if (res.ok) return;

  const body = (await res.json().catch(() => null)) as { error?: string; detail?: string } | null;
  const serverMessage = [body?.error, body?.detail].filter(Boolean).join(' — ');

  if (res.status === 401) {
    throw new Error('AI features need sign-in on this server. Please log in and retry.');
  }
  if (res.status === 503) {
    throw new Error('FREEAI_API_KEY server par configured nahi hai (.env me daalein).');
  }
  if (res.status === 429) {
    throw new Error('Bahut saare requests ho gaye — thodi der baad try karein.');
  }
  if (res.status === 504) {
    throw new Error(serverMessage || `${label}: free.ai ne time limit ke andar jawab nahi diya.`);
  }
  throw new Error(serverMessage || `${label} failed (${res.status})`);
}

/** One same-origin call to a free.ai proxy, with a client-side deadline. */
async function callProxy(path: string, body: unknown, label: string): Promise<Response> {
  let res: Response;
  try {
    res = await fetch(path, {
      method: 'POST',
      headers: await authJsonHeaders(),
      body: JSON.stringify(body),
      signal: deadlineSignal(),
    });
  } catch (err) {
    throw describeNetworkError(err);
  }
  await assertOk(res, label);
  return res;
}

/** Text-to-speech: returns an audio Blob you can play with an <audio> element. */
export async function freeaiTts(text: string, opts?: { voice?: string; model?: string }): Promise<Blob> {
  const res = await callProxy('/api/freeai/tts', { text, voice: opts?.voice, model: opts?.model }, 'TTS');
  return res.blob();
}

/** Generate an image (free: sdxl; premium models need paid tokens). */
export async function freeaiImage(prompt: string, model = 'sdxl'): Promise<FreeaiImageResult> {
  const res = await callProxy('/api/freeai/image', { prompt, model }, 'Image');
  return res.json();
}

/** Translate text to a target language code (e.g. 'es', 'hi'). */
export async function freeaiTranslate(text: string, target = 'en'): Promise<FreeaiTranslateResult> {
  const res = await callProxy('/api/freeai/translate', { text, target }, 'Translate');
  return res.json();
}

/**
 * Legacy one-shot free AI helper (kept for compatibility with older imports).
 *
 * It used to swallow every failure into "service is currently unavailable",
 * which hid the actual cause — the same mistake the TTS button made. It now
 * throws the real message and lets the caller show it.
 *
 * @deprecated Prefer freeaiTranslate() / freeaiImage() / freeaiTts().
 */
export const freeAI = async (prompt: string): Promise<FreeAIResponse> => {
  const res = await callProxy('/api/freeai/translate', { text: prompt, target: 'en' }, 'Translate');
  const data = (await res.json()) as FreeaiTranslateResult;
  return { response: String(data?.translated || data?.translation || data?.text || ''), success: true };
};

export default freeAI;
