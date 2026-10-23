/**
 * Syllabus authoring routes — "teacher ya admin kisi bhi class/exam ka syllabus
 * add kar sake".
 *
 * WHY THIS EXISTS
 * ---------------
 * The curriculum (`syllabus_chapters`) is SHARED content: what a teacher or an
 * admin publishes has to reach every student who studies that class and exam.
 * Two things stopped that from ever working:
 *
 *  1. RLS-only writes. Migrations 015/016 allow `teacher` / `institution_admin`
 *     profiles to write the table. The PLATFORM OWNER is identified by email
 *     (PLATFORM_ADMIN_EMAILS), not by a profile role, so the owner's own account
 *     was refused by RLS while the console claimed success.
 *
 *  2. The browser never wrote at all. `addSyllabusChapter` only touched React
 *     state + localStorage, so a chapter a teacher added on their laptop could
 *     never appear on a student's phone.
 *
 * Every write therefore goes through here: the caller is re-verified
 * server-side (platform-admin email, teacher, or institution admin) and the row
 * is written with the service-role client. Reading stays open to everyone —
 * `syllabus_select_all` in migration 047 — because the curriculum is not
 * private data.
 */
import type { Express, Request } from 'express';
import type { SupabaseClient } from '@supabase/supabase-js';
import { MAX_EXAM_NAME_LENGTH, normalizeExamName } from '../lib/examCatalog';

/** Every subject the studio offers. Mirrors SubjectName in the app types. */
const SUBJECTS = ['Physics', 'Chemistry', 'Mathematics', 'Biology', 'Science'] as const;
const CHAPTER_STATUSES = ['Not Started', 'In Progress', 'Completed', 'Needs Revision'] as const;
const MAX_TOPICS = 60;

const sanitize = (input: unknown, max = 200): string => String(input ?? '').trim().slice(0, max);

export interface SyllabusChapterRow {
  id: string;
  subject: string;
  name: string;
  standard_class: string;
  target_exam: string;
  exams: string[];
  weightage_percent: number;
  expected_questions: number;
  topics: {
    id: string;
    name: string;
    completed: boolean;
    difficulty: string;
    weightageLevel: string;
    /** Syllabus pill shown to students: in / reduced / out (CBSE-style updates). */
    syllabusStatus: string;
  }[];
  status: string;
  is_high_yield: boolean;
  formula_sheet_available: boolean;
  /** NULL = the shared platform syllabus. Set = this school's own copy. */
  institution_id?: string | null;
  /** Set on a school's copy: the platform chapter it came from. */
  source_chapter_id?: string | null;
}

/**
 * Validate + normalise one chapter coming from the studio.
 * Returns the DB row, or a human error string the UI can show verbatim.
 */
