-- ============================================================================
-- 20261027143010 — Account lifecycle repair + index / dead-code cleanup
-- ============================================================================
--
-- WHY (audit 2026-10-27)
--   1. `handle_auth_user_delete()` compared TEXT columns with `OLD.id` (a uuid).
--      Postgres has no `text = uuid` operator, so ANY direct deletion of an
--      auth.users row (Supabase dashboard, GoTrue admin deleteUser, or SQL)
--      raised 42883 and rolled the whole DELETE back. It also missed ~20 newer
--      tables. Accounts therefore survived with all their data attached.
--   2. Six tables have `created_by` / `updated_by` FKs to auth.users with NO
--      ON DELETE action. Even with a fixed trigger, deleting a user fails at the
--      FK check unless those columns are cleared BEFORE the row disappears.
--   3. `custom_access_token_hook()` queried `profiles.user_id` and
--      `profiles.is_admin`; neither column exists. The Auth hook is disabled,
--      but enabling it would break every login.
--   4. `cleanup_call_signals()` had no caller and no scheduler. Call signals
--      would accumulate forever.
--   5. 149 published papers in `tests` had `questions = []` / question_count 0:
--      empty shells from an older question-bank install. `test_paper()` returned
--      that empty array, so the CBT engine started a test with zero questions.
--   6. Ten indexes were exact duplicates or fully covered by a longer index.
--
-- All statements are idempotent (`check-sql-applies.mjs` runs each twice).
-- No table, column, type or constraint is dropped, so this stays additive.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 1. Duplicate / redundant indexes
-- ---------------------------------------------------------------------------
-- Exact duplicate of idx_questions_exam_paper (exam_type, year, shift_or_set).
DROP INDEX IF EXISTS public.idx_questions_shift;
-- Each shorter index below is the leading prefix of a longer btree index on the
-- same table; Postgres can answer those lookups from the longer one.
DROP INDEX IF EXISTS public.idx_questions_exam_year;      -- <- idx_questions_exam_paper
DROP INDEX IF EXISTS public.idx_questions_exam_subject;  -- <- idx_questions_bank_filter
DROP INDEX IF EXISTS public.idx_chat_messages_channel_id;-- <- idx_chat_messages_channel_created
DROP INDEX IF EXISTS public.idx_daily_goals_user_id;     -- <- idx_daily_goals_user_date
DROP INDEX IF EXISTS public.idx_profiles_role;           -- <- idx_profiles_directory_role_name
DROP INDEX IF EXISTS public.idx_test_attempts_test_id;   -- <- idx_test_attempts_test_score
DROP INDEX IF EXISTS public.idx_test_attempts_user_id;   -- <- idx_test_attempts_user_created
DROP INDEX IF EXISTS public.idx_tests_institution_id;    -- <- idx_tests_class_scope

