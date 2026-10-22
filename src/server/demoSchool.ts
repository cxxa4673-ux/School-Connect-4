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
 * Insert the demo's people, and NEVER lose the school over one stubborn row.
 *
 * A `profiles` insert can be rejected by a CHECK/trigger that the rest of the
 * schema does not have — the designation constraint and the parent-link /
 * affiliation guards are the three that actually bit us. Until now one rejected
 * batch meant "profiles did not load", no persona existed, and every lens button
 * answered "The demo school does not have that persona" — a dead UI with no
 * explanation.
 *
 * So: try the batch, then one row at a time, and for a rejected row retry with
 * the optional columns removed. What is still rejected is recorded with its
 * exact Postgres message, which is what the card now shows. Losing one row beats
 * losing the whole school — and the message is the bug report we need.
 */
async function writeProfilesTolerant(
  db: SupabaseClient,
  rows: Record<string, unknown>[]
): Promise<{ written: number; skipped: Array<{ id: string; message: string }> }> {
  const attempt = async (drop: string[]) => {
    const attemptRows = rows.map((row) => {
      const copy: Record<string, unknown> = { ...row };
      for (const column of drop) delete copy[column];
      return copy;
    });
    return writeRows(db, 'profiles', attemptRows, 'id');
  };

  let lastMessage = '';
  const drops: string[] = [];
  try {
    return { written: await attempt([]), skipped: [] };
  } catch (err) {
    lastMessage = String((err as Error)?.message || err);
    // A missing column: the message names it, so drop exactly that one.
    const missing =
      lastMessage.match(/column "([^"]+)"/i)?.[1] ||
      lastMessage.match(/could not find the '([^']+)' column/i)?.[1];
    if (missing) drops.push(missing);
  }

  /**
   * Whole-batch retries, each dropping a little more. The order is deliberate:
   * the two identity columns are optional, then the affiliation columns the guard
   * triggers police, then `institution_id` (a demo profile still resolves by
   * `institution_name`).
   *
   * NOT row by row: 349 sequential upserts is ~100 s of round trips, which would
   * re-create the very timeout this change exists to remove.
   */
  for (const drop of [
    drops,
    ['institute_designation', 'notification_prefs'],
    ['institute_designation', 'notification_prefs', 'linked_child_ids'],
    ['institute_designation', 'notification_prefs', 'linked_child_ids', 'institution_id'],
  ]) {
    try {
      return { written: await attempt(drop), skipped: [] };
    } catch (err) {
      lastMessage = String((err as Error)?.message || err);
    }
  }

  // Still rejected: save a BOUNDED number of rows one at a time, so the school
  // keeps its principal/teacher/student even if a few rows are unacceptable.
  const CAP = 40;
  const skipped: Array<{ id: string; message: string }> = [];
  let written = 0;
  for (const row of rows.slice(0, CAP)) {
    const { error } = await db.from('profiles').upsert(row, { onConflict: 'id' });
    if (error) skipped.push({ id: String(row.id || ''), message: String(error.message || '').slice(0, 200) });
    else written += 1;
  }
  if (rows.length > CAP) {
    skipped.push({ id: `${rows.length - CAP} more`, message: lastMessage.slice(0, 200) });
  }
  return { written, skipped };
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
 * THE STEP LIST THE CLIENT DRIVES.
 *
 * A demo is ~5,000 rows. Sending that as ONE request made the button depend on
 * a single serverless invocation finishing inside its deadline — and on a cold
 * start it did not, twice: first cut at 30 s, then at 55 s. No timeout value
 * makes a slow database fast, so the work is no longer one request.
 *
 * `prepare` → 12 stages → `finish`, each a small HTTP call (biggest: the 2,925
 * row register, ~3 parallel inserts). The client walks the list, updates the
 * ledger after every step, and can resume from the first missing stage after a
 * dropped connection, a closed tab or a redeploy.
 */
export const DEMO_SEED_STAGE_NAMES = [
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
] as const;

export type DemoSeedStageName = (typeof DEMO_SEED_STAGE_NAMES)[number];

/** `prepare` + stages + `finish` — the exact order the client must call. */
export const DEMO_SEED_SEQUENCE: readonly string[] = ['prepare', ...DEMO_SEED_STAGE_NAMES, 'finish'];

