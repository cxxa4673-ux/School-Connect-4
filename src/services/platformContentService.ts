/**
 * Platform content API client — the Admin Console's engine room.
 *
 * Mirrors src/server/platformContent.ts: the platform authors questions,
 * tests and notes for EVERY student (independent candidates included), and
 * reads analytics to decide what to author next. Every call re-verifies the
 * platform-admin capability server-side; a 403 here means the env var does
 * not list this account, whatever the UI thinks.
 */

import { parseCsv } from '../lib/bulkUpload';
import { authorizedFetch, explainAuthFailure } from './serverAuth';

export interface PlatformQuestion {
  id: string;
  testId?: string;
  examType: string;
  subject: string;
  chapter: string;
  topic?: string;
  year?: number;
  /** "2025 Jan 22 Shift 1" — the real paper this question came from. */
  shiftOrSet?: string;
  difficulty?: string;
  questionText: string;
  questionType: string;
  options: string[];
  correctOptionIndex: number;
  numericalAnswer?: number;
  numericalTolerance?: number;
  explanation?: string;
  formulaUsed?: string;
  keyConcept?: string;
  tags?: string[];
  authorId?: string;
  createdAt?: string;
  /** Set when the question is withdrawn (soft delete) — restorable. */
  withdrawnAt?: string;
}

/** One real exam paper as it exists inside the bank. */
export interface BankPaper {
  examType: string;
  year: number | null;
  shiftOrSet: string;
  count: number;
  withdrawn: number;
  linked: number;
}

export interface BankFacets {
  total: number;
  withdrawn: number;
  truncated: boolean;
  exams: Array<{ name: string; count: number }>;
  subjects: Array<{ name: string; count: number }>;
  papers: BankPaper[];
  // Syllabus facets — what a custom PYQ test is built from. Older servers do
  // not send these, so every consumer must treat them as optional.
  years?: Array<{ year: number; count: number }>;
  chapters?: Array<{ name: string; subject: string; count: number }>;
  topics?: Array<{ name: string; chapter: string; subject: string; count: number }>;
  chaptersTruncated?: boolean;
  topicsTruncated?: boolean;
}

/** Filters that define a custom PYQ test. Empty = the server refuses. */
export interface CustomTestSpec {
  examType: string;
  years?: number[];
  shifts?: string[];
  subjects?: string[];
  chapters?: string[];
  topics?: string[];
  difficulties?: string[];
  questionTypes?: string[];
  count?: number;
  spread?: boolean;
  title?: string;
  durationMinutes?: number;
  marks?: number;
  negative?: number;
  dryRun?: boolean;
}

export interface CustomTestResult {
  testId?: string;
  title: string;
  questions?: number;
  selected?: number;
  pool: number;
  duration: number;
  totalMarks: number;
  bySubject: Array<{ name: string; count: number }>;
  byChapter: Array<{ name: string; count: number }>;
  byYear: Array<{ name: string; count: number }>;
  dryRun?: boolean;
  updated?: boolean;
}

export interface QuestionFilters {
  exam?: string;
  subject?: string;
  chapter?: string;
  year?: number;
  shift?: string;
  type?: string;
  difficulty?: string;
  q?: string;
  mine?: boolean;
  status?: 'live' | 'withdrawn' | 'all';
}

export interface QuestionDraft {
  /** Optional — the server derives a stable id from the content when omitted,
   * which is what makes a re-import an update instead of a duplicate. */
  id?: string;
  questionText: string;
  options: string[];
  correctOptionIndex: number;
  examType: string;
  subject: string;
  chapter: string;
  topic?: string;
  year?: number;
  shiftOrSet?: string;
  questionType?: 'single_correct' | 'numerical' | 'assertion_reason';
  numericalAnswer?: number;
  numericalTolerance?: number;
  difficulty?: string;
  explanation?: string;
  formulaUsed?: string;
  keyConcept?: string;
  tags?: string[];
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
    code:
      (body?.code as string) ||
      (res.status === 401
        ? 'SESSION_EXPIRED'
        : res.status === 403
          ? 'NOT_PLATFORM_ADMIN'
          : res.status === 429
            ? 'RATE_LIMITED'
            : 'FAILED'),
    message:
      res.status === 401 || res.status === 403
        ? explainAuthFailure(res.status, body)
        : (body?.message as string) || (body?.error as string) || 'Kaam poora nahi hua. Retry karein.',
  };
}

