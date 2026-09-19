# Student workflow regression fixes

## Findings mapped to the nine reported issues

1. **Map branch edits:** keydown from the SVG foreignObject input bubbled to the
   parent node. Enter reopened the editor with the old label; Space was also
   prevented by the parent. Stop propagation in the input. Map hydration now
   preserves a newer local edit rather than overwriting it with an older fetch.
2. **Analytics:** there is no automatic analytics aggregation endpoint in this
   view; calculations are local. Attempt hydration was gated by a `Promise.all`
   containing the entire question bank, marketplace and institution reads. It
   now loads independently with an eight-second abort budget. Charts load on
   demand; manual refresh is bounded, account-scoped and retains new attempts.
   The hosted timeout itself cannot be reproduced without that environment.
3. **Groups:** Browse Public read only the account's `studyGroups`, not the
   existing `discoverableGroups` collection. My Groups also included non-member
   public groups in hosted mode. Fixed both, added navigation from empty group
   chats, and replaced hosted joins with an atomic database RPC. A new member
   cannot join through the old owner-only INSERT/existing-member UPDATE rules.
4. **Detailed solution review:** attempts retain immutable question snapshots
   inside `question_responses`, including unvisited questions and server
   verdicts. Review no longer requires the original test to remain loaded.
5. **Attempt history:** hosted scoring queried nonexistent question columns
   `marks` and `negative_marks`. Removed those (the scheme is test-level).
   The server now saves the authenticated user's evaluated attempt before
   returning success, with a stable per-sitting ID for retries. Failed saves
   leave the student's draft intact. Local completion persists before optional
   AI analysis; late hydration cannot erase a newly submitted attempt.
6. **Classmates:** real-account discovery was literally `[]`. The picker now
   searches the real student directory, or real on-device profiles in local
   mode, then connects through the existing Unique ID action.
7. **New teacher chat:** search is sent to the backend before the result limit,
   rather than searching only the first 50 teachers. Errors are distinct from
   an empty directory and expose Retry. Chat selection waits for the connection
   result instead of closing and silently discarding failures.
8. **History scorecards:** shares the completion/persistence fix in #5; real
   submissions can be reopened after remount. Sample walkthroughs remain
   explicitly labelled and are never inserted into history.
9. **Teacher discovery from chat:** shares #7. Empty teacher/classmate chat
   lists link to the discovery pickers, not just manual ID entry.

## Deployment

Apply `supabase/migrations/20260919100000_join_study_group.sql` with the existing
migration deployment procedure. It adds the authenticated-only membership RPC
and indexes for profile-directory and test-percentile lookups. The same SQL is
included in `supabase/dashboard_setup.sql` for fresh installations. Deploy frontend
and server together so the browser reuses the server's saved attempt ID.
No production database was modified during this investigation.

Do **not** seed fictional contacts or completed scores into arbitrary real
accounts. For hosted acceptance tests, provision a student, a classmate and a
teacher through the normal account setup; create a public group from one
account and join it from the student; complete a CBT before history assertions.
Record generated School-Connect IDs in the test runner's fixtures. In local
mode these accounts must be registered in the same browser storage context.
Empty production datasets remain valid empty states, not fabricated success.

## Verification

- `npm run lint`
- `npm run build`
- Focused regression and existing server/study/chat/scope suites: 339 tests in
  32 files passed at the time of verification.
- New tests cover both rename entry points and reload, CBT completion with an
  AI request that never resolves, history/solution review without the source
  test, real teacher/classmate discovery, search-before-limit, directory retry,
  public-group browsing/acknowledged join, and trusted server solution snapshots.
- The full suite was attempted but did not finish within the execution budgets
  (including broad multi-role view sweeps and login-flow tests). No claim is
  made that the nine external hosted tests were rerun; those scripts, live
  database and QA account fixtures were not provided.
