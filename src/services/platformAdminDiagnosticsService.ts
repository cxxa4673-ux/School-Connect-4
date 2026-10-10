import { authorizedFetch, explainAuthFailure } from './serverAuth';

export type PlatformDiagnosticStatus =
  | 'healthy'
  | 'configured'
  | 'needs_configuration'
  | 'not_configured'
  | 'available'
  | 'error';

export interface PlatformDiagnosticCheck {
  status: PlatformDiagnosticStatus;
  detail: string;
  latencyMs?: number;
}

export interface PlatformAdminDiagnostics {
  checkedAt: string;
  checks: {
    database: PlatformDiagnosticCheck;
    storage: PlatformDiagnosticCheck;
    authentication: {
      supabase: PlatformDiagnosticCheck;
      firebase: PlatformDiagnosticCheck;
    };
    payments: {
      razorpay: PlatformDiagnosticCheck;
      upi: PlatformDiagnosticCheck;
      manual: PlatformDiagnosticCheck;
    };
    email: PlatformDiagnosticCheck;
  };
}

export interface PlatformAdminDiagnosticsResult {
  ok: boolean;
  data?: PlatformAdminDiagnostics;
  code?: string;
  message?: string;
}

const DIAGNOSTICS_TIMEOUT_MS = 12_000;
const STATUS_VALUES: PlatformDiagnosticStatus[] = [
  'healthy', 'configured', 'needs_configuration', 'not_configured', 'available', 'error',
];
const SAFE_AUTH_CODES = new Set([
  'SERVER_AUTH_NOT_CONFIGURED', 'AUTH_UPSTREAM_UNAVAILABLE', 'SESSION_EXPIRED',
  'SESSION_MISSING', 'SESSION_INVALID', 'NOT_PLATFORM_ADMIN',
]);

const SAFE_DETAILS = new Set([
  'Protected database credentials are not configured; no database read was attempted.',
  'The protected profile-table probe failed. Check database connectivity and applied schema.',
  'A protected, metadata-only database query succeeded.',
  'The protected database probe timed out or could not be reached.',
  'Protected storage credentials are not configured; no storage request was attempted.',
  'The storage metadata request failed. Check storage service access and project configuration.',
  'Storage metadata responded; no object names or file contents were read.',
  'The storage service timed out or could not be reached.',
  'Reports whether the server has Supabase URL and anon-key settings; no sign-in was attempted.',
  'Reports Firebase browser-config presence only; no user sign-in was attempted.',
  'Checks that both Razorpay server credentials are present; no payment or gateway request was made.',
  'Checks whether a direct UPI VPA is configured; this does not confirm a transfer.',
  'Offline/manual settlement can be recorded after an external transfer; this app does not send bank transfers.',
  'Transactional email credentials are configured; no message was sent or delivery-tested.',
  'No transactional email API key is configured; no message was sent.',
]);

function text(value: unknown): string {
  return typeof value === 'string' ? value : value == null ? '' : String(value);
}

function check(value: unknown): PlatformDiagnosticCheck {
  if (!value || typeof value !== 'object') {
    return { status: 'error', detail: 'The diagnostic result was not reported.' };
  }
  const row = value as Record<string, unknown>;
  const status = STATUS_VALUES.includes(row.status as PlatformDiagnosticStatus)
    ? row.status as PlatformDiagnosticStatus
    : 'error';
  const latency = Number(row.latencyMs);
  const candidateDetail = text(row.detail);
  return {
    status,
    detail: SAFE_DETAILS.has(candidateDetail) ? candidateDetail : 'Diagnostic detail omitted for safety.',
    ...(Number.isFinite(latency) && latency >= 0 && latency <= 60000 ? { latencyMs: latency } : {}),
  };
}

function object(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' ? value as Record<string, unknown> : {};
}

export async function fetchPlatformAdminDiagnostics(
  profile?: Record<string, unknown> | null,
): Promise<PlatformAdminDiagnosticsResult> {
  let response: Response;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), DIAGNOSTICS_TIMEOUT_MS);
  try {
    response = await authorizedFetch(
      '/api/platform-admin/diagnostics',
      {
        method: 'GET',
        headers: { accept: 'application/json' },
        cache: 'no-store',
        signal: controller.signal,
      },
      { profile },
    );
  } catch {
    return { ok: false, code: 'NETWORK_ERROR', message: 'Protected diagnostics service could not be reached.' };
  } finally {
    clearTimeout(timeout);
  }

  const body = await response.json().catch(() => null) as Record<string, unknown> | null;
  if (response.ok && body?.ok === true) {
    const checks = object(body.checks);
    const authentication = object(checks.authentication);
    const payments = object(checks.payments);
    return {
      ok: true,
      data: {
        checkedAt: text(body.checkedAt),
        checks: {
          database: check(checks.database),
          storage: check(checks.storage),
          authentication: {
            supabase: check(authentication.supabase),
            firebase: check(authentication.firebase),
          },
          payments: {
            razorpay: check(payments.razorpay),
            upi: check(payments.upi),
            manual: check(payments.manual),
          },
          email: check(checks.email),
        },
      },
    };
  }

  const responseCode = text(body?.code);
  const safeCode = SAFE_AUTH_CODES.has(responseCode) ? responseCode : '';
  return {
    ok: false,
    code: safeCode || (response.status === 401 ? 'SESSION_EXPIRED' : response.status === 403 ? 'NOT_PLATFORM_ADMIN' : 'FAILED'),
    message: response.status === 401 || response.status === 403
      ? explainAuthFailure(response.status, safeCode ? { code: safeCode } : null)
      : 'Protected system diagnostics could not be loaded.',
  };
}
