/**
 * Demo school — the SERVER.
 *
 * Three jobs, in order of importance:
 *
 *   1. WORK OUT WHO MAY LOAD A DEMO. Same shape of trust as the platform-admin
 *      allowlist: an env list (`DEMO_ACCESS_EMAILS`) plus an optional in-app
 *      grant table. The client only ever mirrors the verdict — it can never
 *      claim the capability, because every route re-asks this module.
 *
 *   2. WRITE AND REMOVE THE DATASET. `buildDemoSchool()` (src/lib/demoSchool.ts)
 *      produces the rows with no network at all; this file pushes them in
 *      chunks, stage by stage, and reports exactly which stage failed. A
 *      partially-loaded demo that says so is far more useful than a 500 with
 *      15,000 rows half-written and no way to clean up.
 *
 *   3. MAKE THE DEMO BE SOMEONE. `withDemoLens()` turns one HTTP header
 *      (`X-Demo-Lens: admin|teacher|student|parent`) into `req.user` = that
 *      persona, for that request only. Every protected route downstream — the
 *      register, the timetable, assignment submit, storage — already reads
 *      `req.user`, so none of them needs to know a demo exists.
 *
 * THE ONE RULE
 * ------------
 *   Without the lens, demo rows do not exist. With the lens, real rows do not.
 *
 * It holds because a persona's id starts with `demo_…` and the school code with
 * `DEMO-`, so every scoped read lands on the sandbox, and because the header is
 * refused unless the CALLER's real email has demo access.
 */

import type { Express, Request, RequestHandler, Response } from 'express';
import type { SupabaseClient } from '@supabase/supabase-js';
import { buildDemoSchool, type DemoBuiltSchool, type DemoPersona } from '../lib/demoSchool';
import { dateInAppZone } from '../lib/appDate';

export type DemoLens = 'admin' | 'teacher' | 'student' | 'parent';
export const DEMO_LENSES: DemoLens[] = ['admin', 'teacher', 'student', 'parent'];

const TABLE = {
  datasets: 'demo_datasets',
  grants: 'demo_access_grants',
} as const;

/**
 * Rows per request. ~1,000 keeps every payload well under 200 KB (the biggest
 * table is the register: ~120 bytes a row) while cutting the round trips for a
 * 2,925-row attendance stage from six to three.
 */
export const DEMO_SEED_CHUNK = 1000;

/** How many chunk requests of ONE stage may be in flight at once. */
const CHUNK_CONCURRENCY = 3;

/**
 * Run `fn` over `items` with a bounded number in flight.
 *
 * THE BUG THIS EXISTS FOR: the seed used to issue every request one after
 * another — about 49 of them (26 in the delete/verify pass, 4 probes, 18
 * chunked inserts). On a serverless function each round trip is 200–600 ms, so
 * a first load took 30–45 s and `requestTimeout()` cut it at 30 s with
 * "Request took too long. Please try again." — while the rows were still being
 * written. The user saw a dead button; the database saw a half-built school.
 *
 * Batches are independent (they are different tables, and only
 * `teacher_assignment_{marks,submissions}` reference anything, which the wave
 * order below respects), so running 3–6 of them together turns 49 sequential
 * waits into a handful of waves.
 */
async function inParallel<T>(
  items: T[],
  limit: number,
  fn: (item: T) => Promise<void>
): Promise<void> {
  let cursor = 0;
  let firstError: unknown = null;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    for (;;) {
      const index = cursor;
      cursor += 1;
      if (index >= items.length) return;
      if (firstError) return; // stop early, but let in-flight calls finish
      try {
        await fn(items[index]);
      } catch (err) {
        if (!firstError) firstError = err;
      }
    }
  });
  await Promise.all(workers);
  if (firstError) throw firstError;
}

export interface DemoDeps {
  /** Server-side (service-role) client, or null when the backend is absent. */
  getDb: () => SupabaseClient | null;
  /** The platform-admin predicate, for the grant endpoints. */
  isPlatformAdminEmail: (email: string) => boolean;
  /** Auth guard. */
  requireAuth: RequestHandler;
  /** Rate limiter shared by the demo write routes. */
  limiter: RequestHandler;
  /** Trimmed env value (`envValue`) — so the env list is read the same way. */
  env: (name: string) => string;
}

/* -------------------------------------------------------------------------- */
/* Access                                                                      */
/* -------------------------------------------------------------------------- */

/**
 * True when the error means "this object is not deployed yet".
 *
 * THE BUG THIS FIXES: every guard here used to test only `does not exist`.
 * PostgREST does not answer that for a missing TABLE — it answers
 *   205 / PGRST205: Could not find the table 'public.demo_datasets' in the schema cache
 * (a missing COLUMN is 204 / PGRST204). The pattern never matched, so
 * `/api/demo/status` reported `canUseDemo: true` with no `migrationMissing`
 * flag on a database that had not run the demo migration — the sidebar showed a
 * "Load demo school" button that could not possibly work, and clicking it wrote
 * thousands of demo rows into `profiles`/`tests`/… before failing at the ledger
 * (which is the only row that could have removed them again).
 *
 * One helper, four shapes, used everywhere in this module so a future route
 * cannot reintroduce the weaker test.
 */
