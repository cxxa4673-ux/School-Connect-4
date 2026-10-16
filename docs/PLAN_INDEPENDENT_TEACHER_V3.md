# PLAN v3 — "Tuition Owner": ek account, tuition ki asli identity + teacher ki saari taakat

> **Status: plan only. Koi code change nahi.**
> **SUPERSEDED — is plan ka kaam ho gaya.** Asli plan-of-record `docs/PLAN_FINAL_TUITION_OWNER.md` (v4) hai; wahi implement hua hai. Ye file sirf design ke itihas ke liye bachi hai (`institutionRole` ki jagah aakhir me `institute_designation` aaya).
> Ye plan PR #184 ke upar hai. PR #184 ka **core sahi** hai — ismein 5 cheezein fix karni hain.

---

## 0. Aapka correction — aur mera pichhla plan kahan galat tha

Aapne do cheezein pakdi:

> "koi solo teacher apna tuition bna ke padhayega to uska tuition ki identity **hide hi ho jayegi**, wo khi dikhega bhi nhi"
> "admin me jb account bhi bnaoge to sara kuch thik hai tuition ke hisab se, but agr teacher me account bnaoge to wo **bs teacher ki personal data** hi lega — us role me tuition ka to **koi naam hi nhi rhega**"

**Mera pichhla plan yahan galat tha.** Maine socha tha:

> Stage 1 = teacher role + ek **hidden/private tuition** (kahin nahi dikhta) → Stage 2 = institute role + visible tuition

Aapki baat sahi hai: **hidden tuition bekaar hai.** Aur reason aapne hi diya — `role='teacher'` wala account sirf **personal teacher data** rakhta hai (naam, subject, qualifications, marketplace listing, PYQ authorship, rating). Us role me tuition ka **koi home hi nahi** hai — na naam, na batches, na students, na listing. Toh "stage 1" me tuition banana = ek tuition jo kahin exist nahi karta. Woh product nahi, ek half-built idea hai.

**Isliye structural correction:**

> **Account type = INSTITUTE hona chahiye. Teacher sirf ek DESIGNATION hai uske upar.**

Yeh exact wahi hai jo PR #184 banata hai (`role='institution_admin'` + `institution_role='teacher'`). **Toh PR #184 ka core sahi hai** — galat sirf ye 5 cheezein thin (Section 2).

### Student wala analogy — ab sahi frame me

| | Student | Teacher (founder) |
|---|---|---|
| Account type | `role='student'` (personal data: books, bookmarks, notes, goals — **kabhi nahi jaata**) | `role='institution_admin'` + `institutionRole='teacher'` (personal teaching data: PYQs, books, marketplace, rating, doubts — **kabhi nahi jaata**) |
| Institute/tuition | ek **link** (`institutionId`) — features uske hisab se badalti hain | ek **ownership** — tuition ka apna home hai |
| Kaise mile | Student institute join karta hai | Teacher tuition **khud banata** hai |
| Owner | Principal (role alag) | **Teacher khud** — isliye role admin + designation teacher |

---

## 1. Final model — char account shapes

| Account | `role` | `institutionRole` | `accountType` | Apni tuition ki identity | Teaching desk | Campus console |
|---|---|---|---|---|---|---|
| **Personal teacher** (staff nahi, apna tuition nahi) | `teacher` | — | `independent` | ❌ | ✅ full | ❌ |
| **Solo Tuition Owner / Founder** ⭐ | `institution_admin` | `teacher` | `institution` | ✅ **apni tuition** | ✅ full | ✅ full |
| **Institute Principal** (padhata nahi) | `institution_admin` | `admin` | `institution` | ✅ institute | ❌ | ✅ full |
| **Institute Faculty** (kisi aur ke yahan) | `teacher` | — | `independent` + `institutionId` | ❌ (wall) | ✅ full | sirf apne batches |

