#!/usr/bin/env node
/**
 * check-user-roles-migration.mjs — prove 20260920120000 applies where the
 * Supabase platform actually runs it. Isolated in-memory PostgreSQL (PGlite);
 * never connects to or mutates a real project.
 *
 * Why this harness exists: the first version of that migration added a `role`
 * column to auth.users. It passed on a scratch engine (superuser runner) and
 * then failed the Supabase Preview check for PR #88 with
 *   ERROR: must be owner of table users (SQLSTATE 42501)
 * because on hosted Supabase auth.users is owned by supabase_auth_admin while
 * migrations run as the NON-superuser `postgres`. A superuser test engine cannot
 * see that class of bug at all, so this harness builds the platform's privilege
 * shape first and only then applies the migration:
 *
 *   app_postgres  — the migration runner: owns public.*, NOT a superuser, has
 *                   only USAGE on schema auth + SELECT on auth.users.
 *   auth_owner    — stands in for supabase_auth_admin: owns auth.users.
 *   anon / authenticated / service_role — the PostgREST roles.
 *
 * Steps:
 *   A  reproduce the platform error (ALTER TABLE auth.users as app_postgres)
 *   B  apply the shipped migration as app_postgres, twice, on a clean engine
 *   C  apply it again with the previous version's leftovers present on an
 *      engine where the runner does NOT own auth.users (hosted shape)
 *   D  apply it with the same leftovers where the runner DOES own auth.users
 *      (local `supabase start` / self-hosted shape) and check it cleans up
 *   E  the view is operator-readable and client-invisible
 *
 * Usage: node scripts/check-user-roles-migration.mjs
 */
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const MIGRATION = 'supabase/migrations/20260920120000_dashboard_user_roles.sql';
const sql = readFileSync(new URL(`../${MIGRATION}`, import.meta.url), 'utf8');

/** Supabase's default privileges: every new public relation is wide open until
 *  a migration narrows it. The harness must reproduce that, or the REVOKEs in
 *  the migration would look like no-ops and prove nothing. */
const SUPABASE_DEFAULT_PRIVILEGES = `
ALTER DEFAULT PRIVILEGES FOR ROLE app_postgres IN SCHEMA public
  GRANT ALL ON TABLES TO anon, authenticated, service_role, app_postgres;`;

/** The two helper functions + trigger the previous version of the migration
 *  created, so the cleanup path has something real to undo. */
const LEFTOVERS_AS_RUNNER = `
CREATE OR REPLACE FUNCTION public.set_user_role_from_metadata()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  NEW.role := coalesce(NEW.raw_user_meta_data->>'role', 'student');
  RETURN NEW;
END;
$$;
CREATE OR REPLACE FUNCTION public.sync_user_role_from_profile()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_sync_user_role_from_profile ON public.profiles;
CREATE TRIGGER trg_sync_user_role_from_profile
  AFTER INSERT OR UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.sync_user_role_from_profile();`;

/** The auth.users half of those leftovers — only the table's owner can create
 *  them, which is the whole point of step C vs step D. */
const LEFTOVERS_AS_AUTH_OWNER = `
ALTER TABLE auth.users ADD COLUMN IF NOT EXISTS role text NOT NULL DEFAULT 'student';
DROP TRIGGER IF EXISTS trg_user_role_from_metadata ON auth.users;
CREATE TRIGGER trg_user_role_from_metadata
  BEFORE INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.set_user_role_from_metadata();`;

const PROFILES_COLUMNS = [
  'id', 'name', 'email', 'role', 'account_type', 'school_connect_id',
  'standard_class', 'target_exam', 'institution_id', 'institution_name',
  'created_at',
];

let checks = 0;
const ok = (msg) => { checks++; console.log(`PASS: ${msg}`); };

