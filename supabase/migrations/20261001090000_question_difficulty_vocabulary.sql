-- ============================================================================
-- 20261001090000 — questions.difficulty / tests.difficulty: ek hi vocabulary
-- ============================================================================
--
-- BUG: Admin Console ka upload form `Easy / Moderate / Tough` likhta tha,
-- jabki baaki poora product QUESTION ke liye `Easy / Medium / Hard` padhta
-- hai (src/types.ts ka `Question.difficulty`, aur PYQ ka QuestionCard literally
-- `difficulty === 'Medium'` compare karta hai). Matlab console se bana har
-- question aisi value le kar baitha tha jise student UI pehchanti hi nahi, aur
-- console ka apna difficulty filter bhi un rows ko miss karta tha jo CSV se
-- "Medium" likh kar aayi thi. Ek column, do vocabulary, dono ek dusre se anjaan.
--
-- TEST alag object hai aur uska apna (pehle se maujood) scale hai:
-- `Test.difficulty = 'Easy' | 'Moderate' | 'Challenging'`. Composer wahan
-- "Tough" bhej raha tha — jo dono me se kisi scale me nahi hai.
--
-- FIX (code): src/lib/questionTaxonomy.ts — ek hi jagah se dono scale aur
-- unke normalizers, client aur server dono import karte hain.
--
-- FIX (data, ye file): purani rows ko canonical value pe le aao. Case-
-- insensitive match, taaki "tough"/"TOUGH"/"Tough" sab cover ho. Jo value
-- pehle se sahi hai use haath nahi lagaya jaata.
--
-- SAFE TO RUN ANYTIME: sirf UPDATE … WHERE lower(difficulty) IN (…) hai —
-- doosri baar chalane pe koi row match nahi hogi, isliye poori tarah
-- re-runnable aur idempotent.
-- ============================================================================

-- QUESTIONS → Easy / Medium / Hard
UPDATE questions SET difficulty = 'Easy'
  WHERE difficulty IS NOT NULL AND lower(trim(difficulty)) IN ('simple', 'basic', 'l1')
     OR (difficulty IS NOT NULL AND lower(trim(difficulty)) = 'easy' AND difficulty <> 'Easy');

UPDATE questions SET difficulty = 'Medium'
  WHERE difficulty IS NOT NULL
    AND lower(trim(difficulty)) IN ('moderate', 'average', 'intermediate', 'medium', 'l2')
    AND difficulty <> 'Medium';

UPDATE questions SET difficulty = 'Hard'
  WHERE difficulty IS NOT NULL
    AND lower(trim(difficulty)) IN ('tough', 'difficult', 'challenging', 'advanced', 'hard', 'l3')
    AND difficulty <> 'Hard';

-- Jo bachi — khali string ya kuch aur bakwaas — unhe scale ke beech me rakho,
-- NULL se behtar hai kyunki filter dropdown NULL ko dikha nahi sakta.
UPDATE questions SET difficulty = 'Medium'
  WHERE difficulty IS NOT NULL
    AND difficulty NOT IN ('Easy', 'Medium', 'Hard');

-- TESTS → Easy / Moderate / Challenging (alag scale, jaan-boojh kar)
UPDATE tests SET difficulty = 'Easy'
  WHERE difficulty IS NOT NULL AND lower(trim(difficulty)) IN ('simple', 'basic')
     OR (difficulty IS NOT NULL AND lower(trim(difficulty)) = 'easy' AND difficulty <> 'Easy');

UPDATE tests SET difficulty = 'Moderate'
  WHERE difficulty IS NOT NULL
    AND lower(trim(difficulty)) IN ('medium', 'average', 'intermediate', 'moderate')
    AND difficulty <> 'Moderate';

UPDATE tests SET difficulty = 'Challenging'
  WHERE difficulty IS NOT NULL
    AND lower(trim(difficulty)) IN ('tough', 'hard', 'difficult', 'challenging')
    AND difficulty <> 'Challenging';

UPDATE tests SET difficulty = 'Moderate'
  WHERE difficulty IS NOT NULL
    AND difficulty NOT IN ('Easy', 'Moderate', 'Challenging');

-- Junk years ("20233" jaisa typo) ko NULL karo — ek galat year row ko har
-- year filter se bahar rakhta hai, aur "koi year nahi" zyada sach hai.
UPDATE questions SET year = NULL
  WHERE year IS NOT NULL AND (year < 1950 OR year > EXTRACT(YEAR FROM now())::int + 2);

NOTIFY pgrst, 'reload schema';
