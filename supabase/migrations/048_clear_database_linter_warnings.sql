-- ============================================================================
-- Migration 048: Clear Supabase Database Linter Performance Warnings
-- ============================================================================
-- Resolves all three categories of Supabase database linter WARN findings:
--   1. 0003_auth_rls_initplan (30 warnings) — wrap every bare auth.uid() call
--      in `(select auth.uid())` so PostgreSQL evaluates it once per statement
--      via an InitPlan instead of re-evaluating per row.
--   2. 0006_multiple_permissive_policies (43 warnings) — drop legacy anon_* /
--      duplicate policies and consolidate overlapping permissive policies into
--      a single policy per (table, role, cmd) with explicit `TO` role clauses.
--   3. 0009_duplicate_index (2 warnings) — drop duplicate indexes on
--      student_syllabus_progress and syllabus_master_catalog.
--
-- Fully idempotent: safe to run multiple times on both fresh and existing
-- Supabase deployments.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Duplicate indexes (0009_duplicate_index)
-- ----------------------------------------------------------------------------
DROP INDEX IF EXISTS public.idx_student_progress_lookup;
DROP INDEX IF EXISTS public.idx_syllabus_master_subject_class;

-- ----------------------------------------------------------------------------
-- 2. Legacy anon_* policies & chat_messages UPDATE consolidation
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "anon_select_bookmarks" ON public.bookmarks;
DROP POLICY IF EXISTS "anon_insert_bookmarks" ON public.bookmarks;
DROP POLICY IF EXISTS "anon_update_bookmarks" ON public.bookmarks;
DROP POLICY IF EXISTS "anon_delete_bookmarks" ON public.bookmarks;

DROP POLICY IF EXISTS "anon_select_daily_goals" ON public.daily_goals;
DROP POLICY IF EXISTS "anon_insert_daily_goals" ON public.daily_goals;
DROP POLICY IF EXISTS "anon_update_daily_goals" ON public.daily_goals;
DROP POLICY IF EXISTS "anon_delete_daily_goals" ON public.daily_goals;

DROP POLICY IF EXISTS "anon_select_profiles" ON public.profiles;
DROP POLICY IF EXISTS "anon_insert_profiles" ON public.profiles;
DROP POLICY IF EXISTS "anon_update_profiles" ON public.profiles;
DROP POLICY IF EXISTS "anon_delete_profiles" ON public.profiles;
DROP POLICY IF EXISTS "profile_select_all" ON public.profiles;
DROP POLICY IF EXISTS "profile_select_scoped" ON public.profiles;

DROP POLICY IF EXISTS "anon_select_chat_channels" ON public.chat_channels;
DROP POLICY IF EXISTS "anon_insert_chat_channels" ON public.chat_channels;
DROP POLICY IF EXISTS "anon_update_chat_channels" ON public.chat_channels;
DROP POLICY IF EXISTS "anon_delete_chat_channels" ON public.chat_channels;

DROP POLICY IF EXISTS "anon_select_chat_messages" ON public.chat_messages;
DROP POLICY IF EXISTS "anon_insert_chat_messages" ON public.chat_messages;
DROP POLICY IF EXISTS "anon_update_chat_messages" ON public.chat_messages;
DROP POLICY IF EXISTS "anon_delete_chat_messages" ON public.chat_messages;

DROP POLICY IF EXISTS "anon_insert_questions" ON public.questions;
DROP POLICY IF EXISTS "anon_update_questions" ON public.questions;
DROP POLICY IF EXISTS "anon_delete_questions" ON public.questions;

-- Consolidate chat_messages UPDATE into a single permissive policy.
-- Trigger `trg_chat_messages_reactions_only` enforces that non-sender channel
-- members may only update the `reactions` column while senders can edit their
-- own messages.
DROP POLICY IF EXISTS "message_update_reactions" ON public.chat_messages;
DROP POLICY IF EXISTS "message_update_own" ON public.chat_messages;
CREATE POLICY "message_update_own" ON public.chat_messages FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.chat_channels c
      WHERE c.id = chat_messages.channel_id
        AND (
          c.student_id = (select auth.uid())::text
          OR c.teacher_id = (select auth.uid())::text
          OR c.moderator_id = (select auth.uid())::text
          OR (c.participant_ids IS NOT NULL AND (select auth.uid())::text = ANY (c.participant_ids))
        )
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.chat_channels c
      WHERE c.id = chat_messages.channel_id
        AND (
          c.student_id = (select auth.uid())::text
          OR c.teacher_id = (select auth.uid())::text
          OR c.moderator_id = (select auth.uid())::text
          OR (c.participant_ids IS NOT NULL AND (select auth.uid())::text = ANY (c.participant_ids))
        )
    )
  );

