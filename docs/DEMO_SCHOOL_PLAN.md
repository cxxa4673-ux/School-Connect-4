# Demo School — ek asli school, jo ek button se aaye aur chala jaye

**Status:** plan only. Is document me code nahi hai — pehle design lock karna hai.
**Scope:** dependent (school-linked) student, teacher, parent aur campus console.
Independent student / platform content **is phase me nahi**.

---

## 0. Ek line me

Ek demo school (7 classes, teachers, timetable, register, homework, papers) **server par
asli rows** ke roop me banta hai — kisi real school se alag tenant. Jis account ko server ne
demo access diya hai, use dashboard par **Load / Remove** button milta hai, aur load ke baad
wahi account **School · Teacher · Student · Parent** lens me switch karke poora product chala
ke dekh sakta hai. Lens server verify karta hai — demo session kabhi real data ko chhoota
nahi, aur asli account demo rows ke bina kuch aur nahi dekhta.

---

## 1. Aaj kya hai — inventory

| Cheez | Kahan | Sach |
|---|---|---|
| Purana "demo" seed | `src/data/mockData.ts` (2,592 lines) | Aapke account ke andar ghusa fake data — `INITIAL_PROFILES` (Aarav Sharma, Rajesh, Dr. Vandana Rao, Apex Academy), `INITIAL_TESTS`, `SAMPLE_QUESTIONS`, attempts, bookmarks, goals, marketplace, chat channels, 3 "directories" |
| Demo pehchaan | `src/lib/userScope.ts` (`isDemoUser`, `DEMO_RECORD_IDS`) | Chat modals/ directories isse fake log dikhate hain |
| Persona preview | `RoleSwitcherBottomSheet.tsx` + `switchRole()` | Sirf DEV + local mode; real Supabase par kaam nahi karta, aur session hi badal deta hai |
| Login demo | pehle se hata diya | `clearDemoArtifacts()` bacha hai |
| Admin access | env `PLATFORM_ADMIN_EMAIL(S)` → `GET /api/platform-admin/status` | Server allowlist; client sirf verdict mirror karta hai |
| Role switch real mode me | — | **Nahi hai.** `canSwitchRoles()` Dev+local-only; `switchRole()` Supabase mode me jaan-boojh kar refuse karta hai |

### Verdict

- `mockData` **screen ka demo nahi, data ka jhooth** hai: wo aapke asli account ke saath mix
  ho jata hai (aapke dashboard par Apex Academy dikh sakta hai), delete karne ka koi raasta
  nahi, aur usme sirf 1 student/1 teacher hai — "poore school" jaisa kuch nahi.
- Jo chahiye wo **alag sandbox** hai jisme rows asli tables me hon — taki har screen, filter,
  count, register, timetable asli sawaal ka asli jawab de.
- `mockData` me ek hissa **rahega**: **syllabus chapters + NCERT resources**. Wo demo nahi,
  curriculum reference hai jo har real user ko chahiye.

---

## 2. Design — ek picture

```
  aapka account (real)                        demo sandbox (alag tenant)
  ────────────────────                        ──────────────────────────
  email → demo access?  ──yes──┐              institution_profile  "… (Demo)"
  (env allowlist / DB grant)   │               ├─ batches          Class 6-A … 12-A
                               │               ├─ enrolled_students   70
                               ▼               └─ enrolled_teachers    4
                   ┌────────────────────┐
                   │  X-Demo-Lens header │     profiles: demo principal / 4 teachers
                   │  admin|teacher|     │               70 students / 3 parents
                   │  student|parent     │
                   └─────────┬───────────┘     teacher_attendance        1,470
                             │                 teacher_assignments          21
                             ▼                 …marks / submissions
                   req.user := demo persona    institution_timetable_slots  252
                   (sirf us request ke liye)   tests 6 · questions 24 · attempts 40
                                               join requests 3 · audit 6
```

**Demo access = permission. Lens = identity.**
Lens ek HTTP header hai; server use demo persona me badal deta hai. Client par `currentUser`
bhi wahi persona ban jata hai — isliye har screen **bina kisi screen-level patch ke** waisi
dikhti hai jaise us role ka asli user dekhta hai.

---

## 3. The one rule (safety boundary)

> **Demo lens ke bina demo rows ka koi wajood nahi. Demo lens ke saath real rows ka koi
> wajood nahi.**

### 3.1 Server (jahan asli gate hai)