export function normalizeChapterPayload(
  raw: unknown
): { ok: true; row: SyllabusChapterRow } | { ok: false; error: string } {
  const body = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const id = sanitize(body.id, 120);
  const name = sanitize(body.name, MAX_EXAM_NAME_LENGTH * 2);
  const subject = sanitize(body.subject, 40);
  const standardClass = sanitize(body.standardClass ?? body.standard_class, 40);

  if (!id) return { ok: false, error: 'Chapter id missing — reload the studio and try again.' };
  if (!name) return { ok: false, error: 'Chapter ka naam likhein.' };
  if (!SUBJECTS.includes(subject as (typeof SUBJECTS)[number])) {
    return { ok: false, error: `Subject in me se ek hona chahiye: ${SUBJECTS.join(', ')}.` };
  }
  if (!standardClass) return { ok: false, error: 'Class chunein (e.g. Class 9, Class 12).' };

  // The chapter may belong to several exams (JEE Main + WBJEE + Boards). Accept
  // both the list and the single legacy `targetExam` field so older callers and
  // the CSV importer keep working.
  const rawExams = Array.isArray(body.exams) ? body.exams : body.targetExam ? [body.targetExam] : [];
  const exams = [...new Set(rawExams.map(normalizeExamName).filter((e) => e && e.length <= MAX_EXAM_NAME_LENGTH))];
  const targetExam = normalizeExamName(body.targetExam) || exams[0] || '';

  const rawTopics = Array.isArray(body.topics) ? body.topics : [];
  const topics = rawTopics
    .slice(0, MAX_TOPICS)
    .map((t, i) => {
      const topic = (t && typeof t === 'object' ? t : {}) as Record<string, unknown>;
      const topicName = sanitize(topic.name, 200);
      if (!topicName) return null;
      const difficulty = ['Easy', 'Medium', 'Hard'].includes(String(topic.difficulty))
        ? String(topic.difficulty)
        : 'Medium';
      // The "Reduced / Out of syllabus" pill the studio offers. Without this the
      // field round-tripped through jsonb as nothing: the author saw the pill on
      // their screen, the student never did.
      const topicStatus = String(topic.syllabusStatus ?? topic.syllabus_status ?? '');
      const syllabusStatus = ['in', 'reduced', 'out'].includes(topicStatus) ? topicStatus : 'in';
      return {
        id: sanitize(topic.id, 120) || `top_${id}_${i + 1}`,
        name: topicName,
        // Progress is the STUDENT's, never the author's. A chapter row is
        // shared by every student, so a tick that came from the author's own
        // screen must never be stored here — it would mark the topic complete
        // for the whole class. Student progress lives in
        // `student_syllabus_records` and is merged in on the client.
        completed: false,
        difficulty,
        weightageLevel: ['Low', 'Medium', 'High'].includes(String(topic.weightageLevel))
          ? String(topic.weightageLevel)
          : 'Medium',
        syllabusStatus,
      };
    })
    .filter((t): t is NonNullable<typeof t> => t !== null);

  if (!topics.length) return { ok: false, error: 'Kam se kam ek micro-topic likhein.' };

  return {
    ok: true,
    row: {
      id,
      subject,
      name,
      standard_class: standardClass,
      target_exam: targetExam,
      exams,
      weightage_percent: Math.max(0, Math.min(100, Number(body.weightagePercent ?? body.weightage_percent) || 0)),
      expected_questions: Math.max(1, Math.min(200, Number(body.expectedQuestions ?? body.expected_questions) || 1)),
      topics,
      status: CHAPTER_STATUSES.includes(body.status as (typeof CHAPTER_STATUSES)[number])
        ? String(body.status)
        : 'Not Started',
      is_high_yield: (body.isHighYield ?? body.is_high_yield) === true,
      formula_sheet_available: (body.formulaSheetAvailable ?? body.formula_sheet_available) !== false,
      // NEVER taken from the client — `registerSyllabusAuthoring` stamps it from
      // the caller's profile below. A client-supplied institution_id would let
      // one school write into another's curriculum (or into the platform's).
      institution_id: null,
      source_chapter_id: sanitize(body.sourceChapterId ?? body.source_chapter_id, 120) || null,
    },
  };
}

