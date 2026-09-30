/*
# 046 — questions INSERT ko author + paper se baandho

## Problem
Migration 031 ne questions ke UPDATE/DELETE scope kar diye the (sirf apni row,
ya apne institution ke test ki row). INSERT wahin ka wahin reh gaya — 022 wali
policy ab bhi sirf role dekhti thi:

    WITH CHECK (role IN ('teacher','institution_admin'))

Matlab koi bhi teacher account (role signup par khud choose hota hai) browser se
seedha `questions` me row daal sakta tha:

  * `author_id = NULL` ya kisi aur ka id — row platform/official ki tarah dikhti
    hai aur asli author ke liye 031 ke update/delete scope se BAAHAR nikal jaati
    hai (apni hi row edit nahi kar payega, banane wala kabhi pakda nahi jayega);
  * `test_id = <official PYQ paper>` — jis paper me `tests.questions` jsonb nahi
    hai, uske liye scoring `questions.test_id = testId` se list banati hai
    (`loadScorablePaper`), to ghusaayi hui row har student ke official paper me
    ek extra question ban kar aa jaati thi.

Server ke admin routes service role se chalte hain, RLS unpar lagti hi nahi —
is policy se sirf browser ke teacher writes prabhavit hote hain, aur donon
teacher paths (`bulkUpload.ts` ka parser aur TeacherDashboard ka single-question
form) pehle se `author_id` + `teacher_id` bharte hain.

## Rule
Teacher/institution_admin apne naam par row daal sakta hai, aur use kisi paper
se sirf tab jod sakta hai jab wo paper uska apna ho ya uske institution ka.
*/

DROP POLICY IF EXISTS "question_insert_staff" ON public.questions;
DROP POLICY IF EXISTS "question_insert_scoped" ON public.questions;

CREATE POLICY "question_insert_scoped" ON public.questions FOR INSERT
  TO authenticated
  WITH CHECK (
    (SELECT p.role FROM public.profiles p
      WHERE p.id = (select auth.uid())::text) IN ('teacher', 'institution_admin')
    -- Attribution lazmi: NULL author ab platform ka matlab rakhta hai.
    AND COALESCE(author_id, teacher_id) = (select auth.uid())::text
    AND (
      test_id IS NULL
      OR EXISTS (
        SELECT 1 FROM public.tests t
        WHERE t.id = questions.test_id
          AND (
            t.author_id = (select auth.uid())::text
            OR (
              t.institution_id IS NOT NULL
              AND t.institution_id = (SELECT p2.institution_id FROM public.profiles p2
                                        WHERE p2.id = (select auth.uid())::text)
            )
          )
      )
    )
  );

NOTIFY pgrst, 'reload schema';
