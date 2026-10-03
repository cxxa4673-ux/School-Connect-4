-- =========================================================================
-- UNIVERSAL SYLLABUS, EXAMS, AND CLASS CATALOG MIGRATION (046)
-- Clean, idempotent script designed for the Supabase SQL Editor.
-- Handles legacy schemas where 'label' or 'name' have NOT NULL constraints.
-- =========================================================================

-- 1. EXAM OPTIONS TABLE & COLUMNS
CREATE TABLE IF NOT EXISTS public.exam_options (
    id TEXT PRIMARY KEY,
    label TEXT,
    name TEXT,
    category TEXT NOT NULL DEFAULT 'Engineering',
    standard_classes JSONB DEFAULT '["Class 11", "Class 12"]'::jsonb,
    is_active BOOLEAN DEFAULT true,
    sort_order INTEGER DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now())
);

ALTER TABLE public.exam_options ADD COLUMN IF NOT EXISTS label TEXT;
ALTER TABLE public.exam_options ADD COLUMN IF NOT EXISTS name TEXT;
ALTER TABLE public.exam_options ADD COLUMN IF NOT EXISTS category TEXT NOT NULL DEFAULT 'Engineering';
ALTER TABLE public.exam_options ADD COLUMN IF NOT EXISTS standard_classes JSONB DEFAULT '["Class 11", "Class 12"]'::jsonb;
ALTER TABLE public.exam_options ADD COLUMN IF NOT EXISTS is_active BOOLEAN DEFAULT true;
ALTER TABLE public.exam_options ADD COLUMN IF NOT EXISTS sort_order INTEGER DEFAULT 0;

-- Drop NOT NULL constraint on label if it exists from older schema
DO $$ 
BEGIN
    ALTER TABLE public.exam_options ALTER COLUMN label DROP NOT NULL;
EXCEPTION
    WHEN OTHERS THEN NULL;
END $$;

-- 2. CLASS OPTIONS TABLE
CREATE TABLE IF NOT EXISTS public.class_options (
    id TEXT PRIMARY KEY,
    label TEXT,
    name TEXT,
    sort_order INTEGER DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now())
);

ALTER TABLE public.class_options ADD COLUMN IF NOT EXISTS label TEXT;
ALTER TABLE public.class_options ADD COLUMN IF NOT EXISTS name TEXT;
ALTER TABLE public.class_options ADD COLUMN IF NOT EXISTS sort_order INTEGER DEFAULT 0;

DO $$ 
BEGIN
    ALTER TABLE public.class_options ALTER COLUMN label DROP NOT NULL;
EXCEPTION
    WHEN OTHERS THEN NULL;
END $$;

-- 3. SYLLABUS MASTER CATALOG TABLE
CREATE TABLE IF NOT EXISTS public.syllabus_master_catalog (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL DEFAULT '',
    label TEXT,
    subject TEXT NOT NULL DEFAULT 'Physics',
    standard_class TEXT NOT NULL DEFAULT 'Class 12',
    target_exams JSONB NOT NULL DEFAULT '["JEE Main", "NEET UG"]'::jsonb,
    weightage_percent NUMERIC(5,2) DEFAULT 0,
    expected_questions INTEGER DEFAULT 1,
    is_high_yield BOOLEAN DEFAULT false,
    formula_sheet_available BOOLEAN DEFAULT true,
    topics JSONB NOT NULL DEFAULT '[]'::jsonb,
    created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now())
);

ALTER TABLE public.syllabus_master_catalog ADD COLUMN IF NOT EXISTS label TEXT;
ALTER TABLE public.syllabus_master_catalog ADD COLUMN IF NOT EXISTS name TEXT;
ALTER TABLE public.syllabus_master_catalog ADD COLUMN IF NOT EXISTS target_exams JSONB NOT NULL DEFAULT '["JEE Main", "NEET UG"]'::jsonb;
ALTER TABLE public.syllabus_master_catalog ADD COLUMN IF NOT EXISTS weightage_percent NUMERIC(5,2) DEFAULT 0;
ALTER TABLE public.syllabus_master_catalog ADD COLUMN IF NOT EXISTS expected_questions INTEGER DEFAULT 1;
ALTER TABLE public.syllabus_master_catalog ADD COLUMN IF NOT EXISTS is_high_yield BOOLEAN DEFAULT false;
ALTER TABLE public.syllabus_master_catalog ADD COLUMN IF NOT EXISTS formula_sheet_available BOOLEAN DEFAULT true;
ALTER TABLE public.syllabus_master_catalog ADD COLUMN IF NOT EXISTS topics JSONB NOT NULL DEFAULT '[]'::jsonb;