**"Founder" = Principal + Teacher, ek hi account me.** (Yehi meri `institutionRole` flag ka kaam hai — aur aapki nayi baat is flag ke bina possible nahi thi: sirf `role='institution_admin'` me tuition ka data sahi rehta hai, sirf flag teacher-ke-tools deta hai.)

---

## 2. PR #184 me 5 cheezein fix karni hain

### F1 — Tuition ki identity "private" nahi rehni chahiye ⚠️ (aapka main point)

**Aaj kya hai:** `become-founder` ek `institution_profile` row banata hai `listing_status='off'` ke saath. UI ka text hai: **"Private — sirf aap dekh sakte hain"**. Public directory (`?view=institutes`) sirf `listing_status='approved'` dikhata hai, aur approved hone ke liye 5 mandatory fields + **platform admin ka review** chahiye.

**Matlab:** ek solo teacher jo tuition banata hai, uska tuition aaj **kahi nahi dikhta** — na public directory me, na unke apne students ko (unke students ko link to karwana padta hai), na unke potential students ko. Sirf uski apni dashboard me.

**Aapke model me chahiye:** "uska tuition **sare jagah dikhega**" — tuition ek real, first-class entity hai, naam + type + city + SC code + batches + students ke saath.

**Mera proposal — 3-level visibility** (ek nayi column, naya table nahi):

| Level | Kaun dekhta hai | Kaise |
|---|---|---|
| `private` (default) | Sirf owner + uske enrolled students + **code lookup** (`SC-INS-…` enter karne wala student) | Tuition ka naam/batches/phone apne students ko dikhta hai. Directory me nahi. |
| `listed` | **Public directory** (`?view=institutes`) + logged-out visitors | Chhota form (phone, about, timings) + **quick review** (full Go-Live nahi) |
| `verified` | Directory me + **VERIFIED badge** | Full Go-Live flow (aaj ka, school/coaching institute ke liye) |

**Kyun 3-level aur "day-one public" nahi:** public directory logged-out visitors ko dikhta hai. Auto-approve kar diya to spam/unsafe tuition bhi public ho jayegi. Isliye default `private` (lekin **hidden nahi** — apne students aur code lookup me visible), aur teacher ke liye "listed" ka rasta **ek chhote form + fast review** se khulta hai, full 5-field Go-Live se nahi.

> ⚠️ Ye ek decision hai jiski aapko manzoori chahiye (Section 6, D1).

### F2 — Founder ko apni tuition ka faculty khud hona chahiye

**Aaj:** public profile "Faculty showcase: **0 teacher(s)**" dikhata hai — kyunki owner `enrolledTeachers` me hota hi nahi (wo sirf "Add Faculty" se bharta hai, aur founder khud ko add nahi karta).

**Solo tuition me toh owner hi faculty hai.** Fix: `institutionRole='teacher'` wale owner ko apni tuition ki faculty list me **auto "Founder · <Subject>"** ke naam se daala jaye. Ek naya field nahi — sirf read-time par owner row merge karna.

### F3 — Signup ka sawaal teacher path me bhi hona chahiye (student ke mirror)

**Aaj:** "Principal / Admin vs Teacher / Founder" radio sirf **institute** entry type me hai. Teacher "Independent" entry type se aata hai, aur tuition banane ke liye baad me "Set up my institute" dabana padta hai.

**Student analogy ke hisaab se** (student ke "Independent / Institute" choice ka exact mirror), teacher signup me ek hi sawaal:

> **"Aap apna tuition / coaching khud chalate hain?"**
> - **Haan — main apna tuition chalaata hoon** → Founder: tuition + naam + type + city + teaching desk + campus console (ek hi step me)
> - **Nahi — main bas padhata hoon** → personal teacher account (pure teacher features)

Aur **dono taraf se badal sakte ho**: Personal teacher → Founder (BecomeFounderCard, already bana) · Founder → "main ab sirf manage karta hoon" (profile modal ka role select, already bana). **Student jaisa one-way nahi hai.**

