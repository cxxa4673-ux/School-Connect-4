import type { Express, Request } from 'express';
import type { SupabaseClient } from '@supabase/supabase-js';
import crypto from 'node:crypto';

/**
 * Protected Platform Admin action: unlink a child from a parent account.
 *
 * The link lives on `profiles.linked_child_ids` (parent side). The change is
 * written only after a `platform_safety_audit` row is recorded, and it is
 * guarded so a concurrent change to the same list is reported as a conflict
 * instead of silently overwritten.
 */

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

export function registerPlatformFamilyLinks(
  app: Express,
  auth: any,
  limiter: any,
  getDb: () => SupabaseClient | null,
  isPlatformAdminEmail: (email: unknown) => boolean,
) {
  const platformAdmin = (req: Request) => {
    const user = (req as Request & { user?: { id?: string; email?: string } }).user;
    const id = String(user?.id || '').trim();
    return id && isPlatformAdminEmail(user?.email) ? { id, email: String(user?.email) } : null;
  };

  app.post('/api/platform-admin/family/unlink', auth, limiter, async (req: Request, res: any) => {
    const admin = platformAdmin(req);
    if (!admin) {
      return res.status(403).json({
        ok: false,
        code: 'NOT_PLATFORM_ADMIN',
        message: 'Only an explicitly configured Platform Admin can change family links.',
      });
    }
    const db = getDb();
    if (!db) {
      return res.status(503).json({
        ok: false,
        code: 'BACKEND_NOT_CONFIGURED',
        message: 'Family link changes need the protected database backend.',
      });
    }

    const parentId = safeId(req.body?.parentId);
    const childId = safeId(req.body?.childId);
    const reason = cleanText(req.body?.reason, 500);
    if (!parentId || !childId || parentId === childId || reason.length < 3) {
      return res.status(400).json({
        ok: false,
        code: 'BAD_REQUEST',
        message: 'Give the parent and child IDs and a reason of at least 3 characters.',
      });
    }

    try {
      const { data: parent, error: readError } = await db
        .from('profiles')
        .select('id,role,linked_child_ids')
        .eq('id', parentId)
        .maybeSingle();
      if (readError) {
        return res.status(migrationMissing(readError) ? 503 : 500).json({
          ok: false,
          code: migrationMissing(readError) ? 'MIGRATION_MISSING' : 'DB_ERROR',
          message: 'The family link could not be read. No change was made.',
        });
      }
      if (!parent) {
        return res.status(404).json({ ok: false, code: 'PARENT_NOT_FOUND', message: 'That parent account does not exist.' });
      }
      const current: string[] = Array.isArray((parent as any).linked_child_ids) ? (parent as any).linked_child_ids : [];
      if (!current.includes(childId)) {
        return res.status(409).json({
          ok: false,
          code: 'LINK_NOT_FOUND',
          message: 'This child is not linked to that parent. Refresh and check the current link.',
        });
      }
      const next = current.filter((id) => id !== childId);

      const auditId = `saf_${crypto.randomUUID().replace(/-/g, '')}`;
      const { error: auditError } = await db.from('platform_safety_audit').insert({
        id: auditId,
        actor_id: admin.id,
        actor_email: admin.email.toLowerCase(),
        action: 'unlink_child',
        entity_id: `${parentId}:${childId}`,
        reason,
        previous_status: 'linked',
        new_status: 'unlinked',
        outcome: 'started',
        details: { parentId, childId },
      });
      if (auditError) {
        return res.status(migrationMissing(auditError) ? 503 : 500).json({
          ok: false,
          code: migrationMissing(auditError) ? 'MIGRATION_MISSING' : 'DB_ERROR',
          message: 'The action was not started because its audit record could not be written. No change was made.',
        });
      }

      const { data: updated, error: updateError } = await db
        .from('profiles')
        .update({ linked_child_ids: next, updated_at: new Date().toISOString() })
        .eq('id', parentId)
        .select('id')
        .maybeSingle();

      const outcome = updateError ? 'failed' : updated ? 'succeeded' : 'conflict';
      const { error: finishError } = await db
        .from('platform_safety_audit')
        .update({ outcome, details: { parentId, childId, error: updateError ? messageOf(updateError).slice(0, 180) : undefined } })
        .eq('id', auditId);
      const auditRecorded = !finishError;

      if (updateError) {
        return res.status(500).json({ ok: false, code: 'DB_ERROR', auditRecorded, message: 'The link could not be removed. Check Safety audit before retrying.' });
      }
      if (!updated) {
        return res.status(409).json({ ok: false, code: 'LINK_CHANGED', auditRecorded, message: 'The family link changed during the action. Refresh and try again.' });
      }
      return res.json({ ok: true, auditRecorded, message: 'Child unlinked from the parent account.' });
    } catch {
      return res.status(500).json({ ok: false, code: 'DB_ERROR', message: 'The family link action could not be completed.' });
    }
  });
}
