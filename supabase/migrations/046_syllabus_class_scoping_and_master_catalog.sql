-- ============================================================
-- Migration 046: Syllabus Class & Exam Scoping + Master Catalog
-- Fixes existing syllabus chapters, backfills missing standard_class,
-- normalizes student syllabus records, and seeds Class 11 & Class 12 chapters.
-- ============================================================

<<<<<<< HEAD
-- 1. Ensure columns exist on syllabus_chapters
=======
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
CREATE TABLE IF NOT EXISTS syllabus_chapters (
  id text PRIMARY KEY,
  subject text NOT NULL,
  name text NOT NULL,
  created_at timestamptz DEFAULT now()
);

>>>>>>> 1fcf0c5 (fix(sql): add ALTER TABLE ADD COLUMN for exam_options to ensure all columns exist prior to INSERT)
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
-- 2. Ensure columns exist on student_syllabus_records
=======
-- 3. Ensure columns exist on STUDENT_SYLLABUS_RECORDS
CREATE TABLE IF NOT EXISTS student_syllabus_records (
  id text PRIMARY KEY,
  student_id text,
  created_at timestamptz DEFAULT now()
);

>>>>>>> 1fcf0c5 (fix(sql): add ALTER TABLE ADD COLUMN for exam_options to ensure all columns exist prior to INSERT)
ALTER TABLE student_syllabus_records
  ADD COLUMN IF NOT EXISTS standard_class text DEFAULT 'Class 12',
  ADD COLUMN IF NOT EXISTS target_exam text DEFAULT 'JEE Main',
  ADD COLUMN IF NOT EXISTS subject_progress jsonb DEFAULT '{}'::jsonb,
<<<<<<< HEAD
  ADD COLUMN IF NOT EXISTS chapters jsonb DEFAULT '[]'::jsonb;

-- 3. Normalize standard_class format across existing profiles and tables
=======
  ADD COLUMN IF NOT EXISTS chapters jsonb DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS updated_at timestamptz DEFAULT now();

-- 4. Enable Row Level Security (RLS)
ALTER TABLE exam_options ENABLE ROW LEVEL SECURITY;
ALTER TABLE class_options ENABLE ROW LEVEL SECURITY;
ALTER TABLE syllabus_chapters ENABLE ROW LEVEL SECURITY;
ALTER TABLE student_syllabus_records ENABLE ROW LEVEL SECURITY;

-- 5. RLS Policies
DROP POLICY IF EXISTS "eo_select_all" ON exam_options;
CREATE POLICY "eo_select_all" ON exam_options FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "co_select_all" ON class_options;
CREATE POLICY "co_select_all" ON class_options FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "sc_select_all" ON syllabus_chapters;
CREATE POLICY "sc_select_all" ON syllabus_chapters FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "eo_all_admin" ON exam_options;
CREATE POLICY "eo_all_admin" ON exam_options FOR ALL TO authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "co_all_admin" ON class_options;
CREATE POLICY "co_all_admin" ON class_options FOR ALL TO authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "sc_all_admin" ON syllabus_chapters;
CREATE POLICY "sc_all_admin" ON syllabus_chapters FOR ALL TO authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "ssr_own_select" ON student_syllabus_records;
CREATE POLICY "ssr_own_select" ON student_syllabus_records FOR SELECT TO authenticated 
  USING (student_id::text = auth.uid()::text);

DROP POLICY IF EXISTS "ssr_own_modify" ON student_syllabus_records;
CREATE POLICY "ssr_own_modify" ON student_syllabus_records FOR ALL TO authenticated 
  USING (student_id::text = auth.uid()::text)
  WITH CHECK (student_id::text = auth.uid()::text);

-- 6. Normalize standard_class format across existing profiles and tables
>>>>>>> 1fcf0c5 (fix(sql): add ALTER TABLE ADD COLUMN for exam_options to ensure all columns exist prior to INSERT)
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

<<<<<<< HEAD
-- 4. Backfill student_syllabus_records from profile data where standard_class is empty
=======
>>>>>>> 1fcf0c5 (fix(sql): add ALTER TABLE ADD COLUMN for exam_options to ensure all columns exist prior to INSERT)
UPDATE student_syllabus_records s
SET
  standard_class = COALESCE(NULLIF(p.standard_class, ''), 'Class 12'),
  target_exam = COALESCE(NULLIF(p.target_exam, ''), s.target_exam, 'JEE Main')
FROM profiles p
<<<<<<< HEAD
<<<<<<< HEAD
WHERE s.student_id = p.id
=======
WHERE s.student_id::text = p.id::text
>>>>>>> 6a00393 (fix(sql): cast text student_id explicitly to text for PostgREST RLS compatibility)
  AND (s.standard_class IS NULL OR s.standard_class = '');

