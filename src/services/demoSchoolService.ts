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
