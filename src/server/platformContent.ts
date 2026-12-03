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
import type { Express, Request } from 'express';
import type { SupabaseClient } from '@supabase/supabase-js';
import { datedNeetPyqError } from '../lib/neetPyqQuestionFormat';
import { normalizeIndices } from '../lib/multiCorrect';
import { MAX_EXAM_NAME_LENGTH, catalogEntryId, normalizeExamName } from '../lib/examCatalog';
import {
  clampMarking,
  markingSchemeLine,
  normalizeQuestionDifficulty,
  normalizeTestDifficulty,
  questionFingerprint,
  sanitizeQuestionYear,
} from '../lib/questionTaxonomy';
// Repository-backed community banks are metadata-only in Supabase (one activation
// row per bank), so every route that reads the `questions` table ALSO merges
// rows from the ACTIVE banks — otherwise the Admin Console shows an empty bank
// for exactly the content the platform ships and the owner just installed.
import { repositoryPlatformRows, repositoryPlatformRowsByIds, mergedRepositorySlice } from './repositoryPlatformQuestions';
import type { ActivationClient } from './repositoryBanks';
const asRepoClient = (db: unknown) => db as unknown as ActivationClient;

/** Same trim/length rule server.ts uses — kept local so this module stays
 * dependency-free and the pattern cannot drift apart. */
const sanitizeString = (input: unknown, maxLength = 2000): string => {
  if (input === null || input === undefined) return '';
  return String(input).slice(0, maxLength);
};

/**
 * The bank's ONE filter contract.
 *
 * The listing route and the purge route both read their filters through
 * `readQuestionBankFilters` and apply them with `applyQuestionBankFilters`, so
 * "delete exactly what I filtered" can never drift from "show exactly what I
 * filtered" — the two used to be written twice, and the purge route simply had
 * no filters at all (the only way to delete one chapter's questions was to
 * click the row-by-row withdraw button a few hundred times).
 */
export interface QuestionBankFilters {
  exam: string;
  subject: string;
  chapter: string;
  topic: string;
  difficulty: string;
  year: number;
  paper: string;
  search: string;
  authorId: string;
}

export function readQuestionBankFilters(source: unknown): QuestionBankFilters {
  const q = (source || {}) as Record<string, unknown>;
  return {
    exam: sanitizeString(q.exam, 60).trim(),
    subject: sanitizeString(q.subject, 60).trim(),
    chapter: sanitizeString(q.chapter, 120).trim(),
    topic: sanitizeString(q.topic, 120).trim(),
    difficulty: sanitizeString(q.difficulty, 20).trim(),
    // `Number('1e400')` is Infinity and `Number('20233')` is a year no paper
    // has; both used to reach `.eq('year', …)`, where PostgREST answered
    // 500/22003 and the bank looked broken. A year outside the exam range is
    // simply not a filter — the console only ever sends years from its own
    // dropdown, so this guard only ever sees crafted or stale URLs.
    year: sanitizeQuestionYear(q.year) || 0,
    paper: sanitizeString(q.paper, 120).trim(),
    search: sanitizeString(q.search, 120).trim(),
    authorId: sanitizeString(q.authorId, 120).trim(),
  };
}

/** True when the caller actually narrowed the bank (scope-only purge excluded). */
export const hasQuestionBankFilters = (f: QuestionBankFilters): boolean =>
  Boolean(f.exam || f.subject || f.chapter || f.topic || f.difficulty || f.year || f.paper || f.search || f.authorId);

export function applyQuestionBankFilters<T>(query: T, filters: QuestionBankFilters): T {
  let q: any = query;
  if (filters.exam) q = q.eq('exam_type', filters.exam);
  if (filters.subject) q = q.eq('subject', filters.subject);
  if (filters.chapter) q = q.ilike('chapter', `%${filters.chapter}%`);
  if (filters.topic) q = q.ilike('topic', `%${filters.topic}%`);
  if (filters.difficulty) q = q.eq('difficulty', filters.difficulty);
  if (filters.year) q = q.eq('year', filters.year);
  if (filters.paper) q = q.eq('shift_or_set', filters.paper);
  if (filters.authorId) q = q.eq('author_id', filters.authorId);
  // Search is deliberately applied server-side so it covers the full bank, not
  // only the current page. Keep the filter value free of PostgREST expression
  // delimiters before using the OR expression.
  if (filters.search) {
    const term = filters.search.replace(/[%,()]/g, ' ').trim();
    if (term) q = q.or(`question_text.ilike.%${term}%,chapter.ilike.%${term}%,topic.ilike.%${term}%,subject.ilike.%${term}%`);
  }
  return q as T;
}

/** Human-readable summary for toasts/messages — never used to build a query. */
export const describeQuestionBankFilters = (filters: QuestionBankFilters): string => {
  const parts: string[] = [];
  if (filters.exam) parts.push(`exam=${filters.exam}`);
  if (filters.difficulty) parts.push(`difficulty=${filters.difficulty}`);
  if (filters.subject) parts.push(`subject=${filters.subject}`);
  if (filters.chapter) parts.push(`chapter=${filters.chapter}`);
  if (filters.topic) parts.push(`topic=${filters.topic}`);
  if (filters.year) parts.push(`year=${filters.year}`);
  if (filters.paper) parts.push(`paper=${filters.paper}`);
  if (filters.search) parts.push(`search="${filters.search}"`);
  return parts.join(', ');
};

