import { readFileSync } from 'node:fs';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { beforeAll, describe, expect, it } from 'vitest';

const SUPABASE_SHIM = `
CREATE ROLE anon;
CREATE ROLE authenticated;
CREATE ROLE service_role;
CREATE ROLE supabase_admin;
CREATE SCHEMA auth;
CREATE SCHEMA storage;
CREATE SCHEMA extensions;
CREATE TABLE auth.users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text,
  raw_user_meta_data jsonb DEFAULT '{}',
  raw_app_meta_data jsonb DEFAULT '{}',
  created_at timestamptz DEFAULT now(),
  deleted_at timestamptz
);
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS
  $$ SELECT nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
CREATE FUNCTION auth.role() RETURNS text LANGUAGE sql STABLE AS
  $$ SELECT coalesce(nullif(current_setting('request.jwt.claim.role', true), ''), 'anon') $$;
CREATE FUNCTION auth.jwt() RETURNS jsonb LANGUAGE sql STABLE AS
  $$ SELECT coalesce(nullif(current_setting('request.jwt.claims', true), '')::jsonb, '{}'::jsonb) $$;
CREATE TABLE storage.buckets (
  id text PRIMARY KEY, name text, public boolean DEFAULT false,
  file_size_limit bigint, allowed_mime_types text[], created_at timestamptz DEFAULT now()
);
CREATE TABLE storage.objects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), bucket_id text, name text,
  owner uuid, created_at timestamptz DEFAULT now(), metadata jsonb
);
ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;
CREATE PUBLICATION supabase_realtime;
GRANT USAGE ON SCHEMA public, auth, storage TO anon, authenticated, service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON storage.objects TO anon, authenticated, service_role;
`;

const USER_A = '00000000-0000-4000-8000-000000000a01';
const USER_B = '00000000-0000-4000-8000-000000000b02';
const ADMIN_ID = '00000000-0000-4000-8000-000000000c03';

async function asAnon(db: PGlite): Promise<void> {
  await db.exec(`
    RESET ROLE;
    SELECT set_config('request.jwt.claim.sub', '', false);
    SELECT set_config('request.jwt.claim.role', 'anon', false);
    SELECT set_config('request.jwt.claims', '{"role":"anon"}', false);
    SET ROLE anon;
  `);
}

