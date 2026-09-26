-- ============================================================================
-- 042_profile_directory_signed_in_only.sql
-- ============================================================================
-- Student directory ab sirf signed-in logon ko dikhega, internet ko nahi.
--
-- PROBLEM:
--   `profile_select_dir` policy `USING (true)` ke saath **anon** aur
--   authenticated dono ko di gayi thi, aur `profiles` par anon ke paas
--   column-level SELECT grants the:
--       id, name, role, school_connect_id, avatar, standard_class,
--       institution_id, institution_name, linked_child_ids
--   anon key browser bundle me hoti hai (hona bhi chahiye), matlab bina login
--   kiye koi bhi seedha
--       GET /rest/v1/profiles?select=name,school_connect_id,standard_class,institution_name
--   maar kar poori directory utha sakta tha: har bachche ka naam, class,
--   school aur uska School-Connect ID. Yeh ID hi parent-link / friend-request
--   / institute-invite ka capability code hai, aur `linked_child_ids` to yeh
--   bhi bata deta tha ki kaunsa parent kis bachche se juda hai. Ek K-12 app ke
--   liye yeh public listing nahi honi chahiye.
--
--   Client ka koi bhi flow anon ke roop me profiles nahi padhta --
--   classmate/teacher directory, SC-ID lookup aur khud ki preferences, teeno
--   sign-in ke baad chalte hain. Public institute directory server route
--   (/api/institutions/public) se aati hai, jo service role use karta hai.
--
-- FIX:
--   * `profile_select_dir` ab sirf `authenticated` ke liye.
--   * anon se `profiles` ka SELECT poora REVOKE (column grants bhi).
--   Signed-in users ke liye kuch nahi badla -- wahi narrow column set.
--
-- Idempotent. Baar-baar chalana safe hai.

DROP POLICY IF EXISTS "profile_select_dir" ON profiles;
CREATE POLICY "profile_select_dir" ON profiles FOR SELECT
  TO authenticated
  USING (true);

-- Column grants: anon ke saare SELECT haq wapas, authenticated ke wahi purane.
REVOKE SELECT ON public.profiles FROM anon;
GRANT SELECT (
  id, name, role, school_connect_id, avatar, standard_class,
  institution_id, institution_name, linked_child_ids
) ON public.profiles TO authenticated;

NOTIFY pgrst, 'reload schema';
