-- Teacher assignments — the template's Type and Set on fields.
--
-- WHY
-- ---
-- The Assignments screen follows the reference markup: a class chip, a task
-- TYPE (Homework / Practical / Test / Quiz / Essay), and two dates — "Set on"
-- and "Due". The first version of the table only carried `due_date` and a free
-- `subject`, so the browser sent the type and the set date and the API dropped
-- them: a practical set last Tuesday came back as "Homework", set today.
--
-- Nothing here is backfilled with invented data: existing rows default to
-- Homework (the template's own first option) and get their set day from the
-- row's creation timestamp, which is the only truthful date we hold for them.

ALTER TABLE public.teacher_assignments
  ADD COLUMN IF NOT EXISTS type text NOT NULL DEFAULT 'Homework';

ALTER TABLE public.teacher_assignments
  ADD COLUMN IF NOT EXISTS set_on date;

-- Existing rows: the day the assignment was created is the day it was set.
-- If a legacy row was somehow due before it was created, the due day becomes
-- the set day, so the due-after-set constraint below cannot abort the run.
UPDATE public.teacher_assignments
   SET set_on = LEAST(
         (created_at AT TIME ZONE 'UTC')::date,
         COALESCE(due_date, (created_at AT TIME ZONE 'UTC')::date)
       )
 WHERE set_on IS NULL;

ALTER TABLE public.teacher_assignments
  ALTER COLUMN set_on SET DEFAULT (now() AT TIME ZONE 'UTC')::date;

ALTER TABLE public.teacher_assignments
  ALTER COLUMN set_on SET NOT NULL;

-- The five types the template offers, and nothing else.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'teacher_assignments_type_valid'
  ) THEN
    ALTER TABLE public.teacher_assignments
      ADD CONSTRAINT teacher_assignments_type_valid
      CHECK (type IN ('Homework', 'Practical', 'Test', 'Quiz', 'Essay'));
  END IF;
END $$;

-- A task cannot be due before it was set.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'teacher_assignments_due_after_set'
  ) THEN
    ALTER TABLE public.teacher_assignments
      ADD CONSTRAINT teacher_assignments_due_after_set
      CHECK (due_date IS NULL OR due_date >= set_on);
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_teacher_assignments_type
  ON public.teacher_assignments (teacher_id, type);

NOTIFY pgrst, 'reload schema';
