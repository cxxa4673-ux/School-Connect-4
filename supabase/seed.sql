-- ============================================================================
-- School-Connect — DEMO SEED (idempotent)
-- ============================================================================
-- Ye file repo me rehti hai, isliye demo data bhi version-controlled hai:
--
--     git push → Render build → npm run seed:demo → Postgres me demo data
--
-- Chalane ka tareeka:
--     SEED_DEMO_DATA=true DATABASE_URL='postgres://...' npm run seed:demo
--
-- ⚠️  POLICY: ye seed kabhi PRODUCTION Supabase project me nahi chalna chahiye.
--     scripts/db-apply.mjs khud rok deta hai agar DATABASE_URL ka host
--     SUPABASE_URL wala hi ho (jab tak SEED_ALLOW_PROD=1 na ho). Alag demo
--     project banao — Supabase free tier me 2 projects milte hain.
--
-- IDEMPOTENT: har statement ON CONFLICT ... DO UPDATE use karta hai, isliye
-- kitni bhi baar chala do — duplicate nahi banenge, data bas refresh hoga.
-- Render pe build me `--force` ke saath chalta hai (har deploy pe demo reset).
--
-- SCOPE: abhi ye minimal hai (1 institute + 7 profiles + 2 tests). Aage
-- attendance / fees / assignments / question-papers ke sections neeche
-- maujood hain — bas uncomment karo ya batao to main bhar dunga.
-- ============================================================================

BEGIN;

-- ────────────────────────────────────────────────────────────────────────────
-- 1. DEMO INSTITUTE
-- ────────────────────────────────────────────────────────────────────────────
INSERT INTO institution_profile (
  id, name, type, school_connect_id, city,
  contact_email, contact_phone,
  total_students, total_teachers, established_year,
  batches, teachers
) VALUES (
  'demo-institute-1',
  'Demo Public School',
  'School',
  'SC-INS-1001',
  'Kolkata',
  'demo@schoolconnect.test',
  '+91-90000-00000',
  3,
  2,
  2010,
  '["Class 11-A", "Class 12-A"]'::jsonb,
  ARRAY['demo-teacher-1', 'demo-teacher-2']
)
ON CONFLICT (id) DO UPDATE SET
  name             = EXCLUDED.name,
  type             = EXCLUDED.type,
  school_connect_id = EXCLUDED.school_connect_id,
  city             = EXCLUDED.city,
  contact_email    = EXCLUDED.contact_email,
  contact_phone    = EXCLUDED.contact_phone,
  total_students   = EXCLUDED.total_students,
  total_teachers   = EXCLUDED.total_teachers,
  established_year = EXCLUDED.established_year,
  batches          = EXCLUDED.batches,
  teachers         = EXCLUDED.teachers;

-- ────────────────────────────────────────────────────────────────────────────
-- 2. DEMO PROFILES
--    school_connect_id format: SC-(STU|PAR|TCH|INS)-{4|6|8 digits}  [CHECK]
--    Har id unique hona chahiye — UNIQUE constraint hai.
--    NOTE: ye rows sirf directory/dashboard ke liye hain. Inse LOGIN nahi hota,
--          kyunki login ke liye auth.users me entry chahiye (section 5 dekho).
-- ────────────────────────────────────────────────────────────────────────────
INSERT INTO profiles (
  id, name, email, role, account_type, school_connect_id,
  target_exam, standard_class, institution_id, institution_name,
  city, phone, bio, qualifications
) VALUES
  -- Institute owner / admin
  ('demo-admin-1',    'Ritu Sen',        'admin@schoolconnect.test',    'admin',    'institution', 'SC-INS-1002',
   NULL,        NULL,         'demo-institute-1', 'Demo Public School',
   'Kolkata', '+91-90000-00001', 'Demo institute owner.', 'M.Ed, 15 years in school administration'),

  -- Teachers
  ('demo-teacher-1',  'Amitava Roy',     'teacher1@schoolconnect.test', 'teacher',  'institution', 'SC-TCH-1001',
   'JEE Main',  'Class 12',   'demo-institute-1', 'Demo Public School',
   'Kolkata', '+91-90000-00002', 'Physics faculty.', 'M.Sc Physics, B.Ed'),
  ('demo-teacher-2',  'Sneha Ghosh',     'teacher2@schoolconnect.test', 'teacher',  'institution', 'SC-TCH-1002',
   'NEET',      'Class 11',   'demo-institute-1', 'Demo Public School',
   'Kolkata', '+91-90000-00003', 'Chemistry faculty.', 'M.Sc Chemistry, B.Ed'),

  -- Students
  ('demo-student-1',  'Aarav Sharma',    'student1@schoolconnect.test', 'student',  'institution', 'SC-STU-1001',
   'JEE Main',  'Class 12',   'demo-institute-1', 'Demo Public School',
   'Kolkata', '+91-90000-00004', 'JEE aspirant.', NULL),
  ('demo-student-2',  'Ishita Das',      'student2@schoolconnect.test', 'student',  'institution', 'SC-STU-1002',
   'NEET',      'Class 12',   'demo-institute-1', 'Demo Public School',
   'Kolkata', '+91-90000-00005', 'NEET aspirant.', NULL),
  ('demo-student-3',  'Rohan Mitra',     'student3@schoolconnect.test', 'student',  'institution', 'SC-STU-1003',
   'JEE Main',  'Class 11',   'demo-institute-1', 'Demo Public School',
   'Kolkata', '+91-90000-00006', 'JEE aspirant.', NULL),

  -- Parent (linked to student-1)
  ('demo-parent-1',   'Meera Sharma',    'parent1@schoolconnect.test',  'parent',   'institution', 'SC-PAR-1001',
   NULL,        NULL,         'demo-institute-1', 'Demo Public School',
   'Kolkata', '+91-90000-00007', 'Parent of Aarav Sharma.', NULL)
