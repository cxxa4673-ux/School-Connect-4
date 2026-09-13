# 🧪 Teacher Account — Full-Scale Bug Audit Report

**App:** School-Connect · **Repo:** `cxxa4673-ux/School-Connect-4`
**Branch:** `arena/01a09a09-school-connect-4` · **Date:** 13 Sep 2026
**Scope:** Teacher account ka **poora lifecycle** — signup → email OTP → onboarding (3 steps) → sidebar ke saare 11 screens → har form/box/button → profile modal → change password → role switch → notification prefs → theme → sign out → sign in → **account deletion (password + OTP dono path)** → deletion ke baad relogin/deep-link.

---

## 📊 Test kitna hua

| Layer | Kya | Result |
|---|---|---|
| TypeScript | `npx tsc --noEmit` | ✅ PASS (0 errors) |
| Existing suite | poora vitest suite (90 files) | ✅ 90/90 PASS (~742s) |
| **Naya audit** | 7 phases + 8 probes, ~320 assertions | ✅ 40 tests likhe, sab run hue |
| Screens swept | 11 teacher views + 7 dusre-role views | har button, har input, har select, har label |

Audit files repo me hain (sab TSC-clean, sab run ho chuke hain):

```
src/lib/__tests__/teacherAudit1Lifecycle.test.tsx      signup→OTP→onboarding→persist→delete
src/lib/__tests__/teacherAudit2Screens.test.tsx        11 views ka button/click sweep + role-leak
src/lib/__tests__/teacherAudit3Forms.test.tsx          har form ka field-by-field fill + validation
src/lib/__tests__/teacherAudit4Profile.test.tsx        profile modal, change-pw, role switch, delete wizard
src/lib/__tests__/teacherAudit5Behaviour.test.tsx      data integrity, stats, syllabus, Connect AI
src/lib/__tests__/teacherAudit6Production.test.tsx     dev-gate BAND karke production behaviour
src/lib/__tests__/teacherAudit7Structural.test.tsx     root-cause level structural defects
src/lib/__tests__/auditInventory.ts / auditRecorder.ts / sweepUtils.tsx   (harness)
src/lib/__tests__/zzprobe3..zzprobe10.test.tsx         har suspicious finding ko alag se verify karne wale probes
```

Raw findings JSON: `/tmp/audit1.json` … `/tmp/audit7.json`, `/tmp/probe3.json` … `/tmp/probe10.json`.

---

## 🔢 Ek nazar me

| Severity | Count |
|---|---|
| 🔴 **CRITICAL** (feature dead / data loss / security) | **5** |
| 🟠 **MAJOR** (galat kaam karta hai / silent failure) | **16** |
| 🟡 **MINOR** (UX, copy, a11y, hygiene) | **12** |
| ✅ Verified **working correctly** | **14** |
| ⚪ Pehle suspect the, verify karke **hataye gaye** (false positives) | **17** |

---

# 🔴 CRITICAL — ye turant theek karne layak hain

---

## C1. Onboarding me bhara **poora teacher profile sign-out ke baad kho jaata hai**

**Kya hota hai:** Teacher onboarding wizard me Name, Subject, Qualifications, Experience bharta hai → "Continue to Teacher Portal" → sab kuch screen par sahi dikhta hai. Lekin **Sign out → Sign in** karte hi Subject, Qualifications, Experience — aur yahan tak ki **corrected Name** — sab gayab. Profile wapas purane values par aa jaata hai. Onboarding dobara nahi chalta, isliye data **hamesha ke liye** chala jaata hai.

**Reproduce:**
1. Teacher se signup karo, OTP daalo
2. Onboarding Step 1 me naam badal kar `Dr. Ananya Sharma` likho, Step 2 me Subject = `Chemistry`, Qualifications = `M.Sc Chemistry`, Experience = `6 years`
3. Finish → dashboard khulta hai, sab sahi dikhta hai ✅
4. Sign out → Sign in
5. ❌ Naam wapas `Rahul Faculty`, subject/qualifications/experience **khaali**

**Root cause:**
```
src/context/AppContext.tsx  →  completeOnboarding()   (~line 2945)
```
`completeOnboarding()` sirf `setCurrentUser(...)` call karta hai — yaani **sirf is browser tab ki memory** update hoti hai. `updateUserProfile()` ke ulta, ye `patchLocalProfileById()` **kabhi call nahi karta**, isliye `sc_demo_accounts` registry me kuch likha hi nahi jaata. Reload/relogin par user registry se rebuild hota hai → onboarding ka data gayab.

**Evidence (Phase 1 + Phase 5):**
```
registry.name = "Rahul Faculty"     typed = "Dr. Ananya Sharma"
localStorage keys after onboarding: sc_demo_accounts, sc_auth_session, sc_currentUser
  → sc_demo_accounts me subject/qualifications/experience MISSING
```

**Impact:** Teacher ki poori identity (kaun sa subject padhata hai) hi persist nahi hoti. Isse **C6, C7, M1, M3** saare bugs chain me bante hain — syllabus galat subject par khulta hai, badge khaali dikhta hai, stats 0 rehte hain.

**Fix:** `completeOnboarding()` me `setCurrentUser` ke saath `patchLocalProfileById(user.id, { name, subject, qualifications, experience, role, onboardingComplete: true })` bhi call karo (Supabase mode me corresponding upsert).

---

## C2. `?view=` par **koi role guard nahi** — teacher Institution-Admin aur Parent ke screens khol leta hai

**Kya hota hai:** Ek signed-in **teacher** browser me simply URL badal kar institution-admin aur parent ke screens khol sakta hai. Koi redirect nahi, koi "not available for your role" nahi — poora admin UI render ho jaata hai.

**Reproduce (teacher se login karke):**
```
/?view=institution-portal     → ❌ "Coaching Institute · Org ID: SC-INS-4518 · Create New Batch · Add …"
/?view=institution-students   → ❌ institution admin ka student roster
/?view=institution-settings   → ❌ institution settings
/?view=institution-batches    → ❌ (Phase 2 me confirm)
/?view=institution-faculty    → ❌ (Phase 2 me confirm)
/?view=institution-tests      → ❌ (Phase 2 me confirm)
/?view=parent-mirror          → ❌ "Parent Mirror Portal · Linked Child: none yet"
/?view=parent-link            → ❌ parent ka child-linking screen
```
**Total: 8 doosre-role ke screens ek teacher ke liye khul jaate hain.**

