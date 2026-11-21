-- ============================================================================
-- 20261121150000 — Fix account-deletion triggers (`guard_channel_members`,
-- `sc_null_auth_user_fks`, `handle_auth_user_delete`)
-- ============================================================================
--
-- WHY
--   1. `handle_auth_user_delete()` updated `chat_channels.participant_ids`
--      (removing `v_uid`) BEFORE running `DELETE FROM public.chat_channels
--      WHERE participant_ids @> ARRAY[v_uid] AND array_length <= 2`, so 1:1 DM
--      channels never matched the DELETE predicate.
--   2. When `handle_auth_user_delete()` runs from an `auth.users` DELETE
--      (SECURITY DEFINER owned by `postgres`, with no JWT claims),
--      `guard_channel_members()` saw `auth.uid() IS NULL` and silently reverted
--      `NEW.participant_ids := OLD.participant_ids`, leaving the deleted user's
--      ID inside shared channels too.
--   3. `channel_reads` (`user_id`) was added after 20261027143010 and was not
--      wiped in `handle_auth_user_delete()`, and `sc_null_auth_user_fks()` can
--      safely null `bank_activations.activated_by` when present.
--
-- Additive & idempotent (`CREATE OR REPLACE FUNCTION` only).
-- ============================================================================

CREATE OR REPLACE FUNCTION public.guard_channel_members()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $fn$
DECLARE
  caller text := auth.uid()::text;
  caller_role text;
  removed_other boolean;
BEGIN
  IF NEW.participant_ids IS NOT DISTINCT FROM OLD.participant_ids THEN
    RETURN NEW;
  END IF;
  IF coalesce((current_setting('request.jwt.claims', true)::jsonb)->>'role', '') = 'service_role'
     OR current_user IN ('postgres', 'supabase_admin', 'supabase_auth_admin') THEN
    RETURN NEW;
  END IF;
  SELECT role INTO caller_role FROM public.profiles WHERE id = caller;
  IF caller_role IN ('teacher', 'institution_admin') OR caller = OLD.moderator_id OR caller = OLD.teacher_id THEN
    RETURN NEW;
  END IF;
  SELECT EXISTS (
    SELECT 1 FROM unnest(COALESCE(OLD.participant_ids, '{}')) old_id
    WHERE old_id IS DISTINCT FROM caller
      AND NOT (COALESCE(NEW.participant_ids, '{}') @> ARRAY[old_id])
  ) INTO removed_other;
  IF removed_other THEN
    NEW.participant_ids := OLD.participant_ids;
  END IF;
  RETURN NEW;
END;
$fn$;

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
    ('tests',              'updated_by'),
    ('bank_activations',   'activated_by')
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

  DELETE FROM public.tests     WHERE author_id = v_uid AND platform_owned = false;
  DELETE FROM public.questions WHERE author_id = v_uid AND platform_owned = false;
  DELETE FROM public.questions WHERE teacher_id = v_uid AND platform_owned = false;

  FOR r IN SELECT * FROM (VALUES
    ('test_attempts',                  'user_id'),
    ('daily_goals',                    'user_id'),
    ('bookmarks',                      'user_id'),
    ('chat_messages',                  'sender_id'),
    ('channel_reads',                  'user_id'),
    ('flashcards',                     'user_id'),
    ('mind_maps',                      'user_id'),
    ('study_sessions',                 'user_id'),
    ('study_friends',                  'user_id'),
    ('study_groups',                   'user_id'),
    ('forum_threads',                  'user_id'),
    ('ai_usage_log',                   'user_id'),
    ('preparation_records',            'user_id'),
    ('student_syllabus_records',       'student_id'),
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

  IF v_code <> '' THEN
    DELETE FROM public.test_attempts                 WHERE user_school_connect_id = v_code;
    DELETE FROM public.study_friends                 WHERE friend_school_connect_id = v_code;
    DELETE FROM public.join_requests                 WHERE student_sc_id = v_code;
    DELETE FROM public.student_syllabus_records      WHERE school_connect_id = v_code;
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

  UPDATE public.institution_timetable_slots
     SET teacher_id = '', teacher_name = ''
   WHERE teacher_id = v_uid;

  -- Delete 1:1 DM channels BEFORE scrubbing `v_uid` from shared channels'
  -- `participant_ids` (reversing the order previously left empty 1-member DMs).
  DELETE FROM public.chat_messages
   WHERE channel_id IN (
     SELECT id FROM public.chat_channels
      WHERE participant_ids @> ARRAY[v_uid]
        AND coalesce(array_length(participant_ids, 1), 0) <= 2
   );
  DELETE FROM public.chat_channels
   WHERE participant_ids @> ARRAY[v_uid]
     AND coalesce(array_length(participant_ids, 1), 0) <= 2;
  UPDATE public.chat_channels
     SET participant_ids = array_remove(participant_ids, v_uid),
         moderator_id = NULLIF(moderator_id, v_uid)
   WHERE participant_ids @> ARRAY[v_uid] OR moderator_id = v_uid;

  BEGIN
    IF to_regclass('storage.objects') IS NOT NULL THEN
      EXECUTE 'DELETE FROM storage.objects WHERE owner = $1 OR owner_id = $2 OR name LIKE $2 || ''/%'''
        USING OLD.id, v_uid;
    END IF;
  EXCEPTION WHEN OTHERS THEN
    NULL;
  END;

  DELETE FROM public.institution_profile WHERE id = v_uid;
  DELETE FROM public.profiles WHERE id = v_uid;

  RETURN OLD;
END;
$fn$;
