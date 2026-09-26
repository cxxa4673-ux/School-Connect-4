-- ============================================================================
-- 039_parent_link_columns_locked.sql
-- ============================================================================
-- Parent↔child link columns ko browser se badalna band.
--
-- PROBLEM (privilege escalation, browser console se pahunch me):
--   `profiles.linked_child_ids` hi woh ekloata gate hai jiske bharose parent
--   apne bachche ka data padh pata hai --
--     * policy "attempt_select_parent"  (test_attempts)
--     * policy "syllabus_select_parent" (student_syllabus_records)
--   aur profile ki apni row par client ko UPDATE ka haq hai (policy
--   "profile_update_own"). Matlab: koi bhi parent account bana kar apni hi row
--   me `linked_child_ids = {SC-STU-1234}` likh de, aur us student ke saare
--   test attempts + syllabus records padh le. App khud yeh column har profile
--   save me bhejti thi, to yeh koi theoretical baat nahi thi.
--
--   Isi tarah `sent_child_requests` / `incoming_child_requests`: server
--   (/api/parent-link/*) inhe service-role se likhta hai, par client apni
--   poori profile bhejte waqt inhe stale/farzi copy se overwrite kar deta tha
--   -- student ke paas "ghost request" reh jata tha (parent ne cancel kiya to
--   sirf parent ki taraf se hata) aur accept hone ke baad bhi parent ka purana
--   `linked_child_ids` link ko chup-chaap mita sakta tha.
--
-- FIX: institution wale `guard_institution_affiliation` ka hi pattern --
-- teeno columns sirf service_role (parent-link API) badal sakta hai. Naye
-- profile INSERT me bhi yeh khali hone chahiye, warna delete+reinsert se wahi
-- escalation wapas aa jata.
--
-- Client side: `WRITABLE_COLUMNS.currentUser` se yeh teeno hata diye gaye hain,
-- isliye normal profile save (naam, avatar, target exam...) pehle jaisa chalta
-- rahega -- woh in columns ko chhoota hi nahi.
--
-- Idempotent. Baar-baar chalana safe hai.

CREATE OR REPLACE FUNCTION public.guard_child_link_columns()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
DECLARE empty_ids boolean;
BEGIN
  -- Server (service-role key) aur DB owner par koi rok nahi: parent-link
  -- endpoints wahin se dono profile rows likhte hain.
  IF auth.role() = 'service_role' OR current_user IN ('postgres', 'supabase_admin') THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    empty_ids := coalesce(array_length(NEW.linked_child_ids, 1), 0) = 0;
    IF NOT empty_ids
       OR coalesce(NEW.sent_child_requests, '[]'::jsonb) <> '[]'::jsonb
       OR coalesce(NEW.incoming_child_requests, '[]'::jsonb) <> '[]'::jsonb THEN
      RAISE EXCEPTION 'Use parent link API';
    END IF;
  ELSE
    IF NEW.linked_child_ids IS DISTINCT FROM OLD.linked_child_ids
       OR NEW.sent_child_requests IS DISTINCT FROM OLD.sent_child_requests
       OR NEW.incoming_child_requests IS DISTINCT FROM OLD.incoming_child_requests THEN
      RAISE EXCEPTION 'Use parent link API';
    END IF;
  END IF;

  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS guard_child_link_columns ON public.profiles;
CREATE TRIGGER guard_child_link_columns
  BEFORE INSERT OR UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.guard_child_link_columns();

NOTIFY pgrst, 'reload schema';
