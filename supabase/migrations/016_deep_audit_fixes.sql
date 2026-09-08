-- ============================================================
-- 016 — Deep-audit fixes (2026-09-08 problem list C/H/M/L).
--
--   C2  profiles.role is immutable to PostgREST clients (privilege
--       escalation: student -> teacher/admin). Service-role (backend)
--       keeps the ability to manage roles.
--   C3  tests UPDATE/DELETE, questions DELETE, syllabus writes are
--       scoped (were USING(true) for ANY authenticated user).
--   H3  anon SELECT on profiles shrinks to public directory columns
--       (was a world-readable PII dump: email/phone/IDs/requests).
--   H5  parents can read linked children's attempts; org staff can read
--       their institution's attempts (were invisible in Supabase mode).
--   H7  chat message INSERT requires channel membership; sender
--       name/role are stamped from the author's profile (was: any
--       authenticated user could inject + impersonate anywhere).
--   M6  channel participant_ids can only be shrunk by moderators/staff
--       (were: any member could add/remove anyone via UPDATE).
--   M8  tests SELECT is scoped: public + own + own-institution
--       (were: every test incl. drafts readable by everyone incl. anon).
--   M1  questions gain marks / negative_marks so /submit scores from
--       the DB scheme instead of the client-sent one.
--   M12 tests.questions embeds are scrubbed of answer-key fields
--       (were: full keys world-readable inside the public tests rows).
--   M14 audit_logs.actor_role is stamped from profiles on INSERT
--       (was: self-asserted by the writer).
--   L2  exam/class option writes are staff-only (were: any authed user).
--
-- Also adds test_attempts.user_school_connect_id (the app already writes
-- it; inserts failed without the column) + index for H5 matching.
-- ============================================================

-- ------------------------------------------------------------
-- 0. SCHEMA ADDITIONS (M1 scheme columns, H5 match column)
-- ------------------------------------------------------------
ALTER TABLE questions ADD COLUMN IF NOT EXISTS marks numeric NOT NULL DEFAULT 4;
ALTER TABLE questions ADD COLUMN IF NOT EXISTS negative_marks numeric NOT NULL DEFAULT 1;
ALTER TABLE test_attempts ADD COLUMN IF NOT EXISTS user_school_connect_id text;
CREATE INDEX IF NOT EXISTS idx_test_attempts_user_sc_id ON test_attempts(user_school_connect_id);

-- ------------------------------------------------------------
-- C2 — lock profiles.role against client UPDATEs.
-- The app upserts whole profile objects (insert+update share one path),
-- so a column REVOKE would break onboarding inserts; a trigger that
-- restores OLD.role on every non-service-role UPDATE is exact.
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.lock_profile_role()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.role IS DISTINCT FROM OLD.role THEN
    IF coalesce((current_setting('request.jwt.claims', true)::jsonb)->>'role', '') = 'service_role' THEN
      RETURN NEW;
    END IF;
    NEW.role := OLD.role;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_lock_profile_role ON profiles;
CREATE TRIGGER trg_lock_profile_role
  BEFORE UPDATE ON profiles
  FOR EACH ROW EXECUTE FUNCTION public.lock_profile_role();

-- ------------------------------------------------------------
-- C3a — tests UPDATE/DELETE: author or same-institution staff
-- (plus staff on legacy public bank rows that predate authorship).
-- ------------------------------------------------------------
DROP POLICY IF EXISTS "test_write_auth" ON tests;
DROP POLICY IF EXISTS "test_delete_auth" ON tests;

DROP POLICY IF EXISTS "test_update_scoped" ON tests;
CREATE POLICY "test_update_scoped" ON tests FOR UPDATE
  TO authenticated
  USING (
    author_id = auth.uid()::text
    OR (
      (SELECT role FROM profiles WHERE id = auth.uid()::text) IN ('teacher', 'institution_admin')
      AND (
        (institution_id IS NOT NULL AND institution_id = (SELECT institution_id FROM profiles WHERE id = auth.uid()::text))
        OR (is_public = true AND author_id IS NULL)
      )
    )
  )
  WITH CHECK (
    author_id = auth.uid()::text
    OR (
      (SELECT role FROM profiles WHERE id = auth.uid()::text) IN ('teacher', 'institution_admin')
      AND (
        (institution_id IS NOT NULL AND institution_id = (SELECT institution_id FROM profiles WHERE id = auth.uid()::text))
        OR (is_public = true AND author_id IS NULL)
      )
    )
  );

