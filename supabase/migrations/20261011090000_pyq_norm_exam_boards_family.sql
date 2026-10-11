-- ---------------------------------------------------------------------------
-- pyq_norm_exam: Boards family (mirrors src/lib/pyqExamMatch.ts).
--
-- The picker offers one "Boards" exam, but papers authored earlier carry the
-- per-class labels ('CBSE Class 10/11/12'). The client normaliser folds all
-- of them into one key; the server function used in `pyq_bank_stubs` /
-- `pyq_bank_version` did not, so a Boards student's compact bank feed came
-- back EMPTY while the explorer's client-side match would have shown them.
-- Keep both normalisers identical.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.pyq_norm_exam(p text)
RETURNS text
LANGUAGE sql
IMMUTABLE
PARALLEL SAFE
SET search_path = public
AS $$
  SELECT CASE n
    WHEN 'neet' THEN 'neetug'
    WHEN 'aipmt' THEN 'neetug'
    WHEN 'jee' THEN 'jeemain'
    WHEN 'jeemains' THEN 'jeemain'
    WHEN 'mains' THEN 'jeemain'
    WHEN 'advance' THEN 'jeeadvance'
    WHEN 'jeeadvanced' THEN 'jeeadvance'
    WHEN 'advanced' THEN 'jeeadvance'
    WHEN 'board' THEN 'boards'
    WHEN 'cbse' THEN 'boards'
    WHEN 'cbseboards' THEN 'boards'
    WHEN 'cbseclass10' THEN 'boards'
    WHEN 'cbseclass11' THEN 'boards'
    WHEN 'cbseclass12' THEN 'boards'
    ELSE n END
  FROM (SELECT regexp_replace(lower(coalesce(p, '')), '[^a-z0-9]', '', 'g') AS n) s;
$$;

NOTIFY pgrst, 'reload schema';
