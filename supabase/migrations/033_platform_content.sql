-- ============================================================================
-- Migration 033 — PLATFORM CONTENT (real marketplace + official content)
--
-- Marketplace ab DEMO nahi hai: jo teacher/admin publish kare wo REAL rows
-- hain, audience-scoped (teacher ka content uske school ke students ko,
-- platform ka content sabko), aur official/featured flags ke saath.
-- ============================================================================

-- marketplace_items: rich content + audience scoping + official flags
ALTER TABLE public.marketplace_items ADD COLUMN IF NOT EXISTS description text DEFAULT '';
ALTER TABLE public.marketplace_items ADD COLUMN IF NOT EXISTS topics jsonb DEFAULT '[]';
ALTER TABLE public.marketplace_items ADD COLUMN IF NOT EXISTS sections jsonb DEFAULT '[]';
-- Optional subject tag — Study Repository ka subject filter isi pe chalta hai.
ALTER TABLE public.marketplace_items ADD COLUMN IF NOT EXISTS subject text DEFAULT '';
-- 'all' = har student ko dikhe · 'institution' = sirf isi school/coaching ke
ALTER TABLE public.marketplace_items ADD COLUMN IF NOT EXISTS audience text DEFAULT 'all';
ALTER TABLE public.marketplace_items ADD COLUMN IF NOT EXISTS institution_id text DEFAULT '';
ALTER TABLE public.marketplace_items ADD COLUMN IF NOT EXISTS is_official boolean DEFAULT false;
ALTER TABLE public.marketplace_items ADD COLUMN IF NOT EXISTS featured boolean DEFAULT false;

CREATE INDEX IF NOT EXISTS idx_marketplace_audience
  ON public.marketplace_items (audience, institution_id);

-- institution_profile: platform admin directory me kisi institute ko
-- FEATURED kar sakta hai (search me sabse upar).
ALTER TABLE public.institution_profile ADD COLUMN IF NOT EXISTS featured boolean DEFAULT false;

NOTIFY pgrst, 'reload schema';