/* ── Question bank ──────────────────────────────────────────────────────── */

/** Builds the query string every question route understands. */
function filterParams(f: QuestionFilters = {}): URLSearchParams {
  const params = new URLSearchParams();
  if (f.exam) params.set('exam', f.exam);
  if (f.subject) params.set('subject', f.subject);
  if (f.chapter) params.set('chapter', f.chapter);
  if (f.shift) params.set('shift', f.shift);
  if (f.type) params.set('type', f.type);
  if (f.difficulty) params.set('difficulty', f.difficulty);
  if (typeof f.year === 'number' && Number.isFinite(f.year)) params.set('year', String(f.year));
  if (f.q && f.q.trim()) params.set('q', f.q.trim());
  if (f.mine) params.set('mine', 'true');
  if (f.status && f.status !== 'live') params.set('status', f.status);
  return params;
}

export function listPlatformQuestions(
  opts: QuestionFilters & { limit?: number; offset?: number } = {},
  profile?: Record<string, unknown> | null
): Promise<ContentResult<{ total: number; limit: number; offset: number; questions: PlatformQuestion[] }>> {
  const params = filterParams(opts);
  params.set('limit', String(Math.min(200, Math.max(1, opts.limit ?? 50))));
  params.set('offset', String(Math.max(0, opts.offset ?? 0)));
  return send('GET', `/api/platform-content/questions?${params.toString()}`, undefined, profile);
}

/**
 * Every exam / year / shift present in the bank, with counts — this is what the
 * console browses instead of "the newest 100 rows".
 */
export function fetchBankFacets(
  opts: { refresh?: boolean } = {},
  profile?: Record<string, unknown> | null
): Promise<ContentResult<BankFacets>> {
  const suffix = opts.refresh ? '?refresh=true' : '';
  return send('GET', `/api/platform-content/questions/facets${suffix}`, undefined, profile);
}

/**
 * Chunk size. The server accepts 500 per request and the body limit is 10 MB;
 * a JEE question with a worked solution is ~3 KB, so 150 per request keeps
 * every call around 0.5 MB even for the heaviest papers. A 15 000-question
 * import therefore just works instead of dying on "request entity too large".
 */
export const UPLOAD_CHUNK_SIZE = 150;

export interface UploadProgress {
  done: number;
  total: number;
  inserted: number;
  updated: number;
}

export interface UploadSummary {
  inserted: number;
  updated: number;
  received: number;
  skipped: string[];
  batches: number;
  failedBatches: number;
}

/**
 * Single question ya poori bulk list — server har row dobara validate karta hai.
 *
 * Large imports are split into chunks automatically and reported as one
 * summary; a failed chunk never rolls back the chunks that already landed
 * (re-running is safe because ids are content-derived).
 */
