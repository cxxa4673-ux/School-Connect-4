/**
 * Platform content API client — the Admin Console's engine room.
 *
 * Mirrors src/server/platformContent.ts: the platform authors questions,
 * tests and notes for EVERY student (independent candidates included), and
 * reads analytics to decide what to author next. Every call re-verifies the
 * platform-admin capability server-side; a 403 here means the env var does
 * not list this account, whatever the UI thinks.
 */

import { authorizedFetch, explainAuthFailure } from './serverAuth';
import { parseCsv } from '../lib/bulkUpload';
import { datedNeetPyqError } from '../lib/neetPyqQuestionFormat';

export interface PlatformQuestion {
  id: string;
  examType: string;
  subject: string;
  chapter: string;
  topic?: string;
  year?: number;
  shiftOrSet?: string;
  difficulty?: string;
  questionText: string;
  questionType: string;
  options: string[];
  correctOptionIndex: number;
  explanation?: string;
  authorId?: string;
  createdAt?: string;
}

export interface QuestionDraft {
  questionText: string;
  options: string[];
  correctOptionIndex: number;
  examType: string;
  subject: string;
  chapter: string;
  topic?: string;
  year?: number;
  /** Date-wise paper/sitting label, kept identical for all booklet codes of one sitting. */
  shiftOrSet?: string;
  difficulty?: string;
  explanation?: string;
}

export interface PlatformAnalytics {
  students: number;
  independentStudents: number;
  connectedStudents: number;
  teachers: number;
  institutes: number;
  attempts: number;
  attempts30: number;
  questions: number;
  officialItems: number;
  teacherItems: number;
  totalDownloads: number;
  attemptsByExam: Record<string, number>;
  userActivityBuckets: { zero: number; light: number; active: number; heavy: number };
  topTests: Array<{ id: string; title: string; attempts: number }>;
}

export interface ContentResult<T = undefined> {
  ok: boolean;
  message?: string;
  code?: string;
  data?: T;
}

async function send<T>(
  method: string,
  path: string,
  payload?: unknown,
  profile?: Record<string, unknown> | null
): Promise<ContentResult<T>> {
  let res: Response;
  try {
    res = await authorizedFetch(
      path,
      {
        method,
        headers: { 'Content-Type': 'application/json', accept: 'application/json' },
        body: payload === undefined ? undefined : JSON.stringify(payload),
      },
      { profile }
    );
  } catch {
    return { ok: false, code: 'NETWORK_ERROR', message: 'Server tak nahi pahunch paye. Connection check karein.' };
  }
  const body = (await res.json().catch(() => null)) as Record<string, unknown> | null;
  if (res.ok && body?.ok === true) return { ok: true, message: body.message as string | undefined, data: body as unknown as T };
  return {
    ok: false,
    code: (body?.code as string) || (res.status === 401 ? 'SESSION_EXPIRED' : res.status === 403 ? 'NOT_PLATFORM_ADMIN' : 'FAILED'),
    message:
      res.status === 401 || res.status === 403
        ? explainAuthFailure(res.status, body)
        : (body?.message as string) || (body?.error as string) || 'Kaam poora nahi hua. Retry karein.',
  };
}

/* ── Question bank ──────────────────────────────────────────────────────── */

export function listPlatformQuestions(
  opts: { exam?: string; subject?: string; paper?: string; limit?: number; offset?: number } = {},
  profile?: Record<string, unknown> | null
): Promise<ContentResult<{ total: number; questions: PlatformQuestion[] }>> {
  const params = new URLSearchParams();
  if (opts.exam) params.set('exam', opts.exam);
  if (opts.subject) params.set('subject', opts.subject);
  if (opts.paper) params.set('paper', opts.paper);
  params.set('limit', String(opts.limit ?? 100));
  params.set('offset', String(opts.offset ?? 0));
  return send('GET', `/api/platform-content/questions?${params.toString()}`, undefined, profile);
}

/** Single question ya poori bulk list — server har row dobara validate karta hai. */
export function uploadPlatformQuestions(
  items: QuestionDraft[] | QuestionDraft,
  profile?: Record<string, unknown> | null
): Promise<ContentResult<{ inserted: number; skipped: string[] }>> {
  const payload = Array.isArray(items) ? { items } : (items as unknown as Record<string, unknown>);
  return send('POST', '/api/platform-content/questions', payload, profile);
}

export function updatePlatformQuestion(
  id: string,
  patch: Partial<QuestionDraft>,
  profile?: Record<string, unknown> | null
): Promise<ContentResult> {
  return send('PUT', `/api/platform-content/questions/${encodeURIComponent(id)}`, patch, profile);
}

export function withdrawPlatformQuestion(
  id: string,
  profile?: Record<string, unknown> | null
): Promise<ContentResult> {
  return send('DELETE', `/api/platform-content/questions/${encodeURIComponent(id)}`, undefined, profile);
}

