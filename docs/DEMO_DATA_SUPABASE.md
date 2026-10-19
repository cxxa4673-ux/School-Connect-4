# Demo data Supabase me dalna — 2 minute ka tareeka

> Render ki koi zaroorat nahi. Ye poora kaam **Supabase Dashboard ke SQL
> Editor** se hota hai: file kholo → copy → paste → Run.
>
> Demo data repo me hai (`supabase/seed.sql`), isliye wo bhi version-controlled
> hai — badlo, commit karo, dobara paste karo.

---

## 🚀 Quick start (2 min)

**1.** Supabase Dashboard → apna project kholo → left menu → **SQL Editor** → **New query**

**2.** Repo ki `supabase/seed.sql` kholo → **poori file select** karo → copy

**3.** SQL Editor me paste karo → **Run** (ya `Ctrl/Cmd + Enter`)

**4.** Niche green likha aayega: **`Success. No rows returned`**

**5.** Verify: `supabase/verify_seed.sql` bhi paste karke Run karo. Umeed:

| table | rows |
|---|---|
| `institution_profile` | **1** |
| `profiles` | **7** |
| `tests` | **2** |

Bas, ho gaya. Demo data aa gaya.

> **Idempotent hai** — kitni bhi baar Run karo, duplicate nahi banenge. Har
> statement `ON CONFLICT … DO UPDATE` use karta hai, isliye dobara chalane se
> data refresh hota hai, double nahi hota. (Maine 3 baar chalake test kiya hai —
> rows 1/7/2 hi rahe.)

---

## ⚠️ Pehle ye soch lo: kaunsa project?

| | Raasta A — **alag demo project** ✅ | Raasta B — wahi project |
|---|---|---|
| Production data safe? | ✅ bilkul alag | ❌ demo rows production me ghus jayengi |
| Kitna kaam | +10 min (schema dobara lagana) | 0 min |
| Free tier me | ✅ 2 projects milte hain | — |

**Is repo ki likhi hui policy hai: "Zero fake data policy — demo seed kabhi
Supabase me nahi jata."** (`src/components/admin/` me) Isliye Raasta A sahi hai.

**Raasta A ke steps:**
1. Supabase → **New project** → naam `school-connect-demo` → region Mumbai
2. SQL Editor me `supabase/setup/dashboard_setup.sql` paste karke Run (schema)
3. Phir upar wala Quick start (seed)

---

## 🎭 "Demo version" alag chalana hai? (production alag, demo alag)

Agar tumhare production deployment ko chhue bina ek demo dikhao-dekhi wala
version chahiye, to **Vercel ke environment-scoped env vars** use karo — free hai:

1. Ek alag Supabase project banao (upar Raasta A) aur usme schema + seed chalao
2. Vercel → Project → **Settings** → **Environment Variables**
3. Har Supabase variable ke liye **do values** banao:

| Variable | **Production** environment | **Preview** environment |
|---|---|---|
| `VITE_SUPABASE_URL` | `https://<prod-ref>.supabase.co` | `https://<demo-ref>.supabase.co` |
| `VITE_SUPABASE_ANON_KEY` | prod anon key | demo anon key |
| `SUPABASE_URL` | prod | demo |
| `SUPABASE_ANON_KEY` | prod | demo |
| `SUPABASE_SERVICE_ROLE_KEY` | prod | demo |

4. Ab har preview/branch deployment **demo database** se judega, aur production
   wala asli database use karta rahega — dono ek doosre ko chhuye bina.
5. Demo Supabase project me bhi **Authentication → URL Configuration → Site URL**
   me apna Vercel preview URL add karo, warna login redirect fail hoga.

---

## 🔄 Demo data hatana / reset karna

SQL Editor me ye chalao:

```sql
DELETE FROM tests               WHERE id LIKE 'demo-%';
DELETE FROM profiles            WHERE id LIKE 'demo-%';
DELETE FROM institution_profile WHERE id = 'demo-institute-1';
```

**Reset** = seed.sql dobara Run karo (ya delete + seed).

---

## ➕ Demo data badhana hai?

`supabase/seed.sql` kholo — 3 sections hain (institute / profiles / tests).
Naya table add karne ka tareeka:

1. Pehle us table ka asli schema dekho:
   ```bash
   grep -rn "CREATE TABLE.*teacher_attendance" supabase/migrations/
   ```
2. Phir `ON CONFLICT (id) DO UPDATE` ke saath INSERT likho
3. Column ka naam *andaza* se mat likhna — migration file se confirm kar lo,
   warna `column does not exist` aayega

**Yaad rakhne wale constraints:**
- `profiles.school_connect_id` format: `SC-(STU|PAR|TCH|INS)-{4, 6, ya 8 digits}`
- `profiles.school_connect_id` **UNIQUE** hai — har demo user ka alag

**Question papers (JEE Main / NEET PYQ) chahiye?** Pehle se maujood file hai —
`data/question-banks/supabase/seed_question_banks.sql`, usko bhi SQL Editor me
paste karke Run kar do (wo bhi re-runnable hai).

**Asli login account chahiye?** `supabase/seed.sql` ke **section 5** me
commented `auth.users` block hai — use uncomment karo (sirf demo project me).
Uske bina profiles directory me dikhenge, par login nahi ho payega.

---

## 🤖 Optional: terminal se bhi chal sakte ho

Agar baar-baar SQL Editor khona bhi zyada lagta hai:

```bash
# Supabase → Connect → Session pooler (port 5432) wali string
export DATABASE_URL='postgresql://postgres.<ref>:<pw>@aws-0-ap-south-1.pooler.supabase.com:5432/postgres'
export SEED_DEMO_DATA=true

npm run seed:demo     # demo data
npm run db:status     # kya applied hai
```

Ye `scripts/db-apply.mjs` chalata hai — ledger rakhta hai (kaunsi file chal
chuki), transaction me chalata hai (fail hone par kuch bhi aadha nahi ghusega),
aur **production guard** hai: agar `DATABASE_URL` aur `SUPABASE_URL` ka host
same hua to ruk jayega.

---

## 🆘 Troubleshooting

| Error | Wajah | Fix |
|---|---|---|
| `relation "profiles" does not exist` | Schema laga hi nahi | `supabase/setup/dashboard_setup.sql` chalao |
| `column "xyz" does not exist` | Purana schema | `dashboard_setup.sql` dobara chalao (latest schema) |
| `new row violates check constraint "profiles_school_connect_id_format"` | Connect ID ka format galat | `SC-STU-1001` jaisa use karo |
| `duplicate key violates unique constraint "unique_school_connect_id"` | Do users ka ek hi ID | Har demo user ko alag ID do |
| `Success. No rows returned` ke bajaye error | — | Poora error padho; zyadatar upar wale 4 me se ek hoga |
| Login nahi ho raha (profiles hain par sign-in fail) | `auth.users` me entry nahi | seed.sql section 5 dekho |
| Google login spinner ghoomta rahe | Redirect URL allow-list me nahi | Authentication → URL Configuration + [`GOOGLE_LOGIN_FIX.md`](./GOOGLE_LOGIN_FIX.md) |

---

## 📁 Files

| File | Kya hai |
|---|---|
| `supabase/seed.sql` | **Demo data** — SQL Editor me paste karne wali file |
| `supabase/verify_seed.sql` | Check karne wala script (sirf padhta hai) |
| `scripts/db-apply.mjs` | Optional terminal runner (ledger + prod guard) |
| `supabase/setup/dashboard_setup.sql` | Poora schema (naye project ke liye) |
