-- Retire the Four-stage preparation tracker. Its UI, record kind and data are
-- gone; the table stays for the other preparation features (practice, goals,
-- collections, templates, reading progress, weak-topic packs).
-- Delete first (old CHECK still allows 'stages'), then tighten the kind list.
-- The final list keeps 'weakpack' from 20260921090000 and drops only 'stages'.
DELETE FROM public.preparation_records WHERE kind = 'stages';
ALTER TABLE public.preparation_records
  DROP CONSTRAINT IF EXISTS preparation_records_kind_check;
ALTER TABLE public.preparation_records
  ADD CONSTRAINT preparation_records_kind_check
  CHECK (kind IN ('practice','collection','template','reading','goal','weakpack'));
NOTIFY pgrst, 'reload schema';
