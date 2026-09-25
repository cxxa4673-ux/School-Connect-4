-- Weak-topic AI pack: one owner-scoped preparation record per account
-- (id `<uid>:weakpack:latest`) holding the pack the student built from their
-- own mistakes — flashcard deck names, mind-map ids, revision notes, the 7-day
-- plan and the booster question ids. Flashcards and mind maps themselves live
-- in their own tables; this row is the index that ties them together.
--
-- Idempotent: only widens the `kind` CHECK. Existing rows/policies untouched.
ALTER TABLE public.preparation_records DROP CONSTRAINT IF EXISTS preparation_records_kind_check;
ALTER TABLE public.preparation_records
  ADD CONSTRAINT preparation_records_kind_check
  CHECK (kind IN ('practice','stages','collection','template','reading','goal','weakpack'));
NOTIFY pgrst, 'reload schema';