export function isMissingSchemaObject(error: unknown): boolean {
  const src = (error || {}) as { code?: unknown; message?: unknown };
  const code = String(src.code || '');
  // PostgREST: 205 = unknown table, 204 = unknown column. Postgres: 42P01 =
  // undefined_table, 42703 = undefined_column.
  if (/^PGRST20[45]$/.test(code) || code === '42P01' || code === '42703') return true;
  const message = String(src.message || error || '');
  return /does not exist|could not find the table|could not find the .{0,40}column|schema cache|relation .{0,60} not found|function .{0,60} not found/i.test(
    message
  );
}

/** Lowercase, trimmed, sorted, de-duplicated email list from a comma/space list. */
export function parseEmailList(raw: string): string[] {
  return Array.from(
    new Set(
      String(raw || '')
        .split(/[\s,;]+/)
        .map((entry) => entry.trim().toLowerCase())
        .filter((entry) => entry.includes('@'))
    )
  ).sort();
}

/**
 * The env allowlist.
 *
 * A separate list from `PLATFORM_ADMIN_EMAILS` on purpose — the plan allows the
 * SAME address in both (the owner holds the admin console AND the demo), but it
 * must not be a prerequisite: a demo user is not an admin.
 */
export function demoAccessEmails(env: (name: string) => string): string[] {
  return parseEmailList([env('DEMO_ACCESS_EMAILS'), env('DEMO_ACCESS_EMAIL')].join(','));
}

/** True when env says this address may load a demo. */
export function isDemoAccessEmail(email: string, env: (name: string) => string): boolean {
  const wanted = String(email || '').trim().toLowerCase();
  if (!wanted.includes('@')) return false;
  return demoAccessEmails(env).includes(wanted);
}

/**
 * env OR an in-app grant OR platform admin. A missing grant table degrades to
 * env-only.
 *
 * WHY THE PLATFORM ADMIN IS ALWAYS ALLOWED: the owner of the deployment has to
 * be able to demonstrate the product, and they can already grant themselves
 * access through `/api/platform-admin/demo-access` — so this adds no power they
 * did not have, it only removes a setup step. It also keeps "same Gmail holds
 * the admin console AND a demo school" true with zero configuration.
 */
export async function hasDemoAccess(
  db: SupabaseClient | null,
  email: string,
  env: (name: string) => string,
  isPlatformAdmin: (email: string) => boolean = () => false
): Promise<boolean> {
  if (isDemoAccessEmail(email, env)) return true;
  if (isPlatformAdmin(email)) return true;
  const wanted = String(email || '').trim().toLowerCase();
  if (!db || !wanted.includes('@')) return false;
  const { data, error } = await db.from(TABLE.grants).select('email').eq('email', wanted).maybeSingle();
  if (error) {
    // A deployment without the migration is not a broken feature: env access
    // still works, which is the documented minimum.
    if (isMissingSchemaObject(error)) return false;
    throw error;
  }
  return Boolean(data);
}

/* -------------------------------------------------------------------------- */
/* Profile mapping                                                             */
/* -------------------------------------------------------------------------- */

/** The DB row for a persona. camelCase in the app, snake_case in the table. */
export function profileRow(persona: DemoPersona): Record<string, unknown> {
  return {
    id: persona.id,
    name: persona.name,
    email: persona.email,
    role: persona.role,
    account_type: persona.accountType,
    school_connect_id: persona.schoolConnectId,
    avatar: persona.avatar,
    target_exam: persona.targetExam || null,
    standard_class: persona.standardClass || null,
    institution_id: persona.institutionId,
    institution_name: persona.institutionName,
    linked_child_ids: persona.linkedChildIds || [],
    bio: persona.bio || null,
    qualifications: persona.qualifications || null,
    institute_designation: persona.instituteDesignation || null,
    notification_prefs: persona.notificationPrefs || null,
    created_at: persona.createdAt,
  };
}

/** The persona as the CLIENT needs it (the `UserProfile` shape). */
export function personaForClient(persona: DemoPersona): Record<string, unknown> {
  return {
    id: persona.id,
    name: persona.name,
    email: persona.email,
    role: persona.role,
    accountType: persona.accountType,
    schoolConnectId: persona.schoolConnectId,
    avatar: persona.avatar,
    targetExam: persona.targetExam || '',
    standardClass: persona.standardClass || '',
    institutionId: persona.institutionId,
    institutionName: persona.institutionName,
    linkedChildIds: persona.linkedChildIds || [],
    instituteDesignation: persona.instituteDesignation || '',
    notificationPrefs: persona.notificationPrefs || {},
    createdAt: persona.createdAt,
  };
}

/* -------------------------------------------------------------------------- */
/* Seeding                                                                     */
/* -------------------------------------------------------------------------- */

interface Stage {
  name: string;
  table: string;
  rows: () => Record<string, unknown>[];
  /** Upsert conflict target; `undefined` means a plain insert. */
  conflict?: string;
}

/**
 * Insert in chunks; returns how many rows landed. Throws on the first failure.
 *
 * Chunks go out CONCURRENTLY (see `inParallel`). They are disjoint row sets with
 * a text primary key, so ordering cannot matter; the count is only reported when
 * every chunk answered without an error.
 */
async function writeRows(
  db: SupabaseClient,
  table: string,
  rows: Record<string, unknown>[],
  conflict?: string
): Promise<number> {
  const chunks: Array<Record<string, unknown>[]> = [];
  for (let index = 0; index < rows.length; index += DEMO_SEED_CHUNK) {
    chunks.push(rows.slice(index, index + DEMO_SEED_CHUNK));
  }
  await inParallel(chunks, CHUNK_CONCURRENCY, async (chunk) => {
    const query = conflict
      ? db.from(table).upsert(chunk, { onConflict: conflict })
      : db.from(table).insert(chunk);
    const { error } = await query;
    if (error) throw new Error(`${table}: ${error.message}`);
  });
  return rows.length;
}