/* ── Official tests ─────────────────────────────────────────────────────── */

export function publishPlatformTest(
  meta: {
    title: string;
    targetExam: string;
    testType?: string;
    subject?: string;
    durationMinutes?: number;
    difficulty?: string;
    questionIds: string[];
  },
  profile?: Record<string, unknown> | null
): Promise<ContentResult<{ testId: string }>> {
  return send('POST', '/api/platform-content/tests', meta, profile);
}

/* ── Official notes / material ──────────────────────────────────────────── */

export function publishPlatformNotes(
  item: {
    title: string;
    contentType?: string;
    tag?: string;
    description?: string;
    url?: string;
    subject?: string;
    topics?: string[];
    sections?: Array<{ heading: string; body?: string; points?: string[] }>;
    price?: string;
  },
  profile?: Record<string, unknown> | null
): Promise<ContentResult> {
  return send('POST', '/api/platform-content/notes', item, profile);
}

/* ── Analytics ──────────────────────────────────────────────────────────── */

export function fetchPlatformAnalytics(
  profile?: Record<string, unknown> | null
): Promise<ContentResult<{ analytics: PlatformAnalytics }>> {
  return send('GET', '/api/platform-content/analytics', undefined, profile);
}

/* ── Test review option-distribution (ExamGoal style) ───────────────────── */

export interface OptionStats {
  attempts: number;
  distribution: Record<string, Record<string, number>>;
}

/** Aggregate "kaunsa option kitne % logon ne chuna" — koi user id nahi aata. */
export async function fetchOptionStats(
  testId: string,
  profile?: Record<string, unknown> | null
): Promise<ContentResult<OptionStats>> {
  let res: Response;
  try {
    res = await authorizedFetch(
      `/api/tests/${encodeURIComponent(testId)}/option-stats`,
      { headers: { accept: 'application/json' } },
      { profile }
    );
  } catch {
    return { ok: false, code: 'NETWORK_ERROR' };
  }
  const body = (await res.json().catch(() => null)) as
    | { ok?: boolean; attempts?: number; distribution?: Record<string, Record<string, number>> }
    | null;
  if (res.ok && body?.ok === true) {
    return { ok: true, data: { attempts: body.attempts || 0, distribution: body.distribution || {} } };
  }
  return { ok: false, code: 'FAILED' };
}

/* ── Purge fake / demo data (platform admin only) ─────────────────────── */

export function purgePlatformTables(
  tables: string[],
  profile?: Record<string, unknown> | null
): Promise<ContentResult<{ results: Record<string, { deleted: number; error?: string }> }>> {
  return send('POST', '/api/platform-admin/purge', { confirm: 'PURGE_ALL_FAKE', tables }, profile);
}

export function purgeQuestionBank(
  profile?: Record<string, unknown> | null
): Promise<ContentResult<{ deleted: number }>> {
  return send('DELETE', '/api/platform-content/questions?confirm=PURGE', undefined, profile);
}

/* ── Featured (directory pinning) ───────────────────────────────────────── */

export function toggleInstituteFeatured(
  institutionId: string,
  featured: boolean,
  profile?: Record<string, unknown> | null
): Promise<ContentResult> {
  return send('POST', '/api/platform-admin/listings/feature', { institutionId, featured }, profile);
}

/* ── Bulk import parsers (CSV / JSON paste) ─────────────────────────────── */

export interface ParsedImport {
  items: QuestionDraft[];
  errors: string[];
}

/**
 * CSV header (order-free, case-free):
 *   questionText,optionA,optionB,optionC,optionD,correctOption,examType,subject,chapter,topic,year,shiftOrSet,difficulty,explanation
 * correctOption: A/B/C/D (ya 1-based number). JSON: QuestionDraft[] shape.
 * shiftOrSet groups date-wise papers in the PYQ directory; metadata-only catalog rows are NOT questions.
 */
