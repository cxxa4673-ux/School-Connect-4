-- Optional attempt status is distinct from the existing target exam year.
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS attempt_status text;