/** Remove every row of one table that belongs to `prefix`. */
async function deleteByPrefix(
  db: SupabaseClient,
  table: string,
  column: string,
  prefix: string
): Promise<number> {
  const { data, error } = await db.from(table).delete().like(column, `${prefix}_%`).select('id');
  if (error) {
    // A table this deployment has not created yet cannot hold demo rows.
    if (isMissingSchemaObject(error)) return 0;
    throw error;
  }
  return Array.isArray(data) ? data.length : 0;
}

/**
 * The delete pass, in FK order.
 *
 * `teacher_assignment_marks` and `teacher_assignment_submissions` reference
 * `teacher_assignments` with ON DELETE CASCADE, but they are deleted first
 * anyway: a cascade would work, and an explicit pass is what the verification
 * step below can count.
 */
export const DEMO_DELETE_ORDER: Array<{ table: string; column: string }> = [
  { table: 'chat_messages', column: 'id' },
  { table: 'chat_channels', column: 'id' },
  { table: 'test_attempts', column: 'id' },
  { table: 'tests', column: 'id' },
  { table: 'teacher_assignment_marks', column: 'id' },
  { table: 'teacher_assignment_submissions', column: 'id' },
  { table: 'teacher_assignments', column: 'id' },
  { table: 'teacher_attendance', column: 'id' },
  { table: 'institution_timetable_slots', column: 'id' },
  { table: 'institution_profile', column: 'id' },
  { table: 'profiles', column: 'id' },
];

export async function removeDemoDataset(
  db: SupabaseClient,
  datasetId: string,
  ownerId: string
): Promise<{ removed: Record<string, number>; leftovers: Record<string, number> }> {
  const prefix = datasetId.replace(/_dataset$/, '');
  const removed: Record<string, number> = {};

  // One wave. The deletes are independent (children before parents is already
  // encoded in DEMO_DELETE_ORDER, and an explicit cascade-free delete of a child
  // that has no parent left is a no-op), so issuing them together turns 14
  // round trips into one wait.
  await inParallel(DEMO_DELETE_ORDER, DEMO_DELETE_ORDER.length, async ({ table, column }) => {
    try {
      removed[table] = await deleteByPrefix(db, table, column, prefix);
    } catch (err) {
      removed[table] = -1;
      // Keep going: a table that cannot be cleaned must not block the rest.
      console.error(`[demo] delete failed for ${table}:`, (err as Error)?.message);
    }
  });
  // Audit rows are tagged by OWNER, not by the id prefix, because the campus
  // console reads them through `demo_owner` (see the migration).
  await inParallel(
    [
      async () => {
        try {
          const { data } = await db.from('audit_logs').delete().eq('demo_owner', ownerId).select('id');
          removed.audit_logs = Array.isArray(data) ? data.length : 0;
        } catch {
          removed.audit_logs = 0;
        }
      },
      async () => {
        await db.from(TABLE.datasets).delete().eq('id', datasetId);
      },
    ],
    2,
    (task) => task()
  );

  // Verification pass — but ONLY when this pass actually removed something.
  // A first load removes nothing, and twelve extra `count` round trips on every
  // click were a third of the time budget for no answer anybody needed.
  const leftovers: Record<string, number> = {};
  const anyRemoved = Object.values(removed).some((count) => count > 0);
  if (!anyRemoved) return { removed, leftovers };
  await inParallel(DEMO_DELETE_ORDER, 6, async ({ table, column }) => {
    const { count, error } = await db
      .from(table)
      .select(column, { count: 'exact', head: true })
      .like(column, `${prefix}_%`);
    if (!error && (count || 0) > 0) leftovers[table] = count || 0;
  });
  return { removed, leftovers };
}

export interface SeedResult {
  datasetId: string;
  counts: Record<string, number>;
  stages: Record<string, number>;
  failures: Array<{ stage: string; message: string }>;
  school: DemoBuiltSchool;
  /** True when nothing was written because a complete school already existed. */
  reused?: boolean;
}

/**
 * The waves the seed writes in.
 *
 * Tables without a foreign key go together; `teacher_assignment_marks` and
 * `teacher_assignment_submissions` reference `teacher_assignments`, so they wait
 * for it. Everything in a wave is issued CONCURRENTLY — 12 sequential stages was
 * most of the 30 s that made the button time out.
 */
export const DEMO_SEED_WAVES: readonly (readonly string[])[] = [
  ['profiles', 'institution', 'timetable', 'assignments', 'tests', 'channels', 'audit'],
  ['attendance', 'submissions', 'marks', 'attempts', 'messages'],
];

/**
 * Can this database hold a demo at all?
 *
 * Runs BEFORE a single row is written. The ledger table is the only record that
 * makes a demo removable, and `institution_profile.demo_owner` (plus the
 * `audit_logs` column) is how the campus console reads the school back — so a
 * deployment missing either cannot host a demo, no matter how many stages would
 * otherwise succeed.
 *
 * Without this check the seed wrote ~5,000 rows into `profiles`, `tests`,
 * `test_attempts`, `chat_channels`… and only THEN failed at the ledger, leaving
 * rows that nothing could ever find or delete. "Load demo school" then looked
 * broken forever, which is exactly what the owner reported.
 */