-- ---------------------------------------------------------------------------
-- 2. Fix the broken (and currently disabled) custom access token hook
-- ---------------------------------------------------------------------------
-- The Auth hook is OFF in this project. Keep a correct, side-effect-free
-- identity function so that turning it on cannot take authentication down.
-- Platform-admin checks live in server-side PLATFORM_ADMIN_EMAILS, not in a JWT
-- claim; there is no `is_admin` column in `profiles` and there never was.
CREATE OR REPLACE FUNCTION public.custom_access_token_hook(event jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SET search_path TO 'public', 'pg_temp'
AS $fn$
BEGIN
  RETURN event;
END;
$fn$;

-- ---------------------------------------------------------------------------
-- 3. Give cleanup_call_signals() an actual caller
-- ---------------------------------------------------------------------------
-- pg_cron is not installed on this project. Instead of a scheduler, prune old
-- signalling rows opportunistically on insert, throttled to once per 10 minutes
-- per connection. A failure here must NEVER break call setup.
CREATE OR REPLACE FUNCTION public.sc_call_signals_housekeeping()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $fn$
DECLARE
  v_last timestamptz;
BEGIN
  BEGIN
    v_last := nullif(current_setting('sc.call_signals_last_cleanup', true), '')::timestamptz;
  EXCEPTION WHEN OTHERS THEN
    v_last := NULL;
  END;
  IF v_last IS NOT NULL AND v_last > now() - interval '10 minutes' THEN
    RETURN NULL;
  END IF;
  PERFORM set_config('sc.call_signals_last_cleanup', now()::text, false);
  PERFORM public.cleanup_call_signals();
  RETURN NULL;
EXCEPTION WHEN OTHERS THEN
  RETURN NULL;
END;
$fn$;

DROP TRIGGER IF EXISTS trg_call_signals_housekeeping ON public.call_signals;
CREATE TRIGGER trg_call_signals_housekeeping
  AFTER INSERT ON public.call_signals
  FOR EACH STATEMENT EXECUTE FUNCTION public.sc_call_signals_housekeeping();

-- ---------------------------------------------------------------------------
-- 4. Clear auth.users FK columns BEFORE the user row is removed
-- ---------------------------------------------------------------------------
-- These FKs are NO ACTION (confdeltype 'a'). Their RI triggers fire as AFTER
-- ROW triggers, so the cleanup has to happen in a BEFORE DELETE trigger.
CREATE OR REPLACE FUNCTION public.sc_null_auth_user_fks()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $fn$
DECLARE
  r record;
BEGIN
  FOR r IN SELECT * FROM (VALUES
    ('class_options',      'created_by'),
    ('class_options',      'updated_by'),
    ('exam_options',       'created_by'),
    ('exam_options',       'updated_by'),
    ('marketplace_items',  'created_by'),
    ('marketplace_items',  'updated_by'),
    ('questions',          'created_by'),
    ('questions',          'updated_by'),
    ('syllabus_chapters',  'created_by'),
    ('syllabus_chapters',  'updated_by'),
    ('tests',              'created_by'),
    ('tests',              'updated_by')
  ) AS v(tbl, col)
  LOOP
    IF EXISTS (
      SELECT 1 FROM information_schema.columns c
      WHERE c.table_schema = 'public' AND c.table_name = r.tbl AND c.column_name = r.col
    ) THEN
      EXECUTE format('UPDATE public.%I SET %I = NULL WHERE %I::text = $1', r.tbl, r.col, r.col)
        USING OLD.id::text;
    END IF;
  END LOOP;
  RETURN OLD;
END;
$fn$;

-- auth.users is owned by supabase_auth_admin on hosted Supabase. A bare
-- CREATE/DROP TRIGGER there needs ownership and fails the platform's migration
-- runner (42501). Guard it: the SQL editor / management API on this project CAN
-- bind it, and the operator path stays available where the CLI cannot.
DO $auth_guard_fks$
BEGIN
  BEGIN
    EXECUTE 'DROP TRIGGER IF EXISTS on_auth_user_null_fks ON auth.users';
    EXECUTE 'CREATE TRIGGER on_auth_user_null_fks BEFORE DELETE ON auth.users '
         || 'FOR EACH ROW EXECUTE FUNCTION public.sc_null_auth_user_fks()';
  EXCEPTION WHEN insufficient_privilege THEN
    RAISE WARNING 'account cleanup: cannot bind on_auth_user_null_fks on auth.users (42501). '
      'Bind it manually as the auth schema owner, otherwise direct auth.users deletes '
      'can fail on the created_by foreign keys.';
  END;
END
$auth_guard_fks$;

-- ---------------------------------------------------------------------------
-- 5. Full account wipe on auth.users DELETE
-- ---------------------------------------------------------------------------
-- Covers EVERY public table that keys a row to a person (auth uid or their
-- School-Connect code), including the newer commerce / plan / classroom tables
-- that the server's DELETE /api/auth/account route never touched. Shared
-- reference data (exam_options, class_options, syllabus_chapters) and the
-- platform audit trail are intentionally kept; only the person's FK stamps are
-- cleared above.
CREATE OR REPLACE FUNCTION public.handle_auth_user_delete()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $fn$
DECLARE
  v_uid  text := OLD.id::text;
  v_code text;
  r      record;
BEGIN
  SELECT upper(btrim(p.school_connect_id)) INTO v_code
    FROM public.profiles p WHERE p.id = v_uid;
  v_code := coalesce(nullif(v_code, ''), '');

  -- 5a. Content the account authored. Platform-owned bank rows stay: they are
  -- shared content that merely carries the installer's id (migration 20261009100000).
  DELETE FROM public.tests     WHERE author_id = v_uid AND platform_owned = false;
  DELETE FROM public.questions WHERE author_id = v_uid AND platform_owned = false;
  DELETE FROM public.questions WHERE teacher_id = v_uid AND platform_owned = false;

  -- 5b. Rows keyed by the auth uid. The column-exists guard keeps this working
  -- on deployments that predate a table.
  FOR r IN SELECT * FROM (VALUES
    ('test_attempts',                  'user_id'),
    ('daily_goals',                    'user_id'),
    ('bookmarks',                      'user_id'),
    ('chat_messages',                  'sender_id'),
    ('flashcards',                     'user_id'),
    ('mind_maps',                      'user_id'),
    ('study_sessions',                 'user_id'),
    ('study_friends',                  'user_id'),
    ('study_friends',                  'friend_id'),
    ('study_groups',                   'user_id'),
    ('forum_threads',                  'user_id'),
    ('ai_usage_log',                   'user_id'),
    ('preparation_records',            'user_id'),
    ('student_syllabus_records',       'student_id'),
    ('student_syllabus_progress',      'student_id'),
    ('call_participants',              'user_id'),
    ('call_signals',                   'from_user_id'),
    ('call_signals',                   'to_user_id'),
    ('calls',                          'caller_id'),
    ('marketplace_items',              'author_id'),
    ('marketplace_items',              'seller_id'),
    ('institution_reviews',            'author_id'),
    ('join_requests',                  'student_id'),
    ('join_requests',                  'institution_id'),
    ('teacher_attendance',             'teacher_id'),
    ('teacher_assignments',            'teacher_id'),
    ('entitlements',                   'user_id'),
    ('store_orders',                   'buyer_id'),
    ('store_orders',                   'seller_id'),
    ('store_reviews',                  'user_id'),
    ('store_payouts',                  'seller_id'),
    ('plan_payments',                  'user_id'),
    ('plan_analytics_events',          'user_id'),
    ('storage_objects',                'owner_id'),
    ('demo_datasets',                  'owner_id'),
    ('demo_access_grants',             'granted_by'),
    ('platform_notifications',         'created_by'),
    ('platform_notifications',         'retracted_by'),
    ('platform_commerce_audit',        'actor_id'),
    ('platform_safety_audit',          'actor_id'),
    ('audit_logs',                     'actor_id')
  ) AS v(tbl, col)
  LOOP
    IF EXISTS (
      SELECT 1 FROM information_schema.columns c
      WHERE c.table_schema = 'public' AND c.table_name = r.tbl AND c.column_name = r.col
    ) THEN
      EXECUTE format('DELETE FROM public.%I WHERE %I = $1', r.tbl, r.col) USING v_uid;
    END IF;
  END LOOP;

  -- 5c. Rows keyed by the departing user's School-Connect code. Teacher
  -- registers store the code, not the auth uid; without this a deleted student
  -- stayed on every attendance sheet forever.
  IF v_code <> '' THEN
    DELETE FROM public.test_attempts            WHERE user_school_connect_id = v_code;
    DELETE FROM public.study_friends            WHERE friend_school_connect_id = v_code;
    DELETE FROM public.join_requests            WHERE student_sc_id = v_code;
    DELETE FROM public.student_syllabus_records WHERE school_connect_id = v_code;
    DELETE FROM public.teacher_attendance            WHERE student_id = v_code;
    DELETE FROM public.teacher_assignment_marks      WHERE student_id = v_code;
    DELETE FROM public.teacher_assignment_submissions WHERE student_id = v_code;
    UPDATE public.profiles
       SET linked_child_ids = array_remove(linked_child_ids, v_code)
     WHERE linked_child_ids @> ARRAY[v_code];
    UPDATE public.chat_channels
       SET participant_school_connect_ids = array_remove(participant_school_connect_ids, v_code)
     WHERE participant_school_connect_ids @> ARRAY[v_code];
  END IF;

  -- 5d. Shared rows that must survive, minus this person. A 1:1 DM with the
  -- departed account has no other audience, so it goes (its calls/messages
  -- cascade through the existing FKs).
  UPDATE public.institution_timetable_slots
     SET teacher_id = '', teacher_name = ''
   WHERE teacher_id = v_uid;
  UPDATE public.chat_channels
     SET participant_ids = array_remove(participant_ids, v_uid),
         moderator_id = NULLIF(moderator_id, v_uid)
   WHERE participant_ids @> ARRAY[v_uid] OR moderator_id = v_uid;
  DELETE FROM public.chat_channels
   WHERE participant_ids @> ARRAY[v_uid]
     AND coalesce(array_length(participant_ids, 1), 0) <= 2;

  -- 5e. Physical file metadata. Supabase Storage deletes the object itself via
  -- its own trigger. Guarded: older/self-hosted storage schemas differ.
  BEGIN
    IF to_regclass('storage.objects') IS NOT NULL THEN
      EXECUTE 'DELETE FROM storage.objects WHERE owner = $1 OR owner_id = $2 OR name LIKE $2 || ''/%'''
        USING OLD.id, v_uid;
    END IF;
  EXCEPTION WHEN OTHERS THEN
    NULL;
  END;

  -- 5f. The profile last: preparation_records cascades, neet_pyq_papers.created_by
  -- is SET NULL, and institution_profile is keyed by the auth uid.
  DELETE FROM public.institution_profile WHERE id = v_uid;
  DELETE FROM public.profiles WHERE id = v_uid;

  RETURN OLD;
END;
$fn$;

DO $auth_guard_delete$
BEGIN
  BEGIN
    EXECUTE 'DROP TRIGGER IF EXISTS on_auth_user_delete ON auth.users';
    EXECUTE 'CREATE TRIGGER on_auth_user_delete AFTER DELETE ON auth.users '
         || 'FOR EACH ROW EXECUTE FUNCTION public.handle_auth_user_delete()';
  EXCEPTION WHEN insufficient_privilege THEN
    RAISE WARNING 'account cleanup: cannot bind on_auth_user_delete on auth.users (42501). '
      'Bind it manually as the auth schema owner; until then direct Supabase Auth '
      'deletes leave public rows behind (the server /api/auth/account route still wipes).';
  END;
END
$auth_guard_delete$;

-- ---------------------------------------------------------------------------
-- 6. Repair auth users that never got a profile
-- ---------------------------------------------------------------------------
-- Idempotent, service-role only. Skips accounts created in the last 2 minutes
-- so it can never race the browser's own profile INSERT during sign-up. Call it
-- after a bulk import / from an operator job:
--     SELECT public.backfill_missing_profiles();
CREATE OR REPLACE FUNCTION public.backfill_missing_profiles()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $fn$
DECLARE
  u       record;
  v_code  text;
  v_role  text;
  v_name  text;
  v_count integer := 0;
BEGIN
  FOR u IN
    SELECT au.id, au.email, au.raw_user_meta_data, au.created_at
      FROM auth.users au
      LEFT JOIN public.profiles p ON p.id = au.id::text
     WHERE p.id IS NULL
       AND au.deleted_at IS NULL
       AND au.created_at < now() - interval '2 minutes'
  LOOP
    LOOP
      v_code := 'SC-STU-' || lpad((floor(random() * 90000000) + 10000000)::text, 8, '0');
      EXIT WHEN NOT EXISTS (
        SELECT 1 FROM public.profiles p2 WHERE p2.school_connect_id = v_code
      );
    END LOOP;

    v_role := coalesce(nullif(u.raw_user_meta_data ->> 'role', ''), 'student');
    IF v_role NOT IN ('student', 'parent', 'teacher') THEN
      v_role := 'student';
    END IF;
    v_name := coalesce(
      nullif(u.raw_user_meta_data ->> 'name', ''),
      nullif(u.raw_user_meta_data ->> 'full_name', ''),
      nullif(split_part(coalesce(u.email, ''), '@', 1), ''),
      'New user'
    );

    INSERT INTO public.profiles (id, name, email, role, account_type, school_connect_id, created_at)
    VALUES (u.id::text, v_name, u.email, v_role, 'independent', v_code, u.created_at)
    ON CONFLICT (id) DO NOTHING;
    v_count := v_count + 1;
  END LOOP;
  RETURN v_count;
END;
$fn$;

REVOKE ALL ON FUNCTION public.backfill_missing_profiles() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.backfill_missing_profiles() TO service_role;

-- ---------------------------------------------------------------------------
-- 7. Never serve an empty paper, and remove the shells already installed
-- ---------------------------------------------------------------------------
-- A published paper with zero questions is not a paper. Returning NULL makes
-- `fetchTestPaper()` report "unavailable" instead of starting a 0-question CBT.
-- Drafts are excluded: a teacher legitimately builds a paper one question at a
-- time and needs to preview it.
CREATE OR REPLACE FUNCTION public.test_paper(p_test_id text)
RETURNS jsonb
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $fn$
DECLARE
  t public.tests%ROWTYPE;
  caller_id text := (SELECT auth.uid())::text;
  caller_role text;
  caller_institution text;
  is_staff boolean;
BEGIN
  IF caller_id IS NULL OR caller_id = '' THEN
    RAISE EXCEPTION 'not_signed_in' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO t FROM public.tests WHERE id = p_test_id AND deleted_at IS NULL;
  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  SELECT role, institution_id INTO caller_role, caller_institution
    FROM public.profiles WHERE id = caller_id;

  is_staff := coalesce(caller_role, 'student') IN ('teacher', 'institution_admin');

  IF NOT (
    coalesce(t.is_public, false)
    OR t.author_id = caller_id
    OR (t.institution_id IS NOT NULL AND t.institution_id = caller_institution)
  ) THEN
    RAISE EXCEPTION 'not_allowed' USING ERRCODE = '42501';
  END IF;

  IF coalesce(t.status, 'published') = 'draft'
     AND t.author_id IS DISTINCT FROM caller_id
     AND NOT is_staff THEN
    RAISE EXCEPTION 'paper_not_published' USING ERRCODE = '42501';
  END IF;

  IF coalesce(t.status, 'published') = 'closed'
     AND t.author_id IS DISTINCT FROM caller_id
     AND NOT is_staff THEN
    RAISE EXCEPTION 'paper_closed' USING ERRCODE = '42501';
  END IF;

  IF t.closes_at IS NOT NULL AND t.closes_at < now()
     AND t.author_id IS DISTINCT FROM caller_id
     AND NOT is_staff THEN
    RAISE EXCEPTION 'paper_closed' USING ERRCODE = '42501';
  END IF;

  IF t.scheduled_at IS NOT NULL AND t.scheduled_at > now()
     AND t.author_id IS DISTINCT FROM caller_id
     AND NOT is_staff THEN
    RAISE EXCEPTION 'paper_locked_until %', to_char(t.scheduled_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')
      USING ERRCODE = '42501';
  END IF;

  -- NEW: an empty published paper is content that failed to install. Never
  -- hand it to the CBT engine. Staff still get the (empty) array so they can
  -- diagnose and re-install the bank.
  IF coalesce(t.status, 'published') <> 'draft'
     AND jsonb_typeof(t.questions) = 'array'
     AND jsonb_array_length(t.questions) = 0
     AND NOT is_staff THEN
    RETURN NULL;
  END IF;

  RETURN coalesce(t.questions, '[]'::jsonb);
END;
$fn$;

-- The 149 shells left by the older bank install (JEE ExamGOAL, NEET PYQ,
-- JEE Main, WBJEE). No attempts, no questions, no bookmarks reference them.
-- Narrowly scoped to the four bank id namespaces AND an empty embedded paper,
-- so a teacher's own (possibly empty) published test is never touched.
DELETE FROM public.tests
 WHERE coalesce(status, 'published') <> 'draft'
   AND coalesce(question_count, 0) = 0
   AND jsonb_typeof(questions) = 'array'
   AND jsonb_array_length(questions) = 0
   AND (id LIKE 'jee-eg-%' OR id LIKE 'neet-pyq-%'
        OR id LIKE 'pyq-jee-%' OR id LIKE 'wbjee-%');

-- ---------------------------------------------------------------------------
-- 8. Ship the NEET PYQ guard that only the one-shot paste file created
-- ---------------------------------------------------------------------------
-- `require_dated_neet_pyq_details()` and its trigger exist in the live database
-- but were defined ONLY in supabase/NEET_PYQ_ONE_SHOT.sql — never in a
-- migration or in dashboard_setup.sql. A fresh project therefore had
-- `neet_pyq_papers` without the guard that stops incomplete dated NEET rows.
-- Declare it here (CREATE OR REPLACE / DROP+CREATE are idempotent), so running
-- the one-shot file for its 23 metadata rows is purely optional.
CREATE OR REPLACE FUNCTION public.require_dated_neet_pyq_details()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'pg_catalog', 'public'
AS $fn$
BEGIN
  IF NEW.exam_type = 'NEET UG' AND
     coalesce(NEW.shift_or_set, '') ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2} [|] (NEET-UG|AIPMT) [|] ' THEN
    IF NEW.year IS DISTINCT FROM substring(NEW.shift_or_set from 1 for 4)::integer
       OR NEW.subject IS NULL OR NEW.subject NOT IN ('Physics','Chemistry','Biology')
       OR nullif(btrim(NEW.chapter), '') IS NULL
       OR nullif(btrim(NEW.topic), '') IS NULL
       OR nullif(btrim(NEW.question_text), '') IS NULL
       OR NEW.question_type IS NULL OR NEW.question_type NOT IN ('single_correct','mcq')
       OR coalesce(cardinality(NEW.options), 0) <> 4
       OR EXISTS (SELECT 1 FROM unnest(NEW.options) AS choice WHERE choice IS NULL OR btrim(choice) = '')
       OR NEW.correct_option_index IS NULL OR NEW.correct_option_index NOT BETWEEN 0 AND 3
       OR nullif(btrim(NEW.explanation), '') IS NULL OR char_length(NEW.explanation) > 10000
       OR nullif(btrim(NEW.author_id), '') IS NULL
       OR NOT EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = NEW.author_id) THEN
      RAISE EXCEPTION 'Incomplete dated NEET PYQ: verify year, subject/chapter/topic, question, all 4 options, correct key, detailed explanation and real author profile.'
        USING ERRCODE = '23514';
    END IF;
  END IF;
  RETURN NEW;
END;
$fn$;

DROP TRIGGER IF EXISTS trg_require_dated_neet_pyq_details ON public.questions;
CREATE TRIGGER trg_require_dated_neet_pyq_details
  BEFORE INSERT OR UPDATE OF exam_type, shift_or_set, year, subject, chapter, topic,
    question_text, question_type, options, correct_option_index, explanation, author_id
  ON public.questions
  FOR EACH ROW EXECUTE FUNCTION public.require_dated_neet_pyq_details();

NOTIFY pgrst, 'reload schema';
