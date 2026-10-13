-- Keep existing 4-digit IDs (and the older 6-digit signup variant) usable.
-- New profiles use 8 digits. No existing IDs are rewritten: they may already
-- appear in parent links, chat memberships and institution join requests.
-- NOT VALID avoids rejecting historical rows with other formats at migration
-- time, while every new/updated profile must use an accepted format.
ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_school_connect_id_format;
ALTER TABLE public.profiles ADD CONSTRAINT profiles_school_connect_id_format
  CHECK (
    school_connect_id IS NULL OR school_connect_id = '' OR
    school_connect_id ~ '^SC-(STU|PAR|TCH|INS)-([0-9]{4}|[0-9]{6}|[0-9]{8})$'
  ) NOT VALID;

-- Migration 007 skipped UNIQUE on projects that already had duplicate/blank
-- codes. Without a DB constraint a retry cannot protect links from collision.
-- NULL codes are permitted by UNIQUE; duplicates (including blank) must be resolved by an
-- operator, NOT silently reassigned (existing links might point to either row).
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.profiles'::regclass
      AND conname = 'unique_school_connect_id'
  ) THEN
    IF EXISTS (
      SELECT 1 FROM public.profiles
      WHERE school_connect_id IS NOT NULL
      GROUP BY school_connect_id HAVING count(*) > 1
    ) THEN
      RAISE EXCEPTION 'Duplicate School-Connect IDs: resolve links and duplicates before applying this migration';
    END IF;
    ALTER TABLE public.profiles ADD CONSTRAINT unique_school_connect_id UNIQUE (school_connect_id);
  END IF;
END $$;

NOTIFY pgrst, 'reload schema';
