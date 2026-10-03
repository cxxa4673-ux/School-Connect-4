-- ============================================================================
-- Close the schema drift the Dynamic Exam Studio release (#133) left behind.
--
-- WHY
-- ---
-- `npm run check:schema` reports four columns the frontend writes but no
-- migration ever created:
--
--   syllabus_chapters.exams              (SyllabusChapter.exams — the multi-exam
--                                         list that replaced single target_exam)
--   exam_options.subjects                (ExamDefinition.subjects)
--   exam_options.marking_scheme          (ExamDefinition.markingScheme)
--   exam_options.duration_minutes        (ExamDefinition.durationMinutes)
--
-- Until now this drift was invisible on `syllabus_chapters` because NOTHING
-- wrote that table: AppContext only ever deleted rows, so every curriculum
-- chapter a teacher added lived in that one browser's localStorage. Now that
-- chapter authoring actually publishes, PostgREST would reject the whole
-- upsert with "column exams does not exist" — so the column has to exist.
--
-- SAFE TO RUN ANYTIME: ADD COLUMN IF NOT EXISTS only. No data is read,
-- rewritten or dropped, and every column is nullable / defaulted, so existing
-- rows and older clients keep working unchanged.
-- ============================================================================

-- Multi-exam tagging for a curriculum chapter (one chapter can serve JEE Main
-- and NEET UG at once). `target_exam` stays for older rows and clients.
ALTER TABLE public.syllabus_chapters
  ADD COLUMN IF NOT EXISTS exams JSONB NOT NULL DEFAULT '[]'::jsonb;

-- Exam Studio: an exam option carries its own paper shape.
ALTER TABLE public.exam_options
  ADD COLUMN IF NOT EXISTS subjects JSONB NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE public.exam_options
  ADD COLUMN IF NOT EXISTS marking_scheme JSONB;
ALTER TABLE public.exam_options
  ADD COLUMN IF NOT EXISTS duration_minutes INTEGER;

-- The same release's `target_exam` / `expected_questions` and the exam-option
-- `category` / `is_active` columns exist in migration 046 but were never
-- folded into the fresh-project setup script, so a NEW project is missing
-- them. Idempotent adds keep old and new projects on one shape.
ALTER TABLE public.syllabus_chapters
  ADD COLUMN IF NOT EXISTS target_exam TEXT DEFAULT 'JEE Main';
ALTER TABLE public.syllabus_chapters
  ADD COLUMN IF NOT EXISTS expected_questions INTEGER DEFAULT 1;
ALTER TABLE public.exam_options
  ADD COLUMN IF NOT EXISTS category TEXT;
ALTER TABLE public.exam_options
  ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT true;

NOTIFY pgrst, 'reload schema';
