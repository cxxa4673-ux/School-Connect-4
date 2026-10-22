/**
 * THE DEMO, ENTIRELY ON THIS DEVICE.
 *
 * WHY THIS FILE EXISTS (the final answer to "Load demo school kaam nahi kar raha")
 * -------------------------------------------------------------------------------
 * The demo used to be SEEDED into Supabase: ~5,000 rows written across twelve
 * tables, then read back through the normal data layer. That design failed four
 * times, each time for the same reason — the demo's job was to prove the app
 * works, but its first requirement was a database that accepted every row:
 *
 *   1. the ledger table was missing          → the button did nothing
 *   2. `institute_designation` had a CHECK    → no personas, dead lens buttons
 *   3. the seed outlived the request deadline → "Request took too long"
 *   4. `profiles_school_connect_id_format`    → the last one: the demo's own
 *      `SC-STU-…` codes do not match `^SC-(STU|PAR|TCH|INS)-[0-9]{4,8}$`
 *
 * Every one of those is a real constraint that must stay for real accounts. A
 * demo does not need to prove it can satisfy them — it needs to show the
 * product. So the demo no longer touches the database at all.
 *
 * HOW IT WORKS
 *   • `buildDemoSchool()` (pure, ~13 ms) already generates the whole school.
 *   • This module keeps those rows in memory, as a tiny table map shaped
 *     EXACTLY like the database (`profiles`, `tests`, `chat_messages`, …), so
 *     the rest of the app cannot tell the difference.
 *   • The data layer asks `readDemoTable()` before it asks Supabase, and writes
 *     go to `writeDemoTable()` (memory + sessionStorage) instead of the network.
 *   • Nothing is left behind anywhere: clearing the demo clears this map, and
 *     `supabase/DELETE_DEMO_DATA.sql` removes rows written by older versions.
 *
 * IDs still start with `demo_`, so a stray row can never be mistaken for a real
 * account — even in old data.
 */

import { buildDemoSchool, type DemoBuiltSchool, type DemoPersona } from './demoSchool';
import { readDemoSession, type DemoLens } from './demoSession';
import { dateInAppZone } from './appDate';

/** Tables the demo fills. Keys are the REAL table names (see TABLE_MAP). */
export type DemoTable =
  | 'profiles'
  | 'institution_profile'
  | 'institution_timetable_slots'
  | 'teacher_attendance'
  | 'teacher_assignments'
  | 'teacher_assignment_submissions'
  | 'teacher_assignment_marks'
  | 'tests'
  | 'test_attempts'
  | 'chat_channels'
  | 'chat_messages'
  | 'audit_logs';

const TABLES: DemoTable[] = [
  'profiles',
  'institution_profile',
  'institution_timetable_slots',
  'teacher_attendance',
  'teacher_assignments',
  'teacher_assignment_submissions',
  'teacher_assignment_marks',
  'tests',
  'test_attempts',
  'chat_channels',
  'chat_messages',
  'audit_logs',
];

/** The demo's own profile row, in the shape `profiles` has in the database. */
function profileRow(persona: DemoPersona): Record<string, unknown> {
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
    notification_prefs: persona.notificationPrefs || {},
    created_at: persona.createdAt,
  };
}

interface Store {
  ownerId: string;
  schoolName: string;
  school: DemoBuiltSchool;
  tables: Record<DemoTable, Array<Record<string, unknown>>>;
}

/** One store per browser, keyed by the real account that loaded it. */
let store: Store | null = null;

/** Build the table map from the pure generator. No network, no database. */
function buildStore(ownerId: string, schoolName: string): Store {
  const school = buildDemoSchool({ ownerId, schoolName, today: dateInAppZone() });
  const tables = {
    profiles: school.profiles.map(profileRow),
    institution_profile: [school.institution],
    institution_timetable_slots: school.timetable,
    teacher_attendance: school.attendance,
    teacher_assignments: school.assignments,
    teacher_assignment_submissions: school.submissions,
    teacher_assignment_marks: school.marks,
    tests: school.tests,
    test_attempts: school.attempts,
    chat_channels: school.channels,
    chat_messages: school.messages,
    audit_logs: school.auditLogs,
  } as Record<DemoTable, Array<Record<string, unknown>>>;
  return { ownerId, schoolName, school, tables };
}

