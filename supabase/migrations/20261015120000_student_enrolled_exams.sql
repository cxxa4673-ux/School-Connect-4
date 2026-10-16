-- ---------------------------------------------------------------------------
-- Prep track: `profiles.enrolled_exams` (mirrors src/lib/trackRules.ts).
--
-- One field did two jobs until now: `target_exam` was BOTH "the exam I am
-- studying for" and "the exam the whole app is scoped to". That forced every
-- student into an exam (a Class 12 school-only student was parked on the
-- sign-up default "JEE Main"), and a second exam could never be kept: the
-- navbar switcher wrote the profile back, so NEET replaced JEE instead of
-- joining it.
--
-- `standard_class` stays the SCHOOL track — every student has it, always.
-- `enrolled_exams` is the optional, plural PREP track:
--
--   * NULL        -> not migrated yet. The app falls back to `target_exam`
--                    (exactly the old behaviour), so no existing account loses
--                    PYQ on the first load after this shipped.
--   * '{}'        -> SCHOOL ONLY. The student studies their own class / board
--                    syllabus: PYQ Explorer, exam switcher and prep tiles stay
--                    hidden, because they never chose an exam.
--   * {JEE Main}  -> that exam's PYQ + mocks. A school-linked student keeps
--                    their school screens too (`institution_id`), and the
--                    switcher re-scopes the view without throwing the rest of
--                    the list away.
--
-- Deliberately NULLABLE with no default: "empty list" and "never set" are two
-- different states and the app must be able to tell them apart.

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS enrolled_exams text[];

NOTIFY pgrst, 'reload schema';
