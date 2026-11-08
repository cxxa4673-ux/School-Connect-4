# Disaster Recovery, Backups & Point-in-Time Recovery (`Phase A.5` / `Phase F.1`)

## 1. Recovery Objectives (SLAs)

| Tier | Scope | RPO (Max Data Loss) | RTO (Max Recovery Time) | Mechanism |
|---|---|---:|---:|---|
| **Tier 0 — Ledger & Auth** | `profiles`, `plan_payments`, `store_orders`, `entitlements`, `institution_profile`, `auth.users` | **<= 2 minutes** (Pro PITR) / **<= 24 hours** (Daily Physical Backup) | **<= 30 minutes** | Supabase WAL Archiving (PITR) + Daily Physical Snapshots (`pg_backup_start`/`pg_backup_stop` — 65 verified runs observed in `pg_stat_statements`). |
| **Tier 1 — Academic Content** | `questions`, `tests`, `test_attempts`, `syllabus_chapters`, `audit_logs` | **<= 15 minutes** (PITR) | **<= 45 minutes** | Supabase PITR + Git-versioned `supabase/dashboard_setup.sql` & `supabase/migrations/`. |
| **Tier 2 — Object Storage** | `notes`, `uploads`, `avatars`, `doubt_images`, `voice_notes` | **<= 24 hours** | **<= 2 hours** | S3-backed Supabase Storage durability (11 9s) + `storage_objects` SHA-256 ledger + periodic bucket sync. |
| **Tier 3 — Stateless Compute** | Vercel Frontend + Express API | **0 minutes** (Git immutable) | **< 5 minutes** | Instant Vercel deployment rollback + `MAINTENANCE_MODE=true` circuit switch. |

---

## 2. Automated Schema & Policy Snapshot Export

Run `supabase/scripts/export-schema.sh` before any major release or quarterly DR drill:

```bash
# Live database export (requires pg_dump + SUPABASE_DB_URL)
SUPABASE_DB_URL="postgresql://postgres.<ref>:<password>@aws-0-ap-south-1.pooler.supabase.com:5432/postgres" \
  ./supabase/scripts/export-schema.sh

# Deterministic offline CI export (validates via PGlite + SHA-256 checksums)
./supabase/scripts/export-schema.sh --offline
```

Each export produces:
- `schema_public.sql` — reproducible DDL snapshot
- `rls_policies.tsv` — complete `public` + `storage` RLS policy table
- `functions_security.tsv` — function `SECURITY DEFINER` and `search_path` manifest
- `SHA256SUMS` — cryptographic integrity manifest

---

## 3. Step-by-Step Recovery Playbooks

### Scenario A — Accidental Row Deletion / Logical Corruption
1. **Do NOT run `DELETE` or `TRUNCATE`.** All application deletions use `is_deleted = true` / `deleted_at = now()`.
2. For soft-deleted rows, restore directly via SQL:
   ```sql
   UPDATE public.<table>
      SET is_deleted = false, deleted_at = NULL
    WHERE id = '<affected_id>';
   ```
3. For sensitive tables (`profiles`, `institution_profile`, `store_orders`, `store_payouts`, `plan_payments`, `entitlements`), inspect exact pre-mutation state in `public.audit_logs` (or `public.audit_logs_archive` if > 90 days old):
   ```sql
   SELECT created_at, actor_id, action, before_data, after_data, changed_fields
     FROM public.audit_logs
    WHERE target_table = 'store_orders' AND target_id = '<order_id>'
    ORDER BY created_at DESC;
   ```

### Scenario B — Failed Schema Migration Rollback
1. Enable maintenance mode (`MAINTENANCE_MODE=true` in Vercel/Express environment) if write traffic is impacted.
2. Execute the paired non-destructive rollback script from `supabase/rollbacks/<version>_<name>.rollback.sql` (drops new triggers/indexes/RPCs and restores archived audit rows without dropping additive columns or user data).
3. Roll back the Vercel deployment to the previous green release (`vercel rollback`) and verify `/api/health`.

### Scenario C — Full Point-in-Time Recovery (PITR)
1. Enable `MAINTENANCE_MODE=true` so clients receive a clean `503 Service Unavailable` with `Retry-After` and hold local offline mutations safely.
2. In **Supabase Dashboard → Database → Backups → Point in Time**:
   - Select the exact UTC timestamp `T - 1 minute` prior to the incident (`igntipwjfzrcyvzikjql`, `ap-south-1`).
   - Confirm restore and wait for all 8 Supabase services (`auth`, `rest`, `realtime`, `storage`, `db`, `pgbouncer`) to report `ACTIVE_HEALTHY`.
3. Run post-restore verification:
   - `npm run check:schema`
   - `GET /api/health?deep=1`
   - Spot-check row counts on `profiles`, `questions`, `store_orders`, and `plan_payments`.
4. Rotate `SUPABASE_SERVICE_ROLE_KEY` and `APP_SESSION_SECRET` if credential compromise was suspected, then set `MAINTENANCE_MODE=false`.

---

## 4. Quarterly DR Restore Drill Checklist

- [ ] Provision isolated Supabase branch / scratch project in `ap-south-1`.
- [ ] Restore latest daily snapshot or apply `supabase/dashboard_setup.sql` + seed anonymized fixture.
- [ ] Run `./supabase/scripts/export-schema.sh` and compare `rls_policies.tsv` + `functions_security.tsv` against `main`.
- [ ] Run `npx vitest run supabase/tests/rls/rlsNegativeAndHardening.test.ts` and record measured RTO/RPO in `docs/ops/postmortem-template.md`.