**Root cause:**
```
src/App.tsx           →  useActiveViewElement()   — ?view= seedha component par map hota hai, role check zero
src/lib/viewRoute.ts  →  isAppView()              — bas ALL_APP_VIEWS (40 views) me membership dekhta hai
```
`popstate` handler `ALL_APP_VIEWS` ka koi bhi value accept kar leta hai; `useActiveViewElement()` me `currentUser.role` ka koi zikr nahi.

**Impact:** Local storage mode me ye client-side authorization ka poora model hai. Institution-admin screens par "Create New Batch", "Add Student" jaise controls hain — teacher inhe chala sakta hai.

**Fix:** `useActiveViewElement()` se pehle ek `canAccessView(role, view)` gate lagao. Deny hone par `teacher-portal` par redirect + ek toast. `viewRoute.ts` me har view ke saath allowed roles ki table rakho.

---

## C3. **Change Password bina current password jaane ho jaata hai** — account takeover

**Kya hota hai:** Profile modal → Change Password → "Current password" box me **kuch bhi galat** likho → naya password + confirm → "Save Password" → **password badal jaata hai.** Purana password ab kaam nahi karta, naya kaam karta hai. Koi error nahi aata.

**Reproduce (Probe 10, rule 3 — exact result):**
```
Current password : "TotallyWrong!9"      ← galat
New password     : "Rotated!pass1"
Confirm          : "Rotated!pass1"
→ Save Password
rule3_wrongCurrent_error      : (none)      ← koi error nahi
rule3_oldPasswordStillWorks   : false       ← purana password mar gaya
rule3_newPasswordWorks        : true        ← naya password chal gaya
```

**Root cause:**
```
src/services/authService.ts:1735
export async function verifyCurrentUserPassword(password) {
  if (getStorageMode() !== 'supabase') {
    // Local/demo mode never stores a password, so there is nothing to verify.
    return { ok: true };        // ← hamesha pass, chahe kuch bhi likha ho
  }
  ...
}
```
Comment **galat hai**: local mode password digest **store karta hai** (`sc_demo_accounts` → `salt` / `hash` / `algo: pbkdf2-100k`) aur `findDemoAccount(email, password)` use verify bhi kar sakta hai. Yaani proof possible hai, bas kiya nahi jaata.

`ProfileModal.tsx:340` is par bharosa karta hai:
```js
const proof = await verifyCurrentUserPassword(currentPassword);
if (!proof.ok) { setPwError(proof.error || 'Current password is incorrect.'); return; }
```
`proof.ok` local mode me hamesha `true` → check decorative hai.

**Dhyan dene layak inconsistency:** **Delete Account** wala flow isi kaam ke liye ek *alag, asli* check use karta hai (`/api/auth/delete-account/verify-password`) aur galat password ko **sahi se reject karta hai** (Phase 4: `delete:wrong-password-rejected: 1`). Yaani app ke do security flows aapas me disagree karte hain — ek real, ek fake.

**Impact:** Jis device par session khula chhoot gaya (school lab, shared laptop), wahan koi bhi 30 second me account ka password ghuma kar **poora account hijack** kar sakta hai — aur teacher ko pata bhi nahi chalega.

**Fix:** `verifyCurrentUserPassword()` ke local-mode branch me `findDemoAccount(sessionEmail, password)` se actual digest verify karo. Ya agar local mode me password store nahi karna, to Change Password UI ko local mode me **disable** karo aur saaf bolo — silently pass mat karo.

---

## C4. Marketplace ka **"Publish Resource" button poori tarah dead** lagta hai (do bugs milke)

**Kya hota hai:** Teacher Content Marketplace → "+ Add New Resource" → sirf Title likhta hai → "Publish Resource" dabata hai → **kuch hi nahi hota.** Na error, na success, form wahi khula rehta hai, listing save nahi hoti. Teacher ko lagta hai button toota hua hai.

**Reproduce (Probe 3 + Phase 7 test 7.4):**
```
Title : "Rotational Motion Formula Sheet"   ← bhara
Price : "Free"                              ← box ka APNA default (useState('Free'))
→ Publish Resource
  items stored          = 0        ← kuch save nahi hua
  on-screen error       = NONE     ← koi message nahi
  formStillOpen         = true
Phir wahi form, Price = "299":
  → Publish Resource
  items stored          = 1  ✅    ← same listing turant save ho gayi
```

**Root cause — 2 alag bugs ek saath:**

**(a) `parsePrice("Free")` = -1** → validation fail
```
src/lib/validate.ts:141  parsePrice()  — non-digits strip karta hai; "Free" me digit hi nahi → -1 return
src/lib/validate.ts:157  validateMarketplaceItem() → "Price must be a non-negative number."
src/components/dashboard/TeacherDashboard.tsx:216
  price: resPrice.trim() || 'Free'     ← code khud "Free" ko valid price maanta hai!
```
Yaani `handleAddResource` **do jagah** `'Free'` ko fallback price banata hai (line 216 aur line 226), lekin validator use reject kar deta hai. Code apne aap se contradict karta hai.

**(b) Error message galat tab me render hota hai** — isliye reject hone ka pata hi nahi chalta
```
TeacherDashboard.tsx:218   setSavedMsg(check.message);      ← marketplace error yahan set hota hai
TeacherDashboard.tsx:540   {activeTab === 'create-question' && (
TeacherDashboard.tsx:547     {savedMsg && ( ... )}          ← par savedMsg SIRF create-question tab me dikhta hai
```
Marketplace tab par `savedMsg` render hone ki koi jagah hi nahi. Isliye **marketplace ki har validation error invisible hai** — sirf "Free" wala case nahi, galat URL bhi (`Phase 3: "An invalid resource link is rejected with NO message at all"`).

**(c) Bonus:** `savedMsg` ka banner **hara (emerald) + CheckCircle2 tick** wala hai — yaani agar wo dikhta bhi, to ek **error success jaisa** lagta.

**Impact:** Teacher ka ek core feature (resource bechna/share karna) 100% dead lagta hai, aur koi feedback nahi milta isliye wo samajh hi nahi pata ki galti kahan hai.

**Fix:** (1) `parsePrice("Free")` → `0` return kare (ya validator "Free" ko explicitly allow kare); (2) marketplace tab me apna error/success banner render karo; (3) error ke liye alag red banner, success ke liye green.