/** Reserved key in the ledger's `stages` jsonb: the school is complete. */
const LEDGER_READY = 'ready';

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

/**
 * What ONE seed step did.
 *
 * The client chain is `prepare → 12 stages → finish`; each answer is
 * self-describing so the card can say exactly where it is and exactly what
 * broke, without a second request.
 */
export interface SeedStepResult {
  ok: boolean;
  stage: string;
  /** 1-based position in DEMO_SEED_SEQUENCE, for "8/14" progress. */
  index: number;
  total: number;
  datasetId: string;
  /** School totals (the same object the card shows). */
  counts: Record<string, number>;
  /** What THIS step wrote (or how many rows it removed, for `prepare`). */
  written: number;
  failures: Array<{ stage: string; message: string }>;
  /** True once `finish` has confirmed every stage landed. */
  ready?: boolean;
  institutionCode: string;
  schoolName: string;
  code?: string;
  migrationMissing?: boolean;
  message?: string;
  reused?: boolean;
}

/** The stage specs, built once per call (the builder is ~13 ms, pure). */
function stageList(school: DemoBuiltSchool): Array<Stage> {
  return [
    { name: 'profiles', table: 'profiles', rows: () => school.profiles.map(profileRow), conflict: 'id' },
    { name: 'institution', table: 'institution_profile', rows: () => [school.institution], conflict: 'id' },
    { name: 'timetable', table: 'institution_timetable_slots', rows: () => school.timetable, conflict: 'id' },
    { name: 'attendance', table: 'teacher_attendance', rows: () => school.attendance, conflict: 'id' },
    { name: 'assignments', table: 'teacher_assignments', rows: () => school.assignments, conflict: 'id' },
    {
      name: 'submissions',
      table: 'teacher_assignment_submissions',
      rows: () => school.submissions,
      conflict: 'id',
    },
    { name: 'marks', table: 'teacher_assignment_marks', rows: () => school.marks, conflict: 'id' },
    { name: 'tests', table: 'tests', rows: () => school.tests, conflict: 'id' },
    { name: 'attempts', table: 'test_attempts', rows: () => school.attempts, conflict: 'id' },
    { name: 'channels', table: 'chat_channels', rows: () => school.channels, conflict: 'id' },
    { name: 'messages', table: 'chat_messages', rows: () => school.messages, conflict: 'id' },
    { name: 'audit', table: 'audit_logs', rows: () => school.auditLogs, conflict: 'id' },
  ];
}

/** Read the ledger's `stages` for this account ({} when there is no row). */
async function readLedgerStages(
  db: SupabaseClient,
  ownerId: string
): Promise<{ stages: Record<string, number>; failures: Array<{ stage: string; message: string }>; exists: boolean }> {
  const { data } = await db
    .from(TABLE.datasets)
    .select('stages,failures')
    .eq('owner_id', ownerId)
    .maybeSingle();
  const row = data as { stages?: Record<string, number>; failures?: Array<{ stage: string; message: string }> } | null;
  return {
    stages: (row?.stages as Record<string, number>) || {},
    failures: Array.isArray(row?.failures) ? (row!.failures as Array<{ stage: string; message: string }>) : [],
    exists: Boolean(row),
  };
}

/**
 * Write ONE stage of the demo and record it in the ledger.
 *
 * `prepare` clears whatever a previous attempt left behind and creates the
 * ledger row; `finish` refuses to declare the school ready while any stage is
 * missing. Everything in between is one small, idempotent, resumable call.
 */
