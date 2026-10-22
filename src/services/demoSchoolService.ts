/**
 * Demo school — the CLIENT's calls.
 *
 * Thin on purpose. The server answers every question that matters ("may this
 * account load a demo?", "which persona is this lens?", "is it gone yet?"), and
 * this module only turns those answers into typed values for the UI. Nothing
 * here decides access, and nothing here invents a success the server did not
 * report.
 */

import { authorizedFetch } from './serverAuth';
import type { DemoLens } from '../lib/demoSession';

export interface DemoDatasetSummary {
  id: string;
  institutionCode: string;
  schoolName: string;
  counts: Record<string, number>;
  /** Stage -> rows written. The resume point after a dropped connection. */
  stages?: Record<string, number>;
  /** The school is complete (every stage recorded). */
  ready?: boolean;
  failures: Array<{ stage: string; message: string }>;
  createdAt: string;
}

export interface DemoStatus {
  configured: boolean;
  canUseDemo: boolean;
  dataset: DemoDatasetSummary | null;
  migrationMissing?: boolean;
}

export interface DemoPersonaProfile {
  id: string;
  name: string;
  email: string;
  role: string;
  accountType: string;
  schoolConnectId: string;
  avatar: string;
  targetExam: string;
  standardClass: string;
  institutionId: string;
  institutionName: string;
  linkedChildIds: string[];
  instituteDesignation: string;
  notificationPrefs: Record<string, boolean>;
  createdAt: string;
}

export interface DemoSeedResult {
  datasetId: string;
  counts: Record<string, number>;
  planned: Record<string, number>;
  failures: Array<{ stage: string; message: string }>;
  institutionCode: string;
  schoolName: string;
  personas: Record<DemoLens, DemoPersonaProfile>;
  /** True when the server found a complete school and wrote nothing. */
  reused?: boolean;
  /** How long the build took server-side, for the "it is slow" conversations. */
  durationMs?: number;
}

interface Envelope {
  ok?: boolean;
  code?: string;
  message?: string;
}

async function json<T>(res: Response): Promise<T & Envelope> {
  try {
    return (await res.json()) as T & Envelope;
  } catch {
    return { ok: false, code: 'BAD_RESPONSE', message: 'The server sent an answer this app could not read.' } as T &
      Envelope;
  }
}

/** What this account may do, and whether a demo is already loaded. */
export async function fetchDemoStatus(): Promise<DemoStatus> {
  try {
    const res = await authorizedFetch('/api/demo/status');
    if (!res.ok) return { configured: false, canUseDemo: false, dataset: null };
    const body = await json<DemoStatus>(res);
    return {
      configured: Boolean(body.configured),
      canUseDemo: Boolean(body.canUseDemo),
      dataset: body.dataset || null,
      migrationMissing: Boolean(body.migrationMissing),
    };
  } catch {
    return { configured: false, canUseDemo: false, dataset: null };
  }
}

export async function seedDemoSchool(schoolName?: string): Promise<
  | { ok: true; result: DemoSeedResult }
  | { ok: false; code: string; message: string; migrationMissing?: boolean }
> {
  try {
    const res = await authorizedFetch('/api/demo/seed', {
      method: 'POST',
      body: JSON.stringify({ schoolName: schoolName || '' }),
    });
    const body = await json<DemoSeedResult>(res);
    if (!res.ok || body.ok === false) {
      const code = body.code || 'SEED_FAILED';
      return {
        ok: false,
        code,
        // Passed through so the card can say WHICH setup step is missing
        // instead of leaving a button that silently snaps back.
        migrationMissing: Boolean((body as { migrationMissing?: boolean }).migrationMissing),
        // The server cuts its own work at 55 s (see requestTimeout.ts). That is
        // not a dead end: a retry either finds the finished ledger row (instant)
        // or clears the half-written rows by their prefix and rebuilds. Say so,
        // instead of the generic sentence that made the button look broken.
        message:
          code === 'REQUEST_TIMEOUT'
            ? 'The school took too long to build. Tap Load demo school again — it resumes instead of starting over.'
            : body.message || 'The demo school could not be created.',
      };
    }
    return { ok: true, result: body as unknown as DemoSeedResult };
  } catch {
    return {
      ok: false,
      code: 'NETWORK',
      message: 'Could not reach the server. Check your connection and try again.',
    };
  }
}

export async function removeDemoSchool(): Promise<
  | { ok: true; leftovers: Record<string, number> }
  | { ok: false; code: string; message: string }
> {
  try {
    const res = await authorizedFetch('/api/demo', { method: 'DELETE' });
    const body = await json<{ leftovers?: Record<string, number> }>(res);
    if (!res.ok || body.ok === false) {
      return {
        ok: false,
        code: body.code || 'DEMO_DELETE_FAILED',
        message: body.message || 'The demo school could not be removed.',
      };
    }
    return { ok: true, leftovers: body.leftovers || {} };
  } catch {
    return { ok: false, code: 'NETWORK', message: 'Could not reach the server. Try again.' };
  }
}