-- ----------------------------------------------------------------------------
-- 3. class_options & exam_options — single policy per (role, cmd)
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "Public can read active class options" ON public.class_options;
DROP POLICY IF EXISTS "Public read class options" ON public.class_options;
DROP POLICY IF EXISTS "Staff manage class options" ON public.class_options;
DROP POLICY IF EXISTS "co_all_admin" ON public.class_options;
DROP POLICY IF EXISTS "co_select_all" ON public.class_options;
DROP POLICY IF EXISTS "co_insert_auth" ON public.class_options;
DROP POLICY IF EXISTS "co_update_auth" ON public.class_options;
DROP POLICY IF EXISTS "co_delete_auth" ON public.class_options;
DROP POLICY IF EXISTS "co_insert_staff" ON public.class_options;
DROP POLICY IF EXISTS "co_update_staff" ON public.class_options;
DROP POLICY IF EXISTS "co_delete_staff" ON public.class_options;

DROP POLICY IF EXISTS "co_select_auth" ON public.class_options;
CREATE POLICY "co_select_auth" ON public.class_options
  FOR SELECT TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "co_insert_admin" ON public.class_options;
CREATE POLICY "co_insert_admin" ON public.class_options
  FOR INSERT TO authenticated
  WITH CHECK (public.is_institution_admin());

DROP POLICY IF EXISTS "co_update_admin" ON public.class_options;
CREATE POLICY "co_update_admin" ON public.class_options
  FOR UPDATE TO authenticated
  USING (public.is_institution_admin())
  WITH CHECK (public.is_institution_admin());

DROP POLICY IF EXISTS "co_delete_admin" ON public.class_options;
CREATE POLICY "co_delete_admin" ON public.class_options
  FOR DELETE TO authenticated
  USING (public.is_institution_admin());

DROP POLICY IF EXISTS "Public can read active exam options" ON public.exam_options;
DROP POLICY IF EXISTS "Public read exam options" ON public.exam_options;
DROP POLICY IF EXISTS "Staff manage exam options" ON public.exam_options;
DROP POLICY IF EXISTS "eo_all_admin" ON public.exam_options;
DROP POLICY IF EXISTS "eo_select_all" ON public.exam_options;
DROP POLICY IF EXISTS "eo_insert_auth" ON public.exam_options;
DROP POLICY IF EXISTS "eo_update_auth" ON public.exam_options;
DROP POLICY IF EXISTS "eo_delete_auth" ON public.exam_options;
DROP POLICY IF EXISTS "eo_insert_staff" ON public.exam_options;
DROP POLICY IF EXISTS "eo_update_staff" ON public.exam_options;
DROP POLICY IF EXISTS "eo_delete_staff" ON public.exam_options;

DROP POLICY IF EXISTS "eo_select_auth" ON public.exam_options;
CREATE POLICY "eo_select_auth" ON public.exam_options
  FOR SELECT TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "eo_insert_admin" ON public.exam_options;
CREATE POLICY "eo_insert_admin" ON public.exam_options
  FOR INSERT TO authenticated
  WITH CHECK (public.is_institution_admin());

DROP POLICY IF EXISTS "eo_update_admin" ON public.exam_options;
CREATE POLICY "eo_update_admin" ON public.exam_options
  FOR UPDATE TO authenticated
  USING (public.is_institution_admin())
  WITH CHECK (public.is_institution_admin());

DROP POLICY IF EXISTS "eo_delete_admin" ON public.exam_options;
CREATE POLICY "eo_delete_admin" ON public.exam_options
  FOR DELETE TO authenticated
  USING (public.is_institution_admin());

