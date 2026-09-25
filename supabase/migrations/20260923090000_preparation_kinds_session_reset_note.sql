-- PYQ chapter flow (ExamGoal-parity): practice-session resume, progress
-- resets and per-question notes persist as preparation_records rows.
--
-- Ye migration 20260922120000_remove_preparation_stages ke BAAD chalti hai,
-- isliye uska natija isme shaamil hai: 'stages' (four-stage tracker) retire hi
-- rehta hai, 'weakpack' bana rehta hai, aur teen naye kind jude jaate hain.
ALTER TABLE public.preparation_records
  DROP CONSTRAINT IF EXISTS preparation_records_kind_check;
ALTER TABLE public.preparation_records
  ADD CONSTRAINT preparation_records_kind_check
  CHECK (kind IN ('practice','collection','template','reading','goal','weakpack','session','reset','note'));
NOTIFY pgrst, 'reload schema';
