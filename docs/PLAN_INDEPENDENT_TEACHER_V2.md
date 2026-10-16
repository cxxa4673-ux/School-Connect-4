# PLAN — The Independent Teacher, v2

> **Status: plan only. No code changed in this round.**
> **SUPERSEDED — is plan ka kaam ho gaya.** Asli plan-of-record `docs/PLAN_FINAL_TUITION_OWNER.md` (v4) hai; wahi implement hua hai. Ye file sirf design ke itihas ke liye bachi hai (`institutionRole` ki jagah aakhir me `institute_designation` aaya).
> Ye plan PR #184 ko base banata hai, aur uska ek bada hissa **re-shape** karta hai.

---

## 0. Aapka model — jaise maine ab samjha

### Student (aaj product me hai — reference)

| | Independent student | Dependent student |
|---|---|---|
| Account | `accountType='independent'` | `accountType='institution'`, `institutionId` set |
| Features | Poora self-serve set (PYQ, practice, study, revision, store, forum) | Features us institute ke hisaab se badal jaate hain — uska batch, uske tests, uski syllabus track, uski rank list, uska branding |
| Switch | One-way; account identity nahi badalti | |

`StudentDashboard.tsx:212` me yehi distinction hai:
`isIndependentAspirant = currentUser.accountType === 'independent' || !currentUser.institutionId`

### Teacher (jo aap chahte ho — naya)

| | Stage 1 — Independent Teacher | Stage 2 — Institute Founder / dedicated admin |
|---|---|---|
| Account | `role='teacher'`, independent | `role='institution_admin'` + `institutionRole='teacher'` |
| Teaching features | **Sab** — PYQ banana, test banana, test lena, book publish, marketplace, doubts, library — din 1 se, institute ki zaroorat nahi | Sab + campus console |
| Student management | **Apne tuition me** — batch banana, student add/move/remove, roster, batch-wise tests, results | Poore institute me + faculty roster + join requests + public listing |
| Public listing | Nahi (private tuition) | Haan (listing flow se) |
| Transition | — | Ek action: tuition → institute; **students ke batches/tests same rehte hain** |

**Ladder:** `Solo teacher (apne bachhe, apna tuition)` → `tuition bada hua, aur teachers aaye` → `dedicated admin (institute account) se sab manage`.

---

## 1. Mere PR #184 vs aapka model — 6 concrete farak (honest)

| # | Mera build | Aapka model | Farak |
|---|---|---|---|
| 1 | Student/batch management sirf **"become founder"** ke baad milti hai, aur woh conversion ek **real institute** (public listing + discovery) bana deta hai | Solo teacher ko **day 1 se** apna tuition + apne bachhe milne chahiye, bina institute banaye | **Stage 1 mere build me exist hi nahi karta** |
| 2 | Flag ulta hai: maine **admin ko teaching** di (`institutionRole='teacher'` → `institution_admin` ko teaching screens) | **Teacher ko admin-wala management** dena hai, aur teacher `role='teacher'` rahe | Direction palat gaya hai. (Founder bit zaroori hai — stage-2 founder bhi padhata hai — to flag rahega, bas pehna wala badlega) |
| 3 | Signup me **"Your role in this institute (Principal vs Teacher/Founder)"** radio | Teacher signup = independent teacher. Institute ka sawaal sirf unhe jo institute banate hain | Question galat jagah hai |
| 4 | "Set up my institute" card = student management ka **ek hi** rasta, aur woh **end state** kholta hai | Do darwaze: "**Start my tuition**" (stage 1) aur "**Upgrade to institute**" (stage 2, baad me) | Ek rasta nahi, do stages |
| 5 | Data layer: independent teacher ke paas batches/roster rakhne ka **koi ghar nahi**. `institution_profile` hi sirf jagah hai, aur wo row "institute" maanta hai. Client me `myBatches = institution.batches.filter(b => b.teacherId === me)` — jiske paas institute nahi, uske liye ye hamesha empty | Teacher ka apna tuition ek first-class row hona chahiye | Storage missing hai |
| 6 | Server guards **role string** par hain (`caller.role === 'institution_admin'`) — `server.ts` (enroll/move/unenroll), `src/server/institutionLinks.ts` (invite/join) | Stage 1 me teacher `role='teacher'` rahega, to guards **ownership** par hone chahiye ("caller is the OWNER of this tuition row") | Guards tighten + re-target karne hain (ownership check role-check se **zyada safe** hai) |

