import type { Express, Request, Response } from 'express';
import type { SupabaseClient } from '@supabase/supabase-js';
import { applyGrades } from '../lib/grading';
import type { TestAttempt } from '../types';

/**
 * Confirming marks for written answers.
 *
 * Why this cannot be a browser write: `test_attempts` belongs to the STUDENT
 * who sat the paper, and the RLS policy that lets staff read their school's
 * attempts deliberately does not let them write one. A teacher grading a
 * written answer therefore has to go through the service role — with the server
 * checking the one thing that matters: the caller authored the PAPER.
 *
 * The route writes only questions that are currently `pending`; an objective
 * question's mark can never be changed through it, so re-grading cannot be used
 * to rewrite a score the student already saw for a machine-checked answer.
 */

type Auth = (req: Request, res: Response, next: (err?: unknown) => void) => void;
type Limiter = (req: Request, res: Response, next: (err?: unknown) => void) => void;

export interface GradingDeps {
  requireAppAuth: Auth;
  limiter: Limiter;
  getSupabaseRest: () => SupabaseClient | null;
}

interface AuthedRequest extends Request {
  user?: { id?: string; role?: string };
}

function text(value: unknown, max = 200): string {
  return String(value ?? '').trim().slice(0, max);
}

export function registerGrading(app: Express, deps: GradingDeps): void {
  app.post('/api/grading/marks', deps.requireAppAuth, deps.limiter, async (req: Request, res: Response) => {
    const client = deps.getSupabaseRest();
    if (!client) {
      // The operator needs the env-var name; the teacher marking a paper does
      // not. Copy stays clean, the detail goes to the server log.
      console.error('[grading] no database client — SUPABASE_SERVICE_ROLE_KEY is missing from this deployment');
      res.status(503).json({
        ok: false,
        code: 'BACKEND_NOT_CONFIGURED',
        message: 'Saving marks is temporarily unavailable. Try again in a moment.',
      });
      return;
    }

    const callerId = String((req as AuthedRequest).user?.id || '');
    if (!callerId) {
      res.status(401).json({ ok: false, code: 'SESSION_MISSING', message: 'Sign in to grade a paper.' });
      return;
    }

    const body = (req.body || {}) as Record<string, unknown>;
    const attemptId = text(body.attemptId, 80);
    const rawGrades = (body.grades || {}) as Record<string, unknown>;
    if (!attemptId) {
      res.status(400).json({ ok: false, code: 'BAD_REQUEST', message: 'Which attempt?' });
      return;
    }
    const grades: Record<string, number> = {};
    for (const [questionId, value] of Object.entries(rawGrades)) {
      const marks = Number(value);
      if (questionId && Number.isFinite(marks)) grades[text(questionId, 80)] = marks;
    }
    if (!Object.keys(grades).length) {
      res.status(400).json({ ok: false, code: 'NO_GRADES', message: 'No mark was entered.' });
      return;
    }

    const attemptQuery = await client
      .from('test_attempts')
      .select('*')
      .eq('id', attemptId)
      .maybeSingle();
    if (attemptQuery.error || !attemptQuery.data) {
      res.status(404).json({ ok: false, code: 'ATTEMPT_NOT_FOUND', message: 'That attempt no longer exists.' });
      return;
    }
    const row = attemptQuery.data as Record<string, unknown>;
    const testId = text(row.test_id || row.testId, 80);

    // `institution_id` is read with the marks scheme so the campus-admin check
    // below can be scoped. Older schemas without the column fall back to a
    // second query rather than failing the whole route.
    let testQuery = await client
      .from('tests')
      .select('author_id, marks_per_question, institution_id')
      .eq('id', testId)
      .maybeSingle();
    if (testQuery.error) {
      testQuery = (await client
        .from('tests')
        .select('author_id, marks_per_question')
        .eq('id', testId)
        .maybeSingle()) as typeof testQuery;
    }
    const paper = testQuery.data as
      | { author_id?: string; marks_per_question?: number; institution_id?: string | null }
      | null;
    const authorId = text(paper?.author_id, 80);

    // WHO MAY MARK THIS PAPER
    //   • the teacher who set it, or
    //   • an institution_admin of the SAME campus.
    //
    // The second clause used to be "role === 'institution_admin'" with no campus
    // comparison at all, so the admin of one coaching centre could mark — and
    // through these responses READ — a paper belonging to another institution.
    // Cross-tenant by omission. Campus scope is now required on both sides, and
    // missing scope data denies (fail closed).
    let isOwner = Boolean(authorId) && authorId === callerId;
    if (!isOwner && String((req as AuthedRequest).user?.role || '') === 'institution_admin') {
      const paperInstitution = text(paper?.institution_id, 80);
      if (paperInstitution) {
        const callerRow = await client
          .from('profiles')
          .select('institution_id')
          .eq('id', callerId)
          .maybeSingle();
        const callerInstitution = text((callerRow.data as { institution_id?: string } | null)?.institution_id, 80);
        isOwner = Boolean(callerInstitution) && callerInstitution === paperInstitution;
      }
    }
    if (!isOwner) {
      res.status(403).json({
        ok: false,
        code: 'NOT_PAPER_AUTHOR',
        message: 'Only the teacher who set this paper (or an admin of its institution) can mark it.',
      });
      return;
    }

    const attempt = {
      id: attemptId,
      testId,
      testTitle: text(row.test_title || row.testTitle),
      userId: text(row.user_id || row.userId, 80),
      userName: text(row.user_name || row.userName),
      targetExam: (row.target_exam || row.targetExam) as TestAttempt['targetExam'],
      startedAt: String(row.started_at || row.startedAt || ''),
      completedAt: String(row.completed_at || row.completedAt || ''),
      totalQuestions: Number(row.total_questions ?? row.totalQuestions ?? 0),
      attemptedQuestions: Number(row.attempted_questions ?? row.attemptedQuestions ?? 0),
      correctAnswers: Number(row.correct_answers ?? row.correctAnswers ?? 0),
      incorrectAnswers: Number(row.incorrect_answers ?? row.incorrectAnswers ?? 0),
      unattempted: Number(row.unattempted ?? 0),
      score: Number(row.score ?? 0),
      maxScore: Number(row.max_score ?? row.maxScore ?? 0),
      accuracy: Number(row.accuracy ?? 0),
      percentile: (row.percentile as number | null) ?? null,
      timeSpentSeconds: Number(row.time_spent_seconds ?? row.timeSpentSeconds ?? 0),
      subjectScores: (row.subject_scores || row.subjectScores || {}) as TestAttempt['subjectScores'],
      questionResponses: (row.question_responses || row.questionResponses || {}) as TestAttempt['questionResponses'],
      gradingStatus: (row.grading_status || row.gradingStatus || 'none') as TestAttempt['gradingStatus'],
    } as TestAttempt;

    // A teacher may only grade questions that are actually waiting.
    const pendingIds = new Set(
      Object.entries(attempt.questionResponses || {})
        .filter(([, response]) => response?.gradingStatus === 'pending')
        .map(([questionId]) => questionId),
    );
    if (![...pendingIds].some((questionId) => questionId in grades)) {
      res.status(409).json({
        ok: false,
        code: 'NOTHING_PENDING',
        message: 'There is no written answer waiting for a mark on this attempt.',
      });
      return;
    }
    const filtered: Record<string, number> = {};
    for (const [questionId, marks] of Object.entries(grades)) {
      // Unknown ids and already-graded questions are dropped, not applied.
      if (pendingIds.has(questionId)) filtered[questionId] = marks;
    }

    const updated = applyGrades(
      attempt,
      filtered,
      callerId,
      Number(paper?.marks_per_question) || 5,
    );

    const write = await client
      .from('test_attempts')
      .update({
        question_responses: updated.questionResponses,
        score: updated.score,
        correct_answers: updated.correctAnswers,
        incorrect_answers: updated.incorrectAnswers,
        attempted_questions: updated.attemptedQuestions,
        accuracy: updated.accuracy,
        // No `grading_status` here: `test_attempts` has no such column (the
        // schema check now proves it), and PostgREST rejects the WHOLE update
        // with `42703` when one payload key does not exist — so every teacher
        // press of "Confirm" answered 502 "The marks could not be saved" and
        // the paper stayed in the queue forever. The attempt-level status is
        // derived from `question_responses` by `lib/grading.ts`, which is what
        // the queue and the scorecard read anyway.
      })
      .eq('id', attemptId);
    if (write.error) {
      res.status(502).json({
        ok: false,
        code: 'WRITE_FAILED',
        message: 'The marks could not be saved. Nothing was changed — please try again.',
      });
      return;
    }

    res.json({
      ok: true,
      attempt: {
        ...updated,
        // Camel-case for the client's `TestAttempt`.
        gradingStatus: updated.gradingStatus,
      },
    });
  });
}
