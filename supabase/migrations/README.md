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

Aaj ka baseline: **32 tables · 526 columns · 106 policies · 17 triggers · 26 functions.**