/** A fresh engine with the hosted-Supabase role/ownership shape. */
async function buildDb() {
  const db = new PGlite();
  await db.exec(`
    CREATE ROLE auth_owner NOLOGIN;
    CREATE ROLE app_postgres NOLOGIN;
    CREATE ROLE anon NOLOGIN;
    CREATE ROLE authenticated NOLOGIN;
    CREATE ROLE service_role NOLOGIN BYPASSRLS;

    CREATE SCHEMA auth AUTHORIZATION auth_owner;
    GRANT USAGE ON SCHEMA auth TO app_postgres;
    -- PG15+ removed the implicit CREATE-on-public for everyone; Supabase grants
    -- it back to the postgres role, which is what owns public.* there.
    GRANT USAGE, CREATE ON SCHEMA public TO app_postgres;
    GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
    ${SUPABASE_DEFAULT_PRIVILEGES}

    -- auth.users: owned by the auth service, readable (not writable) by the
    -- migration runner — exactly the hosted arrangement that produced 42501.
    SET ROLE auth_owner;
    CREATE TABLE auth.users (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      email text UNIQUE,
      raw_user_meta_data jsonb NOT NULL DEFAULT '{}'::jsonb,
      created_at timestamptz NOT NULL DEFAULT now()
    );
    GRANT SELECT ON auth.users TO app_postgres;
    INSERT INTO auth.users (id, email, raw_user_meta_data)
      VALUES ('11111111-1111-4111-8111-111111111111', 'asha@example.test',
              '{"role":"student"}'::jsonb);
    RESET ROLE;

    -- public.profiles: owned by the migration runner, as on the platform.
    SET ROLE app_postgres;
    CREATE TABLE public.profiles (
      id text PRIMARY KEY,
      name text NOT NULL,
      email text,
      role text NOT NULL DEFAULT 'student',
      account_type text NOT NULL DEFAULT 'independent',
      school_connect_id text,
      standard_class text,
      target_exam text,
      institution_id text,
      institution_name text,
      phone text,
      created_at timestamptz DEFAULT now()
    );
    INSERT INTO public.profiles (id, name, email, role, school_connect_id, institution_name)
      VALUES
        ('11111111-1111-4111-8111-111111111111', 'Asha Student', 'asha@example.test',
         'student', 'SC-STU-1001', 'Delhi Public'),
        ('22222222-2222-4222-8222-222222222222', 'Ravi Teacher', 'ravi@example.test',
         'teacher', 'SC-TCH-2002', 'Delhi Public'),
        ('33333333-3333-4333-8333-333333333333', 'Meena Admin', 'meena@example.test',
         'institution_admin', 'SC-ADM-3003', 'Delhi Public');
    RESET ROLE;
  `);
  return db;
}

const asRunner = (db) => db.exec('SET ROLE app_postgres;');
const asAuthOwner = (db) => db.exec('SET ROLE auth_owner;');
const asSuperuser = (db) => db.exec('RESET ROLE;');

const authRoleColumnExists = (db) =>
  db.query(`
    SELECT count(*)::int AS n
      FROM pg_attribute a
      JOIN pg_class c     ON c.oid = a.attrelid
      JOIN pg_namespace n ON n.oid = c.relnamespace
     WHERE n.nspname = 'auth' AND c.relname = 'users'
       AND a.attname = 'role' AND a.attnum > 0 AND NOT a.attisdropped`)
    .then((r) => r.rows[0].n > 0);

const authTriggerExists = (db) =>
  db.query(`
    SELECT count(*)::int AS n
      FROM pg_trigger t
      JOIN pg_class c     ON c.oid = t.tgrelid
      JOIN pg_namespace n ON n.oid = c.relnamespace
     WHERE n.nspname = 'auth' AND c.relname = 'users'
       AND t.tgname = 'trg_user_role_from_metadata' AND NOT t.tgisinternal`)
    .then((r) => r.rows[0].n > 0);

const fnExists = (db, name) =>
  db.query(`SELECT count(*)::int AS n FROM pg_proc p
              JOIN pg_namespace n ON n.oid = p.pronamespace
             WHERE n.nspname = 'public' AND p.proname = $1`, [name])
    .then((r) => r.rows[0].n > 0);

const viewRelOptions = (db) =>
  db.query(`SELECT c.reloptions::text AS opts
              FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
             WHERE n.nspname = 'public' AND c.relname = 'user_roles'`)
    .then((r) => r.rows[0]?.opts ?? '');