-- 4. LEGACY / COMPATIBILITY SYLLABUS CHAPTERS TABLE
CREATE TABLE IF NOT EXISTS public.syllabus_chapters (
    id TEXT PRIMARY KEY,
    subject TEXT NOT NULL DEFAULT 'Physics',
    name TEXT NOT NULL DEFAULT '',
    label TEXT,
    standard_class TEXT NOT NULL DEFAULT 'Class 12',
    target_exam TEXT DEFAULT 'JEE Main',
    expected_questions INTEGER DEFAULT 1,
    is_high_yield BOOLEAN DEFAULT false,
    formula_sheet_available BOOLEAN DEFAULT true,
    weightage_percent NUMERIC DEFAULT 0,
    topics JSONB DEFAULT '[]'::jsonb,
    status TEXT DEFAULT 'Not Started',
    created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now())
);

ALTER TABLE public.syllabus_chapters ADD COLUMN IF NOT EXISTS label TEXT;
ALTER TABLE public.syllabus_chapters ADD COLUMN IF NOT EXISTS name TEXT;
ALTER TABLE public.syllabus_chapters ADD COLUMN IF NOT EXISTS target_exam TEXT DEFAULT 'JEE Main';
ALTER TABLE public.syllabus_chapters ADD COLUMN IF NOT EXISTS expected_questions INTEGER DEFAULT 1;

-- 5. STUDENT PROGRESS & TRACKING TABLE
CREATE TABLE IF NOT EXISTS public.student_syllabus_progress (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id TEXT NOT NULL,
    chapter_id TEXT NOT NULL,
    topic_id TEXT NOT NULL,
    completed BOOLEAN DEFAULT false,
    completed_at TIMESTAMPTZ,
    last_revised_at TIMESTAMPTZ,
    revision_count INTEGER DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()),
    CONSTRAINT uq_student_syllabus_topic UNIQUE(student_id, chapter_id, topic_id)
);

CREATE TABLE IF NOT EXISTS public.student_syllabus_records (
    id TEXT PRIMARY KEY,
    student_id TEXT,
    standard_class TEXT DEFAULT 'Class 12',
    target_exam TEXT DEFAULT 'JEE Main',
    subject_progress JSONB DEFAULT '{}'::jsonb,
    chapters JSONB DEFAULT '[]'::jsonb,
    created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now())
);

-- 6. INDEXES FOR HIGH-SPEED QUERYING
CREATE INDEX IF NOT EXISTS idx_syllabus_catalog_lookup 
    ON public.syllabus_master_catalog (subject, standard_class);

CREATE INDEX IF NOT EXISTS idx_student_syllabus_lookup 
    ON public.student_syllabus_progress (student_id, chapter_id);

CREATE INDEX IF NOT EXISTS idx_exam_options_active 
    ON public.exam_options (is_active, sort_order);

-- 7. ROW LEVEL SECURITY (RLS) POLICIES
ALTER TABLE public.exam_options ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.class_options ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.syllabus_master_catalog ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.syllabus_chapters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_syllabus_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_syllabus_records ENABLE ROW LEVEL SECURITY;

-- Public Read Policies
DROP POLICY IF EXISTS "Public read exam options" ON public.exam_options;
CREATE POLICY "Public read exam options" ON public.exam_options FOR SELECT USING (true);

DROP POLICY IF EXISTS "Public read class options" ON public.class_options;
CREATE POLICY "Public read class options" ON public.class_options FOR SELECT USING (true);

DROP POLICY IF EXISTS "Public read syllabus catalog" ON public.syllabus_master_catalog;
CREATE POLICY "Public read syllabus catalog" ON public.syllabus_master_catalog FOR SELECT USING (true);