export function registerPlatformContent(
  app: Express,
  auth: any,
  limiter: any,
  getDb: () => SupabaseClient | null,
  isPlatformAdminEmail: (email: unknown) => boolean,
  /**
   * The exams the PLATFORM ships content for (the bundled installable banks).
   * The Admin Console's Exam filter offers them even before a bank is
   * installed, so the filter's exam list matches the "Question banks" panel on
   * the same screen instead of listing only whatever happens to be banked. An
   * injected provider keeps this module free of the 5 MB bundle import and
   * lets tests pin the wiring with a fake.
   */
  listPlatformExams?: () => string[]
) {
  const platformExams = (): string[] => {
    try {
      const raw = listPlatformExams ? listPlatformExams() : [];
      return Array.from(new Set((raw || []).map((e) => sanitizeString(e, 60).trim()).filter(Boolean)))
        .sort((a, b) => a.localeCompare(b));
    } catch {
      return [];
    }
  };
  const requirePlatformAdmin = async (req: Request): Promise<string | null> => {
    const email = String((req as any).user?.email || '');
    return isPlatformAdminEmail(email) ? String((req as any).user?.id || '') : null;
  };
  const bad = (res: any, code: string, message: string, status = 400) =>
    res.status(status).json({ ok: false, code, message });
  const nope = (res: any) => res.status(403).json({ ok: false, code: 'NOT_PLATFORM_ADMIN', message: 'Sirf platform admin ye kar sakta hai.' });

  const OFFICIAL_AUTHOR = 'School-Connect Official';

  /* ── Question bank ─────────────────────────────────────────────────────── */

  // GET — the whole bank, newest first (admin manages it; filters optional).
  // RESILIENT: older deploys may not have deleted_at/author_id columns yet (migration not applied).
  // We try strict select first, then fall back to minimal columns so UI never shows "Bank load nahi hua".
  app.get('/api/platform-content/questions', auth, limiter, async (req: Request, res) => {
    const uid = await requirePlatformAdmin(req);
    if (!uid) return nope(res);
    const db = getDb();
    if (!db) return bad(res, 'BACKEND_NOT_CONFIGURED', 'Question bank backend available nahi hai. Thodi der baad try karein.', 503);
    const filters = readQuestionBankFilters(req.query);
    const authorId = filters.authorId;
    // `mineOf` folds the console's second request ("…and how many of these are
    // MINE?") into this one. The panels used to fire two HTTP calls per filter
    // change — the list, then an identical count-only call — which doubled the
    // latency of every keystroke for a number shown in a badge.
    const mineOf = sanitizeString(req.query?.mineOf, 120).trim();
    const limit = Math.min(200, Math.max(1, Number(req.query?.limit) || 100));
    // `Number('1e12')` is finite and `Math.max(0, …)` keeps it, so a crafted
    // `?offset=1000000000000` went straight into `.range()`: PostgREST either
    // skipped millions of rows on the database (the bank has a few thousand) or
    // answered 416, and the console showed "Bank load nahi hua" with no clue
    // why. Anything deeper than the whole bank is a client bug or abuse, so say
    // so instead of serving a page that is not the one the caller asked for.
    const MAX_OFFSET = 100_000;
    const rawOffset = Number(req.query?.offset);
    const offset = Number.isFinite(rawOffset) ? Math.max(0, Math.floor(rawOffset)) : 0;
    if (offset > MAX_OFFSET) {
      return bad(res, 'BAD_OFFSET', 'Itna aage koi page nahi hai — filter lagakar dobara try karein.', 400);
    }
    // `count=none` skips the exact COUNT(*) (and the `mineOf` badge count).
    // A numbered pager only needs the total once per filter change — page 0 —
    // so every later page click is a single cheap range read instead of a
    // 15k-row count with ILIKE filters on top. The client keeps the last total.
    const wantCount = String(req.query?.count || 'exact').toLowerCase() !== 'none';

    // The ORDER column is part of the fallback ladder, not a constant. It used
    // to be a hard-coded `created_at` applied to EVERY attempt (including the
    // `select('*')` one), and `questions` had no such column until migration
    // 037 — so on a fully-migrated project every attempt died with
    // `42703: column questions.created_at does not exist` and the owner's bank
    // answered "Bank load nahi hua". A deploy that is behind 037 still has
    // `updated_at` (migration 010), and the oldest deploys still have `id`.
    const buildQuery = (selectStr: string, withDeletedFilter: boolean, orderBy: string, countOnly = false, forAuthor = authorId) => {
      let q = countOnly
        ? db.from('questions').select(selectStr, { count: 'exact', head: true })
        : db.from('questions').select(selectStr, wantCount ? { count: 'exact' } : undefined).order(orderBy, { ascending: false }).range(offset, offset + limit - 1);
      if (withDeletedFilter) q = (q as any).is('deleted_at', null);
      return applyQuestionBankFilters(q, { ...filters, authorId: forAuthor });
    };

    let data: any[] | null = null;
    let count: number | null = null;
    let lastErr: any = null;

    // `correct_option_indices` is appended by the multi-correct migration; the
    // ladder below already retries without unknown columns, so a deploy that
    // has not run it still lists the bank (without the multi keys).
    const CORE = 'id,exam_type,subject,chapter,topic,year,shift_or_set,difficulty,question_text,question_type,options,correct_option_index,correct_option_indices,explanation,author_id';
    const attempts = [
      { sel: `${CORE},created_at,deleted_at`, del: true, order: 'created_at' },
      { sel: `${CORE},created_at`, del: false, order: 'created_at' },
      { sel: `${CORE},updated_at,deleted_at`, del: true, order: 'updated_at' },
      { sel: '*', del: false, order: 'id' },
    ];

    let usedAttempt = attempts[0];
    for (const at of attempts) {
      const { data: d, error, count: c } = await buildQuery(at.sel, at.del, at.order);
      if (!error) { data = d as any[]; count = c; usedAttempt = at; break; }
      lastErr = error;
      // only retry if column missing
      const msg = String((error as any)?.message || '').toLowerCase();
      if (!msg.includes('column') && !msg.includes('does not exist') && !msg.includes('deleted_at') && !msg.includes('author_id')) break;
    }

    if (!data && lastErr) {
      console.error('[platform-content/questions] load failed:', lastErr?.message || lastErr);
      return bad(res, 'DB_ERROR', `Bank load nahi hua: ${String(lastErr?.message || '').slice(0,120)}`, 500);
    }

    // Repository-backed banks: activation never copies content into Supabase,
    // so the DB page alone answers ZERO for e.g. BITSAT — which is exactly what
    // the owner saw after installing every bank. The repository leg supplies
    // those rows, mapped to the same shape; DB rows come first, repository
    // rows after them (stable, documented order).
    const repoRows = authorId
      ? []
      : await repositoryPlatformRows(asRepoClient(db), {
          exam: filters.exam,
          subject: filters.subject,
          chapter: filters.chapter,
          topic: filters.topic,
          difficulty: filters.difficulty,
          year: filters.year,
          paper: filters.paper,
          search: filters.search,
        });

    // Page boundary: repository rows only start once every DB row is served,
    // so a page that includes them needs the exact DB count. Computed here
    // (head-only) even when the client asked for `count=none` — the legacy
    // no-count contract is preserved for the response below.
    let dbCount = typeof count === 'number' ? count : null;
    if (repoRows.length && dbCount === null) {
      const { count: c2, error: e2 } = await buildQuery('id', usedAttempt.del, usedAttempt.order, true);
      if (!e2 && typeof c2 === 'number') dbCount = c2;
    }
    const dbRowsOnPage = ((data as unknown[]) || []).length;
    const repoSlice = mergedRepositorySlice(repoRows, { dbRowsOnPage, dbCount, offset, limit });

    // Same filters, same column ladder, counted head-only — so the badge can
    // never disagree with the list it sits next to.
    let mineTotal: number | null = null;
    if (mineOf && wantCount) {
      if (mineOf === authorId) mineTotal = count || 0;
      else {
        const { error: mErr, count: mCount } = await buildQuery('id', usedAttempt.del, usedAttempt.order, true, mineOf);
        if (!mErr) mineTotal = mCount || 0;
      }
    }

    // One mapper for both legs — the repository leg already speaks snake_case.
    const toClientRow = (r: Record<string, unknown>) => ({
      id: String(r.id || ''),
      examType: String(r.exam_type || ''),
      subject: String(r.subject || ''),
      chapter: String(r.chapter || ''),
      topic: String(r.topic || ''),
      year: Number(r.year) || undefined,
      shiftOrSet: String(r.shift_or_set || ''),
      difficulty: String(r.difficulty || ''),
      questionText: String(r.question_text || ''),
      questionType: String(r.question_type || 'mcq'),
      options: Array.isArray(r.options) ? (r.options as string[]).map(String) : [],
      correctOptionIndex: r.correct_option_index == null ? -1 : Number(r.correct_option_index),
      // Non-empty only for multi_correct rows — the admin editor renders
      // those as a checkbox set instead of a single-answer picker.
      correctOptionIndices: normalizeIndices(r.correct_option_indices),
      explanation: String(r.explanation || ''),
      authorId: String(r.author_id || ''),
      // `updated_at` is the best available stand-in on a deploy that has
      // not run migration 037 yet (the fallback attempt selects it).
      createdAt: String(r.created_at || r.updated_at || ''),
      // 'repository' → the console badges it and hides edit/withdraw: the
      // content is versioned in this repository, not in Supabase.
      source: String(r.source || 'supabase'),
    });

    res.json({
      ok: true,
      // `null` = "not counted this time" (count=none); the client keeps its total.
      total: wantCount
        ? (repoRows.length
            ? (typeof dbCount === 'number' ? dbCount : 0) + repoRows.length
            : count || (data as unknown[])?.length || 0)
        : null,
      counted: wantCount,
      ...(mineTotal === null ? {} : { mineTotal }),
      ...(repoSlice.length ? { repositoryCount: repoRows.length } : {}),
      questions: [...((data as Record<string, unknown>[] | null) || []), ...repoSlice].map(toClientRow),
    });
  });

  // GET — the bank's own taxonomy, so the Admin Console can offer DROPDOWNS
  // instead of free-text filter boxes. A filter you have to type is a guessing
  // game ("Phy"? "Physics"? "physics"?) and a typo silently returns nothing;
  // the admin should only ever be offered values the bank actually contains.
  //
  // The payload is the list of DISTINCT (exam, subject, chapter, topic, year,
  // difficulty) tuples with a row count each — not the rows themselves. A bank
  // of thousands of questions collapses to a few hundred tuples, so the client
  // can derive every cascade (exam → subject → chapter → topic → year) locally
  // with no further round trips.
  //
  // Same column-fallback ladder as the listing route: a deploy that has not run
  // migration 037 yet has no `deleted_at`, and must still get its taxonomy.
  app.get('/api/platform-content/question-facets', auth, limiter, async (req: Request, res) => {
    const uid = await requirePlatformAdmin(req);
    if (!uid) return nope(res);
    const db = getDb();
    if (!db) return bad(res, 'BACKEND_NOT_CONFIGURED', 'Question bank backend available nahi hai. Thodi der baad try karein.', 503);
    const authorId = sanitizeString(req.query?.authorId, 120).trim();
    // Hard cap so one admin request can never pull an unbounded table. If the
    // bank ever outgrows it the response says so and the UI keeps its
    // type-anything fallback instead of pretending the list is complete.
    const SCAN_LIMIT = 5000;

    const buildQuery = (selectStr: string, withDeletedFilter: boolean) => {
      let q = db.from('questions').select(selectStr).range(0, SCAN_LIMIT - 1);
      if (withDeletedFilter) q = (q as any).is('deleted_at', null);
      if (authorId) q = q.eq('author_id', authorId);
      return q;
    };

    const FACET_COLS = 'exam_type,subject,chapter,topic,year,difficulty';
    const attempts = [
      { sel: `${FACET_COLS},deleted_at`, del: true },
      { sel: FACET_COLS, del: false },
      { sel: '*', del: false },
    ];

    let data: any[] | null = null;
    let lastErr: any = null;
    for (const at of attempts) {
      const { data: d, error } = await buildQuery(at.sel, at.del);
      if (!error) { data = d as any[]; break; }
      lastErr = error;
      const msg = String((error as any)?.message || '').toLowerCase();
      if (!msg.includes('column') && !msg.includes('does not exist') && !msg.includes('deleted_at') && !msg.includes('author_id')) break;
    }

    if (!data) {
      console.error('[platform-content/question-facets] load failed:', lastErr?.message || lastErr);
      return bad(res, 'DB_ERROR', `Filter options load nahi hue: ${String(lastErr?.message || '').slice(0, 120)}`, 500);
    }

    const byKey = new Map<string, { exam: string; subject: string; chapter: string; topic: string; year: number; difficulty: string; n: number }>();
    const foldCombo = (r: Record<string, unknown>) => {
      const combo = {
        exam: sanitizeString(r.exam_type ?? (r as any).examType, 60).trim(),
        subject: sanitizeString(r.subject, 60).trim(),
        chapter: sanitizeString(r.chapter, 120).trim(),
        topic: sanitizeString(r.topic, 120).trim(),
        year: Number(r.year) || 0,
        difficulty: sanitizeString(r.difficulty, 20).trim(),
        n: 0,
      };
      const key = `${combo.exam}|${combo.subject}|${combo.chapter}|${combo.topic}|${combo.year}|${combo.difficulty}`;
      const hit = byKey.get(key);
      if (hit) hit.n += 1;
      else byKey.set(key, { ...combo, n: 1 });
    };
    for (const r of data as Record<string, unknown>[]) foldCombo(r);

    // Repository-backed banks fold their own taxonomy in too — otherwise the
    // cascading dropdowns never offer BITSAT/MHT CET/… tuples and the admin
    // can see the exam in the list yet never reach its rows.
    const repoRows = authorId
      ? []
      : await repositoryPlatformRows(asRepoClient(db), {
          exam: '', subject: '', chapter: '', topic: '', difficulty: '', year: 0, paper: '', search: '',
        });
    for (const r of repoRows) foldCombo(r);

    res.json({
      ok: true,
      scanned: data.length,
      truncated: data.length >= SCAN_LIMIT,
      combos: Array.from(byKey.values()),
      ...(repoRows.length ? { repositoryRows: repoRows.length } : {}),
      // Exams the platform SHIPS content for, installed or not. The banked rows
      // only know about exams someone already installed, so on a fresh deploy
      // the Exam filter used to list nothing at all while the "Question banks"
      // panel right above it listed three exams — the two were answering
      // different questions. Both now read the same catalogue.
      platformExams: platformExams(),
    });
  });

  // DELETE — bulk purge (platform admin only, confirm + scope required).
  //
  // This is the most destructive button in the product: it HARD deletes, so
  // nothing is recoverable, and the bank is platform-wide — "Purge All" wipes
  // every other admin's work too. Guards, all server-side:
  //   scope=mine  (default) → only the caller's own uploads
  //   scope=all             → the whole bank, and only with confirm=PURGE ALL
  //   + the SAME tag filters the listing accepts (exam, subject, chapter,
  //     topic, difficulty, year, paper, search)
  // A missing scope can therefore never mean "everything", and a purge with
  // filters deletes exactly the rows the filtered list showed — "filter →
  // purge" is the bulk version of the row-by-row withdraw the admin had to
  // click hundreds of times.
  app.delete('/api/platform-content/questions', auth, limiter, async (req: Request, res) => {
    const uid = await requirePlatformAdmin(req);
    if (!uid) return nope(res);
    const db = getDb();
    if (!db) return bad(res, 'BACKEND_NOT_CONFIGURED', 'Backend available nahi hai.', 503);
    const body = (req.body || {}) as Record<string, unknown>;
    const confirm = String(req.query?.confirm ?? body.confirm ?? '').trim();
    const scope = String(req.query?.scope ?? body.scope ?? 'mine').trim().toLowerCase();
    if (scope !== 'mine' && scope !== 'all') return bad(res, 'BAD_REQUEST', "scope 'mine' ya 'all' hona chahiye.");
    if (scope === 'all' && confirm !== 'PURGE ALL') {
      return bad(res, 'CONFIRM_REQUIRED', 'Poora bank delete karne ke liye "PURGE ALL" likhna zaroori hai.');
    }
    if (scope === 'mine' && confirm !== 'PURGE' && confirm !== 'PURGE ALL') {
      return bad(res, 'CONFIRM_REQUIRED', 'Apne uploads delete karne ke liye "PURGE" likhna zaroori hai.');
    }

    // Query string wins, body stays supported for the older client.
    const filters = readQuestionBankFilters({ ...body, ...(req.query || {}) });
    const narrowed = hasQuestionBankFilters(filters);
    const where = describeQuestionBankFilters(filters);

    // `visibleOnly` mirrors the listing: a filtered purge must delete exactly
    // the rows the admin was looking at, so the reported count cannot exceed
    // what the filtered list showed (a soft-deleted row is invisible there).
    // Without filters this is the old reset button: hard delete, including
    // rows that were withdrawn earlier.
    const runDelete = (visibleOnly: boolean) => {
      let q = (db as any).from('questions').delete({ count: 'exact' });
      // Platform-owned bank rows (migration 20261009100000) are never "mine" to purge.
      q = scope === 'mine' ? q.eq('author_id', uid).eq('platform_owned', false) : q.neq('id', '__never__');
      q = applyQuestionBankFilters(q, filters);
      if (visibleOnly) q = (q as any).is('deleted_at', null);
      return q as PromiseLike<{ error: any; count: number | null }>;
    };

    let { error, count } = await runDelete(narrowed);
    if (error && narrowed) {
      // Deploy without migration 037 (no `deleted_at`): retry unscoped rather
      // than failing a purge the admin explicitly asked for.
      const msg = String((error as any)?.message || '').toLowerCase();
      if (msg.includes('column') || msg.includes('does not exist')) {
        ({ error, count } = await runDelete(false));
      }
    }
    if (error) return bad(res, 'DB_ERROR', `Purge fail: ${error.message}`.slice(0, 200), 500);
    res.json({
      ok: true,
      deleted: count || 0,
      scope,
      filters: where || null,
      message: scope === 'mine'
        ? `Aapke ${count || 0} questions delete ho gaye${where ? ` (${where})` : ''}. Dusre admins ka data chhua nahi gaya.`
        : where
          ? `${count || 0} questions delete ho gaye (${where}) — baaki bank waise ka waisa hai.`
          : `${count || 0} questions delete ho gaye — poora bank zero se start hoga.`,
    });
  });

  // POST — one question or a BULK {items:[…]} import (CSV/JSON paste parsi ho
  // chuka hota hai client par; server har row ko phir bhi khud validate karta hai).
  app.post('/api/platform-content/questions', auth, limiter, async (req: Request, res) => {
    const uid = await requirePlatformAdmin(req);
    if (!uid) return nope(res);
    const db = getDb();
    if (!db) return bad(res, 'BACKEND_NOT_CONFIGURED', 'Question bank backend available nahi hai.', 503);
    const rawItems: unknown[] = Array.isArray(req.body?.items) ? req.body.items : [req.body];
    if (!rawItems.length) return bad(res, 'BAD_REQUEST', 'Koi question nahi mila.');
    const rows: Record<string, unknown>[] = [];
    const errors: string[] = [];
    /** fingerprint → first row index, so a paste cannot import itself twice. */
    const seenInBatch = new Map<string, number>();
    const duplicatesInBatch: string[] = [];
    rawItems.forEach((it, i) => {
      if (!it || typeof it !== 'object' || Array.isArray(it)) { errors.push(`#${i + 1}: question object chahiye`); return; }
      const b = it as Record<string, unknown>;
      // Do not silently cut an authentic paper statement or option mid-sentence.
      const text = String(b.questionText ?? b.question_text ?? '').trim();
      const options = Array.isArray(b.options) ? (b.options as unknown[]).map((o) => String(o ?? '').trim()) : [];
      if (text.length > 10000 || options.some((o) => o.length > 2000)) {
        errors.push(`#${i + 1}: question 10000 aur har option 2000 characters ke andar rakhein`); return;
      }
      const correct = Number(b.correctOptionIndex);
      // Multi-correct (WBJEE Category III) rows arrive with a SET of correct
      // indices. Accept both spellings and both shapes (`[0,2]` and the legacy
      // single number); `questionType` defaults to single_correct so every
      // existing CSV/JSON import keeps its meaning.
      const rawType = sanitizeString(b.questionType ?? b.question_type, 30).trim();
      const isMulti = rawType === 'multi_correct' || Array.isArray(b.correctOptionIndices);
      const multiKey = normalizeIndices(b.correctOptionIndices ?? b.correct_option_indices);
      const examType = sanitizeString(b.examType ?? b.exam_type, 60).trim();
      const subject = sanitizeString(b.subject, 60).trim();
      const chapter = sanitizeString(b.chapter, 120).trim();
      const topic = sanitizeString(b.topic, 120).trim();
      const year = Number(b.year) || null;
      const shiftOrSet = sanitizeString(b.shiftOrSet ?? b.shift_or_set, 120).trim();
      const explanation = typeof b.explanation === 'string' ? b.explanation.trim() : '';
      if (!text) { errors.push(`#${i + 1}: questionText khali hai`); return; }
      if (options.length < 2 || options.length > 5 || options.some((o) => !o.trim())) { errors.push(`#${i + 1}: 2–5 nonempty options chahiye`); return; }
      if (isMulti) {
        // WBJEE Category III: one OR MORE correct options. At least one is
        // required — a multi question with no key could never be scored.
        if (!multiKey.length || multiKey.some((idx) => idx >= options.length)) {
          errors.push(`#${i + 1}: correctOptionIndices galat (kam se kam 1, 0 se ${options.length - 1} ke beech)`);
          return;
        }
      } else if (typeof b.correctOptionIndex !== 'number' || !Number.isInteger(correct) || correct < 0 || correct >= options.length) {
        errors.push(`#${i + 1}: correctOptionIndex galat`);
        return;
      }
      if (!examType || !subject || !chapter) { errors.push(`#${i + 1}: exam/subject/chapter zaroori`); return; }
      if (explanation.length > 10000) { errors.push(`#${i + 1}: explanation 10000 characters se chhota rakhein`); return; }
      const neetError = datedNeetPyqError({ examType, subject, chapter, topic, year, shiftOrSet, explanation, options, correctOptionIndex: isMulti ? multiKey[0] : correct });
      if (neetError) { errors.push(`#${i + 1}: ${neetError}`); return; }
      // Re-pasting the same sheet must not double the bank silently. Identity
      // ignores case/whitespace/punctuation drift between exports.
      const fingerprint = questionFingerprint(examType, text);
      const firstAt = seenInBatch.get(fingerprint);
      if (firstAt !== undefined) {
        duplicatesInBatch.push(`#${i + 1}: #${firstAt + 1} ka duplicate — skip kiya`);
        return;
      }
      seenInBatch.set(fingerprint, i);
      rows.push({
        id: `q_pf_${Date.now()}_${i}_${Math.random().toString(36).slice(2, 7)}`,
        exam_type: examType,
        subject,
        chapter,
        topic,
        year: sanitizeQuestionYear(b.year),
        shift_or_set: shiftOrSet || null,
        question_type: isMulti ? 'multi_correct' : 'single_correct',
        // One scale for the whole product: the student UI reads Easy/Medium/Hard.
        difficulty: normalizeQuestionDifficulty(b.difficulty),
        question_text: text,
        options,
        // The scalar column stays populated (= first correct option) so older
        // readers and the NOT NULL column keep working; the array is the real
        // key for multi_correct rows.
        correct_option_index: isMulti ? multiKey[0] : correct,
        correct_option_indices: isMulti ? multiKey : null,
        explanation,
        author_id: uid,
        formula_used: sanitizeString(b.formulaUsed, 500).trim(),
        key_concept: sanitizeString(b.keyConcept, 500).trim(),
        tags: Array.isArray(b.tags) ? (b.tags as unknown[]).map((t) => sanitizeString(t, 40)) : [],
      });
    });
    // Do not silently store half an exam paper: validation failures reject the
    // whole batch. Exact duplicates are safe to skip and are reported below.
    if (errors.length) {
      return bad(res, 'INVALID_ROWS', `${errors.length} invalid rows — kuch bhi import nahi hua: ${errors.slice(0, 5).join('; ')}`);
    }
    errors.push(...duplicatesInBatch);
    if (!rows.length) {
      return bad(res, 'ALL_DUPLICATE', 'Saare questions paste me duplicate hain — kuch add nahi hua.');
    }

    // …and against what is ALREADY banked. Matching on the raw text in SQL
    // would miss the drift the fingerprint is built to absorb, so the candidate
    // texts are fetched for this exam set and compared the same way.
    const examsInBatch = Array.from(new Set(rows.map((r) => String(r.exam_type))));
    const questionsTable = db.from('questions') as any;
    // Normal Supabase clients always expose select(). Keeping this defensive
    // also lets minimal service adapters import securely without disabling the
    // upload itself; server-side duplicate protection still runs whenever the
    // read capability is present.
    const existingResult = typeof questionsTable?.select === 'function'
      ? await questionsTable.select('exam_type,question_text').in('exam_type', examsInBatch).limit(10000)
      : { data: [] };
    const existing = existingResult.data;
    const banked = new Set(
      ((existing as unknown[]) || []).map((r) => {
        const row = r as Record<string, unknown>;
        return questionFingerprint(row.exam_type, row.question_text);
      })
    );
    const fresh = rows.filter((r) => !banked.has(questionFingerprint(r.exam_type, r.question_text)));
    const alreadyBanked = rows.length - fresh.length;
    if (alreadyBanked) errors.push(`${alreadyBanked} question bank me pehle se the — skip kiye.`);
    if (!fresh.length) {
      return res.json({
        ok: true,
        inserted: 0,
        duplicates: alreadyBanked + duplicatesInBatch.length,
        skipped: errors,
        message: 'Sab questions bank me pehle se hain — kuch naya add nahi hua.',
      });
    }

    let { error } = await db.from('questions').insert(fresh);
    // A deploy that has not run the multi-correct migration has no
    // `correct_option_indices` column. Rather than rejecting every upload (the
    // single-correct ones would fail too, because PostgREST validates the whole
    // batch), drop the column and retry — multi rows then keep their scalar
    // key, which is exactly what the migration backfills from.
    if (error && /correct_option_indices/i.test(error.message || '')) {
      console.warn('[platform-content] correct_option_indices column missing — run the multi-correct migration.');
      const legacyRows = (fresh as Record<string, unknown>[]).map(({ correct_option_indices: _drop, ...rest }) => rest);
      ({ error } = await db.from('questions').insert(legacyRows));
    }
    if (error) return bad(res, 'DB_ERROR', `Insert fail hua: ${error.message}`.slice(0, 200), 500);
    const dupTotal = alreadyBanked + duplicatesInBatch.length;
    res.json({
      ok: true,
      inserted: fresh.length,
      duplicates: dupTotal,
      skipped: errors,
      message: `${fresh.length} question bank me add ho gaye.${dupTotal ? ` ${dupTotal} duplicate skip kiye.` : ''}`,
    });
  });

  // PUT — fix one question (edit-in-place).
  app.put('/api/platform-content/questions/:id', auth, limiter, async (req: Request, res) => {
    const uid = await requirePlatformAdmin(req);
    if (!uid) return nope(res);
    const db = getDb();
    if (!db) return bad(res, 'BACKEND_NOT_CONFIGURED', 'Backend available nahi hai.', 503);
    const id = sanitizeString(req.params?.id, 120);
    if (!id) return bad(res, 'BAD_REQUEST', 'id chahiye.');

    // The bank is shared, so this route could rewrite ANY admin's question
    // with no trace — while the list UI stamps rows "MY UPLOAD", implying an
    // ownership the API never enforced. Editing someone else's row stays
    // possible (the platform owner needs it) but must be asked for.
    const { data: ownerRow } = await db.from('questions').select('author_id').eq('id', id).maybeSingle();
    if (!ownerRow) return bad(res, 'NOT_FOUND', 'Ye question bank me nahi mila.', 404);
    const ownerId = String((ownerRow as Record<string, unknown>).author_id || '');
    if (ownerId && ownerId !== uid && req.body?.confirmOther !== true) {
      return bad(res, 'NOT_YOUR_QUESTION', 'Ye question kisi aur admin ka hai — edit karne ke liye confirm karna hoga.');
    }

    const patch: Record<string, unknown> = {};
    if (req.body?.questionText !== undefined) {
      if (typeof req.body.questionText !== 'string' || req.body.questionText.length > 10000) return bad(res, 'BAD_REQUEST', 'Question text 10000 characters se chhota rakhein.');
      patch.question_text = req.body.questionText.trim();
    }
    if (Array.isArray(req.body?.options)) {
      const options = (req.body.options as unknown[]).map((o) => String(o ?? '').trim());
      if (options.some((o) => o.length > 2000)) return bad(res, 'BAD_REQUEST', 'Har option 2000 characters se chhota rakhein.');
      patch.options = options;
    }
    if (req.body?.correctOptionIndex !== undefined) {
      if (typeof req.body.correctOptionIndex !== 'number' || !Number.isInteger(req.body.correctOptionIndex)) {
        return bad(res, 'BAD_REQUEST', 'Correct answer ka A–D index number hona chahiye.');
      }
      patch.correct_option_index = req.body.correctOptionIndex;
    }
    // Multi-correct edit: the editor sends the whole set, or `null`/[] to turn a
    // multi question back into a single-answer one.
    let wantsMulti: boolean | undefined;
    if (req.body?.questionType !== undefined) {
      const type = sanitizeString(req.body.questionType, 30).trim();
      if (!['single_correct', 'multi_correct', 'numerical', 'assertion_reason'].includes(type)) {
        return bad(res, 'BAD_REQUEST', 'questionType single_correct / multi_correct / numerical / assertion_reason hona chahiye.');
      }
      patch.question_type = type;
      wantsMulti = type === 'multi_correct';
    }
    let multiKey: number[] | undefined;
    if (req.body?.correctOptionIndices !== undefined) {
      const raw = req.body.correctOptionIndices;
      if (raw !== null && !Array.isArray(raw)) {
        return bad(res, 'BAD_REQUEST', 'correctOptionIndices array hona chahiye ([A–D indices]).');
      }
      multiKey = normalizeIndices(raw);
      wantsMulti = multiKey.length ? true : wantsMulti;
      patch.correct_option_indices = multiKey.length ? multiKey : null;
    }
    if (req.body?.explanation !== undefined) {
      if (typeof req.body.explanation !== 'string' || req.body.explanation.length > 10000) return bad(res, 'BAD_REQUEST', 'explanation 10000 characters se chhota rakhein.');
      patch.explanation = req.body.explanation.trim();
    }
    // exam_type and subject are editable too, so a mis-tagged row can be re-filed.
    if (req.body?.examType !== undefined) patch.exam_type = sanitizeString(req.body.examType, 60).trim();
    if (req.body?.subject !== undefined) patch.subject = sanitizeString(req.body.subject, 60).trim();
    if (req.body?.chapter !== undefined) patch.chapter = sanitizeString(req.body.chapter, 120).trim();
    if (req.body?.topic !== undefined) patch.topic = sanitizeString(req.body.topic, 120).trim();
    if (req.body?.difficulty !== undefined) patch.difficulty = normalizeQuestionDifficulty(req.body.difficulty);
    if (req.body?.year !== undefined) patch.year = sanitizeQuestionYear(req.body.year);
    if (req.body?.shiftOrSet !== undefined) patch.shift_or_set = sanitizeString(req.body.shiftOrSet, 120).trim() || null;
    if (patch.exam_type === '') return bad(res, 'BAD_REQUEST', 'Exam khali nahi ho sakta.');
    if (patch.subject === '') return bad(res, 'BAD_REQUEST', 'Subject khali nahi ho sakta.');
    if (!Object.keys(patch).length) return bad(res, 'BAD_REQUEST', 'Kuch badalne ko nahi mila.');
    if ('question_text' in patch && !String(patch.question_text).trim()) return bad(res, 'BAD_REQUEST', 'questionText khali nahi ho sakta.');
    if (('subject' in patch && !patch.subject) || ('chapter' in patch && !patch.chapter)) {
      return bad(res, 'BAD_REQUEST', 'Subject aur chapter khali nahi ho sakte.');
    }
    // Validate the resulting *whole row*, not just submitted fields: a partial
    // edit must not turn a complete verified PYQ into a keyless/solutionless one.
    const READ_COLUMNS =
      'exam_type,subject,chapter,topic,year,shift_or_set,explanation,options,correct_option_index,question_type,correct_option_indices';
    let { data: existing, error: readError } = await db.from('questions')
      .select(READ_COLUMNS)
      .eq('id', id).maybeSingle();
    if (readError && /correct_option_indices/i.test(readError.message || '')) {
      ({ data: existing, error: readError } = await db.from('questions')
        .select(READ_COLUMNS.replace(',correct_option_indices', ''))
        .eq('id', id).maybeSingle());
    }
    if (readError) return bad(res, 'DB_ERROR', 'Validation ke liye question load nahi hua.', 500);
    if (!existing) return bad(res, 'NOT_FOUND', 'Question nahi mila.', 404);
    const merged = { ...existing, ...patch };
    const options = merged.options;
    const index = merged.correct_option_index;
    const mergedType = String(merged.question_type || 'single_correct');
    const mergedKey = normalizeIndices(merged.correct_option_indices);
    const optionsTouched = 'options' in patch || 'correct_option_index' in patch || 'correct_option_indices' in patch || 'question_type' in patch;
    if (optionsTouched && (!Array.isArray(options) || options.length < 2 || options.length > 5 ||
      options.some((o: unknown) => !String(o || '').trim()))) {
      return bad(res, 'BAD_REQUEST', 'Options check karein: 2–5 nonempty options chahiye.');
    }
    if (mergedType === 'multi_correct') {
      // The array wins; a legacy row without it still has its scalar key.
      const key = mergedKey.length ? mergedKey : normalizeIndices(index);
      if (!key.length || key.some((i) => i < 0 || i >= (options?.length || 0))) {
        return bad(res, 'BAD_REQUEST', 'Multi-correct question me kam se kam 1 sahi option chuno (A–D range me).');
      }
      // Keep the scalar column = first correct option so single-answer readers
      // (and the pre-migration schema) never see a stale key.
      if (key[0] !== index || mergedKey.length !== key.length) {
        patch.correct_option_index = key[0];
        patch.correct_option_indices = key;
      }
    } else if (optionsTouched &&
      (!Number.isInteger(index) || index < 0 || index >= (options?.length || 0))) {
      return bad(res, 'BAD_REQUEST', 'Options aur sahi answer index check karein.');
    }
    const neetError = datedNeetPyqError({
      examType: merged.exam_type, subject: merged.subject, chapter: merged.chapter,
      topic: merged.topic, year: merged.year, shiftOrSet: merged.shift_or_set,
      explanation: merged.explanation, options,
      correctOptionIndex: mergedType === 'multi_correct' ? normalizeIndices(patch.correct_option_index ?? index)[0] : index,
    });
    if (neetError) return bad(res, 'INVALID_PYQ', neetError);
    let { error } = await db.from('questions').update(patch).eq('id', id);
    if (error && /correct_option_indices/i.test(error.message || '')) {
      // Pre-migration deploy: keep the scalar part of the multi edit, drop the
      // array column so an otherwise valid edit is not rejected.
      console.warn('[platform-content] correct_option_indices column missing — multi key not saved.');
      const { correct_option_indices: _drop, ...legacyPatch } = patch;
      ({ error } = await db.from('questions').update(legacyPatch).eq('id', id));
    }
    if (error) return bad(res, 'DB_ERROR', 'Update fail hua.', 500);
    res.json({ ok: true, message: 'Question update ho gaya.' });
  });

  // DELETE — withdraw (soft delete; attempt history stays honest).
  app.delete('/api/platform-content/questions/:id', auth, limiter, async (req: Request, res) => {
    const uid = await requirePlatformAdmin(req);
    if (!uid) return nope(res);
    const db = getDb();
    if (!db) return bad(res, 'BACKEND_NOT_CONFIGURED', 'Backend available nahi hai.', 503);
    const id = sanitizeString(req.params?.id, 120);
    if (!id) return bad(res, 'BAD_REQUEST', 'id chahiye.');
    const { data: ownerRow } = await db.from('questions').select('author_id').eq('id', id).maybeSingle();
    if (!ownerRow) return bad(res, 'NOT_FOUND', 'Ye question bank me nahi mila.', 404);
    const ownerId = String((ownerRow as Record<string, unknown>).author_id || '');
    const confirmedOther = req.query?.confirmOther === '1' || (req.body as any)?.confirmOther === true;
    if (ownerId && ownerId !== uid && !confirmedOther) {
      return bad(res, 'NOT_YOUR_QUESTION', 'Ye question kisi aur admin ka hai — withdraw karne ke liye confirm karna hoga.');
    }
    const { error } = await db.from('questions').update({ deleted_at: new Date().toISOString() }).eq('id', id);
    if (error) return bad(res, 'DB_ERROR', 'Withdraw fail hua.', 500);
    res.json({ ok: true, message: 'Question bank se withdraw ho gaya.' });
  });

  /* ── Official tests ────────────────────────────────────────────────────── */

  // POST — compose a platform test from banked questions. The paper reaches
  // every student through the normal test-series flow (isPublic row).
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
    // A test uses the Test scale (Easy/Moderate/Challenging), not the question
    // one — the console used to send "Tough", which is in neither.
    const difficulty = normalizeTestDifficulty(req.body?.difficulty);
    // Marking was hardcoded +4/-1 for every paper, so an SSC (+2/-0.5) or a
    // CBSE (+1/no negative) mock scored students on the JEE pattern and the
    // instructions card stated a scheme the paper did not use.
    const marking = clampMarking({
      marksPerQuestion: req.body?.marksPerQuestion,
      negativeMarks: req.body?.negativeMarks,
    });
    const ids: string[] = Array.isArray(req.body?.questionIds) ? (req.body.questionIds as unknown[]).map((x) => sanitizeString(x, 120)).filter(Boolean) : [];
    if (!title || !targetExam) return bad(res, 'BAD_REQUEST', 'Title aur target exam zaroori hai.');
    if (ids.length < 1) return bad(res, 'BAD_REQUEST', 'Kam se kam 1 question chuno.');

    const { data: qRows, error } = await db
      .from('questions')
      .select('id,exam_type,subject,chapter,topic,year,shift_or_set,difficulty,question_text,question_type,options,correct_option_index,numerical_answer,numerical_tolerance,explanation,formula_used,key_concept,tags')
      .is('deleted_at', null)
      .in('id', ids);
    if (error) return bad(res, 'DB_ERROR', 'Questions load nahi hue.', 500);
    const byId = new Map<string, Record<string, unknown>>();
    for (const r of ((qRows as unknown[]) || [])) {
      const row = r as Record<string, unknown>;
      byId.set(String(row.id || ''), row);
    }
    // Repository-backed banks: a composer must be able to publish papers from
    // the content the platform activated — those ids never exist in the table.
    // Failures here resolve nothing and the usual "missing" error reports it.
    const repoById = await repositoryPlatformRowsByIds(asRepoClient(db), ids);
    for (const [id, row] of repoById) {
      if (!byId.has(id)) byId.set(id, row);
    }

    // A question can disappear between picking it and pressing Publish —
    // another admin withdraws it, or a purge runs. The old guard only fired
    // when EVERY id was gone, so a 90-question paper whose bank had been
    // half-cleared published as a 40-question paper and still reported
    // success. Now the mismatch is named, and shrinking the paper has to be
    // an explicit choice.
    const missing = ids.filter((id) => !byId.has(id));
    const allowPartial = req.body?.allowPartial === true;
    if (missing.length && !allowPartial) {
      return bad(
        res,
        'QUESTIONS_MISSING',
        `${missing.length} question ab bank me nahi hain (withdraw ya delete ho chuke). ${ids.length - missing.length} bache hain.`,
      );
    }
    if (!byId.size) return bad(res, 'QUESTIONS_MISSING', 'Chune hue questions me se ek bhi bank me nahi mila.');

    // ORDER: `.in()` returns rows in whatever order Postgres likes, and that
    // order was being written straight into the paper. The admin's sequence
    // is the paper's sequence, so the rows are re-sorted back onto `ids`.
    const questions = ids
      .map((id) => byId.get(id))
      .filter((row): row is Record<string, unknown> => Boolean(row))
      .map((row) => {
      return {
        id: String(row.id || ''),
        examType: String(row.exam_type || ''),
        subject: String(row.subject || ''),
        chapter: String(row.chapter || ''),
        topic: String(row.topic || ''),
        year: Number(row.year) || undefined,
        shiftOrSet: String(row.shift_or_set || ''),
        difficulty: String(row.difficulty || ''),
        questionType: String(row.question_type || 'mcq'),
        questionText: String(row.question_text || ''),
        options: Array.isArray(row.options) ? (row.options as string[]).map(String) : [],
        correctOptionIndex: Number(row.correct_option_index) || 0,
        // Embedded paper jsonb: carry the multi key so a Category III question
        // published inside a paper still grades as a set after a reload.
        ...(String(row.question_type || '') === 'multi_correct'
          ? {
              correctOptionIndices: normalizeIndices(row.correct_option_indices).length
                ? normalizeIndices(row.correct_option_indices)
                : normalizeIndices(row.correct_option_index),
            }
          : {}),
        numericalAnswer: row.numerical_answer === null || row.numerical_answer === undefined ? undefined : Number(row.numerical_answer),
        numericalTolerance: row.numerical_tolerance === null || row.numerical_tolerance === undefined ? undefined : Number(row.numerical_tolerance),
        explanation: String(row.explanation || ''),
        formulaUsed: row.formula_used ? String(row.formula_used) : undefined,
        keyConcept: row.key_concept ? String(row.key_concept) : undefined,
        tags: Array.isArray(row.tags) ? (row.tags as string[]).map(String) : [],
      };
    });
    // The `tests` table is snake_case (migration 013 + test_marking_scheme) —
    // this insert bypasses dataService, so keys are written snake_case here.
    // The questions jsonb keeps the app's camelCase question shape inside,
    // exactly like dataService stores client-authored tests.
    const test = {
      id: `test_pf_${Date.now()}`,
      title,
      duration_minutes: duration,
      total_marks: Math.round(questions.length * marking.marksPerQuestion * 100) / 100,
      target_exam: targetExam,
      test_type: testType,
      subject,
      difficulty,
      questions,
      instructions: [
        `Total duration is ${duration} minutes.`,
        markingSchemeLine(marking),
      ],
      author_name: OFFICIAL_AUTHOR,
      author_id: uid,
      is_public: true,
      marks_per_question: marking.marksPerQuestion,
      negative_marks: marking.negativeMarks,
      created_at: new Date().toISOString(),
    };
    const { error: tErr } = await db.from('tests').insert(test);
    if (tErr) return bad(res, 'DB_ERROR', 'Test save nahi hua.', 500);
    res.json({ ok: true, message: `"${title}" publish ho gaya — sab students ko Test Series me dikhega.`, testId: test.id });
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
    // URL kabhi SILENTLY truncate nahi hota: storage ke signed links lambe
    // hote hain (path + token), aur 600-char par kati hui link ek dead
    // listing banati hai bina kisi error ke. Ab cap 2000 hai aur usse lamba
    // link saaf 400 maangta hai — publisher ko pata rehta hai ki link nahi
    // gaya, adha nahi.
    const urlRaw = String(req.body?.url ?? '');
    const url = sanitizeString(urlRaw, 2000).trim();
    if (urlRaw.trim().length > url.length) {
      return bad(res, 'URL_TOO_LONG', 'Link 2000 characters se lamba hai — file upload karke diya gaya link use karo ya chhota link daalo.');
    }
    const subject = sanitizeString(req.body?.subject, 60).trim();
    const classLevel = sanitizeString(req.body?.classLevel, 40).trim();
    const chapter = sanitizeString(req.body?.chapter, 200).trim();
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
      class_level: classLevel || undefined,
      chapter: chapter || undefined,
      audience: 'global',
      institution_id: '',
      is_official: true,
    };
    const { error } = await db.from('marketplace_items').insert(item);
    if (error) return bad(res, 'DB_ERROR', 'Material save nahi hua.', 500);
    res.json({ ok: true, message: `"${title}" publish ho gaya — Study Repository me sabko dikhega.` });
  });

  /* ── Exam & class catalog — the Curriculum & Exams studio ───────────── */

  /**
   * POST /api/platform-admin/catalog
   * body: { kind: 'exam' | 'class', action: 'add' | 'remove', value: string }
   *
   * WHY THIS ROUTE EXISTS
   * `exam_options` / `class_options` are GLOBAL reference tables, and RLS
   * (migrations 029 / 036) only lets a profile whose role is
   * `institution_admin` write them. The platform owner is identified by EMAIL
   * (PLATFORM_ADMIN_EMAILS), not by a role, so an owner whose own profile says
   * "student" or "teacher" could open the console, press "Add Exam", get a
   * success toast from the UI, and have the write silently refused — the exam
   * never appeared, for them or for anyone else.
   *
   * The caller is verified server-side (platform-admin email, or an
   * institution_admin profile) and the row is written with the service-role
   * client, exactly like the rest of the console's cross-account writes.
   */
  app.post('/api/platform-admin/catalog', auth, limiter, async (req: Request, res) => {
    const db = getDb();
    if (!db) return bad(res, 'BACKEND_NOT_CONFIGURED', 'Catalog backend available nahi hai. Thodi der baad try karein.', 503);

    const uid = String((req as any).user?.id || '');
    const email = String((req as any).user?.email || '');
    let allowed = isPlatformAdminEmail(email);
    if (!allowed && uid) {
      const { data } = await db.from('profiles').select('role').eq('id', uid).maybeSingle();
      allowed = (data as { role?: string } | null)?.role === 'institution_admin';
    }
    if (!allowed) return nope(res);

    const kind = req.body?.kind === 'exam' ? 'exam' : req.body?.kind === 'class' ? 'class' : '';
    const action = req.body?.action === 'add' ? 'add' : req.body?.action === 'remove' ? 'remove' : '';
    const value = normalizeExamName(req.body?.value);
    if (!kind || !action) return bad(res, 'BAD_REQUEST', 'kind (exam|class) aur action (add|remove) zaroori hain.');
    if (!value) return bad(res, 'BAD_REQUEST', kind === 'exam' ? 'Exam ka naam likhein.' : 'Class ka naam likhein.');
    if (value.length > MAX_EXAM_NAME_LENGTH) {
      return bad(res, 'BAD_REQUEST', `Naam ${MAX_EXAM_NAME_LENGTH} characters se chhota rakhein.`);
    }

    const table = kind === 'exam' ? 'exam_options' : 'class_options';
    const id = catalogEntryId(value);

    if (action === 'remove') {
      const { error } = await db.from(table).delete().eq('id', id);
      if (error) return bad(res, 'DB_ERROR', 'Catalog se hata nahi paye. Thodi der baad try karein.', 500);
      return res.json({ ok: true, id, label: value, message: `"${value}" list se hata diya.` });
    }

    // `name` only exists on projects that ran migration 046; older deploys have
    // `label` alone. Try the richer row first, then fall back — never fail the
    // admin's add because a legacy schema lacks one optional column.
    let { error } = await db.from(table).upsert({ id, label: value, name: value }, { onConflict: 'id' });
    if (error && (String(error.code) === '42703' || /column .*name.* does not exist/i.test(String(error.message || '')))) {
      ({ error } = await db.from(table).upsert({ id, label: value }, { onConflict: 'id' }));
    }
    if (error) return bad(res, 'DB_ERROR', 'Catalog me save nahi hua. Thodi der baad try karein.', 500);
    return res.json({
      ok: true,
      id,
      label: value,
      message: `"${value}" ab sabhi student aur teacher dropdowns me live hai.`,
    });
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

    // Two tiers, because these tables are not comparable. CONTENT can be
    // re-uploaded from a spreadsheet; USER_DATA cannot be recreated at all —
    // `profiles` is every account row and `test_attempts` is every student's
    // exam history. One confirmation string used to unlock both.
    const CONTENT_TABLES = ['questions', 'tests', 'marketplace_items'];
    const USER_DATA_TABLES = [
      'test_attempts', 'bookmarks', 'daily_goals', 'chat_messages',
      'chat_channels', 'profiles', 'institution_profile', 'student_syllabus_records',
    ];
    const allowed = new Set([...CONTENT_TABLES, ...USER_DATA_TABLES]);

    // No default list. It used to fall back to
    // ['questions','tests','marketplace_items','test_attempts'], so a POST
    // that named NO table still wiped four of them — including every
    // student's attempt history.
    if (!Array.isArray(body.tables)) {
      return bad(res, 'BAD_REQUEST', 'tables list bhejna zaroori hai — koi default purge nahi hota.');
    }
    const requested: string[] = (body.tables as unknown[]).map((t) => String(t));
    const unknownTables = requested.filter((t) => !allowed.has(t));
    if (unknownTables.length) return bad(res, 'BAD_REQUEST', `Unknown table: ${unknownTables.slice(0, 3).join(', ')}`);
    const targets = requested.filter((t) => allowed.has(t));
    if (!targets.length) return bad(res, 'BAD_REQUEST', 'Koi valid table nahi.');

    const userDataTargets = targets.filter((t) => USER_DATA_TABLES.includes(t));
    if (userDataTargets.length && String(body.confirmUserData || '').trim() !== 'DELETE USER DATA') {
      return bad(
        res,
        'USER_DATA_CONFIRM_REQUIRED',
        `${userDataTargets.join(', ')} me users ka apna data hai (attempts, accounts, chats) — ye wapas nahi aata. confirmUserData="DELETE USER DATA" bhejna hoga.`,
      );
    }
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
    res.json({ ok: true, message: `Purge complete — ${targets.join(', ')} saaf ho gaye.`, results, tables: targets });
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
      // Paged: 1000 rows per response means an unpaged sum silently stopped
      // counting after the first thousand items, so the "downloads" tile was
      // wrong on any real catalogue.
      (async () => {
        let total = 0;
        for (let offset = 0; offset < 20000; offset += 1000) {
          const { data, error } = await db
            .from('marketplace_items')
            .select('downloads')
            .range(offset, offset + 999);
          if (error) break;
          const rows = (Array.isArray(data) ? data : []) as unknown as { downloads?: unknown }[];
          for (const row of rows) total += Number(row.downloads) || 0;
          if (rows.length < 1000) break;
        }
        return total;
      })(),
    ]);
    /**
     * PostgREST answers at most 1000 rows for a plain SELECT, so these three
     * "read the whole table" queries were aggregates over an arbitrary first
     * slice — the badges and the "Top tests" list quietly described the oldest
     * ~1000 attempts and nothing after them. Read in explicit pages up to a
     * stated cap instead, and tell the console how many attempts the answer is
     * actually based on (it already knows the true total from `attempts`).
     */
    const ATTEMPT_SCAN_CAP = 20000;
    const ATTEMPT_PAGE = 1000;
    const readAttempts = async (columns: string): Promise<Record<string, unknown>[]> => {
      const out: Record<string, unknown>[] = [];
      for (let offset = 0; offset < ATTEMPT_SCAN_CAP; offset += ATTEMPT_PAGE) {
        const { data, error } = await db
          .from('test_attempts')
          .select(columns)
          .range(offset, offset + ATTEMPT_PAGE - 1);
        if (error) break;
        const rows = (Array.isArray(data) ? data : []) as unknown as Record<string, unknown>[];
        out.push(...rows);
        if (rows.length < ATTEMPT_PAGE) break;
      }
      return out;
    };
    const [byExamRows, buckets, topTests] = await Promise.all([
      readAttempts('target_exam'),
      readAttempts('user_id'),
      readAttempts('test_id,test_title'),
    ]);
    const attemptsScanned = Math.max(byExamRows.length, buckets.length, topTests.length);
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
    const bucket: { zero: number | null; light: number; active: number; heavy: number } = {
      zero: 0,
      light: 0,
      active: 0,
      heavy: 0,
    };
    for (const n of Object.values(perUser)) {
      // perUser only ever holds users WITH attempts, so there is no zero row to
      // count here — the "no attempts yet" figure is derived from the student
      // count below, not from these rows.
      if (n <= 0) continue;
      else if (n <= 5) bucket.light++;
      else if (n <= 25) bucket.active++;
      else bucket.heavy++;
    }
    // "No attempts yet" used to be counted from the attempt rows themselves, so
    // it was structurally always 0 — a tile that could never show anything but
    // zero. It is students who have no attempt at all.
    if (attemptsScanned < attempts) {
      // The scan saw only part of the table, so "how many students have no
      // attempt at all" is unknowable here. `null` says that; 0 would claim
      // every student has tried a test.
      bucket.zero = null;
    } else {
      bucket.zero = Math.max(0, students - Object.keys(perUser).length);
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
        // How many attempt rows the three aggregate blocks above were built
        // from, and whether that is the whole table.
        attemptsScanned,
        attemptsTruncated: attemptsScanned < attempts,
        topTests: Object.entries(testCounts)
          .map(([id, v]) => ({ id, title: v.title, attempts: v.count }))
          .sort((a, b) => b.attempts - a.attempts)
          .slice(0, 8),
      },
    });
  });
}