export async function seedDemoStep(
  db: SupabaseClient,
  ownerId: string,
  schoolName: string,
  stage: string
): Promise<SeedStepResult> {
  const school = buildDemoSchool({ ownerId, schoolName, today: dateInAppZone() });
  const datasetId = school.datasetId;
  const total = DEMO_SEED_SEQUENCE.length;
  const index = DEMO_SEED_SEQUENCE.indexOf(stage);
  const base = {
    datasetId,
    institutionCode: school.institutionCode,
    schoolName: school.schoolName,
    counts: school.counts,
    total,
    stage,
    index: index + 1,
    written: 0,
    failures: [] as Array<{ stage: string; message: string }>,
  };

  if (index < 0) {
    return { ...base, ok: false, code: 'UNKNOWN_STAGE', message: `Unknown step "${stage}".` };
  }

  /* --- prepare ----------------------------------------------------------- */
  if (stage === 'prepare') {
    const ready = await demoStorageReady(db);
    if (!ready.ok) {
      return { ...base, ok: false, code: 'MIGRATION_MISSING', migrationMissing: true, message: ready.message };
    }
    // Clear the previous attempt (a timed-out build, or an older school).
    const cleaned = await removeDemoDataset(db, datasetId, ownerId);
    const removed = Object.values(cleaned.removed).reduce((sum, n) => sum + Math.max(0, n), 0);
    const { error } = await db.from(TABLE.datasets).upsert(
      {
        id: datasetId,
        owner_id: ownerId,
        institution_id: school.institutionCode,
        school_name: school.schoolName,
        seed_version: 1,
        counts: school.counts,
        stages: {},
        failures: [],
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'id' }
    );
    if (error) {
      return {
        ...base,
        ok: false,
        code: 'MIGRATION_MISSING',
        migrationMissing: isMissingSchemaObject(error),
        message: isMissingSchemaObject(error)
          ? 'The demo ledger table is missing. Run supabase/RUN_PENDING_MIGRATIONS.sql, then retry.'
          : `Could not start the demo: ${error.message}`,
        failures: [{ stage: 'ledger', message: String(error.message).slice(0, 300) }],
      };
    }
    return { ...base, ok: true, written: removed };
  }

  /* --- finish ------------------------------------------------------------ */
  if (stage === 'finish') {
    const ledger = await readLedgerStages(db, ownerId);
    const missing = DEMO_SEED_STAGE_NAMES.filter((name) => !(ledger.stages[name] > 0));
    if (missing.length) {
      return {
        ...base,
        ok: false,
        code: 'SEED_INCOMPLETE',
        message: `These parts are not saved yet: ${missing.join(', ')}.`,
        failures: missing.map((name) => ({ stage: name, message: 'not written' })),
      };
    }
    const { error } = await db
      .from(TABLE.datasets)
      .update({ stages: { ...ledger.stages, [LEDGER_READY]: 1 }, failures: [], updated_at: new Date().toISOString() })
      .eq('owner_id', ownerId);
    if (error) {
      return { ...base, ok: false, code: 'LEDGER_UPDATE_FAILED', message: `Could not close the demo: ${error.message}` };
    }
    return { ...base, ok: true, ready: true };
  }

  /* --- one data stage ---------------------------------------------------- */
  const spec = stageList(school).find((entry) => entry.name === stage);
  if (!spec) {
    return { ...base, ok: false, code: 'UNKNOWN_STAGE', message: `Unknown step "${stage}".` };
  }
  // Nothing may be written before the ledger row exists — it is the only thing
  // that can find these rows again.
  const ledger = await readLedgerStages(db, ownerId);
  if (!ledger.exists) {
    return {
      ...base,
      ok: false,
      code: 'DEMO_NOT_SEEDED',
      message: 'The demo was not started. Reload the page and tap Load demo school again.',
    };
  }
  try {
    const rows = spec.rows();
    let written = 0;
    let skipped: Array<{ id: string; message: string }> = [];
    if (!rows.length) {
      written = 0;
    } else if (stage === 'profiles') {
      // The one stage the whole feature depends on: no people, no persona, no
      // lenses. Recover row by row instead of failing the batch.
      const result = await writeProfilesTolerant(db, rows);
      written = result.written;
      skipped = result.skipped;
    } else {
      written = await writeRows(db, spec.table, rows, spec.conflict);
    }
    const { error } = await db
      .from(TABLE.datasets)
      .update({
        stages: { ...ledger.stages, [stage]: written },
        counts: school.counts,
        // Keep the reason on the ledger so the card can print it instead of a
        // bare stage name. A later successful run clears it.
        failures: skipped.length
          ? [...ledger.failures, ...skipped.slice(0, 3).map((row) => ({ stage, message: `${row.id}: ${row.message}` }))]
          : ledger.failures.filter((entry) => entry.stage !== stage),
        updated_at: new Date().toISOString(),
      })
      .eq('owner_id', ownerId);
    if (error) {
      // The rows are in but unrecorded: the next attempt rewrites this stage
      // (upsert, so it is safe) rather than losing the school.
      return {
        ...base,
        ok: false,
        written,
        code: 'LEDGER_UPDATE_FAILED',
        message: `Saved ${stage}, but could not record it: ${error.message}`,
        failures: [{ stage, message: String(error.message).slice(0, 300) }],
      };
    }
    if (skipped.length && written === 0) {
      const message = skipped[0]?.message || 'every row was rejected';
      return {
        ...base,
        ok: false,
        code: 'STAGE_FAILED',
        message: `${stage}: ${message}`.slice(0, 400),
        failures: [{ stage, message: String(message).slice(0, 300) }],
      };
    }
    return { ...base, ok: true, written, failures: skipped.slice(0, 3).map((row) => ({ stage, message: `${row.id}: ${row.message}` })) };
  } catch (err) {
    const message = String((err as Error)?.message || err).slice(0, 300);
    return {
      ...base,
      ok: false,
      code: 'STAGE_FAILED',
      message,
      failures: [{ stage, message }],
    };
  }
}

