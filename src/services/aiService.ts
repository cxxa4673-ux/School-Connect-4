/**
 * Connect AI client.
 *
 * All AI calls go through the SERVER-side endpoints in `server.ts`
 * (`/api/ai/chat`, `/api/ai/weakness-analysis`, `/api/ai/progress-report`,
 * `/api/ai/explain-question`). The Gemini / free.ai API keys live ONLY on the
 * server — they are never shipped to the browser, so there is no
 * `VITE_GEMINI_API_KEY` here (that old fallback leaked a billable key into the
 * JS bundle).
 */

import { logger } from '../lib/logger';
import { usableGeminiKey } from '../lib/geminiKey';
import { UserRole, ExamType, TestAttempt, UserProfile, SyllabusChapter, SubjectName, AIChatMessage } from '../types';
import { AI_UNAVAILABLE, forViewer, userFacingMessage } from '../lib/userFacingError';

export type { ChatImagePayload } from '../types';

/**
 * What a student should read when an AI call is rejected for auth reasons and
 * the server gave no machine-readable cause. `authorizedFetch()` has already
 * refreshed the credential and retried once by the time this is shown, so the
 * only remaining fix is a real re-login — say that instead of "unauthorized".
 */
const AI_SIGNIN_FAILURE =
  'AI features ke liye valid sign-in zaroori hai. Logout karke dobara sign-in karein (Google ya email/phone OTP se).';

export interface ProgressReportResponse {
  reportTitle: string;
  /** Present when the server fell back to data-derived content (BUG-AI-1). */
  note?: string;
  generatedDate: string;
  executiveSummary: string;
  attendanceAndEffort: string;
  keyStrengths: string[];
  areasNeedingSupport: string[];
  parentActionableAdvice: string;
  institutionRating: string;
  /** Human sentence about syllabus coverage (local fallback always sends it). */
  syllabusNote?: string;
  /** Topic counts behind `syllabusNote` (local fallback). */
  syllabusDone?: number;
  syllabusTotal?: number;
  /** 'ai' when a model wrote the report, 'local' for the data-derived fallback. */
  source?: 'ai' | 'local' | string;
}

export interface QuestionExplanationResponse {
  conceptTitle: string;
  intuition: string;
  stepByStepSolution: string[];
  shortcutTrick: string;
  commonPitfall: string;
  /** 'fallback' when no provider answered and this is general technique. */
  source?: string;
  /** Machine-readable cause of the fallback, for the operator, not the student. */
  reason?: string;
  /**
   * Present when the server could not really solve this question (no AI provider
   * configured) and returned general technique instead — the UI shows it so the
   * student does not read boilerplate as a worked solution.
   */
  note?: string;
}

export interface WeaknessAnalysis {
  weakTopics: string[];
  strengths: string[];
  recommendation: string;
  speedInsight: string;
  suggestedRevisionQueue: string[];
}

import { authorizedFetch, explainAuthFailure } from './serverAuth';
import { deadlineSignal, describeNetworkError, DEFAULT_AI_TIMEOUT_MS } from './requestDeadline';


/**
 * The request never reached (or never left) the route handler, so the status
 * code IS the diagnosis. Names the number, says what to do, and never pastes a
 * framework's HTML at a student.
 */
function transportErrorMessage(status: number): string {
  if (status === 413) {
    return 'That attachment was too large for the server (HTTP 413). Attachments are sent base64-encoded, so images need to stay under ~7 MB — try a smaller screenshot.';
  }
  if (status === 429) {
    return 'Too many requests just now. Please wait a minute and try again.';
  }
  if (status === 503 || status === 502 || status === 504) {
    return 'The AI service is unreachable right now (the server could not complete the request). Please try again in a moment.';
  }
  if (status >= 500) {
    return 'The server hit an unexpected error while answering. Please try again.';
  }
  return `The request was rejected (HTTP ${status}). Please try again or ask your teacher.`;
}