---

## 2. Data model — 3 options

### Option A — naya table `teacher_tuition`
Teacher ka apna tuition ek alag table me: `id = teacher uid`, `batches jsonb`, `enrolled_students jsonb`, `kind`/`listing` flags.

- ✅ Semantically clean; tuition aur institute alag.
- ❌ Batch/roster/join machinery **dobara** banana padega (institution_profile ka poora logic copy).
- ❌ Student ka link `profiles.institution_id` → tuition ka SC code; stage 2 me row migrate karni padegi.
- ❌ Naya RLS + naye guards + naya server surface.

### Option B — `institution_profile` reuse + naya `kind` column ✅ RECOMMENDED

`institution_profile` me ek column: `kind text DEFAULT 'institute' CHECK (kind IN ('institute','tuition'))`.

- Tuition row: `id = teacher uid` (**wahi owner key** → wahi RLS, wahi client write path), `school_connect_id = SC-INS-xxxx` (**wahi code space** → ID CHECK, "enter code" flow, student link — sab bina badle), `listing_status='off'` (public directory me se apne aap bahar — directory sirf `listing_status='approved'` filter karti hai).
- Data shape **identical** hai (`batches`, `enrolled_students`, `enrolled_teachers`, `pending_invites` — sab same columns). Isliye batch/roster/invite/join ka poora machinery reuse hota hai, dobara nahi banana.
- Stage 2 upgrade = **same row** ka `kind` flip + `role` flip. Students ka `institution_id` wahi rehta hai (SC code same) → **unke batches, tests, syllabus records kuch nahi toot-te**.
- ✅ Ek naya table nahi, ek naya RLS nahi, ek naya server surface nahi.
- ⚠️ Ek table "institution_profile" me ek "tuition" row rakhna hai — thoda naming-imperfect, par data-model me honest: tuition bhi ek hi tarah ka "teaching org" hai, bas public nahi.

### Option C — tuition `profiles` row pe JSONB
`profiles.own_batches`, `profiles.own_roster`.

- ✅ Koi naya table nahi.
- ❌ Student ka `institution_id` ek non-institution id ko point karega → student side ke resolvers ("meri institution") tootenge.
- ❌ Stage 2 me JSON ko `institution_profile` me copy karna padega + RLS/guards dobara.

### Decision
**Option B.** Do reasons: (a) batch/roster/invite/join ka saara proven machinery bina badle reuse hota hai, (b) stage-1 → stage-2 me students ka koi data migrate nahi hota, sirf do flags badalti hain.

---

## 3. Phase plan

### Phase 0 — PR #184 ko re-shape (chhota, ~half day)
**Rehna chahiye:** `institutionRole` column + migration, `isViewAllowedForUser` (user-aware gate), `PortalSwitcher` component, server promotion endpoint (rename), `BecomeFounderCard` (restyle), docs.

**Badalna hai:**
| Hoga | Badlega |
|---|---|
| `institutionRole='teacher'` matlab "admin jo padhata bhi hai" | Wahi, par sirf stage-2 admin pe |
| Signup radio "Principal vs Teacher/Founder" | **Hat jaayega** institute signup se. Teacher signup = independent teacher. (Institute signup me ek "Main bhi padhata hoon" checkbox → `institutionRole='teacher'`) |
| Navbar badge "Teacher / Founder" | Stage 1: "**Independent Teacher**" · Stage 2: "**Founder**" |
| ProfileModal "Your Role In This Institute" | "**How do you work?**" → Solo tuition / Institute founder |

