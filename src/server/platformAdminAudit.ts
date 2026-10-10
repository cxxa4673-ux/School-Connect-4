import type { Express, Request } from 'express';
import type { SupabaseClient } from '@supabase/supabase-js';

const PAGE_SIZE_PER_SOURCE = 20;
const MAX_ROWS_PER_SOURCE = 5000;
const MAX_OFFSET = MAX_ROWS_PER_SOURCE - PAGE_SIZE_PER_SOURCE;
const COMMERCE_COLUMNS = 'id,actor_id,actor_email,action,entity_id,reason,payment_gateway,external_reference,outcome,created_at';
const SAFETY_COLUMNS = 'id,actor_id,actor_email,action,entity_id,reason,previous_status,new_status,outcome,created_at';
const NOTICE_COLUMNS = 'id,title,target_role,created_by,created_by_email,created_at,retracted_at,retracted_by,retracted_by_email,retraction_reason';

type AuditSource = 'commerce' | 'safety' | 'notifications';
type SourceState = { status: 'ready' } | { status: 'partial' | 'unavailable' | 'error'; code: 'MIGRATION_MISSING' | 'DB_ERROR'; message: string };
type AuditRow = {
  id: string;
  source: AuditSource;
  action: string;
  entityType: string;
  entityId: string;
  actorId: string;
  actorEmail: string;
  reason: string;
  outcome: string;
  createdAt: string;
  paymentGateway?: string;
  externalReference?: string;
  targetRole?: string;
  previousStatus?: string;
  newStatus?: string;
  summary?: string;
};

function messageOf(error: unknown): string {
  return String((error as { message?: unknown } | null)?.message || error || '');
}

function isMissingSchema(error: unknown): boolean {
  return /does not exist|schema cache|could not find.*column|relation .* not found|PGRST20[045]/i.test(messageOf(error));
}

function text(value: unknown, maxLength = 500): string {
  return String(value ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, maxLength);
}

function unavailable(res: any) {
  return res.status(503).json({
    ok: false,
    code: 'BACKEND_NOT_CONFIGURED',
    message: 'Platform action history needs the protected database backend. No local or sample audit rows are shown.',
  });
}

function migrationMessage(source: AuditSource): string {
  if (source === 'commerce') return 'Apply the platform commerce audit migration.';
  if (source === 'safety') return 'Apply the public review moderation migration.';
  return 'Apply the platform notifications, retraction, and audit-enrichment migrations.';
}

/**
 * A deliberately scoped, protected union of the platform-owned action feeds.
 * It does not read the generic audit_logs table: that table's RLS and actor-role
 * trigger are not sufficient for a cross-domain Platform Admin audit view.
 */