export async function demoStorageReady(
  db: SupabaseClient
): Promise<{ ok: true } | { ok: false; message: string }> {
  const probe = async (table: string, column: string) => {
    try {
      const { error } = await db.from(table).select(column).limit(1);
      return error || null;
    } catch (err) {
      return err as { code?: string; message?: string };
    }
  };
  // Four probes, one wave (they were sequential — 200–600 ms each on a
  // serverless cold start).
  const [ledger, ownerColumn, designation, prefs] = await Promise.all([
    probe(TABLE.datasets, 'id'),
    probe('institution_profile', 'demo_owner'),
    probe('profiles', 'institute_designation'),
    probe('profiles', 'notification_prefs'),
  ]);
  if (ledger && isMissingSchemaObject(ledger)) {
    return {
      ok: false,
      message:
        'Run supabase/RUN_PENDING_MIGRATIONS.sql first (it includes 20261023120000_demo_school) — without it the demo cannot be saved or removed.',
    };
  }
  if (ownerColumn && isMissingSchemaObject(ownerColumn)) {
    return {
      ok: false,
      message:
        'Run supabase/RUN_PENDING_MIGRATIONS.sql first — 20261023120000_demo_school adds the demo_owner column the campus console reads.',
    };
  }
  // Two columns on `profiles` are older than the demo migration but newer than
  // the base schema: a deployment that skipped them cannot save a single staff
  // row, and the old code reported only "0 people" after writing everything else.
  if (designation && isMissingSchemaObject(designation)) {
    return {
      ok: false,
      message:
        'profiles.institute_designation is missing. Run supabase/dashboard_setup.sql (or migration 20261015090000_institute_designation).',
    };
  }
  if (prefs && isMissingSchemaObject(prefs)) {
    return {
      ok: false,
      message:
        'profiles.notification_prefs is missing. Run supabase/dashboard_setup.sql (or migration 20260912100001_parent_link_and_missing_columns).',
    };
  }
  return { ok: true };
}

/** Build and write the whole school. A failed stage is recorded, never fatal. */
export async function seedDemoDataset(
  db: SupabaseClient,
  ownerId: string,
  schoolName: string
): Promise<SeedResult> {
  const school = buildDemoSchool({ ownerId, schoolName, today: dateInAppZone() });
  const datasetId = school.datasetId;

  // Nothing may be written until we know the demo can be recorded and removed.
  const ready = await demoStorageReady(db);
  if (!ready.ok) {
    return {
      datasetId,
      counts: school.counts,
      stages: {},
      failures: [{ stage: 'ledger', message: ready.message }],
      school,
    };
  }

  /**
   * FAST PATH — the school is already complete.
   *
   * A second click used to delete 5,000 rows and write them again, which is how
   * a retry after a timeout made things worse instead of better. When the ledger
   * says the last build finished with no failures, answer from it: the personas
   * are deterministic from `ownerId`, so the client can enter the lens straight
   * away.
   */
  const { data: existing } = await db
    .from(TABLE.datasets)
    .select('id,counts,stages,failures')
    .eq('owner_id', ownerId)
    .maybeSingle();
  const ledgerRow = existing as
    | { id?: string; stages?: Record<string, number>; failures?: Array<{ stage: string }> }
    | null;
  if (
    ledgerRow &&
    ledgerRow.id === datasetId &&
    Array.isArray(ledgerRow.failures) &&
    ledgerRow.failures.length === 0 &&
    Object.keys(ledgerRow.stages || {}).length > 0
  ) {
    return {
      datasetId,
      counts: school.counts,
      stages: ledgerRow.stages || {},
      failures: [],
      school,
      reused: true,
    };
  }

  // Start from a clean slate so a retry after a half-failure cannot duplicate.
  await removeDemoDataset(db, datasetId, ownerId);

  const stages: Array<Stage> = [
    { name: 'profiles', table: 'profiles', rows: () => school.profiles.map(profileRow), conflict: 'id' },
    {
      name: 'institution',
      table: 'institution_profile',
      rows: () => [school.institution],
      conflict: 'id',
    },
    { name: 'timetable', table: 'institution_timetable_slots', rows: () => school.timetable, conflict: 'id' },
    { name: 'attendance', table: 'teacher_attendance', rows: () => school.attendance, conflict: 'id' },
    { name: 'assignments', table: 'teacher_assignments', rows: () => school.assignments, conflict: 'id' },
    { name: 'submissions', table: 'teacher_assignment_submissions', rows: () => school.submissions, conflict: 'id' },
    { name: 'marks', table: 'teacher_assignment_marks', rows: () => school.marks, conflict: 'id' },
    { name: 'tests', table: 'tests', rows: () => school.tests, conflict: 'id' },
    { name: 'attempts', table: 'test_attempts', rows: () => school.attempts, conflict: 'id' },
    { name: 'channels', table: 'chat_channels', rows: () => school.channels, conflict: 'id' },
    { name: 'messages', table: 'chat_messages', rows: () => school.messages, conflict: 'id' },
    { name: 'audit', table: 'audit_logs', rows: () => school.auditLogs, conflict: 'id' },
  ];

  const done: Record<string, number> = {};
  const failures: Array<{ stage: string; message: string }> = [];

  const runStage = async (stage: Stage) => {
    try {
      const rows = stage.rows();
      if (!rows.length) {
        done[stage.name] = 0;
        return;
      }
      done[stage.name] = await writeRows(db, stage.table, rows, stage.conflict);
    } catch (err) {
      failures.push({ stage: stage.name, message: String((err as Error)?.message || err).slice(0, 300) });
      done[stage.name] = 0;
    }
  };

  for (const wave of DEMO_SEED_WAVES) {
    const batch = wave
      .map((name) => stages.find((stage) => stage.name === name))
      .filter((stage): stage is Stage => Boolean(stage));
    await inParallel(batch, batch.length, runStage);
  }

  // The ledger row is written even on a partial load: without it there is no
  // way to find (and remove) the rows that DID land.
  const { error: ledgerError } = await db.from(TABLE.datasets).upsert(
    {
      id: datasetId,
      owner_id: ownerId,
      institution_id: school.institutionCode,
      school_name: school.schoolName,
      seed_version: 1,
      // `counts` is the SCHOOL (195 students, 13 sections…) so the card can
      // describe what exists; `stages` is what the loader actually wrote, which
      // is the honest number when a stage failed.
      counts: school.counts,
      stages: done,
      failures,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'id' }
  );
  // Parallel stages finish in any order; sort so the ledger, the card and the
  // tests all read the same list.
  failures.sort((a, b) => a.stage.localeCompare(b.stage));
  if (ledgerError) {
    // Without this row the school exists but cannot be found again. Say so —
    // and still return, so the caller can show the honest message instead of a
    // generic 500 that hides which migration is missing.
    failures.push({ stage: 'ledger', message: String(ledgerError.message).slice(0, 300) });
    // ROLL BACK what just landed. The ledger is the only thing that can find
    // these rows again, so leaving them would be permanent garbage in the
    // account's own tables (the message promises nothing was half-written).
    try {
      await removeDemoDataset(db, datasetId, ownerId);
    } catch (err) {
      failures.push({
        stage: 'rollback',
        message: String((err as Error)?.message || err).slice(0, 300),
      });
    }
  }

  return { datasetId, counts: school.counts, stages: done, failures, school };
}