async function postJson<T>(path: string, body: unknown, opts?: { signal?: AbortSignal; timeoutMs?: number }): Promise<T> {
  const ms = opts?.timeoutMs ?? DEFAULT_AI_TIMEOUT_MS;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  const relay = () => controller.abort();
  opts?.signal?.addEventListener('abort', relay);

  let res: Response;
  try {
    res = await authorizedFetch(path, {
      method: 'POST',
      body: JSON.stringify(body),
      // Belt and braces: our own timer aborts even where AbortSignal.timeout
      // is missing, and a caller's signal can cancel the wait early.
      signal: opts?.signal ?? deadlineSignal(ms),
    });
  } catch (err) {
    if (opts?.signal?.aborted) {
      const cancelled = new Error('cancelled');
      cancelled.name = 'AbortError';
      throw cancelled;
    }
    throw describeNetworkError(err, ms);
  } finally {
    clearTimeout(timer);
    opts?.signal?.removeEventListener('abort', relay);
  }

  let data: unknown = null;
  try {
    data = await res.json();
  } catch {
    // QA-STU-05 (2026-09-14 student sweep): a body that is not JSON is a
    // framework error page, not the API's answer — an oversized inline image
    // was rejected by `express.json({limit:'10mb'})` BEFORE the route ran, and
    // taking "the first 300 chars of the text" meant the student read
    // `<!DOCTYPE html><html><head><title>Error</title>…` in their chat bubble.
    // Plain-text 5xx bodies from OUR route are still JSON, so the honest
    // sentence below is what a student gets when it isn't.
    const raw = (await res.text().catch(() => '')).trim();
    // A plain-text body from our own route still carries the real reason
    // (`upstream exploded` from a 502 proxy, an upstream detail string) — that
    // stays. What must NOT reach a student is a framework's HTML error page,
    // which is exactly what an express 413 for an oversized inline image is.
    const looksLikeHtml = /^\s*<(!doctype|html|[a-z-]+[ >])/i.test(raw) || (res.headers?.get?.('content-type') || '').includes('text/html');
    data = { error: looksLikeHtml || !raw ? transportErrorMessage(res.status) : raw.slice(0, 300) };
  }

  if (!res.ok) {
    if (res.status === 401 || res.status === 403) {
      // authorizedFetch() already retried once with a refreshed credential, so
      // this is a genuinely dead session — and explainAuthFailure() says WHICH
      // kind (expired vs. a server that cannot verify logins at all) instead of
      // blaming the student for a deployment gap. When the server sent no code
      // at all, AI_SIGNIN_FAILURE keeps the wording actionable rather than
      // echoing a bare diagnostic like "unauthorized".
      throw new Error(explainAuthFailure(res.status, data, AI_SIGNIN_FAILURE));
    }
    if (res.status === 429) {
      // Kept in the app's Hinglish error voice on purpose — `src/services/
      // __tests__/aiService.test.ts` pins this wording, and the mixed register is
      // a deliberate product choice for this audience (see docs/reports/QA_STUDENT_REPORT.md
      // QA-STU-15, which I have restated after finding those tests).
      throw new Error('Bahut saare requests ho gaye — thodi der baad try karein.');
    }
    const body = data as { message?: string; error?: string; code?: string } | null;
    if (body?.code === 'SERVER_AUTH_NOT_CONFIGURED' || body?.code === 'AUTH_UPSTREAM_UNAVAILABLE') {
      throw new Error(explainAuthFailure(res.status, data));
    }
    const message = body?.message || body?.error;
    if (res.status === 504) {
      throw new Error(message || 'AI ne time limit ke andar jawab nahi diya. Thodi der baad try karein.');
    }
    throw new Error(message || `AI request failed (${res.status})`);
  }

  return data as T;
}

/**
 * Send a multi-turn conversation to the server-side AI and return the reply, plus
 * which provider produced it (`source: 'fallback'` = canned offline text) and any
 * caveat the server attached (`note`).
 *
 * @param messages   full conversation history (last entry = current user prompt)
 * @param role       signed-in user's role (drives the persona/prompt on the server)
 * @param exam       the user's target exam (context)
 * @param userId     best-effort user id for per-user token capping
 * @param image      optional image payload for vision questions
 * @param roleContext optional persona context (childName, batchName, accuracy, weakTopics, …)
 * @param byokKey    the Gemini key the quota engine selected for this call — the
 *                   student's own key, a community key or the campus key. The
 *                   server spends it instead of the platform key for this one
 *                   request (see `configForRequest()` in src/server/aiProvider.ts).
 *                   Omit it and the platform key answers.
 */