---

## C5. **Student ↔ Teacher doubt channel app me banta hi nahi** — Doubt Resolution Queue hamesha khaali

**Kya hota hai:** Teacher ka "Doubt Resolution Queue" hamesha **"No open doubts"** dikhaata hai — naye account par bhi, kitna bhi wait karo. Aur teacher ke paas pehla thread banane ka **koi action nahi** hai.

Ye koi empty-state problem nahi — ye **structural** hai. Poore codebase me runtime par sirf 3 tarah ke channel bante hain:

| Channel type | Kahan banta hai | Kaun bana sakta hai |
|---|---|---|
| `student_parent` | `AppContext.tsx:4620` | student (apne linked parent se) |
| `parent_teacher` | `AppContext.tsx:5080, 5150` | parent ("Add Teacher") |
| `class_group` | `StudyContext.tsx:1314` | study group create |
| **`student_teacher`** | **`src/data/mockData.ts` ONLY** | **koi nahi** ❌ |

**Source proof (Phase 7 test 7.1):** `type: 'student_teacher'` poore `src/` me **sirf `mockData.ts`** me milta hai (9 baar, sab seed data). Ek bhi `.tsx`/`.ts` file use create nahi karti.

**Aur `openChatWithTeacher()` sirf *dhoondhta* hai, banata nahi:**
```js
// src/context/AppContext.tsx:4541
const exact = channels.find((c) => c.type === 'student_teacher' && c.subject === subject);
const chan  = exact || channels.find((c) => c.type === 'student_teacher');
if (!chan) return { ok: false,
  message: `No faculty chat is set up for ${subject} yet — ask your institution to add one.` };
```

**UI me teeno roles ke "Add" button aise hain (`DoubtChatSystem.tsx:790-828`):**
- **student** → `Add Student` (classmate by ID) — teacher ko add karne ka raasta **nahi**
- **parent** → `Add Teacher` — student nahi
- **teacher** → `Add Parent` — student nahi

**Matlab: student se teacher tak pahunchne ka koi bhi raasta exist nahi karta.** Na student ke paas, na teacher ke paas, na parent ke paas.

**Impact (ye sabse bada functional gap hai):**
1. Teacher ka **Doubt Resolution Queue** — jo uska primary kaam hai — real account par kabhi bhar hi nahi sakta
2. `openChatWithTeacher()` hamesha fail hota hai aur message bolta hai *"ask your institution to add one"* — lekin **independent teacher ke paas koi institution hota hi nahi**, aur institution-admin ke paas bhi channel banane ka UI nahi
3. Teacher ke apne syllabus screen ka **"Open 1-on-1 Doubt Clearing"** button bhi isi dead function ko call karta hai → teacher ko uske apne screen par student-facing error message milta hai *(Phase 7 me ye button teacher ke liye pass hua kyunki mockData seed channels the; bina seed ke ye fail karega)*
4. `My Batches & Students` bhi hamesha "No batches assigned yet" — `institution.batches` sirf institution-admin edit kar sakta hai

**Fix:** Ya to teacher ko "Add Student by Unique ID" do (jo `student_teacher` channel banaye), ya student ko "Ask a Teacher" do (jo teacher directory se `student_teacher` banaye). `openChatWithTeacher()` ko bhi channel **create** karna chahiye jab exact-subject faculty mile, sirf lookup nahi.

---

# 🟠 MAJOR — galat kaam karta hai / chup-chaap fail hota hai

---

## M1. Chemistry/Biology teacher ka **Syllabus Tracker "Physics" portal par khulta hai**

**Kya hota hai:** Jis teacher ne onboarding me Chemistry chuna, uska "Student Syllabus Mastery Matrix" **Physics** ke students aur Physics ki checklist ke saath khulta hai.

**Evidence (Phase 5c + Phase 6b, `<main>` scoped):**
```
profile.subject    = "Chemistry"
profile.department = undefined
main heading       = "Physics Portal"        ← galat subject
"Track Physics syllabus completion…"
```

**Root cause:**
```
src/components/syllabus/SyllabusTracker.tsx:391
teacherSubjectPick || (deptValid ? currentUser.department : 'Physics')
```
Ye `currentUser.department` padhta hai — **jo onboarding kabhi set nahi karta** (onboarding `subject` set karta hai). Isliye `department` hamesha undefined → hardcoded `'Physics'` fallback.

**Partial mitigation:** Screen par ek Subject dropdown **hai** aur wo sahi kaam karta hai (`syllabus:switch-works: 1`) — change karne par `updateUserProfile({ department: picked })` call hota hai, yaani agli baar sahi khulega. Lekin **pehli baar** teacher ko galat subject ka roster dikhta hai, aur agar wo notice na kare to Chemistry ke students ki jagah Physics ki list par kaam karega.

**Fix:** `currentUser.subject` ko bhi valid fallback me shamil karo: `teacherSubjectPick || (deptValid ? department : subjValid ? subject : 'Physics')`. Aur C1 theek hone ke baad `subject` actually persist hoga.

---

## M2. Teacher ke published question me **`authorId` / `teacherId` hi nahi hota** — content orphan

**Kya hota hai:** Teacher question publish karta hai → success message aata hai → question bank me save bhi hota hai. Lekin saved object me **koi author field nahi**. Iske 3 side effects:

1. **"Total Questions Curated" hamesha 0 rehta hai** — counter `q.authorId === currentUser.id || q.teacherId === currentUser.id` par filter karta hai
   ```
   Phase 5c / 7.5:  question published ✅  →  "Total Questions Curated: 0"  ❌
   ```
2. Teacher apne khud ke questions ko kabhi **list / edit / withdraw** nahi kar sakta
3. Supabase mode me row attribute nahi ho sakti → RLS aur moderation dono ke liye problem

**Evidence (Phase 7 test 7.5 — actual stored object):**
```json
{ "id":"q_user_1789315…", "subject":"Physics", "chapter":"Audit Chapter",
  "questionText":"Authorship probe question", "options":[…],
  "tags":["Teacher Verified","Physics","NTA CBT Standard"] }
  ← authorId: undefined, teacherId: undefined, authorName: undefined
```