DROP POLICY IF EXISTS "test_delete_scoped" ON tests;
CREATE POLICY "test_delete_scoped" ON tests FOR DELETE
  TO authenticated
  USING (
    author_id = auth.uid()::text
    OR (
      (SELECT role FROM profiles WHERE id = auth.uid()::text) IN ('teacher', 'institution_admin')
      AND (
        (institution_id IS NOT NULL AND institution_id = (SELECT institution_id FROM profiles WHERE id = auth.uid()::text))
        OR (is_public = true AND author_id IS NULL)
      )
    )
  );

-- C3a (insert hardening): a test's author must be its creator.
DROP POLICY IF EXISTS "test_insert_auth" ON tests;
DROP POLICY IF EXISTS "test_insert_own" ON tests;
CREATE POLICY "test_insert_own" ON tests FOR INSERT
  TO authenticated
  WITH CHECK (author_id IS NULL OR author_id = auth.uid()::text);

-- ------------------------------------------------------------
-- C3b — questions DELETE: staff only.
-- ------------------------------------------------------------
DROP POLICY IF EXISTS "question_delete_auth" ON questions;
DROP POLICY IF EXISTS "question_delete_staff" ON questions;
CREATE POLICY "question_delete_staff" ON questions FOR DELETE
  TO authenticated
  USING (
    (SELECT role FROM profiles WHERE id = auth.uid()::text) IN ('teacher', 'institution_admin')
  );

-- ------------------------------------------------------------
-- C3c — syllabus_chapters writes: staff only (students track via
-- student_syllabus_records, a separate owner-scoped table).
-- ------------------------------------------------------------
DROP POLICY IF EXISTS "syllabus_insert_auth" ON syllabus_chapters;
DROP POLICY IF EXISTS "syllabus_write_auth" ON syllabus_chapters;
DROP POLICY IF EXISTS "syllabus_delete_auth" ON syllabus_chapters;

DROP POLICY IF EXISTS "syllabus_insert_staff" ON syllabus_chapters;
CREATE POLICY "syllabus_insert_staff" ON syllabus_chapters FOR INSERT
  TO authenticated
  WITH CHECK (
    (SELECT role FROM profiles WHERE id = auth.uid()::text) IN ('teacher', 'institution_admin')
  );
DROP POLICY IF EXISTS "syllabus_update_staff" ON syllabus_chapters;
CREATE POLICY "syllabus_update_staff" ON syllabus_chapters FOR UPDATE
  TO authenticated
  USING (
    (SELECT role FROM profiles WHERE id = auth.uid()::text) IN ('teacher', 'institution_admin')
  )
  WITH CHECK (
    (SELECT role FROM profiles WHERE id = auth.uid()::text) IN ('teacher', 'institution_admin')
  );
DROP POLICY IF EXISTS "syllabus_delete_staff" ON syllabus_chapters;
CREATE POLICY "syllabus_delete_staff" ON syllabus_chapters FOR DELETE
  TO authenticated
  USING (
    (SELECT role FROM profiles WHERE id = auth.uid()::text) IN ('teacher', 'institution_admin')
  );

-- ------------------------------------------------------------
-- H3 — anon profiles SELECT: public directory columns only.
-- Authenticated users keep full-row SELECT (link/mirror flows need it
-- and H4's accept path is now bound to the child's own session).
-- ------------------------------------------------------------
REVOKE ALL ON profiles FROM anon;
GRANT SELECT (id, school_connect_id, name, role, avatar, standard_class, institution_name)
  ON profiles TO anon;

-- ------------------------------------------------------------
-- H5 — parents read linked children's attempts; org staff read
-- their institution's attempts (owner SELECT from 003 stays).
-- ------------------------------------------------------------
DROP POLICY IF EXISTS "attempt_select_parent" ON test_attempts;
CREATE POLICY "attempt_select_parent" ON test_attempts FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles p
      WHERE p.id = auth.uid()::text
        AND p.role = 'parent'
        AND (
          test_attempts.user_school_connect_id = ANY (p.linked_child_ids)
          OR test_attempts.user_id IN (
            SELECT c.id FROM profiles c WHERE c.school_connect_id = ANY (p.linked_child_ids)
          )
        )
    )
  );

