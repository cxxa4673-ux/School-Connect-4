import crypto from 'crypto';
import express, { type Request, type Response } from 'express';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { AuthedRequest } from './expressTypes';

export interface GdprRouterDeps {
  requireAppAuth: express.RequestHandler;
  exportLimiter: express.RequestHandler;
  erasureLimiter: express.RequestHandler;
  getSupabaseAdmin: () => SupabaseClient | null;
  revokeUserSessions?: (userId: string) => Promise<void>;
  /**
   * Optional step-up re-authentication verifier for destructive account
   * deactivation (`POST /soft-delete-request`). When provided, requests must
   * prove recent re-authentication (e.g. delete OTP permit or password).
   */
  verifyReauth?: (
    req: Request,
    userId: string,
    email?: string,
  ) => Promise<{ ok: boolean; code?: string; message?: string }>;
}

/**
 * GDPR / DPDP Privacy Rights Router (`Phase D.4`):
 * - `GET /data-export`: machine-readable JSON export of all personal data owned
 *   by the signed-in user (`Content-Disposition: attachment`).
 * - `POST /soft-delete-request`: marks the user's profile soft-deleted
 *   (`is_deleted = true`, `deleted_at = now()`), revokes active sessions, and
 *   appends an immutable audit event — NEVER hard-deleting user rows.
 */
export function createGdprRouter(deps: GdprRouterDeps): express.Router {
  const router = express.Router();

  router.get(
    '/data-export',
    deps.exportLimiter,
    deps.requireAppAuth,
    async (req: Request, res: Response) => {
      const user = (req as AuthedRequest).user;
      const userId = String(user?.id || '').trim();
      if (!userId) {
        res.status(401).json({ error: 'Unauthorized', message: 'Authentication required.' });
        return;
      }

      const db = deps.getSupabaseAdmin();
      const exportDate = new Date().toISOString().slice(0, 10);
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="school-connect-data-export-${exportDate}.json"`,
      );
      res.setHeader('Cache-Control', 'no-store, max-age=0');

      if (!db) {
        res.status(200).json({
          exportedAt: new Date().toISOString(),
          mode: 'local',
          subject: { id: userId, email: user?.email ?? null, role: user?.role ?? null },
          collections: {},
        });
        return;
      }

      const [
        profileRes,
        bookmarksRes,
        goalsRes,
        flashcardsRes,
        sessionsRes,
        attemptsRes,
        ordersRes,
        paymentsRes,
        auditRes,
        leaveRes,
        meetingRes,
        mistakeRes,
      ] = await Promise.all([
        db
          .from('profiles')
          .select('id, name, email, phone, role, school_connect_id, standard_class, target_exam, created_at, updated_at')
          .eq('id', userId)
          .maybeSingle(),
        db.from('bookmarks').select('id, question_id, note, tag, saved_at').eq('user_id', userId).limit(1000),
        db
          .from('daily_goals')
          .select('id, date, title, target_count, completed_count, is_done, created_at')
          .eq('user_id', userId)
          .limit(1000),
        db
          .from('flashcards')
          .select('id, deck, subject, front, back, mastered, created_at')
          .eq('user_id', userId)
          .limit(1000),
        db.from('study_sessions').select('*').eq('user_id', userId).limit(1000),
        db
          .from('test_attempts')
          .select('id, test_id, test_title, score, created_at')
          .eq('user_id', userId)
          .limit(1000),
        db
          .from('store_orders')
          .select('id, item_id, item_title, amount_paise, currency, status, created_at')
          .eq('buyer_id', userId)
          .limit(500),
        db
          .from('plan_payments')
          .select('id, plan_id, kind, amount_paise, currency, gateway, status, created_at')
          .eq('user_id', userId)
          .limit(500),
        db
          .from('audit_logs')
          .select('id, action, target_table, target_id, created_at')
          .eq('actor_id', userId)
          .order('created_at', { ascending: false })
          .limit(500),
        db.from('leave_notes').select('*').eq('parent_id', userId).limit(500),
        db.from('ptm_requests').select('*').eq('parent_id', userId).limit(500),
        db.from('mistake_reasons').select('question_id, reason, updated_at').eq('user_id', userId).limit(5000),
      ]);

      res.status(200).json({
        exportedAt: new Date().toISOString(),
        schemaVersion: '1.0',
        subject: profileRes.data ?? { id: userId, email: user?.email ?? null, role: user?.role ?? null },
        collections: {
          bookmarks: bookmarksRes.data ?? [],
          dailyGoals: goalsRes.data ?? [],
          flashcards: flashcardsRes.data ?? [],
          studySessions: sessionsRes.data ?? [],
          testAttempts: attemptsRes.data ?? [],
          storeOrders: ordersRes.data ?? [],
          planPayments: paymentsRes.data ?? [],
          auditTrail: auditRes.data ?? [],
          leaveNotes: leaveRes.data ?? [],
          meetingRequests: meetingRes.data ?? [],
          mistakeReasons: mistakeRes.data ?? [],
        },
      });
    },
  );

  router.post(
    '/soft-delete-request',
    deps.erasureLimiter,
    deps.requireAppAuth,
    async (req: Request, res: Response) => {
      const user = (req as AuthedRequest).user;
      const userId = String(user?.id || '').trim();
      if (!userId) {
        res.status(401).json({ error: 'Unauthorized', message: 'Authentication required.' });
        return;
      }

      if (deps.verifyReauth) {
        const reauth = await deps.verifyReauth(req, userId, user?.email);
        if (!reauth.ok) {
          res.status(403).json({
            ok: false,
            error: 'Forbidden',
            code: reauth.code || 'REAUTH_REQUIRED',
            message:
              reauth.message ||
              'Recent re-authentication (OTP permit or password) is required before deactivating your account.',
          });
          return;
        }
      }

      const nowIso = new Date().toISOString();
      const db = deps.getSupabaseAdmin();
      if (db) {
        const { error: updateErr } = await db
          .from('profiles')
          .update({
            is_deleted: true,
            deleted_at: nowIso,
            updated_at: nowIso,
          })
          .eq('id', userId);

        if (updateErr) {
          res.status(500).json({
            error: 'Internal Server Error',
            code: 'ERASURE_REQUEST_FAILED',
            message: 'Unable to record account deactivation right now. Please try again shortly.',
          });
          return;
        }

        await db.from('audit_logs').insert({
          id: `aud_gdpr_${crypto.randomUUID().replace(/-/g, '')}`,
          actor_id: userId,
          actor_role: String(user?.role || 'student'),
          action: 'gdpr.soft_delete_requested',
          target_table: 'profiles',
          target_id: userId,
          after_data: { softDeletedAt: nowIso, retentionDays: 30 },
        });
      }

      if (deps.revokeUserSessions) {
        await deps.revokeUserSessions(userId);
      }

      res.status(200).json({
        ok: true,
        status: 'soft_deleted',
        deactivatedAt: nowIso,
        gracePeriodDays: 30,
      });
    },
  );

  return router;
}