DROP POLICY IF EXISTS "Public read syllabus chapters" ON public.syllabus_chapters;
CREATE POLICY "Public read syllabus chapters" ON public.syllabus_chapters FOR SELECT USING (true);

-- Staff Management Policies
DROP POLICY IF EXISTS "Staff manage syllabus catalog" ON public.syllabus_master_catalog;
CREATE POLICY "Staff manage syllabus catalog" ON public.syllabus_master_catalog FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Staff manage syllabus chapters" ON public.syllabus_chapters;
CREATE POLICY "Staff manage syllabus chapters" ON public.syllabus_chapters FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Staff manage exam options" ON public.exam_options;
CREATE POLICY "Staff manage exam options" ON public.exam_options FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Staff manage class options" ON public.class_options;
CREATE POLICY "Staff manage class options" ON public.class_options FOR ALL USING (true) WITH CHECK (true);

-- Student Progress Policies (Safe Text UID Cast)
DROP POLICY IF EXISTS "Students manage own progress" ON public.student_syllabus_progress;
CREATE POLICY "Students manage own progress" ON public.student_syllabus_progress FOR ALL 
USING (auth.uid() IS NULL OR student_id::text = auth.uid()::text)
WITH CHECK (auth.uid() IS NULL OR student_id::text = auth.uid()::text);

DROP POLICY IF EXISTS "Students manage own records" ON public.student_syllabus_records;
CREATE POLICY "Students manage own records" ON public.student_syllabus_records FOR ALL 
USING (auth.uid() IS NULL OR student_id::text = auth.uid()::text)
WITH CHECK (auth.uid() IS NULL OR student_id::text = auth.uid()::text);

-- 8. SEED STANDARD EXAM PRESETS (With both 'label' and 'name' populated)
INSERT INTO public.exam_options (id, label, name, category, standard_classes, is_active, sort_order)
VALUES
    ('jee-main', 'JEE Main', 'JEE Main', 'Engineering', '["Class 11", "Class 12", "Dropper"]'::jsonb, true, 1),
    ('neet-ug', 'NEET UG', 'NEET UG', 'Medical', '["Class 11", "Class 12", "Dropper"]'::jsonb, true, 2),
    ('cbse-12', 'CBSE Class 12', 'CBSE Class 12', 'Board', '["Class 12"]'::jsonb, true, 3),
    ('cbse-10', 'CBSE Class 10', 'CBSE Class 10', 'Board', '["Class 10"]'::jsonb, true, 4),
    ('cuet-ug', 'CUET UG', 'CUET UG', 'University', '["Class 12"]'::jsonb, true, 5),
    ('wbjee', 'WBJEE', 'WBJEE', 'Engineering', '["Class 11", "Class 12"]'::jsonb, true, 6),
    ('bitsat', 'BITSAT', 'BITSAT', 'Engineering', '["Class 11", "Class 12"]'::jsonb, true, 7),
    ('foundation-9', 'Foundation Class 9', 'Foundation Class 9', 'Foundation', '["Class 9"]'::jsonb, true, 8)
ON CONFLICT (id) DO UPDATE SET
    label = COALESCE(EXCLUDED.label, EXCLUDED.name, exam_options.label),
    name = COALESCE(EXCLUDED.name, EXCLUDED.label, exam_options.name),
    category = EXCLUDED.category,
    standard_classes = EXCLUDED.standard_classes,
    is_active = EXCLUDED.is_active,
    sort_order = EXCLUDED.sort_order;

-- 9. SEED STANDARD CLASS PRESETS (With both 'label' and 'name' populated)
INSERT INTO public.class_options (id, label, name, sort_order)
VALUES
    ('class-9', 'Class 9', 'Class 9', 1),
    ('class-10', 'Class 10', 'Class 10', 2),
    ('class-11', 'Class 11', 'Class 11', 3),
    ('class-12', 'Class 12', 'Class 12', 4),
    ('dropper', 'Dropper / Repeater', 'Dropper / Repeater', 5)
ON CONFLICT (id) DO UPDATE SET
    label = COALESCE(EXCLUDED.label, EXCLUDED.name, class_options.label),
    name = COALESCE(EXCLUDED.name, EXCLUDED.label, class_options.name),
    sort_order = EXCLUDED.sort_order;

