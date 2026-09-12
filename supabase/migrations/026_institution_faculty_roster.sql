-- 026: real faculty roster for institutions.
--
-- (Numbered 026 because 024 and 025 were taken by the backfill and voice-call
-- migrations that landed on main while this branch was open.)
--
-- `institution_profile.teachers` only ever held bare IDs, so an admin who
-- onboarded a teacher by School-Connect ID saw an empty Faculty tab (the name,
-- subject and avatar were never stored). This mirrors `enrolled_students`
-- (migration 015) for staff.
--
-- Idempotent: safe to re-run.

ALTER TABLE institution_profile
  ADD COLUMN IF NOT EXISTS enrolled_teachers jsonb DEFAULT '[]';

COMMENT ON COLUMN institution_profile.enrolled_teachers IS
  'Verified faculty roster rows written by the admin "Add Faculty" flow: [{teacherId, teacherName, subject, qualifications, experience, avatar, addedAt}].';

-- Keep RLS identical to enrolled_students: only the owning institution (or a
-- privileged service role) may read/write the row, which the existing
-- institution_profile policies already enforce at row level.