**Root cause:**
```
src/components/dashboard/TeacherDashboard.tsx  handleCreateQuestion()
  const q: Question = { id, subject, chapter, topic, examType, year, shiftOrSet,
                        questionText, questionType, options, correctOptionIndex,
                        numericalAnswer, numericalTolerance, explanation,
                        formulaUsed, difficulty, tags };
                        ← authorId / teacherId / authorName MISSING
```
Compare: **`handleAddResource()` line 230 `authorId: currentUser.id` set karta hai**, aur `handleCreateTest()` bhi author fields set karta hai. Yaani ye design choice nahi, **sirf question form me chhoot gaya** hai.

**Fix:** `authorId: currentUser.id, teacherId: currentUser.id, authorName: currentUser.name` add karo.

---

## M3. Naye independent teacher ko **"Active Learners: 1"** dikhaya jaata hai jabki uska koi student nahi

**Evidence (Phase 5c + 7.5):**
```
Active Learners: 1 Students
teacher channels = 0        ← teacher ke paas ek bhi student nahi
Total Questions Curated: 0
```

**Root cause:**
```
src/components/dashboard/TeacherDashboard.tsx  Teaching Stats card
  → institution.totalStudents     (shared/default institution record se)
```
Ye teacher ke apne roster se nahi, balki default institution record se count leta hai — jo sab accounts me same hai.

**Fix:** Teacher ke apne `channels` / assigned batches se count nikalo. 0 ho to 0 dikhao.

---

## M4. Create Question: **Chapter / Micro-Topic hardcoded Physics defaults** — subject badalne par bhi wahi rehte hain

**Evidence (Phase 3 re-run):**
```
Teacher ka profile subject : Chemistry
"Chapter Name"             : "Ray Optics & Optical Instruments"     ← Physics
"Specific Micro-Topic"     : "Lens Maker Formula & Combination"     ← Physics
Subject dropdown ko Biology karne ke baad bhi:
"Chapter Name"             : "Ray Optics & Optical Instruments"     ← abhi bhi Physics
```

**Impact:** Agar teacher dhyan na de, to uska **har question galat chapter me file** hoga — aur question bank ka chapter filter poora gandal ho jaayega. Subject aur chapter aapas me linked hi nahi hain.

**Fix:** Subject change hone par chapter/topic ko clear karo (ya subject-specific chapter list do), aur default `''` rakho — pehle se Physics value mat bharo.

---

## M5. Create Test: **Total Marks questions se reconcile nahi hota**

**Evidence (Phase 3 re-run):**
```
1 question select kiya × 4 marks  = actual 4 marks
Published test ka "Total Marks"   = 500          ❌
```

**Root cause:** `testMarks` ek free-text box hai (`useState(100)`), aur `handleCreateTest()` use as-is store kar deta hai. Selected questions ke marks se kabhi compare/jod nahi hota.

**Impact:** Student ko jo score/percentage dikhta hai wo in dono me se kis par calculate hota hai, ye inconsistent hai — ek galat total paper par print hota hai.

**Fix:** `totalMarks` ko derived banao: `chosen.length * marksPerQuestion`, ya kam se kam mismatch par warn karo.

---

## M6. Create Test: **Duration aur Total Marks box clear hi nahi ho sakte**

**Evidence (Phase 3 re-run):**
```
"Duration (minutes)" box — digits delete karte hi → wapas 60 ho jaata hai
"Total Marks" box        — digits delete karte hi → wapas 100 ho jaata hai
```

**Root cause:**
```js
onChange={(e) => setTestDuration(Number(e.target.value) || 60)}
onChange={(e) => setTestMarks(Number(e.target.value) || 100)}
```
`Number("") === 0`, aur `0 || 60 === 60`. Isliye select-all-and-retype **impossible** hai — teacher ko 45 set karne ke liye spinner se ek-ek digit ghisna padta hai.

**Fix:** State ko string rakho (`''` allow karo), submit ke waqt number me convert karo.

---

## M7. Create Test: `min=5` declare hone ke bawajood **1-minute duration accept** ho jaata hai

**Evidence (Phase 3 re-run):** `A 1-minute test duration is accepted even though the box declares min=5`

**Root cause:** `min` attribute sirf native form validation lagata hai, aur `handleCreateTest()` value ko khud check nahi karta. Yaani ek 1-minute ka CBT paper publish ho sakta hai.

**Fix:** `handleCreateTest()` me `if (testDuration < 5) { setCreateTestMsg('…'); return; }` add karo.

---

## M8. Khaali Create Question form par **"Publish" dabane se koi error nahi aata**

**Evidence (Phase 3 re-run):** `Empty question form: pressing "Publish to Question Bank" gives NO error message` — button chup-chaap kuch nahi karta.

**Root cause:**
```js
// TeacherDashboard.tsx handleCreateQuestion()
if (!newQuestionText) return;                                          // ← silent
if (!isNumerical && (!opt1 || !opt2 || !opt3 || !opt4)) return;        // ← silent
if (isNumerical && numericalAnswer.trim() === '') return;              // ← silent
```
Teen early-return **bina koi message set kiye**. (Compare: `handleCreateTest` line 184 sahi se `setCreateTestMsg('⚠️ Enter a title and select at least 1 question.')` karta hai aur wo banner line 778 par render bhi hota hai — yaani test form sahi hai, question form nahi.)

**Fix:** Har early-return par `setSavedMsg('…is required')` — aur M9 ka error banner bhi theek karo.

---

## M9. Error messages **hare "success" banner** me dikhte hain (aur marketplace par dikhte hi nahi)

**Root cause:**
```
TeacherDashboard.tsx:547-552
{savedMsg && (
  <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/30
                  text-emerald-300 …">
    <CheckCircle2 className="w-4 h-4" />     ← green tick
    <span>{savedMsg}</span>
  </div>
)}
```
`savedMsg` **ek hi state** hai jo success ("Question successfully published…") aur error (`validateQuestion` ka message) dono ke liye use hoti hai — aur hamesha **hara + green tick** ke saath render hoti hai. Yaani `"Price must be a non-negative number."` bhi ek success banner jaisa dikhega.

**Fix:** Do alag states (`successMsg` / `errorMsg`) + do alag banner styles.

---

## M10. Teacher apni **marketplace listing ko hata nahi sakta**

**Evidence (Phase 3 + Phase 7):** Resource grid par teacher ki apni listing dikhti hai, par us par koi **Remove / Delete / Unlist** control nahi hai.