-- ----------------------------------------------------------------------------
-- 4. syllabus_chapters & syllabus_master_catalog
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "Public can read syllabus chapters" ON public.syllabus_chapters;
DROP POLICY IF EXISTS "Public read syllabus chapters" ON public.syllabus_chapters;
DROP POLICY IF EXISTS "Staff manage syllabus chapters" ON public.syllabus_chapters;
DROP POLICY IF EXISTS "anon_select_syllabus" ON public.syllabus_chapters;
DROP POLICY IF EXISTS "anon_insert_syllabus" ON public.syllabus_chapters;
DROP POLICY IF EXISTS "anon_update_syllabus" ON public.syllabus_chapters;
DROP POLICY IF EXISTS "anon_delete_syllabus" ON public.syllabus_chapters;
DROP POLICY IF EXISTS "sc_all_admin" ON public.syllabus_chapters;
DROP POLICY IF EXISTS "sc_select_all" ON public.syllabus_chapters;

DROP POLICY IF EXISTS "syllabus_select_all" ON public.syllabus_chapters;
CREATE POLICY "syllabus_select_all" ON public.syllabus_chapters FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "syllabus_insert_staff" ON public.syllabus_chapters;
CREATE POLICY "syllabus_insert_staff" ON public.syllabus_chapters FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = (select auth.uid())::text
        AND p.role IN ('teacher', 'institution_admin')
    )
  );

DROP POLICY IF EXISTS "syllabus_update_staff" ON public.syllabus_chapters;
CREATE POLICY "syllabus_update_staff" ON public.syllabus_chapters FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = (select auth.uid())::text
        AND p.role IN ('teacher', 'institution_admin')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = (select auth.uid())::text
        AND p.role IN ('teacher', 'institution_admin')
    )
  );

DROP POLICY IF EXISTS "syllabus_delete_staff" ON public.syllabus_chapters;
CREATE POLICY "syllabus_delete_staff" ON public.syllabus_chapters FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = (select auth.uid())::text
        AND p.role IN ('teacher', 'institution_admin')
    )
  );

DROP POLICY IF EXISTS "Public can read master catalog" ON public.syllabus_master_catalog;
DROP POLICY IF EXISTS "Public read syllabus catalog" ON public.syllabus_master_catalog;
DROP POLICY IF EXISTS "Staff manage syllabus catalog" ON public.syllabus_master_catalog;

CREATE POLICY "Public read syllabus catalog"
  ON public.syllabus_master_catalog FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "syllabus_catalog_insert_staff" ON public.syllabus_master_catalog;
CREATE POLICY "syllabus_catalog_insert_staff"
  ON public.syllabus_master_catalog FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = (select auth.uid())::text
        AND p.role IN ('teacher', 'institution_admin')
    )
  );

DROP POLICY IF EXISTS "syllabus_catalog_update_staff" ON public.syllabus_master_catalog;
CREATE POLICY "syllabus_catalog_update_staff"
  ON public.syllabus_master_catalog FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = (select auth.uid())::text
        AND p.role IN ('teacher', 'institution_admin')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = (select auth.uid())::text
        AND p.role IN ('teacher', 'institution_admin')
    )
  );

DROP POLICY IF EXISTS "syllabus_catalog_delete_staff" ON public.syllabus_master_catalog;
CREATE POLICY "syllabus_catalog_delete_staff"
  ON public.syllabus_master_catalog FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = (select auth.uid())::text
        AND p.role IN ('teacher', 'institution_admin')
    )
  );

-- ----------------------------------------------------------------------------
-- 5. student_syllabus_progress & student_syllabus_records
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "Students manage own progress" ON public.student_syllabus_progress;
CREATE POLICY "Students manage own progress"
  ON public.student_syllabus_progress FOR ALL
  TO anon, authenticated
  USING (student_id = (select auth.uid())::text OR (select auth.uid()) IS NULL)
  WITH CHECK (student_id = (select auth.uid())::text OR (select auth.uid()) IS NULL);

DROP POLICY IF EXISTS "Students manage own records" ON public.student_syllabus_records;
DROP POLICY IF EXISTS "ssr_own_modify" ON public.student_syllabus_records;
DROP POLICY IF EXISTS "ssr_own_select" ON public.student_syllabus_records;
DROP POLICY IF EXISTS "ssr_select_parent" ON public.student_syllabus_records;

DROP POLICY IF EXISTS "ssr_select_own" ON public.student_syllabus_records;
CREATE POLICY "ssr_select_own" ON public.student_syllabus_records FOR SELECT
  TO authenticated
  USING (
    student_id = (select auth.uid())::text
    OR EXISTS (
      SELECT 1
        FROM public.profiles parent
        JOIN public.profiles child
          ON child.school_connect_id = ANY (parent.linked_child_ids)
       WHERE parent.id = (select auth.uid())::text
         AND parent.role = 'parent'
         AND parent.linked_child_ids IS NOT NULL
         AND child.id = student_syllabus_records.student_id
    )
  );

