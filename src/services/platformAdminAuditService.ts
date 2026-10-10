import { authorizedFetch, explainAuthFailure } from './serverAuth';

export type PlatformAdminAuditSource = 'commerce' | 'safety' | 'notifications';
export type PlatformAdminAuditSourceState =
  | { status: 'ready' }
  | { status: 'partial' | 'unavailable' | 'error'; code: 'MIGRATION_MISSING' | 'DB_ERROR'; message: string };

export interface PlatformAdminAuditEntry {
  id: string;
  source: PlatformAdminAuditSource;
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
}

export interface PlatformAdminAuditData {
  rows: PlatformAdminAuditEntry[];
  offset: number;
  limit: number;
  hasMore: boolean;
  sources: Record<PlatformAdminAuditSource, PlatformAdminAuditSourceState>;
}

export interface PlatformAdminAuditResult {
  ok: boolean;
  data?: PlatformAdminAuditData;
  code?: string;
  message?: string;
  sources?: Record<PlatformAdminAuditSource, PlatformAdminAuditSourceState>;
}

const SOURCE_IDS: PlatformAdminAuditSource[] = ['commerce', 'safety', 'notifications'];

function text(value: unknown): string {
  return typeof value === 'string' ? value : value == null ? '' : String(value);
}

function sourceState(value: unknown): PlatformAdminAuditSourceState {
  if (!value || typeof value !== 'object') return { status: 'ready' };
  const row = value as Record<string, unknown>;
  if (row.status === 'partial' || row.status === 'unavailable' || row.status === 'error') {
    return {
      status: row.status,
      code: row.code === 'MIGRATION_MISSING' ? 'MIGRATION_MISSING' : 'DB_ERROR',
      message: text(row.message) || 'This protected action feed is unavailable.',
    };
  }
  return { status: 'ready' };
}

function auditEntry(value: unknown): PlatformAdminAuditEntry {
  const row = value && typeof value === 'object' ? value as Record<string, unknown> : {};
  const source = SOURCE_IDS.includes(row.source as PlatformAdminAuditSource)
    ? row.source as PlatformAdminAuditSource
    : 'commerce';
  return {
    id: text(row.id),
    source,
    action: text(row.action),
    entityType: text(row.entityType),
    entityId: text(row.entityId),
    actorId: text(row.actorId),
    actorEmail: text(row.actorEmail),
    reason: text(row.reason),
    outcome: text(row.outcome) || 'unknown',
    createdAt: text(row.createdAt),
    paymentGateway: text(row.paymentGateway) || undefined,
    externalReference: text(row.externalReference) || undefined,
    targetRole: text(row.targetRole) || undefined,
    previousStatus: text(row.previousStatus) || undefined,
    newStatus: text(row.newStatus) || undefined,
    summary: text(row.summary) || undefined,
  };
}

export async function fetchPlatformAdminAudit(
  profile?: Record<string, unknown> | null,
  offset = 0,
): Promise<PlatformAdminAuditResult> {
  let response: Response;
  try {
    const params = new URLSearchParams({ offset: String(offset) });
    response = await authorizedFetch(
      `/api/platform-admin/audit?${params.toString()}`,
      { method: 'GET', headers: { accept: 'application/json' } },
      { profile },
    );
  } catch {
    return { ok: false, code: 'NETWORK_ERROR', message: 'Platform audit service tak nahi pahunch paye. Connection check karein.' };
  }

  const body = await response.json().catch(() => null) as Record<string, unknown> | null;
  const rawSources = body?.sources && typeof body.sources === 'object'
    ? body.sources as Record<string, unknown>
    : null;
  const sources = Object.fromEntries(SOURCE_IDS.map((source) => [source, sourceState(rawSources?.[source])])) as Record<PlatformAdminAuditSource, PlatformAdminAuditSourceState>;
  if (response.ok && body?.ok === true) {
    return {
      ok: true,
      data: {
        rows: Array.isArray(body.rows) ? body.rows.map(auditEntry) : [],
        offset: Number.isFinite(Number(body.offset)) ? Math.max(0, Math.floor(Number(body.offset))) : offset,
        limit: Number.isFinite(Number(body.limit)) ? Math.max(1, Math.floor(Number(body.limit))) : 20,
        hasMore: body.hasMore === true,
        sources,
      },
    };
  }
  return {
    ok: false,
    code: text(body?.code) || (response.status === 401 ? 'SESSION_EXPIRED' : response.status === 403 ? 'NOT_PLATFORM_ADMIN' : 'FAILED'),
    message: response.status === 401 || response.status === 403
      ? explainAuthFailure(response.status, body)
      : text(body?.message) || 'Platform action history could not be loaded.',
    ...(rawSources ? { sources } : {}),
  };
}
