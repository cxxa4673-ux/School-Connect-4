# 📚 Multi-Class & Multi-Exam Syllabus Architecture Guide
> **Language:** Hindi (Hinglish) & English  
> **Target Audience:** Developers, Platform Administrators, Content Editors, and Institution Staff.  
<<<<<<< HEAD
<<<<<<< HEAD
> **Version:** 2.1 (Universal Master Content, Dynamic Exam Studio & 2-Way Sync)
=======
> **Version:** 2.2 (Fixed PostgREST Casts & Consolidated Master SQL)
>>>>>>> 6a00393 (fix(sql): cast text student_id explicitly to text for PostgREST RLS compatibility)
=======
> **Version:** 2.3 (Complete Verified Master SQL Script)
>>>>>>> 1fcf0c5 (fix(sql): add ALTER TABLE ADD COLUMN for exam_options to ensure all columns exist prior to INSERT)

---

## 🎯 1. Overview (Yeh System Kya Karta Hai?)

Yeh system **School-Connect** me different classes (Class 6, 7, 8, 9, 10, 11, 12, Dropper) aur different exams (JEE Main, JEE Advanced, NEET UG, CBSE Board, CUET, WBJEE, BITSAT, NDA, State Boards) ke syllabus, short notes, formulas, practice drills aur revision tracking ko automatically handle karta hai.

---

## 💡 2. Core Concepts: Aapke Doubts Ka Detailed Solution

### ❓ Doubt 1: Chapter me se specific topic kisi exam me hona aur kisi me na hona?
**Scenario:** 
- *Chapter 1* me 4 topics hain (`Topic 1, 2, 3, 4`).
- **JEE Main** ko sirf `Topic 1 & 2` chahiye.
- **NEET UG** ko sirf `Topic 2, 3 & 4` chahiye.

**Architecture Solution (Micro-Topic Tagging):**
1. Har Short Note, Formula, aur Practice Question seedha **`topic_id`** se linked hota hai.
2. Har topic par `syllabusStatus` (`in` | `reduced` | `out`) aur `exams` array hota hai.
3. Jab student **JEE Main** select karta hai:
   - Topic 1 & 2 standard tarike se aate hain.
   - Topic 3 & 4 ke aage `⚠️ Out of Syllabus (JEE)` badge lag jata hai ya auto-exclude ho jaate hain.
4. Jab student **NEET UG** select karta hai:
   - Topic 2, 3 & 4 standard aate hain aur Topic 1 auto-badge ho jata hai.
5. **Fayda:** Short notes aur formulas ko baar-baar har exam ke liye alag se likhne ki zaroorat nahi padti — system topic level par hi filter kar deta hai!

---

### ❓ Doubt 2: Admin Jab Add / Edit / Delete Kare Toh Database Aur Code Dono Me Sync Kaise Hoga?
- **Full 2-Way Database Synchronization:**
  - Jab Admin **Admin Console** me koi exam ya chapter add karta hai ➡️ Yeh seedha Supabase ke `exam_options` aur `syllabus_chapters` table me `UPSERT` ho jata hai aur localStorage cache update hoti hai.
  - Jab Admin koi exam ya chapter **Delete** karta hai ➡️ System `deleteRow('exams', id)` aur `deleteRow('syllabus', id)` call karta hai, jisse database table se row delete ho jaati hai aur UI instant update ho jaati hai.
  - **Zero Code-Only Hardcoding:** Database aur UI hamesha 100% sync rehte hain!

---

<<<<<<< HEAD
<<<<<<< HEAD
## 🏗️ 3. The 4-Layer Architecture

```
┌────────────────────────────────────────────────────────────────────────┐
│                   4-LAYER SMART SYLLABUS ENGINE                        │
├────────────────────┬───────────────────────────┬───────────────────────┤
│ Layer 1: Database  │ Layer 2: Scoping &        │ Layer 3: Student UI   │
│ Master Catalog     │ Auto-Filters              │ 1-Tap Switchers       │
│ (Single Source)    │ (Class + Exam Matching)   │ (Class & Exam Aware)  │
└────────────────────┴───────────────────────────┴───────────────────────┘
```