`server.ts` L774 par jo guard already 50 jagah lagta hai (aur module routes — teacher classroom,
learner classroom, timetable, storage — usi ko `deps` me lete hain), wahi ek line badlegi:

```ts
// aaj
const requireAppAuth = requireAuth(resolveAppUser);

// baad me — ek hi jagah, saare protected routes apne aap cover
const requireAppAuth = withDemoLens(requireAuth(resolveAppUser));
```

`withDemoLens` ka kaam:

```
asli user resolve hone ke baad:
  header X-Demo-Lens nahi            → aage badho, kuch nahi badla
  path /api/platform-admin/*         → lens ignore (admin console asli admin hi rahe)
  path /api/demo/*                   → lens ignore (ye routes khud caller dekhte hain)
  ├─ caller ke email par demo access?   nahi → 403 DEMO_NOT_ALLOWED
  ├─ caller ka dataset seeded hai?      nahi → 409 DEMO_NOT_SEEDED
  ├─ us role ka persona hai?            nahi → 409 DEMO_PERSONA_MISSING
  └─ req.user = { id: persona.id, role: persona.role, demo: true }
                req.demoCaller = asli uid (log ke liye)
```

Isi ek jagah se **teacher classroom, learner classroom, timetable, assignment submit,
storage** — sab demo persona ban jate hain, kyunki ye sab `req.user` padhte hain.

### 3.2 Client (jahan data padha jata hai)

App hydration `src/services/dataService.ts` ke `fetchCollection()` se hub hota hai (Supabase
direct, RLS-scoped). Demo rows tab hi dikhenge jab RLS unhe is caller ko de. Isliye **teen
parat** ka hisaab hi yahan asli faisla hai:

| Parat | Tables | Demo me kaise padhi jayengi |
|---|---|---|
| **A. World-readable** (aaj `USING(true)`) | `profiles`, `tests`, `questions`, `test_attempts`, `syllabus_chapters`, `student_syllabus_records`, `bookmarks`, `daily_goals`, `chat_channels`, `chat_messages` | **Kuch nahi badalna** — client seedha padh lega (aur likh bhi lega) |
| **B. Own-row** (`id/actor = auth.uid()`) | `institution_profile`, `audit_logs` — **sirf ye 2** | **Ek column + policy me `OR`** (neeche §5.2) |
| **C. Server-only** (RLS on, anon/authenticated se `REVOKE`) | `teacher_attendance`, `teacher_assignments` + `_marks` + `_submissions`, `institution_timetable_slots`, `join_requests`, `institution_reviews`, `storage_objects` | Sirf server API se — yahi **lens** ka kaam hai |

Yahi sabse zyada bharosa dene wali baat hai: **A** badalna hi nahi, **C** hamesha server se,
aur **B** sirf **do** tables.

### 3.3 Client header

`src/services/serverAuth.ts` canonical helper hai, par **27 call sites abhi bhi raw
`fetch('/api…')`** karte hain. Isliye:

1. `serverAuth.ts` me `demoHeaders()` — `authorizedFetch()` aur naya `apiFetch()` dono isse
   guzarte hain;
2. Phase 3 me 27 raw call sites ko `apiFetch()` par move (mechanical);
3. guard test: `src/` me naya `fetch('/api` na aaye — aaj ke 27 allowlist me, list sirf
   chhoti honi chahiye (ratchet, button-inventory jaisa).

Warna demo student ka submit "as yourself" chala jayega — wahi silent mismatch jo sabse
mushkil se pakda jata hai.

### 3.4 Teen chhoti par safety (ye bug bhoolna aasan hai)

1. **Header par bharosa nahi.** `X-Demo-Lens` client bhejta hai, isliye asli boundary header
   nahi hai — **RLS (A/B) + service-role routes (C)** hain. Header sirf "kaunsa persona"
   chunta hai, aur wo bhi access check ke baad.
2. **Asli profile kabhi overwrite na ho.** Demo lens me `currentUser` sirf memory me persona
   hota hai. `upsertCollection('currentUser', …)` demo lens me **band** rahega — warna
   persona row asli user ke naam se likhi ja sakti hai (ya ulta). Exit par profile **server se
   dobara** padhi jayegi, cache se nahi.
3. **Lens aur logout ek saath.** `sign out` pehle lens clear karta hai, phir session. Reload
   par lens `sessionStorage` se wapas aata hai, par har call par server dobara access check
   karta hai — storage me kuch bhi likha ho, bina access ke kuch nahi khulta.

