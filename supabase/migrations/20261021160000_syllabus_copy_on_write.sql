-- ============================================================================
-- 20261021160000 — a school's syllabus copy remembers where it came from
--
-- Copy-on-write needs one extra column: when a school edits a platform chapter,
-- the new row is owned by the school (`institution_id`) and points back at the
-- default it was copied from. Without that pointer a school cannot tell "my
-- version of Ray Optics" from "a chapter I invented", and a later sync cannot
-- offer to pull in an updated default.
--
-- SAFE TO RUN ANYTIME.
-- ============================================================================

ALTER TABLE syllabus_chapters ADD COLUMN IF NOT EXISTS source_chapter_id text;

COMMENT ON COLUMN syllabus_chapters.source_chapter_id IS
  'Set on an institution-owned copy: the platform chapter it was created from. NULL for an original.';

CREATE INDEX IF NOT EXISTS syllabus_chapters_source_idx
  ON syllabus_chapters (source_chapter_id) WHERE source_chapter_id IS NOT NULL;

-- A school must not end up with two copies of the same default chapter: the
-- edit screen would then have to guess which one is "the" copy.
CREATE UNIQUE INDEX IF NOT EXISTS syllabus_chapters_one_copy_per_school
  ON syllabus_chapters (institution_id, source_chapter_id)
  WHERE institution_id IS NOT NULL AND source_chapter_id IS NOT NULL;

NOTIFY pgrst, 'reload schema';