### F4 — Teacher ko PYQ explorer (browse) bhi chahiye

**Aaj:** teacher PYQ **author** kar sakta hai (`teacher-create-question`), but PYQ **bank browse** nahi kar sakta — `'pyq'` view teacher ke allowlist me nahi hai (`VIEW_ROLES.teacher`), aur `seesPYQ()` teacher ke liye `false` return karta hai. Sidebar me bhi PYQ link nahi.

Aapne kaha tha *"pyq bnana test lena book publish krna — jo jo bhi hai"* — to browse bhi usi list me hai. Fix: teacher ko `'pyq'` view + sidebar entry dena (author bhi, browse bhi).

### F5 — Teacher ka personal data role-change ke baad zinda rahe (verify)

Founder banne par `role` badalta hai — personal teaching data **profile-id keyed** hai, to zinda rehna chahiye. Ye list hai jise ek baar verify karna hai:

| Data | Keyed by | Safe? |
|---|---|---|
| Marketplace books / listings | `authorId` | ✅ |
| PYQ authorship ("My Questions") | `authorId` | ✅ |
| Rating + reviews | `profiles.rating` | ✅ |
| Doubts ke answers | profile id | ✅ |
| Bookmarks / study data / goals | profile id | ✅ |
| Teaching-desk history (tests composed) | profile id | ✅ |

Ek jagah dhyan dena hai: **institute dashboard me faculty card** — founder ko apni hi tuition me faculty dikhna chahiye (F2 ke saath milkar), aur uski rating marketplace pe zinda rahe.

---

## 3. Student side — founder ke students

Founder ke students = **dependent students** (`profiles.institution_id = <tuition SC code>`), bilkul waise jaise aaj institute ke students hain. Unhe dikhta hai: tuition ka naam, apna batch, tuition ke assigned tests, tuition ke teacher.

Ye machinery aaj institute ke liye kaam karti hai → founder ke liye **bina kuch badle** chalti hai (founder `institution_admin` hai, isliye invite/join/roster sab chal jaata hai).

**Ek chhota naming issue:** student ka banner aaj "Enrolled at <institution>" hai. Tuition Center type ke liye "**My Tuition: <name>**" zyada sahi lagta hai (copy change, D2).

---

## 4. "Expand" stage — tuition bada hua, aur teachers aaye

Aapka original line: *"jb uska tuition expand hoga aur log aur teacher aayege to wo dedicated admin par shift ho jayega."*

**Is model me wo shift structurally zaruri nahi** — kyunki account pehle se hi institute account hai:

1. Owner **"Add Faculty"** karta hai (SC-ID se) → woh teacher `role='teacher'` + `institutionId = tuition code` → usko apne batches + teaching desk mil gaya. **Koi data migration nahi, koi role change nahi.**
2. Owner apna designation badalta hai: **"Main bhi padhata hoon" ⇄ "Sirf manage karta hoon"** (profile modal).
3. Tuition public listing, institute CBT, roles, discovery — Go-Live ke baad.

**Yeh "shift" ab role change nahi, designation change hai.** (Kyunki data layer me owner hamesha se `institution_admin` tha — wohi baat jo aapne kahi: *"admin me sab thik hai tuition ke hisab se"*.)

---

## 5. Data model — final (kya badalta hai, kya nahi)

```
profiles
  role                 'teacher'  → 'institution_admin'      (founder)
  institution_role     'teacher'                            (founder flag — teaching desk)
  account_type         'independent' → 'institution'
  institution_id       <tuition SC code>
  institution_name     <tuition name>
  designation          'Teacher'  (personal teaching identity — zinda)

institution_profile   (ek row, owner key = founder ka uid)
  id                   = auth.uid()          (wahi owner key → wahi RLS)
  type                 'Tuition Center' | 'Coaching Institute'
  school_connect_id    SC-INS-xxxx          (wahi code space → ID CHECK + code lookup unchanged)
  batches / enrolled_students / enrolled_teachers / pending_invites   (shape identical)
  listing_status       'private' | 'listed' | 'approved'      (F1 me ek level add)

students
  profiles.institution_id = <tuition SC code>   (dependent student, server-side invite/approve se)
```

