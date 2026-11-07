# Database Functions & Triggers Security Catalog (`Phase A.6`)

All **52** functions in `public` have an explicit, temp-schema-hijack-safe `search_path` (`""`, `pg_catalog, public`, or `public, pg_temp`). Zero functions have a mutable (`NULL`) `search_path` (enforced mechanically in `supabase/tests/rls/rlsNegativeAndHardening.test.ts`).

---

## 1. Security-Definer RPCs & Triggers (`SECURITY DEFINER`)

Every `SECURITY DEFINER` function runs only where cross-row/column privilege mediation is strictly required, validates caller identity (`auth.uid()` / `service_role`), pins `SET search_path = public, pg_temp`, and revokes `PUBLIC`/`anon` execution:

| Function | Executable By | Purpose & Input Guards |
|---|---|---|
| `get_my_profile()` | `authenticated` | Returns the caller's own full `profiles` row (`id = auth.uid()::text`) while keeping `email`/`phone` hidden across directory `SELECT`s. |
| `pyq_bank_version(p_exam)` | `authenticated`, `service_role` | Rejects unsigned callers (`42501`) and `char_length(p_exam) > 64` (`22023`); computes version fingerprint over non-deleted `questions`. |
| `pyq_bank_stubs(p_exam, p_known_version)` | `authenticated`, `service_role` | Rejects unsigned callers (`42501`) and oversized params (`22023`); returns compact non-answer metadata arrays via `idx_questions_pyq_norm_stubs`. |
| `test_paper(p_test_id)` | `authenticated`, `service_role` | Enforces scheduled-test embargo (`scheduled_at <= now()`) and institution scoping before releasing `tests.questions`. |
| `join_study_group(p_code)` | `authenticated` | Validates join code and appends `auth.uid()::text` to `study_groups.member_ids` without granting arbitrary row `UPDATE` to non-members. |
| `is_institution_admin()` | `authenticated` | Boolean helper checking whether `auth.uid()` has `role = 'institution_admin'` for admin-only catalog policies (`exam_options`, `class_options`). |
| `read_institution_student_fee_ledger()` | `authenticated` | Requires `C6` campus designation (`owner`, `principal`, `director`) before returning `institution_profile.student_fee_ledger`. |
| `append_institution_student_fee_ledger(p_entry)` | `authenticated` | Requires `C6` designation; validates schema/amount/date and appends idempotently with `FOR UPDATE` row lock. |
| `guard_institution_student_fee_ledger()` | Trigger only | Blocks any removal or mutation of existing ledger entries (append-only invariant). |
| `ai_tokens_used_today(p_user_id, p_date)` | `service_role` | Sums daily AI token consumption for server-side budget enforcement. |
| `apply_institution_link_changes(changes)` | `service_role` | Atomically applies approved campus link/join transitions. |
| `storage_usage_for(p_owner_id)` | `service_role` | Computes live storage bytes for per-user upload quota checks. |
| `retain_sold_objects(p_listing_id)` | `service_role` | Marks paid marketplace objects as `retained` when a listing is soft-deleted so buyer entitlements never break. |
| `sc_sync_item_rating()` | Trigger only | Recomputes `marketplace_items` star rating aggregates from verified `store_reviews`. |
| `sc_guard_empty_bank_paper()` | Trigger only | Prevents publishing 0-question bundled PYQ shells. |
| `sc_call_signals_housekeeping()` | `service_role` | Purges expired WebRTC signaling rows (`call_signals`). |
| `backfill_missing_profiles()` | `service_role` | Reconciles interrupted signups without overwriting existing profiles. |
| `handle_auth_user_delete()` / `sc_null_auth_user_fks()` | Trigger / internal | Cleans or nulls auth FK references during account lifecycle teardown. |
| `handle_auth_user_signup_sync()` | Trigger only | Syncs verified `auth.users.email` updates onto `public.profiles`. |
| `record_sensitive_table_audit()` | Trigger only | Appends redacted `before_data`/`after_data`/`changed_fields` rows into `audit_logs` on `profiles`, `institution_profile`, `store_orders`, `store_payouts`, `plan_payments`, and `entitlements`. |
| `archive_expired_audit_logs(days, limit)` | `service_role` | Moves `audit_logs` older than `>= 90` days into `audit_logs_archive` in bounded batches with zero data loss. |
| `check_rpc_rate_limit(bucket, max, window)` | `service_role` | Atomic fixed-window counter over `public.rpc_rate_limits` for DB-side abuse throttling. |

---

## 2. Security-Invoker Functions & Integrity Triggers (`SECURITY INVOKER`)

All remaining **29** functions execute as `SECURITY INVOKER` with pinned `search_path`:
- **Privilege & State Lock Triggers**: `lock_profile_role()`, `lock_profile_designation()`, `enforce_profile_role_gate()`, `set_default_profile_role()`, `guard_child_link_columns()`, `guard_institution_affiliation()`, `lock_store_order_status_transition()`, `lock_item_rating_aggregate()`, `enforce_chat_messages_reactions_only()`, `guard_channel_members()`, `guard_preparation_update()`.
- **Ownership & Attribution Stamp Triggers**: `stamp_audit_actor()`, `stamp_attempt_institution()`, `stamp_channel_institution()`, `stamp_message_sender()`, `stamp_question_owner()`, `stamp_syllabus_institution()`.
- **Schema Hygiene & Concurrency Triggers**: `sync_soft_delete_columns()`, `touch_row_updated_at()`, `bump_and_guard_row_version()` (raises `SQLSTATE 40001` on stale `version < OLD.version`), `validate_profile_hygiene()`, `sync_test_question_count()`, `require_dated_neet_pyq_details()`.
- **Pure Helpers & Diagnostics**: `pyq_norm_exam(text)` (`IMMUTABLE PARALLEL SAFE`), `sc_platform_fee_pct()`, `sc_price_paise(text)`, `toggle_message_reaction(text, text)`, `chat_delivery_health()`, `custom_access_token_hook(jsonb)`.
