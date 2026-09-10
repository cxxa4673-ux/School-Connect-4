// Client wrapper for the server's AI Study Tools endpoint (POST /api/freeai/study).
// The free.ai key never reaches the browser — this only calls a same-origin route.

import { authJsonHeaders } from './serverAuth';
import type { StudyLanguageId, StudyToolId } from '../lib/studyTools';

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
    return 'AI Study Tools is band hai: FREEAI_API_KEY server par set nahi hai (.env me daal kar server restart karein).';
  }
  if (status === 429) {
    return 'Bahut saare requests ho gaye — thodi der baad try karein.';
  }
  if (status === 401) {
    return 'AI features ke liye sign-in zaroori hai. Please log in and retry.';
  }
  if (status === 400) {
    return serverMessage || 'Request galat bheji gayi hai. Topic likh kar dobara try karein.';
  }
  return serverMessage || 'free.ai se jawab nahi mila. Thodi der baad try karein.';
}

/** Run one study tool. Throws an Error whose `message` is safe to show in the UI. */
export async function runStudyTool(input: StudyToolInput): Promise<StudyResult> {
  let res: Response;
  try {
    res = await fetch('/api/freeai/study', {
      method: 'POST',
      headers: await authJsonHeaders(),
      body: JSON.stringify({
        task: input.task,
        subject: input.subject || '',
        level: input.level || '',
        topic: input.topic.slice(0, 1200),
        language: input.language || 'hinglish',
        count: input.count ?? 5,
      }),
    });
  } catch {
    throw new Error('Server se connect nahi ho pa raha. Internet check karke dobara try karein.');
  }

  const data = (await res.json().catch(() => null)) as StudyResult | { error?: string } | null;
  if (!res.ok) {
    throw new Error(messageFor(res.status, data));
  }
  return data as StudyResult;
}

export default runStudyTool;
