/*
# School-Connect: add updated_at / created_by / updated_by to major tables (issue #6)

## Why
Helps debugging + disputes: "who changed this, and when?".

## Tables
- tests
- questions
- marketplace_items
- syllabus_chapters
- exam_options
- class_options

## Note
- updated_at defaults to now() so existing rows get a sensible value.
- created_by / updated_by reference auth.users(id). They are OPTIONAL (nullable)
  so we never break inserts that don't supply them; callers may fill them.

Run after the other migrations.
*/

-- tests
ALTER TABLE tests ADD COLUMN IF NOT EXISTS updated_at timestamptz DEFAULT now();
ALTER TABLE tests ADD COLUMN IF NOT EXISTS created_by uuid REFERENCES auth.users(id);
ALTER TABLE tests ADD COLUMN IF NOT EXISTS updated_by uuid REFERENCES auth.users(id);

-- questions
ALTER TABLE questions ADD COLUMN IF NOT EXISTS updated_at timestamptz DEFAULT now();
ALTER TABLE questions ADD COLUMN IF NOT EXISTS created_by uuid REFERENCES auth.users(id);
ALTER TABLE questions ADD COLUMN IF NOT EXISTS updated_by uuid REFERENCES auth.users(id);

-- marketplace_items
ALTER TABLE marketplace_items ADD COLUMN IF NOT EXISTS updated_at timestamptz DEFAULT now();
ALTER TABLE marketplace_items ADD COLUMN IF NOT EXISTS created_by uuid REFERENCES auth.users(id);
ALTER TABLE marketplace_items ADD COLUMN IF NOT EXISTS updated_by uuid REFERENCES auth.users(id);

-- syllabus_chapters
ALTER TABLE syllabus_chapters ADD COLUMN IF NOT EXISTS updated_at timestamptz DEFAULT now();
ALTER TABLE syllabus_chapters ADD COLUMN IF NOT EXISTS created_by uuid REFERENCES auth.users(id);
ALTER TABLE syllabus_chapters ADD COLUMN IF NOT EXISTS updated_by uuid REFERENCES auth.users(id);

-- exam_options
ALTER TABLE exam_options ADD COLUMN IF NOT EXISTS updated_at timestamptz DEFAULT now();
ALTER TABLE exam_options ADD COLUMN IF NOT EXISTS created_by uuid REFERENCES auth.users(id);
ALTER TABLE exam_options ADD COLUMN IF NOT EXISTS updated_by uuid REFERENCES auth.users(id);

-- class_options
ALTER TABLE class_options ADD COLUMN IF NOT EXISTS updated_at timestamptz DEFAULT now();
ALTER TABLE class_options ADD COLUMN IF NOT EXISTS created_by uuid REFERENCES auth.users(id);
ALTER TABLE class_options ADD COLUMN IF NOT EXISTS updated_by uuid REFERENCES auth.users(id);