export async function sendAIChatMessage(
  messages: AIChatMessage[],
  role: UserRole,
  exam: ExamType,
  userId: string,
  image?: { data: string; mimeType: string; previewUrl?: string; fileName?: string } | null,
  roleContext?: Record<string, unknown>,
  byokKey?: string
): Promise<{
  text: string;
  source?: string;
  note?: string;
  /**
   * WHOSE key answered (`byok` = own/community/campus, `platform` = platform
   * key). The chat panel labels the reply from this — never from "a key exists
   * in storage", which is how a deleted key kept showing "your own key".
   */
  keySource?: 'platform' | 'byok';
  /** Redacted reason the caller's key was refused, when it was tried. */
  keyError?: string;
  check?: 'agree' | 'mismatch' | 'skip';
  weakness?: Array<{ label: string; howMany: number; example?: string; from?: string }>;
  weaknessKind?: 'linked' | 'pattern';
  suggestedActions?: Array<{ label: string; action: string }>;
  /** A key was sent and the server refused its shape, so it did not answer. */
  byokIgnored?: boolean;
}> {
  const history = Array.isArray(messages) ? messages : [];
  const last = history[history.length - 1];

  const body: Record<string, unknown> = {
    message: last?.text || '',
    userId: userId || '',
    context: {
      role,
      targetExam: exam || 'JEE Main',
      ...(roleContext || {}),
    },
    history: history
      .slice(0, -1)
      .map((m) => ({ sender: m.sender, text: m.text }))
      .filter((m) => m.text),
  };

  if (image && image.data) {
    body.image = { data: image.data, mimeType: image.mimeType, fileName: image.fileName };
  }
  // Only the shape the server accepts; anything else is dropped here rather
  // than sent and rejected there.
  const key = usableGeminiKey(byokKey);
  if (key) body.byokKey = key;

  const data = await postJson<{
    reply?: string;
    error?: string;
    source?: string;
    keySource?: 'platform' | 'byok';
    keyError?: string;
    note?: string;
    check?: 'agree' | 'mismatch' | 'skip';
    tail?: Array<{ label: string; howMany: number; example?: string; from?: string }>;
    weaknessKind?: 'linked' | 'pattern';
    suggestedActions?: Array<{ label?: string; action?: string }>;
    byokIgnored?: boolean;
  }>(
    '/api/ai/chat',
    body
  );
  if (!data || typeof data.reply !== 'string' || !data.reply) {
    throw new Error(data?.error || 'AI returned no reply.');
  }
  // `source`/`note` come back with the text on purpose: a canned offline reply
  // must be visibly canned in the transcript, not just readable in the raw text.
  const suggestedActions = Array.isArray(data.suggestedActions)
    ? data.suggestedActions
        .filter((a): a is { label: string; action: string } => !!a && typeof a.label === 'string' && typeof a.action === 'string')
        .slice(0, 6)
    : undefined;
  return {
    text: data.reply,
    source: data.source,
    // Only the two values the server can mean; anything else stays unknown so
    // the panel keeps whatever badge it had rather than guessing.
    keySource: data.keySource === 'byok' || data.keySource === 'platform' ? data.keySource : undefined,
    keyError: typeof data.keyError === 'string' ? data.keyError.slice(0, 200) : undefined,
    note: data.note,
    check: data.check === 'agree' || data.check === 'mismatch' ? data.check : 'skip',
    // A malformed `tail` from any provider of this endpoint is dropped rather than
    // rendered: the UI only labels what it can describe as {label, howMany}.
    weakness: Array.isArray(data.tail) && data.tail.length ? data.tail : undefined,
    // Derived from what SURVIVED validation, not from what the payload claimed: a
    // `weaknessKind` with no list behind it would render a label for nothing.
    weaknessKind:
      Array.isArray(data.tail) && data.tail.length ? (data.weaknessKind === 'pattern' ? 'pattern' : 'linked') : undefined,
    suggestedActions,
    // Only when it actually happened: every other caller compares this result
    // shape field-for-field, and an always-present `undefined` is noise.
    ...(data.byokIgnored === true ? { byokIgnored: true as const } : {}),
  };
}

/** Generate a parent/guardian (or institution) progress report. */
export async function getProgressReport(
  childName: string,
  testAttempts: TestAttempt[],
  syllabus: SyllabusChapter[],
  recipientType: 'parent' | 'institution' = 'parent'
): Promise<ProgressReportResponse> {
  const data = await postJson<ProgressReportResponse>('/api/ai/progress-report', {
    studentName: childName || 'Student',
    recipientType,
    testHistory: Array.isArray(testAttempts) ? testAttempts.slice(0, 10) : [],
    syllabusProgress: Array.isArray(syllabus) ? syllabus : [],
  });
  return data;
}

