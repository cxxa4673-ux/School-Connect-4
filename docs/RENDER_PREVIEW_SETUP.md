# Render Preview + Demo Data — line-by-line setup

> ## ⚠️ Pehle [DEMO_DATA_SUPABASE.md](./DEMO_DATA_SUPABASE.md) padho
>
> Demo data ka **asli aur sabse aasan** tareeka wahan hai (2 minute, Supabase
> SQL Editor). Ye Render wala doc sirf tab kaam ka hai jab tum Render pe deploy
> karna chaho — aur tab bhi **database Supabase ka hi rahega**, kyunki Render
> Postgres me Auth / PostgREST / Realtime / Storage nahi milte (is app ke liye
> zaroori hain).

> **Maqsad:** preview dekhna aasan ho, aur demo data Supabase me baar-baar
> manually dalna band ho. Ab poora flow GitHub se chalta hai:
>
> ```
> git push <branch>
>      ↓
> Render build:  npm ci  →  npm run build  →  npm run seed:demo
>                                                    ↓
>                                          Supabase Postgres (demo project)
>      ↓
> https://school-connect-preview.onrender.com   ← bas yahi kholo
> ```
>
> Demo data ab ek SQL file hai repo me (`supabase/seed.sql`). Badlo, push karo,
> deploy pe khud chala jayega. Koi SQL editor, koi copy-paste nahi.

**Total time: ~25 min (ek baar). Uske baad har push pe preview khud update.**

---

## 0. Pehle ye samajh lo — 3 cheezein jo aksar ulajh deti hain

| # | Baat | Kyun zaroori hai |
|---|---|---|
| 1 | **Render free plan 15 min idle ke baad sota hai** | Pehla load ~30-60s leta hai. Preview ke liye chal jata hai, par "turant khule" chahiye to `plan: starter` ($7/mo). |
| 2 | **Supabase ka direct connection IPv6-only hai** | `db.<ref>.supabase.co:5432` Render se **connect nahi hoga**. Pooler wali string lena zaroori hai — Step 3 dekho. |
| 3 | **`VITE_*` vars BUILD time pe bake hote hain** | Env var badalne ke baad sirf redeploy se kaam nahi chalega — **"Clear build cache & deploy"** karna padega. Step 7 dekho. |

---

## Step 1 — Render account (2 min)

