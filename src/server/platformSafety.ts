import type { Express, Request } from 'express';
import type { SupabaseClient } from '@supabase/supabase-js';
import crypto from 'node:crypto';

const PAGE_SIZE = 50;
const MAX_ROWS_PER_SOURCE = 5000;
const MAX_OFFSET = MAX_ROWS_PER_SOURCE - PAGE_SIZE;
const REVIEW_COLUMNS = [
  'id', 'institution_id', 'author_id', 'author_name', 'author_role', 'author_class',
  'rating', 'review_text', 'created_at', 'moderation_status', 'moderation_reason',
  'moderated_at', 'moderated_by',
].join(',');
const AUDIT_COLUMNS = [
  'id', 'actor_id', 'actor_email', 'action', 'entity_id', 'reason',
  'previous_status', 'new_status', 'outcome', 'created_at',
].join(',');

type ModerationStatus = 'visible' | 'hidden';
type AuditOutcome = 'succeeded' | 'failed' | 'conflict';

function messageOf(error: unknown): string {
  return String((error as { message?: unknown } | null)?.message || error || '');
}

function migrationMissing(error: unknown): boolean {
  return /does not exist|schema cache|could not find.*column|relation .* not found|PGRST20[045]/i.test(messageOf(error));
}

function cleanText(value: unknown, maxLength: number): string {
  return String(value ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, maxLength);
}

function safeId(value: unknown): string {
  return String(value ?? '').trim().replace(/[^A-Za-z0-9_-]/g, '').slice(0, 100);
}

function unavailable(res: any) {
  return res.status(503).json({
    ok: false,
    code: 'BACKEND_NOT_CONFIGURED',
    message: 'Review moderation needs the protected database backend. No sample reviews are shown.',
  });
}

function migrationRequired(res: any) {
  return res.status(503).json({
    ok: false,
    code: 'MIGRATION_MISSING',
    message: 'Apply the institute review moderation migration before using this protected queue.',
  });
}

function databaseError(res: any) {
  return res.status(500).json({
    ok: false,
    code: 'DB_ERROR',
    message: 'The moderation request could not be completed. Refresh the queue and check Safety audit before retrying.',
  });
}

/**
 * Platform Admin moderation for existing public institute reviews only.
 * This deliberately does not read family links, private chats, or fabricate a
 * generic user-report queue. Every moderation decision has a service-only log.
 */
