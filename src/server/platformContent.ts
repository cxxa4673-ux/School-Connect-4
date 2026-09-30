/**
 * Platform content routes — the owner runs School-Connect like ExamGoal runs
 * its bank: the PLATFORM itself authors questions, tests and notes for every
 * student (independent candidates included), and the marketplace becomes real:
 * whatever a teacher/admin publishes is a real row others can access.
 *
 * Everything here rides the service-role client (getDb) because these writes
 * cross accounts: the platform's questions must reach students who have no
 * relationship with the author, and RLS (rightly) blocks that client-side.
 * Every route re-verifies the platform-admin email server-side — the client
 * flag is cosmetic.
 *
 * Money is deliberately OUT of scope: no price tiering is enforced anywhere.
 * Items keep their `price` text for later, but nothing here gates on it.
 */
import { createHash } from 'node:crypto';
import type { Express, Request } from 'express';
import type { SupabaseClient } from '@supabase/supabase-js';

/** Same trim/length rule server.ts uses — kept local so this module stays
 * dependency-free and the pattern cannot drift apart. */
const sanitizeString = (input: unknown, maxLength = 2000): string => {
  if (input === null || input === undefined) return '';
  return String(input).slice(0, maxLength);
};

export function registerPlatformContent(
  app: Express,
  auth: any,
  limiter: any,
  getDb: () => SupabaseClient | null,
  isPlatformAdminEmail: (email: unknown) => boolean
) {
  const requirePlatformAdmin = async (req: Request): Promise<string | null> => {
    const email = String((req as any).user?.email || '');
    return isPlatformAdminEmail(email) ? String((req as any).user?.id || '') : null;
  };
  const bad = (res: any, code: string, message: string, status = 400) =>
    res.status(status).json({ ok: false, code, message });
  const nope = (res: any) => res.status(403).json({ ok: false, code: 'NOT_PLATFORM_ADMIN', message: 'Sirf platform admin ye kar sakta hai.' });

  const OFFICIAL_AUTHOR = 'School-Connect Official';

  /* ── Question bank ─────────────────────────────────────────────────────── */

  /**
   * Hard ceilings. A PYQ bank is ~15,000 rows of LaTeX + worked solutions, so
   * the old caps (2 000-char question, 4 000-char explanation) silently TRUNCATED
   * real content. These are generous enough for a full JEE solution and still
   * bounded so a single request can never blow the 10 MB body limit.
   */
  const Q_LIMITS = {
    text: 8000,
    option: 2000,
    explanation: 20000,
    shift: 120,
    tag: 60,
    tags: 24,
    options: 6,
  } as const;
  /** One request may carry at most this many questions (client chunks for us). */
  const MAX_BULK_ITEMS = 500;
  /**
   * A numerical answer typed by a student is compared with `Math.abs(diff) <=
   * tolerance`, so a missing tolerance meant EXACT float equality: a paper
   * whose key is 0.33 marked an honest 0.33 wrong when the stored value was
   * 0.333…. NTA itself accepts the 2-decimal value, so an unspecified
   * tolerance becomes this. An author who really wants exact can still send 0.
   */
  const DEFAULT_NUMERIC_TOLERANCE = 0.01;
  /** A list page may never be unbounded — the admin UI pages through instead. */
  const MAX_PAGE = 200;

  const CANON_TYPES = new Set(['single_correct', 'numerical', 'assertion_reason']);
  /**
   * The old route hard-coded `'mcq'`, which is NOT one of the three shapes the
   * app understands (`src/types.ts`) — every imported numerical question lost
   * its answer and rendered as a broken MCQ. Normalise instead.
   */
  const normalizeQuestionType = (raw: unknown, hasNumeric: boolean, optionCount: number): string => {
    const key = String(raw ?? '').toLowerCase().replace(/[^a-z]/g, '');
    if (key.startsWith('num') || key === 'integer' || key === 'nat') return 'numerical';
    if (key.startsWith('assertion') || key === 'ar') return 'assertion_reason';
    if (CANON_TYPES.has(String(raw ?? ''))) return String(raw);
    if (!optionCount && hasNumeric) return 'numerical';
    return 'single_correct';
  };

  const finiteOrNull = (v: unknown): number | null => {
    if (v === null || v === undefined || v === '') return null;
    const n = Number(v);
    return Number.isFinite(n) ? n : null;
  };

  /**
   * Deterministic id — THE duplicate fix.
   *
   * The old route stamped `Date.now() + Math.random()` on every row, so
   * re-uploading the same CSV produced a second copy of all 15 000 questions
   * and there was no way to correct a paper by re-importing it. The same
   * question (same exam + year + shift + text + options) now always hashes to
   * the same id, so an import is an UPSERT: first time inserts, second time
   * updates in place.
   */
  const stableQuestionId = (parts: {
    examType: string; year: number | null; shift: string; text: string; options: string[];
  }): string => {
    const seed = [
      parts.examType.toLowerCase().trim(),
      parts.year ?? '',
      parts.shift.toLowerCase().trim(),
      parts.text.replace(/\s+/g, ' ').trim().toLowerCase(),
      parts.options.map((o) => o.replace(/\s+/g, ' ').trim().toLowerCase()).join('|'),
    ].join('~');
    return `q_pf_${createHash('sha1').update(seed).digest('hex').slice(0, 24)}`;
  };

  /**
   * PostgREST parses `or=(…)` itself, so a comma / parenthesis / wildcard typed
   * into the admin search box would change the FILTER, not the search. Strip
   * every character with meaning in that grammar before it is interpolated.
   */
  const safeSearchTerm = (raw: unknown): string =>
    sanitizeString(raw, 80).replace(/[,().*%\\"']/g, ' ').trim();

  /** camelCase row the admin console consumes. Kept in one place so GET, paper
   * building and the CSV export can never drift apart. */
  const questionFromRow = (r: unknown) => {
    const row = r as Record<string, unknown>;
    const numericalAnswer = finiteOrNull(row.numerical_answer);
    const numericalTolerance = finiteOrNull(row.numerical_tolerance);
    return {
      id: String(row.id || ''),
      testId: row.test_id ? String(row.test_id) : undefined,
      examType: String(row.exam_type || (row as any).examType || ''),
      subject: String(row.subject || ''),
      chapter: String(row.chapter || ''),
      topic: String(row.topic || ''),
      year: Number(row.year) || undefined,
      shiftOrSet: String(row.shift_or_set || ''),
      difficulty: String(row.difficulty || ''),
      questionText: String(row.question_text || (row as any).questionText || ''),
      questionType: String(row.question_type || 'single_correct'),
      options: Array.isArray(row.options) ? (row.options as string[]).map(String) : [],
      correctOptionIndex: Number(row.correct_option_index ?? (row as any).correctOptionIndex) || 0,
      numericalAnswer: numericalAnswer === null ? undefined : numericalAnswer,
      numericalTolerance: numericalTolerance === null ? undefined : numericalTolerance,
      explanation: String(row.explanation || ''),
      formulaUsed: row.formula_used ? String(row.formula_used) : undefined,
      keyConcept: row.key_concept ? String(row.key_concept) : undefined,
      tags: Array.isArray(row.tags) ? (row.tags as string[]).map(String) : [],
      authorId: String(row.author_id || ''),
      createdAt: String(row.created_at || row.updated_at || ''),
      withdrawnAt: row.deleted_at ? String(row.deleted_at) : undefined,
    };
  };

  const Q_SELECT =
    'id,test_id,exam_type,subject,chapter,topic,year,shift_or_set,difficulty,question_text,question_type,' +
    'options,correct_option_index,numerical_answer,numerical_tolerance,explanation,formula_used,key_concept,tags,author_id';

  /** Applies every admin filter to a query builder (shared by list / bulk ops). */
  const applyQuestionFilters = (query: any, req: Request, uid: string) => {
    let q = query;
    const exam = sanitizeString(req.query?.exam ?? (req.body as any)?.exam, 60).trim();
    const subject = sanitizeString(req.query?.subject ?? (req.body as any)?.subject, 60).trim();
    const chapter = sanitizeString(req.query?.chapter ?? (req.body as any)?.chapter, 120).trim();
    const shift = sanitizeString(req.query?.shift ?? (req.body as any)?.shift, Q_LIMITS.shift).trim();
    const type = sanitizeString(req.query?.type ?? (req.body as any)?.type, 30).trim();
    const difficulty = sanitizeString(req.query?.difficulty ?? (req.body as any)?.difficulty, 20).trim();
    const year = finiteOrNull(req.query?.year ?? (req.body as any)?.year);
    const search = safeSearchTerm(req.query?.q ?? (req.body as any)?.q);
    const mine = String(req.query?.mine ?? (req.body as any)?.mine ?? '') === 'true';

    if (exam) q = q.eq('exam_type', exam);
    if (subject) q = q.eq('subject', subject);
    if (chapter) q = q.eq('chapter', chapter);
    if (shift) q = q.eq('shift_or_set', shift);
    if (type) q = q.eq('question_type', type);
    if (difficulty) q = q.eq('difficulty', difficulty);
    if (year !== null) q = q.eq('year', Math.trunc(year));
    if (mine) q = q.eq('author_id', uid);
    if (search) q = q.or(`question_text.ilike.%${search}%,chapter.ilike.%${search}%,topic.ilike.%${search}%`);
    return q;
  };

  /**
   * Does the request carry ANY scope? Must list exactly what
   * `applyQuestionFilters` + `applyStatus` understand: the two hand-written
   * copies this replaced had forgotten `mine` and `difficulty`, so filtering
   * the console down to "My uploads" and pressing a bulk button answered
   * SCOPE_REQUIRED even though the screen was clearly scoped.
   */
  const hasAnyScope = (req: Request, body: Record<string, unknown>): boolean => {
    const pick = (key: string, max: number) => sanitizeString((req.query as any)?.[key] ?? body[key], max).trim();
    return Boolean(
      pick('exam', 60) || pick('subject', 60) || pick('chapter', 120) ||
      pick('shift', Q_LIMITS.shift) || pick('type', 30) || pick('difficulty', 20) ||
      safeSearchTerm((req.query as any)?.q ?? body.q) ||
      finiteOrNull((req.query as any)?.year ?? body.year) !== null ||
      String((req.query as any)?.mine ?? body.mine ?? '') === 'true' ||
      ['withdrawn', 'all'].includes(pick('status', 12))
    );
  };

  /** `live` (default) | `withdrawn` | `all` — withdrawn rows stay reachable so a
   * mistaken withdraw can be undone instead of being lost. */
  const applyStatus = (query: any, req: Request) => {
    const status = sanitizeString(req.query?.status ?? (req.body as any)?.status, 12).trim() || 'live';
    if (status === 'withdrawn') return query.not('deleted_at', 'is', null);
    if (status === 'all') return query;
    return query.is('deleted_at', null);
  };

  // GET — one page of the bank. Server-side filters + pagination: the console
  // used to load the newest 100 rows and search only inside those, which made
  // question #4 000 of a 15 000-row bank literally unreachable.
  app.get('/api/platform-content/questions', auth, limiter, async (req: Request, res) => {
    const uid = await requirePlatformAdmin(req);
    if (!uid) return nope(res);
    const db = getDb();
    if (!db) return bad(res, 'BACKEND_NOT_CONFIGURED', 'Question bank backend available nahi hai. Thodi der baad try karein.', 503);

    const limit = Math.min(MAX_PAGE, Math.max(1, Number(req.query?.limit) || 50));
    const offset = Math.max(0, Math.min(500000, Number(req.query?.offset) || 0));

    // The ORDER column is part of the fallback ladder, not a constant: a deploy
    // behind migration 037 has no `questions.created_at`, an older one has only
    // `updated_at`, and the oldest has just `id`.
    const build = (selectStr: string, withStatus: boolean, orderBy: string) => {
      let q = db.from('questions').select(selectStr, { count: 'exact' });
      q = applyQuestionFilters(q, req, uid);
      if (withStatus) q = applyStatus(q, req);
      return q.order(orderBy, { ascending: false }).range(offset, offset + limit - 1);
    };

    const attempts = [
      { sel: `${Q_SELECT},created_at,deleted_at`, status: true, order: 'created_at' },
      { sel: `${Q_SELECT},created_at`, status: false, order: 'created_at' },
      { sel: `${Q_SELECT},updated_at,deleted_at`, status: true, order: 'updated_at' },
      { sel: '*', status: false, order: 'id' },
    ];

    let data: any[] | null = null;
    let count: number | null = null;
    let lastErr: any = null;
    for (const at of attempts) {
      const { data: d, error, count: c } = await build(at.sel, at.status, at.order);
      if (!error) { data = d as any[]; count = c; break; }
      lastErr = error;
      const msg = String((error as any)?.message || '').toLowerCase();
      if (!msg.includes('column') && !msg.includes('does not exist')) break;
    }
    if (!data && lastErr) {
      console.error('[platform-content/questions] load failed:', lastErr?.message || lastErr);
      return bad(res, 'DB_ERROR', `Bank load nahi hua: ${String(lastErr?.message || '').slice(0, 120)}`, 500);
    }

    const rows = (data as unknown[]) || [];
    res.json({
      ok: true,
      total: count ?? rows.length,
      limit,
      offset,
      questions: rows.map(questionFromRow),
    });
  });

  /**
   * GET facets — every exam / year / shift / subject that actually exists in the
   * bank, with counts. This is what turns a flat 15 000-row table into the
   * "year → date → shift" browsing the PYQ product needs, and it feeds the
   * filter dropdowns and the one-click paper builder.
   *
   * PostgREST cannot GROUP BY without a view, so the light columns are scanned
   * in pages and aggregated here, behind a short cache (the bank changes only
   * when an admin imports).
   */
  let facetCache: { at: number; payload: unknown } | null = null;
  const FACET_TTL_MS = 60_000;
  const FACET_SCAN_CAP = 40_000;
  /** Chapter / topic facet lists are capped: a full bank has thousands of
   *  topics and the console only needs the ones worth offering as a filter. */
  const FACET_LIST_CAP = 400;
  /** One custom test stays attemptable in a sitting and well inside the
   *  embedded-jsonb path the scorer reads (which caps at 1000 ids). */
  const MAX_CUSTOM_TEST_QUESTIONS = 200;

  app.get('/api/platform-content/questions/facets', auth, limiter, async (req: Request, res) => {
    const uid = await requirePlatformAdmin(req);
    if (!uid) return nope(res);
    const db = getDb();
    if (!db) return bad(res, 'BACKEND_NOT_CONFIGURED', 'Backend available nahi hai.', 503);
    const fresh = String(req.query?.refresh || '') === 'true';
    if (!fresh && facetCache && Date.now() - facetCache.at < FACET_TTL_MS) {
      return res.json({ ok: true, cached: true, ...(facetCache.payload as Record<string, unknown>) });
    }

    const papers = new Map<string, { examType: string; year: number | null; shiftOrSet: string; count: number; withdrawn: number; linked: number }>();
    const exams = new Map<string, number>();
    const subjects = new Map<string, number>();
    // Chapter / topic / year facets exist so a custom PYQ test can be built by
    // syllabus instead of by paper. Without them the console can only offer
    // "whole shift", which is not how revision works.
    const chapters = new Map<string, { name: string; subject: string; count: number }>();
    const topics = new Map<string, { name: string; chapter: string; subject: string; count: number }>();
    const years = new Map<number, number>();
    let scanned = 0;
    let withdrawn = 0;
    let truncated = false;

    for (let page = 0; page * 1000 < FACET_SCAN_CAP; page += 1) {
      const { data, error } = await db
        .from('questions')
        .select('exam_type,year,shift_or_set,subject,chapter,topic,deleted_at,test_id')
        .order('id', { ascending: true })
        .range(page * 1000, page * 1000 + 999);
      if (error) {
        // Deploy behind the soft-delete migration: retry once without the column.
        if (page === 0 && String(error.message || '').toLowerCase().includes('deleted_at')) {
          const retry = await db.from('questions').select('exam_type,year,shift_or_set,subject').range(0, 999);
          if (retry.error) return bad(res, 'DB_ERROR', 'Facets load nahi hue.', 500);
          (retry.data as unknown[]).forEach((r) => {
            const row = r as Record<string, unknown>;
            const examType = String(row.exam_type || '—');
            exams.set(examType, (exams.get(examType) || 0) + 1);
          });
          break;
        }
        return bad(res, 'DB_ERROR', `Facets load nahi hue: ${String(error.message || '').slice(0, 120)}`, 500);
      }
      const rows = (data as unknown[]) || [];
      rows.forEach((r) => {
        const row = r as Record<string, unknown>;
        const examType = String(row.exam_type || '—');
        const year = Number(row.year) || null;
        const shiftOrSet = String(row.shift_or_set || '');
        const isOut = Boolean(row.deleted_at);
        const key = `${examType}|${year ?? ''}|${shiftOrSet}`;
        const cur = papers.get(key) || { examType, year, shiftOrSet, count: 0, withdrawn: 0, linked: 0 };
        cur.count += 1;
        if (isOut) cur.withdrawn += 1;
        if (row.test_id) cur.linked += 1;
        papers.set(key, cur);
        exams.set(examType, (exams.get(examType) || 0) + 1);
        const subject = String(row.subject || '—');
        subjects.set(subject, (subjects.get(subject) || 0) + 1);
        if (isOut) withdrawn += 1;
        // Withdrawn questions must not inflate the "build a test from this
        // chapter" counts — the builder will not pick them.
        if (!isOut) {
          if (year) years.set(year, (years.get(year) || 0) + 1);
          const chapter = String(row.chapter || '').trim();
          if (chapter) {
            const ck = `${subject}|${chapter}`;
            const cur2 = chapters.get(ck) || { name: chapter, subject, count: 0 };
            cur2.count += 1;
            chapters.set(ck, cur2);
            const topic = String(row.topic || '').trim();
            if (topic && topic !== chapter) {
              const tk = `${subject}|${chapter}|${topic}`;
              const cur3 = topics.get(tk) || { name: topic, chapter, subject, count: 0 };
              cur3.count += 1;
              topics.set(tk, cur3);
            }
          }
        }
      });
      scanned += rows.length;
      if (rows.length < 1000) break;
      if (scanned >= FACET_SCAN_CAP) { truncated = true; break; }
    }

    const payload = {
      total: scanned,
      withdrawn,
      truncated,
      exams: [...exams.entries()].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count),
      subjects: [...subjects.entries()].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count),
      papers: [...papers.values()].sort((a, b) => (b.year || 0) - (a.year || 0) || a.shiftOrSet.localeCompare(b.shiftOrSet)),
      years: [...years.entries()].map(([year, count]) => ({ year, count })).sort((a, b) => b.year - a.year),
      // Capped so a 16 000-question bank cannot ship a megabyte of facets to
      // the browser; the long tail is still reachable through search.
      chapters: [...chapters.values()].sort((a, b) => b.count - a.count).slice(0, FACET_LIST_CAP),
      topics: [...topics.values()].sort((a, b) => b.count - a.count).slice(0, FACET_LIST_CAP),
      chaptersTruncated: chapters.size > FACET_LIST_CAP,
      topicsTruncated: topics.size > FACET_LIST_CAP,
    };
    facetCache = { at: Date.now(), payload };
    res.json({ ok: true, cached: false, ...payload });
  });

  // POST — one question or a bulk {items:[…]} import. Every row is validated
  // here too (the client parser is a convenience, never the gate) and written
  // as an UPSERT on a deterministic id, so a re-import corrects instead of
  // duplicating.
  app.post('/api/platform-content/questions', auth, limiter, async (req: Request, res) => {
    const uid = await requirePlatformAdmin(req);
    if (!uid) return nope(res);
    const db = getDb();
    if (!db) return bad(res, 'BACKEND_NOT_CONFIGURED', 'Question bank backend available nahi hai.', 503);
    const rawItems: unknown[] = Array.isArray(req.body?.items) ? req.body.items : [req.body];
    if (!rawItems.length) return bad(res, 'BAD_REQUEST', 'Koi question nahi mila.');
    if (rawItems.length > MAX_BULK_ITEMS) {
      return bad(res, 'BATCH_TOO_LARGE', `Ek request me max ${MAX_BULK_ITEMS} questions. Client ko chunk karke bhejna chahiye.`);
    }

    const rows: Record<string, unknown>[] = [];
    const errors: string[] = [];
    const seen = new Set<string>();

    rawItems.forEach((it, i) => {
      const b = (it && typeof it === 'object' ? it : {}) as Record<string, unknown>;
      const text = sanitizeString(b.questionText ?? b.question_text, Q_LIMITS.text).trim();
      const rawOptions = Array.isArray(b.options) ? (b.options as unknown[]) : [];
      const options = rawOptions
        .slice(0, Q_LIMITS.options)
        .map((o) => sanitizeString(o, Q_LIMITS.option))
        .filter((o) => o.trim() !== '');
      const examType = sanitizeString(b.examType ?? b.exam_type, 60).trim();
      const subject = sanitizeString(b.subject, 60).trim();
      const chapter = sanitizeString(b.chapter, 120).trim();
      const yearNum = finiteOrNull(b.year);
      const year = yearNum === null ? null : Math.trunc(yearNum);
      const shift = sanitizeString(b.shiftOrSet ?? b.shift_or_set ?? b.shift ?? b.session, Q_LIMITS.shift).trim();
      const numericalAnswer = finiteOrNull(b.numericalAnswer ?? b.numerical_answer);
      const questionType = normalizeQuestionType(b.questionType ?? b.question_type, numericalAnswer !== null, options.length);
      const toleranceRaw = finiteOrNull(b.numericalTolerance ?? b.numerical_tolerance);

      if (!text) { errors.push(`#${i + 1}: questionText khali hai`); return; }
      if (!examType || !subject || !chapter) { errors.push(`#${i + 1}: exam/subject/chapter zaroori`); return; }
      if (year !== null && (year < 1990 || year > new Date().getFullYear() + 1)) {
        errors.push(`#${i + 1}: year ${year} galat hai`); return;
      }

      let correct = 0;
      if (questionType === 'numerical') {
        if (numericalAnswer === null) { errors.push(`#${i + 1}: numerical question me numericalAnswer chahiye`); return; }
        if (toleranceRaw !== null && toleranceRaw < 0) { errors.push(`#${i + 1}: tolerance >= 0 hona chahiye`); return; }
      } else {
        if (options.length < 2) { errors.push(`#${i + 1}: 2–${Q_LIMITS.options} options chahiye`); return; }
        const c = Number(b.correctOptionIndex ?? b.correct_option_index);
        if (!Number.isInteger(c) || c < 0 || c >= options.length) { errors.push(`#${i + 1}: correctOptionIndex galat`); return; }
        correct = c;
      }

      const providedId = sanitizeString(b.id, 120).trim();
      const id = providedId || stableQuestionId({ examType, year, shift, text, options });
      if (seen.has(id)) { errors.push(`#${i + 1}: isi batch me duplicate — skip`); return; }
      seen.add(id);

      const tags = Array.isArray(b.tags)
        ? (b.tags as unknown[]).slice(0, Q_LIMITS.tags).map((t) => sanitizeString(t, Q_LIMITS.tag)).filter(Boolean)
        : [];

      rows.push({
        id,
        exam_type: examType,
        subject,
        chapter,
        topic: sanitizeString(b.topic, 120).trim() || chapter,
        year,
        shift_or_set: shift || null,
        question_type: questionType,
        difficulty: sanitizeString(b.difficulty, 20).trim() || 'Moderate',
        question_text: text,
        options,
        correct_option_index: correct,
        numerical_answer: questionType === 'numerical' ? numericalAnswer : null,
        numerical_tolerance: questionType === 'numerical' ? (toleranceRaw ?? DEFAULT_NUMERIC_TOLERANCE) : null,
        explanation: sanitizeString(b.explanation, Q_LIMITS.explanation).trim(),
        author_id: uid,
        formula_used: sanitizeString(b.formulaUsed ?? b.formula_used, 500).trim(),
        key_concept: sanitizeString(b.keyConcept ?? b.key_concept, 500).trim(),
        tags,
        deleted_at: null,
      });
    });

    if (!rows.length) return bad(res, 'ALL_INVALID', `Koi row valid nahi: ${errors.slice(0, 5).join('; ')}`);

    // Insert-vs-update split, so the admin sees "120 naye, 30 update" instead of
    // silently doubling their bank.
    const ids = rows.map((r) => String(r.id));
    let existing = 0;
    // `in('id', […])` travels in the URL. 500 × 30-char ids is a ~15 KB query
    // string, which nginx/PostgREST answer with 414 instead of data — the
    // counter silently reported "all new" and, worse, the whole probe failed.
    for (let i = 0; i < ids.length; i += 100) {
      const { data: existingRows } = await db.from('questions').select('id').in('id', ids.slice(i, i + 100));
      if (Array.isArray(existingRows)) existing += existingRows.length;
    }

    const { error } = await (db as any).from('questions').upsert(rows, { onConflict: 'id' });
    if (error) {
      // A deploy behind the soft-delete migration has no deleted_at column.
      if (String(error.message || '').toLowerCase().includes('deleted_at')) {
        const stripped = rows.map(({ deleted_at, ...rest }) => rest);
        const retry = await (db as any).from('questions').upsert(stripped, { onConflict: 'id' });
        if (retry.error) return bad(res, 'DB_ERROR', `Insert fail hua: ${retry.error.message}`.slice(0, 200), 500);
      } else {
        return bad(res, 'DB_ERROR', `Insert fail hua: ${error.message}`.slice(0, 200), 500);
      }
    }
    facetCache = null;
    const inserted = rows.length - existing;
    res.json({
      ok: true,
      inserted,
      updated: existing,
      received: rawItems.length,
      skipped: errors,
      message: `${inserted} naye add, ${existing} update hue${errors.length ? `, ${errors.length} skip` : ''}.`,
    });
  });

  // PUT — fix one question. Every field the app renders is patchable now; the
  // old route accepted only text/explanation/chapter/topic/difficulty/year, so
  // a wrong ANSWER KEY could not be corrected from the console at all.
  app.put('/api/platform-content/questions/:id', auth, limiter, async (req: Request, res) => {
    const uid = await requirePlatformAdmin(req);
    if (!uid) return nope(res);
    const db = getDb();
    if (!db) return bad(res, 'BACKEND_NOT_CONFIGURED', 'Backend available nahi hai.', 503);
    const id = sanitizeString(req.params?.id, 120);
    if (!id) return bad(res, 'BAD_REQUEST', 'id chahiye.');

    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const patch: Record<string, unknown> = {};
    if (body.questionText !== undefined) patch.question_text = sanitizeString(body.questionText, Q_LIMITS.text);
    if (body.explanation !== undefined) patch.explanation = sanitizeString(body.explanation, Q_LIMITS.explanation);
    if (body.chapter !== undefined) patch.chapter = sanitizeString(body.chapter, 120);
    if (body.topic !== undefined) patch.topic = sanitizeString(body.topic, 120);
    if (body.subject !== undefined) patch.subject = sanitizeString(body.subject, 60);
    if (body.examType !== undefined) patch.exam_type = sanitizeString(body.examType, 60);
    if (body.shiftOrSet !== undefined) patch.shift_or_set = sanitizeString(body.shiftOrSet, Q_LIMITS.shift) || null;
    if (body.difficulty !== undefined) patch.difficulty = sanitizeString(body.difficulty, 20);
    if (body.formulaUsed !== undefined) patch.formula_used = sanitizeString(body.formulaUsed, 500);
    if (body.keyConcept !== undefined) patch.key_concept = sanitizeString(body.keyConcept, 500);
    if (body.year !== undefined) {
      const y = finiteOrNull(body.year);
      if (y !== null && (y < 1990 || y > new Date().getFullYear() + 1)) return bad(res, 'BAD_REQUEST', 'Year galat hai.');
      patch.year = y === null ? null : Math.trunc(y);
    }
    if (Array.isArray(body.tags)) {
      patch.tags = (body.tags as unknown[]).slice(0, Q_LIMITS.tags).map((t) => sanitizeString(t, Q_LIMITS.tag)).filter(Boolean);
    }

    // Answer-shape edits are validated together: options, key and numerical
    // answer must stay consistent or the CBT engine marks honest attempts wrong.
    const wantsAnswerEdit =
      body.options !== undefined || body.correctOptionIndex !== undefined ||
      body.questionType !== undefined || body.numericalAnswer !== undefined || body.numericalTolerance !== undefined;

    if (wantsAnswerEdit) {
      const { data: currentRow, error: curErr } = await db
        .from('questions')
        .select('question_type,options,correct_option_index,numerical_answer,numerical_tolerance')
        .eq('id', id)
        .maybeSingle();
      if (curErr || !currentRow) return bad(res, 'NOT_FOUND', 'Question mila nahi.', 404);
      const cur = currentRow as Record<string, unknown>;

      const options = Array.isArray(body.options)
        ? (body.options as unknown[]).slice(0, Q_LIMITS.options).map((o) => sanitizeString(o, Q_LIMITS.option)).filter((o) => o.trim() !== '')
        : ((cur.options as string[] | null) || []).map(String);
      const numericalAnswer = body.numericalAnswer !== undefined ? finiteOrNull(body.numericalAnswer) : finiteOrNull(cur.numerical_answer);
      const questionType = body.questionType !== undefined
        ? normalizeQuestionType(body.questionType, numericalAnswer !== null, options.length)
        : String(cur.question_type || 'single_correct');

      if (questionType === 'numerical') {
        if (numericalAnswer === null) return bad(res, 'BAD_REQUEST', 'Numerical question me answer chahiye.');
        const tol = body.numericalTolerance !== undefined ? finiteOrNull(body.numericalTolerance) : finiteOrNull(cur.numerical_tolerance);
        if (tol !== null && tol < 0) return bad(res, 'BAD_REQUEST', 'Tolerance >= 0 hona chahiye.');
        patch.question_type = 'numerical';
        patch.options = options;
        patch.numerical_answer = numericalAnswer;
        patch.numerical_tolerance = tol ?? DEFAULT_NUMERIC_TOLERANCE;
        patch.correct_option_index = 0;
      } else {
        if (options.length < 2) return bad(res, 'BAD_REQUEST', 'Kam se kam 2 options chahiye.');
        const correct = body.correctOptionIndex !== undefined
          ? Number(body.correctOptionIndex)
          : Number(cur.correct_option_index ?? 0);
        if (!Number.isInteger(correct) || correct < 0 || correct >= options.length) {
          return bad(res, 'BAD_REQUEST', 'Sahi option ka index range se bahar hai.');
        }
        patch.question_type = questionType;
        patch.options = options;
        patch.correct_option_index = correct;
        patch.numerical_answer = null;
        patch.numerical_tolerance = null;
      }
    }

    // Restore = undo a withdraw. Without this a mis-click was permanent.
    if (body.restore === true) patch.deleted_at = null;

    if (!Object.keys(patch).length) return bad(res, 'BAD_REQUEST', 'Kuch badalne ko nahi mila.');
    const { error } = await db.from('questions').update(patch).eq('id', id);
    if (error) {
      if (String(error.message || '').toLowerCase().includes('deleted_at')) {
        const { deleted_at, ...rest } = patch;
        if (Object.keys(rest).length) {
          const retry = await db.from('questions').update(rest).eq('id', id);
          if (retry.error) return bad(res, 'DB_ERROR', 'Update fail hua.', 500);
        }
      } else {
        return bad(res, 'DB_ERROR', `Update fail hua: ${String(error.message || '').slice(0, 120)}`, 500);
      }
    }
    facetCache = null;
    res.json({ ok: true, message: body.restore === true ? 'Question wapas live hai.' : 'Question update ho gaya.' });
  });

  // DELETE one — withdraw (soft) by default so student attempt history stays
  // honest; `?hard=true` really removes the row.
  app.delete('/api/platform-content/questions/:id', auth, limiter, async (req: Request, res) => {
    const uid = await requirePlatformAdmin(req);
    if (!uid) return nope(res);
    const db = getDb();
    if (!db) return bad(res, 'BACKEND_NOT_CONFIGURED', 'Backend available nahi hai.', 503);
    const id = sanitizeString(req.params?.id, 120);
    if (!id) return bad(res, 'BAD_REQUEST', 'id chahiye.');
    const hard = String(req.query?.hard || '') === 'true';

    if (hard) {
      const { error } = await db.from('questions').delete().eq('id', id);
      if (error) return bad(res, 'DB_ERROR', 'Delete fail hua.', 500);
      facetCache = null;
      return res.json({ ok: true, message: 'Question permanently delete ho gaya.' });
    }
    // A question that is part of a published paper cannot just vanish: the
    // scorer needs EVERY question of that paper (`loadScorablePaper` refuses
    // with INCOMPLETE_PAPER otherwise), so students would be unable to submit.
    // The withdraw still happens — the admin is told what it costs.
    const { data: linkRow } = await db.from('questions').select('test_id').eq('id', id).maybeSingle();
    const linkedTest = (linkRow as Record<string, unknown> | null)?.test_id;
    const { error } = await db.from('questions').update({ deleted_at: new Date().toISOString() }).eq('id', id);
    if (error) return bad(res, 'DB_ERROR', 'Withdraw fail hua.', 500);
    facetCache = null;
    res.json({
      ok: true,
      linkedTestId: linkedTest ? String(linkedTest) : undefined,
      message: linkedTest
        ? 'Question withdraw ho gaya. Ye ek published paper ka hissa tha — us paper ko dobara Build karein, warna students uska attempt submit nahi kar payenge.'
        : 'Question withdraw ho gaya — Restore se wapas aa sakta hai.',
    });
  });

  /**
   * DELETE many — the old route could ONLY nuke the entire bank (`confirm=PURGE`,
   * hard, no undo, no filter). Now a scope is required: either explicit ids or
   * at least one filter (exam / year / shift / subject / chapter / search), and
   * the default is a reversible withdraw. Purging everything still needs the
   * explicit `confirm=PURGE`, and `mode=hard` needs `confirm=DELETE`.
   */
  app.delete('/api/platform-content/questions', auth, limiter, async (req: Request, res) => {
    const uid = await requirePlatformAdmin(req);
    if (!uid) return nope(res);
    const db = getDb();
    if (!db) return bad(res, 'BACKEND_NOT_CONFIGURED', 'Backend available nahi hai.', 503);

    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const confirm = String(req.query?.confirm || body.confirm || '').trim();
    const mode = String(req.query?.mode || body.mode || 'withdraw').trim();
    const ids = Array.isArray(body.ids)
      ? (body.ids as unknown[]).slice(0, 2000).map((x) => sanitizeString(x, 120)).filter(Boolean)
      : [];

    const hasFilter = hasAnyScope(req, body);

    if (!ids.length && !hasFilter && confirm !== 'PURGE') {
      return bad(res, 'SCOPE_REQUIRED', 'Scope do: ids bhejo, ya koi filter lagao. Poora bank khatam karne ke liye confirm=PURGE.');
    }
    if (mode === 'hard' && confirm !== 'DELETE' && confirm !== 'PURGE') {
      return bad(res, 'CONFIRM_REQUIRED', 'Permanent delete ke liye confirm=DELETE bhejo (withdraw default hai aur wapas ho sakta hai).');
    }

    const scoped = (q: any) => {
      let out = q;
      if (ids.length) return out.in('id', ids);
      out = applyQuestionFilters(out, req, uid);
      // The STATUS filter is part of the scope too. Without it, "show
      // withdrawn → delete permanently" also hard-deleted every LIVE question
      // matching the same exam/year — silent data loss on the rows the admin
      // could not even see on screen.
      return applyStatus(out, req);
    };

    if (mode === 'hard') {
      const { error, count } = await scoped((db as any).from('questions').delete({ count: 'exact' }));
      if (error) return bad(res, 'DB_ERROR', `Delete fail: ${error.message}`.slice(0, 200), 500);
      facetCache = null;
      return res.json({ ok: true, deleted: count || 0, mode: 'hard', message: `${count || 0} questions permanently delete ho gaye.` });
    }

    // How many of these are wired into a published paper? Those papers stop
    // being scorable until they are rebuilt — say so instead of letting
    // students discover it at Submit.
    const { count: linkedCount } = await scoped(
      (db as any).from('questions').select('id', { count: 'exact', head: true }).not('test_id', 'is', null)
    );
    const { error, count } = await scoped(
      (db as any).from('questions').update({ deleted_at: new Date().toISOString() }, { count: 'exact' }).is('deleted_at', null)
    );
    if (error) return bad(res, 'DB_ERROR', `Withdraw fail: ${error.message}`.slice(0, 200), 500);
    facetCache = null;
    res.json({
      ok: true,
      deleted: count || 0,
      linkedToPapers: linkedCount || 0,
      mode: 'withdraw',
      message: `${count || 0} questions withdraw ho gaye — Restore se wapas aa sakte hain.${linkedCount ? ` Inme se ${linkedCount} published paper me the — un papers ko dobara Build karein.` : ''}`,
    });
  });

  /** POST restore — undo a withdraw for ids or for a whole filtered scope. */
  app.post('/api/platform-content/questions/restore', auth, limiter, async (req: Request, res) => {
    const uid = await requirePlatformAdmin(req);
    if (!uid) return nope(res);
    const db = getDb();
    if (!db) return bad(res, 'BACKEND_NOT_CONFIGURED', 'Backend available nahi hai.', 503);
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const ids = Array.isArray(body.ids)
      ? (body.ids as unknown[]).slice(0, 2000).map((x) => sanitizeString(x, 120)).filter(Boolean)
      : [];
    // Restore is not destructive, but a scopeless one resurrects every
    // question an admin ever withdrew — including the wrong/duplicate ones
    // they withdrew ON PURPOSE. Same scope rule as delete.
    const hasRestoreFilter = hasAnyScope(req, body);
    const restoreAll = String(req.query?.confirm || body.confirm || '').trim() === 'ALL';
    if (!ids.length && !hasRestoreFilter && !restoreAll) {
      return bad(res, 'SCOPE_REQUIRED', 'Scope do: ids ya filter. Sab withdrawn wapas laane ke liye confirm=ALL.');
    }
    let q: any = (db as any).from('questions').update({ deleted_at: null }, { count: 'exact' }).not('deleted_at', 'is', null);
    q = ids.length ? q.in('id', ids) : applyQuestionFilters(q, req, uid);
    const { error, count } = await q;
    if (error) return bad(res, 'DB_ERROR', `Restore fail: ${error.message}`.slice(0, 200), 500);
    facetCache = null;
    res.json({ ok: true, restored: count || 0, message: `${count || 0} questions wapas live hain.` });
  });

  /* ── Official tests & PYQ papers ───────────────────────────────────────── */

  /** JEE Main's pattern changed three times; a "real exam" replay must use the
   * marking scheme of ITS year, not today's. */
  const markingSchemeFor = (examType: string, year: number | null) => {
    const exam = examType.toLowerCase();
    if (exam.includes('neet')) return { marks: 4, negative: 1, duration: 200 };
    if (exam.includes('jee')) {
      // 2013–2019: 90 Qs, all MCQ. 2020–2024: 75 attempted of 90.
      // 2025 onwards: 75 compulsory, numericals also carry −1.
      return { marks: 4, negative: 1, duration: 180, era: !year ? 'current' : year >= 2025 ? '2025+' : year >= 2020 ? '2020-24' : 'pre-2020' };
    }
    return { marks: 4, negative: 1, duration: 180 };
  };

  /** Physics → Chemistry → Mathematics, MCQs before numericals: the order a
   * real NTA paper uses, so a replayed paper feels like the real exam. */
  const SUBJECT_ORDER = ['Physics', 'Chemistry', 'Mathematics', 'Maths', 'Biology', 'Botany', 'Zoology'];
  const paperSort = (a: { subject: string; questionType: string }, b: { subject: string; questionType: string }) => {
    const si = (s: string) => {
      const i = SUBJECT_ORDER.indexOf(s);
      return i === -1 ? SUBJECT_ORDER.length : i;
    };
    if (si(a.subject) !== si(b.subject)) return si(a.subject) - si(b.subject);
    const ti = (t: string) => (t === 'numerical' ? 1 : 0);
    return ti(a.questionType) - ti(b.questionType);
  };

  /**
   * SECURITY — the embedded copy in a `tests` row is WORLD-READABLE (migration
   * 016 / 045 publish public tests to every signed-in student), while the
   * answer key lives in `questions`, which only the service role reads. This
   * route used to embed the full question objects, so every published paper
   * leaked its own answer key, explanations included, to anyone who could list
   * tests. Same key list as `dataService.stripEmbeddedAnswers` /
   * `questionBanks.stripAnswerKey`, kept in sync deliberately.
   */
  const EMBEDDED_ANSWER_KEYS = new Set([
    'correctOptionIndex', 'correct_option_index',
    'numericalAnswer', 'numerical_answer',
    'numericalTolerance', 'numerical_tolerance',
    'explanation', 'formulaUsed', 'formula_used', 'keyConcept', 'key_concept',
  ]);
  const stripAnswerKey = (q: Record<string, unknown>): Record<string, unknown> => {
    const clean: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(q)) {
      if (!EMBEDDED_ANSWER_KEYS.has(k)) clean[k] = v;
    }
    return clean;
  };

  const buildTestRow = (opts: {
    id: string; title: string; questions: ReturnType<typeof questionFromRow>[];
    targetExam: string; testType: string; subject: string; duration: number; difficulty: string; uid: string;
    marks: number; negative: number; year?: number | null; shift?: string;
  }) => ({
    id: opts.id,
    title: opts.title,
    duration_minutes: opts.duration,
    total_marks: opts.questions.length * opts.marks,
    target_exam: opts.targetExam,
    test_type: opts.testType,
    subject: opts.subject,
    difficulty: opts.difficulty,
    // The questions jsonb keeps the app's camelCase shape, exactly like
    // dataService stores client-authored tests — MINUS the answer key, which
    // the CBT engine reads server-side from `questions` instead.
    questions: opts.questions.map((q) => stripAnswerKey(q as unknown as Record<string, unknown>)),
    year: opts.year ?? undefined,
    instructions: [
      `Total duration is ${opts.duration} minutes.`,
      `Marking Scheme: +${opts.marks} for Correct, -${opts.negative} for Incorrect, 0 for Unattempted.`,
      opts.shift ? `Original paper: ${opts.shift}.` : 'Questions are shown in the original paper order.',
    ],
    author_name: OFFICIAL_AUTHOR,
    author_id: opts.uid,
    is_public: true,
    marks_per_question: opts.marks,
    negative_marks: opts.negative,
    created_at: new Date().toISOString(),
  });

  // POST — compose a platform test from hand-picked banked questions. The paper
  // reaches every student through the normal test-series flow (isPublic row).
  app.post('/api/platform-content/tests', auth, limiter, async (req: Request, res) => {
    const uid = await requirePlatformAdmin(req);
    if (!uid) return nope(res);
    const db = getDb();
    if (!db) return bad(res, 'BACKEND_NOT_CONFIGURED', 'Backend available nahi hai.', 503);
    const title = sanitizeString(req.body?.title, 200).trim();
    const targetExam = sanitizeString(req.body?.targetExam, 60).trim();
    const testType = sanitizeString(req.body?.testType, 60).trim() || 'Full Mock';
    const subject = sanitizeString(req.body?.subject, 60).trim() || 'All';
    const duration = Math.min(360, Math.max(5, Number(req.body?.durationMinutes) || 180));
    const difficulty = sanitizeString(req.body?.difficulty, 20).trim() || 'Moderate';
    const ids: string[] = Array.isArray(req.body?.questionIds)
      ? (req.body.questionIds as unknown[]).slice(0, 300).map((x) => sanitizeString(x, 120)).filter(Boolean)
      : [];
    if (!title || !targetExam) return bad(res, 'BAD_REQUEST', 'Title aur target exam zaroori hai.');
    if (ids.length < 1) return bad(res, 'BAD_REQUEST', 'Kam se kam 1 question chuno.');

    const { data: qRows, error } = await db
      .from('questions')
      .select(Q_SELECT)
      .is('deleted_at', null)
      .in('id', ids);
    if (error) return bad(res, 'DB_ERROR', `Questions load nahi hue: ${String(error.message || '').slice(0, 120)}`, 500);
    if (!(qRows as unknown[])?.length) {
      // Not a server fault: the chosen questions are withdrawn or gone. Saying
      // "DB error" sent the admin hunting a problem that did not exist.
      return bad(res, 'QUESTIONS_UNAVAILABLE', 'Chune hue questions ab bank me live nahi hain (withdraw ho gaye?). Refresh karke dobara chunein.');
    }
    // Keep the admin's chosen order instead of whatever the database returned.
    const byId = new Map(((qRows as unknown[]) || []).map((r) => {
      const q = questionFromRow(r);
      return [q.id, q] as const;
    }));
    const questions = ids.map((id) => byId.get(id)).filter(Boolean) as ReturnType<typeof questionFromRow>[];
    const missing = ids.length - questions.length;

    const scheme = markingSchemeFor(targetExam, null);
    const test = buildTestRow({
      id: `test_pf_${Date.now()}`, title, questions, targetExam, testType, subject,
      duration, difficulty, uid, marks: scheme.marks, negative: scheme.negative,
    });
    const { error: tErr } = await db.from('tests').insert(test);
    if (tErr) return bad(res, 'DB_ERROR', `Test save nahi hua: ${String(tErr.message || '').slice(0, 120)}`, 500);
    // Link the questions to their paper — but NEVER steal a question that
    // already belongs to a PYQ paper. `test_id` is what groups "2025 Jan 22
    // Shift 1" in the PYQ explorer and what the scorer falls back to; a custom
    // mock built out of PYQs used to silently re-point all of them at itself
    // and break the original papers.
    const unlinkedIds = questions.map((q) => q.id);
    for (let i = 0; i < unlinkedIds.length; i += 100) {
      await db.from('questions').update({ test_id: test.id }).is('test_id', null).in('id', unlinkedIds.slice(i, i + 100));
    }
    res.json({
      ok: true,
      message: `"${title}" publish ho gaya — sab students ko Test Series me dikhega.${missing ? ` (${missing} question available nahi the.)` : ''}`,
      testId: test.id,
      questions: questions.length,
      missing,
    });
  });

  /**
   * POST papers — ONE CLICK builds the real paper(s) from the bank.
   *
   * Hand-ticking 75 checkboxes × 176 shifts was the blocker that made a
   * year/shift-wise PYQ product impossible from the console. Give this a scope
   * (exam + optionally year / shift) and it creates one `tests` row PER SHIFT,
   * in real paper order, with that year's marking scheme, and links every
   * question to its paper. Re-running it UPDATES the same paper (the id is
   * derived from exam+year+shift) instead of publishing duplicates.
   */
  app.post('/api/platform-content/papers', auth, limiter, async (req: Request, res) => {
    const uid = await requirePlatformAdmin(req);
    if (!uid) return nope(res);
    const db = getDb();
    if (!db) return bad(res, 'BACKEND_NOT_CONFIGURED', 'Backend available nahi hai.', 503);

    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const examType = sanitizeString(body.examType ?? body.exam, 60).trim();
    if (!examType) return bad(res, 'BAD_REQUEST', 'examType zaroori hai (jaise "JEE Main").');
    const yearFilter = finiteOrNull(body.year);
    const shiftFilter = sanitizeString(body.shift ?? body.shiftOrSet, Q_LIMITS.shift).trim();
    const dryRun = body.dryRun === true;
    // A single call may publish at most this many papers, so one click can
    // never lock the database for a whole year of imports.
    const maxPapers = Math.min(40, Math.max(1, Number(body.maxPapers) || 20));

    // PostgREST caps a response at ~1000 rows, and the old single `.limit(4000)`
    // both relied on that cap being raised AND truncated silently past it — a
    // 2000-question year published papers that were quietly MISSING questions.
    // Page instead, and refuse rather than build a partial paper.
    const SCAN_PAGE = 1000;
    const SCAN_CAP = 6000;
    const scanRows: unknown[] = [];
    let scanTruncated = false;
    for (let page = 0; page * SCAN_PAGE < SCAN_CAP; page += 1) {
      let query: any = db.from('questions').select(Q_SELECT).is('deleted_at', null).eq('exam_type', examType);
      if (yearFilter !== null) query = query.eq('year', Math.trunc(yearFilter));
      if (shiftFilter) query = query.eq('shift_or_set', shiftFilter);
      const { data, error } = await query.order('id', { ascending: true }).range(page * SCAN_PAGE, page * SCAN_PAGE + SCAN_PAGE - 1);
      if (error) return bad(res, 'DB_ERROR', `Questions load nahi hue: ${String(error.message || '').slice(0, 120)}`, 500);
      const got = (data as unknown[]) || [];
      scanRows.push(...got);
      if (got.length < SCAN_PAGE) break;
      if (scanRows.length >= SCAN_CAP) { scanTruncated = true; break; }
    }
    if (scanTruncated) {
      return bad(res, 'SCOPE_TOO_BIG', `Is scope me ${SCAN_CAP}+ questions hain — adhoora paper banane se accha hai year/shift filter lagayein.`);
    }

    const all = scanRows.map(questionFromRow);
    if (!all.length) return bad(res, 'EMPTY_SCOPE', 'Is scope me koi question nahi mila. Pehle import karein.');

    // Group by the real paper: exam + year + shift.
    const groups = new Map<string, ReturnType<typeof questionFromRow>[]>();
    all.forEach((q) => {
      const shift = q.shiftOrSet || (q.year ? `${q.year} ${examType}` : examType);
      const key = `${q.year ?? ''}|${shift}`;
      const arr = groups.get(key) || [];
      arr.push(q);
      groups.set(key, arr);
    });

    const planned = [...groups.entries()]
      .map(([key, questions]) => {
        const [yearRaw, shift] = key.split('|');
        const year = Number(yearRaw) || null;
        return { year, shift, questions: questions.sort(paperSort) };
      })
      .sort((a, b) => (b.year || 0) - (a.year || 0) || a.shift.localeCompare(b.shift));

    // Preview is read-only, so it must ALWAYS answer — the old order made
    // "Preview" on a broad scope fail with TOO_MANY_PAPERS, which is exactly
    // the moment the admin needs to see the list to pick a filter.
    if (dryRun) {
      return res.json({
        ok: true,
        dryRun: true,
        overLimit: planned.length > maxPapers,
        papers: planned.map((p) => ({ year: p.year, shift: p.shift, questions: p.questions.length })),
        message: planned.length > maxPapers
          ? `${planned.length} papers mile (${all.length} questions) — ek click me max ${maxPapers} banenge, filter laga kar build karein.`
          : `${planned.length} papers banenge (${all.length} questions).`,
      });
    }

    if (planned.length > maxPapers) {
      return bad(
        res,
        'TOO_MANY_PAPERS',
        `Is scope me ${planned.length} papers hain (max ${maxPapers} per click). Year ya shift filter lagayein.`
      );
    }

    // Which of these papers already exist? A rebuild must keep the original
    // created_at (and the row's place in every "newest first" list) instead of
    // pretending the 2019 paper was published today.
    const plannedIds = planned.map((paper) =>
      `test_pyq_${createHash('sha1').update(`${examType}|${paper.year ?? ''}|${paper.shift}`.toLowerCase()).digest('hex').slice(0, 20)}`
    );
    const existingCreatedAt = new Map<string, string>();
    for (let i = 0; i < plannedIds.length; i += 100) {
      const { data: existingTests } = await db.from('tests').select('id,created_at').in('id', plannedIds.slice(i, i + 100));
      ((existingTests as unknown[]) || []).forEach((r) => {
        const row = r as Record<string, unknown>;
        if (row.created_at) existingCreatedAt.set(String(row.id), String(row.created_at));
      });
    }

    const results: Array<{ testId: string; title: string; year: number | null; shift: string; questions: number }> = [];
    for (const paper of planned) {
      const scheme = markingSchemeFor(examType, paper.year);
      // Deterministic id → re-running refreshes the same paper.
      const testId = `test_pyq_${createHash('sha1').update(`${examType}|${paper.year ?? ''}|${paper.shift}`.toLowerCase()).digest('hex').slice(0, 20)}`;
      const title = paper.shift.toLowerCase().includes(String(paper.year ?? ''))
        ? `${examType} — ${paper.shift}`
        : `${examType} ${paper.year ?? ''} — ${paper.shift}`.replace(/\s+/g, ' ').trim();
      const row = buildTestRow({
        id: testId,
        title,
        questions: paper.questions,
        targetExam: examType,
        testType: 'PYQ Paper',
        subject: 'All',
        duration: scheme.duration,
        difficulty: 'Moderate',
        uid,
        marks: scheme.marks,
        negative: scheme.negative,
        year: paper.year,
        shift: paper.shift,
      });
      const keptCreatedAt = existingCreatedAt.get(testId);
      if (keptCreatedAt) (row as Record<string, unknown>).created_at = keptCreatedAt;
      const { error: upErr } = await (db as any).from('tests').upsert(row, { onConflict: 'id' });
      if (upErr) return bad(res, 'DB_ERROR', `Paper save fail: ${String(upErr.message || '').slice(0, 120)}`, 500);
      await db.from('questions').update({ test_id: testId }).in('id', paper.questions.map((q) => q.id));
      results.push({ testId, title, year: paper.year, shift: paper.shift, questions: paper.questions.length });
    }

    facetCache = null;
    res.json({
      ok: true,
      papers: results,
      message: `${results.length} paper${results.length === 1 ? '' : 's'} publish ho gaye (${all.length} questions) — Test Series me year/shift wise dikhenge.`,
    });
  });

  /**
   * POST — build ONE custom PYQ test from syllabus filters (years, subjects,
   * chapters, topics, difficulty, question type) instead of from a single
   * sitting.
   *
   * Why this is separate from `/papers`:
   *   - `/papers` replays a real shift and therefore SETS `questions.test_id`.
   *     A custom test must never do that: its questions already belong to
   *     their real paper, and stealing `test_id` would silently empty the
   *     original shift.
   *   - So a custom test lives entirely in the (answer-key-stripped) embedded
   *     `tests.questions` jsonb, which is what `loadScorablePaper` reads first.
   */
  app.post('/api/platform-content/custom-test', auth, limiter, async (req: Request, res) => {
    const uid = await requirePlatformAdmin(req);
    if (!uid) return nope(res);
    const db = getDb();
    if (!db) return bad(res, 'BACKEND_NOT_CONFIGURED', 'Backend available nahi hai.', 503);

    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    /** A filter list: trimmed, de-duplicated, capped, and sorted so the same
     *  selection always hashes to the same test id. */
    const list = (value: unknown, max: number, cap = 60): string[] => {
      const arr = Array.isArray(value) ? value : typeof value === 'string' && value.trim() ? [value] : [];
      return [...new Set(arr.map((v) => sanitizeString(v, max).trim()).filter(Boolean))].slice(0, cap).sort();
    };
    const numberList = (value: unknown, cap = 40): number[] => {
      const arr = Array.isArray(value) ? value : value === undefined || value === null || value === '' ? [] : [value];
      return [...new Set(arr.map((v) => finiteOrNull(v)).filter((n): n is number => n !== null).map(Math.trunc))]
        .slice(0, cap)
        .sort((a, b) => a - b);
    };

    const examType = sanitizeString(body.examType ?? body.exam, 60).trim();
    if (!examType) return bad(res, 'BAD_REQUEST', 'examType zaroori hai (jaise "JEE Main").');
    const years = numberList(body.years ?? body.year);
    const shifts = list(body.shifts ?? body.shift, Q_LIMITS.shift);
    const subjects = list(body.subjects ?? body.subject, 60);
    const chapters = list(body.chapters ?? body.chapter, 120, 120);
    const topics = list(body.topics ?? body.topic, 120, 120);
    const difficulties = list(body.difficulties ?? body.difficulty, 20);
    const types = list(body.questionTypes ?? body.questionType ?? body.type, 30)
      .filter((t) => CANON_TYPES.has(t));
    const count = Math.min(MAX_CUSTOM_TEST_QUESTIONS, Math.max(1, Number(body.count) || 30));
    const spread = body.spread !== false;
    const dryRun = body.dryRun === true;

    /**
     * A custom test built from "JEE Main" and nothing else is just a random
     * slice of the whole bank, which is never what the admin meant — and on a
     * 16 000-row bank it is an expensive accident. Demand one real filter.
     */
    if (!years.length && !shifts.length && !subjects.length && !chapters.length && !topics.length && !difficulties.length && !types.length) {
      return bad(res, 'SCOPE_REQUIRED', 'Kam se kam ek filter chuniye — year, subject, chapter, topic, difficulty ya question type.');
    }

    const SCAN_PAGE = 1000;
    const SCAN_CAP = 6000;
    const scanRows: unknown[] = [];
    let scanTruncated = false;
    for (let page = 0; page * SCAN_PAGE < SCAN_CAP; page += 1) {
      let query: any = db.from('questions').select(Q_SELECT).is('deleted_at', null).eq('exam_type', examType);
      if (years.length) query = query.in('year', years);
      if (shifts.length) query = query.in('shift_or_set', shifts);
      if (subjects.length) query = query.in('subject', subjects);
      if (chapters.length) query = query.in('chapter', chapters);
      if (topics.length) query = query.in('topic', topics);
      if (difficulties.length) query = query.in('difficulty', difficulties);
      if (types.length) query = query.in('question_type', types);
      const { data, error } = await query.order('id', { ascending: true }).range(page * SCAN_PAGE, page * SCAN_PAGE + SCAN_PAGE - 1);
      if (error) return bad(res, 'DB_ERROR', `Questions load nahi hue: ${String(error.message || '').slice(0, 120)}`, 500);
      const got = (data as unknown[]) || [];
      scanRows.push(...got);
      if (got.length < SCAN_PAGE) break;
      if (scanRows.length >= SCAN_CAP) { scanTruncated = true; break; }
    }
    if (scanTruncated) {
      return bad(res, 'SCOPE_TOO_BIG', `Is scope me ${SCAN_CAP}+ questions hain — thoda aur filter lagayein (year ya chapter).`);
    }

    const pool = scanRows.map(questionFromRow);
    if (!pool.length) return bad(res, 'EMPTY_SCOPE', 'In filters par koi question nahi mila.');

    /**
     * Picking the first N would hand back one chapter's worth of questions
     * whenever the pool is sorted by id. Round-robin across chapters instead,
     * deterministically (pool is already id-ordered), so the same filters
     * always produce the same paper — a re-run refreshes it, it does not
     * reshuffle under a student who is mid-attempt.
     */
    let chosen = pool;
    if (pool.length > count) {
      if (!spread) {
        chosen = pool.slice(0, count);
      } else {
        const buckets = new Map<string, ReturnType<typeof questionFromRow>[]>();
        pool.forEach((q) => {
          const key = `${q.subject}|${q.chapter}`;
          const arr = buckets.get(key) || [];
          arr.push(q);
          buckets.set(key, arr);
        });
        const keys = [...buckets.keys()].sort();
        const picked: ReturnType<typeof questionFromRow>[] = [];
        for (let round = 0; picked.length < count; round += 1) {
          let addedThisRound = false;
          for (const key of keys) {
            const bucket = buckets.get(key)!;
            if (round >= bucket.length) continue;
            picked.push(bucket[round]);
            addedThisRound = true;
            if (picked.length >= count) break;
          }
          if (!addedThisRound) break;
        }
        chosen = picked;
      }
    }
    chosen = chosen.slice().sort(paperSort);

    const breakdown = (key: 'subject' | 'chapter' | 'year') => {
      const m = new Map<string, number>();
      chosen.forEach((q) => {
        const v = String((q as Record<string, unknown>)[key] ?? '—');
        m.set(v, (m.get(v) || 0) + 1);
      });
      return [...m.entries()].map(([name, n]) => ({ name, count: n })).sort((a, b) => b.count - a.count).slice(0, 20);
    };

    const scheme = markingSchemeFor(examType, years.length === 1 ? years[0] : null);
    const marks = Math.min(10, Math.max(0, Number(body.marks) || scheme.marks));
    const negative = Math.min(10, Math.max(0, Number(body.negative) ?? scheme.negative));
    // Duration defaults to real exam pacing (~2.4 min/question), clamped the
    // same way the manual composer clamps it.
    const duration = Math.min(360, Math.max(5, Number(body.durationMinutes) || Math.round(chosen.length * 2.4) || 60));

    const describe = () => {
      const bits: string[] = [];
      if (years.length) bits.push(years.length === 1 ? String(years[0]) : `${years[0]}–${years[years.length - 1]}`);
      if (subjects.length) bits.push(subjects.join('/'));
      if (chapters.length) bits.push(chapters.length <= 2 ? chapters.join(' + ') : `${chapters.length} chapters`);
      else if (topics.length) bits.push(topics.length <= 2 ? topics.join(' + ') : `${topics.length} topics`);
      if (difficulties.length) bits.push(difficulties.join('/'));
      return bits.join(' · ');
    };
    const title = sanitizeString(body.title, 200).trim()
      || `${examType} Custom PYQ — ${describe() || 'Mixed'}`.replace(/\s+/g, ' ').trim();

    if (dryRun) {
      return res.json({
        ok: true,
        dryRun: true,
        pool: pool.length,
        selected: chosen.length,
        title,
        duration,
        totalMarks: chosen.length * marks,
        bySubject: breakdown('subject'),
        byChapter: breakdown('chapter'),
        byYear: breakdown('year'),
        message: `${pool.length} questions mile, ${chosen.length} chune gaye — "${title}".`,
      });
    }

    // Deterministic id from the filter spec + title: pressing Build twice
    // refreshes the same test instead of littering the test series.
    const spec = JSON.stringify({ examType, years, shifts, subjects, chapters, topics, difficulties, types, count, spread, title });
    const testId = `test_cpyq_${createHash('sha1').update(spec.toLowerCase()).digest('hex').slice(0, 20)}`;

    const { data: existing } = await db.from('tests').select('id,created_at').eq('id', testId).maybeSingle();

    const row = buildTestRow({
      id: testId,
      title,
      questions: chosen,
      targetExam: examType,
      testType: 'Custom PYQ',
      subject: subjects.length === 1 ? subjects[0] : 'All',
      duration,
      difficulty: difficulties.length === 1 ? difficulties[0] : 'Moderate',
      uid,
      marks,
      negative,
      year: years.length === 1 ? years[0] : null,
    });
    // Custom tests mix sittings, so the "original paper" line would be a lie.
    (row as Record<string, unknown>).instructions = [
      `Total duration is ${duration} minutes.`,
      `Marking Scheme: +${marks} for Correct, -${negative} for Incorrect, 0 for Unattempted.`,
      `Custom PYQ set: ${describe() || examType}. Questions asli papers se liye gaye hain.`,
    ];
    const keptCreatedAt = (existing as Record<string, unknown> | null)?.created_at;
    if (keptCreatedAt) (row as Record<string, unknown>).created_at = String(keptCreatedAt);

    const { error: upErr } = await (db as any).from('tests').upsert(row, { onConflict: 'id' });
    if (upErr) return bad(res, 'DB_ERROR', `Test save fail: ${String(upErr.message || '').slice(0, 120)}`, 500);

    res.json({
      ok: true,
      testId,
      title,
      questions: chosen.length,
      pool: pool.length,
      duration,
      totalMarks: chosen.length * marks,
      bySubject: breakdown('subject'),
      byChapter: breakdown('chapter'),
      byYear: breakdown('year'),
      updated: Boolean(keptCreatedAt),
      message: `"${title}" ${keptCreatedAt ? 'update' : 'publish'} ho gaya — ${chosen.length} questions, ${duration} min.`,
    });
  });

  /* ── Official notes / material → real marketplace rows ─────────────────── */

  app.post('/api/platform-content/notes', auth, limiter, async (req: Request, res) => {
    const uid = await requirePlatformAdmin(req);
    if (!uid) return nope(res);
    const db = getDb();
    if (!db) return bad(res, 'BACKEND_NOT_CONFIGURED', 'Backend available nahi hai.', 503);
    const title = sanitizeString(req.body?.title, 200).trim();
    const contentType = sanitizeString(req.body?.contentType, 40).trim() || 'Notes';
    const tag = sanitizeString(req.body?.tag, 60).trim() || 'Official';
    const description = sanitizeString(req.body?.description, 4000).trim();
    const url = sanitizeString(req.body?.url, 600).trim();
    const subject = sanitizeString(req.body?.subject, 60).trim();
    const topics: string[] = Array.isArray(req.body?.topics) ? (req.body.topics as unknown[]).map((t) => sanitizeString(t, 80)) : [];
    const sections = Array.isArray(req.body?.sections)
      ? (req.body.sections as unknown[]).slice(0, 40).map((s) => {
          const sec = s as Record<string, unknown>;
          return {
            heading: sanitizeString(sec?.heading, 200),
            body: sanitizeString(sec?.body, 8000),
            points: Array.isArray(sec?.points) ? (sec.points as unknown[]).slice(0, 30).map((p) => sanitizeString(p, 500)) : [],
          };
        })
      : [];
    if (!title) return bad(res, 'BAD_REQUEST', 'Title zaroori hai.');
    if (!description && !url && !sections.length) return bad(res, 'BAD_REQUEST', 'Description, sections ya URL — kuch to content do.');
    // marketplace_items is snake_case (base schema + migration 033) — this
    // insert bypasses dataService's camelCase→snake_case mapping, so keys are
    // written snake_case here. `price` keeps its as-typed text (empty → the
    // column default 'Free'); NO tier logic anywhere.
    const item = {
      id: `res_pf_${Date.now()}`,
      title,
      tag,
      price: sanitizeString(req.body?.price, 24).trim() || 'Free',
      downloads: 0,
      rating: 0,
      author_name: OFFICIAL_AUTHOR,
      author_id: uid,
      created_at: new Date().toISOString(),
      content_type: contentType,
      url: url || undefined,
      description,
      topics,
      sections,
      subject: subject || undefined,
      audience: 'all',
      institution_id: '',
      is_official: true,
    };
    const { error } = await db.from('marketplace_items').insert(item);
    if (error) return bad(res, 'DB_ERROR', 'Material save nahi hua.', 500);
    res.json({ ok: true, message: `"${title}" publish ho gaya — Study Repository me sabko dikhega.` });
  });

  /* ── Purge ALL fake/demo data — platform admin only ─────────────────── */
  // POST /api/platform-admin/purge  body: { confirm: 'PURGE_ALL_FAKE', tables: [...] }
  // Deletes ALL rows from selected tables to get to honest zero state.
  // NEVER deletes auth.users — only app tables. Profiles purge keeps platform admin's own profile.
  app.post('/api/platform-admin/purge', auth, limiter, async (req: Request, res) => {
    const adminId = await requirePlatformAdmin(req);
    if (!adminId) return nope(res);
    const db = getDb();
    if (!db) return bad(res, 'BACKEND_NOT_CONFIGURED', 'Backend available nahi hai.', 503);
    const body = (req.body || {}) as Record<string, unknown>;
    const confirm = String(body.confirm || '').trim();
    if (confirm !== 'PURGE_ALL_FAKE') return bad(res, 'CONFIRM_REQUIRED', 'confirm=PURGE_ALL_FAKE bhejo.');
    const requested: string[] = Array.isArray(body.tables) ? (body.tables as unknown[]).map((t)=>String(t)) : ['questions','tests','marketplace_items','test_attempts'];
    const allowed = new Set(['questions','tests','marketplace_items','test_attempts','bookmarks','daily_goals','chat_messages','chat_channels','profiles','institution_profile','student_syllabus_records']);
    const targets = requested.filter(t=>allowed.has(t));
    if (!targets.length) return bad(res, 'BAD_REQUEST', 'Koi valid table nahi.');
    const results: Record<string, { deleted: number; error?: string }> = {};
    for (const table of targets) {
      try {
        if (table === 'profiles') {
          // keep platform admin row, delete others — to avoid locking admin out
          const { error, count } = await (db as any).from(table).delete({ count: 'exact' }).neq('id', adminId);
          if (error) results[table] = { deleted: 0, error: error.message };
          else results[table] = { deleted: count || 0 };
        } else if (table === 'institution_profile') {
          const { error, count } = await (db as any).from(table).delete({ count: 'exact' }).neq('id', adminId);
          if (error) results[table] = { deleted: 0, error: error.message };
          else results[table] = { deleted: count || 0 };
        } else {
          const { error, count } = await (db as any).from(table).delete({ count: 'exact' }).neq('id', '__never__');
          if (error) results[table] = { deleted: 0, error: error.message };
          else results[table] = { deleted: count || 0 };
        }
      } catch (e:any) {
        results[table] = { deleted: 0, error: String(e?.message || e) };
      }
    }
    res.json({ ok: true, message: 'Purge complete — ab DB zero se start hoga.', results });
  });

  /* ── Analytics — decide what content to add next ───────────────────────── */

  app.get('/api/platform-content/analytics', auth, limiter, async (req: Request, res) => {
    const uid = await requirePlatformAdmin(req);
    if (!uid) return nope(res);
    const db = getDb();
    if (!db) return bad(res, 'BACKEND_NOT_CONFIGURED', 'Analytics backend available nahi hai.', 503);
    const count = async (table: string, col = '*', eq?: [string, unknown]) => {
      let q = db.from(table).select(col, { count: 'exact', head: true });
      if (eq) q = q.eq(eq[0], eq[1] as never);
      const { count: c } = await q;
      return c || 0;
    };
    const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
    const [
      students, teachers, institutes, connectedStudents,
      attempts, attempts30, questions, officialItems, teacherItems, totalDownloads,
    ] = await Promise.all([
      count('profiles', '*', ['role', 'student']),
      count('profiles', '*', ['role', 'teacher']),
      count('institution_profile'),
      // connected = kisi institute se juda student (institutionLinks ka hi rule:
      // institution_id set hai aur 'indep' nahi hai).
      db.from('profiles').select('id', { count: 'exact', head: true })
        .eq('role', 'student')
        .not('institution_id', 'is', null)
        .neq('institution_id', 'indep')
        .then((r: any) => r.count || 0),
      count('test_attempts'),
      db.from('test_attempts').select('id', { count: 'exact', head: true }).gte('completed_at', since).then((r: any) => r.count || 0),
      db.from('questions').select('id', { count: 'exact', head: true }).is('deleted_at', null).then((r: any) => r.count || 0),
      count('marketplace_items', '*', ['is_official', true]),
      db.from('marketplace_items').select('id', { count: 'exact', head: true }).eq('is_official', false).then((r: any) => r.count || 0),
      db.from('marketplace_items').select('downloads').then((r: any) => ((r.data as any[]) || []).reduce((a, b) => a + (Number(b.downloads) || 0), 0)),
    ]);
    // Attempts by exam + activity buckets (kaun kitna active hai → paid-plan
    // targeting BAAD me; ab sirf aggregates, koi personal data nahi).
    const [{ data: byExamRows }, { data: buckets }, { data: topTests }] = await Promise.all([
      db.from('test_attempts').select('target_exam'),
      db.from('test_attempts').select('user_id'),
      db.from('test_attempts').select('test_id,test_title'),
    ]);
    const examCounts: Record<string, number> = {};
    ((byExamRows as unknown[]) || []).forEach((r) => {
      const ex = String((r as Record<string, unknown>).target_exam || 'Unknown');
      examCounts[ex] = (examCounts[ex] || 0) + 1;
    });
    const perUser: Record<string, number> = {};
    ((buckets as unknown[]) || []).forEach((r) => {
      const u = String((r as Record<string, unknown>).user_id || '?');
      perUser[u] = (perUser[u] || 0) + 1;
    });
    const bucket = { zero: 0, light: 0, active: 0, heavy: 0 };
    for (const n of Object.values(perUser)) {
      if (n === 0) bucket.zero++;
      else if (n <= 5) bucket.light++;
      else if (n <= 25) bucket.active++;
      else bucket.heavy++;
    }
    const testCounts: Record<string, { title: string; count: number }> = {};
    ((topTests as unknown[]) || []).forEach((r) => {
      const row = r as Record<string, unknown>;
      const id = String(row.test_id || '?');
      testCounts[id] = testCounts[id] || { title: String(row.test_title || id), count: 0 };
      testCounts[id].count++;
    });
    res.json({
      ok: true,
      analytics: {
        students,
        independentStudents: Math.max(0, students - connectedStudents),
        connectedStudents,
        teachers,
        institutes,
        attempts,
        attempts30,
        questions,
        officialItems,
        teacherItems,
        totalDownloads,
        attemptsByExam: examCounts,
        userActivityBuckets: bucket,
        topTests: Object.entries(testCounts)
          .map(([id, v]) => ({ id, title: v.title, attempts: v.count }))
          .sort((a, b) => b.attempts - a.attempts)
          .slice(0, 8),
      },
    });
  });
}
