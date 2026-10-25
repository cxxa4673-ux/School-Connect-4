# AI session reset and seven-day history retention

## Requirement and acceptance criteria

- Every new page session and closed → open assistant transition starts with a greeting, not the last conversation. An already-open assistant retains its current conversation.
- Starting a new chat archives real turns; opening an archived chat remains an explicit action. Empty conversations do not create history entries.
- Selecting an AI study tool, including the selected tile, clears the previous question/result and cancels pending generation.
- Chatbot conversations and study-tool history expire after seven days. Existing size caps (10 conversations / 6 tool results) remain unchanged.
- Normal and desk variants share these rules, for every role that can access AI.
- Storage errors must not prevent chatting. Account switches must not persist the previous account's AI state under the new account's keys.
- Late replies from an earlier conversation must not populate a new/cleared conversation.

## Implementation and risk decisions

Inspected AppContext persistence, both assistant variants, both study-tool variants, AIChatMessage/AIChatThread types, existing history/component tests, storage isolation, architecture, security rules, and the repository development workflow.

The active transcript is no longer restored as active. Recent saved turns become archived history during boot. New messages carry an optional absolute `createdAt`; archived conversations use their original creation date, not the date they are reopened, so reopening does not extend their lifetime. Existing archived threads can supply missing message dates from their own creation date. Legacy active turns that only contain a clock label have no trustworthy date and are discarded rather than retained indefinitely.

A shared retention utility filters records on load/save. AppContext sweeps chat and stored tool history at startup, every minute, and on window focus. Mounted study tools also refresh their visible history and clear expired open results. Unmounted tool history is still cleaned by AppContext. Expired history cannot be reopened between sweeps.

Both datasets are browser-local in both local and Supabase modes. No server history table, API change, database migration, new dependency, secret, or RLS/role change is involved. When the browser/app is closed, JavaScript cannot delete localStorage on a schedule: cleanup runs on the next app startup/focus. Open-browser cleanup is minute-granularity and subject to browser timer throttling. Separately saved Revision Hub flashcards are user study material, not transient AI history, and are not deleted.

## Verification

- Focused history/retention/tool regression suite: 35 tests passed (three files), including both normal and desk study tools.
- Production build: passed, including a rebuild after the final implementation changes. Existing CSS charset and chunk-size warnings remain.
- Type-check: blocked by existing missing InstitutionLicenseConfig imports, PlanAnalyticsSummary properties, and an existing `outline` Button variant in AIStudyTools. No new type errors in the session/retention changes. Initial default-heap attempt exhausted Node's heap; reran with a larger heap to obtain diagnostics.
- Schema checks: passed; no schema files changed.
- Design audit: passed.
- Button inventory: fails on existing raw buttons in admin panels and AIStudyTools; this change adds no production buttons.
- Chat deployment check: blocked by missing Supabase URL/anon configuration.
- Dependency security audit: reports six existing vulnerabilities (one moderate, four high, one critical). Dependencies/lockfiles were not changed or force-updated.
- Full suite: attempted with two workers; 370 of 371 test files completed (seven files / eleven known failures). Stopped the run after approximately ten minutes while the remaining all-role/all-view button sweep was still running; a complete full-suite pass is NOT claimed. Existing failing suites were independently rerun against an archive of the original HEAD, without switching branches: seven suites / eleven failures reproduced (dev text visibility, design tokens, AI panel palette, browser-key inventory, admin monetization UI, responsive checks, button vocabulary).
- Smoke: development server started on 0.0.0.0:3000; app and /api/health returned HTTP 200, including an app request with a preview-style Host header.
- Live provider, real OTP, authenticated Supabase, and manual multi-device/browser interaction checks were not performed: credentials/provider configuration are absent. Regression tests cover the local state flows; production deployment is not claimed.
- Diff reviewed for scope, accidental generated files, schema/security changes, and whitespace errors.