### Phase 1 — Stage 1: "My Tuition" (sabse bada, ~2–3 din)
- Naye teacher views: `teacher-tuition` (overview), `teacher-tuition-batches`, `teacher-tuition-students`.
- Faculty Desk me "**Start my tuition**" card → tuition row banata hai (naam, type, city) + optional pehla batch.
- InstituteDashboard ke **batch + roster panels ko `mode='tuition'` variant** me reuse (data shape same hai, sirf row ka `kind` alag) — doosra admin UI likhne ki zaroorat nahi.
- Teacher ko milta hai: batch banana · student add (SC-ID se **invite**) · student hatana · batch switch karna · roster + counts · batch ko test assign karna · batch ke attempts/rank dekhna.
- **Guards** (`server.ts` enroll/move/unenroll, `src/server/institutionLinks.ts` invite/join): `role === 'institution_admin'` → **"caller owns this row"** (`institution_profile.id = auth.uid()`). Ownership check role-check se zyada tight hai — koi aur role row write nahi kar sakta.
- Client guards (`AppContext.addStudentToInstitution` etc.) — wahi ownership check.

### Phase 2 — Student side (independent → dependent ka mirror, ~1 din)
- Tuition ke student ko: `profiles.institution_id = <tuition SC code>`, `institution_name = "<teacher>'s Tuition"` (server-side invite-respond se — browser se nahi, trigger `guard_institution_affiliation` yehi force karta hai).
- Student ka dashboard tuition ke hisaab se badle: tuition banner, apna batch, tuition ke assigned tests, teacher ka naam — bilkul wahi switch jo institute ke liye aaj hai, bas `institution_id` tuition ko point karega.
- Teacher ko apne bachhe ke attempts/ranks dikhein (institute admin jaisa).

### Phase 3 — Stage 2: dedicated admin ban-na (~1 din)
- Trigger: tuition area me "**Add a second teacher**" / "**Upgrade to institute**".
- Server endpoint `POST /api/institution/upgrade` (mere purane `become-founder` endpoint ka repurpose):
  - teacher `kind='tuition'` row ka owner hai → `kind='institute'`, `role='institution_admin'`, `institution_role='teacher'`, `account_type='institution'`; **same row, same SC code** → batches + roster + student links survive.
  - `profiles.role` client se nahi badal sakta (`lock_profile_role` trigger) → service role se, jaise abhi hai.
- Stage 2 me unlock: faculty roster (doosre teachers ko add karna), join requests, public listing (`off` → `pending` → `approved`), Institute Discovery, institute CBT, roles.
- `PortalSwitcher` (already bana hua) yahin ka kaam karta hai: **Campus ⇄ Teaching**.

### Phase 4 — Docs + tests (~half day)
- `docs/INDEPENDENT_TEACHER.md` do stages ke hisaab se rewrite.
- Naya test suite: stage-1 teacher batch banata hai + student invite karta hai + roster dekhta hai; plain teacher (no tuition) ko ye kuch nahi dikhta; stage-2 founder ke paas dono portals; upgrade ke baad students wahi rehte hain.
- `npm run check:schema` · `npm run lint` · `npm test` · `npm run build`.

---

## 4. Stage-1 feature checklist (institute admin se)

| Aaj ka admin feature | Independent teacher (stage 1) | Note |
|---|---|---|
| Create batch | ✅ same | |
| Add student to batch | ✅ invite by SC-ID | direct enroll server pe band hai (409) — invite/approve hi rasta hai |
| Remove student / move batch | ✅ | |
| Roster + batch counts | ✅ | |
| Assign test to a batch | ✅ | |
| Class tests + rank list | ✅ | teacher ko 'test-series' already hai; batch-scoping naya |
| Student ka khud join request (public) | ❌ stage 1 (private tuition) | invite-only; stage 2 me khulta hai |
| Faculty roster | ❌ stage 1 (solo hai) | stage 2 |
| Public listing / Discovery | ❌ stage 1 | stage 2 |
| Exams & classes settings | ⚠️ partial | teacher ka apna subject/exam already hai |
| **Attendance** | ❌ **product me hai hi nahi** | naya feature (Neeche suggestions) |
| **Fees / payment ledger** | ❌ **nahi hai** (`batch.fees` sirf ek text field) | naya feature (Neeche suggestions) |

---

## 5. Sawaal — jahan ambiguity hai (aapke jawab + mera suggestion)

