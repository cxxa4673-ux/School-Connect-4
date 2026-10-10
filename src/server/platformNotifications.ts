import type { Express, Request } from 'express';
import type { SupabaseClient } from '@supabase/supabase-js';

export const PLATFORM_NOTIFICATION_ROLES = ['all', 'student', 'parent', 'teacher', 'institution_admin'] as const;
export type PlatformNotificationRole = (typeof PLATFORM_NOTIFICATION_ROLES)[number];

const ADMIN_NOTICE_COLUMNS = 'id,title,body,target_role,click_url,created_by,created_by_email,created_at,expires_at,retracted_at,retracted_by,retracted_by_email,retraction_reason';
const INBOX_NOTICE_COLUMNS = 'id,title,body,target_role,click_url,created_at,expires_at';
const MAX_TITLE = 90;
const MAX_BODY = 360;
const MAX_URL = 240;
const MAX_REASON = 500;
const NOTIFICATION_HISTORY_PAGE_SIZE = 12;
const MAX_NOTIFICATION_HISTORY_ROWS = 5000;
const MAX_NOTIFICATION_HISTORY_OFFSET = MAX_NOTIFICATION_HISTORY_ROWS - NOTIFICATION_HISTORY_PAGE_SIZE;
const DAY_MS = 24 * 60 * 60 * 1000;

function text(value: unknown, max: number): string {
  return String(value ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max);
}

function role(value: unknown): PlatformNotificationRole | null {
  return PLATFORM_NOTIFICATION_ROLES.includes(String(value) as PlatformNotificationRole)
    ? (String(value) as PlatformNotificationRole)
    : null;
}

function sameOriginPath(value: unknown): string | null {
  const path = text(value || '/', MAX_URL);
  if (!path.startsWith('/') || path.startsWith('//') || path.includes('\\')) return null;
  try {
    const url = new URL(path, 'https://school-connect.invalid');
    return url.origin === 'https://school-connect.invalid' ? `${url.pathname}${url.search}${url.hash}` : null;
  } catch {
    return null;
  }
}

function isMissingTable(error: unknown): boolean {
  const message = String((error as { message?: unknown } | null)?.message || error || '');
  return /platform_notifications|does not exist|schema cache/i.test(message);
}

function backendUnavailable(res: any) {
  return res.status(503).json({
    ok: false,
    code: 'BACKEND_NOT_CONFIGURED',
    message: 'Notification delivery needs the protected database backend.',
  });
}

function migrationUnavailable(res: any) {
  return res.status(503).json({
    ok: false,
    code: 'MIGRATION_MISSING',
    message: 'Apply supabase/migrations/20261010090000_platform_notifications.sql, 20261010120000_platform_notification_retraction.sql, and 20261010130000_platform_admin_audit_enrichment.sql to enable the complete notice history and audit feed.',
  });
}

/**
 * Admin-authored role-targeted notices. The service-role client is the only
 * reader/writer for the private table; recipients can only read notices aimed
 * at their server-verified role through the inbox route below.
 */
