# Database Entity-Relationship Diagram (`public` Schema — 50 Tables)

All **50 `public` tables** run on PostgreSQL `17.6` with **100% Row-Level Security (`RLS`) enabled**, **848 columns**, **123 RLS policies**, **66 triggers**, and **52 `search_path`-pinned SQL functions**.

---

## Core Domain Mermaid ERD

```mermaid
erDiagram
  profiles ||--o{ user_roles : "has roles"
  profiles ||--o{ parent_student_links : "parent_id / student_id"
  profiles ||--o{ institution_members : "belongs to"
  institution_profile ||--o{ institution_members : "rosters"
  institution_profile ||--o{ join_requests : "receives"
  institution_profile ||--o{ institution_reviews : "reviewed in"
  institution_profile ||--o{ student_fee_payments : "collects"

  profiles ||--o{ tests : "created_by"
  tests ||--o{ questions : "contains"
  tests ||--o{ test_attempts : "attempted via"
  profiles ||--o{ test_attempts : "student_id"
  questions ||--o{ bookmarks : "bookmarked in"
  questions ||--o{ question_reports : "reported in"

  profiles ||--o{ syllabus_chapters : "tracks"
  profiles ||--o{ student_syllabus_records : "progress"
  profiles ||--o{ preparation_records : "exam prep"
  profiles ||--o{ daily_goals : "sets"
  profiles ||--o{ flashcards : "decks"
  profiles ||--o{ mind_maps : "maps"
  profiles ||--o{ study_sessions : "pomodoro"

  chat_channels ||--o{ chat_messages : "streams"
  chat_channels ||--o{ calls : "hosts"
  calls ||--o{ call_participants : "joined by"
  calls ||--o{ call_signals : "SDP/ICE"

  marketplace_items ||--o{ store_content : "protected payload"
  marketplace_items ||--o{ store_orders : "purchased via"
  marketplace_items ||--o{ store_reviews : "rated in"
  profiles ||--o{ store_orders : "buyer_id"
  profiles ||--o{ store_payouts : "seller_id"

  profiles ||--o{ audit_logs : "actor_id"
  audit_logs }o--|| audit_logs_archive : "90d batch archive"
```

---

## Complete 50-Table Domain Inventory

1. **Identity, Roles & Family Linking**: `profiles` (`version` optimistic lock, `deleted_at` soft-delete), `user_roles`, `parent_student_links`, `designation_verifications`, `account_deletion_requests`.
2. **Institutions, Classes & Fee Ledger**: `institution_profile`, `institution_members`, `join_requests`, `institution_reviews`, `student_fee_payments` (append-only, idempotency-keyed), `exam_options`, `class_options`.
3. **Assessments, Question Bank & PYQs**: `tests` (`version` optimistic lock, embargo RLS), `questions` (`idx_questions_pyq_norm_stubs` covering index), `test_attempts` (`submit_attempt` server-scored RPC), `bookmarks`, `question_reports`, `public_papers`.
4. **Study, Syllabus & Revision**: `syllabus_chapters`, `student_syllabus_records`, `preparation_records`, `daily_goals`, `flashcards`, `mind_maps`, `study_sessions`, `ai_pyq_cache`, `community_byok_keys`.
5. **Social Study, Forum & Real-Time Comms**: `study_friends`, `study_groups`, `forum_threads`, `chat_channels`, `chat_messages`, `calls`, `call_participants`, `call_signals`, `notifications`.
6. **Marketplace, Book Store & Monetization**: `marketplace_items` (`version` optimistic lock), `store_content`, `store_orders` (`version` optimistic lock), `store_reviews`, `store_payouts`, `plan_purchases`, `monetization_config`.
7. **Security, Rate Limiting & Compliance**: `audit_logs` (sensitive-mutation triggers), `audit_logs_archive` (90-day retention archive via `archive_old_audit_logs`), `rpc_rate_limits` (per-caller SQL RPC counters), plus demo/support auxiliary tables verified by `scripts/check-sql-applies.mjs`.