-- 10. SEED MASTER SYLLABUS CHAPTERS & MICRO-TOPICS
-- Physics Class 12: Ray Optics
INSERT INTO public.syllabus_master_catalog (id, label, name, subject, standard_class, target_exams, weightage_percent, is_high_yield, expected_questions, formula_sheet_available, topics)
VALUES (
    'ch_phy_optics', 'Ray Optics & Optical Instruments', 'Ray Optics & Optical Instruments', 'Physics', 'Class 12',
    '["JEE Main", "NEET UG", "CBSE Class 12", "WBJEE"]'::jsonb,
    8.0, true, 2, true,
    '[
        {"id": "top_opt_1", "name": "Reflection & Spherical Mirrors", "difficulty": "Easy", "syllabusStatus": "in"},
        {"id": "top_opt_2", "name": "Refraction at Plane Surfaces & Total Internal Reflection (TIR)", "difficulty": "Medium", "syllabusStatus": "in"},
        {"id": "top_opt_3", "name": "Lens Maker Formula & Combination of Thin Lenses", "difficulty": "Medium", "syllabusStatus": "in"},
        {"id": "top_opt_4", "name": "Prism Dispersion & Angle of Minimum Deviation", "difficulty": "Medium", "syllabusStatus": "in"},
        {"id": "top_opt_5", "name": "Compound Microscope & Astronomical Telescope Magnification", "difficulty": "Hard", "syllabusStatus": "in"}
    ]'::jsonb
) ON CONFLICT (id) DO UPDATE SET
    label = COALESCE(EXCLUDED.label, EXCLUDED.name, syllabus_master_catalog.label),
    name = COALESCE(EXCLUDED.name, EXCLUDED.label, syllabus_master_catalog.name),
    weightage_percent = EXCLUDED.weightage_percent,
    topics = EXCLUDED.topics;

-- Physics Class 12: Electrostatics
INSERT INTO public.syllabus_master_catalog (id, label, name, subject, standard_class, target_exams, weightage_percent, is_high_yield, expected_questions, formula_sheet_available, topics)
VALUES (
    'ch_phy_electro', 'Electrostatics & Electric Potential', 'Electrostatics & Electric Potential', 'Physics', 'Class 12',
    '["JEE Main", "NEET UG", "CBSE Class 12", "BITSAT"]'::jsonb,
    9.0, true, 2, true,
    '[
        {"id": "top_elc_1", "name": "Coulombs Law & Superposition Principle", "difficulty": "Easy", "syllabusStatus": "in"},
        {"id": "top_elc_2", "name": "Electric Field Lines & Flux via Gauss Theorem", "difficulty": "Medium", "syllabusStatus": "in"},
        {"id": "top_elc_3", "name": "Electric Potential & Dipole in External Field", "difficulty": "Medium", "syllabusStatus": "in"},
        {"id": "top_elc_4", "name": "Capacitance & Dielectric Polarisation", "difficulty": "Hard", "syllabusStatus": "in"}
    ]'::jsonb
) ON CONFLICT (id) DO UPDATE SET
    label = COALESCE(EXCLUDED.label, EXCLUDED.name, syllabus_master_catalog.label),
    name = COALESCE(EXCLUDED.name, EXCLUDED.label, syllabus_master_catalog.name),
    weightage_percent = EXCLUDED.weightage_percent,
    topics = EXCLUDED.topics;