- ❌ Koi naya table nahi. ❌ Koi naya RLS nahi. ❌ Student data migrate nahi hota (SC code same rehta hai).
- ➕ Sirf ek visibility level add ho sakta hai (F1) — wahi migration file me fold.

---

## 6. Decisions — 3-4 confirm chahiye (baaki sab tay hai)

| # | Sawaal | Mera suggestion |
|---|---|---|
| **D1** | Tuition **public directory** me kab dikhe? (a) day-one auto-public, (b) 3-level: private → listed → verified | **(b) 3-level.** Default `private` par bhi tuition apne students + code lookup me visible rahe (hidden nahi). `listed` ke liye chhota form + fast review — full 5-field Go-Live sirf `verified` ke liye. Aap "sare jagah dikhega" keh rahe ho, isliye `private` ko bilkul off nahi karna, balki usko **"private-but-real"** banana hai. |
| **D2** | Student side me tuition ka label | Type `Tuition Center` ho → "**My Tuition: <name>**" (abhi "Enrolled at <institution>"). Institute ke liye wahi rahe. |
| **D3** | Solo teacher ke liye listing form kitna heavy? | Aaj 5 mandatory fields (naam, type, city, phone, about). Tuition Center ke liye **3 kaafi** (phone, about, timings) — baaki auto-filled (naam/type/city already signup me diye). |
| **D4** | Teacher ko PYQ explorer (browse) dena? | **Haan** (F4) — "sab teacher features" me gap. |
| **D5** | Founder ka tuition **public** ho ya **private** rahe jab tak faculty join na ho? | **Public ho sakta hai** — ek tuition me sirf ek teacher hona valid hai (aaj ka "1 teacher" tuition bhi public ho sakta hai). Koi rule nahi. |

---

## 7. Sequence (PR #184 ke upar)

| Phase | Kya | Rough |
|---|---|---|
| **P1** | **F1** visibility levels (private→listed→verified) + tuition identity fixes | ~1–1.5 din |
| **P2** | **F2** owner-as-faculty + **F3** signup ka teacher-path sawaal + **F4** PYQ explorer | ~1 din |
| **P3** | **F5** personal-data survival verify + **D2/D3** copy | ~half day |
| **P4** | Docs (v3) + tests + `check:schema` / `lint` / `test` / `build` | ~half day |

*(Estimate hai, promise nahi — P1 me listing-form ka shape kitna clean re-write hota hai, usi par depend hai.)*

---

## 8. Tests (P4 me)

- **Founder**: account banne par tuition row + SC code + naam/type/city; dono portals (Campus + Teaching); students invite ho sakte hain; roster dikhta hai; PYQ author + browse dono.
- **Personal teacher** (no tuition): campus screens nahi; teaching desk full; tuition-identity screens nahi.
- **Visibility**: `private` tuition → public directory me nahi, code lookup me haan; `listed` → directory me.
- **Owner as faculty**: founder apni tuition ki faculty list me "Founder · <Subject>" ke naam se.
- **Upgrade path**: personal teacher → founder conversion flags set karta hai; personal teaching data (books, PYQs, rating) intact rehta hai.
- **Student side**: founder ka student dependent rehta hai (batch + tuition name dikhta hai).

---

## 9. Ek line me

> **Account type INSTITUTE hona chahiye (tuition ka apna home + asli naam), teacher sirf DESIGNATION hai (uske saare tools), aur tuition ki identity "private/off" nahi — private-but-real + optional public listing.**

PR #184 ka base sahi hai; usme **F1 (identity visible)** sabse zaroori hai, kyunki wahi aapke main point ka khaas implementation hai.