-- 5. Seed / Upsert Master Catalog Chapters for Class 11 and Class 12
-- Physics Class 12
INSERT INTO syllabus_chapters (id, subject, name, standard_class, target_exam, weightage_percent, is_high_yield, formula_sheet_available, expected_questions, topics)
VALUES
(
  'ch_phy_optics', 'Physics', 'Ray Optics & Optical Instruments', 'Class 12', 'JEE Main', 8, true, true, 2,
  '[
<<<<<<< HEAD
    {"id": "top_opt_1", "name": "Reflection & Spherical Mirrors", "completed": false, "difficulty": "Easy", "weightageLevel": "Medium"},
    {"id": "top_opt_2", "name": "Refraction at Plane Surfaces & TIR", "completed": false, "difficulty": "Medium", "weightageLevel": "High"},
    {"id": "top_opt_3", "name": "Lens Maker Formula & Combination of Lenses", "completed": false, "difficulty": "Medium", "weightageLevel": "High"},
    {"id": "top_opt_4", "name": "Prism Dispersion & Angle of Minimum Deviation", "completed": false, "difficulty": "Medium", "weightageLevel": "High"},
    {"id": "top_opt_5", "name": "Compound Microscope & Astronomical Telescope", "completed": false, "difficulty": "Hard", "weightageLevel": "High"}
=======
=======
WHERE s.student_id::text = p.id::text
  AND (s.standard_class IS NULL OR s.standard_class = '');

-- 7. Seed Default Standard Exams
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

-- 8. Seed Default Standard Classes
INSERT INTO class_options (id, label)
VALUES
  ('class_9', 'Class 9'),
  ('class_10', 'Class 10'),
  ('class_11', 'Class 11'),
  ('class_12', 'Class 12'),
  ('dropper', 'Dropper')
ON CONFLICT (id) DO UPDATE SET label = EXCLUDED.label;

-- 9. Seed Master Chapters with Micro-Topics & Weightage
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
>>>>>>> 1fcf0c5 (fix(sql): add ALTER TABLE ADD COLUMN for exam_options to ensure all columns exist prior to INSERT)
    {"id": "top_opt_1", "name": "Reflection & Spherical Mirrors", "completed": false, "difficulty": "Easy", "weightageLevel": "Medium", "syllabusStatus": "in"},
    {"id": "top_opt_2", "name": "Refraction at Plane Surfaces & TIR", "completed": false, "difficulty": "Medium", "weightageLevel": "High", "syllabusStatus": "in"},
    {"id": "top_opt_3", "name": "Lens Maker Formula & Combination of Lenses", "completed": false, "difficulty": "Medium", "weightageLevel": "High", "syllabusStatus": "in"},
    {"id": "top_opt_4", "name": "Prism Dispersion & Angle of Minimum Deviation", "completed": false, "difficulty": "Medium", "weightageLevel": "High", "syllabusStatus": "in"},
    {"id": "top_opt_5", "name": "Compound Microscope & Astronomical Telescope", "completed": false, "difficulty": "Hard", "weightageLevel": "High", "syllabusStatus": "in"}
<<<<<<< HEAD
>>>>>>> 6a00393 (fix(sql): cast text student_id explicitly to text for PostgREST RLS compatibility)
  ]'::jsonb
),
(
  'ch_phy_electro', 'Physics', 'Electrostatics & Electric Potential', 'Class 12', 'JEE Main', 9, true, true, 3,
  '[
<<<<<<< HEAD
    {"id": "top_ele_1", "name": "Coulomb Law & Superposition", "completed": false, "difficulty": "Easy", "weightageLevel": "Medium"},
    {"id": "top_ele_2", "name": "Gauss Law Applications", "completed": false, "difficulty": "Hard", "weightageLevel": "High"},
    {"id": "top_ele_3", "name": "Electric Potential & Equipotential Surfaces", "completed": false, "difficulty": "Medium", "weightageLevel": "High"},
    {"id": "top_ele_4", "name": "Capacitance & Dielectric Insertion", "completed": false, "difficulty": "Hard", "weightageLevel": "High"}
=======
    {"id": "top_ele_1", "name": "Coulomb Law & Superposition", "completed": false, "difficulty": "Easy", "weightageLevel": "Medium", "syllabusStatus": "in"},
    {"id": "top_ele_2", "name": "Gauss Law Applications", "completed": false, "difficulty": "Hard", "weightageLevel": "High", "syllabusStatus": "in"},
    {"id": "top_ele_3", "name": "Electric Potential & Equipotential Surfaces", "completed": false, "difficulty": "Medium", "weightageLevel": "High", "syllabusStatus": "in"},
    {"id": "top_ele_4", "name": "Capacitance & Dielectric Insertion", "completed": false, "difficulty": "Hard", "weightageLevel": "High", "syllabusStatus": "in"}
>>>>>>> 6a00393 (fix(sql): cast text student_id explicitly to text for PostgREST RLS compatibility)
  ]'::jsonb
),
-- Physics Class 11
(
  'ch_phy_thermo', 'Physics', 'Thermodynamics & KTG', 'Class 11', 'JEE Main', 7, true, true, 2,
  '[
<<<<<<< HEAD
    {"id": "top_thm_1", "name": "First Law of Thermodynamics & Work in PV", "completed": false, "difficulty": "Medium", "weightageLevel": "High"},
    {"id": "top_thm_2", "name": "Adiabatic and Isothermal Processes", "completed": false, "difficulty": "Hard", "weightageLevel": "High"},
    {"id": "top_thm_3", "name": "Carnot Engine Efficiency & Second Law", "completed": false, "difficulty": "Medium", "weightageLevel": "High"}
=======
    {"id": "top_thm_1", "name": "First Law of Thermodynamics & Work in PV", "completed": false, "difficulty": "Medium", "weightageLevel": "High", "syllabusStatus": "in"},
    {"id": "top_thm_2", "name": "Adiabatic and Isothermal Processes", "completed": false, "difficulty": "Hard", "weightageLevel": "High", "syllabusStatus": "in"},
    {"id": "top_thm_3", "name": "Carnot Engine Efficiency & Second Law", "completed": false, "difficulty": "Medium", "weightageLevel": "High", "syllabusStatus": "reduced"}
>>>>>>> 6a00393 (fix(sql): cast text student_id explicitly to text for PostgREST RLS compatibility)
  ]'::jsonb
),
(
  'ch_phy_kinematics', 'Physics', 'Units, Dimensions & Kinematics', 'Class 11', 'JEE Main', 8, true, true, 2,
  '[
<<<<<<< HEAD
    {"id": "top_kin_1", "name": "Dimensional Analysis & Error Propagation", "completed": false, "difficulty": "Easy", "weightageLevel": "Medium"},
    {"id": "top_kin_2", "name": "Motion in a Straight Line & Graphs", "completed": false, "difficulty": "Medium", "weightageLevel": "High"},
    {"id": "top_kin_3", "name": "Projectile & Relative Motion in 2D", "completed": false, "difficulty": "Hard", "weightageLevel": "High"}
=======
    {"id": "top_kin_1", "name": "Dimensional Analysis & Error Propagation", "completed": false, "difficulty": "Easy", "weightageLevel": "Medium", "syllabusStatus": "in"},
    {"id": "top_kin_2", "name": "Motion in a Straight Line & Graphs", "completed": false, "difficulty": "Medium", "weightageLevel": "High", "syllabusStatus": "in"},
    {"id": "top_kin_3", "name": "Projectile & Relative Motion in 2D", "completed": false, "difficulty": "Hard", "weightageLevel": "High", "syllabusStatus": "in"}
>>>>>>> 6a00393 (fix(sql): cast text student_id explicitly to text for PostgREST RLS compatibility)
  ]'::jsonb
),
-- Chemistry Class 12
(
  'ch_chem_organic_ald', 'Chemistry', 'Aldehydes, Ketones & Carboxylic Acids', 'Class 12', 'JEE Main', 8, true, true, 2,
  '[
<<<<<<< HEAD
    {"id": "top_ald_1", "name": "Nomenclature & Preparation Methods", "completed": false, "difficulty": "Easy", "weightageLevel": "Medium"},
    {"id": "top_ald_2", "name": "Nucleophilic Addition Reactions", "completed": false, "difficulty": "Medium", "weightageLevel": "High"},
    {"id": "top_ald_3", "name": "Aldol Condensation & Cannizzaro Reaction", "completed": false, "difficulty": "Hard", "weightageLevel": "High"},
    {"id": "top_ald_4", "name": "Acidity of Carboxylic Acids & HVZ Reaction", "completed": false, "difficulty": "Medium", "weightageLevel": "High"}
  ]'::jsonb
),
(
  'ch_chem_coord', 'Chemistry', 'Coordination Compounds', 'Class 12', 'JEE Main', 7, true, true, 2,
  '[
    {"id": "top_crd_1", "name": "IUPAC Nomenclature of Coordination Complexes", "completed": false, "difficulty": "Easy", "weightageLevel": "Medium"},
    {"id": "top_crd_2", "name": "Werner Theory & Valence Bond Theory (VBT)", "completed": false, "difficulty": "Medium", "weightageLevel": "High"},
    {"id": "top_crd_3", "name": "Crystal Field Theory (CFT) & Δo splitting", "completed": false, "difficulty": "Hard", "weightageLevel": "High"},
    {"id": "top_crd_4", "name": "Isomerism (Geometrical & Optical)", "completed": false, "difficulty": "Hard", "weightageLevel": "High"}
  ]'::jsonb
),
-- Chemistry Class 11
(
  'ch_chem_bonding', 'Chemistry', 'Chemical Bonding & Molecular Structure', 'Class 11', 'JEE Main', 8, true, true, 2,
  '[
    {"id": "top_bnd_1", "name": "VSEPR Theory & Molecular Geometry", "completed": false, "difficulty": "Medium", "weightageLevel": "High"},
    {"id": "top_bnd_2", "name": "Hybridisation & Bond Order (MOT)", "completed": false, "difficulty": "Hard", "weightageLevel": "High"},
    {"id": "top_bnd_3", "name": "Hydrogen Bonding & Dipole Moment", "completed": false, "difficulty": "Easy", "weightageLevel": "Medium"}
=======
=======
  ]'::jsonb
),
(
  'ch_chem_organic_ald', 'Chemistry', 'Aldehydes, Ketones & Carboxylic Acids', 'Class 12', 'JEE Main', 8, true, true, 2,
  '[
>>>>>>> 1fcf0c5 (fix(sql): add ALTER TABLE ADD COLUMN for exam_options to ensure all columns exist prior to INSERT)
    {"id": "top_ald_1", "name": "Nomenclature and Structure of Carbonyl Group", "completed": false, "difficulty": "Easy", "weightageLevel": "Medium", "syllabusStatus": "in"},
    {"id": "top_ald_2", "name": "Nucleophilic Addition Reactions Mechanism", "completed": false, "difficulty": "Hard", "weightageLevel": "High", "syllabusStatus": "in"},
    {"id": "top_ald_3", "name": "Aldol and Cannizzaro Named Reactions", "completed": false, "difficulty": "Hard", "weightageLevel": "High", "syllabusStatus": "in"},
    {"id": "top_ald_4", "name": "Carboxylic Acids Acidity & HVZ Reaction", "completed": false, "difficulty": "Medium", "weightageLevel": "High", "syllabusStatus": "in"}
<<<<<<< HEAD
>>>>>>> 6a00393 (fix(sql): cast text student_id explicitly to text for PostgREST RLS compatibility)
  ]'::jsonb
),
-- Mathematics Class 12
(
<<<<<<< HEAD
  'ch_math_integrals', 'Mathematics', 'Definite Integrals & Differential Equations', 'Class 12', 'JEE Main', 12, true, true, 3,
  '[
    {"id": "top_int_1", "name": "Fundamental Theorem of Calculus & Standard Forms", "completed": false, "difficulty": "Easy", "weightageLevel": "Medium"},
    {"id": "top_int_2", "name": "King Property & Periodic Properties", "completed": false, "difficulty": "Medium", "weightageLevel": "High"},
    {"id": "top_int_3", "name": "Leibnitz Rule of Differentiation under Integral", "completed": false, "difficulty": "Hard", "weightageLevel": "High"},
    {"id": "top_int_4", "name": "Linear Differential Equations (Integrating Factor)", "completed": false, "difficulty": "Medium", "weightageLevel": "High"}
  ]'::jsonb
),
(
  'ch_math_matrices', 'Mathematics', 'Matrices & Determinants', 'Class 12', 'JEE Main', 6, false, true, 2,
  '[
    {"id": "top_mat_1", "name": "Matrix Multiplication & Transpose Properties", "completed": false, "difficulty": "Easy", "weightageLevel": "Medium"},
    {"id": "top_mat_2", "name": "Adjoint and Inverse of a Matrix", "completed": false, "difficulty": "Medium", "weightageLevel": "High"},
    {"id": "top_mat_3", "name": "System of Linear Equations & Cramer Rule", "completed": false, "difficulty": "Medium", "weightageLevel": "High"}
  ]'::jsonb
),
-- Mathematics Class 11
(
  'ch_math_quadratic', 'Mathematics', 'Quadratic Equations & Sequences', 'Class 11', 'JEE Main', 7, true, true, 2,
  '[
    {"id": "top_quad_1", "name": "Location of Roots & Common Roots", "completed": false, "difficulty": "Hard", "weightageLevel": "High"},
    {"id": "top_quad_2", "name": "Arithmetic & Geometric Progressions (AP/GP)", "completed": false, "difficulty": "Easy", "weightageLevel": "Medium"},
    {"id": "top_quad_3", "name": "AM-GM Inequality & Telescoping Series", "completed": false, "difficulty": "Medium", "weightageLevel": "High"}
=======
=======
  ]'::jsonb
),
(
>>>>>>> 1fcf0c5 (fix(sql): add ALTER TABLE ADD COLUMN for exam_options to ensure all columns exist prior to INSERT)
  'ch_math_calculus_int', 'Mathematics', 'Definite Integrals & Area Under Curves', 'Class 12', 'JEE Main', 9, true, true, 3,
  '[
    {"id": "top_int_1", "name": "King & Queen Properties of Definite Integrals", "completed": false, "difficulty": "Hard", "weightageLevel": "High", "syllabusStatus": "in"},
    {"id": "top_int_2", "name": "Leibnitz Rule of Differentiation Under Integral", "completed": false, "difficulty": "Hard", "weightageLevel": "High", "syllabusStatus": "in"},
    {"id": "top_int_3", "name": "Area Bounded by Parabolas and Lines", "completed": false, "difficulty": "Medium", "weightageLevel": "High", "syllabusStatus": "in"}
<<<<<<< HEAD
>>>>>>> 6a00393 (fix(sql): cast text student_id explicitly to text for PostgREST RLS compatibility)
  ]'::jsonb
),
-- Biology Class 12
(
  'ch_bio_genetics', 'Biology', 'Principles of Inheritance & Variation', 'Class 12', 'NEET UG', 10, true, true, 4,
  '[
<<<<<<< HEAD
    {"id": "top_gen_1", "name": "Mendelian Inheritance & Monohybrid/Dihybrid Cross", "completed": false, "difficulty": "Easy", "weightageLevel": "High"},
    {"id": "top_gen_2", "name": "Linkage, Recombination & Chromosomal Theory", "completed": false, "difficulty": "Hard", "weightageLevel": "High"},
    {"id": "top_gen_3", "name": "Sex Determination & Genetic Disorders (Pedigree)", "completed": false, "difficulty": "Medium", "weightageLevel": "High"}
  ]'::jsonb
),
-- Biology Class 11
(
  'ch_bio_cell', 'Biology', 'Cell: The Unit of Life & Cell Cycle', 'Class 11', 'NEET UG', 9, true, true, 3,
  '[
    {"id": "top_cell_1", "name": "Prokaryotic vs Eukaryotic Cell Organelles", "completed": false, "difficulty": "Easy", "weightageLevel": "Medium"},
    {"id": "top_cell_2", "name": "Mitosis, Meiosis & Crossing Over Stages", "completed": false, "difficulty": "Medium", "weightageLevel": "High"},
    {"id": "top_cell_3", "name": "Biomolecules & Enzyme Kinetics", "completed": false, "difficulty": "Hard", "weightageLevel": "High"}
  ]'::jsonb
)
ON CONFLICT (id) DO UPDATE SET
  standard_class = EXCLUDED.standard_class,
  target_exam = EXCLUDED.target_exam,
  subject = EXCLUDED.subject,
  name = EXCLUDED.name,
  weightage_percent = EXCLUDED.weightage_percent,
  is_high_yield = EXCLUDED.is_high_yield,
  formula_sheet_available = EXCLUDED.formula_sheet_available,
  topics = EXCLUDED.topics,
  updated_at = now();

-- 6. Indexes for fast class & subject lookups
CREATE INDEX IF NOT EXISTS idx_syllabus_chapters_class_subj ON syllabus_chapters (standard_class, subject);
CREATE INDEX IF NOT EXISTS idx_student_syllabus_records_student_class ON student_syllabus_records (student_id, standard_class);
=======
=======
  ]'::jsonb
),
(
  'ch_bio_genetics', 'Biology', 'Principles of Inheritance & Variation', 'Class 12', 'NEET UG', 10, true, true, 4,
  '[
>>>>>>> 1fcf0c5 (fix(sql): add ALTER TABLE ADD COLUMN for exam_options to ensure all columns exist prior to INSERT)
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
<<<<<<< HEAD
>>>>>>> 6a00393 (fix(sql): cast text student_id explicitly to text for PostgREST RLS compatibility)
=======
>>>>>>> 1fcf0c5 (fix(sql): add ALTER TABLE ADD COLUMN for exam_options to ensure all columns exist prior to INSERT)