---

## 4. Demo school me kya hoga

| Cheez | Count | Detail |
|---|---|---|
| Institution | 1 | `<aapke school ka naam> (Demo)`; `listing_status: 'off'` (public directory me kabhi nahi) |
| Batches | 7 | Class 6-A … 12-A. Har ek: class teacher, room, schedule, seats |
| Teachers | 4 | Physics (11–12), Maths (9–12), Science (6–10), English (6–10) |
| Principal | 1 | `institute_designation: 'principal'` — non-teaching, console **campus skin** me |
| Students | 70 | 10 per class, deterministic naam (hash se), 48% ladkiyan, `SC-DEMO-…` ids |
| Parents | 3 | `linked_child_ids` se bachche se juda — parent lens ke liye |
| Timetable | 252 | 7 batches × 6 days × 6 periods, teacher clash-free grid |
| Attendance | 1,470 | pichhle 21 din × 70 students; ~88% present / 7% late / 5% absent |
| Assignments | 21 | 3 per batch (2 homework + 1 test), rubric 4 criteria |
| Marks | 210 | har assignment × har student; ~60% graded, 25% submitted, 15% pending |
| Submissions | ~126 | note-only (demo me storage par depend nahi) |
| Questions | 24 | `owner_scope: 'institution'`, `institution_id: DEMO-…` |
| Tests | 6 | 5 published (class-targeted, window open) + 1 draft — audience rule pass |
| Attempts | ~40 | student lens ke paas 3 (strong / average / weak) |
| Join requests | 3 · **Audit** 6 | console ke tabs bhare dikhein |

**≈ 2,300 rows, 0 files.** Seed target **< 10 seconds** (chunked, 3 parallel streams).

> Upload bhi test hoga: demo student khud ek PDF attach karke submit kar sakta hai —
> storage configured ho to asli upload, warna note-only (dono valid states hain).

---

## 5. Data model

### 5.1 Do naye tables (ek migration)

```sql
create table demo_datasets (
  id             text primary key,        -- 'demo_ab12cd34'
  owner_id       text not null unique,    -- asli auth uid
  institution_id text not null unique,    -- institution_profile.school_connect_id
  school_name    text not null default '',
  seed_version   integer not null default 1,
  counts         jsonb not null default '{}'::jsonb,
  created_at     timestamptz not null default now()
);

create table demo_access_grants (
  email      text primary key,            -- lowercase
  granted_by text not null,
  granted_at timestamptz not null default now(),
  note       text not null default ''
);
```

Dono: RLS on, `REVOKE ALL … anon, authenticated`, `GRANT ALL … service_role`. Koi public
policy nahi — sirf server padhta hai.

### 5.2 Do own-row tables — ek column, do policies

`audit_logs` SELECT aaj `actor_id = auth.uid()` ya "real uid institution_admin hai" par chalta
hai — demo principal (jo real uid hai hi nahi) ke rows is caller ko kabhi nahi milenge, aur
demo console ka Audit tab khaali rahega. Isliye `demo_owner` **do** jagah:

```sql
alter table institution_profile add column if not exists demo_owner text;
alter table audit_logs         add column if not exists demo_owner text;

create index if not exists idx_ip_demo_owner
  on institution_profile (demo_owner) where demo_owner is not null;
create index if not exists idx_audit_demo_owner
  on audit_logs (demo_owner) where demo_owner is not null;

-- institution_profile: apni row YA apna demo school
drop policy if exists "ip_select_auth" on institution_profile;
create policy "ip_select_auth" on institution_profile for select to authenticated
  using (id = auth.uid()::text or demo_owner = auth.uid()::text);
-- insert/update/delete bhi wahi OR

-- audit_logs: apna actor, ya apne demo school ka log
drop policy if exists "audit_select_admin_or_own" on audit_logs;
create policy "audit_select_admin_or_own" on audit_logs for select to authenticated
  using (
    actor_id = auth.uid()::text
    or demo_owner = auth.uid()::text
    or (select role from profiles where id = auth.uid()::text) = 'institution_admin'
  );
-- insert: `or demo_owner = auth.uid()::text` (WITH CHECK me bhi)
```

Isi se console ka `fetchCollection('institution', { id: currentUser.id })` demo row utha
leta hai **aur** demo console me ki gayi har admin action ka audit row bhi dikhta hai —
client me ek line bhi nahi badalti.