DROP POLICY IF EXISTS "attempt_select_staff" ON test_attempts;
CREATE POLICY "attempt_select_staff" ON test_attempts FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles me
      WHERE me.id = auth.uid()::text
        AND me.role IN ('teacher', 'institution_admin')
        AND me.institution_id IS NOT NULL
        AND EXISTS (
          SELECT 1 FROM profiles stu
          WHERE stu.id = test_attempts.user_id
            AND stu.institution_id = me.institution_id
        )
    )
  );

-- ------------------------------------------------------------
-- H7 — message INSERT requires channel membership; sender identity
-- is stamped from the author's profile row (kills impersonation).
-- ------------------------------------------------------------
DROP POLICY IF EXISTS "message_insert_own" ON chat_messages;
DROP POLICY IF EXISTS "message_insert_member" ON chat_messages;
CREATE POLICY "message_insert_member" ON chat_messages FOR INSERT
  TO authenticated
  WITH CHECK (
    sender_id = auth.uid()::text
    AND EXISTS (
      SELECT 1 FROM chat_channels c
      WHERE c.id = chat_messages.channel_id
        AND (c.participant_ids && ARRAY[auth.uid()::text] OR c.moderator_id = auth.uid()::text)
    )
  );

CREATE OR REPLACE FUNCTION public.stamp_message_sender()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  prof_name text;
  prof_role text;
BEGIN
  SELECT name, role INTO prof_name, prof_role FROM profiles WHERE id = NEW.sender_id;
  IF prof_name IS NOT NULL AND prof_name <> '' THEN
    NEW.sender_name := prof_name;
  END IF;
  IF prof_role IS NOT NULL AND prof_role <> '' THEN
    NEW.sender_role := prof_role;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_stamp_message_sender ON chat_messages;
CREATE TRIGGER trg_stamp_message_sender
  BEFORE INSERT ON chat_messages
  FOR EACH ROW EXECUTE FUNCTION public.stamp_message_sender();

-- ------------------------------------------------------------
-- M6 — participant_ids: members may add + remove THEMSELVES (leave);
-- removing anyone else needs moderator / staff / service-role.
-- Non-privileged removals are reverted column-wise so last-message
-- updates in the same write still land.
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.guard_channel_members()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  caller text := auth.uid()::text;
  caller_role text;
  removed_other boolean;
BEGIN
  IF NEW.participant_ids IS NOT DISTINCT FROM OLD.participant_ids THEN
    RETURN NEW;
  END IF;
  IF coalesce((current_setting('request.jwt.claims', true)::jsonb)->>'role', '') = 'service_role' THEN
    RETURN NEW;
  END IF;
  SELECT role INTO caller_role FROM profiles WHERE id = caller;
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
$$;

DROP TRIGGER IF EXISTS trg_guard_channel_members ON chat_channels;
CREATE TRIGGER trg_guard_channel_members
  BEFORE UPDATE ON chat_channels
  FOR EACH ROW EXECUTE FUNCTION public.guard_channel_members();

-- ------------------------------------------------------------
-- M8 — tests SELECT: public + own + own-institution (+ never
-- soft-deleted). Replaces the world-readable USING(true).
-- ------------------------------------------------------------
DROP POLICY IF EXISTS "anon_select_tests" ON tests;
DROP POLICY IF EXISTS "anon_select_tests_public" ON tests;
CREATE POLICY "anon_select_tests_public" ON tests FOR SELECT
  TO anon
  USING (is_public = true AND deleted_at IS NULL);

DROP POLICY IF EXISTS "test_select_scoped" ON tests;
CREATE POLICY "test_select_scoped" ON tests FOR SELECT
  TO authenticated
  USING (
    deleted_at IS NULL
    AND (
      is_public = true
      OR author_id = auth.uid()::text
      OR (
        institution_id IS NOT NULL
        AND institution_id = (SELECT institution_id FROM profiles WHERE id = auth.uid()::text)
      )
    )
  );

