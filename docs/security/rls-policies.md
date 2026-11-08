# Row-Level Security (RLS) Policy Matrix & Audit (`Phase A.1` / `A.8`)

**Project**: `school-connect-4` (`igntipwjfzrcyvzikjql`, PostgreSQL `17.6.1.166`, `ap-south-1`)
**Schema Baseline**: `50` `public` tables (`100%` RLS enabled), `123` `public` RLS policies, `5` `storage.buckets`, `8` owner-scoped `storage.objects` policies.
**Automated Verification**:
- `npm run check:schema` — dual-path PGlite idempotency + Supabase DB Linter (`0 auth_rls_initplan`, `0 multiple_permissive_policies`, `0 duplicate_index`).
- `npx vitest run supabase/tests/rls/rlsNegativeAndHardening.test.ts` — negative RLS test suite verifying horizontal isolation, unauthenticated (`anon`) denial, `WITH CHECK` enforcement, privilege-escalation lock triggers, and storage folder isolation.

---

## 1. Security Vulnerabilities Identified & Remediated in `20261107120000`

| Surface | Policy / Object | Pre-Hardening Defect | Remediation Applied |
|---|---|---|---|
| `public.study_friends` | `study_friends_participants` (`SELECT`) | `TO anon, authenticated USING (true)` — allowed unauthenticated or unrelated users to enumerate the entire student friendship graph (`friend_name`, `friend_school_connect_id`, `streak_days`). | Restricted to `TO authenticated USING (user_id = (SELECT auth.uid())::text OR friend_id = (SELECT auth.uid())::text)`. |
| `public.chat_channels` | `channel_member_update` (`UPDATE`) | `USING (...)` lacked `WITH CHECK (...)`, allowing a current participant to mutate `participant_ids`/`moderator_id` into an unowned state. | Added matching `WITH CHECK` predicate enforcing participant or moderator continuity. |
| `storage.objects` | `"Authenticated read notes"` (`SELECT`) | Live policy lacked explicit `(SELECT auth.role()) = 'authenticated'` guard. | Recreated `TO authenticated USING (bucket_id = 'notes' AND (SELECT auth.role()) = 'authenticated')`. |
| `storage.objects` | `"Users update own avatar"` (`UPDATE`) | Live policy lacked `WITH CHECK`, and `avatars` lacked an owner-scoped `SELECT` policy for `INSERT ... ON CONFLICT ... RETURNING`. | Added `"Users read own avatar"`, `"Users update own avatar"` (with `USING` + `WITH CHECK`), and `"Users delete own avatar"` scoped to `(string_to_array(name, '/'))[1] = (SELECT auth.uid())::text`. |
| `storage.buckets` | `avatars`, `doubt_images`, `notes`, `voice_notes`, `uploads` | All 5 buckets had `file_size_limit = NULL` and `allowed_mime_types = NULL` on live Supabase. | Enforced per-bucket byte ceilings (`5 MB`–`25 MB`) and strict MIME allowlists (`image/jpeg`, `image/png`, `image/webp`, `image/avif`, `application/pdf`, bounded audio types). |

---

## 2. Table-by-Table Access Control Classification (`50` `public` Tables)

### 2.1 Strictly Owner-Scoped Student & User Tables (`authenticated` = own rows only, `anon` = denied)
- `bookmarks` (`bookmark_own_select/insert/update/delete`: `user_id = (SELECT auth.uid())::text`)
- `daily_goals` (`goal_own_select/insert/update/delete`: `user_id = (SELECT auth.uid())::text`)
- `flashcards` (`flashcards_owner`: `user_id = (SELECT auth.uid())::text`)
- `mind_maps` (`mind_maps_owner`: `user_id = (SELECT auth.uid())::text`)
- `preparation_records` (`preparation_owner`: `user_id = (SELECT auth.uid())::text`, append/tombstone trigger `guard_preparation_update`)
- `study_sessions` (`study_sessions_owner`: `user_id = (SELECT auth.uid())::text`)
- `channel_reads` (`channel_reads_select/insert/update/delete_own`: `user_id = (SELECT auth.uid())::text`)
- `entitlements` (`entitlements_select_own`: `user_id = (SELECT auth.uid())::text`; writes via `service_role` payment ledger only)
- `plan_payments` (`plan_payments_select_own`: `user_id = (SELECT auth.uid())::text`; writes via `service_role` webhook/verification only)
- `storage_objects` (`storage_objects_select_own`: `owner_id = (SELECT auth.uid())::text`; writes via `service_role` upload pipeline only)

