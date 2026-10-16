# FINAL PLAN (reviewed) — "Tuition Owner" + designation-driven profiles & permissions

> **Status: IMPLEMENTED + MERGED (2026-10-16).** Ye plan PR #184 par tha; **PR #184 `main` me merge ho chuka hai** (merge commit `3ebab223`, tree PR head `2a21c92f` se byte-identical). Ye `PLAN_INDEPENDENT_TEACHER_V3.md` ko replace karta hai.
>
> **v4 = self-review ke baad.** Neeche Part 0 me batata hoon ki review me kya kya badla — 3 naye critical bugs mile jo pehle plan me the hi nahi.
>
> **Implementation status — sab kuch ship ho chuka hai:**
>
> | Phase | State | Where |
> |---|---|---|
> | P1 designation engine | ✅ | `src/lib/designations.ts` (matrix, labels, caps, views, profile fields, helpers) |
> | P2 rename + DB | ✅ | `profiles.institute_designation` — migration `20261015090000_institute_designation.sql`; `institution_role` poora repo se gaya |
> | P3 view gate + sidebar | ✅ | `src/lib/viewRoute.ts`, `src/lib/trackRules.ts`, `src/components/layout/Sidebar.tsx` |
> | **P3.5 faculty link / batch ownership / narrow read** | ✅ | `POST /api/institution/faculty`(+`/remove`), `GET /api/institution/my-batches`, `src/lib/batchOwnership.ts` |
> | P4 server designation guard | ✅ | `POST /api/institution/designation` + `canSelfChangeDesignation()` |
> | P5 designation-driven profile | ✅ | `src/components/modals/ProfileModal.tsx` (`profileFieldsFor`) |
> | P6 tuition identity & visibility | ✅ | owner-as-faculty (`src/lib/faculty.ts`), listing 3 levels (`src/lib/listing.ts`, migration `20261015130000_listing_status_listed.sql`) |
> | P7 signup / onboarding | ✅ | `AuthCard`, `AuthForm`, `OnboardingPage` — 6 designations, teaching fields only for a teaching designation |
> | P8 docs + tests | ✅ | `docs/INDEPENDENT_TEACHER.md` (rewritten), `src/lib/__tests__/designations.test.tsx`, `facultyLink.test.ts`, `tuitionVisibility.test.ts`, `profileDesignation.test.tsx` |
>
> **Ek aur bug P3.5 me mila (G13):** `myBatches` batch ke `teacherId` (School-Connect ID) ko account ke uid se compare kar raha tha — do alag string, isliye "My Batches" HAR account ke liye khali tha, owner samet. Ab dono maane jaate hain (`src/lib/batchOwnership.ts`).
>
> **Implementation ke dauran mile 3 aur bugs (sab fix):**
> 1. **Founder promotion browser tak nahi pahunch rahi thi** — server flat fields bhejta tha, client `data.profile` padhta tha → CTA "kaam kar gaya" dikhta tha par owner teaching desk pe wapas chala jata tha. Ab response flat + nested dono deta hai, aur refusal ka `code`/`message` kho-ta nahi (body pehle padhi jati hai).
> 2. **Designation likhne par DB lock nahi tha** — `profiles` ka UPDATE policy permissive hai → ek coordinator browser console se apna hi designation badal kar poora campus le sakta tha. Ab trigger `lock_profile_designation` (UPDATE-only, sign-up INSERT nahi) + server route.
> 3. **Designation wapas padhi nahi jaati thi** — read path par ek purana do-key allow-list (`'teacher' | 'admin'`) tha → `director`/`coordinator`/`administrator`/`owner` row "no designation" ban kar wapas aata tha → account chupke se legacy principal ban jata tha (reload ke baad change gayab). Ab ek hi validator (`isInstituteDesignation()`) dono read paths par.
>
> **Merge note (2026-10-16):** is branch ko tabhi `main` (PR #185 — school/prep track) ke upar merge kiya gaya. Do jagah haath se resolve hua: `trackRules.ts` ( dono rules — "prep track hi PYQ kholta hai" + "teacher ko bank chahiye" — ek saath) aur SQL (meri listing migration ka version prefix `main` ke saath duplicate tha; Supabase `schema_migrations` ko prefix se key karta hai → doosri file skip ho jaati → listing migration ab `20261015130000` hai).
>
> **Merge ke baad ka verification (merged `main` tree par):** `check:schema` CLEAN (86 migrations, dono paths converge) · 5/5 DB guards PASS (`designation` 21/21, `parent-link`, `user-roles`, `embargo`, `store`) · targeted suites 11 files / 129 tests PASS · `tsc --noEmit` EXIT 0 · `npm run build` SUCCESS · poora suite EXIT 0 (292 files / 3010 tests) · naye API routes live smoke test par auth-guard ke saath sahi jawab de rahe hain (401 `SESSION_MISSING`).
>
> **`main` ke ek test ko chheda gaya (jaan-boojh kar):** `studyTracks.test.ts` assert karta tha `seesPYQ(teacher) === false`. Us test ka apna maqsad tha *"the prep track did not change the non-student roles"* — teacher wala rule wahan naya faisla nahi, sirf legacy tha. Is plan me (I4/P3/G4) teacher ko PYQ bank chahiye, isliye rule `true` hai aur test ke saath G4 ka reason likha hai. Institute admin (tuition owner) dono versions me `true` hai — isliye is decision ka tuition-owner story par koi asar nahi.

---

# PART 0 — Review me kya badla (delta)

Review me maine apne plan ke har claim ko code ke against verify kiya. **3 critical bugs mile jo meri plan miss kar rahi thi** — teeno tuition-owner story ko "ban hua, par khaali" chhod dete hain:

| # | Naya finding | Plan me kya tha | Ab |
|---|---|---|---|
| **G10** | **"Add Faculty" adhoora hai** — faculty member ka `profiles.institution_id` kabhi set nahi hota, to teacher institute se **kabhi link nahi hota** aur uska "My Batches" hamesha khali rehta hai (UI bhi kehta hai *"Independent (no institution)"*) | mention hi nahi tha | **Phase 3.5** |
| **G11** | **Batch ka `teacherId` default `''` hai** aur faculty-picker me owner hai hi nahi → solo tuition owner ka apna batch bhi uske teaching desk me nahi dikhta | mention hi nahi tha | **Phase 3.5** |
| **G12** | **RLS faculty ko institute row padhne deta hi nahi** (`id = auth.uid()`) → faculty apne batch/students kabhi nahi dekh sakta | mention hi nahi tha | **Phase 3.5** (narrow server route — RLS nahi khula karna) |

Aur 5 design improvements:

| # | Improvement | Kyin |
|---|---|---|
| I1 | v3 ka `kind` column **drop** — `type` (School/Coaching/Tuition) already discriminate karta hai. Sirf **ek** naya `listing_status` value ('listed') chahiye | ek redundant column kam |
| I2 | **Designation-change endpoint me self-escalation guard** — khud ko C4/C5 nahi de sakte; doosre ka designation sirf 'owner' badal sakta hai | `profiles` RLS `UPDATE USING (true)` hai — koi bhi client koi bhi profile column likh sakta hai (role/affiliation ke alawa) |
| I3 | `seesClassroomTests` **founder-only** nahi, **T2-gated** karna (Director ko bhi mile) | matrix se consistent |
| I4 | `pyq` **COMMON** me gaya → teacher PYQ bank browse kar sake (G4 fix) | aapki "sab teacher features" list |
| I5 | **Multi-admin (doosra admin account) v1 me nahi** — reason ke saath decide kiya | RLS owner-scoped row + client-side roster writes — bada epic hai |

---

# PART A — CODE AUDIT (verified, file:line)

## A1. Role = 6 jagah contract

`UserRole = 'student' | 'parent' | 'teacher' | 'institution_admin'` (`src/types.ts`)

| Jahan | Guard |
|---|---|
| RLS | `institution_profile` owner key `id = auth.uid()::text`; `profiles` UPDATE policy `USING (true)` (role/affiliation trigger ke alawa **kuch bhi** writable) |
| Server | `/api/institution/enroll \| move \| unenroll` → `caller.role !== 'institution_admin'` → 403 (`server.ts:6764, 6842, 6938`) |
| Link flow | `src/server/institutionLinks.ts:25` → `admin = caller.role === 'institution_admin'` |
| Client roster writes | `AppContext.addStudentToInstitution` `:5246`, `addTeacherToInstitution` `:5703` → role check |
| View allowlist | `VIEW_ROLES[role]` (`src/lib/viewRoute.ts`) |
| `profiles.role` | **browser se immutable** — trigger `lock_profile_role` (`dashboard_setup.sql:2837`). Promotion server (service role) se. |

## A2. Account type

`AccountType = 'independent' | 'institution'`. Student ka switch: `StudentDashboard.tsx:212` → `isIndependentAspirant = accountType === 'independent' || !institutionId`.

## A3. Designation — aaj sirf LABEL (koi behaviour nahi)

`sharedAuthHelpers.ts:21` → `['Principal','Director','Coordinator','Administrator','Owner','Teacher']`

`grep` se confirmed: poore product me **koi** `designation === ...` feature gate nahi. Director aur Administrator ka fark = sirf text.

| # | Problem | Where |
|---|---|---|
| E1 | List **3 jagah duplicate + inconsistent** (ProfileModal ki list me `'Teacher'` hi nahi) | `sharedAuthHelpers.ts:21`, `ProfileModal.tsx:89`, `OnboardingPage.tsx:682` |
| E2 | `designation` **sirf `role==='institution_admin'` me persist hota hai** — teacher-role account ka designation drop | `authService.ts:683` |
| E3 | `EnrolledTeacher` me **designation ka field nahi** | `types.ts:310` |

## A4. Feature gating aaj kaise hota hai

| Layer | File | |
|---|---|---|
| View allowlist | `viewRoute.ts` → `VIEW_ROLES` | poora matrix ek jagah |
| Track rules | `trackRules.ts` | `seesPYQ` — **admin: true, teacher: FALSE** ⚠️ · `seesClassroomTests` — teacher true, admin false (meri change founder-aware) |
| Sidebar | `Sidebar.tsx:200` | `seesPYQ()` / `seesClassroomTests()` se items |
| User-aware gate (meri) | `viewRoute.ts` | `isViewAllowedForUser()` = role rule **OR** (founder flag + `TEACHER_OWNER_VIEWS`) |
| App render gate | `App.tsx`, `AppContext.tsx` | `isViewAllowedForUser` + `trackViewAllowed` |

## A5. Institute side (campus console)

`institution-portal | -batches | -students | -faculty | -tests | -settings | -public-profile | -join-requests`

- **Saara data ek row me**: `institution_profile.batches` (jsonb) + `enrolled_students` + `enrolled_teachers` + `pending_invites`; row id = admin ka uid.
- Student enroll direct nahi → **invite → student accept** (`institutionLinks.ts`); trigger `guard_institution_affiliation` browser se student ka `institution_id` likhne se rokta hai.
- RLS: `ip_select_auth / ip_insert_own / ip_update_own / ip_delete_own` — **sab `id = auth.uid()::text`**. → **sirf owner hi ye row padh/likh sakta hai.**

## A6. Teacher side (teaching desk)

`teacher-portal | -batches | -create-question | -create-test | -doubts | -marketplace` + `book-store | seller-panel | ncert | test-series | syllabus | ai-tools | study-groups`

- `myBatches = institution.batches.filter(b => b.teacherId === currentUser.id)` (`TeacherDashboard.tsx:431`)
- `isLinkedToInstitution = Boolean(currentUser.institutionId) && institution.id === currentUser.institutionId` (`:159`)
- ⚠️ Teacher PYQ **browse** nahi kar sakta (`'pyq'` teacher allowlist me nahi; `seesPYQ()` false).
- ⚠️ Teacher apne students manage nahi kar sakta (roster writes admin-only).

## A7. ⚠️ NAYE FINDINGS — teeno tuition-owner story ko todte hain

### G10 — "Add Faculty" adhoora: teacher institute se kabhi link nahi hota

`AppContext.addTeacherToInstitution` (`:5715-5775`) **sirf owner ki row** update karta hai (`enrolledTeachers`, `teachers`, `totalTeachers`). **Teacher ka `profiles.institution_id` kabhi set nahi hota.**

→ Teacher ka `currentUser.institutionId` khali rehta hai → `isLinkedToInstitution` = **false** → `myBatches` = **[]** → UI ka empty state ye bolta hai:

> *"Independent (no institution) — jab admin aapko campus se jodega, batches yahan dikhenge."*

Admin ne jod diya hai — par teacher ko kabhi pata hi nahi chala. **"Add Faculty" ka aadha kaam hi mar gaya hai.**

### G11 — Batch ka teacher default `''` hai, aur owner picker me hai hi nahi

`InstitutionDashboard.tsx:271` → `useState('')` → default option "— Unassigned —" (`:954`).
`facultyPickerOptions` (`:376`) = sirf `enrolledTeachers` → **owner usme nahi**.
`resolveTeacherLabel` (`:385`) me `tid === currentUser.id` ka branch hai ("(Admin)") — code **maanta hai** owner assign ho sakta hai, par picker de hi nahi sakta.

→ Solo tuition owner "Class 10 Physics" batch banata hai → `teacherId: ''` → uske **apne** teaching desk me `myBatches` filter (`teacherId === currentUser.id`) match nahi karta → **"My Batches: kuch nahi"** — jabki wahi batch uski hai.

### G12 — RLS faculty ko institute row padhne deta hi nahi

`ip_select_auth ... USING (id = auth.uid()::text)` → faculty (owner nahi) ko `institution_profile` ki row **milti hi nahi**.

→ Client `fetchCollection('institution', { id: currentUser.id })` (AppContext `:2726`) faculty ke liye khaali → `institution.batches` = [] → `myBatches` = [].
→ **Faculty apna batch, apne students, apni roster — kuch nahi dekh sakta.** Aaj ka "My Batches" tab faculty ke liye production me bilkul khaali hai.

⚠️ **RLS ko `USING (institution_id = school_connect_id)` kholna GALAT hoga** — usse teacher ko poora `enrolled_students` roster dikhega (institute ke saare students, unke naam/IDs) — **privacy leak**. Isliye fix ek **narrow server route** hai (Phase 3.5).

## A8. Public directory / listing

- `listing_status` default `'off'` → chip: **"Private — sirf aap dekh sakte hain"** (`PublicProfilePanel.tsx:123`).
- Directory sirf `'approved'` (`server.ts:6240`); public detail bhi (`server.ts:6295`).
- Go-Live = 5 mandatory fields + platform review.
- Public profile tabs: about / **faculty** / batches / reviews. Faculty `enrolledTeachers` se → ⚠️ **solo tuition ka Faculty tab khaali** (owner roster me nahi).

## A9. PR #184 me jo bana hai (ready)

`institution_role` column + migration + types + write/read path · `isViewAllowedForUser()` / `TEACHER_OWNER_VIEWS` (8 views) · `seesClassroomTests` founder-aware · `PortalSwitcher` · `BecomeFounderCard` · Sidebar founder group · Navbar badge · ProfileModal role select · `POST /api/institution/become-founder` · 14 founder tests + signup parity · full suite 281 files / 2880 tests green · tsc/build/check:schema clean.

---

# PART B — THE MODEL

## B1. Do axes

| Axis | Kya batata hai | Values |
|---|---|---|
| **ROLE** | Aap **kya own** karte ho | student · parent · teacher · institution_admin |
| **DESIGNATION** | Institute me aap **kitna** use karte ho + **profile kaisa** dikhta hai | owner · teacher · director · principal · coordinator · administrator |

> **Role batata hai aapke paas kya hai. Designation batata hai aap usse kitna istemaal karte ho.**

- `role='teacher'` → designation = **personal teaching title** (label hi). Koi campus access nahi.
- `role='institution_admin'` → designation = **typed institute designation** → permissions + profile shape.

**Aapka case seedha:** solo tuition owner → `role='institution_admin'` + `designation='teacher'` → **CAMPUS_ALL + T1…T5** → ek jagah se sab manage.

## B2. Designation list + capability matrix (6 designations)

| # | Key | UI label | Kaun | Campus | Teaching | Profile fields |
|---|---|---|---|---|---|---|
| 1 | `owner` | **Founder / Owner** | institute/tuition ka malik | C1–C6 | T1–T5 | name, phone, city, about, **subject, subjects, quals, experience, availability**, designation |
| 2 | `teacher` ⭐ | **Teacher / Owner-Teacher** | khud padhata bhi hai + chalata bhi hai | C1–C6 | T1–T5 | name, phone, city, about, **subject, subjects, quals, experience, availability**, designation |
| 3 | `director` | **Director** | academic head | C1–C6 | T1, T2, T3 | name, phone, city, about, quals, experience, designation |
| 4 | `principal` | **Principal** | school head | C1–C6 | — | name, phone, city, about, quals, experience, designation |
| 5 | `coordinator` | **Academic Coordinator** | batches, timetable, students | C1, C2, C3 | — | name, phone, city, about, availability, designation |
| 6 | `administrator` | **Administrator** | admissions / records | C2 | — | name, phone, city, designation |
| — | *(role='teacher')* | **Faculty** (personal title) | kisi ke yahan padhata hai | — | T1–T5 | name, phone, city, **subject, subjects, quals, experience, bio, availability**, title |

> **Honest note:** v1 me `owner` aur `teacher` ki **capabilities same** hain — fark sirf label (aur future "ownership transfer"). Baaqi 4 rows genuinely alag hain (Director papers banata hai, Principal nahi; Coordinator paas-chhoth; Administrator sirf admissions). Aap matrix ki koi bhi row/cel badalwa sakte ho — main reason likh ke rakha hai.

## B3. Capability groups → screens + actions

**CAMPUS** (role='institution_admin' ke andar)

| Cap | Screen | Actions |
|---|---|---|
| C1 Batches | `institution-batches` | batch create/edit/delete, seats, fees, timings, teacher assign |
| C2 Students | `institution-students` | roster, invite, enroll, move batch, unenrol, records |
| C3 Tests | `institution-tests` | campus tests, assign to batch, ranks, CBT analytics |
| C4 Faculty | `institution-faculty` | faculty add/remove, showcase |
| C5 Listing | `institution-public-profile`, `institution-join-requests` | public profile, Go-Live, join requests, reviews |
| C6 Settings | `institution-settings` | exams & classes, audit log |
| — | `institution-portal` | console shell (har admin ko) |

**TEACHING** (craft)

| Cap | Screens | Actions |
|---|---|---|
| T1 Author | `teacher-create-question` | PYQ/MCQ banana, My Question Bank |
| T2 Compose | `teacher-create-test`, `test-series` | test banana, batch ko test assign, classroom tests |
| T3 Doubts | `teacher-doubts` (+ `doubt-chat` COMMON) | doubt solve |
| T4 Store | `teacher-marketplace`, `seller-panel`, `ncert` | book publish, earnings, library upload |
| T5 Track | `syllabus` | syllabus mastery matrix, own-batch progress |
| — | `teacher-portal`, `teacher-batches` | teaching desk shell |

**COMMON** (har signed-in role): `pyq` (G4 fix), `history`, `test-result`, `cbt-engine`, `cbt-live`, `doubt-chat`, `chat`, `forum`, `ai-tools`, `study-groups`, `book-store`, `institutes`, `institute-profile`, legal views, `admin-console`.

## B4. "Designation badle → profile bhi badle" (aapka instruction)

| Switch | Profile me kya hota hai |
|---|---|
| Principal → Teacher (owner) | **Subject, Subjects, Qualifications, Experience, Availability aa jaate hain** (khaali ho to halka prompt, save par) |
| Teacher (owner) → Principal | Wo fields **chhup jaate hain** — DB values **rehti hain** (kuch delete nahi), sirf form me nahi. Section header "Teaching profile" ↔ "Leadership profile" |
| Director → Coordinator | Subject/quals chhupte hain; About + Availability bachte hain |
| Koi bhi | **Designation badge** har jagah update: navbar, faculty card, public profile, campus dashboard |

**Implementation:** ek map — `PROFILE_FIELDS_BY_DESIGNATION: Record<Designation, ProfileFieldKey[]>` — ProfileModal usi se render karta hai, aur server bhi usi se validate karta hai (designation ke hisaab se jo field chahiye, wahi bhejni padegi).

## B5. Data model (final)

```
profiles
  role                   'institution_admin' | 'teacher' | ...   (unchanged — contract)
  designation            text  -- free text: personal title (faculty) / auto (admin)
  institute_designation  text  -- NEW, typed: owner|teacher|director|principal|coordinator|administrator
                             CHECK (institute_designation IS NULL OR institute_designation IN (...))
  account_type           'independent' | 'institution'
  institution_id / institution_name / subject / subjects / qualifications /
  experience / bio / availability / department ...                (unchanged — shape inhe chun-ta hai)
```

> ⚠️ **PR #184 merge nahi hua** → `institution_role` ko abhi hi `institute_designation` se replace karna sahi hai (ek column, do overlapping concepts nahi).
> **Mapping:** `institution_role='teacher'` → `'teacher'`; `'admin'`/NULL → **`'principal'`** (legacy admins ko aaj ke behaviour ka exact equivalent — campus full, teaching nahi; kisi ko nayi power nahi).

**Institute row, tuition row, student link — unchanged**:
`institution_profile` (id = owner uid, `school_connect_id = SC-INS-xxxx`, `type` = Tuition Center) + `listing_status` ke 3 levels + students ka `institution_id` = wahi SC code.

### B5.1 Designation likhne ka rule (DB level)

`institute_designation` **permission deta hai** (C1–C6 campus + T1–T5 teaching), isliye ye browser ke haath me nahi hona chahiye. `profiles` ka UPDATE policy permissive hai (`USING (true)`) aur client ka write-through har profile save me **poori row** bhejta hai — to bina lock ke ek coordinator browser console se `institute_designation = 'owner'` likh kar poora campus le sakta tha.

| Rule | Kahan |
|---|---|
| UPDATE me designation badalna → **revert** (silently, `lock_profile_role` ki tarah) | trigger `lock_profile_designation` (migration `20261015090000`) |
| Server ke faisle (self-escalation, owner-only roster) — pure functions, unit-tested | `src/server/institutionPolicy.ts` |
| Sirf **server** (service-role claim) likh sakta hai | `POST /api/institution/designation`, `POST /api/institution/become-founder` |
| **DB owner** (operator / SQL editor) haath se theek kar sakta hai | `current_user IN ('postgres','supabase_admin')` |
| **INSERT** (sign-up) pe lock nahi — sign-up ek baar designation chunta hai | trigger UPDATE-only hai |
| CHECK: sirf 6 keys | `profiles_institute_designation_check` |

Proof (asli Postgres engine, PGlite): `npm run test:designation-db` → `scripts/check-designation-guard.mjs` (21 checks).
Server-side rules: `src/server/__tests__/institutionPolicy.test.ts` (19 checks) + `src/services/__tests__/institutionApiContract.test.ts` (12 checks — client ne jo field padhta hai, server wahi bhejta hai).

### B5.2 Designation ka **padhna** bhi ek rule hai (read path)

Likhne ka rule kitna bhi strong ho, agar **wapas padhne** par designation gir jaye to poora feature bekaar. Isliye read path bhi ek list par pin hai:

| Rule | Kahan |
|---|---|
| Sirf **6 canonical keys** maane jaate hain — `'admin'` (ek purana alias) ya koi haath se likha hua value kabhi designation nahi ban sakta | `isInstituteDesignation()` — `src/lib/designations.ts` |
| `profiles` row → app profile, **aur** sign-up metadata → app profile: dono ek hi validator use karte hain | `src/services/authService.ts` (`mapProfileRow`, `metadataProfileExtras`) |

> 🐞 **Jo bug mila aur fix hua:** read path par ek purana do-key allow-list (`'teacher' | 'admin'`) baithi thi. Iska matlab: DB me `'director'` / `'coordinator'` / `'administrator'` / `'principal'` / `'owner'` likha hua row wapas aate hi **undefined** ho jata tha → account chupke se "legacy principal" ban jata tha (poora campus, teaching desk nahi) → **designation change reload ke baad gayab**. `'admin'` to ek bhi valid key nahi tha.
> Ab: `isInstituteDesignation()` ek jagah, dono read paths par — `src/services/__tests__/designationReadPath.test.ts` (11 checks) ise pin karta hai.

---

# PART C — IMPLEMENTATION PLAN

| Phase | Kya | Files | Rough |
|---|---|---|---|
| **P1** | **Designation engine** — typed enum, labels, capability matrix, profile-field map, helpers (`designationOf`, `can`, `viewsFor`) | **new** `src/lib/designations.ts` | 0.5 din |
| **P2** | **DB** — `institution_role` → `institute_designation` (PR #184 ki migration amend), CHECK, legacy mapping, `dashboard_setup.sql` + `supabase/setup/*` sync | `supabase/migrations/…`, `supabase/dashboard_setup.sql` | 0.5 din |
| **P3** | **Gate** — `isViewAllowedForUser` designation-aware; `seesPYQ` teacher ke liye true (G4); `seesClassroomTests` → T2-gated (I3); sidebar items; navbar badge; PortalSwitcher sirf teaching-capable designations ko | `viewRoute.ts`, `trackRules.ts`, `Sidebar.tsx`, `Navbar.tsx`, `PortalSwitcher.tsx` | 1 din |
| **P3.5** | **🆕 Faculty link + batch ownership** — G10 (teacher ka `institution_id` set), G11 (batch ka teacher default = owner; owner picker me), G12 (narrow server route `GET /api/institution/my-batches` → sirf apne batches + unke students) | `server.ts`, `src/context/AppContext.tsx`, `InstitutionDashboard.tsx`, `TeacherDashboard.tsx`, `src/services/institutionService.ts` | **1.5 din** |
| **P4** | **Server guards + designation endpoint** — enroll/move/unenroll, invite/join, listing **caller ki designation** padhein; naya `POST /api/institution/designation` (self-escalation guard ke saath, I2) | `server.ts`, `src/server/institutionLinks.ts`, `src/services/institutionService.ts` | 1.5 din |
| **P5** | **Profile** — designation-driven form (B4), designation picker, faculty roster me designation (E3/G8), teacher-role ka designation persist (E2) | `ProfileModal.tsx`, `AppContext.tsx`, `types.ts`, `authService.ts` | 1.5 din |
| **P6** | **Tuition identity & visibility** — `private → listed → verified` (ek naya `listing_status` value, I1); solo tuition ka chhota listing form; **owner-as-faculty** (G7, read-time merge → picker me bhi); public Faculty tab me owner | `PublicProfilePanel.tsx`, `PublicInstituteProfileView.tsx`, `server.ts`, `BecomeFounderCard.tsx` | 1.5 din |
| **P7** | **Signup / onboarding** — teacher path par "apna tuition khud chalate hain?" (student ke mirror) + 6-designation picker + designation ke hisaab se profile fields; teacher-role me designation = personal title | `AuthCard.tsx`, `AuthForm.tsx`, `OnboardingPage.tsx`, `sharedAuthHelpers.ts` | 1.5 din |
| **P8** | **Docs + tests + verification** | `docs/`, `src/lib/__tests__/` | 1 din |

**Total ≈ 10–11 din** (ek engineer, design sign-off ke saath). P3.5 bina tuition story adhoori hai — wo pehle karna padega.

## P1 ka exact shape

```ts
// src/lib/designations.ts
export const INSTITUTE_DESIGNATIONS =
  ['owner','teacher','director','principal','coordinator','administrator'] as const;
export type InstituteDesignation = typeof INSTITUTE_DESIGNATIONS[number];

export const DESIGNATION_CAPS: Record<InstituteDesignation, {
  campus: CampusCap[]; teaching: TeachCap[];
}> = {
  owner:        { campus: ['C1','C2','C3','C4','C5','C6'], teaching: ['T1','T2','T3','T4','T5'] },
  teacher:      { campus: ['C1','C2','C3','C4','C5','C6'], teaching: ['T1','T2','T3','T4','T5'] },
  director:     { campus: ['C1','C2','C3','C4','C5','C6'], teaching: ['T1','T2','T3'] },
  principal:    { campus: ['C1','C2','C3','C4','C5','C6'], teaching: [] },
  coordinator:  { campus: ['C1','C2','C3'],                    teaching: [] },
  administrator:{ campus: ['C2'],                             teaching: [] },
};
```
`isViewAllowedForUser(user, view)` → role rule **OR** (`designationOf(user)` ke caps me view ka group).

> **Ek hi source of truth:** `VIEW_ROLES` role maps designation caps se **derive** honge — taaki matrix drift na ho. Aaj ke `sidebarNavMatchesViewRoles.test.tsx` yahi pin karta hai; naya test designation rows ko pin karega.

## P4 ka guard (I2 — self-escalation)

`POST /api/institution/designation` (server, service role):

| Case | Rule |
|---|---|
| **Khud ka** designation badalna | Allowed **sirf** agar naye designation ke **campus caps** purane ke **subset** ho. (Principal → Teacher(owner): campus same, teaching add hoti hai → allowed. Coordinator → Owner: C4/C5 add ho rahe → **403**.) |
| **Doosre ka** designation badalna | **Sirf 'owner'** (ya C4 wala) kar sakta hai, aur sirf apni institute ke member ka. |
| `profiles.role` badalna | Trigger `lock_profile_role` ki wajah se server hi kar sakta hai (PR #184 ka `become-founder` already yahi karta hai). |

---

# PART D — DECISIONS (6 confirm chahiye; baaki tay hai)

| # | Sawaal | Mera suggestion |
|---|---|---|
| **D1** | **Designation list** 6 theek hai? (owner, teacher, director, principal, coordinator, administrator) | Haan. **"Accountant" nahi** — fees ledger product me nahi hai. **"Counselor" nahi** — uska kaam `administrator` karta hai. Aur koi jodni ho to batao. |
| **D2** | **Director ko papers/tests banane dena?** (abhi T1+T2+T3) | Haan — coaching me Director papers banata hai. Nahi kahna ho to 2 cell hata dunga. |
| **D3** | **Coordinator/Administrator ko listing (C5) ya faculty-hiring (C4) nahi** — sahi? | Haan — aapki "use thodi n chahiye" wali baat. |
| **D4** | **Legacy admins → `principal`** (aaj ke behaviour ka exact equivalent) | Haan. Owner khud Profile se badal sakta hai. |
| **D5** | **Tuition listing 3 levels** (`private → listed → verified`)? | Haan. Default `private` par bhi tuition **apne students + code lookup** me visible (hidden nahi). |
| **D6** | 🆕 **Multi-admin (ek institute me doosra admin account) v1 me nahi** — theek hai? | **Theek hai.** Aapke model me "aur teachers aaye" = **faculty** (role='teacher'), owner admin rehta hai. Doosra admin chahiye to RLS + campus writes server-side karni padengi (bada epic). Matrix (B2) v2 staff-management ka foundation banega. |

---

# PART E — TEST PLAN

| Suite | Kya pin karta hai |
|---|---|
| `designations.test.ts` (**new**) | har designation → exact campus/teaching set; legacy NULL → `principal`; unknown designation → safest fallback; profile-field map per designation |
| `viewRoute.test.ts` (extend) | coordinator ko `institution-faculty` nahi; owner ko sab; teacher ko `pyq` mila (G4) |
| `studentRoleGuard.test.ts` (extend) | role rules nahi toot-te |
| `sidebarNavMatchesViewRoles.test.tsx` (extend) | har designation ka sidebar apne views se match — **dead button nahi** |
| `independentTeacher.test.tsx` (extend + rename field) | founder ke paas dono portals; teacher-role ko campus nahi; `institutionRole` → `institute_designation` rename |
| `profileDesignation.test.tsx` (**new**) | designation switch → fields aate/gayab, DB values nahi miley |
| `serverDesignationGuard.test.ts` (**new**) | enroll/move/unenroll/invite → caller ki designation capability (403 jab nahi); **self-escalation 403** (Coordinator → Owner) |
| `facultyLink.test.ts` (**new**) | 🆕 Add Faculty → teacher ka `institution_id` set; teacher ko apne batches dikhein; teacher ko **doosre** batch ki roster **na** dikhe (privacy) |
| `tuitionVisibility.test.ts` (**new**) | private → directory me nahi + code lookup me haan; listed → directory me; owner faculty list me |
| `institutionPolicy.test.ts` (**new**) | server ke dono faisle (designation change, faculty link) — self-escalation, owner-only roster, not-a-teacher, already-linked |
| `institutionApiContract.test.ts` (**new**) | client ↔ server ka shape ek doosre se match karta hai (response field, refusal ka `code`, `teacher` payload) |
| `designationReadPath.test.ts` (**new**) | 6 designations wapas padhne par zinda rehte hain; junk value kabhi designation nahi banta (B5.2) |

**Verification har phase ke baad:** `npm run check:schema` · `npm run lint` (tsc) · `npm test` · `npm run build`.

---

# PART F — ROLLOUT

1. **Migration pehle** (P2) — `institute_designation` column, kyunki server guards usi ko padhenge.
2. **Order:** migration → server (guards + my-batches route) → client (UI).
3. **Backward compatible:** NULL designation = `principal` = aaj ka behaviour. Kisi existing account ko kuch nahi dikhega.
4. **Rollback:** column swap — data loss nahi.
5. **PR #184 update:** base wahi; `institution_role` → `institute_designation` rename + P3.5 + P4–P7. Branch `arena/a79104f6-school-connect-4`.
6. **⚠️ Jaan-boojh kar chhoddi gayi ek purani limitation (is feature ne banayi nahi, par deploy ke baad dikhegi):** migration 018 ka `enforce_profile_role_gate()` client ko `role='institution_admin'` likhne se rokta hai, aur `lock_profile_role` onboarding ke role-change ko revert kar deta hai. Iska matlab: **email/password sign-up se institute account banana Supabase mode me aaj bhi kaam nahi karta** (account ban hi nahi paata, ya role revert ho jata hai). Tuition-owner story ka **kaam karta rasta** ye hai:
   - teacher sign-up → **"Set up my institute"** (ya `POST /api/institution/become-founder`) → server service-role se account promote karta hai (role + designation + `institution_profile` row) → **ek hi account, campus + teaching dono**;
   - phone / Google session wale path: server hi profile banata hai (role wahi chalta hai).
   Isko theek karne ke liye ek alag server route chahiye ("claim the institute role"), jo is plan ke scope me nahi tha — list me rakha gaya hai, kiya nahi gaya.

---

# PART G — Extra suggestions (meri, priority ke saath)

| # | Suggestion | Kyin |
|---|---|---|
| 1 | **Attendance** — product me kahin nahi (`InstitutionDashboard.tsx:569` khud kehta hai *"no attendance is tracked yet"*) | Solo tuition ka #1 daily feature. Chhota: 1 table + 1 panel + 1 chip. P8 me |
| 2 | **Fees ledger** (kitna mila / kitna baaki) | `batch.fees` sirf text field. Bada — alag epic |
| 3 | **Parent updates** (batch test aaya / fee due) | `notificationService` + `whatsappShare` maujood — reuse |
| 4 | **Batch-scoped class tests** | Teacher apne batch ke liye CBT series banaye, sirf us batch ko dikhe |
| 5 | **Designation switch ka audit** | `audit_logs` me "Principal → Teacher (owner)" likho |
| 6 | **Teacher ka personal data zinda rahe** | Books/PYQs/rating profile-id keyed — safe, par ek test chahiye |
| 7 | 🆕 **Faculty ko apne batch ke students dikhein** (G12 ka byproduct) | P3.5 me aa raha hai — ye actually ek **naya feature** hai jo aaj missing hai |