DROP POLICY IF EXISTS "ssr_insert_own" ON public.student_syllabus_records;
CREATE POLICY "ssr_insert_own" ON public.student_syllabus_records FOR INSERT
  TO authenticated
  WITH CHECK (student_id = (select auth.uid())::text);

DROP POLICY IF EXISTS "ssr_update_own" ON public.student_syllabus_records;
CREATE POLICY "ssr_update_own" ON public.student_syllabus_records FOR UPDATE
  TO authenticated
  USING (student_id = (select auth.uid())::text)
  WITH CHECK (student_id = (select auth.uid())::text);

DROP POLICY IF EXISTS "ssr_delete_own" ON public.student_syllabus_records;
CREATE POLICY "ssr_delete_own" ON public.student_syllabus_records FOR DELETE
  TO authenticated
  USING (student_id = (select auth.uid())::text);

-- ----------------------------------------------------------------------------
-- 6. tests & test_attempts
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "anon_select_tests" ON public.tests;
DROP POLICY IF EXISTS "anon_insert_tests" ON public.tests;
DROP POLICY IF EXISTS "anon_update_tests" ON public.tests;
DROP POLICY IF EXISTS "anon_delete_tests" ON public.tests;
DROP POLICY IF EXISTS "test_insert_auth" ON public.tests;

DROP POLICY IF EXISTS "test_select_scoped" ON public.tests;
CREATE POLICY "test_select_scoped" ON public.tests FOR SELECT
  TO authenticated
  USING (
    deleted_at IS NULL
    AND (
      is_public = true
      OR author_id = (select auth.uid())::text
      OR (
        institution_id IS NOT NULL
        AND institution_id = (SELECT p.institution_id FROM public.profiles p WHERE p.id = (select auth.uid())::text)
      )
    )
  );

DROP POLICY IF EXISTS "test_insert_own" ON public.tests;
CREATE POLICY "test_insert_own" ON public.tests FOR INSERT
  TO authenticated
  WITH CHECK (author_id IS NULL OR author_id = (select auth.uid())::text);

DROP POLICY IF EXISTS "anon_select_test_attempts" ON public.test_attempts;
DROP POLICY IF EXISTS "anon_insert_test_attempts" ON public.test_attempts;
DROP POLICY IF EXISTS "anon_update_test_attempts" ON public.test_attempts;
DROP POLICY IF EXISTS "anon_delete_test_attempts" ON public.test_attempts;
DROP POLICY IF EXISTS "attempt_select_parent" ON public.test_attempts;
DROP POLICY IF EXISTS "attempt_select_staff" ON public.test_attempts;

DROP POLICY IF EXISTS "attempt_own_select" ON public.test_attempts;
CREATE POLICY "attempt_own_select" ON public.test_attempts FOR SELECT
  TO authenticated
  USING (
    user_id = (select auth.uid())::text
    OR EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = (select auth.uid())::text
        AND p.role = 'parent'
        AND (
          test_attempts.user_school_connect_id = ANY (p.linked_child_ids)
          OR test_attempts.user_id IN (
            SELECT c.id FROM public.profiles c WHERE c.school_connect_id = ANY (p.linked_child_ids)
          )
        )
    )
    OR EXISTS (
      SELECT 1 FROM public.profiles me
      WHERE me.id = (select auth.uid())::text
        AND me.role IN ('teacher', 'institution_admin')
        AND me.institution_id IS NOT NULL
        AND (
          me.institution_id = test_attempts.institution_id
          OR EXISTS (
            SELECT 1 FROM public.profiles stu
            WHERE stu.id = test_attempts.user_id
              AND stu.institution_id = me.institution_id
          )
        )
    )
  );

-- ----------------------------------------------------------------------------
-- 7. Voice / Video Calls — wrap auth.uid() in (select auth.uid())
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "call_member_select" ON public.calls;
CREATE POLICY "call_member_select" ON public.calls FOR SELECT
  TO authenticated
  USING (
    caller_id = (select auth.uid())::text
    OR EXISTS (
      SELECT 1 FROM public.call_participants p
       WHERE p.call_id = calls.id
         AND p.user_id = (select auth.uid())::text
    )
  );

