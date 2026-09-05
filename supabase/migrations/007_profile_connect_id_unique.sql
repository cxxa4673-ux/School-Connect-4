/*
# School-Connect: Enforce UNIQUE `school_connect_id` on profiles (issue #19)

## Why
`profiles.school_connect_id` is the identifier used for parent↔child linking
(`sendChildLinkRequest`). It is generated from a 4-digit random suffix, so it had
a high collision risk (~50% by ~112 users — birthday paradox). A collision could
let a parent link to the WRONG child and read their private data.

This migration adds a UNIQUE constraint on `school_connect_id` so the database
rejects duplicates (the app also now regenerates + retries on signup, using a
6-digit suffix). The DB constraint is the hard backstop.

## Safety
The constraint is added with a guard: if any existing row already has a duplicate
or NULL school_connect_id, a NOTICE is raised and the constraint is SKIPPED so the
migration never fails on legacy data. Fix the duplicates (they are safe to resolve
by appending a suffix) then re-run, or apply on a fresh project where it always
succeeds.
*/

DO $$
BEGIN
  -- Idempotency: skip when the constraint was already applied on a previous run.
  IF EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'unique_school_connect_id' AND conrelid = 'public.profiles'::regclass
  ) THEN
    RAISE NOTICE 'SKIP UNIQUE(school_connect_id): constraint already exists.';
    RETURN;
  END IF;

  -- Check for duplicate school_connect_id values (excluding empty).
  IF EXISTS (
    SELECT 1 FROM profiles
    WHERE school_connect_id IS NOT NULL AND school_connect_id <> ''
    GROUP BY school_connect_id
    HAVING COUNT(*) > 1
  ) THEN
    RAISE NOTICE 'SKIP UNIQUE(school_connect_id): duplicate values exist. Resolve them, then re-run.';
  ELSIF EXISTS (
    SELECT 1 FROM profiles
    WHERE school_connect_id IS NULL OR school_connect_id = ''
  ) THEN
    RAISE NOTICE 'SKIP UNIQUE(school_connect_id): some rows have NULL/empty school_connect_id. Backfill, then re-run.';
  ELSE
    ALTER TABLE profiles
      ADD CONSTRAINT unique_school_connect_id UNIQUE (school_connect_id);
  END IF;
END $$;