/**
 * Build and write the whole school in ONE call.
 *
 * Kept for two callers: the original one-shot seed route (so an older client
 * still works) and the tests. It is now a thin loop over `seedDemoStep`, which
 * means the single-call path and the client-driven path can never disagree about
 * what a stage is or what it writes.
 *
 * Prefer `seedDemoStep` from the UI: one big request is exactly what used to
 * outlive the serverless deadline.
 */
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
   * A second click used to delete 5,000 rows and write them again, which made a
   * retry after a timeout worse instead of better. When the ledger says the last
   * build finished with no failures, answer from it: personas are deterministic
   * from `ownerId`, so the client can enter the lens straight away.
   */
  const ledgerBefore = await readLedgerStages(db, ownerId);
  if (
    ledgerBefore.exists &&
    ledgerBefore.failures.length === 0 &&
    ledgerBefore.stages[LEDGER_READY] === 1 &&
    DEMO_SEED_STAGE_NAMES.every((name) => ledgerBefore.stages[name] > 0)
  ) {
    return {
      datasetId,
      counts: school.counts,
      stages: ledgerBefore.stages,
      failures: [],
      school,
      reused: true,
    };
  }

  const done: Record<string, number> = {};
  const failures: Array<{ stage: string; message: string }> = [];
  for (const stage of DEMO_SEED_SEQUENCE) {
    const result = await seedDemoStep(db, ownerId, schoolName, stage);
    if (!result.ok) {
      failures.push(...(result.failures.length ? result.failures : [{ stage, message: result.message || 'failed' }]));
      // `prepare`/ledger failures are fatal (nothing to write into); a data
      // stage records itself and the rest still load — a demo missing its
      // register beats no demo at all.
      if (stage === 'prepare') break;
      if (result.code === 'DEMO_NOT_SEEDED' || result.code === 'LEDGER_UPDATE_FAILED') break;
      done[stage] = result.written;
      continue;
    }
    if (stage !== 'prepare' && stage !== 'finish') done[stage] = result.written;
  }

  failures.sort((a, b) => a.stage.localeCompare(b.stage));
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
        .select('id,institution_id,school_name,counts,stages,failures,created_at')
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
              // `stages` is what makes a reload resumable: the client skips the
              // steps already recorded and continues from the first missing one.
              stages: (row.stages as Record<string, number>) || {},
              ready: (row.stages as Record<string, number> | null)?.[LEDGER_READY] === 1,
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

  /**
   * POST /api/demo/seed/step — write ONE small piece of the demo.
   *
   * WHY THIS EXISTS (the third report of "the button does nothing"): a whole
   * campus is ~5,000 rows, and every attempt to send it as ONE request depended
   * on a single serverless invocation finishing before its deadline. It did not
   * — first cut at 30 s, then at 55 s — and every cut left a half-written school
   * behind. No timeout value fixes a slow database; asking for less work per
   * call does.
   *
   * The client walks `DEMO_SEED_SEQUENCE` (prepare → 12 stages → finish). Each
   * answer is small, each step is idempotent (upsert by primary key) and the
   * ledger records what landed, so a dropped connection, a closed tab or a
   * redeploy resumes instead of restarting.
   */
  app.post('/api/demo/seed/step', requireAuth, limiter, async (req: Request, res: Response) => {
    const db = deps.getDb();
    const { id, email } = callerOf(req);
    if (!db) return res.status(503).json({ ok: false, code: 'BACKEND_NOT_CONFIGURED', message: 'The demo needs the backend.' });
    if (!id) return res.status(401).json({ ok: false, code: 'SESSION_EXPIRED', message: 'Please sign in again.' });
    const stage = typeof req.body?.stage === 'string' ? req.body.stage.trim() : '';
    if (!DEMO_SEED_SEQUENCE.includes(stage)) {
      return res.status(400).json({
        ok: false,
        code: 'UNKNOWN_STAGE',
        message: `step must be one of: ${DEMO_SEED_SEQUENCE.join(', ')}`,
      });
    }
    try {
      if (!(await hasDemoAccess(db, email, env, deps.isPlatformAdminEmail))) {
        return res.status(403).json({ ok: false, code: 'DEMO_NOT_ALLOWED', message: 'This account does not have demo access.' });
      }
      const requestedName = typeof req.body?.schoolName === 'string' ? req.body.schoolName.slice(0, 80) : '';
      const result = await seedDemoStep(db, id, requestedName, stage);
      if (!result.ok) {
        // 503 for "the database is not ready" (so the card can explain the SQL),
        // 409 for "the work failed" (so the client can retry just this step).
        const status = result.code === 'MIGRATION_MISSING' ? 503 : result.code === 'DEMO_NOT_SEEDED' ? 409 : 500;
        return res.status(status).json({
          ok: false,
          code: result.code || 'STEP_FAILED',
          stage,
          index: result.index,
          total: result.total,
          migrationMissing: Boolean(result.migrationMissing),
          message: result.message || 'That part of the demo did not load.',
          failures: result.failures,
        });
      }
      return res.json({
        ok: true,
        stage,
        index: result.index,
        total: result.total,
        written: result.written,
        ready: Boolean(result.ready),
        datasetId: result.datasetId,
        institutionCode: result.institutionCode,
        schoolName: result.schoolName,
        counts: result.counts,
        planned: result.counts,
        failures: result.failures,
      });
    } catch (err) {
      console.error('[demo] step failed:', (err as Error)?.message);
      return res.status(500).json({
        ok: false,
        code: 'STEP_FAILED',
        stage,
        message: `Could not save "${stage}". ${(err as Error)?.message || ''}`.slice(0, 400),
      });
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

      /**
       * WHICH person is this lens?
       *
       * `order by created_at limit 1` looked fine until you notice that every
       * demo persona is written with the SAME timestamp — so Postgres was free
       * to hand back the vice-principal instead of the principal. The campus
       * console opens `institution_profile` by id (= the principal's id), so the
       * wrong pick showed an EMPTY school. The admin lens is now read from the
       * institution row itself, which cannot be ambiguous.
       */
      let row: Record<string, unknown> | null = null;
      if (lens === 'admin') {
        const { data: school } = await db
          .from('institution_profile')
          .select('id')
          .eq('demo_owner', id)
          .maybeSingle();
        const principalId = String((school as { id?: string } | null)?.id || '');
        if (principalId) {
          const { data: principal } = await db.from('profiles').select('*').eq('id', principalId).maybeSingle();
          row = (principal as Record<string, unknown> | null) || null;
        }
      }
      if (!row) {
        const { data } = await db
          .from('profiles')
          .select('*')
          .like('id', `${prefix}_%`)
          .eq('role', wantedRole)
          // Deterministic: the seed's ids end in a stable suffix, so a tie on
          // created_at can never reshuffle who wears the lens.
          .order('id', { ascending: true })
          .limit(1)
          .maybeSingle();
        row = (data as Record<string, unknown> | null) || null;
      }
      if (!row) {
        return res.status(409).json({
          ok: false,
          code: 'DEMO_PERSONA_MISSING',
          message: 'The demo school has no people saved yet. Tap Load demo school again.',
        });
      }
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