| # | Sawaal | Mera suggestion |
|---|---|---|
| 1 | Solo tuition ke students **"dependent"** hon? | **Haan.** Student ko apna batch + tuition ke tests mile, warna teacher ko khud sab track karna padega aur student ko kuch nahi milega. Ye wahi switch hai jo institute ke liye aaj hai — bas tuition ko point karenge. |
| 2 | Solo tuition **public listing** me dikhe? | **Nahi** (private). Par "**share my tuition code**" zaroor ho — student code enter karke tuition dekh sake, teacher invite kare. |
| 3 | Student **khud join request** kar sakta hai solo tuition me? | **Nahi** — invite-only (private tuition). Stage 2 me public join-request. |
| 4 | Stage 1 me **batch limit**? | **Unlimited** — taaki "tuition expand hoga" ka artificial gate na lage. |
| 5 | Upgrade ke baad **students ka data**? | **Same rows, same SC code** — kuch nahi tootega. (Mera strong recommendation.) |
| 6 | Teacher ko **PYQ explorer (read/browse)** chahiye? | **Haan.** Aaj `pyq` view sirf student/admin ke liye hai; teacher PYQ *author* kar sakta hai par bank *browse* nahi kar sakta. Teacher ko apna + platform ka PYQ dekhna chahiye. |
| 7 | Tuition ka **fees/ledger** stage 1 me chahiye? | **Abhi nahi** — pehle attendance (Neeche suggestion #1), fees ledger stage 2 ke baad. |
| 8 | Kya stage-2 upgrade **one-click** ho? | Haan, but ek **confirm** ke saath ("yeh aapka account institute banayega, listing live ho sakti hai") — kyunki role change irreversible-ish hai (admin se wapas teacher banana ek alag decision hai). |

---

## 6. Mera extra suggestion (aapne nahi kaha, par solo tuition me chahiye hoga)

1. **Attendance** — product me kahin attendance tracking nahi hai (`InstitutionDashboard.tsx:569` khud kehta hai *"no attendance is tracked yet"*). Solo tuition me attendance sabse zaroori feature hai: batch + date + present/absent. Chhota hai (1 table + 1 panel).
2. **Fees / payment ledger** — aaj `batch.fees` sirf ek text field hai ("kitna charge karte ho"), actual "kitna mila / kitna baaki" tracking nahi. Ye solo tuition me natural expectation hai, par bada kaam hai — stage 1.5 / stage 2 me.
3. **Parent ko updates** — tuition ke parents ko WhatsApp/SMS par "batch test aaya" / "fee due" notification. `notificationService` aur `whatsappShare` dono maujood hain — reuse ho sakta hai.
4. **Batch-scoped class tests** — teacher apne batch ke liye CBT series banaye, sirf us batch ke students ko dikhe (institute-tests jaisa, par tuition-scoped).
5. **Ek hi jagah roster** — "My Students" aur "My Batches" ek hi panel me (institute dashboard ki tarah), warna teacher ko do jagah dekhna padega.
6. **Upgrade ke waqt carry-over** — fees/attendance/batch settings wahi rehni chahiye (same row hone ki wajah se rahengi, par UI me confirm dikhana chahiye).

---

## 7. Sequence + rough effort

| Phase | Kya | Rough |
|---|---|---|
| 0 | PR #184 ka re-shape (flag semantics, signup, badge, profile modal) | ~half day |
| 1 | **My Tuition** — views, batch/roster reuse, ownership guards | ~2–3 din |
| 2 | Student side (dependent-on-tuition) | ~1 din |
| 3 | Stage-2 upgrade endpoint (founder) | ~1 din |
| 4 | Docs + tests + full verification | ~half day |

*(Ye estimate hai, promise nahi — Phase 1 me UI reuse kitna clean baita hoga, usi par depend karta hai.)*

---

## 8. Ek sawaal jo aapke jawab ka wait karta hai

Phase 1 shuru karne se pehle sirf **ek** confirm chahiye:

> **Solo tuition ke students ko "dependent" banana hai (Sawaal #1) — ya tuition sirf teacher ke apne record-keeping ke liye rahe, aur students independent rahen?**

Isi ek jawab se Phase 2 ka poora scope decide hota hai (student dashboard + batch + tests + notifications). Baaki sab plan tay hai.