-- Chemistry Class 12: Chemical Kinetics
INSERT INTO public.syllabus_master_catalog (id, label, name, subject, standard_class, target_exams, weightage_percent, is_high_yield, expected_questions, formula_sheet_available, topics)
VALUES (
    'ch_chem_kinetics', 'Chemical Kinetics', 'Chemical Kinetics', 'Chemistry', 'Class 12',
    '["JEE Main", "NEET UG", "CBSE Class 12"]'::jsonb,
    7.0, true, 2, true,
    '[
        {"id": "top_kin_1", "name": "Rate Law, Order and Molecularity of Reaction", "difficulty": "Easy", "syllabusStatus": "in"},
        {"id": "top_kin_2", "name": "Integrated Rate Equation: Zero and First Order", "difficulty": "Medium", "syllabusStatus": "in"},
        {"id": "top_kin_3", "name": "Half Life Calculation & Pseudo First Order Reactions", "difficulty": "Medium", "syllabusStatus": "in"},
        {"id": "top_kin_4", "name": "Arrhenius Equation & Activation Energy Curves", "difficulty": "Hard", "syllabusStatus": "in"}
    ]'::jsonb
) ON CONFLICT (id) DO UPDATE SET
    label = COALESCE(EXCLUDED.label, EXCLUDED.name, syllabus_master_catalog.label),
    name = COALESCE(EXCLUDED.name, EXCLUDED.label, syllabus_master_catalog.name),
    weightage_percent = EXCLUDED.weightage_percent,
    topics = EXCLUDED.topics;

-- Mathematics Class 12: Integrals
INSERT INTO public.syllabus_master_catalog (id, label, name, subject, standard_class, target_exams, weightage_percent, is_high_yield, expected_questions, formula_sheet_available, topics)
VALUES (
    'ch_math_integrals', 'Definite & Indefinite Integrals', 'Definite & Indefinite Integrals', 'Mathematics', 'Class 12',
    '["JEE Main", "WBJEE", "BITSAT", "CBSE Class 12"]'::jsonb,
    11.0, true, 3, true,
    '[
        {"id": "top_int_1", "name": "Integration by Substitution & Partial Fractions", "difficulty": "Easy", "syllabusStatus": "in"},
        {"id": "top_int_2", "name": "Integration by Parts (ILATE Rule)", "difficulty": "Medium", "syllabusStatus": "in"},
        {"id": "top_int_3", "name": "Properties of Definite Integrals (Kings Property)", "difficulty": "Hard", "syllabusStatus": "in"},
        {"id": "top_int_4", "name": "Leibnitz Rule of Differentiation under Integral Sign", "difficulty": "Hard", "syllabusStatus": "in"}
    ]'::jsonb
) ON CONFLICT (id) DO UPDATE SET
    label = COALESCE(EXCLUDED.label, EXCLUDED.name, syllabus_master_catalog.label),
    name = COALESCE(EXCLUDED.name, EXCLUDED.label, syllabus_master_catalog.name),
    weightage_percent = EXCLUDED.weightage_percent,
    topics = EXCLUDED.topics;

-- Biology Class 12: Molecular Basis of Inheritance
INSERT INTO public.syllabus_master_catalog (id, label, name, subject, standard_class, target_exams, weightage_percent, is_high_yield, expected_questions, formula_sheet_available, topics)
VALUES (
    'ch_bio_molecular', 'Molecular Basis of Inheritance', 'Molecular Basis of Inheritance', 'Biology', 'Class 12',
    '["NEET UG", "CBSE Class 12", "CUET UG"]'::jsonb,
    12.0, true, 4, false,
    '[
        {"id": "top_bio_1", "name": "DNA Structure & Search for Genetic Material", "difficulty": "Easy", "syllabusStatus": "in"},
        {"id": "top_bio_2", "name": "Semi-Conservative DNA Replication (Meselson-Stahl)", "difficulty": "Medium", "syllabusStatus": "in"},
        {"id": "top_bio_3", "name": "Transcription in Prokaryotes & Eukaryotes", "difficulty": "Hard", "syllabusStatus": "in"},
        {"id": "top_bio_4", "name": "Genetic Code, Wobble Hypothesis & Translation", "difficulty": "Hard", "syllabusStatus": "in"},
        {"id": "top_bio_5", "name": "Regulation of Gene Expression: Lac Operon", "difficulty": "Hard", "syllabusStatus": "in"}
    ]'::jsonb
) ON CONFLICT (id) DO UPDATE SET
    label = COALESCE(EXCLUDED.label, EXCLUDED.name, syllabus_master_catalog.label),
    name = COALESCE(EXCLUDED.name, EXCLUDED.label, syllabus_master_catalog.name),
    weightage_percent = EXCLUDED.weightage_percent,
    topics = EXCLUDED.topics;