### 5.3 Rows ko pehchanne ka tarika — id prefix

Har demo row ka id banate waqt hi tay:

```
demo_<short>_…        short = md5(owner uid) ke pehle 8 hex
profiles.id                              demo_ab12cd34_s07
institution_profile.id                   demo_ab12cd34_admin   (= principal ka id)
institution_profile.school_connect_id    DEMO-AB12CD34
teacher_attendance.id                    demo_ab12cd34_att_b10_20261014_s07
tests.id                                 demo_ab12cd34_t_10
```

- Insert me id **hum** dete hain (`gen_random_uuid()` default chalta hi nahi).
- Delete = `id like 'demo_ab12cd34_%'` — exact, sirf usi user ka.
- **Column nahi, prefix** (sirf wahi 2 own-row tables chhod kar): 12 tables me `is_demo`
  daalna, har naye table me dobara daalna, aur ek bhool = ek row delete se bach gayi.

### 5.4 Delete order (FK safe)

```
teacher_assignment_marks → teacher_assignment_submissions → teacher_assignments
→ teacher_attendance → institution_timetable_slots → test_attempts → questions
→ tests → join_requests → audit_logs → profiles → institution_profile
→ demo_datasets
```

Har step chunked (500 ids). End par **verification pass**: har table me
`count(*) where id like 'demo_x_%'` = 0. Ek bhi bacha → response me `leftovers: {...}` aur
dataset `partial` state (user dobara Remove dabaye).

---

## 6. Server API

| Route | Kaam | Codes |
|---|---|---|
| `GET /api/demo/status` | `{ configured, canUseDemo, dataset: { id, seededAt, counts, version } \| null }` — bilkul platform-admin status jaisa shape | — |
| `POST /api/demo/seed` | Dataset banata hai. Idempotent | `DEMO_NOT_ALLOWED`, `DEMO_ALREADY_SEEDED`, `SEED_FAILED` |
| `POST /api/demo/reseed` | Delete + fresh (button ka "Reload") | same |
| `DELETE /api/demo` | Poora sandbox delete + verify | `DEMO_NOT_ALLOWED`, `DEMO_NOT_SEEDED`, `DEMO_PARTIAL` |
| `GET /api/demo/personas?lens=` | us lens ke personas (70 students / 4 teachers) | `DEMO_NOT_SEEDED` |
| `GET /api/demo/persona?lens=&id=` | poora profile JSON jo client `currentUser` banata hai | `DEMO_PERSONA_MISSING` |
| `GET/POST/DELETE /api/platform-admin/demo-access` | Gmail add/remove/list — **sirf platform admin** | `NOT_PLATFORM_ADMIN` |

Sab routes `requireAppAuth` ke peeche; `/api/demo/*` par lens ignore (§3.1).

---

## 7. Access kaise milega

Teen darwaze, teeno server par:

1. **Env** — `DEMO_ACCESS_EMAILS=a@b.in,c@gmail.com` (wahi parser jo `PLATFORM_ADMIN_EMAILS`
   ka hai). Ek hi Gmail **dono** lists me ho sakta hai — admin console + demo access saath.
2. **In-app grant** — platform admin console me "Demo access" panel: Gmail add/remove →
   `demo_access_grants` + audit. School ko access dene ke liye deploy badalna nahi padega.
3. **Kabhi nahi** — role, profile field, ya client flag se. Client ka `demoAccess` sirf
   `/api/demo/status` ka mirror hai, exactly jaise `platformAdmin` aaj hai.

Na env, na grant → feature **poori tarah invisible** (button nahi, route 403).

---

## 8. UI — kahan kya dikhega

### 8.1 Load / Remove card (`DemoSchoolCard`)

Ek component, 4 jagah mount, khud ko gate karta hai:

| Jagah | Kiske liye |
|---|---|
| Campus console → Overview ke sabse upar | institution_admin |
| Teacher desk → Overview | teacher |
| Student dashboard (`LearnerCampusCard` ke upar) | student |
| Parent dashboard → Overview | parent |

States: **not seeded** (kya milega + Load) → **seeding** (step-wise progress: Batches →
Students → Timetable → Register → Homework → Papers) → **seeded** (counts, 4 lens buttons,
Remove with 2-step confirm) → **removing**.

### 8.2 Lens switcher

Wahi segmented pattern jo `PortalSwitcher` (Campus ⇄ Teaching) ka hai:

```
[ School ] [ Teacher ] [ Student ] [ Parent ]
```

- Console rail ke bottom me (sidebar section "Demo school")
- Teacher desk rail me bhi
- Student/parent dashboard par ek persistent pill:
  `Demo · 10-A · Aarav · [Switch] [Exit]` — kisi bhi lens se wapas aane ka raasta

`Exit` → lens clear, asli account wapas. `Sign out` pehle lens clear karta hai, phir logout —
"demo student ke roop me signed in" wali state kabhi nahi bachti.

### 8.3 Kya nahi badlega

Do skins alag rahenge (console `inst-*`, desk `gb-portal`) — demo inhe mix nahi karta.
Koi naya tab nahi: Load card hai, lens switcher ek control hai (jaise PortalSwitcher).

---

## 9. Purana demo hataana (Phase 0)

Yeh alag kaam hai aur **sabse pehle**, kyunki jab tak purana seed zinda hai, naya demo
"doosra jhooth" lagega.

### 9.1 `mockData.ts` ke do hisse

| Hissa | Kya | Faisla |
|---|---|---|
| **Curriculum** | `INITIAL_SYLLABUS`, `INITIAL_NCERT_RESOURCES` | **Rakho**, `src/data/curriculum.ts` me move |
| **Fake users/data** | `INITIAL_PROFILES`, `INITIAL_INSTITUTION`, `SAMPLE_QUESTIONS`, `INITIAL_TESTS`, `INITIAL_TEST_ATTEMPTS`, goals, bookmarks, chat, marketplace, 3 directories, `TEACHER_CLASSES` | **Delete** |

### 9.2 Iska matlab

- Local mode (bina Supabase) me app **khaali** dikhega — koi Aarav Sharma nahi. Wo sahi hai:
  local mode = device account. Jahan seed dikhta tha wahan **honest empty state** (app me
  already maujood hain).
- ⚠️ `INITIAL_PROFILES.student` **12+ jagah fallback** hai (`setCurrentUser(INITIAL_PROFILES.student)`)
  aur 8 test files usi se boot karti hain. Isliye pehle ek explicit `NO_USER` fallback,
  phir delete — mechanical, par bina tests ke nahi.

### 9.3 Phase 0 deliverables

1. "Preview another persona" sheet delete (wahi fake identities load karta tha).
2. `isDemoUser` directories chat modals se hatao; khaali directory par modal imandaari se kahe
   "abhi koi classmate nahi — school join karne par dikhega".
3. `INITIAL_PROFILES` fallbacks → `NO_USER`; app empty states par chale.
4. `mockData.ts` delete; curriculum move.
5. Guard: `noSeededIdentities.test.ts` — koi screen seed profile render na kare.

---

## 10. Migration

**Ek naya migration:** `20261023120000_demo_school.sql` (dono tables + `demo_owner` on `institution_profile` **aur** `audit_logs`
+ policies + indexes). House style ke 5 sync points:

| File | Kya |
|---|---|
| `supabase/migrations/20261023120000_demo_school.sql` | asli file |
| `supabase/RUN_PENDING_MIGRATIONS.sql` | 10th block (body verbatim) |
| `supabase/dashboard_setup.sql` | `-- FILE:` block → `npm run sync:setup-sql` |
| `supabase/CHECK_PENDING_MIGRATIONS.sql` | 10th check row |
| `scripts/check-pending-batch.mjs` | `PENDING[]` me 10th naam |

**Aapko run karna hai — pending 9 + naya 1 = 10:** ek hi paste,
`RUN_PENDING_MIGRATIONS.sql`, phir `CHECK_PENDING_MIGRATIONS.sql` me 10 rows sab `OK`.
Order wahi rahega (teacher records → assignment columns → CBT audience → storage ledger →
question scope → syllabus copy → storage provider → timetable → submissions → **demo school
(sabse last)**), kyunki demo seed in sab par depend karta hai.

---

## 11. Tests

