# Real-user preparation: deployment checklist

**Status:** code and isolated database tests are implemented. No live Supabase project was connected to this workspace, so no production migration, live RLS test, content inventory or deployed scoring test has been performed here. Local browser success is not proof of production readiness.

## 1. Existing Supabase project: apply two migrations

1. Open your existing Supabase project, confirm the project name/ref matches the website, and take a database backup/snapshot according to your hosting plan.
2. Open **SQL Editor → New query**. Paste and run the complete contents of these files, in this order:
   - `supabase/migrations/20260920090000_preparation_records.sql`
   - `supabase/migrations/20260920100000_preparation_sync_guard.sql`
3. Both are safe to rerun. They do not delete user accounts, clear history, or insert sample questions. The first creates the preparation table/RLS and series columns. The second prevents stale updates and duplicate daily answers from replacing already-confirmed cloud records.
4. Run `supabase/verify_preparation.sql`. Every row of the **first** result should say **ok = true**. The remaining result sets are **live inventories**: questions per exam, configured options vs real content, and published papers/series per exam. They always reflect the current database — nothing in that file is a fixed list.

For a **new/empty** project, run the canonical `supabase/dashboard_setup.sql`, or all four synchronized `public/setup_part1.sql` … `public/setup_part4.sql` in order. They already include both migrations. Do not create a second project for an existing website or point existing accounts at a different database.

## 2. Configure the same project in the hosting dashboard

On Vercel: **Project → Settings → Environment Variables**. On other hosts, use their private environment/secrets settings. Select the actual Production environment and add:

| Name                             | Value / purpose                                                    |
| -------------------------------- | ------------------------------------------------------------------ |
| `VITE_SUPABASE_URL`              | Your Supabase project URL; public browser configuration            |
| `VITE_SUPABASE_ANON_KEY`         | That project's public anon key; never the privileged key           |
| `SUPABASE_URL`                   | Same project URL, for the API server                               |
| `SUPABASE_ANON_KEY`              | Same public anon key, for the API's public reader                  |
| `SUPABASE_SERVICE_ROLE_KEY`      | The server-only service-role key; necessary for answer-key scoring |
| `VITE_APP_URL`                   | Your actual HTTPS website URL                                      |
| `CORS_ORIGIN` / `ALLOWED_ORIGIN` | Your actual HTTPS website origin, following `.env.example`         |

**Never put the service-role key in a `VITE_` variable, source code, a screenshot or chat.** Use the private hosting dashboard. These instructions use the project's existing legacy anon/service-role key support; do not substitute a privileged key into the browser slot.

Deploy/redeploy **both frontend and Express/API backend from the updated revision** after changing the variables. Vite variables are build-time values; merely refreshing an old deployment is not enough. Use this repository's existing Vercel/Express deployment configuration so `/api/tests/.../submit` stays on the same origin. Do not host only the `dist` static files without the API.

In Supabase **Authentication → URL Configuration**, set the production Site URL and the application's required redirect URLs to that same site. Preserve the existing sign-in providers and email configuration. A real student must be signed into a cloud-backed account with its `profiles` row; an offline/device account alone cannot satisfy owner RLS.

## 3. Read-only connectivity check

From a trusted terminal whose private environment has the above variables:

```sh
npm run check:preparation
```

This checks public question/test-series reads, denied anonymous preparation access, and the presence of server scoring configuration. It prints no keys and changes no records. A present service-role variable is **not** proof the key is valid or that the deployed API uses it. That needs the browser check below.

Without configuration it exits with **NOT READY** rather than pretending to have verified a database. The SQL verification checks schema/grants; neither read-only check alone replaces a two-account RLS test.

## 4. Real content is required — no manufactured question bank

**New exams are automatic.** The exam list everywhere (switcher, onboarding, PYQ path, custom-test builder, series, goals, readiness) is _derived_: admin-configured `exam_options` plus every exam that actually has a question or a published paper. A teacher introduces a new exam simply by choosing **“➕ New exam…”** in the question or test composer and typing its name (e.g. WBJEE, CUET). The moment its first question is published, that exam becomes selectable for students on every device — no SQL, no admin action, no redeploy. `exam_options` remains the institution-admin-curated base list (add/remove via the admin Exam/Class manager); it never has to be kept in sync with teacher content. Personal practice drills can never introduce a phantom exam, and duplicate spellings (case-insensitive) are merged to the configured spelling.

The upgrades use the question bank already in your database. They do not include licensed PYQs or automatically invent an official bank. In the teacher/admin question management flow, upload/import only content you have permission to use, with correct exam/subject/chapter/type/options and real answer keys. Use the SQL inventory to check the exam you intend to launch.

Use supported single-answer/assertion-reason/numerical questions for these drills. Custom practice explicitly uses **+4 correct / −1 incorrect**, not every examination's official marking pattern. Advanced multi-correct marking is outside this release. A paper with missing/deleted questions or incomplete keys now fails clearly instead of recording misleading scores.

A teacher's official paper uses the question IDs saved in that test's `questions` selection (or the legacy `test_id` relationship). Browser-supplied question IDs cannot substitute another paper. Private/institution papers are checked against ownership/membership. Private-paper questions cannot be used to probe answer keys through public custom practice.

## 5. Mandatory live acceptance test before announcing launch

Use two disposable **real cloud-authenticated** test accounts, A and B, not seeded demo profiles. Remove their QA data afterwards using normal account controls.

1. **A:** Check one real PYQ. Reload. History/accuracy and automatic daily question count should remain; checking the same question again on the same day should not add a second first-answer event.
2. Set a target, tick a chapter stage, create a bookmark collection and save a custom-test setup. Wait for **“Preparation data confirmed by the cloud database.”** A device-only notice or sync error is **not** a pass.
3. Sign into **A in another browser/device**. Those saved settings should appear. Open the same pages on the first browser again/focus the window to refresh cloud state.
4. Disconnect A's first browser, edit something, then reconnect. Retry sync. Pending changes must survive reload; an old offline edit must not resurrect a collection deleted more recently on the second browser. Keep device clocks correct; mutable settings use timestamp conflict resolution.
5. Submit a custom drill using real bank questions. In browser Network, `/api/tests/<practice-id>/submit` must return success with `evaluated: true`; then reload and open the saved result. Verify marks against known answers. Repeat with a teacher's published selected-question paper.
6. Sign out A and sign into **B on the same browser**. B must not see A's goals, history, collections, stages or reading position. An empty account should stay empty rather than show fabricated attempts. Sign A back in and confirm its records remain.
7. Attempt private-paper submission as an unrelated account; expect denial. With normal student permissions, another owner's preparation records must not be readable/writable.
8. Save an NCERT page/completion and reload. Check the official PDF opens on your network. Page position is **manually saved**; cross-origin PDF scrolling is not automatically tracked. Official file availability is not controlled by this app; the official catalog link is the fallback.

## Checks completed in this workspace

- Added cloud transport/lifecycle, late-callback, account-transition, stored-paper scoring and privacy regressions.
- Demonstrated both AppContext account-isolation regressions fail against the old code and pass after the fix.
- `npm run test:preparation-db`: in-memory PostgreSQL (PGlite), not mocks: migrations run twice, owner RLS, anonymous denial, first-answer preservation, stale tombstones and account-deletion cascade.
- Final default regression suite: **144 files / 1,579 tests passed**. TypeScript/build/schema checks and browser smoke tests are recorded in `docs/EXAM_PREPARATION_UPGRADES.md`.
- Live production migration/scoring/cross-device verification remains **pending** until this checklist is run against the configured project.