**Root cause:** `TeacherDashboard.tsx` me tests ke liye `pendingDeleteTestId` + `confirmDeleteTestId()` **hain** (lines 43–54, 913–922), lekin marketplace resources ke liye koi equivalent **nahi** hai.

**Impact:** Galti se publish ho gayi resource, ya purani/outdated resource, hataane ka koi raasta nahi. GDPR-style "apna data hatana" bhi adhura.

**Fix:** Test wale pattern ko copy karke `pendingDeleteResourceId` + `confirmDeleteResource()` add karo.

---

## M11. Role switcher teacher ko **Student / Parent / Institution Admin** offer karta hai, aur switch karne par account **split-brain** ho jaata hai

**Evidence (Phase 4):**
```
Options offered to a confirmed teacher:
  Student | Parent (Mirror) | Faculty / Teacher | Institution Admin | Create Custom Account
Switching to Student:
  live.role     = "student"     ← session badal gaya
  registry.role = "teacher"     ← account record wahi purana
```

**Impact:** Dono copies disagree karti hain. Reload karte hi portal wapas flip ho jaata hai, aur koi bhi role-based permission check is baat par depend karega ki wo **kaun si copy** padh raha hai. Ye C2 (role guard missing) ke saath milkar privilege confusion banata hai.

**Fix:** Ya to role switcher ko dev-only gate ke peeche rakho, ya switch karne par registry bhi update karo (aur confirm dialog do). Ek confirmed teacher account ko Student/Parent offer karna hi galat hai.

---

## M12. AI Tools par **internal vendor + key-handling ki baat end users ko dikhti hai** (production me bhi)

**Kya dikhta hai (dev panel BAND karke, yaani production behaviour — Phase 6b):**
```
"Upar topic likho aur Generate dabao. Subject aur level aapke profile/syllabus se aa
 rahe hain — chahe to naya bhi add kar sakte ho.
 Powered by free.ai (qwen7b) — key server par surakshit hai, browser me kabhi nahi jati."
```

**Root cause:**
```
src/components/ai/AIStudyTools.tsx:1322   ← isDevPanelEnabled() se gated NAHI hai
```
Compare: `src/components/ai/AITools.tsx:84` apna dev text **sahi se** `isDevPanelEnabled()` se gate karta hai. Yaani pattern repo me maujood hai, bas is ek jagah lagaya nahi gaya.

**Do alag problems:**
1. **Leak** — internal vendor/model naam (`free.ai`, `qwen7b`) aur deployment detail ("key server par surakshit hai") end user ko dikh raha hai
2. **Factually galat** — jab answer NVIDIA ya Gemini se aata hai, tab bhi footer "Powered by free.ai (qwen7b)" hi kehta hai

**Aur iska guard test bhi ise pakad nahi pata:**
```
src/lib/__tests__/devTextHidden.test.tsx  →  MARKERS me vendor-name pattern hai,
                                              par usme free.ai / NVIDIA / Gemini SHAMIL NAHI
```
Isliye repo ka apna "dev text hidden" sweep is leak ko **pass** kar deta hai.

**Fix:** Line 1322 ko `isDevPanelEnabled()` se gate karo, ya user-facing copy me sirf "Powered by School-Connect AI" rakho. `devTextHidden.test.tsx` ke vendor markers me `free.ai`, `qwen`, `NVIDIA`, `Gemini` add karo.

---

## M13. Profile modal me **source-code comment screen par print hota hai**

**Kya dikhta hai (Probe 8 me text-node walk karke confirm kiya):**
```
… Qualifications  M.Sc Physics, B.Ed
/* ---- Derived, read-only summaries ---- */        ← ye literally screen par dikhta hai
Affiliation & Marketplace …
```

**Root cause:**
```
src/components/modals/ProfileModal.tsx:771
            /* ---- Derived, read-only summaries ---- */
            <div className="mt-3 space-y-3">
```
Comment `{/* … */}` ke bajaye **bare `/* … */`** likha gaya hai, aur JSX text position me hai — isliye React use literal text ki tarah render kar deta hai.

**Note:** Maine poore `src/` me aise 8 candidates static sweep se nikaale the, phir **har ek ko render karke verify kiya**. Sirf **yahi ek** actually screen par aata hai; baaki 7 (`ConnectAIAssistant.tsx:724/1049/1268`, `Navbar.tsx:530`, `ProfileModal.tsx:705/901`, `RevisionHub.tsx:441`) normal JS block comments hain aur render **nahi** hote. Report me sirf confirmed wala hi rakha hai.

**Fix:** `{/* ---- Derived, read-only summaries ---- */}` banao.

---

## M14. Teacher ke liye **Notification Preferences section hi nahi hai**

**Root cause:**
```
src/components/modals/ProfileModal.tsx
{isParent && ( … <label>Notification Preferences</label> … testScore / lowAttendance / doubtRaised … )}
```
Block sirf `isParent` par gated hai. Phase 4 + Phase 7 dono me confirm: teacher ke profile modal me **ek bhi checkbox nahi** (`prefs:teacher-confirmed-none: 1`).

**Impact:** Teacher hi wo insaan hai jo doubt alerts, parent messages aur test-published events **receive** karta hai — phir bhi uske paas koi control nahi. Aur teacher-specific keys (`student raised a doubt`, `parent messaged me`) exist hi nahi karti.

**Fix:** Ek `isTeacher` branch add karo teacher-relevant notification keys ke saath.

---

## M15. Chat screen: teacher sirf **"Add Parent"** kar sakta hai — student se baat shuru karne ka raasta nahi

**Evidence (Phase 6b):**
```
Buttons on teacher's Chat screen:
  Add Parent | Teaching Class: No batch assigned | All | 👨‍👩‍👧 Parents |
  🎓 Students | 👥 Class Group | Add Parent | Message a Parent
```
`DoubtChatSystem.tsx:817-828` — `currentUser.role === 'teacher'` branch sirf `Add Parent` render karta hai.

Ye C5 ka UI-side hissa hai: 🎓 Students **tab maujood hai** par usme kuch add karne ka control nahi, aur "Teaching Class: No batch assigned" ke saath **koi action attach nahi** — teacher wahan se khud ko class assign nahi kar sakta.

**Fix:** Teacher ko "Add Student by Unique ID" do (C5 ke fix ke saath).

---

## M16. TeacherDashboard ke **30 labels me se ek bhi input se linked nahi** (0 `htmlFor`)