/** The full profile the app boots as for one lens. */
export async function fetchDemoPersona(
  lens: DemoLens
): Promise<{ ok: true; profile: DemoPersonaProfile } | { ok: false; code: string; message: string }> {
  try {
    const res = await authorizedFetch(`/api/demo/persona?lens=${encodeURIComponent(lens)}`);
    const body = await json<{ profile: DemoPersonaProfile }>(res);
    if (!res.ok || body.ok === false || !body.profile) {
      return {
        ok: false,
        code: body.code || 'DEMO_PERSONA_FAILED',
        message: body.message || 'That demo persona is not available.',
      };
    }
    return { ok: true, profile: body.profile };
  } catch {
    return { ok: false, code: 'NETWORK', message: 'Could not reach the server. Try again.' };
  }
}

/* -------------------------------------------------------------------------- */
/* The step chain                                                              */
/* -------------------------------------------------------------------------- */

/**
 * The steps the server accepts, in order. MUST match
 * `DEMO_SEED_SEQUENCE` in `src/server/demoSchool.ts` (a test compares them).
 *
 * WHY STEPS: a demo is ~5,000 rows. Sending it as one request made the button
 * depend on one serverless invocation finishing in time — it did not, at 30 s
 * and again at 55 s. Each step here is small (the biggest is the register), so
 * no single call can come close to a deadline, and every step is recorded in the
 * ledger: a dropped connection or a closed tab resumes instead of restarting.
 */
export const DEMO_SEED_STEPS = [
  'prepare',
  'profiles',
  'institution',
  'timetable',
  'assignments',
  'tests',
  'channels',
  'audit',
  'attendance',
  'submissions',
  'marks',
  'attempts',
  'messages',
  'finish',
] as const;

export interface DemoStepResult {
  ok: boolean;
  stage: string;
  index: number;
  total: number;
  written: number;
  ready?: boolean;
  code?: string;
  message?: string;
  migrationMissing?: boolean;
  failures: Array<{ stage: string; message: string }>;
}

export async function seedDemoStep(stage: string, schoolName?: string): Promise<DemoStepResult> {
  const res = await authorizedFetch('/api/demo/seed/step', {
    method: 'POST',
    body: JSON.stringify({ stage, schoolName: schoolName || '' }),
  });
  const body = await json<DemoStepResult>(res);
  return {
    ok: Boolean(body.ok && res.ok),
    stage,
    index: Number(body.index || 0),
    total: Number(body.total || DEMO_SEED_STEPS.length),
    written: Number(body.written || 0),
    ready: Boolean(body.ready),
    code: body.code,
    message: body.message,
    migrationMissing: Boolean(body.migrationMissing),
    failures: Array.isArray(body.failures) ? body.failures : [],
  };
}

/** Which steps this account already has recorded (from `/api/demo/status`). */
export async function fetchSeedProgress(): Promise<{ stages: Record<string, number>; ready: boolean }> {
  const status = await fetchDemoStatus();
  const dataset = status.dataset as (DemoDatasetSummary & { stages?: Record<string, number>; ready?: boolean }) | null;
  return { stages: dataset?.stages || {}, ready: Boolean(dataset?.ready) };
}

export interface RunSeedResult {
  ok: boolean;
  message?: string;
  failures: Array<{ stage: string; message: string }>;
  /** The step that stopped the run, when one did. */
  failedStage?: string;
  migrationMissing?: boolean;
}

/**
 * Walk the whole chain, resuming from whatever the ledger already holds.
 *
 * A failed step is retried ONCE after a short pause (a cold Postgres connection
 * or a rate limiter needs a breath); if it still fails the run stops and reports
 * that step with the server's own message — never a generic "try again".
 */
export async function runDemoSeed(opts: {
  schoolName?: string;
  onProgress?: (done: number, total: number, stage: string) => void;
  skip?: Record<string, number>;
  /** Stop after this many consecutive failures (default 1). */
  maxFailures?: number;
} = {}): Promise<RunSeedResult> {
  const { schoolName = '', onProgress, skip = {}, maxFailures = 1 } = opts;
  const total = DEMO_SEED_STEPS.length;
  const failures: Array<{ stage: string; message: string }> = [];
  let done = 0;

  for (const stage of DEMO_SEED_STEPS) {
    // A data stage already in the ledger is skipped; `prepare` and `finish`
    // always run (prepare is idempotent, finish verifies).
    if (stage !== 'prepare' && stage !== 'finish' && (skip[stage] || 0) > 0) {
      done += 1;
      onProgress?.(done, total, stage);
      continue;
    }
    let result = await seedDemoStep(stage, schoolName);
    if (!result.ok) {
      await new Promise((resolve) => setTimeout(resolve, 700));
      result = await seedDemoStep(stage, schoolName);
    }
    done += 1;
    onProgress?.(done, total, stage);
    if (!result.ok) {
      failures.push(...(result.failures.length ? result.failures : [{ stage, message: result.message || 'failed' }]));
      if (failures.length >= maxFailures) {
        return {
          ok: false,
          failedStage: stage,
          failures,
          migrationMissing: Boolean(result.migrationMissing),
          message:
            result.code === 'MIGRATION_MISSING'
              ? result.message || 'Run supabase/RUN_PENDING_MIGRATIONS.sql and retry.'
              : `${stage}: ${result.message || 'did not load'}`.slice(0, 400),
        };
      }
    }
  }
  return { ok: true, failures };
}