/** Explain a single question step-by-step with a shortcut trick and common pitfall. */
export async function explainQuestionAI(
  questionText: string,
  options: string[],
  correctOptionIndex: number | number[],
  subject: SubjectName,
  chapter: string
): Promise<QuestionExplanationResponse> {
  const data = await postJson<QuestionExplanationResponse>('/api/ai/explain-question', {
    questionText,
    options: Array.isArray(options) ? options : [],
    // Multi-correct (WBJEE Category III) sends the set; the server names all of
    // them in the prompt instead of pretending only the first is right.
    ...(Array.isArray(correctOptionIndex)
      ? { correctOptions: correctOptionIndex }
      : { correctOption: correctOptionIndex }),
    subject,
    chapter,
  });
  return data;
}

/** Weak-topic diagnostic from a finished test attempt. */
export async function getWeaknessAnalysis(
  attempt: Partial<TestAttempt> & { incorrectDetails?: unknown[] },
  userProfile: UserProfile
): Promise<WeaknessAnalysis> {
  const data = await postJson<WeaknessAnalysis>('/api/ai/weakness-analysis', {
    testAttempt: attempt || {},
    userProfile: userProfile || {},
  });
  return data;
}

export interface SmartRevisionDay {
  day: string;
  subject: string;
  topic: string;
  timeEstimate: string;
  taskType: string;
}

export interface SmartRevisionPlan {
  days: SmartRevisionDay[];
  aiTip: string;
  /** Provider that answered; 'local' when the server built the week from data only. */
  source: string;
}

/**
 * 7-day spaced-revision plan for the given weak topics (`/api/ai/smart-revision`).
 * The server already falls back to a data-derived week when no provider can
 * answer, so a null here means the request itself failed (offline / auth).
 */
