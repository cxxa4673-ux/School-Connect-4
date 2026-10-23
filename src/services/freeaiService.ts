// Client-side wrappers for the server's free.ai proxies (/api/freeai/*).
// The API key never reaches the browser; these only call same-origin endpoints.

import { authorizedFetch, explainAuthFailure } from './serverAuth';
import { deadlineSignal, describeNetworkError, DEFAULT_AI_TIMEOUT_MS } from './requestDeadline';
import { AI_UNAVAILABLE, forViewer, userFacingMessage } from '../lib/userFacingError';

/**
 * Shown when a free.ai proxy call is rejected for auth reasons and the server
 * sent no machine-readable cause. `authorizedFetch()` already refreshed and
 * retried once, so the only fix left is a real re-login.
 */
const AI_SIGNIN_FAILURE =
  'AI features ke liye valid sign-in zaroori hai. Logout karke dobara sign-in karein (Google ya email/phone OTP se).';

/**
 * Turn a failed proxy call into a message worth showing.
 *
 * The server now sends back `detail` (the upstream free.ai error) alongside its
 * own `error` text; showing only "failed (502)" told the student nothing and
 * sent them looking for a bug that was really an account/quota problem upstream.
 */
async function assertOk(res: Response, label: string): Promise<void> {
  if (res.ok) return;

  // `message` / `code` are read by explainAuthFailure() below to name the exact
  // auth cause; `error` / `detail` are the human-facing text.
  const body = (await res.json().catch(() => null)) as {
    error?: string;
    detail?: string;
    message?: string;
    code?: string;
  } | null;
  // `detail` is the upstream free.ai error verbatim (up to 300 chars) and `error`
  // is the server's own wording — together they can name an account, a quota or a
  // model the student cannot act on. Every caller throws this string straight
  // into a rendered alert, so gate it HERE at the choke point instead of relying
  // on each of the five call sites remembering to sanitize.
  const rawMessage = [body?.error, body?.detail].filter(Boolean).join(' — ');
  const serverMessage = rawMessage
    ? forViewer(rawMessage, userFacingMessage(rawMessage, AI_UNAVAILABLE))
    : '';

  if (res.status === 401 || res.status === 403 || body?.code === 'SERVER_AUTH_NOT_CONFIGURED') {
    // authorizedFetch() already retried once with a freshly refreshed credential.
    // explainAuthFailure() keeps the two causes apart: a dead session (re-login
    // fixes it) vs. a server that cannot verify logins at all (re-login cannot).
    // With no code from the server, AI_SIGNIN_FAILURE supplies the actionable
    // wording instead of the bare diagnostic the proxy returned.
    throw new Error(explainAuthFailure(res.status, body, AI_SIGNIN_FAILURE));
  }
  if (res.status === 503) {
    throw new Error(
      forViewer(
        'FREEAI_API_KEY server par configured nahi hai (.env me daalein).',
        AI_UNAVAILABLE
      )
    );
  }
  if (res.status === 429) {
    throw new Error('Bahut saare requests ho gaye — thodi der baad try karein.');
  }
  if (res.status === 504) {
    throw new Error(serverMessage || `${label}: free.ai ne time limit ke andar jawab nahi diya.`);
  }
  throw new Error(serverMessage || `${label} failed (${res.status})`);
}

/**
 * TTS ka apna (zyada) client-side deadline. Server par TTS ka upstream budget
 * text-length ke hisaab se scale hota hai aur default me 90 s tak ja sakta hai
 * (FREEAI_TTS_TIMEOUT_MS) — chat wala 60 s yahan clip banne se pehle abort kar
 * deta tha. 100 s: server ka 90 s ka jawab (audio ya 504) pehle pahunche, aur
 * 105 s ka server request-timeout isse upar rehta hai — client deadline
 * hamesha server middleware se chhoti honi chahiye, taaki stall par student
 * ko client ka actionable message dikhe, bare 503 nahi.
 */
const TTS_TIMEOUT_MS = 100_000;

/** One same-origin call to a free.ai proxy, with a client-side deadline. */
async function callProxy(
  path: string,
  body: unknown,
  label: string,
  timeoutMs: number = DEFAULT_AI_TIMEOUT_MS
): Promise<Response> {
  let res: Response;
  try {
    res = await authorizedFetch(path, {
      method: 'POST',
      body: JSON.stringify(body),
      signal: deadlineSignal(timeoutMs),
    });
  } catch (err) {
    throw describeNetworkError(err, timeoutMs);
  }
  await assertOk(res, label);
  return res;
}

/** Text-to-speech: returns an audio Blob you can play with an <audio> element. */
export async function freeaiTts(text: string, opts?: { voice?: string; model?: string }): Promise<Blob> {
  const res = await callProxy(
    '/api/freeai/tts',
    { text, voice: opts?.voice, model: opts?.model },
    'TTS',
    TTS_TIMEOUT_MS
  );
  return res.blob();
}

