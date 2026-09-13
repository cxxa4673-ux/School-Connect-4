-- ============================================================================
-- 027 — Let linked parents READ their child's syllabus mirror rows
--
-- WHY THIS FILE EXISTS
-- --------------------
-- Migration 016 (H5) gave parents SELECT on their linked children's
-- `test_attempts` (`attempt_select_parent`), but `student_syllabus_records`
-- stayed owner-only (`ssr_select_own`). So in Supabase mode a parent's
-- "Live Syllabus" query ALWAYS came back empty — and the UI papered over it
-- by rendering the parent's OWN curriculum copy under the child's name.
--
-- This mirrors the attempt policy for syllabus rows: a signed-in parent whose
-- `linked_child_ids` contains the student's School-Connect ID (or resolves to
-- the student's profile id) may SELECT that student's syllabus record.
-- Writes stay owner-only — a parent can never edit a child's tracker.
--
-- SAFE TO RUN ANYTIME: additive-only (one SELECT policy), idempotent
-- (DROP IF EXISTS before CREATE), narrows nothing.
-- ============================================================================

DROP POLICY IF EXISTS "ssr_select_parent" ON student_syllabus_records;
CREATE POLICY "ssr_select_parent" ON student_syllabus_records FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles p
      WHERE p.id = (select auth.uid())::text
        AND p.role = 'parent'
        AND (
          student_syllabus_records.school_connect_id = ANY (p.linked_child_ids)
          OR student_syllabus_records.student_id IN (
            SELECT c.id FROM profiles c WHERE c.school_connect_id = ANY (p.linked_child_ids)
          )
        )
    )
  );
