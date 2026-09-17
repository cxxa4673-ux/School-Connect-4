-- ============================================================================
-- APPLY_CHAT_SYNC_FIX_NOW.sql — "Sync issue: chats" banner hatane ka EK-HI kadam
-- ============================================================================
--
-- KAB chalayein: jab app me ye banner dikhe
--
--     ⚠️ Sync issue: chats — FULL JOIN is only supported with merge-joinable
--        or hash-joinable join conditions. Shown data may be cached. Your work
--        is safe on this device.
--
-- Ya jab chat doosre device par sync na ho (naya conversation server par pahunch
-- hi na raha ho).
--
-- KAISE chalayein (2 minute):
--   1. Supabase dashboard → apna project → SQL Editor → New query
--   2. Is file ka POORA content copy karke paste karo
--   3. Run (Ctrl/Cmd + Enter)
--   4. Niche 'VERIFY' wali grid dekho — har row ka `got` = `expected` hona
--      chahiye, aur `PROOF` section ke NOTICE me "8/8" aana chahiye.
--   5. App me banner ke "Retry" par click karo (ya page refresh) → banner gaya.
--
-- YE FILE KYA KARTI HAI
--   * `chat_channels.institution_id` column pakka karti hai (021/024 na chali ho
--     to bhi ye file kaam karegi)
--   * `stamp_channel_institution()` function ko THEEK karti hai — ye hi asli bug
--     hai (migrations 021/024 aur purani dashboard_setup.sql me galat body thi)
--   * pehle se galat stamp ho chuki rows ko dobara sahi karti hai
--   * end me ek PROOF block jo temp table par trigger 8 baar chalata hai
--
-- BUG KYA THA (ek line me)
--   Purani body me `profiles t FULL JOIN profiles m ON m.id = NEW.moderator_id`
--   tha. plpgsql me `NEW.moderator_id` ek PARAMETER hai, `profiles t` ka column
--   nahi — isliye join ki ON clause sirf EK table ko chhooti thi, yani join ki
--   koi condition hi nahi thi. Postgres ise sirf nested loop me chala sakta hai:
--   pehli 5 baar wo chalta hai (aur GALAT school stamp karta hai — moderator ke
--   channel par kisi random teacher ka school), 6th execution se plpgsql generic
--   plan par jata hai aur tab se HAR chat_channels write ERROR deta hai. Isliye
--   chat "pehle chal raha tha, phir band ho gaya" lagta hai.
--   Theek: do primary-key scalar sub-query, koi join hi nahi.
--
-- SURAKSHA
--   * Poori tarah idempotent (IF NOT EXISTS / CREATE OR REPLACE / DROP IF EXISTS)
--     — do baar chalane se kuch nahi bigdega, koi data delete nahi hota.
--   * Koi RLS policy change nahi hoti, koi table/column DROP nahi hota.
--   * PROOF block ek TEMP table use karta hai (session ke saath khud ud jati
--     hai). Asli `chat_channels` me koi test row NAHI daali jati — wo table
--     realtime publication me hai aur use har user padh sakta hai, isliye wahan
--     dummy row dikhna bhi nahi chahiye.
--   * Isme koi secret nahi hai; ise SQL Editor me hi chalayein (anon key se DDL
--     nahi chalta).
-- ============================================================================


-- ----------------------------------------------------------------------------
-- 0. Guard — base schema missing ho to samajhne layak error do
-- ----------------------------------------------------------------------------
DO $$
BEGIN
  IF to_regclass('public.chat_channels') IS NULL OR to_regclass('public.profiles') IS NULL THEN
    RAISE EXCEPTION
      '`chat_channels` ya `profiles` table nahi mili — pehle base schema run karo (supabase/dashboard_setup.sql), phir ye file dobara chalao.';
  END IF;
END $$;


-- ----------------------------------------------------------------------------
-- 1. Column pakka karo (021/024 is project par na chali ho to yahi banayega)
-- ----------------------------------------------------------------------------
ALTER TABLE chat_channels
  ADD COLUMN IF NOT EXISTS institution_id text;

COMMENT ON COLUMN chat_channels.institution_id IS
  'Owning institution of the channel, denormalised for client-side staff scoping. NULL = not a school channel (peer DM / doubt thread).';


-- ----------------------------------------------------------------------------
-- 2. Function + trigger — ASLI FIX
-- ----------------------------------------------------------------------------
-- SECURITY DEFINER jaan-boojh kar NAHI lagaya: ye function sirf `profiles`
-- padhta hai, jo `authenticated` waise bhi padh sakta hai.
CREATE OR REPLACE FUNCTION public.stamp_channel_institution()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_inst text;
BEGIN
  -- Channel ka school: assigned teacher ka, warna moderator ka.
  -- Do scalar sub-query (dono primary-key lookup) — koi JOIN nahi, isliye
  -- planner ke paas reject karne layak kuch nahi aur galat stamp hone ka raasta
  -- bhi nahi. NULL ek sahi jawab hai: peer DM / doubt thread kisi school ka
  -- nahi hota.
  SELECT COALESCE(
           (SELECT p.institution_id FROM profiles p WHERE p.id = NEW.teacher_id),
           (SELECT p.institution_id FROM profiles p WHERE p.id = NEW.moderator_id)
         )
    INTO v_inst;
  NEW.institution_id := v_inst;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_stamp_channel_institution ON chat_channels;