-- ------------------------------------------------------------
-- L2 — exam/class option writes: staff only (reads stay open).
-- ------------------------------------------------------------
DROP POLICY IF EXISTS "eo_insert_auth" ON exam_options;
DROP POLICY IF EXISTS "eo_update_auth" ON exam_options;
DROP POLICY IF EXISTS "eo_delete_auth" ON exam_options;
DROP POLICY IF EXISTS "eo_insert_staff" ON exam_options;
CREATE POLICY "eo_insert_staff" ON exam_options FOR INSERT
  TO authenticated
  WITH CHECK (
    (SELECT role FROM profiles WHERE id = auth.uid()::text) IN ('teacher', 'institution_admin')
  );
DROP POLICY IF EXISTS "eo_update_staff" ON exam_options;
CREATE POLICY "eo_update_staff" ON exam_options FOR UPDATE
  TO authenticated
  USING (
    (SELECT role FROM profiles WHERE id = auth.uid()::text) IN ('teacher', 'institution_admin')
  )
  WITH CHECK (
    (SELECT role FROM profiles WHERE id = auth.uid()::text) IN ('teacher', 'institution_admin')
  );
DROP POLICY IF EXISTS "eo_delete_staff" ON exam_options;
CREATE POLICY "eo_delete_staff" ON exam_options FOR DELETE
  TO authenticated
  USING (
    (SELECT role FROM profiles WHERE id = auth.uid()::text) IN ('teacher', 'institution_admin')
  );

DROP POLICY IF EXISTS "co_insert_auth" ON class_options;
DROP POLICY IF EXISTS "co_update_auth" ON class_options;
DROP POLICY IF EXISTS "co_delete_auth" ON class_options;
DROP POLICY IF EXISTS "co_insert_staff" ON class_options;
CREATE POLICY "co_insert_staff" ON class_options FOR INSERT
  TO authenticated
  WITH CHECK (
    (SELECT role FROM profiles WHERE id = auth.uid()::text) IN ('teacher', 'institution_admin')
  );
DROP POLICY IF EXISTS "co_update_staff" ON class_options;
CREATE POLICY "co_update_staff" ON class_options FOR UPDATE
  TO authenticated
  USING (
    (SELECT role FROM profiles WHERE id = auth.uid()::text) IN ('teacher', 'institution_admin')
  )
  WITH CHECK (
    (SELECT role FROM profiles WHERE id = auth.uid()::text) IN ('teacher', 'institution_admin')
  );
DROP POLICY IF EXISTS "co_delete_staff" ON class_options;
CREATE POLICY "co_delete_staff" ON class_options FOR DELETE
  TO authenticated
  USING (
    (SELECT role FROM profiles WHERE id = auth.uid()::text) IN ('teacher', 'institution_admin')
  );

-- ------------------------------------------------------------
-- M14 — audit_logs.actor_role comes from profiles, not the writer.
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.stamp_audit_actor()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  prof_role text;
BEGIN
  SELECT role INTO prof_role FROM profiles WHERE id = NEW.actor_id;
  NEW.actor_role := COALESCE(prof_role, NEW.actor_role, 'student');
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_stamp_audit_actor ON audit_logs;
CREATE TRIGGER trg_stamp_audit_actor
  BEFORE INSERT ON audit_logs
  FOR EACH ROW EXECUTE FUNCTION public.stamp_audit_actor();

-- ------------------------------------------------------------
-- M12 — scrub answer-key fields out of existing tests.questions
-- embeds (the app now strips them before every write too).
-- ------------------------------------------------------------
UPDATE tests
SET questions = (
  SELECT COALESCE(
    jsonb_agg(
      q
      - 'correctOptionIndex' - 'correct_option_index'
      - 'numericalAnswer' - 'numerical_answer'
      - 'numericalTolerance' - 'numerical_tolerance'
      - 'explanation'
      - 'formulaUsed' - 'formula_used'
      - 'keyConcept' - 'key_concept'
    ),
    '[]'::jsonb
  )
  FROM jsonb_array_elements(tests.questions) AS q
)
WHERE jsonb_typeof(questions) = 'array' AND questions <> '[]'::jsonb;
