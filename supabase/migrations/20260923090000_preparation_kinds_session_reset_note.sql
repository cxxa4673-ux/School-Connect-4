-- PYQ chapter flow (ExamGoal-parity): practice-session resume, progress
-- resets and per-question notes persist as preparation_records rows.
-- The original CHECK listed six kinds; extend it with three more.
ALTER TABLE public.preparation_records
  DROP CONSTRAINT IF EXISTS preparation_records_kind_check;
ALTER TABLE public.preparation_records
  ADD CONSTRAINT preparation_records_kind_check
  CHECK (kind IN ('practice','stages','collection','template','reading','goal','session','reset','note'));
