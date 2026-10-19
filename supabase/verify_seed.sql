-- ============================================================================
-- verify_seed.sql — demo data gaya ya nahi, 5 second me check karo
-- ============================================================================
-- Supabase Dashboard → SQL Editor → New query → yahan paste → Run.
-- Sirf PADHNE wala script hai — kuch bhi change nahi karta.
--
-- Umeed: institution_profile = 1, profiles = 7, tests = 2
-- ============================================================================

-- ── 1. Count (sabse pehle yahi dekho) ──────────────────────────────────────
SELECT 'institution_profile' AS table_name, count(*) AS rows, 1 AS expected
  FROM institution_profile
 WHERE id = 'demo-institute-1'
UNION ALL
SELECT 'profiles', count(*), 7
  FROM profiles
 WHERE id LIKE 'demo-%'
UNION ALL
SELECT 'tests', count(*), 2
  FROM tests
 WHERE id LIKE 'demo-%';

-- ── 2. Demo logon ki list ──────────────────────────────────────────────────
SELECT id,
       name,
       role,
       school_connect_id,
       institution_name,
       standard_class,
       target_exam
  FROM profiles
 WHERE id LIKE 'demo-%'
 ORDER BY role, name;

-- ── 3. Demo institute ──────────────────────────────────────────────────────
SELECT id, name, type, city, total_students, total_teachers, batches, teachers
  FROM institution_profile
 WHERE id = 'demo-institute-1';

-- ── 4. Demo tests ──────────────────────────────────────────────────────────
SELECT id, title, target_exam, subject, chapter, duration_minutes, total_marks, difficulty
  FROM tests
 WHERE id LIKE 'demo-%'
 ORDER BY id;

-- ── 5. Parent ↔ child link sahi hai? ───────────────────────────────────────
SELECT p.id AS parent_id, p.name AS parent_name, p.linked_child_ids
  FROM profiles p
 WHERE p.id = 'demo-parent-1';

-- ============================================================================
-- Agar count 0 aaye:
--   1. supabase/seed.sql paste karke Run kiya tha? (BEGIN...COMMIT sahi se
--      select hua ho — aksar log aadha file copy karte hain)
--   2. "Success. No rows returned" dikhna chahiye. Error aaya to poora
--      message padho — zyadatar "column does not exist" hota hai, matlab
--      schema purana hai (supabase/setup/dashboard_setup.sql chalao).
--   3. Galat project me chalaya to sahi project select karo (upar left me
--      project name dikhta hai).
--
-- Demo data HATANA hai to:
--   DELETE FROM tests              WHERE id LIKE 'demo-%';
--   DELETE FROM profiles           WHERE id LIKE 'demo-%';
--   DELETE FROM institution_profile WHERE id = 'demo-institute-1';
-- ============================================================================
