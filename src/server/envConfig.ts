export interface EnvValidationIssue {
  key: string;
  severity: 'error' | 'warning';
  reason: string;
}

export interface EnvValidationReport {
  valid: boolean;
  mode: 'production' | 'development' | 'test';
  issues: EnvValidationIssue[];
}

function readTrimmed(envMap: Record<string, string | undefined>, key: string): string {
  const v = envMap[key];
  return typeof v === 'string' ? v.trim() : '';
}

function isValidHttpsOrLocalUrl(raw: string, allowHttpLocal: boolean): boolean {
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === 'https:') return true;
    if (allowHttpLocal && parsed.protocol === 'http:') return true;
    return false;
  } catch {
    return false;
  }
}

export function validateRuntimeEnv(
  envMap: Record<string, string | undefined> = process.env,
): EnvValidationReport {
  const nodeEnv = readTrimmed(envMap, 'NODE_ENV') || 'development';
  const mode: EnvValidationReport['mode'] =
    nodeEnv === 'production' ? 'production' : nodeEnv === 'test' ? 'test' : 'development';
  const isProd = mode === 'production';
  const issues: EnvValidationIssue[] = [];

  const dbUrl =
    readTrimmed(envMap, 'VITE_SUPABASE_URL') || readTrimmed(envMap, 'SUPABASE_URL');
  const anonKey =
    readTrimmed(envMap, 'VITE_SUPABASE_ANON_KEY') || readTrimmed(envMap, 'SUPABASE_ANON_KEY');
  const serviceKey = readTrimmed(envMap, 'SUPABASE_SERVICE_ROLE_KEY');
  const sessionSecret =
    readTrimmed(envMap, 'APP_SESSION_SECRET') || readTrimmed(envMap, 'ADMIN_PANEL_SECRET');

  if (dbUrl && !isValidHttpsOrLocalUrl(dbUrl, !isProd)) {
    issues.push({
      key: 'SUPABASE_URL',
      severity: 'error',
      reason: 'Database endpoint URL must be a valid HTTPS origin in production.',
    });
  }

  if (isProd) {
    if (!dbUrl || !anonKey) {
      issues.push({
        key: 'SUPABASE_URL',
        severity: 'warning',
        reason: 'Primary cloud database URL or public key is absent; in-memory storage remains active.',
      });
    }
    if (dbUrl && !serviceKey) {
      issues.push({
        key: 'SUPABASE_SERVICE_ROLE_KEY',
        severity: 'warning',
        reason: 'Privileged backend database key is unset; administrative RPC routes will be restricted.',
      });
    }
    if (!sessionSecret || sessionSecret.length < 32) {
      issues.push({
        key: 'APP_SESSION_SECRET',
        severity: 'warning',
        reason: 'Session signing secret should be at least 32 characters in production.',
      });
    }
  }

  const aiDailyLimit = readTrimmed(envMap, 'AI_GLOBAL_DAILY_REQUEST_LIMIT');
  if (aiDailyLimit) {
    const parsed = Number.parseInt(aiDailyLimit, 10);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      issues.push({
        key: 'AI_GLOBAL_DAILY_REQUEST_LIMIT',
        severity: 'error',
        reason: 'Daily AI ceiling must be a positive integer.',
      });
    }
  }

  const portRaw = readTrimmed(envMap, 'PORT');
  if (portRaw) {
    const port = Number.parseInt(portRaw, 10);
    if (!Number.isFinite(port) || port < 1 || port > 65535) {
      issues.push({
        key: 'PORT',
        severity: 'error',
        reason: 'Listening port must be an integer between 1 and 65535.',
      });
    }
  }

  return {
    valid: !issues.some((i) => i.severity === 'error'),
    mode,
    issues,
  };
}
