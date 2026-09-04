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

import { UserRole, ExamType, TestAttempt, UserProfile, SyllabusChapter, SubjectName, AIChatMessage } from '../types';

export type { ChatImagePayload } from '../types';

export interface ProgressReportResponse {
  reportTitle: string;
  generatedDate: string;
  executiveSummary: string;
  attendanceAndEffort: string;
  keyStrengths: string[];
  areasNeedingSupport: string[];
  parentActionableAdvice: string;
  institutionRating: string;
}

export interface QuestionExplanationResponse {
  conceptTitle: string;
  intuition: string;
  stepByStepSolution: string[];
  shortcutTrick: string;
  commonPitfall: string;
}

export interface WeaknessAnalysis {
  weakTopics: string[];
  strengths: string[];
  recommendation: string;
  speedInsight: string;
  suggestedRevisionQueue: string[];
}

const JSON_HEADERS = { 'Content-Type': 'application/json' };

async function postJson<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(path, {
    method: 'POST',
    headers: JSON_HEADERS,
    body: JSON.stringify(body),
  });

  let data: unknown = null;
  try {
    data = await res.json();
  } catch {
    /* non-JSON error body */
  }

  if (!res.ok) {
    const message = (data as { message?: string } | null)?.message || (data as { error?: string } | null)?.error;
    throw new Error(message || `AI request failed (${res.status})`);
  }

  return data as T;
}

/**
 * Send a multi-turn conversation to the server-side AI and return the reply text.
 *
 * @param messages   full conversation history (last entry = current user prompt)
 * @param role       signed-in user's role (drives the persona/prompt on the server)
 * @param exam       the user's target exam (context)
 * @param userId     best-effort user id for per-user token capping
 * @param image      optional image payload for vision questions
 * @param roleContext optional persona context (childName, batchName, accuracy, weakTopics, …)
 */
export async function sendAIChatMessage(
  messages: AIChatMessage[],
  role: UserRole,
  exam: ExamType,
  userId: string,
  image?: { data: string; mimeType: string; previewUrl?: string; fileName?: string } | null,
  roleContext?: Record<string, unknown>
): Promise<string> {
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

  const data = await postJson<{ reply?: string; error?: string }>('/api/ai/chat', body);
  if (!data || typeof data.reply !== 'string' || !data.reply) {
    throw new Error(data?.error || 'AI returned no reply.');
  }
  return data.reply;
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
  correctOptionIndex: number,
  subject: SubjectName,
  chapter: string
): Promise<QuestionExplanationResponse> {
  const data = await postJson<QuestionExplanationResponse>('/api/ai/explain-question', {
    questionText,
    options: Array.isArray(options) ? options : [],
    correctOption: correctOptionIndex,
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
