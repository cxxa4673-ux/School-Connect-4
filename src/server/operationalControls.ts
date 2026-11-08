import crypto from 'crypto';
import type { NextFunction, Request, Response } from 'express';

export type FeatureFlagKey =
  | 'ai_tutor_enabled'
  | 'payments_checkout_enabled'
  | 'uploads_enabled'
  | 'forum_writes_enabled'
  | 'new_signups_enabled'
  | 'cursor_pagination_v1';

export interface FeatureFlagRule {
  enabled: boolean;
  /** Percentage rollout [0..100] evaluated deterministically per userId. */
  rolloutPct: number;
  allowedRoles?: string[];
}

const DEFAULT_FLAGS: Record<FeatureFlagKey, FeatureFlagRule> = {
  ai_tutor_enabled: { enabled: true, rolloutPct: 100 },
  payments_checkout_enabled: { enabled: true, rolloutPct: 100 },
  uploads_enabled: { enabled: true, rolloutPct: 100 },
  forum_writes_enabled: { enabled: true, rolloutPct: 100 },
  new_signups_enabled: { enabled: true, rolloutPct: 100 },
  cursor_pagination_v1: { enabled: true, rolloutPct: 100 },
};

export function deterministicBucket(flag: string, subjectId: string): number {
  const digest = crypto.createHash('sha256').update(`${flag}:${subjectId}`, 'utf8').digest();
  return digest.readUInt32BE(0) % 100;
}

export class FeatureFlagRegistry {
  private overrides = new Map<FeatureFlagKey, Partial<FeatureFlagRule>>();

  constructor(private readonly readEnv: (name: string) => string | undefined = (n) => process.env[n]) {}

  setOverride(flag: FeatureFlagKey, rule: Partial<FeatureFlagRule>): void {
    this.overrides.set(flag, { ...this.overrides.get(flag), ...rule });
  }

  clearOverride(flag: FeatureFlagKey): void {
    this.overrides.delete(flag);
  }

  evaluate(flag: FeatureFlagKey, context: { userId?: string; role?: string } = {}): boolean {
    const envName = `FF_${flag.toUpperCase()}`;
    const envRaw = String(this.readEnv(envName) ?? '').trim().toLowerCase();
    if (envRaw === 'false' || envRaw === '0' || envRaw === 'off') return false;
    if (envRaw === 'true' || envRaw === '1' || envRaw === 'on') return true;

    const base = DEFAULT_FLAGS[flag];
    const merged: FeatureFlagRule = { ...base, ...this.overrides.get(flag) };
    if (!merged.enabled) return false;
    if (merged.allowedRoles && merged.allowedRoles.length > 0) {
      if (!context.role || !merged.allowedRoles.includes(context.role)) return false;
    }
    if (merged.rolloutPct >= 100) return true;
    if (merged.rolloutPct <= 0) return false;
    if (!context.userId) return false;
    return deterministicBucket(flag, context.userId) < merged.rolloutPct;
  }

  snapshot(): Record<FeatureFlagKey, FeatureFlagRule> {
    const out = {} as Record<FeatureFlagKey, FeatureFlagRule>;
    for (const key of Object.keys(DEFAULT_FLAGS) as FeatureFlagKey[]) {
      const enabledByEnv = this.evaluate(key, { userId: 'probe', role: 'institution_admin' });
      out[key] = {
        ...DEFAULT_FLAGS[key],
        ...this.overrides.get(key),
        enabled: enabledByEnv,
      };
    }
    return out;
  }
}

export interface MaintenanceModeOptions {
  isMaintenanceEnabled: () => boolean;
  retryAfterSeconds?: number;
  bypassPrefixes?: string[];
}

/**
 * Instant maintenance-mode circuit switch.
 * Allows health probes and platform-admin controls through while answering all
 * other `/api/*` traffic with HTTP 503 + `Retry-After`.
 */
export function createMaintenanceModeMiddleware(options: MaintenanceModeOptions) {
  const retryAfter = Math.max(30, options.retryAfterSeconds ?? 300);
  const bypass = options.bypassPrefixes ?? ['/api/health', '/api/v1/health', '/api/platform-admin/'];

  return function maintenanceModeMiddleware(req: Request, res: Response, next: NextFunction): void {
    if (!options.isMaintenanceEnabled()) {
      next();
      return;
    }

    const reqPath = req.path || req.url || '';
    if (!reqPath.startsWith('/api/') || bypass.some((p) => reqPath.startsWith(p))) {
      next();
      return;
    }

    res.setHeader('Retry-After', String(retryAfter));
    res.status(503).json({
      error: 'Service Unavailable',
      code: 'MAINTENANCE_MODE',
      message: 'Scheduled maintenance is in progress. Please try again in a few minutes.',
      retryAfterSeconds: retryAfter,
    });
  };
}