export async function uploadPlatformQuestions(
  items: QuestionDraft[] | QuestionDraft,
  profile?: Record<string, unknown> | null,
  onProgress?: (p: UploadProgress) => void
): Promise<ContentResult<UploadSummary>> {
  const list = Array.isArray(items) ? items : [items];
  if (!list.length) return { ok: false, code: 'BAD_REQUEST', message: 'Koi question nahi mila.' };

  const summary: UploadSummary = { inserted: 0, updated: 0, received: 0, skipped: [], batches: 0, failedBatches: 0 };
  let lastError: ContentResult<unknown> | null = null;

  for (let i = 0; i < list.length; i += UPLOAD_CHUNK_SIZE) {
    const chunk = list.slice(i, i + UPLOAD_CHUNK_SIZE);
    let res = await send<{ inserted?: number; updated?: number; received?: number; skipped?: string[] }>(
      'POST',
      '/api/platform-content/questions',
      { items: chunk },
      profile
    );
    // A long import WILL meet the rate limiter eventually. Waiting a few
    // seconds and retrying is the difference between "15 000 questions loaded"
    // and "the bank is half loaded and you do not know which half".
    for (let attempt = 0; !res.ok && res.code === 'RATE_LIMITED' && attempt < 4; attempt += 1) {
      await new Promise((resolve) => setTimeout(resolve, 5000 * (attempt + 1)));
      res = await send('POST', '/api/platform-content/questions', { items: chunk }, profile);
    }
    summary.batches += 1;
    if (res.ok && res.data) {
      summary.inserted += Number(res.data.inserted) || 0;
      summary.updated += Number(res.data.updated) || 0;
      summary.received += Number(res.data.received) || chunk.length;
      if (Array.isArray(res.data.skipped)) summary.skipped.push(...res.data.skipped.slice(0, 20));
    } else {
      summary.failedBatches += 1;
      lastError = res;
      summary.skipped.push(`Batch ${summary.batches}: ${res.message || 'fail'}`);
    }
    onProgress?.({
      done: Math.min(i + chunk.length, list.length),
      total: list.length,
      inserted: summary.inserted,
      updated: summary.updated,
    });
    // A dead session or a missing admin grant will not fix itself on chunk 74.
    // Stop and say so, instead of firing 99 more doomed requests.
    if (!res.ok && (res.code === 'SESSION_EXPIRED' || res.code === 'NOT_PLATFORM_ADMIN')) {
      summary.skipped.push(`Baaki ${Math.max(0, list.length - i - chunk.length)} questions bheje hi nahi gaye.`);
      break;
    }
  }

  if (summary.inserted === 0 && summary.updated === 0 && lastError) {
    return { ok: false, code: lastError.code, message: lastError.message, data: summary };
  }
  const tail = summary.failedBatches ? ` · ${summary.failedBatches} batch fail` : '';
  return {
    ok: true,
    data: summary,
    message: `${summary.inserted} naye add, ${summary.updated} update hue${tail}.`,
  };
}

export function updatePlatformQuestion(
  id: string,
  patch: Partial<QuestionDraft>,
  profile?: Record<string, unknown> | null
): Promise<ContentResult> {
  return send('PUT', `/api/platform-content/questions/${encodeURIComponent(id)}`, patch, profile);
}

/** Soft withdraw by default (restorable); `hard` really deletes the row. */
export function withdrawPlatformQuestion(
  id: string,
  profile?: Record<string, unknown> | null,
  opts: { hard?: boolean } = {}
): Promise<ContentResult> {
  const suffix = opts.hard ? '?hard=true' : '';
  return send('DELETE', `/api/platform-content/questions/${encodeURIComponent(id)}${suffix}`, undefined, profile);
}

/** Undo a withdraw — for one id, a list of ids, or a whole filtered scope. */
export function restorePlatformQuestions(
  opts: { ids?: string[]; filters?: QuestionFilters; confirm?: string } = {},
  profile?: Record<string, unknown> | null
): Promise<ContentResult<{ restored: number }>> {
  const params = filterParams(opts.filters);
  if (opts.confirm) params.set('confirm', opts.confirm);
  const qs = params.toString();
  const suffix = qs ? `?${qs}` : '';
  return send('POST', `/api/platform-content/questions/restore${suffix}`, { ids: opts.ids || [] }, profile);
}

/**
 * Bulk withdraw/delete with a SCOPE — "2019 ke sab hatao" instead of the old
 * all-or-nothing purge. `mode: 'hard'` needs confirm 'DELETE'; wiping the whole
 * bank still needs confirm 'PURGE'.
 */
export function bulkDeleteQuestions(
  opts: { ids?: string[]; filters?: QuestionFilters; mode?: 'withdraw' | 'hard'; confirm?: string } = {},
  profile?: Record<string, unknown> | null
): Promise<ContentResult<{ deleted: number; mode: string }>> {
  const params = filterParams(opts.filters);
  params.set('mode', opts.mode || 'withdraw');
  if (opts.confirm) params.set('confirm', opts.confirm);
  return send(
    'DELETE',
    `/api/platform-content/questions?${params.toString()}`,
    { ids: opts.ids || [] },
    profile
  );
}

/**
 * One click → real papers. Groups the banked questions by exam + year + shift
 * and publishes one `tests` row per shift, in paper order, with that era's
 * marking scheme. Re-running refreshes the same papers.
 */
export function buildPyqPapers(
  opts: { examType: string; year?: number; shift?: string; dryRun?: boolean; maxPapers?: number },
  profile?: Record<string, unknown> | null
): Promise<ContentResult<{
  papers: Array<{ testId?: string; title?: string; year: number | null; shift: string; questions: number }>;
  dryRun?: boolean;
}>> {
  return send('POST', '/api/platform-content/papers', opts, profile);
}