### 2.2 Participant-Scoped Collaborative & Social Tables (`anon` = denied)
- `study_friends`: `SELECT`/`INSERT`/`UPDATE`/`DELETE` restricted to `user_id = (SELECT auth.uid())::text OR friend_id = (SELECT auth.uid())::text`.
- `chat_channels`: `SELECT`/`INSERT`/`UPDATE` restricted to `participant_ids && ARRAY[(SELECT auth.uid())::text]` or `moderator_id = (SELECT auth.uid())::text` (with `WITH CHECK` on `UPDATE`).
- `chat_messages`: `SELECT`/`INSERT` restricted to members of the parent `chat_channels`; `UPDATE` restricted to sender or reaction RPC (`enforce_chat_messages_reactions_only`).
- `calls`, `call_participants`, `call_signals`: restricted to caller / invited call participants; stale signals cleaned via `sc_call_signals_housekeeping()`.

### 2.3 Column-Grant + Trigger-Guarded Identity & Assessment Tables
- `profiles`:
  - `anon`: zero read/write access (`042`).
  - `authenticated`: directory `SELECT` limited to non-PII columns (`email`, `phone` revoked across rows; own profile full read via `get_my_profile()`). `UPDATE` restricted to `id = (SELECT auth.uid())::text` AND guarded by `lock_profile_role()`, `lock_profile_designation()`, `guard_child_link_columns()`, `guard_institution_affiliation()`, and `validate_profile_hygiene()`.
- `institution_profile`:
  - Private `student_fee_ledger` column revoked from direct `SELECT`/`UPDATE`; accessible exclusively to `C6` campus roles (`owner`/`principal`/`director`) via `read_institution_student_fee_ledger()` and append-only `append_institution_student_fee_ledger()`. Safe public fields exposed via `institution_profile_safe`.
- `questions`:
  - Answer-key columns (`correct_option_index`, `correct_option_indices`, `numerical_answer`, `explanation`) revoked from direct client `SELECT`; safe columns exposed via `questions_safe` (`security_invoker`) and compact metadata via `pyq_bank_stubs()`. Institution-scoped rows isolated via `question_scope_no_cross_school`.
- `tests` & `test_attempts`:
  - `tests.questions` embargoed behind `test_paper(p_test_id)` RPC until `scheduled_at <= now()` (or author/admin preview). Metadata exposed via `tests_readable`.
  - `test_attempts` readable by the student (`user_id`), linked parent (`linked_child_ids`), or owning institution staff.

### 2.4 Commerce & Audit Ledger Tables
- `marketplace_items`, `store_content`, `store_orders`, `store_payouts`, `store_reviews`:
  - `store_content` file URL visible only to entitled buyers (`entitlements`) or item author.
  - `store_orders` enforces `store_orders_money_split_chk` (`platform_fee_paise + seller_earning_paise = amount_paise`) and `lock_store_order_status_transition()` so browsers cannot self-mark paid orders or forge refunds.
  - `store_payouts` enforces double-claim protection (`paid earnings - pending claims`).
- `ai_usage_log`, `audit_logs`, `audit_logs_archive`:
  - Append-only for clients (`UPDATE`/`DELETE` policies fixed to `USING (false)`).
  - Sensitive mutations on `profiles`, `institution_profile`, `store_orders`, `store_payouts`, `plan_payments`, and `entitlements` automatically append redacted entries via `record_sensitive_table_audit()`.
  - Rows older than 90 days move into `audit_logs_archive` via `archive_expired_audit_logs()` (`service_role` only).

### 2.5 Server-Only (`service_role`) Operational Tables (`anon` & `authenticated` denied)
- `demo_access_grants`, `demo_datasets`, `institution_reviews`, `institution_timetable_slots`, `join_requests`, `plan_analytics_events`, `platform_commerce_audit`, `platform_notifications`, `platform_safety_audit`, `rpc_rate_limits`, `teacher_assignments`, `teacher_assignment_marks`, `teacher_assignment_submissions`, `teacher_attendance`.

---

## 3. Storage Bucket Matrix (`storage.buckets` + `storage.objects`)

| Bucket | Visibility | Max File Size | Allowed MIME Types | RLS Folder Rule |
|---|---|---|---|---|
| `avatars` | Public URL (no list) | `5 MB` | `image/jpeg`, `image/png`, `image/webp`, `image/avif` | `<auth.uid()>/<uuid>.<ext>` |
| `doubt_images` | Public URL (no list) | `8 MB` | `image/jpeg`, `image/png`, `image/webp`, `image/avif` | `<auth.uid()>/<uuid>.<ext>` |
| `notes` | Private (signed URL) | `25 MB` | `application/pdf`, `image/jpeg`, `image/png`, `image/webp` | Authenticated read; upload `<auth.uid()>/...` |
| `voice_notes` | Private (signed URL) | `15 MB` | `audio/webm`, `audio/ogg`, `audio/mp4`, `audio/mpeg`, `audio/wav` | Read & upload `<auth.uid()>/...` |
| `uploads` | Private (`service_role` signed URL) | `10 MB` | PDF + images + bounded audio | Server-brokered via `/api/uploads/signed` |
