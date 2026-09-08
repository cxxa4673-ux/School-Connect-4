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

function assertOk(res: Response, label: string): void {
  if (!res.ok) {
    if (res.status === 401) {
      throw new Error('AI features need sign-in on this server. Please log in and retry.');
    }
    if (res.status === 503) {
      throw new Error('FREEAI_API_KEY server par configured nahi hai (.env me daalein).');
    }
    throw new Error(`${label} failed (${res.status})`);
  }
}

/** Text-to-speech: returns an audio Blob you can play with an <audio> element. */
export async function freeaiTts(text: string, opts?: { voice?: string; model?: string }): Promise<Blob> {
  const res = await fetch('/api/freeai/tts', {
    method: 'POST',
    headers: await authJsonHeaders(),
    body: JSON.stringify({ text, voice: opts?.voice, model: opts?.model }),
  });
  assertOk(res, 'TTS');
  return res.blob();
}

/** Generate an image (free: sdxl; premium models need paid tokens). */
export async function freeaiImage(prompt: string, model = 'sdxl'): Promise<FreeaiImageResult> {
  const res = await fetch('/api/freeai/image', {
    method: 'POST',
    headers: await authJsonHeaders(),
    body: JSON.stringify({ prompt, model }),
  });
  assertOk(res, 'Image');
  return res.json();
}

/** Translate text to a target language code (e.g. 'es', 'hi'). */
export async function freeaiTranslate(text: string, target = 'en'): Promise<FreeaiTranslateResult> {
  const res = await fetch('/api/freeai/translate', {
    method: 'POST',
    headers: await authJsonHeaders(),
    body: JSON.stringify({ text, target }),
  });
  assertOk(res, 'Translate');
  return res.json();
}

/** Legacy one-shot free AI helper (kept for compatibility with older imports). */
export const freeAI = async (prompt: string): Promise<FreeAIResponse> => {
  try {
    const res = await fetch('/api/freeai/translate', {
      method: 'POST',
      headers: await authJsonHeaders(),
      body: JSON.stringify({ text: prompt, target: 'en' }),
    });
    const data = await res.json();
    return { response: String(data?.translated || data?.translation || data?.text || ''), success: res.ok };
  } catch {
    return { response: 'Free AI service is currently unavailable. Please try again later.', success: false };
  }
};

export default freeAI;