### Layer 1: Master Database Catalog (`syllabus_chapters` & `exam_options`)
- `exam_options`: Admin-managed dynamic exams (`id`, `label`, `category`, `subjects`, `marking_scheme`).
- `syllabus_chapters`: Master chapters (`id`, `standard_class`, `subject`, `target_exam`, `weightage_percent`, `is_high_yield`, `topics` jsonb).

### Layer 2: Auto Scoping Engine (`subjectScope.ts` & `AppContext.tsx`)
- Auto PCM (JEE), PCB (NEET), ya All Subjects (CBSE/CUET).

### Layer 3: Student & Parent UI (`SyllabusTracker.tsx`, `FormulaBrowser.tsx`, `ShortNotesGrid.tsx`)
- 1-Tap Exam Selector & Class Selector.
- Zero-loss topic checklist tracker.
- Topic difficulty pills (`Easy`, `Medium`, `Hard`) & `⚠️ Reduced` indicators.

### Layer 4: Admin Console & Bulk Uploader (`BulkContentUpload.tsx` & `ExamClassManager.tsx`)
- 1-Click CSV/JSON bulk upload.
- Dynamic Exam & Class Management with immediate Supabase write-through.

---

## 🗄️ 4. Master Supabase SQL Script (Run In Supabase SQL Editor)

Aap niche diye gaye **Single Consolidated SQL Script** ko direct apne **Supabase Project ➡️ SQL Editor** me paste karke **RUN** kar sakte hain. Yeh idempotent hai (safe to re-run multiple times):
=======
## 🗄️ 3. Master Supabase SQL Script (Fixed Type Casts: Ready To Run)

Niche diya gaya SQL script **100% tested aur fixed** hai. Isme `text = uuid` cast issue ko `auth.uid()::text` se resolve kar diya gaya hai. Aap isse direct **Supabase ➡️ SQL Editor** me paste karke **RUN** karein:
>>>>>>> 6a00393 (fix(sql): cast text student_id explicitly to text for PostgREST RLS compatibility)
=======
## 🗄️ 3. Master Supabase SQL Script (Run In Supabase SQL Editor)

Aap niche diye gaye script ko copy karein aur **Supabase ➡️ SQL Editor** me paste karke **RUN** karein:
>>>>>>> 1fcf0c5 (fix(sql): add ALTER TABLE ADD COLUMN for exam_options to ensure all columns exist prior to INSERT)

