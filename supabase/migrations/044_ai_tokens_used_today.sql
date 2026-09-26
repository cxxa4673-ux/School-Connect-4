-- ============================================================================
-- 044_ai_tokens_used_today.sql
-- ============================================================================
-- Daily AI token cap ab poore din ka hisaab ginta hai, sirf pehli 1000 rows ka
-- nahi.
--
-- PROBLEM:
--   `ai_usage_log` append-only hai (migration 012 UPDATE mana karti hai), yaani
--   har AI call ki ek row. Server cap check karne ke liye rows ko padh kar khud
--   jodta tha:
--       from('ai_usage_log').select('tokens_used').eq(...)   -> reduce(sum)
--   PostgREST har response par max-rows (Supabase par 1000) lagata hai, aur
--   client se ise badhaya nahi ja sakta. Matlab jis user ne aaj 1000 se zyada
--   AI call ki (chhoti-chhoti calls: explain, revision, flashcards…), uska
--   total chup-chaap kat kar aata tha — cap us din ke liye bekaar ho jata.
--
-- FIX:
--   Ginti database me hi ho. SECURITY DEFINER isliye ki `ai_usage_log` par
--   client ko SELECT nahi hai (aur hona bhi nahi chahiye) -- yeh function sirf
--   service_role (server) chalata hai.
--   Din ka key server hi bhejta hai (`todayStr()` server-local hai, aur rows
--   bhi usi se likhi jati hain) -- warna UTC/local ka farq aadhi raat ke aas
--   paas galat jawab deta.
--
-- Idempotent. Baar-baar chalana safe hai.

CREATE OR REPLACE FUNCTION public.ai_tokens_used_today(p_user_id text, p_date text)
RETURNS integer
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT coalesce(sum(coalesce(tokens_used, 0)), 0)::integer
    FROM public.ai_usage_log
   WHERE user_id = p_user_id
     AND date = p_date;
$$;

REVOKE ALL ON FUNCTION public.ai_tokens_used_today(text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.ai_tokens_used_today(text, text) TO service_role;

NOTIFY pgrst, 'reload schema';
