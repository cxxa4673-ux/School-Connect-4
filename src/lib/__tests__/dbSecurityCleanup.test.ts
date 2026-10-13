import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// A real, in-memory PostgreSQL engine; never connects to a hosted project.
const migration = readFileSync(
  'supabase/migrations/20261013100000_retire_legacy_objects_and_lock_server_tables.sql',
  'utf8',
);
const serverTables = [
  'join_requests',
  'institution_reviews',
  'platform_notifications',
  'platform_commerce_audit',
  'platform_safety_audit',
];

async function fixture(withLegacyObjects: boolean) {
  const db = new PGlite();
  await db.exec(`
    CREATE ROLE anon;
    CREATE ROLE authenticated;
    CREATE ROLE service_role BYPASSRLS;
    GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
    CREATE TABLE public.join_requests (id text);
    CREATE TABLE public.institution_reviews (id text);
    CREATE TABLE public.platform_notifications (id text);
    CREATE TABLE public.platform_commerce_audit (id text);
    CREATE TABLE public.platform_safety_audit (id text);
    CREATE TABLE public.bookmarks (user_id text);
    CREATE INDEX idx_bookmarks_user_id ON public.bookmarks (user_id);
    CREATE FUNCTION public.test_paper(p_test_id text) RETURNS jsonb LANGUAGE sql
      AS $$ SELECT '[]'::jsonb $$;
    REVOKE ALL ON FUNCTION public.test_paper(text) FROM PUBLIC;
    GRANT EXECUTE ON FUNCTION public.test_paper(text) TO anon, authenticated, service_role;
  `);
  for (const table of serverTables) {
    await db.exec(`
      ALTER TABLE public.${table} ENABLE ROW LEVEL SECURITY;
      GRANT ALL ON TABLE public.${table} TO anon, authenticated, service_role;
    `);
  }
  if (withLegacyObjects) {
    await db.exec(`
      CREATE TABLE public.colors (id text);
      ALTER TABLE public.colors ENABLE ROW LEVEL SECURITY;
      CREATE FUNCTION public.get_database_json() RETURNS jsonb LANGUAGE sql
        AS $$ SELECT '{}'::jsonb $$;
      CREATE INDEX idx_bookmarks_user ON public.bookmarks (user_id);
      CREATE INDEX idx_student_progress_lookup ON public.bookmarks (user_id);
      CREATE INDEX idx_syllabus_master_subject_class ON public.bookmarks (user_id);
    `);
  }
  return db;
}

describe('unapplied 20261013100000 SQL security cleanup (PGlite)', () => {
  it.each([false, true])('locks client roles, retains server access, and is idempotent (legacy objects: %s)', async (legacy) => {
    const db = await fixture(legacy);
    try {
      const before = await db.query<{ count: string }>(`
        SELECT count(*)::text AS count FROM pg_policies
        WHERE schemaname = 'public' AND tablename IN (${serverTables.map((t) => `'${t}'`).join(',')})
      `);
      expect(before.rows[0].count).toBe('0');
      const beforeAnon = await db.query<{ allowed: boolean }>(`
        SELECT has_function_privilege('anon', 'public.test_paper(text)', 'EXECUTE') AS allowed
      `);
      expect(beforeAnon.rows[0].allowed).toBe(true);

      await db.exec(migration);
      await db.exec(migration); // setup re-paste / migration retry

      const policies = await db.query<{
        tablename: string; policyname: string; permissive: string;
        roles: string[]; cmd: string; qual: string; with_check: string;
      }>(`
        SELECT tablename, policyname, permissive, roles, cmd, qual, with_check
        FROM pg_policies WHERE schemaname = 'public'
          AND tablename IN (${serverTables.map((t) => `'${t}'`).join(',')})
      `);
      expect(policies.rows).toHaveLength(5);
      for (const policy of policies.rows) {
        expect(policy.policyname).toBe(`${policy.tablename}_server_only`);
        expect(policy.permissive).toBe('RESTRICTIVE');
        expect(policy.roles).toEqual(expect.arrayContaining(['anon', 'authenticated']));
        expect(policy.cmd).toBe('ALL');
        expect(policy.qual).toBe('false');
        expect(policy.with_check).toBe('false');
      }
      for (const table of serverTables) {
        const grants = await db.query<{ rls: boolean; anon: boolean; signed_in: boolean; server: boolean }>(`
          SELECT c.relrowsecurity AS rls,
            has_table_privilege('anon', c.oid, 'SELECT') AS anon,
            has_table_privilege('authenticated', c.oid, 'SELECT') AS signed_in,
            has_table_privilege('service_role', c.oid, 'SELECT') AS server
          FROM pg_class c WHERE c.oid = 'public.${table}'::regclass
        `);
        expect(grants.rows).toEqual([{ rls: true, anon: false, signed_in: false, server: true }]);
      }

      const rpc = await db.query<{ anon: boolean; signed_in: boolean; server: boolean }>(`
        SELECT has_function_privilege('anon', 'public.test_paper(text)', 'EXECUTE') AS anon,
          has_function_privilege('authenticated', 'public.test_paper(text)', 'EXECUTE') AS signed_in,
          has_function_privilege('service_role', 'public.test_paper(text)', 'EXECUTE') AS server
      `);
      expect(rpc.rows).toEqual([{ anon: false, signed_in: true, server: true }]);
      await db.exec('SET ROLE anon');
      await expect(db.query("SELECT public.test_paper('test')")).rejects.toThrow(/permission denied/);
      await expect(db.query('SELECT * FROM public.join_requests')).rejects.toThrow(/permission denied/);
      await db.exec('RESET ROLE; SET ROLE authenticated');
      await expect(db.query('SELECT * FROM public.join_requests')).rejects.toThrow(/permission denied/);
      await expect(db.query("SELECT public.test_paper('test')")).resolves.toBeDefined();
      await db.exec('RESET ROLE; SET ROLE service_role');
      await expect(db.query('SELECT * FROM public.join_requests')).resolves.toBeDefined();
      await db.exec('RESET ROLE');

      const retired = await db.query<{ colors: string | null; function_name: string | null }>(`
        SELECT to_regclass('public.colors')::text AS colors,
          to_regprocedure('public.get_database_json()')::text AS function_name
      `);
      expect(retired.rows).toEqual([{ colors: null, function_name: null }]);
      const indexes = await db.query<{ indexname: string }>(`
        SELECT indexname FROM pg_indexes WHERE schemaname = 'public' AND tablename = 'bookmarks'
      `);
      expect(indexes.rows.map((r) => r.indexname)).toEqual(['idx_bookmarks_user_id']);
    } finally {
      await db.close();
    }
  });
});