export function registerPlatformNotifications(
  app: Express,
  auth: any,
  limiter: any,
  getDb: () => SupabaseClient | null,
  isPlatformAdminEmail: (email: unknown) => boolean,
) {
  const adminActor = (req: Request): { id: string; email: string } | null => {
    const user = (req as Request & { user?: { id?: string; email?: string } }).user;
    const id = String(user?.id || '').trim();
    const email = String(user?.email || '').trim();
    return id && isPlatformAdminEmail(email) ? { id, email } : null;
  };
  const adminId = (req: Request): string | null => adminActor(req)?.id || null;
  const denied = (res: any) =>
    res.status(403).json({ ok: false, code: 'NOT_PLATFORM_ADMIN', message: 'Sirf platform admin notification bhej sakta hai.' });

  app.get('/api/platform-admin/notifications', auth, limiter, async (req: Request, res: any) => {
    if (!adminId(req)) return denied(res);
    const db = getDb();
    if (!db) return backendUnavailable(res);

    const rawOffset = Number(req.query?.offset || 0);
    const offset = Number.isFinite(rawOffset) ? Math.max(0, Math.min(MAX_NOTIFICATION_HISTORY_OFFSET, Math.floor(rawOffset))) : 0;
    try {
      const { data, error } = await db
        .from('platform_notifications')
        .select(ADMIN_NOTICE_COLUMNS)
        .order('created_at', { ascending: false })
        .order('id', { ascending: false })
        .range(offset, offset + NOTIFICATION_HISTORY_PAGE_SIZE);
      if (error) {
        if (isMissingTable(error)) return migrationUnavailable(res);
        return res.status(500).json({ ok: false, code: 'DB_ERROR', message: 'Notification history abhi load nahi hui.' });
      }
      const fetched = (Array.isArray(data) ? data : []) as unknown as Record<string, unknown>[];
      const hasMore = offset < MAX_NOTIFICATION_HISTORY_OFFSET && fetched.length > NOTIFICATION_HISTORY_PAGE_SIZE;
      const truncated = offset >= MAX_NOTIFICATION_HISTORY_OFFSET && fetched.length > NOTIFICATION_HISTORY_PAGE_SIZE;
      return res.json({
        ok: true,
        notifications: fetched.slice(0, NOTIFICATION_HISTORY_PAGE_SIZE),
        offset,
        limit: NOTIFICATION_HISTORY_PAGE_SIZE,
        hasMore,
        truncated,
      });
    } catch {
      return res.status(500).json({ ok: false, code: 'DB_ERROR', message: 'Notification history abhi load nahi hui.' });
    }
  });

  app.post('/api/platform-admin/notifications', auth, limiter, async (req: Request, res: any) => {
    const actor = adminActor(req);
    if (!actor) return denied(res);
    const db = getDb();
    if (!db) return backendUnavailable(res);

    const title = text(req.body?.title, MAX_TITLE + 1);
    const body = text(req.body?.body, MAX_BODY + 1);
    const targetRole = role(req.body?.targetRole);
    const clickUrl = sameOriginPath(req.body?.clickUrl || '/');
    const expiresInDays = Number(req.body?.expiresInDays);

    if (!title) return res.status(400).json({ ok: false, code: 'TITLE_REQUIRED', message: 'Notification ka title likhein.' });
    if (title.length > MAX_TITLE) return res.status(400).json({ ok: false, code: 'TITLE_TOO_LONG', message: `Title ${MAX_TITLE} characters se chhota rakhein.` });
    if (!body) return res.status(400).json({ ok: false, code: 'BODY_REQUIRED', message: 'Notification ka message likhein.' });
    if (body.length > MAX_BODY) return res.status(400).json({ ok: false, code: 'BODY_TOO_LONG', message: `Message ${MAX_BODY} characters se chhota rakhein.` });
    if (!targetRole) return res.status(400).json({ ok: false, code: 'BAD_AUDIENCE', message: 'Valid audience select karein.' });
    if (!clickUrl) return res.status(400).json({ ok: false, code: 'BAD_LINK', message: 'Link isi website ke andar ka hona chahiye.' });
    if (![1, 7, 30].includes(expiresInDays)) return res.status(400).json({ ok: false, code: 'BAD_EXPIRY', message: 'Expiry 1, 7 ya 30 din me se select karein.' });

    const now = new Date();
    const expiresAt = new Date(now.getTime() + expiresInDays * DAY_MS).toISOString();
    try {
      const { data, error } = await db
        .from('platform_notifications')
        .insert({
          title,
          body,
          target_role: targetRole,
          click_url: clickUrl,
          created_by: actor.id,
          created_by_email: actor.email.toLowerCase(),
          created_at: now.toISOString(),
          expires_at: expiresAt,
        })
        .select(ADMIN_NOTICE_COLUMNS)
        .single();
      if (error) {
        if (isMissingTable(error)) return migrationUnavailable(res);
        return res.status(500).json({ ok: false, code: 'DB_ERROR', message: 'Notification save nahi hui. Dobara try karein.' });
      }
      return res.status(201).json({ ok: true, notification: data, message: 'Notification audience ke liye publish ho gayi.' });
    } catch {
      return res.status(500).json({ ok: false, code: 'DB_ERROR', message: 'Notification save nahi hui. Dobara try karein.' });
    }
  });

  app.post('/api/platform-admin/notifications/retract', auth, limiter, async (req: Request, res: any) => {
    const actor = adminActor(req);
    if (!actor) return denied(res);
    const db = getDb();
    if (!db) return backendUnavailable(res);

    const notificationId = String(req.body?.notificationId || '').trim().replace(/[^A-Za-z0-9_-]/g, '').slice(0, 100);
    const reason = text(req.body?.reason, MAX_REASON);
    if (!notificationId || reason.length < 3) {
      return res.status(400).json({
        ok: false,
        code: 'BAD_REQUEST',
        message: 'Choose a notice and enter a retraction reason of at least 3 characters.',
      });
    }

    const now = new Date().toISOString();
    try {
      const { data, error } = await db
        .from('platform_notifications')
        .update({
          expires_at: now,
          retracted_at: now,
          retracted_by: actor.id,
          retracted_by_email: actor.email.toLowerCase(),
          retraction_reason: reason,
        })
        .eq('id', notificationId)
        .is('retracted_at', null)
        .gt('expires_at', now)
        .select(ADMIN_NOTICE_COLUMNS)
        .maybeSingle();
      if (error) {
        if (isMissingTable(error)) return migrationUnavailable(res);
        return res.status(500).json({ ok: false, code: 'DB_ERROR', message: 'Notice retract nahi hui. History refresh karke status check karein.' });
      }
      if (!data) {
        return res.status(409).json({
          ok: false,
          code: 'NOTICE_NOT_ACTIVE',
          message: 'Notice already expired or retracted. Refresh history to see its current status.',
        });
      }
      return res.json({
        ok: true,
        notification: data,
        message: 'Notice retracted. Future inbox syncs will stop; an alert already delivered cannot be recalled.',
      });
    } catch {
      return res.status(500).json({ ok: false, code: 'DB_ERROR', message: 'Notice retract nahi hui. History refresh karke status check karein.' });
    }
  });

  app.get('/api/notifications/inbox', auth, limiter, async (req: Request, res: any) => {
    const user = (req as Request & { user?: { role?: string } }).user;
    const recipientRole = role(user?.role);
    if (!recipientRole || recipientRole === 'all') {
      return res.status(403).json({ ok: false, code: 'ROLE_REQUIRED', message: 'Notification audience verify nahi ho payi.' });
    }
    const db = getDb();
    if (!db) return backendUnavailable(res);

    const now = new Date().toISOString();
    const rawSince = typeof req.query?.since === 'string' ? req.query.since : '';
    const sinceTime = rawSince ? Date.parse(rawSince) : NaN;
    const fallbackSince = new Date(Date.now() - DAY_MS).toISOString();
    const since = Number.isFinite(sinceTime) ? new Date(sinceTime).toISOString() : fallbackSince;

    try {
      const { data, error } = await db
        .from('platform_notifications')
        .select(INBOX_NOTICE_COLUMNS)
        .in('target_role', ['all', recipientRole])
        .is('retracted_at', null)
        .gt('created_at', since)
        .gt('expires_at', now)
        .order('created_at', { ascending: true })
        .limit(20);
      if (error) {
        if (isMissingTable(error)) return migrationUnavailable(res);
        return res.status(500).json({ ok: false, code: 'DB_ERROR', message: 'Notifications abhi sync nahi hui.' });
      }
      return res.json({ ok: true, notifications: data || [] });
    } catch {
      return res.status(500).json({ ok: false, code: 'DB_ERROR', message: 'Notifications abhi sync nahi hui.' });
    }
  });
}
