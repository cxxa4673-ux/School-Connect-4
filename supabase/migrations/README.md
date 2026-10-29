# `supabase/migrations/` — kaise chalti hain, kis order me

Teen rules jo har baar bhool jaate hain. Inki keemat production me chuki hai.

---

## 0. Version prefix unique hona chahiye

Supabase migration history sirf filename ke pehle numeric prefix ko version
maanti hai. Isliye `20260930100000_a.sql` aur
`20260930100000_b.sql` **do migrations nahin** hain — doosri apply par
`schema_migrations_pkey` duplicate-key error aayega.

Har migration ko unique numeric prefix do. `npm run check:sql-applies` ab is
collision ko database par kuch apply karne se pehle fail karta hai.

---

## 0b. Filename ka version = database ka version

Supabase CLI aur uski GitHub integration **remote history** se compare karte
hain: har remote version ka local file hona chahiye. Mismatch par check fail
hota hai:

> Remote migration versions not found in local migrations directory.

Ye tab hota hai jab SQL kisi aise raaste se apply ho jaye jo **apna timestamp**
record karta hai (dashboard SQL editor + Supabase connector ka
`create_migration`, jo aaj ka `YYYYMMDDHHMMSS` leta hai), aur repo me file kisi
doosre number se commit ho jaye. 2026-10-28 ko exactly yahi hua:
`20261028154842_guard_empty_paper_rows` live record hui, par repo me
`20261028161000_…` naam se merge ho gayi — PR ka Supabase Preview red ho gaya
(PR #231 ne filename remote version par rename karke theek kiya).

**Rule:** jo version database ne likha, wahi filename banao — ulta nahi. SQL
bilkul same rehta hai, sirf naam match karna hota hai.

Verify (Supabase SQL editor):

```sql
select version from supabase_migrations.schema_migrations order by version;
```

Aur repo side par version = filename ka pehla numeric prefix:

```bash
ls supabase/migrations | grep -E '^[0-9]{3,}_.*\.sql$' | cut -d_ -f1 | sort | uniq -d
# khaali output = koi duplicate version nahi
```

---

## 1. Filename order ≠ apply order

`ls` / `supabase db push` files ko naam se sort karta hai, aur is folder me **do
naming schemes** mile hue hain:

- `003_…` … `036_…` — numeric, hand-applied (dashboard SQL editor)
- `20260826112805_…` — timestamped (Supabase CLI style)

Naam se sort karo to saari numeric files timestamped files se **pehle** aa jati
hain, jo galat hai:

| File | Chahiye kya | Deta kaun hai |
|---|---|---|
| `015_fix_security_linter.sql` | `toggle_message_reaction()` | `20260908120000_chat_realtime_and_columns.sql` |
| `031_tighten_staff_write_scoping.sql` | `questions.author_id` | `20260912100001_parent_link_and_missing_columns.sql` |

Fresh database par naam-order chalane par ye dono fail hoti hain
(`function … does not exist`, `column "author_id" does not exist`).

**Asli order `supabase/dashboard_setup.sql` ke `-- FILE:` banners me likha hai.**
Wahi file real chronology rakhti hai (numeric aur timestamped interleaved), aur
wahi `scripts/check-sql-applies.mjs` padhta hai.

> Purani migrations ko rename karke "theek" karne ki koshish mat karna — deployed
> projects ki applied-history unhi naamo par tiki hai.

---

## 2. Har migration DO jagah jani chahiye

```
supabase/migrations/0XX_thing.sql     <- pehle se deploy ho chuke projects
supabase/dashboard_setup.sql          <- naya project (setup page isi ko baantta hai)
npm run sync:setup-sql                <- public/*.sql copies regenerate
```

Sirf ek jagah likhne ka natija:

- **sirf migration me** → naya project uske bina banega (028 ka parent-syllabus
  policy aur 029 ka exam/class write lockdown weeks tak aise hi missing rahe)
- **sirf setup script me** → har deployed project uske bina rahega (poora Book
  Store — 4 tables + 9 columns — isi tarah missing tha, aur `dataService`
  unknown column chupchap drop karta hai isliye UI "chalta hua" dikhta raha)

`npm run check:schema` ab dono directions par fail hota hai.

---

## 3. Har statement re-runnable ho

Setup page user se kehta hai ki fail hone par part dobara paste karo, aur log
migrations bhi dobara chala dete hain. Isliye:

```sql
CREATE TABLE IF NOT EXISTS …
ALTER TABLE … ADD COLUMN IF NOT EXISTS …
CREATE INDEX IF NOT EXISTS …
DROP POLICY IF EXISTS "p" ON t;   CREATE POLICY "p" ON t …   -- apne naam ko bhi drop karo
DROP TRIGGER IF EXISTS … ON t;    CREATE TRIGGER …
CREATE OR REPLACE FUNCTION …
```

031 ne apne hi policy naam drop nahi kiye the, to dusri baar paste karne par
`42710: policy "question_update_scoped" … already exists` aata tha. Ab
`npm run check:sql-applies` har SQL file ko **do baar** chala kar dekhta hai.

---

## Verify (sab kuch offline chalta hai, kisi Supabase project ki zaroorat nahi)

```bash
npm run check:schema        # drift + coverage + auth DDL + setup sync + apply/converge
npm run check:sql-applies   # sirf apply/converge wala hissa
npm run test:store-db       # Book Store RLS (paise + star rating ke rules)
npm run test:parent-link-db # parent<->child link columns (bachche ke data ka gate)
npm run test:embargo-db     # scheduled paper time se pehle na khule
npm run test:preparation-db # preparation records
npm run test:user-roles-db  # dashboard user-roles view
```

`check:sql-applies` ek in-memory PostgreSQL (PGlite) par:

1. `dashboard_setup.sql` do baar chalata hai (naya project + dobara paste),
2. saari migrations documented order me do baar chalata hai,
3. dono databases ka schema surface compare karta hai — tables, columns,
   policies, triggers, functions, indexes **bilkul same** hone chahiye,
4. aur code scan karta hai: jo bhi table/column `src/**` ya `server.ts` me
   `.from(...)/.select(...)/.eq(...)/.order(...)` me literal likha hai, wo schema
   me maujood hona chahiye. (Isi ne `questions.created_at` pakda — poora
   platform-admin question bank 500 de raha tha; migration 037 ne theek kiya.)

Aaj ka baseline (`npm run check:sql-applies`): **47 tables · 757 columns · 114 policies · 23 triggers · 41 functions** (102 migrations).
Round 3 me `syllabus_master_catalog`, `student_syllabus_progress` aur 6 dead columns retire kiye gaye; `user_roles` view **rakha gaya** kyunki wo operator dashboard ka diagnostics view hai (`scripts/check-user-roles-migration.mjs` uski security prove karta hai).

---

## Retired one-off paste files (2026-10-27 cleanup)

Ye files `supabase/` ke root se hata di gayi hain. Inka kaam ab **migrations**
ya `dashboard_setup.sql` karta hai — kisi ko alag se paste karne ki zaroorat
nahi. Purane docs me inke naam historical references ke taur par mil sakte hain:

| Removed file | Ab kahan hai |
|---|---|
| `APPLY_CALLS_NOW.sql` | `025_voice_calls.sql` + `dashboard_setup.sql` |
| `APPLY_CHAT_SYNC_FIX_NOW.sql` | `021` / `024` / `030` + `dashboard_setup.sql` |
| `APPLY_STORE_NOW.sql` | `035_book_store.sql` … `041` |
| `run-cbt-studio.sql` | `20261020110000_cbt_audience.sql` |
| `run-teacher-classroom.sql` | `20261018090000` / `20261020090000` |
| `verify_preparation.sql` | `20260920090000` … `20260923090000` (checks ab `npm run check:preparation` me) |
| `audit_seller_identity_spoofing.sql` | `20260930120000` + `scripts/check-store-migrations.mjs` |
| `setup/dashboard_setup.sql` (497 KB duplicate) | canonical `supabase/dashboard_setup.sql` — setup page ab yahi serve karta hai (`server.ts`) |
| `setup/reset_public.sql` (duplicate) | canonical `supabase/reset_public.sql` |

**Jo files jaan-boojhkar rakhi gayi hain** (ye "faltu" nahi hain, inhe scripts
actually padhte/chalate hain):

- `DELETE_DEMO_DATA.sql` — `npm run check:demo-purge` isko PGlite par do baar chalata hai.
- `NEET_PYQ_ONE_SHOT.sql` — `src/lib/__tests__/neetPyqSql.test.ts` iske preflight guard ko test karta hai; 23 paper references ka seed yahi hai. (Lekin iska `require_dated_neet_pyq_details()` trigger ab migration `20261027143010` me bhi hai, to fresh install me guard missing nahi rahega.)
- `RUN_PENDING_MIGRATIONS.sql` / `CHECK_PENDING_MIGRATIONS.sql` — `scripts/check-pending-batch.mjs` in dono ko PGlite par execute karke pending batch ki idempotency prove karta hai.