DROP POLICY IF EXISTS "call_insert_as_caller" ON public.calls;
CREATE POLICY "call_insert_as_caller" ON public.calls FOR INSERT
  TO authenticated
  WITH CHECK (caller_id = (select auth.uid())::text);

DROP POLICY IF EXISTS "call_member_update" ON public.calls;
CREATE POLICY "call_member_update" ON public.calls FOR UPDATE
  TO authenticated
  USING (
    caller_id = (select auth.uid())::text
    OR EXISTS (
      SELECT 1 FROM public.call_participants p
       WHERE p.call_id = calls.id
         AND p.user_id = (select auth.uid())::text
    )
  )
  WITH CHECK (
    caller_id = (select auth.uid())::text
    OR EXISTS (
      SELECT 1 FROM public.call_participants p
       WHERE p.call_id = calls.id
         AND p.user_id = (select auth.uid())::text
    )
  );

DROP POLICY IF EXISTS "call_participant_select" ON public.call_participants;
CREATE POLICY "call_participant_select" ON public.call_participants FOR SELECT
  TO authenticated
  USING (
    user_id = (select auth.uid())::text
    OR EXISTS (
      SELECT 1 FROM public.call_participants p
       WHERE p.call_id = call_participants.call_id
         AND p.user_id = (select auth.uid())::text
    )
  );

DROP POLICY IF EXISTS "call_participant_insert" ON public.call_participants;
CREATE POLICY "call_participant_insert" ON public.call_participants FOR INSERT
  TO authenticated
  WITH CHECK (
    user_id = (select auth.uid())::text
    OR EXISTS (
      SELECT 1 FROM public.calls c
       WHERE c.id = call_participants.call_id
         AND c.caller_id = (select auth.uid())::text
    )
  );

DROP POLICY IF EXISTS "call_participant_update_own" ON public.call_participants;
CREATE POLICY "call_participant_update_own" ON public.call_participants FOR UPDATE
  TO authenticated
  USING (user_id = (select auth.uid())::text)
  WITH CHECK (user_id = (select auth.uid())::text);

DROP POLICY IF EXISTS "call_signal_select" ON public.call_signals;
CREATE POLICY "call_signal_select" ON public.call_signals FOR SELECT
  TO authenticated
  USING (
    from_user_id = (select auth.uid())::text
    OR to_user_id = (select auth.uid())::text
    OR (
      to_user_id IS NULL
      AND EXISTS (
        SELECT 1 FROM public.call_participants p
         WHERE p.call_id = call_signals.call_id
           AND p.user_id = (select auth.uid())::text
      )
    )
  );

DROP POLICY IF EXISTS "call_signal_insert" ON public.call_signals;
CREATE POLICY "call_signal_insert" ON public.call_signals FOR INSERT
  TO authenticated
  WITH CHECK (
    from_user_id = (select auth.uid())::text
    AND EXISTS (
      SELECT 1 FROM public.call_participants p
       WHERE p.call_id = call_signals.call_id
         AND p.user_id = (select auth.uid())::text
    )
  );

-- ----------------------------------------------------------------------------
-- 8. preparation_records — wrap auth.uid() in (select auth.uid())
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "preparation_owner" ON public.preparation_records;
CREATE POLICY "preparation_owner" ON public.preparation_records FOR ALL
  TO authenticated
  USING (user_id = (select auth.uid())::text)
  WITH CHECK (user_id = (select auth.uid())::text);

-- ----------------------------------------------------------------------------
-- 9. Book Store (store_orders, store_reviews, store_payouts, store_content)
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "so_select_own" ON public.store_orders;
CREATE POLICY "so_select_own" ON public.store_orders FOR SELECT
  TO authenticated
  USING (buyer_id = (select auth.uid())::text OR seller_id = (select auth.uid())::text);

DROP POLICY IF EXISTS "so_insert_buyer" ON public.store_orders;
CREATE POLICY "so_insert_buyer" ON public.store_orders FOR INSERT
  TO authenticated
  WITH CHECK (
    buyer_id = (select auth.uid())::text
    AND amount_paise >= 0
    AND platform_fee_paise >= 0
    AND seller_earning_paise >= 0
    AND platform_fee_paise + seller_earning_paise = amount_paise
    AND platform_fee_paise = round(amount_paise * sc_platform_fee_pct() / 100.0)
    AND amount_paise = COALESCE(
      (SELECT sc_price_paise(m.price) FROM public.marketplace_items m WHERE m.id = item_id),
      0
    )
    AND seller_id = COALESCE(
      NULLIF((SELECT m.author_id FROM public.marketplace_items m WHERE m.id = item_id), ''),
      NULLIF((SELECT m.seller_id FROM public.marketplace_items m WHERE m.id = item_id), ''),
      'school-connect'
    )
    AND (
      status IN ('pending', 'created')
      OR (status = 'paid' AND amount_paise = 0)
    )
  );