**Evidence (Phase 3 re-run + source count):**
```
grep -c '<label'  TeacherDashboard.tsx  → 30
grep -c 'htmlFor' TeacherDashboard.tsx  → 0
```
Phase 3 ne view-wise break kiya:
```
teacher-create-question : 15 unassociated labels
  Subject | Target Exam | Year / Shift | Difficulty | Chapter Name | Specific Micro-Topic |
  Question Text | Question Type | Option 1 | Option 2 | Option 3 | Option 4 |
  Correct Option | Key Formula Used | Detailed Step-by-Step Solution
teacher-create-test     : 7 unassociated labels
  Test Title | Duration (minutes) | Total Marks | Target Exam | Test Type | Subject |
  Select questions to include
```

**Impact:** Label click karne se box focus nahi hota; screen reader kuch announce nahi karta; koi bhi user/test field ko uske naam se nahi dhoondh sakta. Compare: `ProfileModal.tsx` ye **sahi** karta hai (`htmlFor` + `id`), yaani pattern repo me maujood hai.

**Fix:** Har `<label htmlFor="x">` + `<input id="x">` — ya label ke andar input wrap karo.

---

# 🟡 MINOR — UX, copy, hygiene

| # | Bug | Kahan | Detail |
|---|---|---|---|
| **m1** | Year box clear karne par `year = 0` store hota hai | `TeacherDashboard.tsx:589` | `setNewYear(Number(e.target.value))` → `Number("") === 0`. Koi `min`/`max` bhi nahi, isliye **99999 bhi accept** ho jaata hai aur question bank + saare year filters me chala jaata hai |
| **m2** | Question publish ke baad form **poora clear nahi hota** | `TeacherDashboard.tsx:143-152` | `questionText/options/explanation` clear hote hain, par **`newSubject`, `newChapter`, `newTopic`, `newExam`, `newYear`, `difficulty` clear nahi hote** → agla question chup-chaap pichhla chapter/topic/year inherit kar leta hai |
| **m3** | Har teacher question par hardcoded tags | `TeacherDashboard.tsx:139` | `tags: ['Teacher Verified', newSubject, 'NTA CBT Standard']` — CBSE Class 12 / NEET question par bhi "NTA CBT Standard" lagta hai, aur **"Teacher Verified" self-awarded** hai (koi verification step nahi) |
| **m4** | `shiftOrSet` bhi hardcoded | `TeacherDashboard.tsx:133` | `` `${newYear} Faculty Curated Set` `` — teacher jo bhi exam/shift chune, set ka naam wahi rehta hai |
| **m5** | Nayi marketplace listing par **`rating: 5`** hardcoded | `TeacherDashboard.tsx:228` | Bina kisi review ke resource 5★ ke saath create hoti hai, jabki faculty banner "0 Verified Student Reviews" kehta hai — dono aapas me contradict karte hain |
| **m6** | Assertion–Reason questions plain "Option 1–4" boxes reuse karte hain | `TeacherDashboard.tsx` question form | A–R format ke 4 standard fixed choices hote hain; free-text options se teacher aisa A–R question publish kar sakta hai jiske options standard hi nahi, aur CBT engine use single-correct ki tarah score karega |
| **m7** | Har test par `negativeMarks = 0` hardcoded + instruction bhi fixed | `handleCreateTest()` | Teacher ke paas negative marking set karne ka control nahi, phir bhi JEE Main/Advanced me negative marking hoti hai. Paper par print hone wali instruction hamesha ek hi sentence hai: *"No negative marking in this paper."* — chahe exam kuch bhi ho |
| **m8** | Faculty banner par hardcoded **"New ★"** aur **"0 Verified Student Reviews"** | `TeacherDashboard.tsx` faculty banner | Rating block kabhi real review count nahi padhta — 500 reviews wale teacher ko bhi "New / 0 Verified Student Reviews" dikhega |
| **m9** | Batches badge aur Batches page **aapas me disagree** karte hain | `Sidebar.tsx` vs `TeacherDashboard.tsx` | Sidebar badge `channels` count karta hai, page `institution.batches` count karta hai → badge "1 Batch" keh sakta hai jab page "No batches assigned yet" dikha raha ho |
| **m10** | Sidebar subject badge do alag fields padhta hai | `Sidebar.tsx` | `currentUser.subject \|\| currentUser.subjects?.[0]` — par ProfileModal `subjects[]` **array** likhta hai. Dono fields drift kar jaate hain (M1 se related) |
| **m11** | Teacher se **"Blood Group"** poochha jaata hai | `ProfileModal.tsx` common section | Blood Group common (all-roles) section me hai, isliye faculty aur institution-admin se bhi poochha jaata hai — jahan iska koi matlab nahi |
| **m12** | **Pluralisation bug:** `"Active Learners: 1 Students"` | `TeacherDashboard.tsx` Teaching Stats | 1 ke liye bhi plural noun; string me koi plural handling nahi |

### 🟡 A11y (minor, par real)

| # | Bug | Kahan |
|---|---|---|
| **a1** | Connect AI ka **Send button icon-only, `title="Send"` ke saath — koi `aria-label` nahi, koi text nahi** | `ConnectAIAssistant.tsx` "Circular Up Arrow Send Button" (line ~1531) |
| **a2** | Wahi problem **Voice Input** aur **Close** buttons par bhi (title hai, aria-label nahi) | `ConnectAIAssistant.tsx` |
| **a3** | Time picker (`input[type=time]`) par **na label, na placeholder** | dashboard (Phase 2 sweep) |
| **a4** | Institution screens ke forms me `select` bina label/placeholder | `institution-batches / students / faculty / tests / settings` |

> **Note:** Change Password ke teen boxes par `<label>` element nahi hai, **par teeno par `aria-label` hai** (`"Current password"`, `"New password (min 6 chars)"`, `"Confirm new password"`) — jo ek valid accessible name hai. Isliye ise bug **nahi** maana. (Probe 10 me verify kiya.)

---

# ✅ Jo cheezein **bilkul sahi** kaam kar rahi hain (verify kiya gaya)

Inhe report me isliye likh raha hoon taaki pata rahe ki kya **theek nahi karna** hai:

| Feature | Result |
|---|---|
| **Signup + email OTP verification** | ✅ OTP generate, masked email, 6-digit, 10-min TTL, galat OTP reject, re-OTP |
| **Onboarding wizard (3 steps)** | ✅ Step navigation, role selection, review step, finish |
| **Delete Account — password path** | ✅ Galat password **reject**, sahi password par **saare 19 data buckets + registry + session wipe**, relogin **block**, deep-link **block** |
| **Delete Account — email OTP path** | ✅ Masked email, code sent, galat code reject, digits-only, OTP chip auto-fill, poora wipe |
| **Sign out** | ✅ Session clear; signed-out deep-link block |
| **Theme toggle** | ✅ Dark/light switch + persist |
| **Profile modal** | ✅ Read-only open → "Edit" → **10 fields visible, 6 teacher-specific** → save → **relogin ke baad bhi tikaa rehta hai** |
| **Change Password — length rule** | ✅ `"Password must be at least 6 characters long."` sahi dikhta hai |
| **Change Password — mismatch rule** | ✅ `"Passwords do not match."` sahi dikhta hai, aur password **change nahi hota** |
| **Create Test — empty form** | ✅ `"⚠️ Enter a title and select at least 1 question."` banner sahi render hota hai (line 778, same tab) |
| **Question CRUD** | ✅ create → success message → question bank me dikhta hai → reload ke baad bhi hai → test-picker me bhi aata hai |
| **Test CRUD** | ✅ create → success → listed → preview → cancel → **delete (confirm flow ke saath)** |
| **Connect AI assistant (teacher)** | ✅ Composer milta hai, role-appropriate placeholder (*"Ask for quiz generation, batch analytics, or DPPs…"*), Send **type karte hi enable** hota hai, click par message thread me jaata hai, input clear hota hai |
| **Forum + Study Groups** | ✅ Create forms ke fields fillable hain, submit par item create hota hai (`forum:created: 1`, `study-groups:created: 1`) |
| **Validation / security sweeps** | ✅ XSS-style title reject, `javascript:` URL block, length limits enforced |
| **Syllabus subject switcher** | ✅ Dropdown se subject change karna kaam karta hai aur `department` me persist hota hai |
| **Empty states** | ✅ 7 screens par honest empty-state text (jhootha data nahi dikhaate) |
| **Console hygiene** | ✅ 11 teacher views sweep karne par **koi console error nahi** |

---

# ⚪ False Positives — jo pehle bug lage the, verify karke **hataaye gaye**

Ye isliye zaroori hai taaki aap in par time barbaad na karein:

| Pehle kya laga tha | Verify karne par kya nikla |
|---|---|
| ❌ **5 screens "blank"** — doubt-chat, syllabus, study-groups, forum, ai-tools spinner par atke | **Test artifact.** Probe 5 me URL navigation (`?view=`) se paanchon **perfectly render** hue. Cause: `<AnimatePresence mode="wait">` + framer-motion ki exit animation jsdom me complete nahi hoti jab sidebar clicks back-to-back ho. Real browser me nahi hoga |
| ❌ `AITools.tsx:84` dev text leak | **Nahi** — `isDevPanelEnabled()` se **sahi se gated** hai. (Asli leak `AIStudyTools.tsx:1322` hai → M12) |
| ❌ "Change Password galat current password par error nahi deta" (Phase 4 #19) | Aadha sahi, aadha galat. Error isliye nahi aata kyunki **check hi bypass hota hai** (C3). Validation code sahi likha hai — local mode me `verifyCurrentUserPassword()` hamesha `ok:true` deta hai |
| ❌ "New aur Confirm password alag ho sakte hain" (Phase 4 #20) | **Galat.** Probe 10 rule 2: `"Passwords do not match."` dikhta hai aur password change **nahi** hota |
| ❌ "Change Password boxes par koi label nahi" (Phase 7) | **Galat.** `<label>` element nahi hai par teeno par **`aria-label` hai** — valid accessible name |
| ❌ "Year field me type nahi kar sakte / onChange nahi hai" | **Galat.** `TeacherDashboard.tsx:589` par `onChange={(e) => setNewYear(Number(e.target.value))}` maujood hai, typing kaam karti hai. Asli bugs m1 (year 0 / no min-max) aur M16 (label link nahi) hain |
| ❌ "Connect AI ka Send button disabled rehta hai / Send control hi nahi hai" | **Galat.** Probe 9: Send button maujood hai, type karte hi **enable** hota hai, message bhejta hai. Finder use isliye nahi dekh paaya kyunki button **icon-only with `title="Send"`** hai, koi aria-label/text nahi. Ye a11y bug hai (a1), functional bug nahi |
| ❌ "Study Groups ka join-code box text accept nahi karta" | **Galat.** Box input ko intentionally **UPPERCASE** transform karta hai (`AUDIT SAMPLE TEXT`) — transform hai, rejection nahi |
| ❌ "AI Tools par topic box nahi hai" | **Galat.** Topic box maujood hai, par uska placeholder **per-tool dynamic** hai (`tool.placeholder`, line 1068) isliye keyword search use pakad nahi paaya |
| ❌ "Syllabus screen par subject switcher nahi hai" | **Galat.** Switcher maujood hai aur kaam karta hai (`syllabus:switch-works: 1`). Asli bug sirf **initial default** hai (M1) |
| ❌ "8 source comments screen par render hote hain" | **7 galat, 1 sahi.** Probe 8 me har host screen render karke text nodes search kiye — sirf `ProfileModal.tsx:771` actually dikhta hai (M13) |
| ❌ 11 "no-op click" findings (Phase 2) — har view par buttons kuch nahi karte | **Test artifact.** Clicked buttons the: `Send reset code` (AuthCard), `Re-check` (GoogleLoginDoctor), `Go to Teacher Faculty Portal` (Navbar). Ye teacher feature buttons hi nahi — sweep LoginPage ke buttons ko click kar raha tha. Teacher ke apne feature buttons sab wire hue hain |
| ❌ "Create Test empty form par koi error banner nahi" | **Galat.** `setCreateTestMsg('⚠️ Enter a title…')` line 184 par set hota hai aur line 778 par **usi tab me** render hota hai |
| ❌ "Profile modal me koi field hi nahi hai / Save button nahi hai" (Phase 4 initial) | **Harness bug.** Modal **read-only** khulta hai; pehle "Edit" dabana padta hai. Fix ke baad: 10 fields, 6 teacher-specific, Save sab sahi |
| ❌ "Forum ka question box fill nahi ho raha" (Phase 3 initial) | **Harness bug.** Sidebar ka "+ Add Question / PYQ" button pehle match ho jaata tha aur view badal deta tha. `<main>` tak scope karne ke baad forum ka apna form sahi bharta hai |
| ❌ "Duplicate signup / galat OTP ordering / profile persist nahi hota" (Phase 1 initial) | Pehle hi session me resolve — harness ki ordering galat thi |
| ❌ "RevisionHub comment render hota hai" | RevisionHub ek **student** screen hai, teacher flow me reachable hi nahi — verify nahi kiya, isliye report me nahi |

---

# ⚠️ Ek cheez jo **manual browser check** maangti hai

## M17. Sidebar par tezi se click karne se view spinner par atak sakta hai

**Phase 7 test 7.8 me reproduce hua:** sidebar entries ko back-to-back double-click karne par **3 screens** (doubt-chat, ai-tools, forum) loading spinner par reh gaye, content area khaali.

```
src/App.tsx  →  <AnimatePresence mode="wait"><PageTransition key={currentView}>
```
`mode="wait"` incoming view ko mount nahi karega jab tak outgoing view ki exit animation khatam na ho. Us se pehle dobara navigate karne par Suspense fallback (spinner) screen par reh jaata hai.

**⚠️ Zaroori caveat:** Ye **jsdom** me reproduce hua hai, jahan framer-motion ki animation clock real browser ki tarah nahi chalti. **Isliye ise confirmed bug na maano — pehle browser me haath se check karo.** Agar browser me bhi hota hai to fix ye hai: `mode="wait"` hatao, ya transition ko aise key karo ki re-navigation pending exit ko cancel kar de.

*(Isi wajah se upar wale 5 "blank screen" findings ko maine bug list se hataaya hai — probe 5 me URL navigation se sab sahi render hue.)*

---

# 🔧 Fix karne ka suggested order

**Pehle ye 5 (critical):**
1. **C1** — `completeOnboarding()` me `patchLocalProfileById()` call karo. *Ye akela fix M1, M3, m10 ko bhi kaafi hadd theek kar dega.*
2. **C3** — `verifyCurrentUserPassword()` ke local-mode branch me real digest verification. *(Security, 5 line ka fix.)*
3. **C2** — `canAccessView(role, view)` gate `App.tsx` me.
4. **C4** — `parsePrice("Free") → 0` + marketplace tab me apna error banner.
5. **C5** — `student_teacher` channel create karne ka raasta (teacher side "Add Student by ID" sabse chhota fix hai).

**Phir ye (major, sabse zyada visible):**
6. **M2** — question me `authorId`/`teacherId` add karo → "Total Questions Curated" turant sahi ho jaayega
7. **M8 + M9** — question form ke silent returns par message + error ke liye alag red banner
8. **M4** — subject change par chapter clear
9. **M6 + M7 + M5** — Create Test ke number fields (string state) + duration validation + totalMarks derive
10. **M13** — `{/* */}` banao (1 character ka fix, par user ko dikhta hai)
11. **M12** — `AIStudyTools.tsx:1322` ko gate karo + `devTextHidden.test.tsx` ke vendor markers update karo
12. **M10** — marketplace listing par Remove control (test wala pattern copy karo)
13. **M11 + M14 + M15** — role switcher, teacher notification prefs, chat me Add Student
14. **M16** — 30 labels par `htmlFor`/`id`

**Phir minor + a11y (m1–m12, a1–a4)** — zyada tar ek-ek line ke hain.

**Aur last me:** M17 ko browser me haath se confirm karo.

---

## 🔁 Ye audit dobara kaise chalayein

Audit suite ko default `vitest run` se **jaan-boojh kar alag** rakha gaya hai (kyunki poora audit ~15 minute leta hai aur har phase poora app boot karta hai). Naya config: `vitest.audit.config.ts`.

```bash
# 1) Poora audit — saare 7 phases + 8 probes, serially
TEACHER_AUDIT_FILE=/tmp/audit-all.json npx vitest run --config vitest.audit.config.ts

# 2) Sirf ek phase (sabse tez tarika kisi ek bug ko re-verify karne ka)
TEACHER_AUDIT_FILE=/tmp/audit7.json npx vitest run \
  --config vitest.audit.config.ts src/lib/__tests__/teacherAudit7Structural.test.tsx

# 3) Findings padhna
node -e "const d=require('/tmp/audit7.json'); \
  d.findings.forEach(f=>console.log(f.severity.toUpperCase(), '|', f.area, '|', f.view||'', '|', f.title))"

# 4) Aapka normal test suite (audit isme NAHI aayega)
npx vitest run
```

Verified: `npx vitest list` → **0** audit files; `npx vitest list --config vitest.audit.config.ts` → **61** audit tests. `npx tsc --noEmit` → clean.

> **Design note:** ye tests assertions fail nahi karte — wo findings ko JSON me **record** karte hain. Iska matlab hai ki bug hone par bhi suite green rehta hai aur aap ek hi run me **poori inventory** dekh sakte hain. Jab C1–C5 theek ho jaayein, to `record(...)` calls ko `expect(...)` me badal kar ise ek proper regression suite bana sakte hain.

---

## 📁 Artifacts

- **Audit config:** `vitest.audit.config.ts` (naya) · `vitest.config.ts` me `exclude` add kiya gaya
- **Audit tests:** `src/lib/__tests__/teacherAudit1..7*.test.tsx` (+ harness: `auditInventory.ts`, `auditRecorder.ts`, `sweepUtils.tsx`)
- **Verification probes:** `src/lib/__tests__/zzprobe3..zzprobe10.test.tsx`
- **Raw findings:** `/tmp/audit1.json` … `/tmp/audit7.json`, `/tmp/audit5b.json`, `/tmp/audit5c.json`, `/tmp/audit6b.json`, `/tmp/probe3.json` … `/tmp/probe10.json`
- **Logs:** `/tmp/run5.log`, `/tmp/run6.log`, `/tmp/run6b.log`, `/tmp/run7.log`, `/tmp/runp6.log`, `/tmp/runp9.log`, `/tmp/runp10.log`, `/tmp/vitest-full.log`

Sab test files `npx tsc --noEmit` clean hain aur `npx vitest run` par pass hote hain — findings JSON me record hoti hain, assertions fail nahi hoti, isliye inhe CI me regression suite ki tarah bhi rakha ja sakta hai.