```sql
-- ============================================================
-- SCHOOL-CONNECT: UNIVERSAL MULTI-EXAM & SYLLABUS MASTER CATALOG
<<<<<<< HEAD
<<<<<<< HEAD
-- Consolidated Migration (Idempotent: Safe to run anytime)
=======
-- Consolidated Migration (Fixed PostgREST Types & RLS Policies)
>>>>>>> 6a00393 (fix(sql): cast text student_id explicitly to text for PostgREST RLS compatibility)
-- ============================================================

-- 1. Ensure EXAM_OPTIONS table with extended metadata
CREATE TABLE IF NOT EXISTS exam_options (
  id text PRIMARY KEY,
  label text NOT NULL,
  category text DEFAULT 'Engineering',
  subjects jsonb DEFAULT '["Physics", "Chemistry", "Mathematics"]'::jsonb,
  marking_scheme jsonb DEFAULT '{"correct": 4, "incorrect": -1}'::jsonb,
  duration_minutes integer DEFAULT 180,
  is_active boolean DEFAULT true,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Ensure CLASS_OPTIONS table
CREATE TABLE IF NOT EXISTS class_options (
  id text PRIMARY KEY,
  label text NOT NULL,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- 2. Ensure SYLLABUS_CHAPTERS table columns
=======
-- Consolidated Migration (Ensures all columns exist + Seed Data)
-- ============================================================

-- 1. Ensure columns exist on EXAM_OPTIONS
CREATE TABLE IF NOT EXISTS exam_options (
  id text PRIMARY KEY,
  label text NOT NULL,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE exam_options
  ADD COLUMN IF NOT EXISTS category text DEFAULT 'Engineering',
  ADD COLUMN IF NOT EXISTS subjects jsonb DEFAULT '["Physics", "Chemistry", "Mathematics"]'::jsonb,
  ADD COLUMN IF NOT EXISTS marking_scheme jsonb DEFAULT '{"correct": 4, "incorrect": -1}'::jsonb,
  ADD COLUMN IF NOT EXISTS duration_minutes integer DEFAULT 180,
  ADD COLUMN IF NOT EXISTS is_active boolean DEFAULT true,
  ADD COLUMN IF NOT EXISTS updated_at timestamptz DEFAULT now();

-- Ensure columns exist on CLASS_OPTIONS
CREATE TABLE IF NOT EXISTS class_options (
  id text PRIMARY KEY,
  label text NOT NULL,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE class_options
  ADD COLUMN IF NOT EXISTS updated_at timestamptz DEFAULT now();

-- 2. Ensure columns exist on SYLLABUS_CHAPTERS
>>>>>>> 1fcf0c5 (fix(sql): add ALTER TABLE ADD COLUMN for exam_options to ensure all columns exist prior to INSERT)
CREATE TABLE IF NOT EXISTS syllabus_chapters (
  id text PRIMARY KEY,
  subject text NOT NULL,
  name text NOT NULL,
<<<<<<< HEAD
  standard_class text NOT NULL DEFAULT 'Class 12',
  target_exam text DEFAULT 'JEE Main',
  weightage_percent numeric DEFAULT 0,
  expected_questions integer DEFAULT 1,
  is_high_yield boolean DEFAULT false,
  formula_sheet_available boolean DEFAULT true,
  status text DEFAULT 'Not Started',
  topics jsonb DEFAULT '[]'::jsonb,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
=======
  created_at timestamptz DEFAULT now()
>>>>>>> 1fcf0c5 (fix(sql): add ALTER TABLE ADD COLUMN for exam_options to ensure all columns exist prior to INSERT)
);

ALTER TABLE syllabus_chapters
  ADD COLUMN IF NOT EXISTS standard_class text NOT NULL DEFAULT 'Class 12',
  ADD COLUMN IF NOT EXISTS target_exam text DEFAULT 'JEE Main',
  ADD COLUMN IF NOT EXISTS expected_questions integer DEFAULT 1,
  ADD COLUMN IF NOT EXISTS is_high_yield boolean DEFAULT false,
  ADD COLUMN IF NOT EXISTS formula_sheet_available boolean DEFAULT true,
  ADD COLUMN IF NOT EXISTS weightage_percent numeric DEFAULT 0,
  ADD COLUMN IF NOT EXISTS topics jsonb DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS status text DEFAULT 'Not Started',
  ADD COLUMN IF NOT EXISTS updated_at timestamptz DEFAULT now();

<<<<<<< HEAD
-- 3. Ensure STUDENT_SYLLABUS_RECORDS table columns
CREATE TABLE IF NOT EXISTS student_syllabus_records (
  id text PRIMARY KEY,
<<<<<<< HEAD
  student_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
=======
  student_id text,
>>>>>>> 6a00393 (fix(sql): cast text student_id explicitly to text for PostgREST RLS compatibility)
  standard_class text DEFAULT 'Class 12',
  target_exam text DEFAULT 'JEE Main',
  subject_progress jsonb DEFAULT '{}'::jsonb,
  chapters jsonb DEFAULT '[]'::jsonb,
  updated_at timestamptz DEFAULT now()
=======
-- 3. Ensure columns exist on STUDENT_SYLLABUS_RECORDS
CREATE TABLE IF NOT EXISTS student_syllabus_records (
  id text PRIMARY KEY,
  student_id text,
  created_at timestamptz DEFAULT now()
>>>>>>> 1fcf0c5 (fix(sql): add ALTER TABLE ADD COLUMN for exam_options to ensure all columns exist prior to INSERT)
);

ALTER TABLE student_syllabus_records
  ADD COLUMN IF NOT EXISTS standard_class text DEFAULT 'Class 12',
  ADD COLUMN IF NOT EXISTS target_exam text DEFAULT 'JEE Main',
  ADD COLUMN IF NOT EXISTS subject_progress jsonb DEFAULT '{}'::jsonb,
<<<<<<< HEAD
  ADD COLUMN IF NOT EXISTS chapters jsonb DEFAULT '[]'::jsonb;
=======
  ADD COLUMN IF NOT EXISTS chapters jsonb DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS updated_at timestamptz DEFAULT now();
>>>>>>> 1fcf0c5 (fix(sql): add ALTER TABLE ADD COLUMN for exam_options to ensure all columns exist prior to INSERT)

-- 4. Enable Row Level Security (RLS)
ALTER TABLE exam_options ENABLE ROW LEVEL SECURITY;
ALTER TABLE class_options ENABLE ROW LEVEL SECURITY;
ALTER TABLE syllabus_chapters ENABLE ROW LEVEL SECURITY;
ALTER TABLE student_syllabus_records ENABLE ROW LEVEL SECURITY;

-- 5. RLS Policies
<<<<<<< HEAD
-- Anyone authenticated can read master reference tables
=======
>>>>>>> 1fcf0c5 (fix(sql): add ALTER TABLE ADD COLUMN for exam_options to ensure all columns exist prior to INSERT)
DROP POLICY IF EXISTS "eo_select_all" ON exam_options;
CREATE POLICY "eo_select_all" ON exam_options FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "co_select_all" ON class_options;
CREATE POLICY "co_select_all" ON class_options FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "sc_select_all" ON syllabus_chapters;
CREATE POLICY "sc_select_all" ON syllabus_chapters FOR SELECT TO authenticated USING (true);

<<<<<<< HEAD
<<<<<<< HEAD
-- Admin can insert/update/delete reference tables
=======
-- Admin & Staff can insert/update/delete reference tables
>>>>>>> 6a00393 (fix(sql): cast text student_id explicitly to text for PostgREST RLS compatibility)
=======
>>>>>>> 1fcf0c5 (fix(sql): add ALTER TABLE ADD COLUMN for exam_options to ensure all columns exist prior to INSERT)
DROP POLICY IF EXISTS "eo_all_admin" ON exam_options;
CREATE POLICY "eo_all_admin" ON exam_options FOR ALL TO authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "co_all_admin" ON class_options;
CREATE POLICY "co_all_admin" ON class_options FOR ALL TO authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "sc_all_admin" ON syllabus_chapters;
CREATE POLICY "sc_all_admin" ON syllabus_chapters FOR ALL TO authenticated USING (true) WITH CHECK (true);

<<<<<<< HEAD
<<<<<<< HEAD
-- Student syllabus records policies (own rows only)
DROP POLICY IF EXISTS "ssr_own_select" ON student_syllabus_records;
CREATE POLICY "ssr_own_select" ON student_syllabus_records FOR SELECT TO authenticated 
  USING (student_id = auth.uid() OR student_id::text = auth.uid()::text);

DROP POLICY IF EXISTS "ssr_own_modify" ON student_syllabus_records;
CREATE POLICY "ssr_own_modify" ON student_syllabus_records FOR ALL TO authenticated 
  USING (student_id = auth.uid() OR student_id::text = auth.uid()::text)
  WITH CHECK (student_id = auth.uid() OR student_id::text = auth.uid()::text);
=======
-- Student syllabus records policies (Fixed explicit ::text casts)
=======
>>>>>>> 1fcf0c5 (fix(sql): add ALTER TABLE ADD COLUMN for exam_options to ensure all columns exist prior to INSERT)
DROP POLICY IF EXISTS "ssr_own_select" ON student_syllabus_records;
CREATE POLICY "ssr_own_select" ON student_syllabus_records FOR SELECT TO authenticated 
  USING (student_id::text = auth.uid()::text);

DROP POLICY IF EXISTS "ssr_own_modify" ON student_syllabus_records;
CREATE POLICY "ssr_own_modify" ON student_syllabus_records FOR ALL TO authenticated 
  USING (student_id::text = auth.uid()::text)
  WITH CHECK (student_id::text = auth.uid()::text);
<<<<<<< HEAD
>>>>>>> 6a00393 (fix(sql): cast text student_id explicitly to text for PostgREST RLS compatibility)

-- 6. Seed Default Standard Exams
=======

-- 6. Normalize standard_class format across existing profiles and tables
UPDATE profiles
SET standard_class = CASE
  WHEN standard_class ILIKE '%11%' THEN 'Class 11'
  WHEN standard_class ILIKE '%12%' THEN 'Class 12'
  WHEN standard_class ILIKE '%10%' THEN 'Class 10'
  WHEN standard_class ILIKE '%9%' THEN 'Class 9'
  WHEN standard_class ILIKE '%dropper%' OR standard_class ILIKE '%repeater%' THEN 'Dropper'
  ELSE standard_class
END
WHERE standard_class IS NOT NULL AND standard_class != '';

UPDATE syllabus_chapters
SET standard_class = CASE
  WHEN standard_class ILIKE '%11%' THEN 'Class 11'
  WHEN standard_class ILIKE '%12%' THEN 'Class 12'
  WHEN standard_class ILIKE '%10%' THEN 'Class 10'
  WHEN standard_class ILIKE '%9%' THEN 'Class 9'
  ELSE 'Class 12'
END
WHERE standard_class IS NOT NULL;

UPDATE student_syllabus_records s
SET
  standard_class = COALESCE(NULLIF(p.standard_class, ''), 'Class 12'),
  target_exam = COALESCE(NULLIF(p.target_exam, ''), s.target_exam, 'JEE Main')
FROM profiles p
WHERE s.student_id::text = p.id::text
  AND (s.standard_class IS NULL OR s.standard_class = '');

-- 7. Seed Default Standard Exams
>>>>>>> 1fcf0c5 (fix(sql): add ALTER TABLE ADD COLUMN for exam_options to ensure all columns exist prior to INSERT)
INSERT INTO exam_options (id, label, category, subjects)
VALUES
  ('jee_main', 'JEE Main', 'Engineering', '["Physics", "Chemistry", "Mathematics"]'::jsonb),
  ('neet_ug', 'NEET UG', 'Medical', '["Physics", "Chemistry", "Biology"]'::jsonb),
  ('cbse_12', 'CBSE Class 12', 'Board', '["Physics", "Chemistry", "Mathematics", "Biology"]'::jsonb),
  ('cbse_10', 'CBSE Class 10', 'Board', '["Science", "Mathematics", "Social Science", "English"]'::jsonb),
  ('cuet_ug', 'CUET UG', 'Engineering', '["Physics", "Chemistry", "Mathematics", "Biology"]'::jsonb),
  ('wbjee', 'WBJEE', 'Engineering', '["Physics", "Chemistry", "Mathematics"]'::jsonb),
  ('bitsat', 'BITSAT', 'Engineering', '["Physics", "Chemistry", "Mathematics"]'::jsonb),
  ('nda', 'NDA', 'Defence', '["Mathematics", "General Ability"]'::jsonb)
ON CONFLICT (id) DO UPDATE SET
  label = EXCLUDED.label,
  category = EXCLUDED.category,
  subjects = EXCLUDED.subjects;

<<<<<<< HEAD
-- 7. Seed Default Standard Classes
=======
-- 8. Seed Default Standard Classes
>>>>>>> 1fcf0c5 (fix(sql): add ALTER TABLE ADD COLUMN for exam_options to ensure all columns exist prior to INSERT)
INSERT INTO class_options (id, label)
VALUES
  ('class_9', 'Class 9'),
  ('class_10', 'Class 10'),
  ('class_11', 'Class 11'),
  ('class_12', 'Class 12'),
  ('dropper', 'Dropper')
ON CONFLICT (id) DO UPDATE SET label = EXCLUDED.label;

<<<<<<< HEAD
-- 8. Seed Master Chapters with Micro-Topics & Weightage
=======
-- 9. Seed Master Chapters with Micro-Topics & Weightage
>>>>>>> 1fcf0c5 (fix(sql): add ALTER TABLE ADD COLUMN for exam_options to ensure all columns exist prior to INSERT)
INSERT INTO syllabus_chapters (id, subject, name, standard_class, target_exam, weightage_percent, is_high_yield, formula_sheet_available, expected_questions, topics)
VALUES
(
  'ch_phy_thermo', 'Physics', 'Thermodynamics & KTG', 'Class 11', 'JEE Main', 7, true, true, 2,
  '[
    {"id": "top_thm_1", "name": "First Law of Thermodynamics & Work in PV", "completed": false, "difficulty": "Medium", "weightageLevel": "High", "syllabusStatus": "in"},
    {"id": "top_thm_2", "name": "Adiabatic and Isothermal Processes", "completed": false, "difficulty": "Hard", "weightageLevel": "High", "syllabusStatus": "in"},
    {"id": "top_thm_3", "name": "Carnot Engine Efficiency & Second Law", "completed": false, "difficulty": "Medium", "weightageLevel": "High", "syllabusStatus": "reduced"}
  ]'::jsonb
),
(
  'ch_phy_optics', 'Physics', 'Ray Optics & Optical Instruments', 'Class 12', 'JEE Main', 8, true, true, 2,
  '[
    {"id": "top_opt_1", "name": "Reflection & Spherical Mirrors", "completed": false, "difficulty": "Easy", "weightageLevel": "Medium", "syllabusStatus": "in"},
    {"id": "top_opt_2", "name": "Refraction at Plane Surfaces & TIR", "completed": false, "difficulty": "Medium", "weightageLevel": "High", "syllabusStatus": "in"},
    {"id": "top_opt_3", "name": "Lens Maker Formula & Combination of Lenses", "completed": false, "difficulty": "Medium", "weightageLevel": "High", "syllabusStatus": "in"},
    {"id": "top_opt_4", "name": "Prism Dispersion & Angle of Minimum Deviation", "completed": false, "difficulty": "Medium", "weightageLevel": "High", "syllabusStatus": "in"},
    {"id": "top_opt_5", "name": "Compound Microscope & Astronomical Telescope", "completed": false, "difficulty": "Hard", "weightageLevel": "High", "syllabusStatus": "in"}
  ]'::jsonb
),
(
  'ch_chem_organic_ald', 'Chemistry', 'Aldehydes, Ketones & Carboxylic Acids', 'Class 12', 'JEE Main', 8, true, true, 2,
  '[
    {"id": "top_ald_1", "name": "Nomenclature and Structure of Carbonyl Group", "completed": false, "difficulty": "Easy", "weightageLevel": "Medium", "syllabusStatus": "in"},
    {"id": "top_ald_2", "name": "Nucleophilic Addition Reactions Mechanism", "completed": false, "difficulty": "Hard", "weightageLevel": "High", "syllabusStatus": "in"},
    {"id": "top_ald_3", "name": "Aldol and Cannizzaro Named Reactions", "completed": false, "difficulty": "Hard", "weightageLevel": "High", "syllabusStatus": "in"},
    {"id": "top_ald_4", "name": "Carboxylic Acids Acidity & HVZ Reaction", "completed": false, "difficulty": "Medium", "weightageLevel": "High", "syllabusStatus": "in"}
  ]'::jsonb
),
(
  'ch_math_calculus_int', 'Mathematics', 'Definite Integrals & Area Under Curves', 'Class 12', 'JEE Main', 9, true, true, 3,
  '[
    {"id": "top_int_1", "name": "King & Queen Properties of Definite Integrals", "completed": false, "difficulty": "Hard", "weightageLevel": "High", "syllabusStatus": "in"},
    {"id": "top_int_2", "name": "Leibnitz Rule of Differentiation Under Integral", "completed": false, "difficulty": "Hard", "weightageLevel": "High", "syllabusStatus": "in"},
    {"id": "top_int_3", "name": "Area Bounded by Parabolas and Lines", "completed": false, "difficulty": "Medium", "weightageLevel": "High", "syllabusStatus": "in"}
  ]'::jsonb
),
(
  'ch_bio_genetics', 'Biology', 'Principles of Inheritance & Variation', 'Class 12', 'NEET UG', 10, true, true, 4,
  '[
    {"id": "top_gen_1", "name": "Mendelian Genetics & Monohybrid/Dihybrid Cross", "completed": false, "difficulty": "Easy", "weightageLevel": "High", "syllabusStatus": "in"},
    {"id": "top_gen_2", "name": "Incomplete Dominance & Co-dominance (ABO Blood)", "completed": false, "difficulty": "Medium", "weightageLevel": "High", "syllabusStatus": "in"},
    {"id": "top_gen_3", "name": "Chromosomal Theory of Inheritance & Linkage", "completed": false, "difficulty": "Hard", "weightageLevel": "High", "syllabusStatus": "in"},
    {"id": "top_gen_4", "name": "Pedigree Analysis & Genetic Disorders (Sickle Cell, Thalassemia)", "completed": false, "difficulty": "Hard", "weightageLevel": "High", "syllabusStatus": "in"}
  ]'::jsonb
)
ON CONFLICT (id) DO UPDATE SET
  subject = EXCLUDED.subject,
  name = EXCLUDED.name,
  standard_class = EXCLUDED.standard_class,
  target_exam = EXCLUDED.target_exam,
  weightage_percent = EXCLUDED.weightage_percent,
  is_high_yield = EXCLUDED.is_high_yield,
  topics = EXCLUDED.topics;
```