DROP POLICY IF EXISTS "so_update_parties" ON public.store_orders;
DROP POLICY IF EXISTS "so_update_seller" ON public.store_orders;
CREATE POLICY "so_update_seller" ON public.store_orders FOR UPDATE
  TO authenticated
  USING (seller_id = (select auth.uid())::text)
  WITH CHECK (seller_id = (select auth.uid())::text);

DROP POLICY IF EXISTS "sr_insert_own" ON public.store_reviews;
CREATE POLICY "sr_insert_own" ON public.store_reviews FOR INSERT
  TO authenticated
  WITH CHECK (
    user_id = (select auth.uid())::text
    AND EXISTS (
      SELECT 1 FROM public.store_orders o
      WHERE o.item_id = store_reviews.item_id
        AND o.buyer_id = (select auth.uid())::text
        AND o.status = 'paid'
    )
  );

DROP POLICY IF EXISTS "sp_select_own" ON public.store_payouts;
CREATE POLICY "sp_select_own" ON public.store_payouts FOR SELECT
  TO authenticated
  USING (seller_id = (select auth.uid())::text);

DROP POLICY IF EXISTS "sp_insert_own" ON public.store_payouts;
CREATE POLICY "sp_insert_own" ON public.store_payouts FOR INSERT
  TO authenticated
  WITH CHECK (
    seller_id = (select auth.uid())::text
    AND status = 'pending'
    AND amount_paise > 0
    AND amount_paise <= GREATEST(
      COALESCE(
        (SELECT SUM(o.seller_earning_paise) FROM public.store_orders o
          WHERE o.seller_id = (select auth.uid())::text AND o.status = 'paid'),
        0
      )
      - COALESCE(
        (SELECT SUM(p.amount_paise) FROM public.store_payouts p
          WHERE p.seller_id = (select auth.uid())::text),
        0
      ),
      0
    )
  );

DROP POLICY IF EXISTS "sc_select_entitled" ON public.store_content;
CREATE POLICY "sc_select_entitled" ON public.store_content FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.store_orders o
      WHERE o.item_id = store_content.item_id
        AND o.buyer_id = (select auth.uid())::text
        AND o.status = 'paid'
    )
    OR EXISTS (
      SELECT 1 FROM public.marketplace_items m
      WHERE m.id = store_content.item_id
        AND (m.author_id = (select auth.uid())::text OR m.seller_id = (select auth.uid())::text)
    )
    OR EXISTS (
      SELECT 1 FROM public.marketplace_items m
      WHERE m.id = store_content.item_id
        AND m.audience = 'school'
        AND m.school_id IS NOT NULL
        AND m.school_id = (SELECT p.institution_id FROM public.profiles p WHERE p.id = (select auth.uid())::text)
    )
  );

DROP POLICY IF EXISTS "sc_insert_author" ON public.store_content;
CREATE POLICY "sc_insert_author" ON public.store_content FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.marketplace_items m
      WHERE m.id = store_content.item_id
        AND (m.author_id = (select auth.uid())::text OR m.seller_id = (select auth.uid())::text)
    )
  );

DROP POLICY IF EXISTS "sc_update_author" ON public.store_content;
CREATE POLICY "sc_update_author" ON public.store_content FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.marketplace_items m
      WHERE m.id = store_content.item_id
        AND (m.author_id = (select auth.uid())::text OR m.seller_id = (select auth.uid())::text)
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.marketplace_items m
      WHERE m.id = store_content.item_id
        AND (m.author_id = (select auth.uid())::text OR m.seller_id = (select auth.uid())::text)
    )
  );

DROP POLICY IF EXISTS "sc_delete_author" ON public.store_content;
CREATE POLICY "sc_delete_author" ON public.store_content FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.marketplace_items m
      WHERE m.id = store_content.item_id
        AND (m.author_id = (select auth.uid())::text OR m.seller_id = (select auth.uid())::text)
    )
  );

NOTIFY pgrst, 'reload schema';