| File | Kya pin karega |
|---|---|
| `demoAccess.test.ts` | env allowlist + grant table ka OR; kisi ke paas na ho → 403 |
| `demoLens.test.ts` | header ke bina `req.user` unchanged; access nahi → 403; dataset nahi → 409; persona nahi → 409; valid → `req.user` = persona, `demo_` prefix; **platform-admin path par lens ignore** |
| `demoSeed.test.ts` | idempotent seed; counts; deterministic attendance; timetable clash-free; removal **har table** ko chhoota hai |
| `demoIsolation.test.ts` | demo lens se kiya write real institution/student par kabhi na land kare |
| `demoSchoolData.test.ts` | pure helpers: naam generator, attendance pattern, period grid, lens → home route |
| `DemoSchoolCard.test.tsx` | 4 states; `demoAccess` false → kuch render nahi; remove 2-step |
| `DemoLensSwitcher.test.tsx` | sirf access par dikhe; Exit asli user laaye; reload ke baad lens bacha rahe |
| `noSeededIdentities.test.ts` | purana seed wapas na aaye (Phase 0 guard) |

Purane suites `demoModeOff`, `staleDemoSession`, `userScope` Phase 0 me update honge — intent
wahi: fake identity kabhi na dikhe.

---

## 12. Phases

| # | Kya | Size | Aapko kya dikhega |
|---|---|---|---|
| **0** | Purana demo saaf: persona preview, chat directories, seeded identities, `mockData` split | **L** | App me koi fake naam/data nahi; khaali jagah par honest empty states |
| **1** | Migration + access (env + admin grant + `/api/demo/status`) | **S** | Aapke account par `canUseDemo: true` (bas) |
| **2** | Seed engine + delete + verification (server only) | **L** | `POST /api/demo/seed` se ~2,300 rows (UI nahi) |
| **3** | Lens middleware + personas API + `apiFetch()` sweep | **M** | `curl` se teeno role ka data alag dikhega |
| **4** | UI: Load/Remove card + lens switcher + persistent pill | **M** | Button, progress, switch — plan zameen par |
| **5** | Polish: demo banner, audit entries, docs, guards | **S** | Feature finished |
| **6** | *(optional)* Demo chat/doubts + library material — har tab bhara dikhe | **M** | Chat bhi zinda |

**Order kyun:** 0 pehle (warna do demo systems saath), phir data (1–2), phir identity (3),
phir UI (4). Har phase ke baad `tsc` + uske tests; ek hi branch, ek final verification
(`vitest` full + build + `check:*`).

---

## 13. Decisions — aapke jawab chahiye

1. **School ka naam?** `<aapke school ka naam> (Demo)` (familiar) **ya** fixed
   `Sunrise Public School (Demo)` (sabke liye same)? — mera vote: aapke naam wala.
2. **Classes?** Class **6–12** (7 batches, 70 students) **ya** sirf **9–12** (4 batches,
   40 students, chhota/tez)? — mera vote: 6–12, 8–10 students per class.
3. **Demo access kaun de sakta hai?** Sirf **platform admin** (aaj ka admin email) in-app
   grant kar sake — theek? (Env hamesha rahega.)
4. **Phase 6 (chat/doubts) abhi chahiye ya baad me?** — mera vote: baad me.

Baaki design main decide kar chuka hoon (alag tenant, per-user sandbox, prefix delete,
`demo_owner` sirf `institution_profile` par, lens = header, purana demo delete) — kisi par
aapki aapatti ho to bata dena.

---

## 14. Non-goals

- Independent student ka demo — aapne kaha, baad me.
- Real school ke andar demo rows mix karna — **kabhi nahi**, hamesha alag tenant.
- Demo user ko asli demo account ka password/session dena — **nahi**, lens hi kaafi hai.
- Payment / marketplace / storage-heavy demo — 0 files, 0 orders.
- Public directory me demo school — `listing_status: 'off'`, hamesha. Isliye demo school ke
  **public reviews / public profile page** bhi is phase me nahi (wo page sirf listed school
  dikhata hai — demo ko listed karna hi matlab usse sabke saamne daal dena).

---

## 15. Do honest risks

1. **Phase 0 bada hai.** `INITIAL_PROFILES` 12+ jagah fallback hai, 8 test files usi par
   boot karti hain. Mechanical, par chhune me bada — isliye alag commit series, har step par
   green tests, taki bigde to demo feature par ilzaam na aaye.
2. **Lens ke bina likha gaya naya server route demo me "as yourself" chalega.** `req.user`
   padhne wale routes apne aap theek hain, par koi route jo `req.user` ke bajaye token se
   uid nikaale wo exception hoga. Isliye Phase 3 me ek **audit script**: har `requireAppAuth`
   route ke body me `sessionUser(req)`/`req.user` ka use check kare, aur list pin kar de.
