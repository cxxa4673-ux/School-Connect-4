-- ============================================================================
-- 20261009100000 — Lock platform-owned question-bank rows
-- ============================================================================
--
-- WHY
-- ---
-- Question-bank content (the NEET-UG / AIPMT PYQ bank, JEE Main, WBJEE) is platform
-- content, but the installer writes it under the installing staff account: dated
-- NEET rows need a real author profile (require_dated_neet_pyq_details), and the
-- bank papers are attributed the same way. That made the installer the owner of
-- shared rows, which caused two gaps:
--   • the author branch of the tests/questions UPDATE and DELETE policies
--     (migration 031) let that one account edit or delete rows that every
--     institution's students read;
--   • account deletion (DELETE /api/auth/account) removed every test and
--     question the account authored, bank rows included.
--
-- WHAT
-- ----
-- Bank rows are marked platform_owned. RESTRICTIVE policies block INSERT, UPDATE
-- and DELETE on them for every role that goes through RLS (TO public: anon and
-- authenticated). A restrictive policy is ANDed with every permissive policy, so
-- it overrides the author branch without changing it. The service role has
-- BYPASSRLS, so the account wipe and the admin purge skip platform_owned rows in code.
--
-- Installing or re-installing a bank still works, because the installer uses the
-- service role. To change bank content, reinstall the bank.
--
-- ORDER: run this migration BEFORE deploying the server build that writes or
-- filters on platform_owned. Idempotent. Safe to re-run.
-- ============================================================================

ALTER TABLE public.tests     ADD COLUMN IF NOT EXISTS platform_owned boolean NOT NULL DEFAULT false;
ALTER TABLE public.questions ADD COLUMN IF NOT EXISTS platform_owned boolean NOT NULL DEFAULT false;

-- Flag rows the installer already wrote. The NEET bank is matched by its own id
-- namespace (`neet-pyq-…`); no other code path writes that prefix.
UPDATE public.tests
   SET platform_owned = true
 WHERE platform_owned = false
   AND id LIKE 'neet-pyq-%';

UPDATE public.questions
   SET platform_owned = true
 WHERE platform_owned = false
   AND exam_type = 'NEET UG'
   AND (id LIKE 'neet-pyq-%' OR test_id LIKE 'neet-pyq-%');

-- The other bundled banks (install-bundle.json: JEE Main 2025/2026, WBJEE 2009-2025)
-- were installed the same way, so their tests carry the installer's id too. Their ids
-- are fixed by the bundle, so they are matched exactly, not by prefix.
UPDATE public.tests
   SET platform_owned = true
 WHERE platform_owned = false
   AND id IN (
  'pyq-jee-main-2025-01-22-s1',
  'pyq-jee-main-2025-01-22-s2',
  'pyq-jee-main-2026-04-02-s1',
  'pyq-jee-main-2026-04-02-s2',
  'pyq-jee-main-2026-04-04-s1',
  'wbjee-2009-pyq',
  'wbjee-2010-pyq',
  'wbjee-2011-pyq',
  'wbjee-2012-pyq',
  'wbjee-2013-pyq',
  'wbjee-2014-pyq',
  'wbjee-2015-pyq',
  'wbjee-2016-pyq',
  'wbjee-2017-pyq',
  'wbjee-2018-pyq',
  'wbjee-2019-pyq',
  'wbjee-2020-pyq',
  'wbjee-2021-pyq',
  'wbjee-2022-pyq',
  'wbjee-2023-pyq',
  'wbjee-2024-pyq',
  'wbjee-2025-pyq'
  );

UPDATE public.questions
   SET platform_owned = true
 WHERE platform_owned = false
   AND test_id IN (
  'pyq-jee-main-2025-01-22-s1',
  'pyq-jee-main-2025-01-22-s2',
  'pyq-jee-main-2026-04-02-s1',
  'pyq-jee-main-2026-04-02-s2',
  'pyq-jee-main-2026-04-04-s1',
  'wbjee-2009-pyq',
  'wbjee-2010-pyq',
  'wbjee-2011-pyq',
  'wbjee-2012-pyq',
  'wbjee-2013-pyq',
  'wbjee-2014-pyq',
  'wbjee-2015-pyq',
  'wbjee-2016-pyq',
  'wbjee-2017-pyq',
  'wbjee-2018-pyq',
  'wbjee-2019-pyq',
  'wbjee-2020-pyq',
  'wbjee-2021-pyq',
  'wbjee-2022-pyq',
  'wbjee-2023-pyq',
  'wbjee-2024-pyq',
  'wbjee-2025-pyq'
  );

-- ------------------------------------------------------------
-- tests
-- ------------------------------------------------------------
DROP POLICY IF EXISTS "test_platform_owned_insert" ON public.tests;
DROP POLICY IF EXISTS "test_platform_owned_update" ON public.tests;
DROP POLICY IF EXISTS "test_platform_owned_delete" ON public.tests;

CREATE POLICY "test_platform_owned_insert" ON public.tests AS RESTRICTIVE FOR INSERT
  TO public
  WITH CHECK (NOT platform_owned);

CREATE POLICY "test_platform_owned_update" ON public.tests AS RESTRICTIVE FOR UPDATE
  TO public
  USING (NOT platform_owned)
  WITH CHECK (NOT platform_owned);

CREATE POLICY "test_platform_owned_delete" ON public.tests AS RESTRICTIVE FOR DELETE
  TO public
  USING (NOT platform_owned);

-- ------------------------------------------------------------
-- questions
-- ------------------------------------------------------------
DROP POLICY IF EXISTS "question_platform_owned_insert" ON public.questions;
DROP POLICY IF EXISTS "question_platform_owned_update" ON public.questions;
DROP POLICY IF EXISTS "question_platform_owned_delete" ON public.questions;

CREATE POLICY "question_platform_owned_insert" ON public.questions AS RESTRICTIVE FOR INSERT
  TO public
  WITH CHECK (NOT platform_owned);

CREATE POLICY "question_platform_owned_update" ON public.questions AS RESTRICTIVE FOR UPDATE
  TO public
  USING (NOT platform_owned)
  WITH CHECK (NOT platform_owned);

CREATE POLICY "question_platform_owned_delete" ON public.questions AS RESTRICTIVE FOR DELETE
  TO public
  USING (NOT platform_owned);

NOTIFY pgrst, 'reload schema';