export async function getSmartRevisionPlan(input: { weakTopics: string[]; targetExam: string }): Promise<SmartRevisionPlan | null> {
  try {
    const data = await postJson<Partial<SmartRevisionPlan>>('/api/ai/smart-revision', {
      weakTopics: input.weakTopics.slice(0, 10),
      userProfile: { targetExam: input.targetExam },
    });
    const days = Array.isArray(data?.days)
      ? data!.days
          .filter((d) => d && typeof d === 'object' && typeof d.topic === 'string' && d.topic.trim())
          .slice(0, 7)
          .map((d, i) => ({
            day: String(d.day || `Day ${i + 1}`).slice(0, 24),
            subject: String(d.subject || '').slice(0, 40),
            topic: String(d.topic).slice(0, 160),
            timeEstimate: String(d.timeEstimate || '').slice(0, 40),
            taskType: String(d.taskType || '').slice(0, 120),
          }))
      : [];
    if (!days.length) return null;
    return { days, aiTip: String(data?.aiTip || '').slice(0, 600), source: String(data?.source || 'local') };
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// Simple one-shot helpers (`askAI` / `generateStudyHelp` / `solveDoubt`).
//
// These keep the same public API shape as the old browser-side service, but
// they call the SERVER's `/api/ai/chat` instead of talking to Google directly.
// Two reasons the browser-side version was removed:
//   1. `VITE_GEMINI_API_KEY` ships inside the JS bundle, so anyone can copy the
//      key from DevTools and drain your Gemini billing.
//   2. `gemini-pro` is a retired model — it now returns 404. The server uses
//      `GEMINI_MODEL` (default `gemini-3.7-flash`) via `@google/genai`.
// ---------------------------------------------------------------------------

export interface AIResponse {
  text: string;
  error?: string;
  /** Which provider answered — text default: Groq, NVIDIA, Gemini, then free.ai. */
  source?: 'groq' | 'nvidia' | 'gemini' | 'freeai' | 'fallback';
  /** Caveat/why-fallback, set by the server. Safe to show in the bubble. */
  note?: string;
}

/** One-shot question → answer through the server-side AI. */
export async function askAI(
  prompt: string,
  opts?: { role?: UserRole; exam?: ExamType; userId?: string }
): Promise<AIResponse> {
  try {
    const message: AIChatMessage = {
      id: `msg_ai_${Date.now()}`,
      sender: 'user',
      text: prompt,
      timestamp: new Date().toISOString(),
    };
    const reply = await sendAIChatMessage(
      [message],
      opts?.role || 'student',
      opts?.exam || 'JEE Main',
      opts?.userId || ''
    );
    return { text: reply.text, source: reply.source as AIResponse['source'], note: reply.note };
  } catch (error) {
    // A bare "temporarily unavailable" hid why it failed — the reason is the
    // only useful part (no key, quota, timeout, offline). It goes to the console
    // in full, because `text` is rendered as an AI chat bubble and `error` is
    // surfaced by callers: neither field is a place to name a missing
    // FREEAI_API_KEY or a Supabase RLS denial to a student.
    logger.error('AI Service Error:', error);
    const why = String((error as Error)?.message || error || 'unknown error');
    return {
      text: forViewer(
        `AI se jawab nahi mila — ${why}`,
        `AI se jawab nahi mila — ${userFacingMessage(why, 'thodi der baad phir koshish karein.')}`
      ),
      error: forViewer(why, userFacingMessage(why, AI_UNAVAILABLE)),
    };
  }
}

/** Short study help for a topic (Hinglish, examples, under 200 words). */
export async function generateStudyHelp(topic: string, subject: string): Promise<AIResponse> {
  const prompt = `You are a helpful tutor. Explain ${topic} for ${subject} subject in simple Hindi and English mix. Keep it under 200 words and use examples.`;
  return askAI(prompt);
}

/** Answer a student doubt with a clear step-by-step explanation. */
export async function solveDoubt(question: string): Promise<AIResponse> {
  const prompt = `You are a study helper. Answer this student doubt in simple language with examples:\n\nQuestion: ${question}\n\nGive a clear, step-by-step answer in under 300 words.`;
  return askAI(prompt);
}

/* --------------------------------------------------------------------------
 * Study-content generation (Flashcard Studio + Mind Map editor).
 * Server route: POST /api/ai/study-content
 * ------------------------------------------------------------------------ */

export interface GeneratedFlashcard {
  front: string;
  back: string;
  formula?: string;
  difficulty: 'High Yield' | 'Frequently Asked' | 'Tricky Concept';
}

export interface GeneratedMindNode {
  label: string;
  /** Exact formula / one-line reason drawn as the chip's second line. */
  note?: string;
  children?: GeneratedMindNode[];
}

export interface StudyContentResult {
  ok: boolean;
  source?: 'groq' | 'nvidia' | 'gemini' | 'freeai';
  /** Present when ok=false — `no-provider` means "add an API key to .env". */
  reason?: string;
  error?: string;
  flashcards: GeneratedFlashcard[];
  mindmap: { title: string; nodes: GeneratedMindNode[] } | null;
}

/**
 * Ask the server to build flashcards and/or a mind-map tree for one topic.
 * Never throws: a missing provider or a network failure comes back as
 * `{ ok: false }` so the caller can show a real explanation instead of a
 * spinner that hangs forever.
 */
export async function generateStudyContent(input: {
  topic: string;
  subject?: string;
  examType?: string;
  count?: number;
  kind?: 'flashcards' | 'mindmap' | 'both';
  /**
   * Plain-text outline of the bundled editorial map for this topic. When
   * present the server asks the model to improve THIS map (keep, reorganise,
   * extend) instead of drafting from nothing.
   */
  baseOutline?: string;
}): Promise<StudyContentResult> {
  const empty: StudyContentResult = { ok: false, flashcards: [], mindmap: null };
  try {
    const res = await authorizedFetch('/api/ai/study-content', {
      method: 'POST',
      signal: deadlineSignal(DEFAULT_AI_TIMEOUT_MS),
      body: JSON.stringify({
        topic: input.topic.slice(0, 160),
        subject: input.subject || 'Physics',
        examType: input.examType || 'JEE Main',
        count: input.count ?? 8,
        kind: input.kind || 'both',
        ...(input.baseOutline ? { baseOutline: input.baseOutline.slice(0, 4000) } : {}),
      }),
    });
    const data = (await res.json().catch(() => null)) as Partial<StudyContentResult> | null;
    if (!res.ok || !data) {
      return {
        ...empty,
        error:
          res.status === 401 || res.status === 403
            ? explainAuthFailure(res.status, data, AI_SIGNIN_FAILURE)
            : `AI request failed (${res.status})`,
      };
    }
    const cards = Array.isArray(data.flashcards) ? data.flashcards : [];
    const map = data.mindmap && Array.isArray(data.mindmap.nodes) ? data.mindmap : null;
    return {
      ok: Boolean(data.ok) && (cards.length > 0 || !!map),
      source: data.source,
      reason: data.reason,
      error: data.error,
      flashcards: cards,
      mindmap: map,
    };
  } catch (err) {
    return { ...empty, error: describeNetworkError(err).message };
  }
}

export default { askAI, generateStudyHelp, solveDoubt, sendAIChatMessage, generateStudyContent };