export function registerSyllabusAuthoring(
  app: Express,
  auth: any,
  limiter: any,
  getDb: () => SupabaseClient | null,
  isPlatformAdminEmail: (email: unknown) => boolean
) {
  const bad = (res: any, code: string, message: string, status = 400) =>
    res.status(status).json({ ok: false, code, message });

  /**
   * Who may author the shared curriculum?
   *   • the platform owner (email capability) — runs the Admin Console studio;
   *   • a teacher — authors chapters for the classes/exams they teach;
   *   • an institution admin — authors their school's curriculum.
   * Students and parents never write; they only read and track their own
   * progress (student_syllabus_records).
   */
  const authorize = async (
    db: SupabaseClient,
    req: Request
  ): Promise<
    | { ok: true; role: string; uid: string; institutionId: string }
    | { ok: false; code: string; message: string }
  > => {
    const email = String((req as any).user?.email || '');
    const uid = String((req as any).user?.id || '');
    if (isPlatformAdminEmail(email)) return { ok: true, role: 'platform_admin', uid, institutionId: '' };
    if (!uid) return { ok: false, code: 'SESSION_EXPIRED', message: 'Please sign in again.' };
    const { data } = await db
      .from('profiles')
      .select('role, institution_id')
      .eq('id', uid)
      .maybeSingle();
    const role = (data as { role?: string } | null)?.role || '';
    const institutionId = (data as { institution_id?: string | null } | null)?.institution_id || '';
    if (role === 'teacher' || role === 'institution_admin') {
      return { ok: true, role, uid, institutionId };
    }
    return {
      ok: false,
      code: 'NOT_STAFF',
      message:
        'Syllabus sirf teacher, institution admin ya platform admin publish kar sakta hai. ' +
        'Student aur parent apni progress track karte hain.',
    };
  };

  /**
   * POST /api/syllabus/chapters
   * body: { action: 'publish', chapter } | { action: 'remove', id }
   */
  app.post('/api/syllabus/chapters', auth, limiter, async (req: Request, res) => {
    const db = getDb();
    if (!db) {
      return bad(res, 'BACKEND_NOT_CONFIGURED', 'Syllabus backend available nahi hai. Thodi der baad try karein.', 503);
    }
    const who = await authorize(db, req);
    if (!who.ok) return bad(res, who.code, who.message, who.code === 'SESSION_EXPIRED' ? 401 : 403);

    const action = req.body?.action === 'remove' ? 'remove' : 'publish';

    /**
     * Who owns the row already stored under this id?
     *
     * Returns '' for a platform row, the owning school's id for a school copy,
     * and `null` when no such row exists (a brand-new chapter).
     *
     * Upsert/delete by id is a blind write: without this check a school that
     * learned another school's chapter id could overwrite — or delete — that
     * school's curriculum, and a school could delete a shared default.
     */
    const storedOwner = async (id: string): Promise<string | null> => {
      const { data } = await db
        .from('syllabus_chapters')
        .select('id, institution_id')
        .eq('id', id)
        .maybeSingle();
      if (!data) return null;
      return ((data as { institution_id?: string | null }).institution_id || '') as string;
    };

    if (action === 'remove') {
      const id = sanitize(req.body?.id, 120);
      if (!id) return bad(res, 'BAD_REQUEST', 'Chapter id missing.');
      const owner = await storedOwner(id);
      if (owner && owner !== who.institutionId && who.role !== 'platform_admin') {
        return bad(res, 'NOT_YOURS', 'Yeh chapter aapke school ka nahi hai — delete nahi kar sakte.', 403);
      }
      const { error } = await db.from('syllabus_chapters').delete().eq('id', id);
      if (error) return bad(res, 'DB_ERROR', 'Chapter delete nahi hua. Thodi der baad try karein.', 500);
      return res.json({ ok: true, id, message: 'Chapter delete ho gaya — ab kisi student ko nahi dikhega.' });
    }

    const parsed = normalizeChapterPayload(req.body?.chapter);
    if (!parsed.ok) return bad(res, 'BAD_REQUEST', parsed.error);

    // WHO OWNS THE ROW (copy-on-write).
    //
    //   platform owner  → NULL  (the shared NCERT/default curriculum)
    //   school staff    → their institution id, and the row is a COPY
    //
    // The client cannot choose this: `normalizeChapterPayload` always returns
    // institution_id: null and the value below is the only thing that sets it.
    // A school that edits "Ray Optics" therefore never changes the default that
    // every other school (and every independent student) reads.
    parsed.row.institution_id = who.institutionId || null;

    // Same rule on write: a school may only replace a row it owns. A platform
    // default (owner '') is replaced only by the platform admin — everyone else
    // writes their own copy on a fresh id (see AppContext#updateSyllabusChapter).
    const existingOwner = await storedOwner(parsed.row.id);
    if (
      existingOwner &&
      existingOwner !== (who.institutionId || '') &&
      who.role !== 'platform_admin'
    ) {
      return bad(res, 'NOT_YOURS', 'Yeh chapter aapke school ka nahi hai — edit nahi kar sakte.', 403);
    }

    // Upsert on the chapter id: re-publishing an existing chapter edits it
    // instead of creating a duplicate row with the same id (which Postgres
    // would reject and the studio would report as a failed save).
    const { error } = await db.from('syllabus_chapters').upsert(parsed.row, { onConflict: 'id' });
    if (error) {
      // The one failure worth explaining: a deployment that never ran 047 has
      // no `exams` column, and PostgREST refuses the WHOLE row for it.
      const missingExamsColumn = String(error.message || '').includes('exams');
      return bad(
        res,
        'DB_ERROR',
        missingExamsColumn
          ? 'Database me migration 047 apply nahi hui (syllabus_chapters.exams column missing).'
          : 'Syllabus save nahi hua. Thodi der baad try karein.',
        500
      );
    }

    return res.json({
      ok: true,
      id: parsed.row.id,
      label: parsed.row.name,
      message: `"${parsed.row.name}" publish ho gaya — ${parsed.row.standard_class}${parsed.row.target_exam ? ` · ${parsed.row.target_exam}` : ''} ke students ko dikhega.`,
    });
  });

  /**
   * GET /api/syllabus/chapters — the published curriculum (any signed-in user).
   *
   * Exists so a student's device can pull the official chapters without relying
   * on the client's per-table RLS read path, and so the studio can prove what
   * is actually stored.
   */
  app.get('/api/syllabus/chapters', auth, limiter, async (req: Request, res) => {
    const db = getDb();
    if (!db) return bad(res, 'BACKEND_NOT_CONFIGURED', 'Syllabus backend available nahi hai.', 503);
    const subject = sanitize(req.query?.subject, 40);
    const standardClass = sanitize(req.query?.standardClass, 40);
    const exam = sanitize(req.query?.exam, MAX_EXAM_NAME_LENGTH);

    let q = db.from('syllabus_chapters').select('*').limit(1000);
    if (subject) q = q.eq('subject', subject);
    if (standardClass) q = q.eq('standard_class', standardClass);
    if (exam) q = q.contains('exams', [exam]);
    const { data, error } = await q;
    if (error) return bad(res, 'DB_ERROR', 'Syllabus load nahi hua.', 500);
    return res.json({ ok: true, chapters: data || [] });
  });
}