/**
 * Build ONE custom PYQ test from syllabus filters (years / subjects / chapters
 * / topics / difficulty / type) rather than from a single sitting.
 *
 * Unlike `buildPyqPapers` this never re-points `questions.test_id`: the
 * questions stay in their real paper and the custom test carries its own
 * (answer-key-stripped) copy. Same filters + title → same test id, so Build
 * twice refreshes instead of duplicating.
 */
export function buildCustomPyqTest(
  spec: CustomTestSpec,
  profile?: Record<string, unknown> | null
): Promise<ContentResult<CustomTestResult>> {
  return send('POST', '/api/platform-content/custom-test', spec, profile);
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

/** Nuclear option — permanently removes EVERY question. Prefer
 * `bulkDeleteQuestions` with a filter; this exists for "start from zero". */
export function purgeQuestionBank(
  profile?: Record<string, unknown> | null
): Promise<ContentResult<{ deleted: number }>> {
  return send('DELETE', '/api/platform-content/questions?confirm=PURGE&mode=hard', { ids: [] }, profile);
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
 * CSV header (order-free, case-free). Everything except the first three is
 * optional:
 *   questionText, optionA..optionE, correctOption,
 *   examType, subject, chapter, topic, year, shift, type,
 *   numericalAnswer, tolerance, difficulty, explanation, tags, id
 *
 * `correctOption` accepts A/B/C/D, 1–5, or the option text itself.
 * `type` accepts mcq / single_correct / numerical / integer / assertion_reason.
 * JSON: an array of QuestionDraft objects (or `{items:[…]}`).
 */
export function parseBulkImport(raw: string): ParsedImport {
  const errors: string[] = [];
  const text = raw.trim();
  if (!text) return { items: [], errors: ['Kuch paste nahi kiya.'] };

  const num = (v: unknown): number | undefined => {
    if (v === undefined || v === null || String(v).trim() === '') return undefined;
    const n = Number(String(v).trim());
    return Number.isFinite(n) ? n : undefined;
  };
  const normType = (v: unknown, opts: string[], hasNumeric: boolean): QuestionDraft['questionType'] => {
    const key = String(v ?? '').toLowerCase().replace(/[^a-z]/g, '');
    if (key.startsWith('num') || key === 'integer' || key === 'nat') return 'numerical';
    if (key.startsWith('assertion') || key === 'ar') return 'assertion_reason';
    if (!opts.length && hasNumeric) return 'numerical';
    return 'single_correct';
  };
  /** Only http(s) — a `javascript:`/`data:` "image" must never reach a student. */
  const safeFigureUrl = (v: unknown): string => {
    const url = String(v ?? '').trim();
    return /^https?:\/\//i.test(url) ? url.slice(0, 500) : '';
  };
  const splitTags = (v: unknown): string[] | undefined => {
    if (Array.isArray(v)) return v.map((t) => String(t).trim()).filter(Boolean);
    const sv = String(v ?? '').trim();
    if (!sv) return undefined;
    return sv.split(/\s*[|;]\s*/).map((t) => t.trim()).filter(Boolean);
  };

  /**
   * Shared row → draft, so CSV and JSON can never validate differently.
   *
   * `numericBase` is the one place they legitimately differ: a spreadsheet's
   * "Answer" column numbers the options 1–4, while a JSON draft carries the
   * app's 0-based `correctOptionIndex`.
   */
  const toDraft = (
    b: Record<string, unknown>,
    label: string,
    numericBase: 'zero' | 'one' = 'zero'
  ): QuestionDraft | null => {
    const baseText = String(b.questionText ?? '').trim();
    if (!baseText) { errors.push(`${label}: questionText khali`); return null; }
    // JEE/NEET papers are full of diagram questions. The image itself cannot
    // live in a CSV cell, so a URL column is folded into the text with the same
    // `[Figure: … — url]` convention the shipped banks use.
    const rawFigure = String(b.figureUrl ?? '').trim();
    const figureUrl = safeFigureUrl(rawFigure);
    if (rawFigure && !figureUrl) { errors.push(`${label}: figure URL http(s) hona chahiye`); return null; }
    const questionText = figureUrl ? `${baseText}\n\n[Figure: see image — ${figureUrl}]` : baseText;
    // Positions matter: a spreadsheet with a blank option B still means
    // "answer C" = the THIRD column. Compacting first and then reading the key
    // silently shifted the answer one option to the left.
    const rawOptions = (Array.isArray(b.options) ? b.options : []).map((o) => String(o ?? '').trim());
    const options = rawOptions.filter(Boolean);
    const numericalAnswer = num(b.numericalAnswer);
    const questionType = normType(b.questionType, options, numericalAnswer !== undefined);

    if (questionType === 'numerical') {
      if (numericalAnswer === undefined) { errors.push(`${label}: numerical question me answer chahiye`); return null; }
    } else if (options.length < 2) {
      errors.push(`${label}: kam se kam 2 options chahiye`);
      return null;
    }

    let correctOptionIndex = 0;
    if (questionType !== 'numerical') {
      const rawCorrect = b.correctOptionIndex;
      const asNum = num(rawCorrect);
      const sv = String(rawCorrect ?? '').trim();
      // An unreadable or missing answer used to fall through to 0, quietly
      // marking option A correct. On a 15 000-row import that is a bank full
      // of wrong keys nobody can see — refuse the row instead.
      if (!sv) { errors.push(`${label}: answer column khali hai`); return null; }
      const letter = sv.toUpperCase().match(/^\(?([A-E])\)?$/);
      let slot = -1; // index into the UNCOMPACTED option columns
      if (letter) slot = letter[1].charCodeAt(0) - 65;
      else if (asNum !== undefined && Number.isInteger(asNum)) slot = numericBase === 'one' ? asNum - 1 : asNum;
      else slot = rawOptions.findIndex((o) => o.toLowerCase() === sv.toLowerCase());
      if (slot < 0 || slot >= rawOptions.length || !rawOptions[slot]) {
        errors.push(`${label}: correct option (${sv}) kisi option se match nahi karta`);
        return null;
      }
      correctOptionIndex = rawOptions.slice(0, slot).filter(Boolean).length;
    }

    const year = num(b.year);
    if (year !== undefined && (year < 1990 || year > new Date().getFullYear() + 1)) {
      errors.push(`${label}: year ${year} galat hai`);
      return null;
    }

    return {
      id: b.id ? String(b.id).trim() : undefined,
      questionText,
      options,
      correctOptionIndex,
      examType: String(b.examType ?? '').trim(),
      subject: String(b.subject ?? '').trim(),
      chapter: String(b.chapter ?? '').trim(),
      topic: b.topic ? String(b.topic).trim() : undefined,
      year,
      shiftOrSet: b.shiftOrSet ? String(b.shiftOrSet).trim() : undefined,
      questionType,
      numericalAnswer: questionType === 'numerical' ? numericalAnswer : undefined,
      // Left undefined on purpose when the sheet has no tolerance column, so
      // the server applies its default instead of demanding exact equality.
      numericalTolerance: questionType === 'numerical' ? num(b.numericalTolerance) : undefined,
      difficulty: b.difficulty ? String(b.difficulty).trim() : undefined,
      explanation: b.explanation ? String(b.explanation) : undefined,
      formulaUsed: b.formulaUsed ? String(b.formulaUsed).trim() : undefined,
      keyConcept: b.keyConcept ? String(b.keyConcept).trim() : undefined,
      tags: figureUrl ? [...(splitTags(b.tags) || []), 'Figure-based'] : splitTags(b.tags),
    };
  };

  // JSON first — an array of drafts, or {items:[…]}.
  if (text.startsWith('[') || text.startsWith('{')) {
    try {
      const parsed = JSON.parse(text) as unknown;
      const arr = Array.isArray(parsed) ? parsed : (parsed as { items?: unknown[] }).items;
      if (!Array.isArray(arr) || !arr.length) return { items: [], errors: ['JSON me questions ki array nahi mili.'] };
      const items: QuestionDraft[] = [];
      (arr as unknown[]).forEach((it, i) => {
        const b = { ...(it as Record<string, unknown>) };
        // Accept the snake_case shape our exports/seed files use as well.
        const alias = (from: string, to: string) => {
          if (b[to] === undefined && b[from] !== undefined) b[to] = b[from];
        };
        alias('question_text', 'questionText');
        alias('exam_type', 'examType');
        alias('shift_or_set', 'shiftOrSet');
        alias('shift', 'shiftOrSet');
        alias('session', 'shiftOrSet');
        alias('question_type', 'questionType');
        alias('correct_option_index', 'correctOptionIndex');
        alias('numerical_answer', 'numericalAnswer');
        alias('numerical_tolerance', 'numericalTolerance');
        alias('formula_used', 'formulaUsed');
        alias('key_concept', 'keyConcept');
        alias('figure', 'figureUrl');
        alias('image', 'figureUrl');
        alias('imageUrl', 'figureUrl');
        const draft = toDraft(b, `#${i + 1}`);
        if (draft) items.push(draft);
      });
      return { items, errors };
    } catch {
      return { items: [], errors: ['JSON parse nahi hua — format check karein.'] };
    }
  }

  // CSV — RFC-4180 aware (quoted commas AND newlines survive, which matters
  // because a worked solution routinely contains both).
  const rows = parseCsv(text);
  if (rows.length < 2) return { items: [], errors: ['CSV me header + kam se kam 1 question chahiye.'] };
  const header = rows[0].map((h) => h.toLowerCase().replace(/[^a-z0-9]/g, ''));
  const idxOf = (...names: string[]) => {
    for (const n of names) {
      const i = header.indexOf(n);
      if (i >= 0) return i;
    }
    return -1;
  };
  const iTxt = idxOf('questiontext', 'question', 'text', 'statement');
  const iCorrect = idxOf('correctoption', 'correct', 'answer', 'correctoptionindex', 'key');
  const iExam = idxOf('examtype', 'exam');
  const iSub = idxOf('subject');
  const iChap = idxOf('chapter', 'unit');
  const iTopic = idxOf('topic', 'subtopic');
  const iYear = idxOf('year');
  const iShift = idxOf('shift', 'shiftorset', 'session', 'paper', 'set');
  const iType = idxOf('type', 'questiontype');
  const iNum = idxOf('numericalanswer', 'numeric', 'value');
  const iTol = idxOf('tolerance', 'numericaltolerance');
  const iDiff = idxOf('difficulty', 'level');
  const iExp = idxOf('explanation', 'solution');
  const iTags = idxOf('tags');
  // A detailed PYQ solution routinely names the formula and the concept; the
  // JSON path already carried both, so the CSV path has to as well or a
  // spreadsheet import silently drops two columns the edit UI then shows blank.
  const iFormula = idxOf('formula', 'formulaused');
  const iConcept = idxOf('keyconcept', 'concept');
  const iFig = idxOf('figure', 'figureurl', 'image', 'imageurl', 'diagram', 'img');
  const iId = idxOf('id');
  const optionCols = ['a', 'b', 'c', 'd', 'e'].map((letter, k) =>
    idxOf(`option${letter}`, `option${k + 1}`, letter, `opt${k + 1}`, `choice${letter}`)
  );

  if (iTxt < 0) return { items: [], errors: ['Header me questionText column chahiye.'] };
  if (iCorrect < 0 && iNum < 0) {
    return { items: [], errors: ['Header me correctOption (MCQ) ya numericalAnswer (numerical) chahiye.'] };
  }

  const items: QuestionDraft[] = [];
  for (let l = 1; l < rows.length; l += 1) {
    const cols = rows[l];
    const grab = (i: number) => (i >= 0 && i < cols.length ? String(cols[i] ?? '').trim() : '');
    // NOT compacted here — toDraft resolves the answer letter against the
    // original column positions first, then drops the blanks.
    const options = optionCols.map(grab);
    const draft = toDraft(
      {
        id: grab(iId) || undefined,
        questionText: grab(iTxt),
        options,
        correctOptionIndex: grab(iCorrect),
        examType: grab(iExam),
        subject: grab(iSub),
        chapter: grab(iChap),
        topic: grab(iTopic),
        year: grab(iYear),
        shiftOrSet: grab(iShift),
        questionType: grab(iType),
        numericalAnswer: grab(iNum),
        numericalTolerance: grab(iTol),
        difficulty: grab(iDiff),
        explanation: grab(iExp),
        tags: grab(iTags),
        formulaUsed: grab(iFormula),
        keyConcept: grab(iConcept),
        figureUrl: grab(iFig),
      },
      `Row ${l + 1}`,
      'one'
    );
    if (draft) items.push(draft);
  }
  return { items, errors };
}