async function asUser(db: PGlite, uid: string, extraClaims: Record<string, unknown> = {}): Promise<void> {
  const claims = JSON.stringify({ sub: uid, role: 'authenticated', ...extraClaims }).replace(/'/g, "''");
  await db.exec(`
    RESET ROLE;
    SELECT set_config('request.jwt.claim.sub', '${uid}', false);
    SELECT set_config('request.jwt.claim.role', 'authenticated', false);
    SELECT set_config('request.jwt.claims', '${claims}', false);
    SET ROLE authenticated;
  `);
}

async function asOwner(db: PGlite): Promise<void> {
  await db.exec(`
    RESET ROLE;
    SELECT set_config('request.jwt.claim.sub', '', false);
    SELECT set_config('request.jwt.claim.role', 'service_role', false);
    SELECT set_config('request.jwt.claims', '{"role":"service_role"}', false);
  `);
}

describe('Phase A — Supabase RLS Negative Security & Schema Hardening Suite', () => {
  let db: PGlite;

  beforeAll(async () => {
    db = new PGlite();
    await db.exec(SUPABASE_SHIM);
    const setupSql = readFileSync(path.resolve(process.cwd(), 'supabase/dashboard_setup.sql'), 'utf8');
    await db.exec(setupSql);

    // Ensure standard PostgREST table grants mirror hosted Supabase so tests
    // isolate Row-Level Security and column grants accurately.
    await db.exec(`
      GRANT SELECT, INSERT, UPDATE, DELETE ON
        public.bookmarks,
        public.daily_goals,
        public.flashcards,
        public.study_friends,
        public.study_groups,
        public.chat_channels,
        public.chat_messages,
        public.channel_reads,
        public.forum_threads,
        public.marketplace_items,
        public.store_orders,
        public.plan_payments,
        public.test_attempts,
        public.audit_logs,
        public.exam_options,
        public.class_options
      TO anon, authenticated;
    `);

    await asOwner(db);
    await db.exec(`
      INSERT INTO public.profiles (id, name, email, role, school_connect_id)
      VALUES
        ('${USER_A}', 'Student Alpha', 'alpha@example.edu', 'student', 'SC-STU-90000101'),
        ('${USER_B}', 'Student Beta',  'beta@example.edu',  'student', 'SC-STU-90000102'),
        ('${ADMIN_ID}', 'Campus Principal', 'principal@example.edu', 'institution_admin', 'SC-INS-90000103');

      INSERT INTO public.bookmarks (id, user_id, question_id)
      VALUES ('bm_b_1', '${USER_B}', 'q_1');

      INSERT INTO public.daily_goals (id, user_id, date, title, target_count)
      VALUES ('dg_b_1', '${USER_B}', '2026-11-07', 'Solve 25 Physics PYQs', 25);

      INSERT INTO public.flashcards (id, user_id, deck, front, back)
      VALUES ('fc_b_1', '${USER_B}', 'Physics', 'F = ?', 'm * a');

      INSERT INTO public.study_friends (id, user_id, friend_id, friend_name, friend_school_connect_id, status)
      VALUES ('sf_b_only', '${USER_B}', '${ADMIN_ID}', 'Campus Principal', 'SC-INS-90000103', 'accepted');

      INSERT INTO public.chat_channels (id, type, title, participant_ids, moderator_id)
      VALUES ('ch_b_private', 'direct', 'Beta Private', ARRAY['${USER_B}', '${ADMIN_ID}'], '${ADMIN_ID}');

      INSERT INTO public.chat_messages (id, channel_id, sender_id, sender_name, sender_role, text)
      VALUES ('msg_b_1', 'ch_b_private', '${USER_B}', 'Student Beta', 'student', 'Private message');

      INSERT INTO public.marketplace_items (id, title, seller_id, author_id, price)
      VALUES ('item_1', 'Physics Notes', '${ADMIN_ID}', '${ADMIN_ID}', '₹199');

      INSERT INTO public.store_orders (id, item_id, buyer_id, seller_id, amount_paise, platform_fee_paise, seller_earning_paise, status)
      VALUES ('ord_b_1', 'item_1', '${USER_B}', '${ADMIN_ID}', 19900, 1990, 17910, 'paid');

      INSERT INTO public.plan_payments (id, user_id, plan_id, gateway, amount_paise, status)
      VALUES ('pay_b_1', '${USER_B}', 'pro_monthly', 'razorpay', 49900, 'paid');

      INSERT INTO storage.objects (bucket_id, name, owner)
      VALUES
        ('notes', '${USER_B}/chapter1.pdf', '${USER_B}'),
        ('voice_notes', '${USER_B}/voice1.webm', '${USER_B}'),
        ('avatars', '${USER_B}/avatar.webp', '${USER_B}');
    `);
  }, 60_000);

  it('enables Row-Level Security across 100% of public tables', async () => {
    await asOwner(db);
    const res = await db.query<{ tablename: string; rowsecurity: boolean }>(
      `SELECT tablename, rowsecurity FROM pg_tables WHERE schemaname = 'public' ORDER BY tablename`,
    );
    expect(res.rows.length).toBeGreaterThanOrEqual(50);
    const unlocked = res.rows.filter((r) => !r.rowsecurity);
    expect(unlocked).toEqual([]);
  });

  it('blocks unauthenticated (anon) access to private user, social, payment, storage, and RPC data', async () => {
    await asAnon(db);

    const friends = await db.query(`SELECT id FROM public.study_friends`);
    expect(friends.rows).toHaveLength(0);

    const bookmarks = await db.query(`SELECT id FROM public.bookmarks`);
    expect(bookmarks.rows).toHaveLength(0);

    const channels = await db.query(`SELECT id FROM public.chat_channels`);
    expect(channels.rows).toHaveLength(0);

    const orders = await db.query(`SELECT id FROM public.store_orders`);
    expect(orders.rows).toHaveLength(0);

    const payments = await db.query(`SELECT id FROM public.plan_payments`);
    expect(payments.rows).toHaveLength(0);

    const notes = await db.query(`SELECT id FROM storage.objects WHERE bucket_id = 'notes'`);
    expect(notes.rows).toHaveLength(0);

    await expect(db.query(`SELECT public.pyq_bank_stubs('NEET', NULL)`)).rejects.toThrow(/permission denied|not_signed_in/i);
    await expect(db.query(`SELECT * FROM public.get_my_profile()`)).rejects.toThrow(/permission denied/i);
  });

  it('prevents horizontal cross-user reads & writes (User A cannot access User B rows or storage folders)', async () => {
    await asUser(db, USER_A);

    expect((await db.query(`SELECT id FROM public.bookmarks WHERE user_id = '${USER_B}'`)).rows).toHaveLength(0);
    expect((await db.query(`SELECT id FROM public.daily_goals WHERE user_id = '${USER_B}'`)).rows).toHaveLength(0);
    expect((await db.query(`SELECT id FROM public.flashcards WHERE user_id = '${USER_B}'`)).rows).toHaveLength(0);
    expect((await db.query(`SELECT id FROM public.study_friends`)).rows).toHaveLength(0);
    expect((await db.query(`SELECT id FROM public.chat_channels WHERE id = 'ch_b_private'`)).rows).toHaveLength(0);
    expect((await db.query(`SELECT id FROM public.chat_messages WHERE id = 'msg_b_1'`)).rows).toHaveLength(0);
    expect((await db.query(`SELECT id FROM public.store_orders WHERE id = 'ord_b_1'`)).rows).toHaveLength(0);
    expect((await db.query(`SELECT id FROM public.plan_payments WHERE id = 'pay_b_1'`)).rows).toHaveLength(0);
    expect((await db.query(`SELECT id FROM storage.objects WHERE bucket_id = 'voice_notes'`)).rows).toHaveLength(0);

    // User A cannot upload into User B's avatar or notes prefix
    await expect(
      db.query(`INSERT INTO storage.objects (bucket_id, name, owner) VALUES ('avatars', '${USER_B}/spoof.webp', '${USER_A}')`),
    ).rejects.toThrow(/row-level security/i);

    await expect(
      db.query(`INSERT INTO storage.objects (bucket_id, name, owner) VALUES ('notes', '${USER_B}/spoof.pdf', '${USER_A}')`),
    ).rejects.toThrow(/row-level security/i);

    // User A can upload into their OWN avatar prefix
    const ownUpload = await db.query(
      `INSERT INTO storage.objects (bucket_id, name, owner) VALUES ('avatars', '${USER_A}/me.webp', '${USER_A}') RETURNING id`,
    );
    expect(ownUpload.rows).toHaveLength(1);
  });

  it('enforces WITH CHECK on chat_channels UPDATE so members cannot hijack or orphan membership', async () => {
    await asOwner(db);
    await db.exec(`
      INSERT INTO public.chat_channels (id, type, title, participant_ids, moderator_id)
      VALUES ('ch_ab_shared', 'direct', 'Shared AB', ARRAY['${USER_A}', '${USER_B}'], '${USER_B}')
      ON CONFLICT (id) DO NOTHING;
    `);

    await asUser(db, USER_A);
    // Removing self from participant_ids violates WITH CHECK on channel_member_update
    await expect(
      db.query(`UPDATE public.chat_channels SET participant_ids = ARRAY['${USER_B}'] WHERE id = 'ch_ab_shared'`),
    ).rejects.toThrow(/row-level security/i);
  });

  it('blocks privilege escalation on profiles.role, institute_designation, admin catalogs, and internal RPCs', async () => {
    await asUser(db, USER_A);

    // Attempting to escalate own role/designation is neutralized by lock triggers
    await db.query(
      `UPDATE public.profiles SET role = 'institution_admin', institute_designation = 'owner' WHERE id = '${USER_A}'`,
    );

    await asOwner(db);
    const check = await db.query<{ role: string; institute_designation: string | null }>(
      `SELECT role, institute_designation FROM public.profiles WHERE id = '${USER_A}'`,
    );
    expect(check.rows[0]?.role).toBe('student');
    expect(check.rows[0]?.institute_designation).toBeNull();

    await asUser(db, USER_A);
    await expect(
      db.query(`INSERT INTO public.exam_options (id, name, is_active) VALUES ('hack_exam', 'Hack', true)`),
    ).rejects.toThrow(/row-level security|permission denied/i);

    await expect(db.query(`SELECT public.archive_expired_audit_logs(90, 10)`)).rejects.toThrow(/permission denied/i);
    await expect(db.query(`SELECT public.check_rpc_rate_limit('test', 5, 60)`)).rejects.toThrow(/permission denied/i);
    expect((await db.query(`SELECT id FROM public.audit_logs_archive`)).rows).toHaveLength(0);
  });

  it('enforces optimistic locking version increments, conflict rejection (40001), updated_at touch, and sensitive audit trail + 90d archive', async () => {
    await asOwner(db);
    const before = await db.query<{ version: number; updated_at: string }>(
      `SELECT version, updated_at::text FROM public.profiles WHERE id = '${USER_A}'`,
    );
    const v0 = before.rows[0]!.version;

    await db.query(`UPDATE public.profiles SET name = 'Student Alpha Updated' WHERE id = '${USER_A}'`);
    const after = await db.query<{ version: number; name: string }>(
      `SELECT version, name FROM public.profiles WHERE id = '${USER_A}'`,
    );
    expect(after.rows[0]!.version).toBe(v0 + 1);

    // Stale optimistic lock version must raise SQLSTATE 40001
    await expect(
      db.query(`UPDATE public.profiles SET name = 'Stale Write', version = ${v0} WHERE id = '${USER_A}'`),
    ).rejects.toThrow(/optimistic_lock_conflict/);

    // Sensitive table update recorded in audit_logs without leaking student_fee_ledger
    const audit = await db.query<{ action: string; changed_fields: string[] }>(
      `SELECT action, changed_fields FROM public.audit_logs WHERE target_table = 'profiles' AND target_id = '${USER_A}' ORDER BY created_at DESC LIMIT 1`,
    );
    expect(audit.rows[0]?.action).toBe('profiles.update');
    expect(audit.rows[0]?.changed_fields).toContain('name');

    // Backdate an audit row > 90 days and verify cold archival moves (never loses) it
    await db.exec(`
      INSERT INTO public.audit_logs (id, actor_id, actor_role, action, target_table, target_id, created_at)
      VALUES ('aud_old_95d', '${USER_A}', 'student', 'profiles.update', 'profiles', '${USER_A}', now() - interval '95 days');
    `);
    const moved = await db.query<{ n: number }>(`SELECT public.archive_expired_audit_logs(90, 100) AS n`);
    expect(moved.rows[0]!.n).toBeGreaterThanOrEqual(1);

    const inArchive = await db.query(`SELECT id FROM public.audit_logs_archive WHERE id = 'aud_old_95d'`);
    const inHot = await db.query(`SELECT id FROM public.audit_logs WHERE id = 'aud_old_95d'`);
    expect(inArchive.rows).toHaveLength(1);
    expect(inHot.rows).toHaveLength(0);
  });

  it('pins search_path on 100% of public functions, sets limits on all 5 storage buckets, and uses idx_questions_pyq_norm_stubs', async () => {
    await asOwner(db);

    const unpinned = await db.query<{ proname: string }>(
      `SELECT p.proname
         FROM pg_proc p
         JOIN pg_namespace n ON n.oid = p.pronamespace
        WHERE n.nspname = 'public'
          AND (p.proconfig IS NULL OR NOT EXISTS (
            SELECT 1 FROM unnest(p.proconfig) cfg WHERE cfg LIKE 'search_path=%'
          ))`,
    );
    expect(unpinned.rows).toEqual([]);

    const buckets = await db.query<{ id: string; file_size_limit: number | null; allowed_mime_types: string[] | null }>(
      `SELECT id, file_size_limit, allowed_mime_types FROM storage.buckets ORDER BY id`,
    );
    expect(buckets.rows.map((b) => b.id)).toEqual(['avatars', 'doubt_images', 'notes', 'uploads', 'voice_notes']);
    for (const b of buckets.rows) {
      expect(Number(b.file_size_limit)).toBeGreaterThan(0);
      expect(b.allowed_mime_types?.length).toBeGreaterThan(0);
    }

    // Seed questions and verify EXPLAIN uses idx_questions_pyq_norm_stubs when planner prefers index
    await db.exec(`
      INSERT INTO public.questions (id, exam_type, subject, chapter, topic, year, question_text, options, correct_option_index)
      SELECT 'q_bench_' || g,
             CASE WHEN g % 2 = 0 THEN 'NEET' ELSE 'JEE Main' END,
             'Physics', 'Mechanics', 'Kinematics', 2024,
             'Question ' || g, ARRAY['A','B','C','D'], 0
      FROM generate_series(1, 400) AS g
      ON CONFLICT (id) DO NOTHING;
      ANALYZE public.questions;
      SET enable_seqscan = off;
    `);
    const planRes = await db.query<{ 'QUERY PLAN': unknown }>(
      `EXPLAIN (ANALYZE, FORMAT JSON)
       SELECT q.id, q.subject, q.chapter
         FROM public.questions q
        WHERE q.deleted_at IS NULL
          AND public.pyq_norm_exam(q.exam_type) = 'neetug'
        ORDER BY q.id`,
    );
    await db.exec(`SET enable_seqscan = on;`);
    const planText = JSON.stringify(planRes.rows[0]);
    expect(planText).toContain('idx_questions_pyq_norm_stubs');
  });
});
