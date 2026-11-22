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
import { normalizeIndices } from '../lib/multiCorrect';
import { normalizeQuestionDifficulty, questionFingerprint, sanitizeQuestionYear } from '../lib/questionTaxonomy';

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
  /** `multi_correct` only: the full answer set the server returned. */
  correctOptionIndices?: number[];
  explanation?: string;
  authorId?: string;
  createdAt?: string;
  /** 'repository' when the row came from an activated repository bank (content
   * lives in this repository, not Supabase) — edit/withdraw are not available. */
  source?: string;
}

export interface QuestionDraft {
  questionText: string;
  options: string[];
  correctOptionIndex: number;
  /**
   * `single_correct` (default), `multi_correct` (WBJEE Category III: tick one or
   * more), `numerical` or `assertion_reason`. Omitted = single_correct, so
   * every existing CSV/JSON import keeps its meaning.
   */
  questionType?: string;
  /**
   * `multi_correct` answer set. The server keeps `correctOptionIndex` as the
   * FIRST entry so single-answer readers and the NOT NULL column stay valid.
   */
  correctOptionIndices?: number[];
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
  /** `zero` is null when the attempt scan could not cover the whole table. */
  userActivityBuckets: { zero: number | null; light: number; active: number; heavy: number };
  /** Attempt rows the aggregate blocks were actually built from. */
  attemptsScanned: number;
  /** True when `attemptsScanned` is smaller than the true `attempts` total. */
  attemptsTruncated: boolean;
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
  profile?: Record<string, unknown> | null,
  signal?: AbortSignal
): Promise<ContentResult<T>> {
  let res: Response;
  try {
    res = await authorizedFetch(
      path,
      {
        method,
        headers: { 'Content-Type': 'application/json', accept: 'application/json' },
        body: payload === undefined ? undefined : JSON.stringify(payload),
        ...(signal ? { signal } : {}),
      },
      { profile }
    );
  } catch (err) {
    if ((err as Error)?.name === 'AbortError') return { ok: false, code: 'ABORTED', message: 'Request cancelled.' };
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
  opts: {
    exam?: string;
    subject?: string;
    chapter?: string;
    topic?: string;
    year?: number;
    difficulty?: string;
    search?: string;
    authorId?: string;
    paper?: string;
    /** Ask for "…and how many of these are this author's?" in the SAME request.
     *  Two HTTP calls per filter change used to produce that one badge. */
    mineOf?: string;
    limit?: number;
    offset?: number;
    /** false → server skips the exact COUNT(*) and returns `total: null`
     *  (page 2+ of a numbered pager; the caller already knows the total). */
    withCount?: boolean;
    signal?: AbortSignal;
  } = {},
  profile?: Record<string, unknown> | null
): Promise<ContentResult<{ total: number | null; counted?: boolean; mineTotal?: number; questions: PlatformQuestion[] }>> {
  const params = new URLSearchParams();
  if (opts.exam) params.set('exam', opts.exam);
  if (opts.subject) params.set('subject', opts.subject);
  if (opts.chapter) params.set('chapter', opts.chapter);
  if (opts.topic) params.set('topic', opts.topic);
  if (opts.year) params.set('year', String(opts.year));
  if (opts.difficulty) params.set('difficulty', opts.difficulty);
  if (opts.search) params.set('search', opts.search);
  if (opts.authorId) params.set('authorId', opts.authorId);
  if (opts.paper) params.set('paper', opts.paper);
  if (opts.mineOf) params.set('mineOf', opts.mineOf);
  params.set('limit', String(opts.limit ?? 100));
  params.set('offset', String(opts.offset ?? 0));
  if (opts.withCount === false) params.set('count', 'none');
  return send('GET', `/api/platform-content/questions?${params.toString()}`, undefined, profile, opts.signal);
}

/**
 * One distinct (exam, subject, chapter, topic, year, difficulty) tuple that the
 * bank actually contains, with `n` = how many questions carry it. The Admin
 * Console turns these into cascading dropdowns, so a filter can never be a
 * typo and every offered option is guaranteed to return rows.
 */
export interface QuestionFacetCombo {
  exam: string;
  subject: string;
  chapter: string;
  topic: string;
  year: number;
  difficulty: string;
  n: number;
}

export function fetchQuestionFacets(
  opts: { authorId?: string } = {},
  profile?: Record<string, unknown> | null
): Promise<
  ContentResult<{
    combos: QuestionFacetCombo[];
    scanned: number;
    truncated: boolean;
    /**
     * Exams the platform ships banks for (installed or not) — the same list the
     * "Question banks" installer panel shows. The Exam filter offers these even
     * with 0 banked rows, so the two panels on the screen agree.
     */
    platformExams?: string[];
  }>
> {
  const params = new URLSearchParams();
  if (opts.authorId) params.set('authorId', opts.authorId);
  return send('GET', `/api/platform-content/question-facets?${params.toString()}`, undefined, profile);
}

/** Single question ya poori bulk list — server har row dobara validate karta hai. */
export function uploadPlatformQuestions(
  items: QuestionDraft[] | QuestionDraft,
  profile?: Record<string, unknown> | null
): Promise<ContentResult<{ inserted: number; duplicates?: number; skipped: string[] }>> {
  const payload = Array.isArray(items) ? { items } : (items as unknown as Record<string, unknown>);
  return send('POST', '/api/platform-content/questions', payload, profile);
}

export function updatePlatformQuestion(
  id: string,
  /** `confirmOther` is required by the server when the row belongs to a
   *  different admin — the bank is shared, so that is never implicit. */
  patch: Partial<QuestionDraft> & { confirmOther?: boolean },
  profile?: Record<string, unknown> | null
): Promise<ContentResult> {
  return send('PUT', `/api/platform-content/questions/${encodeURIComponent(id)}`, patch, profile);
}

export function withdrawPlatformQuestion(
  id: string,
  /** Set once the admin has confirmed they are withdrawing someone else's
   *  question — the server rejects the call otherwise. */
  opts: { confirmOther?: boolean } = {},
  profile?: Record<string, unknown> | null
): Promise<ContentResult> {
  const qs = opts.confirmOther ? '?confirmOther=1' : '';
  return send('DELETE', `/api/platform-content/questions/${encodeURIComponent(id)}${qs}`, undefined, profile);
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
    marksPerQuestion?: number;
    negativeMarks?: number;
    questionIds: string[];
    /** Publish with the questions that still exist, after the server has
     *  reported which ones vanished. Never defaulted on. */
    allowPartial?: boolean;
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
    classLevel?: string;
    chapter?: string;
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

/**
 * `tables` is required and user-data tables need their own confirmation —
 * this endpoint can delete every account row and every student's exam
 * history, so the caller states exactly what it means to destroy.
 */
export function purgePlatformTables(
  tables: string[],
  opts: { confirmUserData?: boolean } = {},
  profile?: Record<string, unknown> | null
): Promise<ContentResult<{ results: Record<string, { deleted: number; error?: string }>; tables: string[] }>> {
  return send(
    'POST',
    '/api/platform-admin/purge',
    {
      confirm: 'PURGE_ALL_FAKE',
      tables,
      ...(opts.confirmUserData ? { confirmUserData: 'DELETE USER DATA' } : {}),
    },
    profile,
  );
}

/**
 * Hard delete. `scope` is explicit on purpose — the bank is platform-wide, so
 * 'all' wipes other admins' work too and the server demands the longer
 * confirmation phrase for it.
 *
 * `filters` are the SAME fields the bank list filters by (the Admin Console
 * passes its live filter state straight through). Sending them makes the purge
 * delete exactly the rows the filtered list was showing — the bulk version of
 * clicking the withdraw button on every row when a whole chapter has to go.
 * The server re-sanitises every value; nothing here is trusted.
 */
export function purgeQuestionBank(
  opts: {
    scope: 'mine' | 'all';
    confirm: string;
    filters?: {
      exam?: string;
      subject?: string;
      chapter?: string;
      topic?: string;
      difficulty?: string;
      year?: number;
      search?: string;
      paper?: string;
    };
  },
  profile?: Record<string, unknown> | null
): Promise<ContentResult<{ deleted: number; scope: string; filters?: string | null }>> {
  const params = new URLSearchParams({ scope: opts.scope, confirm: opts.confirm });
  const f = opts.filters || {};
  const put = (key: string, value: unknown) => {
    const v = String(value ?? '').trim();
    if (v) params.set(key, v);
  };
  put('exam', f.exam);
  put('subject', f.subject);
  put('chapter', f.chapter);
  put('topic', f.topic);
  put('difficulty', f.difficulty);
  if (f.year) params.set('year', String(f.year));
  put('search', f.search);
  put('paper', f.paper);
  return send('DELETE', `/api/platform-content/questions?${params.toString()}`, undefined, profile);
}

/* ── Exam & class catalog (Curriculum & Exams studio) ───────────────────── */

/**
 * Add/remove one GLOBAL exam or class option (the Curriculum & Exams studio).
 *
 * Needed because `exam_options` / `class_options` are RLS-writable only by an
 * `institution_admin` profile, while the platform owner is identified by
 * email. The server re-verifies and writes with the service role, so an add
 * from the Console is real for every student, not just on this device.
 */
export function mutatePlatformCatalog(
  kind: 'exam' | 'class',
  action: 'add' | 'remove',
  value: string,
  profile?: Record<string, unknown> | null
): Promise<ContentResult<{ id: string; label: string }>> {
  return send('POST', '/api/platform-admin/catalog', { kind, action, value }, profile);
}

/**
 * Publish / edit / remove one curriculum chapter (shared content).
 *
 * Teachers and institution admins author the curriculum; the platform owner
 * runs the same studio from the Admin Console but is identified by email, not
 * by a profile role — RLS on `syllabus_chapters` accepts neither an unknown
 * role nor a client-side owner, so the row goes through the server, which
 * re-verifies the caller and writes with the service role.
 */
export function mutatePlatformSyllabus(
  action: 'publish' | 'remove',
  payload: unknown,
  profile?: Record<string, unknown> | null
): Promise<ContentResult<{ id: string; label?: string }>> {
  const body =
    action === 'remove'
      ? { action, id: String(payload ?? '') }
      : { action, chapter: payload as Record<string, unknown> };
  return send('POST', '/api/syllabus/chapters', body, profile);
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
  /** Rows dropped because the same question appeared earlier in this paste. */
  duplicates: number;
}

/**
 * Collapses repeats WITHIN one paste before it ever reaches the server.
 * Re-pasting a sheet, or a sheet that itself repeats a question, used to
 * import the question as many times as it appeared — and nothing in the
 * console could then tell the copies apart. The server runs the same
 * fingerprint against rows already banked; this half is what lets the preview
 * say "40 valid, 6 duplicate" before the admin commits.
 */
function dedupeDrafts(items: QuestionDraft[]): { items: QuestionDraft[]; duplicates: number; notes: string[] } {
  const seen = new Set<string>();
  const out: QuestionDraft[] = [];
  const notes: string[] = [];
  items.forEach((item, i) => {
    const key = questionFingerprint(item.examType, item.questionText);
    if (seen.has(key)) {
      if (notes.length < 5) notes.push(`#${i + 1}: paste me pehle se hai — skip kiya`);
      return;
    }
    seen.add(key);
    out.push({ ...item, difficulty: item.difficulty ? normalizeQuestionDifficulty(item.difficulty) : undefined });
  });
  return { items: out, duplicates: items.length - out.length, notes };
}

/**
 * CSV header (order-free, case-free):
 *   questionText,optionA,optionB,optionC,optionD,correctOption,questionType,examType,subject,chapter,topic,year,shiftOrSet,difficulty,explanation
 * correctOption: A/B/C/D (ya 1-based number). A multi-correct row lists several
 * letters — "A,C", "A C", "AC" — and may name its type (`multi_correct`) in the
 * optional questionType column; a bare multi-letter answer implies it.
 * JSON: QuestionDraft[] shape, snake_case or camelCase keys
 * (`correct_option_indices` / `correctOptionIndices` ⇒ multi_correct).
 * shiftOrSet groups date-wise papers in the PYQ directory; metadata-only catalog rows are NOT questions.
 */
export function parseBulkImport(raw: string): ParsedImport {
  const errors: string[] = [];
  const text = raw.trim();
  if (!text) return { items: [], errors: ['Kuch paste nahi kiya.'], duplicates: 0 };

  // JSON first — an array of drafts, or {items:[…]}.
  if (text.startsWith('[') || text.startsWith('{')) {
    try {
      const parsed = JSON.parse(text) as unknown;
      const arr = Array.isArray(parsed) ? parsed : (parsed && typeof parsed === 'object' ? (parsed as { items?: unknown[] }).items : undefined);
      if (!Array.isArray(arr) || !arr.length) return { items: [], errors: ['JSON me questions ki array nahi mili.'], duplicates: 0 };
      const items: QuestionDraft[] = [];
      arr.forEach((it, i) => {
        const b = it && typeof it === 'object' ? it as Record<string, unknown> : {};
        const options = Array.isArray(b.options) ? (b.options as unknown[]).map((o) => o === null || o === undefined ? '' : String(o)) : [];
        const rawType = String(b.questionType ?? b.question_type ?? '').trim();
        const isMulti = rawType === 'multi_correct' || Array.isArray(b.correctOptionIndices ?? b.correct_option_indices);
        const multiKey = normalizeIndices(b.correctOptionIndices ?? b.correct_option_indices);
        const correct = b.correctOptionIndex;
        if (!String(b.questionText || '').trim()) { errors.push(`#${i + 1}: questionText khali`); return; }
        if (options.length < 2 || options.length > 5 || options.some((o) => !o.trim())) { errors.push(`#${i + 1}: 2–5 nonempty options chahiye`); return; }
        if (isMulti) {
          if (!multiKey.length || multiKey.some((k) => k >= options.length)) {
            errors.push(`#${i + 1}: correctOptionIndices kam se kam 1 hona chahiye (0 se ${options.length - 1} tak)`); return;
          }
        } else if (typeof correct !== 'number' || !Number.isInteger(correct) || correct < 0 || correct >= options.length) {
          errors.push(`#${i + 1}: correctOptionIndex 0 se ${options.length - 1} tak chahiye`); return;
        }
        const draft: QuestionDraft = {
          questionText: String(b.questionText),
          options,
          correctOptionIndex: isMulti ? multiKey[0] : correct as number,
          ...(isMulti ? { questionType: 'multi_correct', correctOptionIndices: multiKey } : {}),
          examType: String(b.examType || ''),
          subject: String(b.subject || ''),
          chapter: String(b.chapter || ''),
          topic: b.topic ? String(b.topic) : undefined,
          year: sanitizeQuestionYear(b.year) ?? undefined,
          shiftOrSet: b.shiftOrSet ? String(b.shiftOrSet) : undefined,
          difficulty: b.difficulty ? String(b.difficulty) : undefined,
          explanation: b.explanation ? String(b.explanation) : undefined,
        };
        const neetError = datedNeetPyqError(draft);
        if (neetError) { errors.push(`#${i + 1}: ${neetError}`); return; }
        items.push(draft);
      });
      const deduped = dedupeDrafts(items);
      return { items: deduped.items, errors: [...errors, ...deduped.notes], duplicates: deduped.duplicates };
    } catch {
      return { items: [], errors: ['JSON parse nahi hua — format check karein.'], duplicates: 0 };
    }
  }

  // Reuse the RFC-4180 parser so quoted multi-line PYQs and explanations stay one row.
  const lines = parseCsv(text);
  if (lines.length < 2) return { items: [], errors: ['CSV me header + kam se kam 1 question chahiye.'], duplicates: 0 };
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
  const iType = idxOf('questiontype', 'type');
  if (iTxt < 0 || iOptStart < 0 || iCorrect < 0) {
    return { items: [], errors: ['Header me questionText, optionA..D aur correctOption chahiye.'], duplicates: 0 };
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
    // Category III CSV answer: more than one letter ("A,C" / "A C" / "A;C").
    const letters = correctRaw.match(/[A-E]/g) || [];
    const isMultiRow = letters.length > 1 || grab(iType).toLowerCase().includes('multi');
    const letterIdx = correctRaw.length === 1 ? 'ABCD'.indexOf(correctRaw) : -1;
    const correct = letterIdx >= 0 ? letterIdx : /^[1-4]$/.test(correctRaw) ? Number(correctRaw) - 1 : -1;
    const multiKey = normalizeIndices([...new Set(letters.map((L) => 'ABCDE'.indexOf(L)))].filter((i) => i >= 0));
    if (!grab(iTxt)) { errors.push(`Row ${l + 1}: questionText khali`); continue; }
    if (options.length < 2 || options.length > 5) { errors.push(`Row ${l + 1}: 2–5 options chahiye`); continue; }
    if (rawOptions.slice(0, options.length).some((o) => !o)) { errors.push(`Row ${l + 1}: optionA se bina gap ke bharein`); continue; }
    // An absent/invalid answer is NOT A. Reject it rather than silently creating an incorrect PYQ key.
    if (isMultiRow) {
      if (multiKey.length < 1 || multiKey.some((k) => k >= options.length)) {
        errors.push(`Row ${l + 1}: multi-correct answer me A–D ke 1+ letters chahiye (jaise "A,C")`); continue;
      }
    } else if (correct < 0 || correct >= options.length) {
      errors.push(`Row ${l + 1}: correctOption A–D ya 1–4 chahiye`); continue;
    }
    const draft: QuestionDraft = {
      questionText: grab(iTxt),
      options,
      correctOptionIndex: isMultiRow ? multiKey[0] : correct,
      ...(isMultiRow ? { questionType: 'multi_correct', correctOptionIndices: multiKey } : {}),
      examType: grab(iExam),
      subject: grab(iSub),
      chapter: grab(iChap),
      topic: grab(iTopic) || undefined,
      year: sanitizeQuestionYear(grab(iYear)) ?? undefined,
      shiftOrSet: grab(iShift) || undefined,
      difficulty: grab(iDiff) || undefined,
      explanation: grab(iExp) || undefined,
    };
    const neetError = datedNeetPyqError(draft);
    if (neetError) { errors.push(`Row ${l + 1}: ${neetError}`); continue; }
    items.push(draft);
  }
  const deduped = dedupeDrafts(items);
  return { items: deduped.items, errors: [...errors, ...deduped.notes], duplicates: deduped.duplicates };
}