CREATE TRIGGER trg_stamp_channel_institution
  BEFORE INSERT OR UPDATE OF teacher_id, moderator_id ON chat_channels
  FOR EACH ROW EXECUTE FUNCTION public.stamp_channel_institution();

CREATE INDEX IF NOT EXISTS idx_chat_channels_institution
  ON chat_channels (institution_id)
  WHERE institution_id IS NOT NULL;


-- ----------------------------------------------------------------------------
-- 3. Purani galat rows theek karo
-- ----------------------------------------------------------------------------
-- Wahi rule, set-based: teacher ka school, warna moderator ka, warna NULL.
-- `IS DISTINCT FROM` ki wajah se sirf zaroori rows hi update hoti hain.
UPDATE chat_channels c
   SET institution_id = v.institution_id
  FROM (
    SELECT ch.id,
           COALESCE(t.institution_id, m.institution_id) AS institution_id
      FROM chat_channels ch
      LEFT JOIN profiles t ON t.id = ch.teacher_id
      LEFT JOIN profiles m ON m.id = ch.moderator_id
  ) v
 WHERE v.id = c.id
   AND c.institution_id IS DISTINCT FROM v.institution_id;


-- ----------------------------------------------------------------------------
-- 4. PROOF — trigger ko 8 baar chalao (6th execution generic plan hota hai,
--    yani wahi point jahan purana function marta tha) — TEMP table par, asli
--    chat_channels ko chhue bina.
-- ----------------------------------------------------------------------------
DO $$
DECLARE
  v_ok    integer := 0;
  v_fail  integer := 0;
  v_t     text;
  v_i     integer;
BEGIN
  CREATE TEMP TABLE IF NOT EXISTS _fix_probe (
    id text PRIMARY KEY,
    teacher_id text,
    moderator_id text,
    institution_id text
  ) ON COMMIT DROP;

  -- Wahi trigger function, probe table par.
  DROP TRIGGER IF EXISTS _fix_probe_trg ON _fix_probe;
  CREATE TRIGGER _fix_probe_trg
    BEFORE INSERT OR UPDATE OF teacher_id, moderator_id ON _fix_probe
    FOR EACH ROW EXECUTE FUNCTION public.stamp_channel_institution();

  -- Ek teacher aur ek moderator chuno jo asal me maujood hain.
  SELECT p.id INTO v_t FROM profiles p WHERE p.institution_id IS NOT NULL LIMIT 1;

  FOR v_i IN 1..8 LOOP
    BEGIN
      INSERT INTO _fix_probe (id, teacher_id, moderator_id)
        VALUES ('probe_' || v_i, v_t, NULL);
      v_ok := v_ok + 1;
    EXCEPTION WHEN OTHERS THEN
      v_fail := v_fail + 1;
      RAISE WARNING 'probe insert #% failed: %', v_i, SQLERRM;
    END;
  END LOOP;

  IF v_fail = 0 THEN
    RAISE NOTICE 'PROOF PASS: %/8 channel writes succeeded through the trigger (generic plan included).', v_ok;
  ELSE
    RAISE WARNING 'PROOF FAIL: %/8 writes failed — is file ko poora run kiya? Function definition VERIFY grid me dekho.', v_fail;
  END IF;
END;
$$;


-- ============================================================================
-- VERIFY — har row ka `got` = `expected` hona chahiye
-- ============================================================================
SELECT
  'function exists'          AS thing,
  (SELECT count(*)::text FROM pg_proc p
     JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname='public' AND p.proname='stamp_channel_institution') AS got,
  '1' AS expected
UNION ALL SELECT 'function body has no FULL JOIN',
  (SELECT CASE WHEN pg_get_functiondef('public.stamp_channel_institution()'::regprocedure)
                    ILIKE '%FULL JOIN%' THEN 'STILL BROKEN' ELSE 'clean' END),
  'clean'
UNION ALL SELECT 'trigger bound to chat_channels',
  (SELECT count(*)::text FROM pg_trigger
    WHERE tgname='trg_stamp_channel_institution' AND NOT tgisinternal
      AND tgrelid='public.chat_channels'::regclass),
  '1'
UNION ALL SELECT 'column institution_id',
  (SELECT count(*)::text FROM information_schema.columns
    WHERE table_schema='public' AND table_name='chat_channels'
      AND column_name='institution_id'),
  '1'
UNION ALL SELECT 'index idx_chat_channels_institution',
  (SELECT count(*)::text FROM pg_indexes
    WHERE schemaname='public' AND indexname='idx_chat_channels_institution'),
  '1'
UNION ALL SELECT 'rows still stamped wrong',
  (SELECT count(*)::text FROM chat_channels c
    WHERE c.institution_id IS DISTINCT FROM COALESCE(
            (SELECT p.institution_id FROM profiles p WHERE p.id = c.teacher_id),
            (SELECT p.institution_id FROM profiles p WHERE p.id = c.moderator_id))),
  '0'
UNION ALL SELECT 'moderator-only rows pointing at another school',
  (SELECT count(*)::text FROM chat_channels c
     JOIN profiles m ON m.id = c.moderator_id
    WHERE c.teacher_id IS NULL
      AND m.institution_id IS NOT NULL
      AND c.institution_id IS DISTINCT FROM m.institution_id),
  '0'
ORDER BY thing;