ON CONFLICT (id) DO UPDATE SET
  name              = EXCLUDED.name,
  email             = EXCLUDED.email,
  role              = EXCLUDED.role,
  account_type      = EXCLUDED.account_type,
  school_connect_id = EXCLUDED.school_connect_id,
  target_exam       = EXCLUDED.target_exam,
  standard_class    = EXCLUDED.standard_class,
  institution_id    = EXCLUDED.institution_id,
  institution_name  = EXCLUDED.institution_name,
  city              = EXCLUDED.city,
  phone             = EXCLUDED.phone,
  bio               = EXCLUDED.bio,
  qualifications    = EXCLUDED.qualifications;

-- Parent ↔ child link (app isi se parent dashboard bharta hai).
UPDATE profiles
   SET linked_child_ids = ARRAY['demo-student-1']
 WHERE id = 'demo-parent-1';

-- ────────────────────────────────────────────────────────────────────────────
-- 3. DEMO TESTS
--    Sirf base columns (har migration level pe maujood) — isliye purane DB pe
--    bhi "column does not exist" nahi aayega.
-- ────────────────────────────────────────────────────────────────────────────
INSERT INTO tests (
  id, title, duration_minutes, total_marks, target_exam,
  test_type, subject, chapter, year, instructions, author_name, difficulty
) VALUES
  ('demo-test-physics-1',
   'Demo — Physics: Mechanics Booster',
   60, 120, 'JEE Main',
   'Chapter Test', 'Physics', 'Laws of Motion', 2026,
   ARRAY['Demo test — seeded from supabase/seed.sql.',
         'Attempt all 30 questions. +4 correct, -1 wrong.'],
   'Amitava Roy', 'Moderate'),
  ('demo-test-chemistry-1',
   'Demo — Chemistry: Organic Quick Check',
   45, 90, 'NEET',
   'Chapter Test', 'Chemistry', 'Alcohols, Phenols and Ethers', 2026,
   ARRAY['Demo test — seeded from supabase/seed.sql.',
         'Attempt all 20 questions. +4 correct, -1 wrong.'],
   'Sneha Ghosh', 'Easy')
ON CONFLICT (id) DO UPDATE SET
  title            = EXCLUDED.title,
  duration_minutes = EXCLUDED.duration_minutes,
  total_marks      = EXCLUDED.total_marks,
  target_exam      = EXCLUDED.target_exam,
  test_type        = EXCLUDED.test_type,
  subject          = EXCLUDED.subject,
  chapter          = EXCLUDED.chapter,
  year             = EXCLUDED.year,
  instructions     = EXCLUDED.instructions,
  author_name      = EXCLUDED.author_name,
  difficulty       = EXCLUDED.difficulty;

-- ============================================================================
-- 4. AAGE KE SECTIONS (abhi commented — batao to main bhar dunga)
-- ============================================================================
-- Neeche wale tables bhi isi tarah seed ho sakte hain. Har ek ke liye pehle
-- schema confirm kar lena (column names migrations me check karo):
--
--   • teacher_attendance     — student attendance records
--   • teacher_assignments    — homework / assignment
--   • teacher_assignment_marks
--   • store_orders           — demo commerce orders
--   • marketplace_items      — store listings
--   • syllabus_chapters / syllabus_master_catalog
--   • preparation_records    — student prep tracking
--   • forum_threads          — demo discussion posts
--
-- QUESTION PAPERS (JEE Main / NEET PYQ) ke liye ALAG file pehle se hai:
--   data/question-banks/supabase/seed_question_banks.sql
-- Use bhi isi runner se chalao:
--   node scripts/db-apply.mjs data/question-banks/supabase/seed_question_banks.sql
-- (wo file khud ON CONFLICT DO UPDATE use karti hai, re-runnable hai)
-- ============================================================================

-- ============================================================================
-- 5. DEMO LOGIN ACCOUNTS (optional — sirf tab jab demo me login dikhana ho)
-- ============================================================================
-- Upar ke profiles se sirf dashboard dikhta hai, login nahi hota. Asli login
-- chahiye to auth.users me user banana padta hai. Supabase me ye SQL editor /
-- service role se chalta hai (extensions.crypt use karta hai):
--
-- INSERT INTO auth.users (
--   instance_id, id, aud, role, email, encrypted_password,
--   email_confirmed_at, created_at, updated_at, raw_app_meta_data, raw_user_meta_data
-- ) VALUES (
--   '00000000-0000-0000-0000-000000000000',
--   'demo-student-1',                      -- profiles.id se match hona chahiye
--   'authenticated', 'authenticated',
--   'student1@schoolconnect.test',
--   extensions.crypt('Demo@1234', extensions.gen_salt('bf')),
--   now(), now(), now(),
--   '{"provider":"email","providers":["email"]}'::jsonb,
--   '{"name":"Aarav Sharma","role":"student"}'::jsonb
-- ) ON CONFLICT (id) DO NOTHING;
--
-- ⚠️  auth.users me likhna sensitive hai. Demo project ke alawa kabhi mat chalana.
--     Password 'Demo@1234' sirf demo ke liye hai — production me kabhi nahi.
-- ============================================================================

COMMIT;