export function registerPlatformAdminAudit(
  app: Express,
  auth: any,
  limiter: any,
  getDb: () => SupabaseClient | null,
  isPlatformAdminEmail: (email: unknown) => boolean,
) {
  const isAdmin = (req: Request) => {
    const user = (req as Request & { user?: { id?: string; email?: string } }).user;
    return Boolean(String(user?.id || '').trim() && isPlatformAdminEmail(user?.email));
  };

  app.get('/api/platform-admin/audit', auth, limiter, async (req: Request, res: any) => {
    if (!isAdmin(req)) {
      return res.status(403).json({
        ok: false,
        code: 'NOT_PLATFORM_ADMIN',
        message: 'Only an explicitly configured Platform Admin can open platform action history.',
      });
    }
    const db = getDb();
    if (!db) return unavailable(res);
    const rawOffset = Number(req.query?.offset || 0);
    const offset = Number.isFinite(rawOffset) ? Math.max(0, Math.min(MAX_OFFSET, Math.floor(rawOffset))) : 0;

    const readSource = async (source: AuditSource, table: string, columns: string, orderColumn = 'created_at') => {
      try {
        let query = db.from(table).select(columns);
        if (source === 'notifications' && orderColumn === 'retracted_at') {
          query = query.not('retracted_at', 'is', null);
        }
        const { data, error } = await query
          .order(orderColumn, { ascending: false })
          .order('id', { ascending: false })
          .range(offset, offset + PAGE_SIZE_PER_SOURCE);
        if (error) {
          const missing = isMissingSchema(error);
          return {
            rows: [] as Record<string, unknown>[],
            hasMore: false,
            state: {
              status: missing ? 'unavailable' as const : 'error' as const,
              code: missing ? 'MIGRATION_MISSING' as const : 'DB_ERROR' as const,
              message: missing ? migrationMessage(source) : 'This protected action feed could not be read.',
            } satisfies SourceState,
          };
        }
        const fetched = Array.isArray(data) ? data as unknown as Record<string, unknown>[] : [];
        return {
          rows: fetched.slice(0, PAGE_SIZE_PER_SOURCE),
          hasMore: offset < MAX_OFFSET && fetched.length > PAGE_SIZE_PER_SOURCE,
          state: { status: 'ready' } satisfies SourceState,
        };
      } catch {
        return {
          rows: [] as Record<string, unknown>[],
          hasMore: false,
          state: { status: 'error', code: 'DB_ERROR', message: 'This protected action feed could not be read.' } satisfies SourceState,
        };
      }
    };

    try {
      const [commerce, safety, notices, noticeRetractions] = await Promise.all([
        readSource('commerce', 'platform_commerce_audit', COMMERCE_COLUMNS),
        readSource('safety', 'platform_safety_audit', SAFETY_COLUMNS),
        readSource('notifications', 'platform_notifications', NOTICE_COLUMNS, 'created_at'),
        readSource('notifications', 'platform_notifications', NOTICE_COLUMNS, 'retracted_at'),
      ]);
      const noticeChecksReady = Number(notices.state.status === 'ready') + Number(noticeRetractions.state.status === 'ready');
      const noticeMigrationMissing = notices.state.status !== 'ready' && notices.state.code === 'MIGRATION_MISSING'
        || noticeRetractions.state.status !== 'ready' && noticeRetractions.state.code === 'MIGRATION_MISSING';
      const noticeState: SourceState = noticeChecksReady === 2
        ? { status: 'ready' }
        : {
          status: noticeChecksReady === 1 ? 'partial' : noticeMigrationMissing ? 'unavailable' : 'error',
          code: noticeMigrationMissing ? 'MIGRATION_MISSING' : 'DB_ERROR',
          message: noticeChecksReady === 0
            ? notices.state.status !== 'ready' ? notices.state.message : noticeRetractions.state.status !== 'ready' ? noticeRetractions.state.message : 'The notice feed could not be read.'
            : 'The notice feed could not fully check both recent sends and recent retractions; some events may be missing.',
        };
      const notificationRowsById = new Map<string, Record<string, unknown>>();
      for (const row of [...notices.rows, ...noticeRetractions.rows]) {
        const id = text(row.id, 120);
        if (id) notificationRowsById.set(id, { ...notificationRowsById.get(id), ...row });
      }
      const noticeRows = [...notificationRowsById.values()];

      const sources: Record<AuditSource, SourceState> = {
        commerce: commerce.state,
        safety: safety.state,
        notifications: noticeState,
      };
      const availableFeeds = Number(commerce.state.status === 'ready' || commerce.rows.length > 0)
        + Number(safety.state.status === 'ready' || safety.rows.length > 0)
        + Number(noticeState.status === 'ready' || noticeRows.length > 0);
      if (availableFeeds === 0) {
        return res.status(503).json({
          ok: false,
          code: 'AUDIT_FEEDS_UNAVAILABLE',
          message: 'No protected Platform Admin audit source could be read. Check the listed migrations and database connection.',
          sources,
        });
      }

      const rows: AuditRow[] = [];
      for (const row of commerce.rows) {
        rows.push({
          id: `commerce:${text(row.id, 120)}`,
          source: 'commerce',
          action: text(row.action, 80),
          entityType: row.action === 'settle_payout' ? 'payout' : 'store order',
          entityId: text(row.entity_id, 120),
          actorId: text(row.actor_id, 120),
          actorEmail: text(row.actor_email, 254),
          reason: text(row.reason),
          outcome: text(row.outcome, 40) || 'unknown',
          createdAt: text(row.created_at, 80),
          paymentGateway: text(row.payment_gateway, 80),
          externalReference: text(row.external_reference, 160),
        });
      }
      for (const row of safety.rows) {
        rows.push({
          id: `safety:${text(row.id, 120)}`,
          source: 'safety',
          action: text(row.action, 80),
          entityType: 'public institute review',
          entityId: text(row.entity_id, 120),
          actorId: text(row.actor_id, 120),
          actorEmail: text(row.actor_email, 254),
          reason: text(row.reason),
          outcome: text(row.outcome, 40) || 'unknown',
          createdAt: text(row.created_at, 80),
          previousStatus: text(row.previous_status, 40),
          newStatus: text(row.new_status, 40),
        });
      }
      for (const row of noticeRows) {
        const noticeId = text(row.id, 120);
        rows.push({
          id: `notice:${noticeId}:published`,
          source: 'notifications',
          action: 'publish_notice',
          entityType: 'platform notice',
          entityId: noticeId,
          actorId: text(row.created_by, 120),
          actorEmail: text(row.created_by_email, 254),
          reason: '',
          outcome: 'succeeded',
          createdAt: text(row.created_at, 80),
          targetRole: text(row.target_role, 40),
          summary: text(row.title, 90),
        });
        if (row.retracted_at) {
          rows.push({
            id: `notice:${noticeId}:retracted`,
            source: 'notifications',
            action: 'retract_notice',
            entityType: 'platform notice',
            entityId: noticeId,
            actorId: text(row.retracted_by, 120),
            actorEmail: text(row.retracted_by_email, 254),
            reason: text(row.retraction_reason),
            outcome: 'succeeded',
            createdAt: text(row.retracted_at, 80),
            targetRole: text(row.target_role, 40),
            summary: text(row.title, 90),
          });
        }
      }

      rows.sort((left, right) => {
        const leftTime = Date.parse(left.createdAt);
        const rightTime = Date.parse(right.createdAt);
        return (Number.isFinite(rightTime) ? rightTime : 0) - (Number.isFinite(leftTime) ? leftTime : 0)
          || right.id.localeCompare(left.id);
      });
      const hasMore = offset < MAX_OFFSET
        && [commerce.hasMore, safety.hasMore, notices.hasMore, noticeRetractions.hasMore].some(Boolean);
      return res.json({ ok: true, rows, offset, limit: PAGE_SIZE_PER_SOURCE, hasMore, sources });
    } catch {
      return res.status(500).json({
        ok: false,
        code: 'DB_ERROR',
        message: 'Platform action history could not be assembled. Refresh before retrying.',
      });
    }
  });
}