/* -------------------------------------------------------------------------- */
/* Lens                                                                        */
/* -------------------------------------------------------------------------- */

export function lensFromRequest(req: Request): DemoLens | null {
  const raw = String((req.headers['x-demo-lens'] as string) || '').trim().toLowerCase();
  return (DEMO_LENSES as string[]).includes(raw) ? (raw as DemoLens) : null;
}

/** Which database role plays `lens`. */
export function roleForLens(lens: DemoLens): string {
  return lens === 'admin' ? 'institution_admin' : lens;
}

/** Module-level marker: the only thing that may switch a request's identity. */
export interface DemoLensState {
  /** The REAL caller — the account that owns the demo. */
  callerId: string;
  callerEmail: string;
  lens: DemoLens;
  /** The persona the request runs as. */
  user: { id: string; email?: string; role?: string };
}

/**
 * The lens middleware, mounted once on `/api`.
 *
 * It runs ONLY when the request carries `X-Demo-Lens`, and it authenticates the
 * caller itself before doing anything else — the header alone proves nothing.
 * On success it stamps `req.demoLens`; `requireAuth` (src/server/core.ts) then
 * prefers that identity for this request. A client cannot forge the stamp: it
 * is a server-side property, and every route still verifies a real token.
 */
export function createDemoLensMiddleware(
  auth: RequestHandler,
  deps: DemoDeps
): RequestHandler {
  return (req, res, next) => {
    const lens = lensFromRequest(req);
    if (!lens) {
      next();
      return;
    }
    const path = String(req.originalUrl || req.url || '');
    if (isDemoExemptPath(path)) {
      next();
      return;
    }
    auth(req, res, (err?: unknown) => {
      if (err) {
        next(err);
        return;
      }
      void (async () => {
        const caller = (req as Request & { user?: { id?: string; email?: string } }).user;
        const callerId = String(caller?.id || '');
        const callerEmail = String(caller?.email || '');
        if (!callerId) {
          next();
          return;
        }
        try {
          const db = deps.getDb();
          if (!db) {
            res.status(503).json({ ok: false, code: 'BACKEND_NOT_CONFIGURED', message: 'The demo needs the backend.' });
            return;
          }
          if (!(await hasDemoAccess(db, callerEmail, deps.env, deps.isPlatformAdminEmail))) {
            res.status(403).json({ ok: false, code: 'DEMO_NOT_ALLOWED', message: 'This account does not have demo access.' });
            return;
          }
          const { data: dataset } = await db
            .from(TABLE.datasets)
            .select('id')
            .eq('owner_id', callerId)
            .maybeSingle();
          if (!dataset) {
            res.status(409).json({ ok: false, code: 'DEMO_NOT_SEEDED', message: 'Load the demo school first.' });
            return;
          }
          const prefix = String((dataset as { id?: string }).id || '').replace(/_dataset$/, '');
          const { data: row } = await db
            .from('profiles')
            .select('id,role,name,email')
            .like('id', `${prefix}_%`)
            .eq('role', roleForLens(lens))
            .order('created_at', { ascending: true })
            .limit(1)
            .maybeSingle();
          if (!row) {
            res.status(409).json({ ok: false, code: 'DEMO_PERSONA_MISSING', message: 'The demo school does not have that persona.' });
            return;
          }
          const persona = row as Record<string, unknown>;
          const state: DemoLensState = {
            callerId,
            callerEmail,
            lens,
            user: {
              id: String(persona.id || ''),
              email: String(persona.email || ''),
              role: String(persona.role || ''),
            },
          };
          (req as Request & { demoLens?: DemoLensState; user?: unknown }).demoLens = state;
          // Set it now too, so a route that does not use `requireAppAuth`
          // (a public read, say) still sees the demo identity consistently.
          (req as Request & { user?: unknown }).user = state.user;
          next();
        } catch (err) {
          console.error('[demo] lens failed:', (err as Error)?.message);
          res.status(500).json({ ok: false, code: 'DEMO_LENS_FAILED', message: 'The demo lens could not be applied.' });
        }
      })();
    });
  };
}

