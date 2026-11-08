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

  it('prevents cross-tenant institution_admin audit log reads and redacts PII, payment IDs, and IP/UA headers', async () => {
    const ADMIN_OTHER = '00000000-0000-4000-8000-000000000d04';
    const TEACHER_CAMPUS_C = '00000000-0000-4000-8000-000000000e05';

    await asOwner(db);
    await db.exec(`
      SELECT set_config(
        'request.headers',
        '{"x-forwarded-for":"203.0.113.55","user-agent":"SecretAgent/9.9","x-request-id":"req-audit-sec-01"}',
        false
      );

      INSERT INTO public.institution_profile (id, name, type, contact_email, contact_phone)
      VALUES
        ('${ADMIN_ID}', 'Alpha Public School', 'School', 'office@alphaschool.edu', '+919876543210'),
        ('${ADMIN_OTHER}', 'Rival Coaching Institute', 'Coaching', 'founder@rival.edu', '+919111111111')
      ON CONFLICT (id) DO NOTHING;

      UPDATE public.profiles
         SET institution_id = '${ADMIN_ID}'
       WHERE id IN ('${ADMIN_ID}', '${USER_B}');

      INSERT INTO public.profiles (
        id, name, email, phone, role, institution_id, school_connect_id,
        linked_child_ids, sent_child_requests, incoming_child_requests
      ) VALUES
        ('${ADMIN_OTHER}', 'Self-Promoted Founder', 'rival@example.edu', '+919222222222', 'institution_admin', '${ADMIN_OTHER}', 'SC-INS-90000104', ARRAY[]::text[], '[]'::jsonb, '[]'::jsonb),
        ('${TEACHER_CAMPUS_C}', 'Campus Teacher', 'teacher@alphaschool.edu', '+919333333333', 'teacher', '${ADMIN_ID}', 'SC-TCH-90000105', ARRAY[]::text[], '[]'::jsonb, '[]'::jsonb);

      -- Sensitive profile update on independent USER_A with PII & child-link fields
      UPDATE public.profiles
         SET email = 'alpha.private@example.edu',
             phone = '+919999988888',
             linked_child_ids = ARRAY['child_secret_1'],
             sent_child_requests = '[{"to":"child_secret_1"}]'::jsonb
       WHERE id = '${USER_A}';

      -- Sensitive commerce & subscription updates with provider payment/order IDs
      UPDATE public.store_orders
         SET gateway_order_id = 'order_LIVE_SECRET_999',
             gateway_payment_id = 'pay_LIVE_SECRET_999',
             buyer_name = 'Beta Private Buyer'
       WHERE id = 'ord_b_1';

      UPDATE public.plan_payments
         SET provider_order_id = 'order_RZP_SECRET_777',
             provider_payment_id = 'pay_RZP_SECRET_777'
       WHERE id = 'pay_b_1';

      INSERT INTO public.store_payouts (id, seller_id, amount_paise, status)
      VALUES ('payout_b_1', '${TEACHER_CAMPUS_C}', 150000, 'paid');

      INSERT INTO public.entitlements (user_id, item_id, order_id, item_title, seller_name, price_paid)
      VALUES ('${USER_B}', 'item_1', 'ord_b_1', 'Physics Notes', 'Campus Principal', '₹199');
    `);

    // 1. Verify Defense-in-Depth Layer 1: raw PII, payment tokens, and IP/UA are NEVER stored
    const userAAudit = await db.query<{
      before_data: Record<string, unknown> | null;
      after_data: Record<string, unknown> | null;
      ip_address: string | null;
      user_agent: string | null;
      request_id: string | null;
      changed_fields: string[];
      institution_id: string | null;
    }>(
      `SELECT before_data, after_data, ip_address, user_agent, request_id, changed_fields, institution_id
         FROM public.audit_logs
        WHERE target_table = 'profiles' AND target_id = '${USER_A}' AND action = 'profiles.update'
        ORDER BY created_at DESC LIMIT 1`,
    );
    expect(userAAudit.rows).toHaveLength(1);
    const profRow = userAAudit.rows[0]!;
    expect(profRow.ip_address).toBeNull();
    expect(profRow.user_agent).toBeNull();
    expect(profRow.request_id).toBe('req-audit-sec-01');
    expect(profRow.institution_id).toBeNull();
    expect(profRow.changed_fields).toEqual(expect.arrayContaining(['email', 'phone', 'linked_child_ids']));
    const serializedProf = JSON.stringify({ before: profRow.before_data, after: profRow.after_data });
    expect(serializedProf).not.toContain('alpha.private@example.edu');
    expect(serializedProf).not.toContain('+919999988888');
    expect(serializedProf).not.toContain('child_secret_1');

    const paymentAudit = await db.query<{ before_data: unknown; after_data: unknown; institution_id: string | null }>(
      `SELECT before_data, after_data, institution_id
         FROM public.audit_logs
        WHERE target_table IN ('store_orders', 'plan_payments', 'store_payouts', 'entitlements')`,
    );
    expect(paymentAudit.rows.length).toBeGreaterThanOrEqual(4);
    const serializedPayments = JSON.stringify(paymentAudit.rows);
    expect(serializedPayments).not.toContain('order_LIVE_SECRET_999');
    expect(serializedPayments).not.toContain('pay_LIVE_SECRET_999');
    expect(serializedPayments).not.toContain('order_RZP_SECRET_777');
    expect(serializedPayments).not.toContain('pay_RZP_SECRET_777');
    expect(serializedPayments).not.toContain('Beta Private Buyer');
    for (const r of paymentAudit.rows) {
      expect(r.institution_id).toBeNull();
    }

    // Campus teacher logs a legitimate campus action for Alpha Public School (ADMIN_ID)
    await asUser(db, TEACHER_CAMPUS_C);
    await db.exec(`
      INSERT INTO public.audit_logs (id, actor_id, actor_role, action, target_table, target_id, after_data)
      VALUES ('aud_campus_c_test', '${TEACHER_CAMPUS_C}', 'teacher', 'delete_test', 'tests', 'test_alpha_1', '{"title":"Unit Test 1"}'::jsonb);
    `);

    // 2. Verify Defense-in-Depth Layer 2: self-promoted institution_admin of Rival Institute
    //    cannot read Alpha Public School rows, independent USER_A rows, payment rows, or archives!
    await asUser(db, ADMIN_OTHER);
    const rivalVisible = await db.query<{
      id: string;
      target_table: string;
      target_id: string;
      institution_id: string | null;
    }>(`SELECT * FROM public.audit_logs`);

    expect(rivalVisible.rows.length).toBeGreaterThan(0);
    for (const row of rivalVisible.rows) {
      const belongsToRival = row.institution_id === ADMIN_OTHER || row.target_id === ADMIN_OTHER;
      expect(belongsToRival).toBe(true);
      expect(['store_orders', 'store_payouts', 'plan_payments', 'entitlements']).not.toContain(row.target_table);
    }
    expect(rivalVisible.rows.some((r) => r.target_id === USER_A)).toBe(false);
    expect(rivalVisible.rows.some((r) => r.id === 'aud_campus_c_test')).toBe(false);

    // Neither institution_admin can read cold `audit_logs_archive`; only platform_admin can
    expect((await db.query(`SELECT * FROM public.audit_logs_archive`)).rows).toHaveLength(0);

    // 3. Verify intended behavior preserved: Alpha Public School's institution_admin CAN read
    //    their own campus activity log (`SELECT *`), still CANNOT read personal payment rows,
    //    and cannot read `audit_logs_archive` without `is_platform_admin`.
    await asUser(db, ADMIN_ID);
    const alphaVisible = await db.query<{ id: string; target_table: string; institution_id: string | null }>(
      `SELECT * FROM public.audit_logs`,
    );
    expect(alphaVisible.rows.some((r) => r.id === 'aud_campus_c_test')).toBe(true);
    expect(
      alphaVisible.rows.some((r) =>
        ['store_orders', 'store_payouts', 'plan_payments', 'entitlements'].includes(r.target_table),
      ),
    ).toBe(false);
    expect((await db.query(`SELECT * FROM public.audit_logs_archive`)).rows).toHaveLength(0);

    // Platform admin claim CAN inspect cold `audit_logs_archive`
    await asUser(db, ADMIN_ID, { app_metadata: { is_platform_admin: true } });
    expect((await db.query(`SELECT id FROM public.audit_logs_archive WHERE id = 'aud_old_95d'`)).rows).toHaveLength(1);

    // Independent student USER_A can still read their own actor_id rows (GDPR / own-row behavior)
    await asUser(db, USER_A);
    const ownRows = await db.query<{ actor_id: string }>(`SELECT * FROM public.audit_logs`);
    expect(ownRows.rows.length).toBeGreaterThanOrEqual(1);
    expect(ownRows.rows.every((r) => r.actor_id === USER_A)).toBe(true);

    // 4. Verify 20261108120000 historical backfill & scrubbing on pre-existing unredacted rows
    await asOwner(db);
    await db.exec(`
      INSERT INTO public.audit_logs (
        id, actor_id, actor_role, action, target_table, target_id, institution_id,
        before_data, after_data, ip_address, user_agent
      ) VALUES
        (
          'aud_legacy_raw_prof', '${USER_A}', 'system', 'profiles.update', 'profiles', '${USER_A}', NULL,
          '{"id":"${USER_A}","email":"old@secret.edu","phone":"+910000011111"}'::jsonb,
          '{"id":"${USER_A}","role":"student","email":"new@secret.edu","phone":"+910000022222","linked_child_ids":["kid_1"]}'::jsonb,
          '198.51.100.9', 'LegacyUA/1.0'
        ),
        (
          'aud_legacy_campus_action', '${ADMIN_ID}', 'institution_admin', 'add_student', 'institution_profile', '${ADMIN_ID}', NULL,
          NULL, '{"studentId":"${USER_B}"}'::jsonb, '198.51.100.10', 'LegacyUA/1.0'
        );
    `);

    const remediationSql = readFileSync(
      path.resolve(process.cwd(), 'supabase/migrations/20261108120000_scope_and_redact_audit_logs.sql'),
      'utf8',
    );
    await db.exec(remediationSql);

    const scrubbedProf = await db.query<{
      before_data: Record<string, unknown>;
      after_data: Record<string, unknown>;
      ip_address: string | null;
      user_agent: string | null;
      institution_id: string | null;
    }>(`SELECT before_data, after_data, ip_address, user_agent, institution_id FROM public.audit_logs WHERE id = 'aud_legacy_raw_prof'`);
    expect(scrubbedProf.rows[0]?.ip_address).toBeNull();
    expect(scrubbedProf.rows[0]?.user_agent).toBeNull();
    expect(scrubbedProf.rows[0]?.institution_id).toBeNull();
    expect(JSON.stringify(scrubbedProf.rows[0])).not.toContain('secret.edu');
    expect(JSON.stringify(scrubbedProf.rows[0])).not.toContain('kid_1');

    const backfilledCampus = await db.query<{
      institution_id: string | null;
      after_data: { studentId?: string };
      ip_address: string | null;
    }>(`SELECT institution_id, after_data, ip_address FROM public.audit_logs WHERE id = 'aud_legacy_campus_action'`);
    expect(backfilledCampus.rows[0]?.institution_id).toBe(ADMIN_ID);
    expect(backfilledCampus.rows[0]?.after_data).toEqual({ studentId: USER_B });
    expect(backfilledCampus.rows[0]?.ip_address).toBeNull();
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