// ---------------------------------------------------------------------------
// A — reproduce the platform failure this migration was rewritten around.
// ---------------------------------------------------------------------------
{
  const db = await buildDb();
  await asRunner(db);
  await assert.rejects(
    () => db.exec(`ALTER TABLE auth.users ADD COLUMN IF NOT EXISTS role text NOT NULL DEFAULT 'student'`),
    /must be owner of table users/,
  );
  ok('reproduced the Supabase Preview failure: app_postgres cannot ALTER auth.users (42501)');

  // And the migration itself must not contain that statement anymore. Compare
  // against the executable SQL only — the header quotes the failing statement
  // on purpose, and a comment must not read as DDL.
  const code = sql.replace(/--[^\n]*/g, '');
  assert.ok(
    !/ALTER\s+TABLE\s+auth\.users\s+ADD/i.test(code),
    'migration still ALTERs auth.users — that is the statement the platform rejects',
  );
  assert.ok(
    !/CREATE\s+TRIGGER[\s\S]{0,400}?ON\s+auth\.users/i.test(code),
    'migration still creates a trigger on auth.users',
  );
  assert.ok(
    !/^\s*(?:GRANT|REVOKE)[\s\S]{0,200}?ON\s+(?:TABLE\s+)?auth\./im.test(code),
    'migration still GRANTs/REVOKEs on the auth schema — also owner-only',
  );
  assert.ok(
    !/COMMENT\s+ON\s+COLUMN\s+auth\./i.test(code),
    'migration still COMMENTs on an auth.users column — also owner-only',
  );
  ok('the shipped migration contains no owner-only auth-schema DDL');
  await db.close();
}

// ---------------------------------------------------------------------------
// B — clean hosted-shaped engine: applies, and applies twice (idempotent).
// ---------------------------------------------------------------------------
{
  const db = await buildDb();
  await asRunner(db);
  for (let pass = 0; pass < 2; pass++) await db.exec(sql);
  ok('migration applies twice as the non-superuser runner (hosted privilege shape)');

  const cols = await db.query(`
    SELECT a.attname FROM pg_attribute a
      JOIN pg_class c ON c.oid = a.attrelid
      JOIN pg_namespace n ON n.oid = c.relnamespace
     WHERE n.nspname = 'public' AND c.relname = 'user_roles' AND a.attnum > 0
       AND NOT a.attisdropped ORDER BY a.attnum`);
  assert.deepEqual(cols.rows.map((r) => r.attname), PROFILES_COLUMNS);
  ok(`public.user_roles exposes exactly the intended ${PROFILES_COLUMNS.length} columns (no phone)`);

  const opts = await viewRelOptions(db);
  assert.match(opts, /security_invoker=true/);
  ok('the view is security_invoker (no owner-privilege escalation, advisor 0010 clean)');

  assert.equal(await authRoleColumnExists(db), false);
  assert.equal(await authTriggerExists(db), false);
  ok('nothing was written to auth.users');
  await db.close();
}

// ---------------------------------------------------------------------------
// C — hosted shape WITH the previous version's leftovers: cleanup is refused,
//     but the migration must still succeed (that refusal is what killed PR #88).
// ---------------------------------------------------------------------------
{
  const db = await buildDb();
  await asRunner(db);
  await db.exec(LEFTOVERS_AS_RUNNER);
  await asAuthOwner(db);
  await db.exec(LEFTOVERS_AS_AUTH_OWNER);
  await asRunner(db);

  await db.exec(sql); // must not throw
  ok('leftover auth.users.role + trigger do not fail the migration when the runner is not their owner');

  assert.equal(await authRoleColumnExists(db), true);
  assert.equal(await authTriggerExists(db), true);
  ok('the un-droppable leftovers are left in place (WARNING, not error)');

  // The profiles-side leftovers ARE ours: they must be gone, or a dead trigger
  // would keep firing on every profile write.
  const profilesTrigger = await db.query(`
    SELECT count(*)::int AS n FROM pg_trigger t
      JOIN pg_class c ON c.oid = t.tgrelid
      JOIN pg_namespace n ON n.oid = c.relnamespace
     WHERE n.nspname = 'public' AND c.relname = 'profiles'
       AND t.tgname = 'trg_sync_user_role_from_profile' AND NOT t.tgisinternal`);
  assert.equal(profilesTrigger.rows[0].n, 0);
  ok('the profiles-side sync trigger is removed (no dead trigger on profile writes)');
  assert.equal(await viewRelOptions(db) !== '', true);
  ok('public.user_roles was still created on that engine');

  // Each function is dropped in its own guarded block: the one nothing depends
  // on goes, the one the un-droppable auth trigger still needs stays.
  assert.equal(await fnExists(db, 'sync_user_role_from_profile'), false);
  assert.equal(await fnExists(db, 'set_user_role_from_metadata'), true);
  ok('the unreferenced helper function is dropped; the one the auth trigger still needs is kept');
  await db.close();
}