export function registerPlatformSafety(
  app: Express,
  auth: any,
  limiter: any,
  getDb: () => SupabaseClient | null,
  isPlatformAdminEmail: (email: unknown) => boolean,
) {
  const platformAdmin = (req: Request): { id: string; email: string } | null => {
    const user = (req as Request & { user?: { id?: string; email?: string } }).user;
    const id = String(user?.id || '').trim();
    const email = String(user?.email || '').trim();
    return id && isPlatformAdminEmail(email) ? { id, email } : null;
  };
  const denied = (res: any) => res.status(403).json({
    ok: false,
    code: 'NOT_PLATFORM_ADMIN',
    message: 'Only an explicitly configured Platform Admin can moderate public reviews.',
  });

  const finishAudit = async (
    db: SupabaseClient,
    auditId: string,
    outcome: AuditOutcome,
    details: Record<string, unknown> = {},
  ): Promise<boolean> => {
    try {
      const { error } = await db
        .from('platform_safety_audit')
        .update({ outcome, details, updated_at: new Date().toISOString() })
        .eq('id', auditId);
      return !error;
    } catch {
      return false;
    }
  };

  app.get('/api/platform-admin/safety/reviews', auth, limiter, async (req: Request, res: any) => {
    if (!platformAdmin(req)) return denied(res);
    const db = getDb();
    if (!db) return unavailable(res);

    const status = String(req.query?.status || 'visible');
    if (!['all', 'visible', 'hidden'].includes(status)) {
      return res.status(400).json({ ok: false, code: 'BAD_FILTER', message: 'Choose all, visible, or hidden reviews.' });
    }
    const rawOffset = Number(req.query?.offset || 0);
    const offset = Number.isFinite(rawOffset) ? Math.max(0, Math.min(MAX_OFFSET, Math.floor(rawOffset))) : 0;

    try {
      let query = db
        .from('institution_reviews')
        .select(REVIEW_COLUMNS)
        .order('created_at', { ascending: false })
        .range(offset, offset + PAGE_SIZE);
      if (status !== 'all') query = query.eq('moderation_status', status);
      const { data, error } = await query;
      if (error) return migrationMissing(error) ? migrationRequired(res) : databaseError(res);

      const fetched = (Array.isArray(data) ? data : []) as unknown as Record<string, unknown>[];
      const hasMore = offset < MAX_OFFSET && fetched.length > PAGE_SIZE;
      const truncated = offset >= MAX_OFFSET && fetched.length > PAGE_SIZE;
      const reviewRows = fetched.slice(0, PAGE_SIZE);
      const institutionIds = [...new Set(reviewRows.map((row) => String(row.institution_id || '')).filter(Boolean))];
      let institutions: Record<string, unknown>[] = [];
      if (institutionIds.length) {
        const { data: institutionData, error: institutionError } = await db
          .from('institution_profile')
          .select('id,name,school_connect_id')
          .in('id', institutionIds);
        if (institutionError) return migrationMissing(institutionError) ? migrationRequired(res) : databaseError(res);
        institutions = (Array.isArray(institutionData) ? institutionData : []) as Record<string, unknown>[];
      }
      const institutionById = new Map(institutions.map((row) => [String(row.id || ''), row]));

      const { data: auditData, error: auditError } = await db
        .from('platform_safety_audit')
        .select(AUDIT_COLUMNS)
        .order('created_at', { ascending: false })
        .range(0, 7);
      if (auditError) return migrationMissing(auditError) ? migrationRequired(res) : databaseError(res);

      const rows = reviewRows.map((row) => {
        const institution = institutionById.get(String(row.institution_id || ''));
        return {
          id: String(row.id || ''),
          institutionId: String(row.institution_id || ''),
          institutionName: String(institution?.name || ''),
          institutionSchoolConnectId: String(institution?.school_connect_id || ''),
          authorId: String(row.author_id || ''),
          authorName: String(row.author_name || ''),
          authorRole: row.author_role === 'parent' ? 'parent' : 'student',
          authorClass: String(row.author_class || ''),
          rating: Math.max(1, Math.min(5, Number(row.rating) || 1)),
          text: String(row.review_text || ''),
          createdAt: String(row.created_at || ''),
          moderationStatus: row.moderation_status === 'hidden' ? 'hidden' : 'visible',
          moderationReason: String(row.moderation_reason || ''),
          moderatedAt: String(row.moderated_at || ''),
          moderatedBy: String(row.moderated_by || ''),
        };
      });
      const audit = (Array.isArray(auditData) ? auditData : []).map((row) => {
        const entry = row as unknown as Record<string, unknown>;
        return {
          id: String(entry.id || ''),
          actorId: String(entry.actor_id || ''),
          actorEmail: String(entry.actor_email || ''),
          action: String(entry.action || ''),
          entityId: String(entry.entity_id || ''),
          reason: String(entry.reason || ''),
          previousStatus: String(entry.previous_status || ''),
          newStatus: String(entry.new_status || ''),
          outcome: String(entry.outcome || ''),
          createdAt: String(entry.created_at || ''),
        };
      });
      return res.json({ ok: true, rows, audit, offset, limit: PAGE_SIZE, hasMore, truncated });
    } catch {
      return databaseError(res);
    }
  });

  app.post('/api/platform-admin/safety/reviews/moderate', auth, limiter, async (req: Request, res: any) => {
    const admin = platformAdmin(req);
    if (!admin) return denied(res);
    const db = getDb();
    if (!db) return unavailable(res);

    const reviewId = safeId(req.body?.reviewId);
    const action = String(req.body?.action || '');
    const reason = cleanText(req.body?.reason, 500);
    if (!reviewId || !['hide', 'restore'].includes(action) || reason.length < 3) {
      return res.status(400).json({
        ok: false,
        code: 'BAD_REQUEST',
        message: 'Choose hide or restore and enter a decision reason of at least 3 characters.',
      });
    }

    const currentStatus: ModerationStatus = action === 'hide' ? 'visible' : 'hidden';
    const nextStatus: ModerationStatus = action === 'hide' ? 'hidden' : 'visible';
    try {
      const { data: current, error: readError } = await db
        .from('institution_reviews')
        .select('id,moderation_status')
        .eq('id', reviewId)
        .maybeSingle();
      if (readError) return migrationMissing(readError) ? migrationRequired(res) : databaseError(res);
      if (!current) return res.status(404).json({ ok: false, code: 'REVIEW_NOT_FOUND', message: 'That public review no longer exists.' });
      const foundStatus: ModerationStatus = (current as Record<string, unknown>).moderation_status === 'hidden' ? 'hidden' : 'visible';
      if (foundStatus !== currentStatus) {
        return res.status(409).json({
          ok: false,
          code: 'REVIEW_STATE_CHANGED',
          message: 'The review status changed since this queue loaded. Refresh and confirm the current status.',
        });
      }

      const auditId = `saf_${crypto.randomUUID().replace(/-/g, '')}`;
      const auditAction = action === 'hide' ? 'hide_review' : 'restore_review';
      const { error: auditError } = await db.from('platform_safety_audit').insert({
        id: auditId,
        actor_id: admin.id,
        actor_email: admin.email.toLowerCase(),
        action: auditAction,
        entity_id: reviewId,
        reason,
        previous_status: currentStatus,
        new_status: nextStatus,
        outcome: 'started',
        details: {},
      });
      if (auditError) return migrationMissing(auditError) ? migrationRequired(res) : databaseError(res);

      const { data: updated, error: updateError } = await db
        .from('institution_reviews')
        .update({
          moderation_status: nextStatus,
          moderation_reason: reason,
          moderated_at: new Date().toISOString(),
          moderated_by: admin.id,
        })
        .eq('id', reviewId)
        .eq('moderation_status', currentStatus)
        .select('id')
        .maybeSingle();

      if (updateError) {
        const auditRecorded = await finishAudit(db, auditId, 'failed', { error: messageOf(updateError).slice(0, 180) });
        if (migrationMissing(updateError)) return migrationRequired(res);
        return res.status(500).json({
          ok: false,
          code: 'DB_ERROR',
          auditRecorded,
          message: 'The review could not be updated. Check Safety audit before retrying.',
        });
      }
      if (!updated) {
        const auditRecorded = await finishAudit(db, auditId, 'conflict', { message: 'Review status changed during the moderation action.' });
        return res.status(409).json({
          ok: false,
          code: 'REVIEW_STATE_CHANGED',
          auditRecorded,
          message: 'The review status changed before the action could be applied. Refresh the queue.',
        });
      }

      const auditRecorded = await finishAudit(db, auditId, 'succeeded', { reviewStatus: nextStatus });
      return res.json({
        ok: true,
        moderationStatus: nextStatus,
        auditRecorded,
        message: action === 'hide' ? 'Review hidden from the public profile.' : 'Review restored to the public profile.',
      });
    } catch {
      return databaseError(res);
    }
  });
}