export function parseBulkImport(raw: string): ParsedImport {
  const errors: string[] = [];
  const text = raw.trim();
  if (!text) return { items: [], errors: ['Kuch paste nahi kiya.'] };

  // JSON first — an array of drafts, or {items:[…]}.
  if (text.startsWith('[') || text.startsWith('{')) {
    try {
      const parsed = JSON.parse(text) as unknown;
      const arr = Array.isArray(parsed) ? parsed : (parsed && typeof parsed === 'object' ? (parsed as { items?: unknown[] }).items : undefined);
      if (!Array.isArray(arr) || !arr.length) return { items: [], errors: ['JSON me questions ki array nahi mili.'] };
      const items: QuestionDraft[] = [];
      arr.forEach((it, i) => {
        const b = it && typeof it === 'object' ? it as Record<string, unknown> : {};
        const options = Array.isArray(b.options) ? (b.options as unknown[]).map((o) => o === null || o === undefined ? '' : String(o)) : [];
        const correct = b.correctOptionIndex;
        if (!String(b.questionText || '').trim()) { errors.push(`#${i + 1}: questionText khali`); return; }
        if (options.length < 2 || options.length > 5 || options.some((o) => !o.trim())) { errors.push(`#${i + 1}: 2–5 nonempty options chahiye`); return; }
        if (typeof correct !== 'number' || !Number.isInteger(correct) || correct < 0 || correct >= options.length) {
          errors.push(`#${i + 1}: correctOptionIndex 0 se ${options.length - 1} tak chahiye`); return;
        }
        const draft: QuestionDraft = {
          questionText: String(b.questionText),
          options,
          correctOptionIndex: correct,
          examType: String(b.examType || ''),
          subject: String(b.subject || ''),
          chapter: String(b.chapter || ''),
          topic: b.topic ? String(b.topic) : undefined,
          year: b.year ? Number(b.year) : undefined,
          shiftOrSet: b.shiftOrSet ? String(b.shiftOrSet) : undefined,
          difficulty: b.difficulty ? String(b.difficulty) : undefined,
          explanation: b.explanation ? String(b.explanation) : undefined,
        };
        const neetError = datedNeetPyqError(draft);
        if (neetError) { errors.push(`#${i + 1}: ${neetError}`); return; }
        items.push(draft);
      });
      return { items, errors };
    } catch {
      return { items: [], errors: ['JSON parse nahi hua — format check karein.'] };
    }
  }

  // Reuse the RFC-4180 parser so quoted multi-line PYQs and explanations stay one row.
  const lines = parseCsv(text);
  if (lines.length < 2) return { items: [], errors: ['CSV me header + kam se kam 1 question chahiye.'] };
  // Keep digits too — the option1..option5 aliases must match literally.
  const header = lines[0].map((h) => h.toLowerCase().replace(/[^a-z0-9]/g, ''));
  const idxOf = (...names: string[]) => {
    for (const n of names) {
      const i = header.indexOf(n);
      if (i >= 0) return i;
    }
    return -1;
  };
  const iTxt = idxOf('questiontext', 'question', 'text');
  const iOptStart = idxOf('optiona', 'option1', 'a');
  const iCorrect = idxOf('correctoption', 'correct', 'answer');
  const iExam = idxOf('examtype', 'exam');
  const iSub = idxOf('subject');
  const iChap = idxOf('chapter');
  const iTopic = idxOf('topic');
  const iYear = idxOf('year');
  const iShift = idxOf('shiftorset', 'sitting', 'paper');
  const iDiff = idxOf('difficulty');
  const iExp = idxOf('explanation', 'solution');
  if (iTxt < 0 || iOptStart < 0 || iCorrect < 0) {
    return { items: [], errors: ['Header me questionText, optionA..D aur correctOption chahiye.'] };
  }
  const items: QuestionDraft[] = [];
  for (let l = 1; l < lines.length; l++) {
    const cols = lines[l];
    const grab = (i: number) => (i >= 0 && i < cols.length ? cols[i].trim() : '');
    const rawOptions: string[] = [];
    for (let k = 0; k < 5; k++) {
      const oi = idxOf(`option${'abcde'[k]}`, `option${k + 1}`, 'abcde'[k]);
      rawOptions.push(grab(oi));
    }
    const options = rawOptions.filter(Boolean);
    const correctRaw = grab(iCorrect).toUpperCase();
    const letterIdx = correctRaw.length === 1 ? 'ABCD'.indexOf(correctRaw) : -1;
    const correct = letterIdx >= 0 ? letterIdx : /^[1-4]$/.test(correctRaw) ? Number(correctRaw) - 1 : -1;
    if (!grab(iTxt)) { errors.push(`Row ${l + 1}: questionText khali`); continue; }
    if (options.length < 2 || options.length > 5) { errors.push(`Row ${l + 1}: 2–5 options chahiye`); continue; }
    if (rawOptions.slice(0, options.length).some((o) => !o)) { errors.push(`Row ${l + 1}: optionA se bina gap ke bharein`); continue; }
    // An absent/invalid answer is NOT A. Reject it rather than silently creating an incorrect PYQ key.
    if (correct < 0 || correct >= options.length) { errors.push(`Row ${l + 1}: correctOption A–D ya 1–4 chahiye`); continue; }
    const draft: QuestionDraft = {
      questionText: grab(iTxt),
      options,
      correctOptionIndex: correct,
      examType: grab(iExam),
      subject: grab(iSub),
      chapter: grab(iChap),
      topic: grab(iTopic) || undefined,
      year: grab(iYear) ? Number(grab(iYear)) : undefined,
      shiftOrSet: grab(iShift) || undefined,
      difficulty: grab(iDiff) || undefined,
      explanation: grab(iExp) || undefined,
    };
    const neetError = datedNeetPyqError(draft);
    if (neetError) { errors.push(`Row ${l + 1}: ${neetError}`); continue; }
    items.push(draft);
  }
  return { items, errors };
}