// ---------------------------------------------------------------------------
// D — local/self-hosted shape: the runner owns auth.users, so cleanup succeeds.
// ---------------------------------------------------------------------------
{
  const db = await buildDb();
  await asRunner(db);
  await db.exec(LEFTOVERS_AS_RUNNER);
  await asAuthOwner(db);
  await db.exec(LEFTOVERS_AS_AUTH_OWNER);
  // Hand auth.users to the runner, the way a superuser local engine behaves.
  await asSuperuser(db);
  await db.exec('ALTER TABLE auth.users OWNER TO app_postgres;');
  await asRunner(db);

  await db.exec(sql);
  assert.equal(await authRoleColumnExists(db), false);
  assert.equal(await authTriggerExists(db), false);
  ok('where the runner owns auth.users, the leftover column + trigger are dropped');
  assert.equal(await fnExists(db, 'set_user_role_from_metadata'), false);
  assert.equal(await fnExists(db, 'sync_user_role_from_profile'), false);
  ok('both leftover helper functions are dropped once nothing depends on them');
  await db.close();
}

// ---------------------------------------------------------------------------
// E — who can read the directory view.
// ---------------------------------------------------------------------------
{
  const db = await buildDb();
  await asRunner(db);
  await db.exec(sql);

  const asRole = async (role, stmt) => {
    await db.exec(`SET ROLE ${role};`);
    try {
      return { rows: (await db.query(stmt)).rows, error: null };
    } catch (e) {
      return { rows: null, error: e.message };
    } finally {
      await db.exec('SET ROLE app_postgres;');
    }
  };

  const operator = await asRole('app_postgres', 'SELECT id, email, role FROM public.user_roles ORDER BY id');
  assert.equal(operator.error, null);
  assert.deepEqual(operator.rows.map((r) => r.role), ['student', 'teacher', 'institution_admin']);
  ok('operator (dashboard SQL editor / Table Editor role) reads every account with its role');

  const service = await asRole('service_role', 'SELECT count(*)::int AS n FROM public.user_roles');
  assert.equal(service.error, null);
  assert.equal(service.rows[0].n, 3);
  ok('service_role reads the view (backend / server-side operator tooling)');

  for (const role of ['authenticated', 'anon']) {
    const res = await asRole(role, 'SELECT count(*) FROM public.user_roles');
    assert.match(res.error ?? '', /permission denied for view user_roles/);
    ok(`${role} cannot read public.user_roles (every account's email stays server-side)`);
  }

  // Supabase grants ALL on new public relations by default; without the REVOKEs
  // this view would have been world-readable the moment it was created.
  const grants = await db.query(`
    SELECT grantee, privilege_type FROM information_schema.role_table_grants
     WHERE table_schema = 'public' AND table_name = 'user_roles' ORDER BY grantee`);
  const clientGrants = grants.rows.filter((r) => r.grantee === 'anon' || r.grantee === 'authenticated' || r.grantee === 'PUBLIC');
  assert.deepEqual(clientGrants, []);
  assert.ok(
    grants.rows.some((r) => r.grantee === 'service_role' && r.privilege_type === 'SELECT'),
    'service_role lost its SELECT grant on the view',
  );
  ok('no client role keeps a grant on the view; service_role keeps SELECT');
  await db.close();
}

console.log(
  `\nPASS: ${MIGRATION} is platform-safe — ${checks} assertions on a real PostgreSQL engine.`,
);