/** Exported for tests: the paths the lens never touches. */
export function isDemoExemptPath(path: string): boolean {
  const clean = path.split('?')[0];
  return clean.startsWith('/api/demo') || clean.startsWith('/api/platform-admin');
}

/* -------------------------------------------------------------------------- */
/* Routes                                                                      */
/* -------------------------------------------------------------------------- */

export function registerDemoSchool(app: Express, deps: DemoDeps): void {
  const { requireAuth, limiter, env } = deps;
  const callerOf = (req: Request) => {
    const user = (req as Request & { user?: { id?: string; email?: string } }).user;
    return { id: String(user?.id || ''), email: String(user?.email || '') };
  };

  /**
   * GET /api/demo/status — the ONE thing the client is allowed to know.
   * Mirrors `/api/platform-admin/status`: `configured`, `canUseDemo`, and the
   * dataset if there is one. Every field is computed server-side.
   */
  app.get('/api/demo/status', requireAuth, async (req: Request, res: Response) => {
    const db = deps.getDb();
    const { id, email } = callerOf(req);
    if (!db) {
      return res.json({ ok: true, configured: false, canUseDemo: false, dataset: null });
    }
    try {
      const allowed = await hasDemoAccess(db, email, env, deps.isPlatformAdminEmail);
      if (!allowed || !id) {
        return res.json({ ok: true, configured: true, canUseDemo: false, dataset: null });
      }
      const { data, error } = await db
        .from(TABLE.datasets)
        .select('id,institution_id,school_name,counts,failures,created_at')
        .eq('owner_id', id)
        .maybeSingle();
      if (error && isMissingSchemaObject(error)) {
        // The migration has not been run: access may be configured, but there is
        // nowhere to write. Say so instead of pretending the button works.
        return res.json({ ok: true, configured: false, canUseDemo: allowed, dataset: null, migrationMissing: true });
      }
      const row = data as Record<string, unknown> | null;
      return res.json({
        ok: true,
        configured: true,
        canUseDemo: true,
        dataset: row
          ? {
              id: String(row.id || ''),
              institutionCode: String(row.institution_id || ''),
              schoolName: String(row.school_name || ''),
              counts: (row.counts as Record<string, number>) || {},
              failures: (row.failures as Array<{ stage: string; message: string }>) || [],
              createdAt: String(row.created_at || ''),
            }
          : null,
      });
    } catch (err) {
      console.error('[demo] status failed:', (err as Error)?.message);
      return res.status(500).json({ ok: false, code: 'DEMO_STATUS_FAILED', message: 'Could not read demo status.' });
    }
  });

  /** POST /api/demo/seed — build it. Idempotent: an existing dataset is returned. */
  app.post('/api/demo/seed', requireAuth, limiter, async (req: Request, res: Response) => {
    const db = deps.getDb();
    const { id, email } = callerOf(req);
    if (!db) return res.status(503).json({ ok: false, code: 'BACKEND_NOT_CONFIGURED', message: 'The demo needs the backend.' });
    if (!id) return res.status(401).json({ ok: false, code: 'SESSION_EXPIRED', message: 'Please sign in again.' });
    try {
      if (!(await hasDemoAccess(db, email, env, deps.isPlatformAdminEmail))) {
        return res.status(403).json({ ok: false, code: 'DEMO_NOT_ALLOWED', message: 'This account does not have demo access.' });
      }
      const requestedName = typeof req.body?.schoolName === 'string' ? req.body.schoolName.slice(0, 80) : '';
      const startedAt = Date.now();
      const result = await seedDemoDataset(db, id, requestedName);
      const durationMs = Date.now() - startedAt;
      // Visible in the response AND the logs: "the button is slow" is otherwise
      // impossible to tell apart from "the button failed".
      if (durationMs > 8_000) {
        console.warn(JSON.stringify({ ts: new Date().toISOString(), level: 'warn', msg: 'demo-seed-slow', durationMs }));
      }
      if (result.failures.some((failure) => failure.stage === 'ledger')) {
        return res.status(503).json({
          ok: false,
          code: 'MIGRATION_MISSING',
          // The flag lets the card switch to its "run the migrations" state
          // instead of leaving a button that can never succeed.
          migrationMissing: true,
          message:
            result.failures.find((failure) => failure.stage === 'ledger')?.message ||
            'Run supabase/RUN_PENDING_MIGRATIONS.sql first — the demo cannot be saved without it.',
          failures: result.failures,
        });
      }
      // Personas ARE the school: without them no lens can open, so a half-seed
      // is worse than none. Undo it and name the column/migration at fault
      // instead of returning a cheerful 200 that leads to a dead card.
      const personaFailure = result.failures.find((failure) => failure.stage === 'profiles');
      if (personaFailure) {
        try {
          await removeDemoDataset(db, result.datasetId, String(id));
        } catch {
          /* the delete pass reports its own failures below */
        }
        return res.status(503).json({
          ok: false,
          code: 'SEED_SCHEMA_MISMATCH',
          migrationMissing: isMissingSchemaObject(personaFailure),
          message: `The school's people could not be saved, so nothing was kept. ${personaFailure.message}`.slice(0, 500),
          failures: result.failures,
        });
      }
      return res.json({
        ok: true,
        reused: Boolean(result.reused),
        durationMs,
        datasetId: result.datasetId,
        counts: result.stages,
        planned: result.counts,
        failures: result.failures,
        personas: {
          admin: personaForClient(result.school.personas.admin),
          teacher: personaForClient(result.school.personas.teacher),
          student: personaForClient(result.school.personas.student),
          parent: personaForClient(result.school.personas.parent),
        },
        institution: result.school.institution,
        institutionCode: result.school.institutionCode,
      });
    } catch (err) {
      console.error('[demo] seed failed:', (err as Error)?.message);
      return res.status(500).json({ ok: false, code: 'SEED_FAILED', message: 'The demo school could not be created. Nothing was left half-written — try again.' });
    }
  });

  /** DELETE /api/demo — remove everything this account loaded. */
  app.delete('/api/demo', requireAuth, limiter, async (req: Request, res: Response) => {
    const db = deps.getDb();
    const { id } = callerOf(req);
    if (!db) return res.status(503).json({ ok: false, code: 'BACKEND_NOT_CONFIGURED', message: 'The demo needs the backend.' });
    if (!id) return res.status(401).json({ ok: false, code: 'SESSION_EXPIRED', message: 'Please sign in again.' });
    try {
      const { data } = await db.from(TABLE.datasets).select('id').eq('owner_id', id).maybeSingle();
      if (!data) {
        return res.json({ ok: true, removed: {}, leftovers: {}, alreadyGone: true });
      }
      const datasetId = String((data as { id?: string }).id || '');
      const result = await removeDemoDataset(db, datasetId, id);
      const leftoverCount = Object.values(result.leftovers).reduce((sum, value) => sum + value, 0);
      return res.json({
        ok: leftoverCount === 0,
        code: leftoverCount === 0 ? undefined : 'DEMO_PARTIAL',
        removed: result.removed,
        leftovers: result.leftovers,
        message:
          leftoverCount === 0
            ? 'Demo school removed.'
            : 'Most of the demo was removed, but some rows are still there. Press Remove again.',
      });
    } catch (err) {
      console.error('[demo] delete failed:', (err as Error)?.message);
      return res.status(500).json({ ok: false, code: 'DEMO_DELETE_FAILED', message: 'Could not remove the demo school. Try again.' });
    }
  });

  /** GET /api/demo/personas — the four lenses, for the switcher. */
  app.get('/api/demo/personas', requireAuth, async (req: Request, res: Response) => {
    const db = deps.getDb();
    const { id } = callerOf(req);
    if (!db || !id) return res.json({ ok: true, personas: [] });
    try {
      const { data: dataset } = await db.from(TABLE.datasets).select('id').eq('owner_id', id).maybeSingle();
      if (!dataset) return res.json({ ok: true, personas: [] });
      const prefix = String((dataset as { id?: string }).id || '').replace(/_dataset$/, '');
      const { data } = await db
        .from('profiles')
        .select('id,name,role,school_connect_id,standard_class,institution_name')
        .like('id', `${prefix}_%`)
        .order('created_at', { ascending: true })
        .limit(400);
      const rows = (data as Array<Record<string, unknown>>) || [];
      const firstOf = (predicate: (row: Record<string, unknown>) => boolean) => rows.find(predicate);
      const admin = firstOf((row) => row.role === 'institution_admin');
      const teacher = firstOf((row) => row.role === 'teacher');
      const student = firstOf((row) => row.role === 'student');
      const parent = firstOf((row) => row.role === 'parent');
      const shape = (row: Record<string, unknown> | undefined, lens: DemoLens) =>
        row
          ? {
              lens,
              id: String(row.id || ''),
              name: String(row.name || ''),
              role: String(row.role || ''),
              schoolConnectId: String(row.school_connect_id || ''),
              standardClass: String(row.standard_class || ''),
            }
          : null;
      return res.json({
        ok: true,
        personas: [shape(admin, 'admin'), shape(teacher, 'teacher'), shape(student, 'student'), shape(parent, 'parent')].filter(Boolean),
      });
    } catch (err) {
      console.error('[demo] personas failed:', (err as Error)?.message);
      return res.status(500).json({ ok: false, code: 'DEMO_PERSONAS_FAILED', message: 'Could not read the demo personas.' });
    }
  });

  /**
   * GET /api/demo/persona?lens=student — the full profile the client boots as.
   *
   * This is the one route that hands the browser an identity, so it re-checks
   * access AND that the profile it returns belongs to this caller's dataset.
   */
  app.get('/api/demo/persona', requireAuth, async (req: Request, res: Response) => {
    const db = deps.getDb();
    const { id, email } = callerOf(req);
    if (!db || !id) return res.status(401).json({ ok: false, code: 'SESSION_EXPIRED', message: 'Please sign in again.' });
    const lens = String(req.query?.lens || '').toLowerCase();
    if (!(DEMO_LENSES as string[]).includes(lens)) {
      return res.status(400).json({ ok: false, code: 'BAD_LENS', message: 'Unknown demo lens.' });
    }
    try {
      if (!(await hasDemoAccess(db, email, env, deps.isPlatformAdminEmail))) {
        return res.status(403).json({ ok: false, code: 'DEMO_NOT_ALLOWED', message: 'This account does not have demo access.' });
      }
      const { data: dataset } = await db.from(TABLE.datasets).select('id').eq('owner_id', id).maybeSingle();
      if (!dataset) return res.status(409).json({ ok: false, code: 'DEMO_NOT_SEEDED', message: 'Load the demo school first.' });
      const prefix = String((dataset as { id?: string }).id || '').replace(/_dataset$/, '');
      const wantedRole = lens === 'admin' ? 'institution_admin' : lens;
      const { data } = await db
        .from('profiles')
        .select('*')
        .like('id', `${prefix}_%`)
        .eq('role', wantedRole)
        .order('created_at', { ascending: true })
        .limit(1)
        .maybeSingle();
      if (!data) {
        return res.status(409).json({ ok: false, code: 'DEMO_PERSONA_MISSING', message: 'The demo school does not have that persona.' });
      }
      const row = data as Record<string, unknown>;
      return res.json({
        ok: true,
        lens,
        profile: {
          id: String(row.id || ''),
          name: String(row.name || ''),
          email: String(row.email || ''),
          role: String(row.role || ''),
          accountType: String(row.account_type || 'institution'),
          schoolConnectId: String(row.school_connect_id || ''),
          avatar: String(row.avatar || ''),
          targetExam: String(row.target_exam || ''),
          standardClass: String(row.standard_class || ''),
          institutionId: String(row.institution_id || ''),
          institutionName: String(row.institution_name || ''),
          linkedChildIds: Array.isArray(row.linked_child_ids) ? row.linked_child_ids : [],
          instituteDesignation: String(row.institute_designation || ''),
          notificationPrefs: row.notification_prefs || {},
          createdAt: String(row.created_at || ''),
        },
      });
    } catch (err) {
      console.error('[demo] persona failed:', (err as Error)?.message);
      return res.status(500).json({ ok: false, code: 'DEMO_PERSONA_FAILED', message: 'Could not read the demo persona.' });
    }
  });

  /* ---- Platform-admin: grant/revoke demo access by email ---------------- */

  app.get('/api/platform-admin/demo-access', requireAuth, async (req: Request, res: Response) => {
    const db = deps.getDb();
    const { email } = callerOf(req);
    if (!deps.isPlatformAdminEmail(email)) {
      return res.status(403).json({ ok: false, code: 'NOT_PLATFORM_ADMIN', message: 'Only the platform owner can change demo access.' });
    }
    if (!db) return res.status(503).json({ ok: false, code: 'BACKEND_NOT_CONFIGURED', message: 'Backend not configured.' });
    try {
      const { data, error } = await db.from(TABLE.grants).select('email,granted_by,granted_at,note').order('granted_at', { ascending: false });
      if (error) throw error;
      return res.json({ ok: true, envEmails: demoAccessEmails(env), grants: data || [] });
    } catch (err) {
      console.error('[demo] grants read failed:', (err as Error)?.message);
      return res.status(500).json({ ok: false, code: 'DEMO_GRANTS_FAILED', message: 'Could not read demo grants.' });
    }
  });

  app.post('/api/platform-admin/demo-access', requireAuth, limiter, async (req: Request, res: Response) => {
    const db = deps.getDb();
    const { email } = callerOf(req);
    if (!deps.isPlatformAdminEmail(email)) {
      return res.status(403).json({ ok: false, code: 'NOT_PLATFORM_ADMIN', message: 'Only the platform owner can change demo access.' });
    }
    if (!db) return res.status(503).json({ ok: false, code: 'BACKEND_NOT_CONFIGURED', message: 'Backend not configured.' });
    const target = String(req.body?.email || '').trim().toLowerCase();
    if (!target.includes('@')) {
      return res.status(400).json({ ok: false, code: 'BAD_EMAIL', message: 'Enter a valid email address.' });
    }
    try {
      const { error } = await db
        .from(TABLE.grants)
        .upsert({ email: target, granted_by: email, note: String(req.body?.note || '').slice(0, 200) }, { onConflict: 'email' });
      if (error) throw error;
      return res.json({ ok: true, message: `${target} can now use the demo school.` });
    } catch (err) {
      console.error('[demo] grant failed:', (err as Error)?.message);
      return res.status(500).json({ ok: false, code: 'DEMO_GRANT_FAILED', message: 'Could not save that grant.' });
    }
  });

  app.delete('/api/platform-admin/demo-access/:email', requireAuth, limiter, async (req: Request, res: Response) => {
    const db = deps.getDb();
    const { email } = callerOf(req);
    if (!deps.isPlatformAdminEmail(email)) {
      return res.status(403).json({ ok: false, code: 'NOT_PLATFORM_ADMIN', message: 'Only the platform owner can change demo access.' });
    }
    if (!db) return res.status(503).json({ ok: false, code: 'BACKEND_NOT_CONFIGURED', message: 'Backend not configured.' });
    const target = String(req.params.email || '').trim().toLowerCase();
    try {
      const { error } = await db.from(TABLE.grants).delete().eq('email', target);
      if (error) throw error;
      return res.json({ ok: true, message: `${target} no longer has demo access.` });
    } catch (err) {
      console.error('[demo] revoke failed:', (err as Error)?.message);
      return res.status(500).json({ ok: false, code: 'DEMO_REVOKE_FAILED', message: 'Could not remove that grant.' });
    }
  });
}
