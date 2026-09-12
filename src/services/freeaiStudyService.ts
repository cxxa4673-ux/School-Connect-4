/**
 * @dev-text-gated-downstream
 * Network/upstream failure ka raw reason (`fetch failed`, timeout, provider ka apna
 * wording) — ye DEPLOYER ke liye useful hai, visitor ke liye nahi.
 *
 * Contract: is file ka har thrown message UI tak SIRF sanitizer se pahunchta hai.
 * `runStudyTool()` ka ek hi caller hai — src/components/ai/AIStudyTools.tsx:612 —
 * aur uska catch `forViewer(raw, userFacingMessage(raw, AI_UNAVAILABLE))` lagata
 * hai, isliye dev panel ko poora cause milta hai aur student ko saaf line.
 * StudyContext ke flashcard/mindmap paths bhi `forViewer()` se guzarte hain.
 * Yahan detail rakhna theek hai; use bina sanitizer ke render karna nahi —
 * src/lib/__tests__/devTextHidden.test.tsx aur rawErrorRender.test.tsx pakad lenge.
 */
// Client wrapper for the server's AI Study Tools endpoint (POST /api/freeai/study).
// The free.ai key never reaches the browser — this only calls a same-origin route.

import { authorizedFetch } from './serverAuth';
import type { StudyLanguageId, StudyToolId } from '../lib/studyTools';
import { AI_UNAVAILABLE, forViewer } from '../lib/userFacingError';

export interface StudyQuizQuestion {
  question: string;
  options: string[];
  answerIndex: number;
  explanation?: string;
}

export interface StudyFlashcard {
  front: string;
  back: string;
  formula?: string;
  difficulty?: 'High Yield' | 'Frequently Asked' | 'Tricky Concept';
}

export interface StudyResult {
  task: StudyToolId;
  kind: 'text' | 'quiz' | 'flashcards';
  subject: string;
  level: string;
  model: string;
  provider: 'freeai';
  text?: string;
  questions?: StudyQuizQuestion[];
  flashcards?: StudyFlashcard[];
}

export interface StudyToolInput {
  task: StudyToolId;
  subject?: string;
  level?: string;
  topic: string;
  language?: StudyLanguageId;
  count?: number;
}

/** Turn an HTTP failure into something a student can act on. */
function messageFor(status: number, payload: unknown): string {
  const serverMessage = (payload as { error?: string; message?: string } | null)?.error;
  if (status === 503) {
    return forViewer(
      'AI Study Tools is band hai: FREEAI_API_KEY server par set nahi hai (.env me daal kar server restart karein).',
      AI_UNAVAILABLE
    );
  }
  if (status === 429) {
    return 'Bahut saare requests ho gaye — thodi der baad try karein.';
  }
  if (status === 401) {
    // NOT just "not signed in": the app session can exist while the Supabase
    // session it needs is missing/expired (e.g. a login whose Google/OTP →
    // Supabase exchange failed silently). authorizedFetch() already retried
    // once with a fresh token — reaching here means re-login is genuinely
    // required, so say that instead of a wall of confusion.
    return 'AI features ke liye valid sign-in zaroori hai. Aap app me ho, par session AI tak nahi pahuncha — logout karke dobara sign-in karein (Google ya email/phone OTP se).';
  }
  if (status === 400) {
    return serverMessage || 'Request galat bheji gayi hai. Topic likh kar dobara try karein.';
  }
  if (status === 504) {
    return serverMessage || 'free.ai ne time limit ke andar jawab nahi diya. Thoda chhota topic likh kar dobara try karein.';
  }
  return serverMessage || 'free.ai se jawab nahi mila. Thodi der baad try karein.';
}

/**
 * The server bounds each upstream call at 45s and may retry once, so a slow
 * answer can legitimately take ~90s. Past that the student is staring at a
 * spinner that will never stop, so the browser gives up and says so.
 */
const STUDY_TIMEOUT_MS = 120_000;

/** Run one study tool. Throws an Error whose `message` is safe to show in the UI. */
export async function runStudyTool(
  input: StudyToolInput,
  opts?: { signal?: AbortSignal }
): Promise<StudyResult> {
  const callerSignal = opts?.signal;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), STUDY_TIMEOUT_MS);
  const relayAbort = () => controller.abort();
  callerSignal?.addEventListener('abort', relayAbort);

  let res: Response;
  try {
    res = await authorizedFetch('/api/freeai/study', {
      method: 'POST',
      signal: controller.signal,
      body: JSON.stringify({
        task: input.task,
        subject: input.subject || '',
        level: input.level || '',
        topic: input.topic.slice(0, 1200),
        language: input.language || 'hinglish',
        count: input.count ?? 5,
      }),
    });
  } catch (err) {
    const aborted = (err as Error)?.name === 'AbortError';
    if (aborted && callerSignal?.aborted) {
      // The student cancelled (component unmount / new request) — stay quiet.
      const cancelled = new Error('cancelled');
      cancelled.name = 'AbortError';
      throw cancelled;
    }
    if (aborted) {
      throw new Error(
        `Server ne ${Math.round(STUDY_TIMEOUT_MS / 1000)} second me jawab nahi diya. Thoda chhota topic likh kar dobara try karein.`
      );
    }
    // Keep the underlying text: "fetch failed" on its own explains nothing.
    const reason = String((err as Error)?.message || err);
    throw new Error(
      `Server se connect nahi ho pa raha${reason ? ` (${reason})` : ''}. Internet check karke dobara try karein.`
    );
  } finally {
    clearTimeout(timer);
    callerSignal?.removeEventListener('abort', relayAbort);
  }

  const data = (await res.json().catch(() => null)) as StudyResult | { error?: string } | null;
  if (!res.ok) {
    throw new Error(messageFor(res.status, data));
  }
  return data as StudyResult;
}

export default runStudyTool;