1. [render.com](https://render.com) → **Get Started** → **Login with GitHub**
2. GitHub authorize karo (Render ko repo read access chahiye)

> Free (Hobby) workspace: 1 member, 25 services, 5 GB bandwidth/mo. Is kaam ke
> liye kaafi hai.

---

## Step 2 — Demo ke liye **alag** Supabase project banao (5 min)

> ⚠️ Production project me demo data mat dalo. Is repo ki likhi hui policy hai
> ("Zero fake data policy" — `src/components/admin/` me): demo seed kabhi
> production Supabase me nahi jata. `scripts/db-apply.mjs` bhi agar dekhe ki
> `DATABASE_URL` aur `SUPABASE_URL` ka host same hai to **khud ruk jata hai**.

1. [supabase.com](https://supabase.com) → **New project**
2. Name: `school-connect-demo`
3. Region: **South Asia (Mumbai)** — `ap-south-1` (Kolkata se sabse nazdeek)
4. Database password banao aur **kahin save kar lo** (Step 3 me chahiye)
5. Project ready hone do (~2 min)

---

## Step 3 — Demo project me schema apply karo (5 min)

Naye project me tables khali hain. Schema lagana padega.

**Raasta A — SQL Editor (sabse aasan):**

1. Supabase Dashboard → left menu → **SQL Editor** → **New query**
2. Repo ki `supabase/setup/dashboard_setup.sql` kholo, **poori copy** karo, paste karo → **Run**
   - Agar 455 KB file se editor slow ho jaye, to `supabase/setup/setup_part1.sql`
     → `setup_part2.sql` → `setup_part3.sql` → `setup_part4.sql` alag-alag chalao
3. Green "Success. No rows returned" aana chahiye

**Raasta B — CLI (advanced):**

```bash
supabase link --project-ref <ref>
supabase db push
# (is repo me supabase/config.toml nahi hai — pehle `supabase init` karna padega)
```

**Verify karo** — SQL Editor me ye chalao:

```sql
select count(*) from information_schema.tables where table_schema = 'public';
```

40+ aana chahiye. Kam aaye to schema adhoora laga hai.

---

## Step 4 — Connection string nikaalo (⚠️ sabse zyada galti yahi hoti hai)

1. Supabase Dashboard → upar **Connect** button
2. **Session pooler** select karo (port **5432**, pooler host)
3. URI copy karo. Kuch aisa dikhega:

```
postgresql://postgres.abcdefghijk:MyPass%402024@aws-0-ap-south-1.pooler.supabase.com:5432/postgres
```

| Endpoint | Port | IPv4? | Use karo? |
|---|---|---|---|
| `db.<ref>.supabase.co` (direct) | 5432 | ❌ IPv6 only (IPv4 paid add-on hai) | **Nahi** — Render se fail |
| `aws-0-<region>.pooler.supabase.com` (session) | **5432** | ✅ | **Haan — yahi lo** |
| `aws-0-<region>.pooler.supabase.com` (transaction) | 6543 | ✅ | Backup (prepared statements nahi chalte) |

> Password me `@ # $ %` jaise special chars hain to URL-encode karne padte hain
> (`@` → `%40`). Supabase ki copy wali string me ye pehle se encoded hota hai.

---

## Step 5 — Repo me kya kya add kiya gaya hai

| File | Kya karta hai |
|---|---|
| `render.yaml` | Render Blueprint — service ka poora definition (branch, build, env vars) |
| `scripts/db-apply.mjs` | SQL files ko seedha Postgres me apply karta hai (checksum ledger ke saath) |
| `supabase/seed.sql` | **Demo data** — 1 institute + 7 profiles + 2 tests (idempotent) |
| `.env.example` | Naye vars: `DATABASE_URL`, `SEED_DEMO_DATA`, `SEED_ALLOW_PROD`, ... |
| `package.json` | Naye scripts: `seed:demo`, `db:migrate`, `db:status`, `db:bootstrap`, `db:apply` + `pg` dependency |

---

## Step 6 — Render pe service banao (5 min)

**Raasta A — Blueprint (recommended, sab kuch repo se):**

1. Render Dashboard → **New +** → **Blueprint**
2. Repo `cxxa4673-ux/School-Connect-4` select karo → **Connect**
3. Render `render.yaml` dhoondh lega aur service dikhayega → **Apply**
4. `sync: false` wale vars ke liye ek form aayega → Step 7 ke hisaab se bharo
5. **Apply** → pehla build shuru (free plan pe **5-8 min**)

**Raasta B — manual (agar Blueprint me koi error aaye):**

**New +** → **Web Service** → repo select karo, aur ye bharo:

| Field | Value |
|---|---|
| Runtime | `Node` |
| Region | `Singapore` (Kolkata ke nazdeek) |
| Branch | `arena/82884f93-school-connect-4` (ya jis pe kaam chal raha hai) |
| Build Command | `npm ci && npm run build && npm run seed:demo` |
| Start Command | `node dist/server.cjs` |
| Health Check Path | `/api/health` |
| Plan | `Free` |

---

## Step 7 — Environment variables (5 min)

Render → service → **Environment** tab. Ye bharo:

| Key | Value | Kahan se milega |
|---|---|---|
| `DATABASE_URL` | Step 4 wali pooler string | Supabase → Connect |
| `SEED_DEMO_DATA` | `true` | Demo data chahiye to; `false` = band |
| `VITE_SUPABASE_URL` | `https://<ref>.supabase.co` | Supabase → Project Settings → API |
| `VITE_SUPABASE_ANON_KEY` | anon **public** key | wahi API page |
| `SUPABASE_URL` | `https://<ref>.supabase.co` | same as VITE wala |
| `SUPABASE_ANON_KEY` | anon **public** key | same |
| `SUPABASE_SERVICE_ROLE_KEY` | service_role key ⚠️ SECRET | wahi API page |
| `VITE_APP_URL` | `https://school-connect-preview.onrender.com` | Render service ka URL |
| `ALLOWED_ORIGIN` | `https://school-connect-preview.onrender.com` | CORS allow-list |
| `CORS_ORIGIN` | `https://school-connect-preview.onrender.com` | CORS allow-list |
| `APP_SESSION_SECRET` | `openssl rand -hex 48` se bana lo | terminal me chalao |
| `NODE_ENV` | `production` | — |

> 🔒 **`SUPABASE_SERVICE_ROLE_KEY` aur `DATABASE_URL` kabhi `VITE_` prefix ke
> saath mat dalna** — `VITE_` vars browser bundle me chale jate hain aur koi bhi
> copy kar sakta hai.

> ⚡ **`VITE_*` badalne ke baad:** Render → **Manual Deploy → "Clear build cache & deploy"**.
> Sirf redeploy se purana baked bundle hi rahega.

---

## Step 8 — Supabase me preview URL allow karo (2 min)

**Ye bhool gaye to login kaam hi nahi karega** (Google OTP / email link redirect fail).

1. Supabase → **Authentication** → **URL Configuration**
2. **Site URL** = `https://school-connect-preview.onrender.com`
3. **Redirect URLs** → **Add URL** = `https://school-connect-preview.onrender.com/**`
4. Google login use kar rahe ho to Google Cloud Console → Credentials →
   Authorized JavaScript origins me preview URL add karo
   (detail: [`docs/GOOGLE_LOGIN_FIX.md`](./GOOGLE_LOGIN_FIX.md))

---

## Step 9 — Push karo, preview dekho

```bash
git add -A
git commit -m "chore: Render preview + demo seed"
git push origin <tumhari-branch>
```

Render → **Events** tab → "Build succeeded" → URL kholo.

**Verify checklist:**

- [ ] `https://...onrender.com/api/health` → 200
- [ ] `https://...onrender.com/api/public-config` → `supabaseUrl` dikhe
- [ ] Supabase → **Table Editor** → `profiles` → **7 demo rows**
- [ ] `institution_profile` → 1 row ("Demo Public School")
- [ ] `tests` → 2 demo rows
- [ ] Build log me `[db-apply] ✅ supabase/seed.sql` dikha hoga

---

## Roz ka workflow (bas itna)

```bash
# 1. Code badlo
# 2. Push karo
git push origin <branch>
# 3. 2-5 min baad preview khud update ho jata hai
```

**Demo data badalna hai?** `supabase/seed.sql` edit karo → push → build me khud
chal jayega. Har deploy pe demo **reset** hota hai (`--force` ki wajah se),
taaki hamesha ek jaana-pehchana state mile. Reset band karna ho to
`SEED_DEMO_DATA=false` kar do.

---

## Demo data kaise badhayenge

`supabase/seed.sql` kholo — 3 sections hain (institute / profiles / tests).
Naya table add karna ho to:

1. Pehle us table ka schema check karo:
   ```bash
   grep -rn "CREATE TABLE.*teacher_attendance" supabase/migrations/
   ```
2. Phir `ON CONFLICT (id) DO UPDATE` ke saath INSERT likho (re-runnable rehne ke liye)
3. Push karo

**Built-in constraints yaad rakho:**
- `profiles.school_connect_id` format: `SC-(STU|PAR|TCH|INS)-{4,6,8 digits}` (CHECK)
- `profiles.school_connect_id` **UNIQUE** hai
- `profiles.id` pe `auth.users` ka FK nahi hai — isliye bina login account ke bhi
  directory/dashboard me dikhega

**Question papers (JEE Main / NEET PYQ) chahiye?** Alag file pehle se hai:

```bash
node scripts/db-apply.mjs data/question-banks/supabase/seed_question_banks.sql
```

**Asli login account chahiye?** `supabase/seed.sql` ke section 5 me commented
`auth.users` block hai — usse uncomment karo (sirf demo project me).

---

## Migrations (schema badlav) kaise chalayenge

⚠️ **Pehle baar me ye zaroor karo** — warna 88 purani migrations dobara chalne
ki koshish karengi aur error aayega (tumhara schema `dashboard_setup.sql` se
pehle hi laga hua hai):

```bash
# Sirf baseline mark karta hai, kuch RUN nahi karta
DATABASE_URL='postgresql://...' npm run db:bootstrap

# Verify
DATABASE_URL='postgresql://...' npm run db:status
```

Uske baad `render.yaml` me buildCommand badal do:

```yaml
buildCommand: npm ci && npm run build && npm run db:migrate && npm run seed:demo
```

Ab har naya `supabase/migrations/*.sql` push pe **ek hi baar** chalega (ledger
checksum se track karta hai ki kaunsa chal chuka).

| Command | Kya karta hai |
|---|---|
| `npm run seed:demo` | demo data (har baar, reset ke saath) |
| `npm run db:migrate` | sirf nayi migrations (ek baar) |
| `npm run db:status` | kya applied hai, kya pending hai (koi write nahi) |
| `npm run db:bootstrap` | schema ko "pehle se laga hua" mark karo, bina chalaye |
| `npm run db:apply -- <file.sql>` | koi bhi ek SQL file |

---

## Troubleshooting

| Symptom | Wajah | Fix |
|---|---|---|
| Build log me `getaddrinfo ENOTFOUND db.<ref>.supabase.co` | Direct (IPv6) connection liya | Step 4 — pooler wali string lo |
| `Connection terminated unexpectedly` | Galat port / password encode nahi hua | 5432 (session pooler) use karo; password URL-encode karo |
| `[db-apply] ... skip kar raha hoon` | `SEED_DEMO_DATA=true` nahi hai | Render env me set karke redeploy |
| `[db-apply] RUK GAYA — seed ka target wahi database hai...` | Prod guard ne roka | Alag demo project banao, ya jaan kar `SEED_ALLOW_PROD=1` |
| `relation "profiles" does not exist` | Schema laga hi nahi | Step 3 dobara karo |
| `duplicate key value violates unique constraint "unique_school_connect_id"` | Do profiles ka same connect id | seed.sql me unique id do |
| `new row violates check constraint "profiles_school_connect_id_format"` | Format galat | `SC-STU-1001` jaisa format use karo |
| Preview pe dashboard blank / "not configured" | `VITE_*` build time pe nahi mile | Env set karke **Clear build cache & deploy** |
| Pehla load bahut slow (~40s) | Free tier 15 min baad sota hai | `plan: starter` ($7/mo) ya uptime ping lagao |
| Google login me spinner ghoomta rahe | Redirect URL allow-list me nahi | Step 8 + `docs/GOOGLE_LOGIN_FIX.md` |
| `npm ci` fail: lockfile out of sync | `package.json` aur lock mismatch | `npm install` locally → lock commit karo |

---

## Kharcha

| Cheez | Free | Paid |
|---|---|---|
| Render web service | **₹0** (15 min baad sota hai) | Starter $7/mo (always on) |
| Render per-PR previews | ❌ nahi | Pro workspace $25/mo |
| Supabase demo project | **₹0** (500 MB, 1 week idle pe pause) | Pro $25/mo |
| Supabase branching (har PR ka apna DB) | ❌ nahi | $0.01344/branch/hour (~$0.40 for 30h) |

**Is setup ki keemat: ₹0.** Sirf demo Supabase project alag banana hai (free tier
me 2 projects milte hain).

---

## Aage badhana ho to

1. **Preview kabhi na sove** → `render.yaml` me `plan: free` ki jagah `plan: starter` ($7/mo)
2. **Har PR ka alag preview URL** → Render Pro ($25/mo) + `render.yaml` me neeche
   commented `previews:` block uncomment karo
   - yaad rakho: `sync: false` vars previews me copy **nahi** hote — Render
     Dashboard me **Environment Group** banao aur Blueprint se reference karo
3. **Har PR ka alag database** → Supabase Pro branching; `supabase/seed.sql`
   usi ko milta hai, migrations bhi `supabase/migrations/` se khud apply hote hain

---

## Security notes

- `DATABASE_URL` aur `SUPABASE_SERVICE_ROLE_KEY` sirf server-side — kabhi `VITE_` nahi
- Demo project production se bilkul alag
- `supabase/seed.sql` ka section 5 (`auth.users`) default se commented hai —
  demo password `Demo@1234` production me kabhi nahi
- Render Blueprint `sync: false` use karta hai, isliye secrets repo me nahi jate