/** Load (or reuse) the demo school for this account. Pure and instant. */
export function ensureDemoStore(ownerId: string, schoolName = ''): DemoBuiltSchool {
  // Reuse unless the caller asks for a DIFFERENT school. `loadDemoSchool` passes
  // no name (the built-in one) while a reload passes the name stored in the
  // session; comparing against the built name keeps those two paths from
  // rebuilding the school twice for no reason.
  if (store && store.ownerId === ownerId && (!schoolName || schoolName === store.school.schoolName)) {
    return store.school;
  }
  store = buildStore(ownerId, schoolName);
  return store.school;
}

/**
 * Is a demo school loaded in this browser?
 *
 * `ownerId` is the account asking. Passing it is what stops a demo session left
 * by a PREVIOUS login from building a school for whoever signs in next on the
 * same machine — the reason the old demo was pinned to an owner in the first
 * place.
 */
export function demoStoreLoaded(ownerId?: string): boolean {
  if (store) return !ownerId || store.ownerId === ownerId;
  const session = readDemoSession();
  if (!session) return false;
  if (ownerId && session.ownerId !== ownerId) return false;
  // A reload: rebuild from the session's owner (deterministic, so identical rows).
  ensureDemoStore(session.ownerId, session.schoolName);
  return true;
}

/** The demo's school for this session, rebuilding it after a reload. */
export function currentDemoSchool(ownerId?: string): DemoBuiltSchool | null {
  if (!demoStoreLoaded(ownerId)) return null;
  return store ? store.school : null;
}

/** The persona behind a lens, in the shape the app's `UserProfile` has. */
export function demoPersonaFor(lens: DemoLens): DemoPersona | null {
  if (!store) return null;
  return store.school.personas[lens] || null;
}

/** Every persona row the demo owns (used to recognise a demo identity). */
export function demoPersonaIds(): string[] {
  if (!store) return [];
  return store.school.profiles.map((persona) => persona.id);
}

/** Is this id one of the demo's personas? Cheap prefix test, no store needed. */
export function isDemoId(id: string | null | undefined): boolean {
  return typeof id === 'string' && id.startsWith('demo_');
}

/**
 * Read one table with the same `eq` filter semantics as the data layer's
 * `fetchCollection(collection, filter)`.
 */
export function readDemoTable(
  table: string,
  filter?: Record<string, unknown>
): Array<Record<string, unknown>> | null {
  if (!store) return null;
  if (!(TABLES as string[]).includes(table)) return [];
  const rows = store.tables[table as DemoTable] || [];
  if (!filter) return rows.map((row) => ({ ...row }));
  const entries = Object.entries(filter).filter(([, value]) => value !== undefined);
  return rows
    .filter((row) => entries.every(([column, value]) => String(row[column] ?? '') === String(value ?? '')))
    .map((row) => ({ ...row }));
}

/**
 * camelCase → snake_case for one column name.
 *
 * The demo sandbox stores rows in the SAME shape Postgres does, because two
 * kinds of reader sit on top of it: `fetchCollection` (which maps snake_case to
 * the app's camelCase, exactly like a real read) and the classroom services
 * (which read `row.batch_id` directly). Storing whatever the caller passed —
 * app rows are camelCase — silently broke both: a saved attendance row stopped
 * matching `{ batch_id }`, and a saved test came back as `durationMinutes`
 * inside a table every other read treated as snake_case.
 */
function toSnakeColumn(key: string): string {
  return key.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`);
}

/**
 * Upsert rows locally. The demo is a sandbox: what a visitor marks must stay
 * marked for the rest of their session, but never reaches the database.
 */
export function writeDemoTable(table: string, rows: Array<Record<string, unknown>>): boolean {
  if (!store) return false;
  if (!(TABLES as string[]).includes(table)) return true; // accepted, not stored
  const target = store.tables[table as DemoTable];
  const byId = new Map(target.map((row) => [String(row.id), row]));
  for (const row of rows) {
    const stored: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(row)) stored[toSnakeColumn(key)] = value;
    byId.set(String(stored.id), stored);
  }
  store.tables[table as DemoTable] = [...byId.values()];
  return true;
}

/** Remove a row locally (a demo chat message the visitor deleted, say). */
export function deleteDemoRow(table: string, id: string): boolean {
  if (!store) return false;
  if (!(TABLES as string[]).includes(table)) return true;
  store.tables[table as DemoTable] = store.tables[table as DemoTable].filter(
    (row) => String(row.id) !== String(id)
  );
  return true;
}

/** Throw the whole sandbox away. Also called by "Remove". */
export function clearDemoStore(): void {
  store = null;
}

/** Counts for the card — the same numbers the school was built with. */
export function demoCounts(): Record<string, number> {
  return currentDemoSchool()?.counts || {};
}
