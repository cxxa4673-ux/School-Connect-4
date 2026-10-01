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

  // GET — the whole bank, newest first (admin manages it; filters optional).
  // RESILIENT: older deploys may not have deleted_at/author_id columns yet (migration not applied).
  // We try strict select first, then fall back to minimal columns so UI never shows "Bank load nahi hua".
  app.get('/api/platform-content/questions', auth, limiter, async (req: Request, res) => {
    const uid = await requirePlatformAdmin(req);
    if (!uid) return nope(res);
    const db = getDb();
    if (!db) return bad(res, 'BACKEND_NOT_CONFIGURED', 'Question bank backend available nahi hai. Thodi der baad try karein.', 503);
    const exam = sanitizeString(req.query?.exam, 60).trim();
    const subject = sanitizeString(req.query?.subject, 60).trim();
    const chapter = sanitizeString(req.query?.chapter, 120).trim();
    const topic = sanitizeString(req.query?.topic, 120).trim();
    const difficulty = sanitizeString(req.query?.difficulty, 20).trim();
    const search = sanitizeString(req.query?.search, 120).trim();
    const authorId = sanitizeString(req.query?.authorId, 120).trim();
    const year = Number(req.query?.year) || 0;
    const limit = Math.min(200, Math.max(1, Number(req.query?.limit) || 100));
    const offset = Math.max(0, Number(req.query?.offset) || 0);

    // The ORDER column is part of the fallback ladder, not a constant. It used
    // to be a hard-coded `created_at` applied to EVERY attempt (including the
    // `select('*')` one), and `questions` had no such column until migration
    // 037 — so on a fully-migrated project every attempt died with
    // `42703: column questions.created_at does not exist` and the owner's bank
    // answered "Bank load nahi hua". A deploy that is behind 037 still has
    // `updated_at` (migration 010), and the oldest deploys still have `id`.
    const buildQuery = (selectStr: string, withDeletedFilter: boolean, orderBy: string) => {
      let q = db.from('questions').select(selectStr, { count: 'exact' }).order(orderBy, { ascending: false }).range(offset, offset + limit - 1);
      if (withDeletedFilter) q = (q as any).is('deleted_at', null);
      if (exam) q = q.eq('exam_type', exam);
      if (subject) q = q.eq('subject', subject);
      if (chapter) q = q.ilike('chapter', `%${chapter}%`);
      if (topic) q = q.ilike('topic', `%${topic}%`);
      if (difficulty) q = q.eq('difficulty', difficulty);
      if (year) q = q.eq('year', year);
      if (authorId) q = q.eq('author_id', authorId);
      // Search is deliberately applied server-side so it covers the full bank,
      // not only the current page. Keep the filter value free of PostgREST
      // expression delimiters before using the OR expression.
      if (search) {
        const term = search.replace(/[%,()]/g, ' ').trim();
        if (term) q = q.or(`question_text.ilike.%${term}%,chapter.ilike.%${term}%,topic.ilike.%${term}%,subject.ilike.%${term}%`);
      }
      return q;
    };

    let data: any[] | null = null;
    let count: number | null = null;
    let lastErr: any = null;

    const CORE = 'id,exam_type,subject,chapter,topic,year,difficulty,question_text,question_type,options,correct_option_index,explanation,author_id';
    const attempts = [
      { sel: `${CORE},created_at,deleted_at`, del: true, order: 'created_at' },
      { sel: `${CORE},created_at`, del: false, order: 'created_at' },
      { sel: `${CORE},updated_at,deleted_at`, del: true, order: 'updated_at' },
      { sel: '*', del: false, order: 'id' },
    ];

    for (const at of attempts) {
      const { data: d, error, count: c } = await buildQuery(at.sel, at.del, at.order);
      if (!error) { data = d as any[]; count = c; break; }
      lastErr = error;
      // only retry if column missing
      const msg = String((error as any)?.message || '').toLowerCase();
      if (!msg.includes('column') && !msg.includes('does not exist') && !msg.includes('deleted_at') && !msg.includes('author_id')) break;
    }

    if (!data && lastErr) {
      console.error('[platform-content/questions] load failed:', lastErr?.message || lastErr);
      return bad(res, 'DB_ERROR', `Bank load nahi hua: ${String(lastErr?.message || '').slice(0,120)}`, 500);
    }

    res.json({
      ok: true,
      total: count || (data as unknown[])?.length || 0,
      questions: ((data as unknown[]) || []).map((r) => {
        const row = r as Record<string, unknown>;
        return {
          id: String(row.id || ''),
          examType: String(row.exam_type || (row as any).examType || ''),
          subject: String(row.subject || ''),
          chapter: String(row.chapter || ''),
          topic: String(row.topic || ''),
          year: Number(row.year) || undefined,
          difficulty: String(row.difficulty || ''),
          questionText: String(row.question_text || (row as any).questionText || ''),
          questionType: String(row.question_type || (row as any).questionType || 'mcq'),
          options: Array.isArray(row.options) ? (row.options as string[]).map(String) : [],
          correctOptionIndex: Number(row.correct_option_index ?? (row as any).correctOptionIndex) || 0,
          explanation: String(row.explanation || ''),
          authorId: String(row.author_id || (row as any).authorId || ''),
          // `updated_at` is the best available stand-in on a deploy that has
          // not run migration 037 yet (the fallback attempt selects it).
          createdAt: String(row.created_at || row.updated_at || (row as any).createdAt || ''),
        };
      }),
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
    for (const r of data as Record<string, unknown>[]) {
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
    }

    res.json({
      ok: true,
      scanned: data.length,
      truncated: data.length >= SCAN_LIMIT,
      combos: Array.from(byKey.values()),
    });
  });

  // DELETE ALL — bulk purge bank (platform admin only, confirm required)
  app.delete('/api/platform-content/questions', auth, limiter, async (req: Request, res) => {
    const uid = await requirePlatformAdmin(req);
    if (!uid) return nope(res);
    const db = getDb();
    if (!db) return bad(res, 'BACKEND_NOT_CONFIGURED', 'Backend available nahi hai.', 503);
    const confirm = String((req.query?.confirm || (req.body as any)?.confirm || '')).trim();
    if (confirm !== 'PURGE') return bad(res, 'CONFIRM_REQUIRED', 'confirm=PURGE bhejo bulk delete ke liye.');
    // hard delete all (including soft-deleted)
    const { error, count } = await (db as any).from('questions').delete({ count: 'exact' }).neq('id', '__never__');
    if (error) return bad(res, 'DB_ERROR', `Purge fail: ${error.message}`.slice(0,200), 500);
    res.json({ ok: true, deleted: count || 0, message: `${count || 0} questions delete ho gaye.` });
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
    rawItems.forEach((it, i) => {
      const b = it as Record<string, unknown>;
      const text = sanitizeString(b.questionText ?? b.question_text, 2000).trim();
      const options = Array.isArray(b.options) ? (b.options as unknown[]).map((o) => sanitizeString(o, 500)) : [];
      const correct = Number(b.correctOptionIndex);
      const examType = sanitizeString(b.examType ?? b.exam_type, 60).trim();
      const subject = sanitizeString(b.subject, 60).trim();
      const chapter = sanitizeString(b.chapter, 120).trim();
      if (!text) { errors.push(`#${i + 1}: questionText khali hai`); return; }
      if (options.length < 2 || options.length > 5) { errors.push(`#${i + 1}: 2–5 options chahiye`); return; }
      if (!Number.isInteger(correct) || correct < 0 || correct >= options.length) { errors.push(`#${i + 1}: correctOptionIndex galat`); return; }
      if (!examType || !subject || !chapter) { errors.push(`#${i + 1}: exam/subject/chapter zaroori`); return; }
      rows.push({
        id: `q_pf_${Date.now()}_${i}_${Math.random().toString(36).slice(2, 7)}`,
        exam_type: examType,
        subject,
        chapter,
        topic: sanitizeString(b.topic, 120).trim(),
        year: Number(b.year) || null,
        question_type: 'mcq',
        difficulty: sanitizeString(b.difficulty, 20).trim() || 'Moderate',
        question_text: text,
        options,
        correct_option_index: correct,
        explanation: sanitizeString(b.explanation, 4000).trim(),
        author_id: uid,
        formula_used: sanitizeString(b.formulaUsed, 500).trim(),
        key_concept: sanitizeString(b.keyConcept, 500).trim(),
        tags: Array.isArray(b.tags) ? (b.tags as unknown[]).map((t) => sanitizeString(t, 40)) : [],
      });
    });
    if (!rows.length) return bad(res, 'ALL_INVALID', `Koi row valid nahi: ${errors.slice(0, 5).join('; ')}`);
    const { error } = await db.from('questions').insert(rows);
    if (error) return bad(res, 'DB_ERROR', `Insert fail hua: ${error.message}`.slice(0, 200), 500);
    res.json({ ok: true, inserted: rows.length, skipped: errors, message: `${rows.length} question bank me add ho gaye.` });
  });

  // PUT — fix one question (edit-in-place).
  app.put('/api/platform-content/questions/:id', auth, limiter, async (req: Request, res) => {
    const uid = await requirePlatformAdmin(req);
    if (!uid) return nope(res);
    const db = getDb();
    if (!db) return bad(res, 'BACKEND_NOT_CONFIGURED', 'Backend available nahi hai.', 503);
    const id = sanitizeString(req.params?.id, 120);
    if (!id) return bad(res, 'BAD_REQUEST', 'id chahiye.');
    const patch: Record<string, unknown> = {};
    if (req.body?.questionText !== undefined) patch.question_text = sanitizeString(req.body.questionText, 2000);
    if (Array.isArray(req.body?.options)) patch.options = (req.body.options as unknown[]).map((o) => sanitizeString(o, 500));
    if (req.body?.correctOptionIndex !== undefined) patch.correct_option_index = Number(req.body.correctOptionIndex);
    if (req.body?.explanation !== undefined) patch.explanation = sanitizeString(req.body.explanation, 4000);
    if (req.body?.chapter !== undefined) patch.chapter = sanitizeString(req.body.chapter, 120);
    if (req.body?.topic !== undefined) patch.topic = sanitizeString(req.body.topic, 120);
    if (req.body?.difficulty !== undefined) patch.difficulty = sanitizeString(req.body.difficulty, 20);
    if (req.body?.year !== undefined) patch.year = Number(req.body.year) || null;
    if (!Object.keys(patch).length) return bad(res, 'BAD_REQUEST', 'Kuch badalne ko nahi mila.');
    const { error } = await db.from('questions').update(patch).eq('id', id);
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
    const difficulty = sanitizeString(req.body?.difficulty, 20).trim() || 'Moderate';
    const ids: string[] = Array.isArray(req.body?.questionIds) ? (req.body.questionIds as unknown[]).map((x) => sanitizeString(x, 120)).filter(Boolean) : [];
    if (!title || !targetExam) return bad(res, 'BAD_REQUEST', 'Title aur target exam zaroori hai.');
    if (ids.length < 1) return bad(res, 'BAD_REQUEST', 'Kam se kam 1 question chuno.');

    const { data: qRows, error } = await db
      .from('questions')
      .select('id,exam_type,subject,chapter,topic,year,difficulty,question_text,question_type,options,correct_option_index,numerical_answer,numerical_tolerance,explanation,formula_used,key_concept,tags')
      .is('deleted_at', null)
      .in('id', ids);
    if (error || !(qRows as unknown[])?.length) return bad(res, 'DB_ERROR', 'Questions load nahi hue.', 500);
    const questions = ((qRows as unknown[]) || []).map((r) => {
      const row = r as Record<string, unknown>;
      return {
        id: String(row.id || ''),
        examType: String(row.exam_type || ''),
        subject: String(row.subject || ''),
        chapter: String(row.chapter || ''),
        topic: String(row.topic || ''),
        year: Number(row.year) || undefined,
        difficulty: String(row.difficulty || ''),
        questionType: String(row.question_type || 'mcq'),
        questionText: String(row.question_text || ''),
        options: Array.isArray(row.options) ? (row.options as string[]).map(String) : [],
        correctOptionIndex: Number(row.correct_option_index) || 0,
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
      total_marks: questions.length * 4,
      target_exam: targetExam,
      test_type: testType,
      subject,
      difficulty,
      questions,
      instructions: [
        `Total duration is ${duration} minutes.`,
        'Marking Scheme: +4 for Correct, -1 for Incorrect, 0 for Unattempted.',
      ],
      author_name: OFFICIAL_AUTHOR,
      author_id: uid,
      is_public: true,
      marks_per_question: 4,
      negative_marks: 1,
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
