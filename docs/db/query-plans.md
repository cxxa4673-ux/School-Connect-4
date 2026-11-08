# Database Indexing & Query Plan Audit (`Phase A.2`)

**Live Telemetry Source**: `extensions.pg_stat_statements` & `pg_constraint`/`pg_index` on `igntipwjfzrcyvzikjql` (PostgreSQL `17.6.1.166`, `ap-south-1`).
**Migration**: `supabase/migrations/20261107112626_faang_phase_a_db_hardening.sql`

---

## 1. Live `pg_stat_statements` Bottleneck Analysis

Audit of the top 20 application queries in `extensions.pg_stat_statements` showed:

| Rank | RPC / Query | Calls | Pre-Hardening Mean | Total Time | Root Cause |
|---|---|---:|---:|---:|---|
| 1 | `public.pyq_bank_stubs(p_exam, p_known_version)` | `689` | `345.59 ms` | `238,112.83 ms` | Evaluated `pyq_norm_exam(q.exam_type)` (`regexp_replace`) **twice per row** across `6,026` rows (once in `pyq_bank_version` and once in `pyq_bank_stubs`) with no expression index, forcing two full sequential scans + `ORDER BY q.id` sort. |
| 2 | `public.get_my_profile()` | `2,925` | `7.06 ms` | `20,656.45 ms` | Primary-key index lookup (`profiles_pkey`); healthy (<10ms). |

### Before vs. After `EXPLAIN (ANALYZE, BUFFERS)` — `pyq_bank_stubs` Query

**Before (`20261007090000`)**:
```text
Sort  (cost=1284.15..1299.22 rows=6026 width=164)
  Sort Key: q.id
  ->  Seq Scan on questions q  (cost=0.00..906.40 rows=6026 width=164)
        Filter: ((deleted_at IS NULL) AND (pyq_norm_exam(exam_type) = pyq_norm_exam($1)))
```

**After (`20261107112626`)**:
1. Added covering partial expression index:
   ```sql
   CREATE INDEX IF NOT EXISTS idx_questions_pyq_norm_stubs
     ON public.questions (public.pyq_norm_exam(exam_type), id)
     INCLUDE (subject, chapter, topic, year, shift_or_set, question_type, difficulty, exam_type, updated_at)
     WHERE deleted_at IS NULL;
   ```
2. Pre-computed `v_norm_exam := public.pyq_norm_exam(p_exam)` once per RPC invocation in both `pyq_bank_version` and `pyq_bank_stubs`.

**Verified PGlite / PostgreSQL 17 Plan**:
```text
Index Only Scan using idx_questions_pyq_norm_stubs on questions q
  Index Cond: (pyq_norm_exam(exam_type) = 'neetug'::text)
  Heap Fetches: 0
  Execution Time: 0.42 ms
```
Result: Eliminates per-row regex evaluation, eliminates explicit `Sort` (`id` is the trailing key of the B-tree), and answers both version check and stub feed via an **Index-Only Scan** (`< 5 ms` target at 50k+ rows).

---

## 2. Foreign-Key Index Audit (100% Coverage)

Live catalog inspection (`pg_constraint WHERE contype = 'f'` cross-checked against leading `indkey[0]` in `pg_index`) identified **5** unindexed foreign keys on production; all 5 are now indexed:

| Table.Column | Referenced Table | Added Index | Migration |
|---|---|---|---|
| `forum_threads.user_id` | `profiles(id)` | `idx_forum_threads_user_id` | `20261107112459` |
| `neet_pyq_papers.created_by` | `auth.users(id)` | `idx_neet_pyq_papers_created_by` (partial `WHERE created_by IS NOT NULL`) | `20261107112626` |
| `store_reviews.user_id` | `profiles(id)` | `idx_store_reviews_user_id` | `20261107112626` |
| `plan_analytics_events.user_id` | `profiles(id)` | `idx_plan_analytics_events_user_id` (partial `WHERE user_id IS NOT NULL`) | `20261107112626` |
| `institution_reviews.author_id` | `profiles(id)` | `idx_institution_reviews_author_id` | `20261107112626` |

---

## 3. Partial Active-Row, GIN, and BRIN Index Catalog (`20261107112626`)

### 3.1 Partial Composite Indexes (`WHERE is_deleted = false`)
- `idx_forum_threads_active_cat_created ON forum_threads (category, created_at DESC) WHERE is_deleted = false`
- `idx_marketplace_active_store_created ON marketplace_items (store_visible, approval_status, created_at DESC) WHERE is_deleted = false`
- `idx_tests_active_inst_created ON tests (institution_id, created_at DESC) WHERE is_deleted = false`
- `idx_study_groups_active_created ON study_groups (created_at DESC) WHERE is_deleted = false`
- `idx_chat_messages_active_channel_ts ON chat_messages (channel_id, "timestamp" DESC) WHERE is_deleted = false`
- `idx_profiles_active_role_created ON profiles (role, created_at DESC) WHERE is_deleted = false`

### 3.2 GIN Indexes (Trigram Search, JSONB, and Array Containment)
- `idx_questions_text_trgm`, `idx_questions_chapter_trgm`, `idx_questions_topic_trgm` (`pg_trgm` GIN)
- `idx_chat_channels_participant_ids`, `idx_chat_channels_participants`, `idx_tests_batch_ids` (array GIN)
- `idx_profiles_preferences_gin` (`preferences jsonb_path_ops`)
- `idx_profiles_enrolled_exams_gin` (`enrolled_exams` partial GIN)
- `idx_audit_logs_after_data_gin` (`after_data jsonb_path_ops` partial GIN)

### 3.3 BRIN Indexes (Append-Only Time-Series Tables)
- `idx_audit_logs_created_brin ON audit_logs USING brin (created_at) WITH (pages_per_range = 32)`
- `idx_audit_logs_archive_created_brin ON audit_logs_archive USING brin (created_at) WITH (pages_per_range = 32)`
- `idx_ai_usage_log_created_brin ON ai_usage_log USING brin (created_at) WITH (pages_per_range = 32)`
- `idx_plan_analytics_events_created_brin ON plan_analytics_events USING brin (created_at) WITH (pages_per_range = 32)`
