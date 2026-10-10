import { authorizedFetch, explainAuthFailure } from './serverAuth';

export type ReviewModerationFilter = 'all' | 'visible' | 'hidden';
export type ReviewModerationAction = 'hide' | 'restore';

export interface PlatformSafetyReview {
  id: string;
  institutionId: string;
  institutionName: string;
  institutionSchoolConnectId: string;
  authorId: string;
  authorName: string;
  authorRole: 'student' | 'parent';
  authorClass: string;
  rating: number;
  text: string;
  createdAt: string;
  moderationStatus: 'visible' | 'hidden';
  moderationReason: string;
  moderatedAt: string;
  moderatedBy: string;
}

export interface PlatformSafetyAuditEntry {
  id: string;
  actorId: string;
  actorEmail: string;
  action: string;
  entityId: string;
  reason: string;
  previousStatus: string;
  newStatus: string;
  outcome: string;
  createdAt: string;
}

export interface SafetyResult<T> {
  ok: boolean;
  data?: T;
  code?: string;
  message?: string;
}

function text(value: unknown): string {
  return typeof value === 'string' ? value : value == null ? '' : String(value);
}

function number(value: unknown): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function reviewFromRow(row: Record<string, unknown>): PlatformSafetyReview {
  return {
    id: text(row.id),
    institutionId: text(row.institutionId),
    institutionName: text(row.institutionName),
    institutionSchoolConnectId: text(row.institutionSchoolConnectId),
    authorId: text(row.authorId),
    authorName: text(row.authorName),
    authorRole: row.authorRole === 'parent' ? 'parent' : 'student',
    authorClass: text(row.authorClass),
    rating: Math.max(1, Math.min(5, number(row.rating))),
    text: text(row.text),
    createdAt: text(row.createdAt),
    moderationStatus: row.moderationStatus === 'hidden' ? 'hidden' : 'visible',
    moderationReason: text(row.moderationReason),
    moderatedAt: text(row.moderatedAt),
    moderatedBy: text(row.moderatedBy),
  };
}

function auditFromRow(row: Record<string, unknown>): PlatformSafetyAuditEntry {
  return {
    id: text(row.id),
    actorId: text(row.actorId),
    actorEmail: text(row.actorEmail),
    action: text(row.action),
    entityId: text(row.entityId),
    reason: text(row.reason),
    previousStatus: text(row.previousStatus),
    newStatus: text(row.newStatus),
    outcome: text(row.outcome),
    createdAt: text(row.createdAt),
  };
}

async function request<T>(
  path: string,
  options: { method?: 'GET' | 'POST'; body?: unknown; profile?: Record<string, unknown> | null } = {},
): Promise<SafetyResult<T>> {
  let response: Response;
  try {
    response = await authorizedFetch(
      path,
      {
        method: options.method || 'GET',
        headers: { accept: 'application/json', ...(options.body === undefined ? {} : { 'Content-Type': 'application/json' }) },
        ...(options.body === undefined ? {} : { body: JSON.stringify(options.body) }),
      },
      { profile: options.profile },
    );
  } catch {
    return { ok: false, code: 'NETWORK_ERROR', message: 'Safety service tak nahi pahunch paye. Connection check karke retry karein.' };
  }

  const body = await response.json().catch(() => null) as Record<string, unknown> | null;
  if (response.ok && body?.ok === true) return { ok: true, data: body as T, message: text(body.message) || undefined };
  return {
    ok: false,
    code: text(body?.code) || (response.status === 401 ? 'SESSION_EXPIRED' : response.status === 403 ? 'NOT_PLATFORM_ADMIN' : 'FAILED'),
    message: response.status === 401 || response.status === 403
      ? explainAuthFailure(response.status, body)
      : text(body?.message) || 'Review moderation could not be completed. Refresh and retry.',
  };
}

export async function fetchPlatformSafetyReviews(
  status: ReviewModerationFilter,
  offset = 0,
  profile?: Record<string, unknown> | null,
): Promise<SafetyResult<{ rows: PlatformSafetyReview[]; audit: PlatformSafetyAuditEntry[]; offset: number; limit: number; hasMore: boolean; truncated: boolean }>> {
  const params = new URLSearchParams({ status, offset: String(offset) });
  const result = await request<{
    rows: Record<string, unknown>[];
    audit: Record<string, unknown>[];
    offset: number;
    limit: number;
    hasMore: boolean;
    truncated: boolean;
  }>(`/api/platform-admin/safety/reviews?${params.toString()}`, { profile });
  if (!result.ok || !result.data) return { ok: false, code: result.code, message: result.message };
  return {
    ...result,
    data: {
      ...result.data,
      rows: Array.isArray(result.data.rows) ? result.data.rows.map(reviewFromRow) : [],
      audit: Array.isArray(result.data.audit) ? result.data.audit.map(auditFromRow) : [],
      truncated: result.data.truncated === true,
    },
  };
}

export function moderatePlatformReview(
  input: { reviewId: string; action: ReviewModerationAction; reason: string },
  profile?: Record<string, unknown> | null,
): Promise<SafetyResult<{ moderationStatus: 'visible' | 'hidden'; auditRecorded: boolean; message: string }>> {
  return request('/api/platform-admin/safety/reviews/moderate', { method: 'POST', body: input, profile });
}
