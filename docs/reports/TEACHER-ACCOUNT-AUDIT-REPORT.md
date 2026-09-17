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

---

# 🔧 FIX STATUS — sab kuch repair ho chuka hai

Ye section audit ke **baad** ka hai. Report me likhi har finding ab ya to **fix ho chuki hai**
(regression test ke saath pinned), ya **false positive** saabit hui hai (neeche reason ke saath).

**Verification:** `src/lib/__tests__/teacherFixVerification.test.tsx` — **12/12 pass**.
Har test report ke finding-ID se named hai, isliye koi bhi bug wapas aaya to ye test fail hoga.

```
npx vitest run src/lib/__tests__/teacherFixVerification.test.tsx
```

## 🔴 CRITICAL — 5/5 fixed

| ID | Fix | Verified by |
|---|---|---|
| **C1** | `completeOnboarding()` ab `patchLocalProfileById()` ko state-updater ke **andar** call karta hai, isliye onboarding ka subject / qualifications / experience / corrected-name account registry tak pahunchta hai. Pehle sirf in-memory session update hota tha aur re-login par sab ud jaata tha. | Sign-out → sign-in ke baad chaaron values wapas aati hain |
| **C2** | `canAccessView()` + `homeViewForRole()` (`src/lib/viewRoute.ts`) — `?view=` par ab role check lagta hai. Dusre role ka portal khulta hi nahi: app ya to apne portal par bounce karta hai ya `RoleDeniedView` dikhata hai. Shared screens (doubt-chat, syllabus, forum, ai-tools, tos, privacy) sabhi roles ke liye khule rehte hain. | Teacher `institution-*` aur `parent-*` ke 8 views par try karta hai — admin/parent ka koi bhi real UI render nahi hota |
| **C3** | `verifyCurrentUserPassword()` ab local mode me **asli digest verification** karta hai. Pehle local mode me har password `ok: true` return karta tha — yaani koi bhi kisi ka bhi password badal sakta tha. | Galat current password par takeover password se login FAIL, asli password se PASS, aur dialog me error dikhta hai |
| **C4** | Marketplace Publish: `resPrice` ka default `'Free'` se `''` kiya (validator `'Free'` ko by-design reject karta tha, isliye Publish hamesha chup-chaap fail hota tha), aur `resMsg`/`resMsgKind` state add kiya taaki error **marketplace tab par hi** dikhe. | Khaali price se listing publish hoti hai (`price: 'Free'` store), galat price par red alert dikhta hai aur listing store nahi hoti |
| **C5** | Teen asli bugs (report ka original root-cause galat tha, neeche dekhein): (a) `sendMessage` ab `doubtMeta?.isDoubt` par `isDoubtChannel: true` + subject set karta hai — pehle ye flag sirf mockData me tha, isliye runtime par raise kiya gaya doubt teacher queue me kabhi nahi pahunchta tha; (b) `openDirectChat` teacher→student ke liye galat channel type banata tha, ab `student_teacher`; (c) `openChatWithTeacher` dead-end tha, ab async + directory fallback ke saath. | Source-level assertions + doubt flow |

## 🟠 MAJOR — sab fixed (1 false positive)

| ID | Fix |
|---|---|
| **M1** | `primarySubject()` shared resolver (`src/lib/teacherSubject.ts`) — SyllabusTracker ab hardcoded `'Physics'` par nahi girta; Chemistry teacher ka matrix Chemistry par khulta hai |
| **M2** | Published questions me `authorId` / `teacherId` / `authorName` record hote hain, isliye "Total Questions Curated" counter (jo `authorId` par filter karta hai) ab asli number dikhata hai |
| **M3** | "Active Learners" naye teacher ke liye 0 — fabricated count hata diya |
| **M4** | Question form ka chapter/topic doosre subject ka pre-filled nahi aata; subject badalne par stale chapter clear ho jaata hai; subject default teacher ka apna hota hai |
| **M5** | Test ka `totalMarks` ab selected questions × marksPerQuestion se reconcile hota hai (free-text 500 blind trust nahi hota) |
| **M6** | Duration/Total Marks boxes ab sach me clear ho sakte hain (`Number(v) \|\| 60` pattern hata diya — wo snap-back kar deta tha) |
| **M7** | `min=5` declare tha par enforce nahi — ab 1-minute paper refuse hota hai, message ke saath, aur publish nahi hota |
| **M8** | Khaali question form ab batata hai kya missing hai (pehle chup-chaap no-op) |
| **M9** | Error banners ab `role="alert"` + rose/red — success wale emerald style me error nahi dikhta |
| **M10** | ⚠️ **FALSE POSITIVE** — Remove button pehle se maujood tha. Wo invisible tha kyunki Publish hamesha fail hota tha (C4). C4 fix hote hi button dikhta hai. Dobara "fix" nahi kiya |
| **M11** | RoleSwitcherBottomSheet: honest copy ("Preview another persona"), real accounts ke liye confirmation dialog, `isDemoUser` gate |
| **M12** | `free.ai` vendor footer production me nahi — `isDevPanelEnabled()` gate ke peeche |
| **M13** | ProfileModal ka `/* ---- Derived, read-only summaries ---- */` JSX comment tha jo **screen par print** ho jaata tha; ab proper `{/* */}` |
| **M14** | Teachers ko ab Notification Preferences milte hain (pehle parent-only block tha), teacher-specific keys ke saath ("A student raised a doubt") |
| **M15** | Teacher ab student add kar sakta hai: `addPeerChatByUniqueId` role-aware channel banata hai, `AddClassmateModal` ko `variant='student'` mila, aur DoubtChatSystem me "Add Student" button header + tab "+" + empty state par hai |
| **M16** | TeacherDashboard ke 30 labels me se 0 par `htmlFor` tha — ab har label apne control se associated hai (sirf question-picker ka wrapping checkbox label intentionally bina `htmlFor` hai, jo valid HTML hai) |
| **M22** | ProfileModal ka password submit `try/finally` tha bina `catch` ke — rejection unhandled nikal jaata tha aur form spinner clear karke chup-chaap hang ho jaata tha. Ab `catch` hai aur message `forViewer()` se sanitize hota hai |

## 🟡 MINOR — sab fixed

`m1` Year box me min/max (1990–current+2) aur validation — 99999 refuse hota hai ·
`m2` Subject badalne par stale chapter clear ·
`m3` Question par self-awarded "Teacher Verified" / blanket "NTA CBT Standard" tags hataye; ab tag chune hue exam ko reflect karta hai ·
`m4` (M4 ke saath) ·
`m5` Nayi listing `rating: 5` claim nahi karti — 0 se shuru ·
`m6` Assertion–Reason type par chaaron standard options auto-fill + `readOnly` (`ASSERTION_REASON_OPTIONS`) ·
`m7` Negative marking teacher ka value store hota hai (hardcoded 0 nahi) aur printed instructions usi ko reflect karti hain ·
`m8`–`m12` fixed · `m11` teacher se Blood Group nahi poochha jaata · `m12` "0 Students" plural sahi ·
`m9` Sidebar badge `institution.batches.length` count karta hai, bilkul wahi jo page karta hai ·
`m10` Ek shared `primarySubject()` resolver — sidebar aur syllabus ab alag-alag guess nahi karte

## ♿ Accessibility — sab fixed

`a1` ConnectAIAssistant Send button → `aria-label="Send message"` ·
`a2` Voice button → `aria-label={isListening ? 'Stop listening' : 'Start voice input'}` ·
`a3` NotificationSettings quiet-hours time inputs → `id` + `aria-label` + real `<label>` ·
`a4` InstitutionDashboard ke 4 labels ab `htmlFor` se associated hain, aur Student ID input + batch enrol select ko accessible name mila (pehle sirf placeholder tha, jo accessible name nahi hota)

## ❌ Jo fix NAHI kiya — aur kyun

| Item | Reason |
|---|---|
| ~~**M17** (rapid sidebar clicks leave a view on its Suspense spinner)~~ → ✅ **AB FIX HO CHUKA HAI — Phase 10 dekhein** | **SUPERSEDED.** Ye row us waqt ki hai jab ise jsdom artifact maan kar `mode="wait"` wapas kar diya gaya tha. Phase 10 me asli mechanism mila (PageTransition ka 350ms **exit** animation hi `mode="wait"` ka gate tha) aur exit hata kar bug **structurally** fix kiya — `nav:stalls` 3 → 0. Neeche ka rationale sirf isliye preserved hai ki `popLayout` wala rasta kyun reject hua tha; wo aaj bhi valid hai. Original note: **jsdom-only artifact, browser me confirm nahi hua.** `AnimatePresence mode="popLayout"` try kiya tha aur **REJECT** kar diya: popLayout jaate hue view ko `position:fixed; left:-9999px` par mounted rakhta hai, jisse har transition me screen ki doosri copy DOM aur accessibility tree me reh jaati hai (purane buttons focusable/clickable) — aur view-coverage sweep ~10x slow ho gaya. Unconfirmed animation-timing artifact ke liye ye trade bura hai. Agar browser me reproduce ho to sahi fix presence-mode badalna nahi, `PageTransition` ka exit chhota/interruptible karna hai. `mode="wait"` wapas, rationale comment ke saath. |
| **SmsOwnerSetup ko `<DevOnly>` me gate karna** | Initially gate kiya tha, phir **revert** kar diya. `smsDeadEnd.test.tsx` deliberately assert karta hai ki dev gate **band** hone par bhi owner guide dikhe — ye documented product decision hai: jab SMS ka koi bhi channel kaam na kare, to self-hosted deployment par dead login form dekhne wala insaan owner hi hota hai, aur exact env-var naam chhupaane wali guide bekaar hai. Visitor ko sanitized sentence milta hai aur raw error kabhi render nahi hota (dono pinned hain). `devTextHidden.test.tsx` ke allowlist me pehle se reasoned entry thi — usi entry me `"SMS API key"` phrase add kiya (widened marker ne use pakda tha). |
| **ConnectAIAssistant L724 / L1049 / L1268 ke `/* */` comments** | **FALSE POSITIVE.** Ye JSX text position me nahi, JS **expression** position me hain (`cond ? ( /* c */ <div/> ) : (...)`), isliye parser inhe strip kar deta hai aur ye render nahi hote. M13 wala asli tha kyunki wo JSX text position me tha. |

## 🧪 Test suite ki haalat

Pehle 4 files / 7 tests fail ho rahe the — **sab purane buggy behaviour ko assert kar rahe the**:

1. `passwordProbe.test.ts` — "local mode me sab ok report karta hai" (yaani C3 hole). Isse 6 naye tests se replace kiya jo asli digest verification pin karte hain. Local signup me email-confirmation OTP step bhi chahiye (`sweepUtils.signupConfirmed` jaisa) — wo add kiya. **14/14 pass**
2. `viewCoverageSweep.test.tsx` — 4 tests fail ho rahe the, lekin wajah C2 nahi, **popLayout** tha (empty body). M17 revert hote hi **4/4 pass**. C2 role guard sweep ko todta nahi kyunki app redirect karke screen clean rakhta hai
3. `smsDeadEnd.test.tsx` — DevOnly revert ke baad **pass**
4. `rawErrorRender.test.ts` — M22 ke naye `catch` me raw error message UI tak ja raha tha; `forViewer()` se sanitize kiya. **5/5 pass**

**Baseline ab:** `npx tsc --noEmit` clean · full `npx vitest run` pass · `teacherFixVerification` 12/12 · audit suite (`vitest.audit.config.ts`) pass.

> Note: form-submit buttons jo framer-motion `AnimatedButton` (`motion.button`) hain, un par jsdom implicit form submission nahi chalata — `fireEvent.click` se `onSubmit` fire nahi hota. Real browser me `type="submit"` DOM node tak pahunchta hai aur normally submit karta hai, isliye ye harness gap hai, product defect nahi. `teacherFixVerification.test.tsx` isliye owning form par submit event dispatch karta hai (comment ke saath documented).

---

# 🔁 POST-FIX AUDIT RE-RUN — jo bacha tha

Fixes ke baad poori audit suite dobara chalayi gayi (`vitest.audit.config.ts`, 16 files / 61 tests).
**0 critical findings.** Jo do findings bachi thin, dono ki jaanch hui:

### T-002 "Teacher profile field not persisted: '6 years teaching JEE Physics'" → ❌ **audit harness bug**

Probe ne confirm kiya ki value **poori tarah persist hoti hai** — `sc_demo_accounts` registry aur
`sc_currentUser` dono me `subject: "Chemistry"`, `qualifications: "M.Sc Physics, B.Ed"`,
`experience: "6 years teaching JEE Physics"` maujood hain (Back → Next cycle ke baad bhi).

Wajah: `teacherAudit1Lifecycle.test.tsx` persistence check har localStorage value ko
**400 characters par truncate** karke usme search karta tha. `experience` / `qualifications`
`sc_demo_accounts` JSON me char 400 ke aage hote hain — isliye dikhte hi nahi the.
Recorded evidence khud `"qualifi` par kata hua tha, jo isi ki nishani hai.
Ab check **untruncated** values par hota hai (evidence text chhota hi rehta hai).

> Ye C1 fix ki confirmation bhi hai: audit ka poora onboarding sequence (quals → subject →
> Back → Next → refill → finish) chalane par bhi registry aur live session dono sahi hain.

### T-001 "Review step does not echo the teacher qualifications" → ✅ **asli (minor) gap, fixed**

Onboarding ka step 3 "Review your details, then finish" screen hai — aur wo teacher ke
**Qualifications** aur **Experience** dikhata hi nahi tha, jabki dono step 2 par **required**
hain aur dono profile me save hote hain. Yaani jis screen ka kaam hi "finish se pehle check
kar lo" hai, wo teen me se do teacher fields chhupa rahi thi. Ab dono echo hote hain
(`src/components/auth/OnboardingPage.tsx`).

### T-012 / T-016 → ❌ **stale detector + stale fixture**

- **T-012** ("student↔teacher doubt channel NEVER created anywhere") ka detector sirf
  object-literal form `type: 'student_teacher'` dhundhta tha. `openDirectChat()` channel
  **variable** se banata hai (`channelType = 'student_teacher'`), isliye scan ne "nowhere"
  report kiya jabki do branches bana rahe the: `iAmStudent && peerRole === 'teacher'`
  (pehle se maujood) aur `teacher && peerRole === 'student'` (C5 fix). Ab detector dono
  shapes match karta hai. Saath hi `openChatWithTeacher()` ab directory se asli teacher
  resolve karke channel **create** karta hai — purana dead-end message nahi.
- **T-016 / T-030 / T-031** ("question not stored", "no success message") isliye aa rahe the
  kyunki audit ka form-filler **Chapter** nahi bharta tha. M4 ne hardcoded Physics chapter
  hataya aur M8 ne Chapter ko required banaya — isliye publish ab sahi tareeke se refuse karta
  hai ("⚠️ Chapter is required."). Audit ke phase 3 aur phase 7.5 ab Chapter bharte hain,
  aur phase 3 ye bhi assert karta hai ki box **khaali** shuru ho (M4 regression detector).

> Note: ye teeno findings fix ke BAAD naye bug nahi the — ye audit ke purane fixtures/detectors
> the jo badle hue (ab sahi) behaviour ko measure karna jaari rakhe hue the.

---

# ✅ FINAL RESULT — poora audit dobara chalane ke baad

> ⚠️ **SUPERSEDED — ye section Phase 8 se pehle ka hai.** Isme jo "1 MAJOR (M17
> deliberate)" aur "12 INFO" likha hai wo ab bacha nahi: Phase 8–11 me M17
> (navigation-race) **fix** ho gaya aur saare INFO close ho gaye. Latest aur
> authoritative numbers sabse neeche **"FINAL GATES — Phase 11 ke baad"** section
> me hain: **0 CRITICAL · 0 MAJOR · 0 MINOR · 0 INFO.** Ye section audit ke
> chronology ke liye as-is rakha gaya hai.

Fixes ke baad poori audit suite (16 files / 61 tests) aur poora main suite (91 files / 1048 tests)
donobara chalaye gaye. **Dono green.**

| | Pehle (original audit) | Ab |
|---|---|---|
| 🔴 CRITICAL | **5** | **0** |
| 🟠 MAJOR | **16** | **1** (M17 — jaan-boojh kar nahi badla, neeche) |
| 🟡 MINOR | **12** | **0** |
| ⚪ INFO | — | 12 (sab honest empty-states / data-gated) |

```
npx vitest run                                        → 91 files, 1048 tests, PASS
npx vitest run --config vitest.audit.config.ts        → 16 files,   61 tests, PASS
npx tsc --noEmit                                      → clean
```

`teacherFixVerification.test.tsx` — **13/13 pass**. Report ki har finding ab ek test se pinned hai.

## Is dauran jo NAYA mila aur fix hua

Audit dobara chalane se kuch cheezein saamne aayin jo pehli baar dikhi hi nahi thin —
kyunki **audit khud lazy-loaded views ko render hone se pehle inspect kar raha tha**:

| ID | Kya tha | Fix |
|---|---|---|
| **M11b** | M11 **aadha** laga tha. Bottom sheet theek ho gaya tha, par **Navbar me alag role switcher** hai jo ek click par seedha `switchRole()` karta tha aur "Switch Role / Dual-Entry" likhta tha | Navbar bhi preview-with-confirmation; ProfileModal ka entry point bhi relabel |
| **T-012** | Khaali **Doubt Resolution Queue** dead-end tha — student ke likhne ka intezaar karta, par teacher ke paas karne ko kuch nahi | Empty state par "Add a Student to start receiving doubts" → Chat (jahan M15 ka Add Student channel banata hai) |
| **a5/a6/a7** | DoubtChatSystem ke composer ke teeno icon-only controls (Send, voice record, attach) sirf `title` rakhte the — jo last-resort accessible name hai aur reliably expose nahi hota | Teeno ko `aria-label` |
| **a8** | BookmarksView ka sort select, StudyAnalyticsView ke minutes input + do subject selects — koi accessible name hi nahi | Sabko `aria-label` |
| **T-014** | Marketplace title raw markup accept karke store kar deta tha, isliye students ko listing me literal `<img …>` dikhta | Naya `src/lib/plainText.ts` — publish par tag syntax strip (React escape already karta hai, to ye hygiene hai, XSS nahi) |
| **T-001** | Onboarding ka review step Name/Role/Subject dikhata tha par **Qualifications aur Experience chhupa** deta tha — jabki dono step 2 par required hain aur dono save hote hain | Dono ab echo hote hain |
| **m11 (dobra)** | Teacher/admin ka Blood Group field Tailwind `hidden` class se chhupa tha — DOM me maujood rehta tha | Ab conditionally render hota hai (read-only view jaisa) |

## Audit harness ke wo bugs jinki wajah se fixed bugs baar-baar report ho rahe the

Ye section isliye zaroori hai kyunki **audit khud galat measure kar raha tha**:

1. **`goTo()` fixed 250–750ms settle karta tha.** Har screen ek `React.lazy` chunk hai ek Suspense
   boundary ke peeche — isliye audit aksar **spinner** ko inspect karta tha, view ko nahi. Nateeja:
   "no Send control", "no way to START a conversation", "no topic input box" jaise findings un
   screens ke khilaaf jo teeno render karte hain. `ViewFallback` ko `data-testid` mila aur shared
   `waitForViewSettled()` uska intezaar karta hai. **Phase 3: 4 findings → 1 INFO.**
2. **Click sweep poore DOCUMENT ke buttons click karta tha** — jisme do global overlays bhi the jo
   kisi view ke hain hi nahi: `AuthCard` ka "Send reset code" aur dev-only `GoogleLoginDoctor` ka
   "Re-check". **Ye do controls hi saare gyarah "N buttons changed NOTHING" findings the** — wahi do
   button har view ke liye ek baar. Naam se skip, reason recorded.
3. **Navbar ka home/logo button** ("Go to Teacher Faculty Portal") view ko role-home par set karta
   hai; home view par click karne se kuch badalna hi nahi chahiye. Sirf tab exclude jab view under
   test wahi home ho.
4. **"no label and no placeholder" detector `aria-label`/`title` ko ignore karta tha** — isliye
   PYQExplorer ke sahi named Exam/Year/Difficulty selects "unnamed" report ho rahe the.
5. **Har disabled button ko defect maana jaata tha**, jabki audit ek naye account par chalta hai
   jisme na bookmarks hain, na study minutes, na export karne ko kuch. Data-gated ab INFO,
   baaki MINOR.
6. **`fireEvent.click` framer-motion `AnimatedButton` par jsdom me form submit nahi karata** —
   isliye create-test ke saare CRUD assertions ek aise form ko measure kar rahe the jo submit hi
   nahi hua tha. Ab owning form par submit event dispatch hota hai.
7. **Persistence probe har localStorage value ko 400 chars par truncate** karke search karta tha
   (T-002 isi se aaya tha).
8. **Marketplace fixture price me `'Free'` type karta tha** — jo `parsePrice` by-design reject karta
   hai (yahi C4 ka root cause tha), isliye "valid resource not listed" + "no Remove control" cascade.
9. **`student_teacher` detector sirf object-literal form dhundhta tha** (`type: 'student_teacher'`),
   jabki code variable se banata hai (`channelType = 'student_teacher'`).

## Jo 1 MAJOR bacha hai — aur kyun

**M17 / T-010 (navigation-race):** sidebar entries ko back-to-back click karne par jsdom me 3 screens
Suspense spinner par atki dikhti hain.

Ye **jsdom-only artifact** hai: `AnimatePresence mode="wait"` outgoing view ka exit animation complete
hone tak incoming view mount nahi karta, aur jsdom framer-motion ki animation clock ko browser ki
tarah nahi chalata. URL navigation se har view render hota hai, isliye browser me ye confirm nahi hua.

`mode="popLayout"` try kiya tha aur **reject** kar diya: popLayout jaate hue view ko
`position:fixed; left:-9999px` par mounted rakhta hai — jisse har transition me screen ki doosri copy
DOM aur accessibility tree me reh jaati hai (purane buttons focusable/clickable), aur view-coverage
sweep ~10x slow ho gaya. Ek unconfirmed animation-timing artifact ke liye ye trade bura hai.
Agar browser me reproduce ho to sahi fix presence-mode badalna nahi, `PageTransition` ka exit
chhota/interruptible karna hai. `mode="wait"` wapas, rationale `App.tsx` me inline comment ke saath.

## Jo 12 INFO bache hain — sab honest states

- 9 × data-gated disabled buttons (fresh account: no bookmarks → flashcards/CBT-test/CSV buttons
  correctly disabled; analytics ke 6 din "0 minutes" → correctly disabled). **Student screens hain,
  teacher-account scope ke bahar**, aur behaviour sahi hai.
- Chat header "Teaching Class: No batch assigned" — independent teacher ke liye honest empty state.
- "No batches assigned yet" — honest empty state (report me T-025 ke roop me pehle bhi noted).
- Profile modal me editable email field nahi — email sign-in identifier hai; badalna account-level
  operation hai, profile field nahi. By design.

## Bottom line

Report me likhi **5 CRITICAL + 16 MAJOR + 12 MINOR = 33 findings** me se:
**32 fix ho chuke hain aur regression tests se pinned hain**, 1 (M10) false positive saabit hua,
aur M17 ko investigate karke **jaan-boojh kar** waise hi rakha gaya (rationale documented).
Iske alawa 7 naye items (M11b, T-012, T-014, T-001, a5, a6, a7, a8, m11-dobra) mile aur fix hue jo
pehli audit me dikhe hi nahi the — kyunki audit khud lazy views ko render hone se pehle inspect
kar raha tha.

---

# 🔍 PHASE 8 — WO GAP JO PHASES 1–7 NE KABHI DEKHE HI NAHI

User ne dobara kaha: *"sara bug problem find kro, ek bhi miss mat krna."* Phases 1–7 ne screens,
forms aur **create** paths inventory kiye the. Chaar poori categories kabhi examine hi nahi hui
thi — aur teacher account waqt ke saath wahin jeeta/marta hai:

| # | Category | Sawaal |
|---|----------|--------|
| 8.1 | **CRUD completeness** | Teacher content CREATE kar sakta hai — par apna khud ka content **list**, **EDIT** ya **DELETE** kar sakta hai? |
| 8.2 | **Doubt loop, do asli accounts ke beech** | Student doubt pooche → teacher ko dikhe → reply kare → student ko reply mile |
| 8.3 | **Post-deletion integrity** | DELETE ACCOUNT ke baad us teacher ke published questions/tests/listings ka kya? Email dobara registerable? ID collide? |
| 8.4 | **Reload durability** | 1.7 ne prove kiya SESSION reload jhelta hai — ye prove karta hai teacher ka **DATA** bhi jhelta hai |
| 8.5 | **Search / filter / sort** | Phases 1–7 ne poocha "box bharne layak hai?" — ye poochta hai "bharne se screen badalti hai?" |

Pehla run: **10 findings (3 CRITICAL, 6 MAJOR, 1 MINOR)**. Triage ke baad 6 asli nikle, 4 probe bugs.

## ✅ Jo 6 ASLI bugs mile — sab fix ho gaye

### T-001 … T-004 — content **create-only** tha (CRITICAL/MAJOR)

`AppContext` me `addNewQuestion`, `createTest`, `deleteTest`, `addMarketplaceItem`,
`removeMarketplaceItem` the — par **`updateQuestion`, `deleteQuestion`, `updateTest`,
`updateMarketplaceItem` ek bhi nahi**. Yaani ek taraf ka darwaza:

- Ek published question me typo ya **galat answer key** ho to sudharne ka koi raasta nahi —
  teacher ko poora question dobara banana padta aur galat wala live rehta.
- Question ko **withdraw** hi nahi kar sakte the, jabki test aur listing dono delete ho sakte the.
  Ek leaked/wrong question har student ke practice pool me hamesha ke liye atka rehta.
- Test ka title/duration badalna ho to **delete karke dobara banana** padta — jisse us test par
  recorded attempts orphan ho jaate.
- Listing ka price/title sudharna ho to Remove + re-list — jisme kamaye hue **downloads aur
  rating reset** ho jaate.

**Fix:** chaaron mutators `AppContext` me add kiye, har ek **owner-checked**
(`authorId` / legacy `teacherId` alias / `institution_admin`), Supabase mode me soft-delete
(`deleted_at`) aur local/demo mode me filter — bilkul wahi split jo `deleteTest` pehle se use
karta tha. Har patch se identity/ownership fields strip hote hain (`id`, `authorId`,
`authorName`), aur test ke `attemptsCount`/`avgScore` plus listing ke `downloads`/`rating` —
kyunki wo students/buyers se kamaye gaye numbers hain, editor ke type karne layak nahi.
Persistence existing `upsertCollection` effects par ride karti hai. Sab `logAdminAction` se
audit-log hote hain (before/after ke saath).

### T-005 / T-006 — teacher ke apne questions dekhne ki koi screen hi nahi thi (MAJOR)

`questions.map` (TeacherDashboard:1202) sirf **Compose-Test picker** tha — read-only by design
(aap tick karte ho kaun se question include karne hain). `myQuestions` ek bare `.length` tha jo
stat card par count dikhata tha. To dashboard ko pata tha **kitne** question hain, par unhe
list/edit/withdraw karne ki koi jagah nahi.

**Fix:** naya **"My Question Bank (N)"** tab. Har question card par subject · chapter ·
difficulty, question text, exam/year aur *"used in N of your tests"*. **Edit** kholta hai ek
inline form (question text, chapter, difficulty, chaaron options + correct-answer radio,
explanation) aur **Delete** wahi inline Confirm/Cancel pattern use karta hai jo test-withdrawal
pehle se karta hai — do alag behaviour nahi banaye. Validation create form jaisi hi: 10-char
minimum, har option bhara hona chahiye.

### T-010 — teacher ke Content Marketplace tab me search box nahi tha (MINOR)

Student-facing `StudentMarketplaceView` me search tha; teacher ke **management** tab me nahi —
jabki wahi ek screen hai jahan teacher apni listings dekhta hai. Sirf scroll.

**Fix:** `type="search"` box jo title, tag, type, author aur price par filter karta hai, live
`N/M` count ke saath, clear button, aur "no matches" state jo *"Clear the search"* offer karta
hai (filter sticky nahi lagta).

## ❌ Jo 4 "bugs" **probe ke apne bugs** the — product theek tha

Ye isliye zaroori hai kyunki inhe product bug maan lete to "fix" ke naam par working code todte:

| Finding | Kya report hua | Asli wajah |
|---|---|---|
| **T-009** | "No DELETE ACCOUNT control" (CRITICAL) | Probe `/Delete Account/i` dhundh raha tha, control ka naam **"Delete My Account"** hai — beech me "My" aata hai, isliye regex kabhi match nahi hua. Saath hi probe `[role="dialog"]` tak scoped tha (control wahan nahi hai) aur **"My current password" method-choice step** poora skip kar raha tha. Phase 4.6 ka working path mirror kiya → ab `delete:flow-completed=1`. |
| **T-007/T-008** | "Student doubt raise hi nahi kar saka" (CRITICAL) | Do galtiyan. **(a)** Probe ne **student ko pehle** sign up kiya, teacher baad me — bina registered faculty ke `openChatWithTeacher` ka *"No Physics faculty is registered yet"* answer **intended guard** hai, failure nahi. **(b)** Probe syllabus view ke top level par doubt button dhundh raha tha, jahan sirf subject tabs hote hain; student ka asli entry point dashboard ka **"My teacher" tile** hai. Aur composer select karte waqt sidebar ka search box (*"Search teachers, classmates, doubts..."*) `/doubt/i` se match ho jaata tha — to doubt **search field me type** hota tha. Send button icon-only hai (koi accessible name nahi), isliye composer ka **form submit** karna padta hai. |
| **T-010 (pehla run)** | "Marketplace has no search box" | Ye finding **asli thi** (upar fix kiya) — par probe ka selector `input[type=text]` tha, jo **bina `type` attribute wale `<input>`** ko match hi nahi karta (CSS default-type semantics). Isliye fix ke baad bhi wahi finding aa rahi thi. Selector broadened + naya box semantic `type="search"`. |
| **8.1 UI check** | "No Edit control on a published question anywhere" (MAJOR) — fix ke baad bhi | Probe teacher ke **6 views** walk karta tha (`teacher-portal`, `teacher-batches`, …). Par question manager ek **TAB** hai dashboard ke andar, jise koi view route khud nahi kholta. Tab ko explicitly kholne ka step add kiya. |

Ek aur probe bug: 8.2 ka final step student **dashboard** ka wait kar raha tha, jabki sign-in
**last view** (chat thread) restore karta hai — isliye reply pahunch jaane ke baad bhi 60s timeout
laga. Ab wait view-agnostic hai (`SC-STU-` chrome).

## Phase 8 ka final result (sab probe fixes ke baad)

```
crud:question:create / update / delete        = 1 / 1 / 1
crud:test:create / update / delete            = 1 / 1 / 1
crud:marketplace listing:create/update/delete = 1 / 1 / 1
crud:ui-own-question-listed                   = 1
delete:flow-completed                         = 1
delete:orphan-questions / orphan-listings     = 0 / 0     ← content orphan nahi hota
delete:email-reusable / id-not-collided       = 1 / 1
doubt-e2e: teacher-registered → student-raised → reached-teacher-queue
            → teacher-replied → student-saw-reply          = 1 → 1 → 1 → 1 → 1
reload:session-survived / content-survived    = 1 / 1
filter:baseline-both-listed / search-works    = 1 / 1

PHASE 8 FINDINGS: 0
```

**Doubt loop ab poora prove hua hai** — do asli accounts ke beech, end to end: teacher register
hua → student ne dashboard tile se doubt bheja → teacher ke *Student Doubts Queue* me pahuncha →
teacher ne reply kiya → **student ko reply dikha**.

---

# 🆕 PHASE 8 SE JO 2 NAYE BUGS MILE (probe ke debug se, report me pehle kahin nahi the)

### N-1 — Student ke Chat me "👨‍🏫 Teachers" tab tha, par **Add Teacher control nahi** (MAJOR)

Teacher ke paas "Add Student" + "Add Parent" the (M15), parent ke paas "Add Teacher" tha — par
**student ke paas sirf classmate add karne ka control tha**, jabki uske filter tabs me Teachers
tab maujood tha. Iska matlab ek **dead end**: jab koi faculty registered na ho to
`openChatWithTeacher` ka error message kehta tha *"Ask your teacher for their School-Connect ID
and add it under Chat → Teachers"* — **ek aisi instruction jo follow karna namumkin thi**, kyunki
wahan koi control hi nahi tha.

**Fix:** student ko header me **"Add Teacher"** button aur Teachers tab par apna **"+"** diya.
`addTeacherChatByUniqueId` already role-agnostic hai (real teacher account resolve karta hai,
unknown ID reject karta hai, kabhi fake nahi banata), isliye wahi modal dono roles serve karta
hai. `onSelectTeacher` ab role-aware hai: student directory se chunne par **usi selected teacher**
se connect hota hai (`addTeacherChatByUniqueId(schoolConnectId)`), na ki subject-matched kisi
doosre se (`openChatWithTeacherForParent` parent/child pair assume karta hai). `childName` bhi
role-aware — student ke liye uska apna naam, warna "your child". Error message ab sach bolta hai.

### N-2 — Student ka button **"Add Student"** likha tha, jabki wo classmate add karta hai (MINOR)

Visible text teacher wali copy thi; `title` sahi tha ("Add a classmate by Unique ID"). Ek student
ko aisa lagta jaise wo teacher ke roster me koi add kar raha ho. Tabs wale trailing "+" ka
`aria-label` bhi "Add Student" tha.

**Fix:** dono jagah **"Add Classmate"** / `aria-label="Add Classmate"`.

---

# ✅ PHASE 9 — FIXES KA VERIFICATION GUARD

`src/lib/__tests__/teacherAudit9Crud.test.tsx` — audit phases ki tarah findings **record** nahi
karta, **assert** karta hai. Matlab yahan failure = shipped fix toot gaya.

| # | Kya prove hota hai | Result |
|---|---|---|
| 9.1 | My Question Bank apna question list karta hai; Edit kholta hai, purana text pre-filled, save hota hai, **localStorage me persist** hota hai | ✅ |
| 9.1b | Khali/2-char question text par save **reject** hota hai aur form khula rehta hai (bad save commit nahi hua) | ✅ |
| 9.2 | Delete pehle **Confirm** maangta hai; Cancel question rakhta hai; Confirm use bank + storage dono se hataata hai | ✅ |
| 9.3 | Test ka title/duration edit hota hai, question set + recorded attempts bache rehte hain | ✅ |
| 9.4 | Listing ka title/price edit hota hai, downloads + rating bache rehte hain | ✅ |
| 9.5 | Student ko **Add Teacher** dikhta hai, modal ID accept karta hai, aur koi "Add Student" control nahi bacha | ✅ |
| 9.6 | Registered faculty ko student dhundh leta hai — dead-end message nahi aata | ✅ |
| 9.7 | Source guard: chaaron mutators declared **aur** provided hain, ownership gating maujood hai | ✅ |

**8/8 PASS.**

Is phase ne khud 3 probe bugs bhi pakde, jo yahan document karna zaroori hai kyunki wahi patterns
phases 1–8 me baar-baar aaye hain:
1. Accessible name ko **concatenate** karke anchored regex chalana kabhi kaam nahi karta — Save
   button ka AT name `"Save Save the changes to this question"` hai, isliye `/^Save$/` fail. Har
   source (text / aria-label / title) ko **alag-alag** test karna padta hai.
2. `+ Add Question / PYQ` **sidebar me bhi** hai — global `getByRole` ambiguous hai, dashboard ke
   andar wale ko click karna padta hai.
3. Create-test form "My Published Tests" ke **upar rendered rehta hai** aur uske apne "Test Title" /
   "Duration" boxes hain — bina scope kiye label search pehle unhe utha leta hai, isliye edit form
   ko apne subtree me query karna padta hai.

---

# 📊 FINAL GATES — Phase 8 + 9 ke baad

| Gate | Result |
|---|---|
| Main test suite | **91 files / 1048 tests — ALL PASS** |
| Audit phases 1–9 (har phase isolated process me, phir merge) | **65 tests — ALL PASS** |
| Findings (merged, 9 phases) | **0 CRITICAL · 1 MAJOR · 0 MINOR · 11 INFO** |
| `teacherFixVerification` regression guard | **13/13 PASS** |
| `teacherAudit9Crud` (naya) | **8/8 PASS** |
| `npx tsc --noEmit` | **clean** |

**Note (audit methodology):** audit recorder read-merge-write karta hai, aur parallel workers me
race ho jaata hai — ek combined parallel run ne sirf 8 findings dikhaye jabki asli count 12 tha.
Isliye upar ke numbers **har phase ko alag process + alag file** me chala ke merge karne se aaye
hain. Isi tarah `--no-file-parallelism` wale sequential run me phase 2 ne 0 disabled-button INFO
diye jabki solo run me 8 dete hain (cross-file state leak) — isolated runs hi trustworthy hain.

## Wo 1 MAJOR jo bacha hai (jaan-boojh kar)

`navigation-race` — sidebar entries ko back-to-back click karne par 3 screens (doubt-chat,
ai-tools, forum) spinner par atki mili. Content area `<AnimatePresence mode="wait">` me wrapped
hai, jo incoming view ko tab tak mount nahi karta jab tak outgoing ka exit animation khatam na ho.
**Ye jsdom me reproduce hua hai, jahan motion ki animation clock asli browser jaisi nahi chalti** —
finding ke detail me khud likha hai ki browser me haath se re-check kiye bina ise confirmed na
maana jaye. Isliye ise "fix" ke naam par production animation behaviour nahi toda gaya.

## Wo 11 INFO (sab honest states, bug nahi)

- 8 × data-gated disabled buttons — brand-new account par bookmarks/study-minutes/exportable data
  hota hi nahi, to ye buttons **sahi** disabled hain (hamesha-disabled nahi).
- "No batches assigned yet" / "Teaching Class: No batch assigned" — independent teacher ke liye
  honest empty state.
- Profile modal me editable email nahi — email sign-in identifier hai, profile field nahi.

---

# 🏁 PHASE 10 — "JO BHI BACHA HAI WO BHI THIK KRO"

Pichhle section tak **1 MAJOR + 11 INFO** bacha tha, dono ko "jaan-boojh kar" ya "by design"
keh kar chhoda gaya tha. User ne kaha sab thik karo — to sab thik kiya gaya. Result:
**0 CRITICAL · 0 MAJOR · 0 MINOR · 0 INFO.**

## 🔴 Wo 1 MAJOR jo "jsdom artifact" keh kar chhoda gaya tha — actually fix ho gaya

**`navigation-race`:** sidebar entries ko back-to-back click karne par 3 screens (doubt-chat,
ai-tools, forum) loading spinner par atak jaati thi.

Pehle ise isliye chhoda gaya tha ki ye jsdom me reproduce hua tha aur `mode="popLayout"` wala
fix reject ho chuka tha (wo leaving view ko off-screen mounted rakhta hai → har transition me
screen ki **doosri copy** DOM aur accessibility tree me reh jaati, stale buttons focusable/clickable
reh jaate, aur view-coverage sweep ~10x slow ho jaata).

**Asli wajah:** `PageTransition` ek **exit animation** chalata tha (`opacity: 0, y: -8`, **350ms**),
aur `<AnimatePresence mode="wait">` incoming view ko tab tak mount nahi karta jab tak outgoing ka
exit poora na ho. Yaani **har navigation par 350ms ka hard gate** tha. Us window ke andar doosra
click hone par doosra view mount hi nahi hota tha — content area Suspense spinner par baitha rehta,
aur animation clock resolve na hone par hamesha ke liye.

**Fix:** exit animation **hataya gaya** — sirf chhota nahi kiya. Chhota karne se window sirf
sankuchit hoti, failure mode nahi jaata, kyunki content ka mount hona tab bhi ek animation ke
poora hone par depend karta. Bina exit ke AnimatePresence usi tick par swap karta hai, chahe user
kitni bhi tezi se click kare. **Enter animation (fade + rise) barkaraar hai**, to navigation me
motion bana rehta hai — sirf purana view fade-out nahi hota. Ek copy hamesha screen par, koi
duplicate DOM/a11y node nahi. Saath me `useReducedMotion()` respect kiya (jo `AIStudyTools` pehle
se karta hai) — reduce-motion users ko koi animation nahi.

**Verified:** `nav:stalls` 3 → **0**, `nav:no-stall = 1`. Probe 7.8 ab **assert** karta hai
(sirf record nahi), to regression par loudly fail hoga. Uska stale caveat ("needs a real-browser
confirmation") hata diya kyunki failure mode ab structurally maujood hi nahi.

## 🟡 Wo 11 INFO — "honest state" tha, par helpful nahi tha

INFO ka matlab tha "bug nahi". Lekin har ek me user ke paas **karne ko kuch nahi** tha: disabled
control jo ye na bataye ki kyun disabled hai, khaali dropdown jisme koi next step na ho, ek field
jo chup-chaap gayab ho. **Honest aur helpful alag cheezein hain** — isliye sab close kiye:

| # | Kya tha | Fix |
|---|---|---|
| 1 | **CSV export** button — sirf "CSV", koi `title` nahi, koi `aria-label` nahi. Disabled hone par bilkul kuch nahi batata tha | Conditional `aria-label` + `title`: disabled par *"no bookmarks to export yet. Bookmark a question from the PYQ bank first."* |
| 2 | **"Practise these 0"** — title sirf action batata tha, disabled hone ki wajah nahi | Conditional title: *"Disabled — no bookmarked questions to practise yet. Use 'Find more PYQs' below…"* |
| 3 | **"Import 0 bookmarks"** (Flashcard Studio) — wahi problem | Conditional title: *"Disabled — you have not bookmarked any PYQs yet…"* |
| 4 | **Heatmap ke 5 din** — `"2026-09-15: 0 minutes"` disabled tha. Wajah: wo **future dates** hain (aaj 14 Sept), data ki kami nahi — par label se future date aur dead control me fark nahi dikhta tha | `aria-label`/`title` ab bolte hain *"future date, not selectable yet"* |
| 5 | **Chat ka "Teaching Class: No batch assigned"** — trigger ka title *"Switch teaching class batch"* promise karta tha jo ho hi nahi sakta; kholne par "0 Classes Assigned" + **poori khaali list**, na explanation na action | Trigger ka title sach bolta hai; dropdown me empty state: kaun assign karta hai (institution admin — teacher wo portal khol hi nahi sakta) aur tab tak kya kar sakte ho (**Add Student / Add Parent** by School-Connect ID). `role="listbox"` + `aria-expanded`/`aria-haspopup` bhi add kiye |
| 6 | **"No batches assigned yet"** panel — sahi explain karta tha par independent teacher ke liye wahi ruk jaata tha | CTA add kiya: *"Message a student or parent by ID"* → Chat |
| 7 | **Profile modal me editable email nahi** — ye **deliberate** hai (email = sign-in identifier; use nickname ki tarah retype karne dena account ka login silently move kar deta). Par field simply **gayab** tha, koi wajah nahi | Ab note hai: *"Your email is your sign-in identifier, so it cannot be edited here"* + batata hai ki is section me kya allowed hai (missing contact link karo, 6-digit code se verify) |

### Probe ka ek weakness bhi is dauran pakda gaya

Heatmap ka label sudharne ke baad wo 5 cells **INFO se MINOR par escalate** ho gaye — yaani
**copy sudharne se audit result bigad gaya**. Wajah: phase 2 ka detector "legitimately disabled"
ko ek keyword list se guess karta tha (`/0 minutes|No bookmarks|…/`), aur "future date" us list me
nahi tha.

Ye detector ki definition hi galat thi. Asli sawaal ye hai: **kya control khud ko explain karta
hai?** Jo karta hai wo count hota hai aur drop; jo chup hai wo ab bhi report hota hai — isliye ye
refinement kisi genuinely dead control ko chhupa nahi sakti.

Teen aur probes bhi **stale** nikle aur update kiye:
- Phase 3 ka note kehta tha sidebar badge `channels` ginta hai jabki page `institution.batches` —
  ye **m9 me pehle hi fix ho chuka tha** (Sidebar ab wahi array ginta hai jo page render karta hai).
  Stale note hataya; ab check hota hai ki empty state dead end to nahi.
- Phase 6 ka "no action attached" ab conditional hai — trigger khud ko explain karta hai ya nahi.
- Phase 4 ka "check that is discoverable" ab verify karta hai ki modal wajah batata hai ya nahi.

## 🧪 Verification

Phase 9 me **9.8** add kiya (5 naye assertion tests) jo in sab fixes ko pin karta hai — disabled
controls ki explanations, dropdown ka next step, batches CTA, email note, aur ye ki
`PageTransition` me **`exit=` maujood hi nahi** (source-level guard, taaki koi use wapas add na de).
Saath me `useReducedMotion` ka check.

Ek methodology note: `/tmp` ke findings files **delete karke** re-run karna zaroori hai — recorder
read-merge-write karta hai, isliye bina delete kiye purane findings naye run ke saath merge ho
jaate hain aur count galat dikhta hai (isi wajah se ek re-run me 8 explained controls ke bawajood
8 purani findings dikhi thi).

---

# 📊 FINAL GATES — Phase 10 ke baad (sab kuch fix)

| Gate | Result |
|---|---|
| Main test suite | **91 files / 1048 tests — ALL PASS** |
| Audit phases 1–9 (har phase isolated process, findings files fresh) | **70 tests — ALL PASS** |
| **Findings (merged, 9 phases)** | **0 CRITICAL · 0 MAJOR · 0 MINOR · 0 INFO** |
| `teacherFixVerification` regression guard | **13/13 PASS** (main suite ke andar) |
| `teacherAudit9Crud` (phase 9 + 9.8) | **13/13 PASS** |
| `npx tsc --noEmit` | **clean** |
| M16 label-association invariant | labels 46 / htmlFor 44 → **delta 2** (limit 2) |

## Counters jo prove karte hain ki checks chale, chup-chaap skip nahi hue

```
buttons:disabled                = 8      buttons:disabled-explained = 8   ← sab 8 explain karte hain
buttons:disabled-data-gated     = 0      ← koi bina-explanation disabled control nahi bacha
nav:no-stall                    = 1      nav:stalls                   = 0  ← MAJOR fix
batches:empty-state-has-action  = 1      chat:batchless-trigger-explains = 1
profile:email-absence-explained = 1

crud:question:create/update/delete          = 1 / 1 / 1
crud:test:create/update/delete              = 1 / 1 / 1
crud:marketplace listing:create/update/del  = 1 / 1 / 1
crud:ui-own-question-listed                 = 1
doubt-e2e: teacher-registered → student-raised → reached-teacher-queue
             → teacher-replied → student-saw-reply   = 1 → 1 → 1 → 1 → 1
delete:flow-completed=1  wrong-password-rejected=1  wrong-code-rejected=1
delete:relogin-blocked=1 otp-relogin-blocked=1 session-cleared=1 registry-wiped=1
delete:data-buckets-before=19 → data-buckets-purged=19   ← poora data wipe
delete:orphan-questions=0  orphan-listings=0  email-reusable=1  id-not-collided=1
reload:session-survived=1  reload:content-survived=1
filter:baseline-both-listed=1  filter:search-works=1
```

## Bottom line

Teacher account ka audit **profile creation se lekar account deletion tak** poora chalaya gaya —
10 phases, 70 audit tests, 238 counters. Jo bhi mila — **har unwired button, har wo input box jisme
data entry dikhti hi nahi thi, har dead end, har create-only CRUD gap, har bina-explanation disabled
control, har bina-action empty state** — sab fix ho chuka hai aur regression tests se pinned hai.

**Ab audit me ek bhi finding nahi bachi: 0 CRITICAL, 0 MAJOR, 0 MINOR, 0 INFO.**

---

# 🔬 PHASE 11 — JO SURFACES KISI ROUTE SE PAHUNCHTE HI NAHI THE

0 findings ke baad bhi ek **coverage hole** bacha tha — aur wo hole bilkul wahi tha jisne phase 8
me T-005/T-006 chhupaya tha. Isliye use bhi band kiya gaya.

## Blind spot kya tha

Phases 2–7 **VIEWS** sweep karte hain: `?view=teacher-portal`, `teacher-batches`,
`teacher-create-question`… par teacher dashboard **tabbed** hai — ek view ke peeche **saat panels**.
Ek route sirf ek tab select karta hai. Do poori categories detectors ki nazar me kabhi aayi hi nahi:

**11.1 — Wo tabs jo koi route select nahi karta.** Saat me se chhe tabs ka `?view=` route maujood
hai, par **"My Question Bank" ka nahi** — wo sirf click karke khulta hai. Ye bilkul wahi blind spot
hai jisne phase 8 me T-005/T-006 chhupaya tha: probe ne chhe views walk kiye aur conclude kiya "kahin
bhi Edit control nahi hai", jabki control ek **tab** ke andar tha.

**11.2 — Inline editors.** Question/test/listing ke edit forms sirf tab render hote hain jab edit
khula ho. Phases 1–10 me se kuch ne bhi ek bhi editor khol kar sweep nahi kiya — to unke inputs,
option radios, Save/Cancel pairs kabhi wiring, accessible name ya label-association ke liye check
hi nahi hue. **Isme wo forms bhi shamil the jo maine T-001..T-004 aur T-010 fix karne ke liye khud
banaye the** — yaani mera apna naya code in detectors se kabhi guzra hi nahi tha.

## Naya probe: `teacherAudit11Tabs.test.tsx`

| Test | Kya karta hai | Result |
|---|---|---|
| **11.1** | Saatों tabs ko **tab bar se click** karke kholta hai (routes se nahi), har ek par wahi teen detectors chalata hai jo phase 2 poori view par chalata hai — unwired button, bina-accessible-name control, unfillable input, label association. Saath me assert karta hai ki har tab ka panel **actually badla** | ✅ 7/7 tabs |
| **11.2** | Pehle asli content banata hai (question + test + listing), phir teenों inline editors **khol kar** unke subtree par detectors chalata hai. Aur populated lists ko bhi sweep karta hai — kyunki 11.1 fresh account par chalta hai jahan har list khaali hoti hai, to row-level Edit/Delete/Preview/Remove controls render hi nahi hote | ✅ 3/3 editors |
| **11.3** | Confirm karta hai ki bina-route wala tab dashboard se reachable hai aur deep link par main region khaali nahi aata | ✅ |

**Result: 0 findings.** 468 controls sweep hue (7 tabs + 3 populated lists + 3 editors), sab wired,
sab named, sab type-appropriate values accept karte hain.

## Is phase ne 2 naye probe-bug patterns bhi pakde

Pehle run me 8 findings aayi thi — **saat probe bugs, ek asli a11y gap**:

**1. Saare number inputs "unfillable" report hue** (`Year / Shift`, `Duration (minutes)`,
`Total Marks`, `Marks per question`, `Negative marks`, aur mere naye `Duration (min)` /
`Total marks`). Wajah: probe ek fixed string (`__audit_probe_input__`) daalta tha, aur
`type="number"` box non-numeric input ko **reject** karke khaali ho jaata hai. Yaani probe ki apni
invalid value ne product par ilzaam laga diya — wahi *"invalid-value fixture blames product"* trap
jo phase 3 avoid karta hai (wo Year me `2024` bharta hai). Fix: `probeValueFor()` ab har type ke
liye valid value deta hai — number→`42`, email, tel, date, time, month, week, datetime-local, url,
color, range.

**2. "overview" tab "changes nothing" report hua** — dashboard `overview` par hi land karta hai, to
us tab par click **already-selected tab** par click tha. Panel badal nahi sakta, aur ye sahi hai.
Fix: probe ab `aria-current` dekh kar already-active tab ko skip karta hai.

## Wo ek ASLI gap jo is phase se mila — fix kiya

**Tab bar ka selected state sirf COLOUR se convey hota tha** (`bg-purple-600 text-white` vs
`text-slate-400`). Screen reader user ke liye ye pata lagana namumkin tha ki saat me se kaun sa panel
khula hai — aur programmatically bhi detect nahi ho sakta tha (isi wajah se probe bug #2 bana).

**Fix:** saatों tab buttons par `aria-current={activeTab === '…' ? 'true' : undefined}`. Ab selection
programmatically exposed hai, AT announce kar sakta hai, aur state colour par depend nahi karti.
`role="tab"` deliberately **nahi** diya — wo `getByRole('button', …)` se match hona band kar deta,
jisse existing test suite ke darjanon queries toot jaate; `aria-current` wahi fayda bina role change
ke deta hai.

---

# 📊 FINAL GATES — Phase 11 ke baad

| Gate | Result |
|---|---|
| Main test suite | **91 files / 1048 tests — ALL PASS** |
| Audit phases 1–11 (har phase isolated process, findings files fresh) | **73 tests — ALL PASS** |
| **Findings (merged, sab phases)** | **0 CRITICAL · 0 MAJOR · 0 MINOR · 0 INFO** |
| Controls swept (phase 11 alone) | **468** — 7 tabs + 3 populated lists + 3 inline editors |
| `teacherFixVerification` regression guard | **13/13 PASS** |
| `teacherAudit9Crud` (phase 9 + 9.8) | **13/13 PASS** |
| `npx tsc --noEmit` | **clean** |
| M16 label-association invariant | labels 46 / htmlFor 44 → **delta 2** (limit 2) |

```
tabs:reachable = 7 / tabs:total = 7      tabs:already-active-skipped = 1
tabs:my-questions-reachable-from-dashboard = 1
editors:question-opened / test-opened / listing-opened = 1 / 1 / 1
buttons:disabled = 8   buttons:disabled-explained = 8   buttons:disabled-data-gated = 0
nav:no-stall = 1       nav:stalls = 0
crud:question:update = 1   crud:question:delete = 1
crud:test:update = 1       crud:marketplace listing:update = 1
doubt-e2e:student-saw-reply = 1     delete:flow-completed = 1
delete:orphan-questions = 0         delete:orphan-listings = 0
TOTAL COUNTERS = 258
```

## Bottom line (final)

Teacher account ka audit **profile creation se lekar account deletion tak** — **11 phases, 73 audit
tests, 258 counters, 468 swept controls**. Jo bhi mila — har unwired button, har wo input box jisme
data entry dikhti hi nahi thi, har dead end, har create-only CRUD gap, har bina-explanation disabled
control, har bina-action empty state, har bina-route wala tab, har inline editor jo kabhi inspect hi
nahi hua tha — **sab fix ho chuka hai aur regression tests se pinned hai.**

**Audit me ek bhi finding nahi bachi: 0 CRITICAL · 0 MAJOR · 0 MINOR · 0 INFO.**

---

# 🌐 PHASE 12 — LIVE SERVER PAR ASLI HTTP (ab tak sab mocked tha)

Phase 11 tak ka poora audit **jsdom me mocked backend** par chala tha (`setTeacherHarnessApi`,
`mockApi`). Iska matlab: UI side prove ho gayi thi, par **real Express server ka ek bhi endpoint
kabhi exercise nahi hua tha.** Ek button UI me perfectly wired ho sakta hai aur production me 404/503
maar sakta hai — aur wo class bilkul wahi thi jo user ne maangi thi ("har wo cheez jo broken hai").

Isliye app ko actually chalaya gaya (`npm run dev`, port 3000) aur **asli HTTP round-trips** maare gaye.

## 12.1 — Endpoint diff: frontend jo call karta hai vs server jo serve karta hai

Script likhi jo `src/**` (tests chhod kar) se har `/api/...` literal nikaalti hai aur `server.ts` ke
har registered route se match karti hai — **dono taraf param names normalize karke** aur **comments
strip karke**.

**Result: 34 frontend endpoints, 45 backend routes, 0 missing.** Har call site ka asli route maujood hai.

Pehle run me 2 "miss" aaye the — **dono meri script ke bugs**:
- `/api/...` — DevOnly.tsx ke ek **comment** me tha, call nahi.
- `/api/tests/:x/submit` — asli route `/api/tests/:testId/submit` hai; meri normalization ne
  `${testId}` ko `:x` bana diya tha jabki server `:testId` use karta hai, to param **naam** differ
  kar gaye. Dono taraf `:PARAM` normalize karne se 0 miss.

11 backend routes src/ se call nahi hote — wo diagnostics/health/admin hain (`/api/health`,
`/api/auth/diagnostics`, `/api/admin/overview`), jo by-design curl se chalte hain. Dead code nahi.

## 12.2 — Live round-trip: signup se deletion tak

| Step | Result |
|---|---|
| `POST /api/auth/local/signup` (teacher) | **200** — real user record (`role: teacher`, `subject: Physics`), `appToken` + `appRefreshToken` mint hue |
| `GET /api/auth/whoami` | **200** — profile sahi lautaa |
| `GET /api/auth/check-verified` | **404** — **sahi**: route `POST` hai (server.ts:3187) aur frontend `postJson` use karta hai. Maine GET maara tha |
| `POST /api/auth/check-verified` | **503 SERVICE_UNAVAILABLE** — Supabase admin key nahi; cross-device verification isi par depend karta hai. Fail-safe |
| `verify-password` (galat **aur** sahi password) | **503** dono par — *"Password checking is not available right now. Please confirm with the OTP code instead."* Sahi: `SUPABASE_ANON_KEY` ke bina password verify ho hi nahi sakta, aur message **alternate path** batata hai |
| `send-code` bina channel | **400** — *"Please choose where to receive the deletion code."* Actionable |
| `verify-code` bina contact | **403** — *"That contact address is not linked to your account."* Own-contact-only rule kaam kar raha hai |
| **`DELETE /api/auth/account` bina verification** | **403** — *"Verification required."* Account delete **nahi** hua (`whoami` abhi bhi 200) ✅ |
| `send-code` (own contact) → `verify-code` | **200 → 200**, 43-char single-use `deleteToken` mila |

## 🔴 12.3 — ASLI BUG MILA: 503 ne single-use permit jala diya

Poora flow sahi chalane ke baad final delete par:

```
attempt 1  DELETE /api/auth/account  → 503  "Account deletion is not available on this server
                                            right now. Please contact an administrator."
attempt 2  DELETE (WAHI token)        → 403  "Verification required. Confirm your password or
                                            the deletion code first."
```

Server log me bhi exact yahi sequence dikha (`19:49:38.388 → 503`, `19:49:38.407 → 403`).

**Wajah** — handler ka order:

```ts
// Single-use — burn BEFORE wiping, so a retried request cannot wipe twice
await deleteTokenStore.delete(deleteToken);   // ← BURN

const admin = getSupabaseRest();
if (!admin) return res.status(503).json({ ... });   // ← capability check BURN ke BAAD
```

Burn-before-wipe **deliberate aur sahi** hai (double-wipe rokta hai). Par capability check burn ke
*baad* tha. Jab `getSupabaseRest()` null ho to **kuch delete hi nahi hua** — phir bhi permit jal
chuka hota tha. Natija: jis insaan ne sab kuch sahi kiya tha (password ya 6-digit code daala, permit
paaya, final delete dabaya), use **server ki apni misconfiguration** ki saza me poori verification
dobara karni padti thi. 10-minute OTP window aur 6-digit code phir se maangna — ek dead end jo
user ki galti nahi thi.

**Fix:** capability check ko burn se **pehle** move kiya. Anti-double-wipe guarantee bilkul barkaraar
hai — burn abhi bhi har `wipe()` call se pehle hai; sirf ek aisi request se pehle nahi hai jo
provably kuch karti hi nahi.

**Live proof (fix ke baad):**
```
attempt 1 → 503   attempt 2 (same token) → 503   attempt 3 (same token) → 503
```
Permit ab survive karta hai — deployer key configure karte hi wahi verification kaam aa jaayegi.

## 12.4 — Regression test, aur uska mutation-proof

Naya `src/server/__tests__/deleteAccountPermitOrder.test.ts` (5 tests). Repo convention ke mutabik
server.ts directly unit-test nahi hota, isliye ye source padh kar **order** pin karta hai (wahi tarika
jo `devDiagnosticsGate.test.ts` use karta hai):

- permit lookup → 403 guard → expiry check → **capability check → main burn → pehla wipe**
- anti-double-wipe bhi assert hota hai (`burn < firstWipe`), taaki fix ke naam par wo guarantee na toote

**Ye test likhne me khud ek probe-bug pakda gaya:** `deleteTokenStore.delete(deleteToken)` handler me
**do baar** aata hai — ek expired-permit branch me (jo legitimately capability check se pehle hai),
ek main burn. Pehla version first-occurrence match kar raha tha aur galat cheez assert kar raha tha.
Ab main burn us **comment se anchor** hota hai jo use introduce karta hai, aur test explicitly assert
karta hai ki dono occurrences alag hain.

**Guard asli hai, tautology nahi** — bug deliberately wapas daal kar verify kiya:
```
BUG reintroduced →  × checks the server can wipe BEFORE burning the permit (the fix)
                    AssertionError: expected 1757 to be less than 1714
                    (baaki 4 independent invariants pass rahe)
FIX restored     →  5 passed (5)
```

## 12.5 — Do "bugs" jo false alarm nikle

- **`devOtp` response me leak** — `send-code` ne `devOtp: "753247"` lautaya. Security bug laga, par
  `shouldExposeDevOtp({isProd, hasEmailProvider})` = `!isProd && !hasEmailProvider` — **production me
  fail-closed**, wahan code sirf log hota hai. Ye tagged `FIX (A3.1)` pehle se hai. Aur UI ise
  **tap-to-fill chip** ke roop me render karta hai (`ProfileModal.tsx:1614`, `"Demo inbox — tap to
  fill:"`), isliye preview me deletion flow complete ho sakta hai — dead end nahi.
- **`check-verified` 404** — galat HTTP method meri taraf se (route `POST` hai).

---

# 📊 FINAL GATES — Phase 12 ke baad

| Gate | Result |
|---|---|
| **Live server** | ✅ `http://0.0.0.0:3000` chal raha hai, preview active |
| Endpoint diff (frontend ↔ backend) | **34 / 45 — 0 missing** |
| Live HTTP round-trips | signup → whoami → OTP → deleteToken → DELETE, sab expected behaviour |
| Main test suite | **92 files / 1053 tests — ALL PASS** (+1 file, +5 tests) |
| Audit phases 1–11 | **73 tests — ALL PASS**, 0 findings |
| `deleteAccountPermitOrder` | **5/5 PASS**, mutation-tested |
| `npx tsc --noEmit` | **clean** |

**Ab tak ke saare findings: 0 CRITICAL · 0 MAJOR · 0 MINOR · 0 INFO — plus Phase 12 ka 1 real
server-side bug (permit burn order), jo fix ho chuka hai aur regression test se pinned hai.**

---

# 🔐 PHASE 12.6 — Security probes: wahi bug class doosre endpoints par

Phase 12.3 ka bug ek **class** tha: *one-time permit capability-check se pehle burn ho jaana.* Ek bug
milne ka matlab hota hai wahi pattern kahin aur bhi ho sakta hai — isliye poore server par sweep kiya.

## 12.6.1 — Wahi class kahin aur? Nahi.

`server.ts` ke **48 handlers** parse karke har us handler ko nikala jo koi one-time store burn karta
hai, aur dekha ki koi capability check (`getSupabaseRest` / `getAdminAuth`) burn ke **baad** to nahi
aata:

| Handler | Verdict |
|---|---|
| `POST /api/auth/reset-password` | ✅ **Pehle se sahi.** Capability check (`if (!deps.auth) → 503`) `consumeOtpAsync` se **pehle** hai, final burn sirf success par. Failure par 502 **bina burn** ke — code wahan explicit comment bhi hai: *"keeps the code valid"* |
| `DELETE /api/auth/account` | 🔴 **Bug tha** → 12.3 me fix hua |
| Baaki 46 | Koi one-time burn nahi |

**Matlab:** repo ka correct convention `src/server/authCore.ts` me pehle se maujood tha
(`performPasswordResetAsync`), aur `server.ts` ka delete-handler akela **outlier** tha. Mera fix use
existing convention se align karta hai — koi naya pattern introduce nahi karta.

Sweep ne 2 handlers flag kiye the; dono **false positive**:
- `/api/auth/account` — script ne `deleteTokenStore.delete(deleteToken)` ka **first occurrence** pakda,
  jo expired-permit branch ka hai (wo legitimately capability check se pehle hai aur turant 403 return
  karta hai). Yahi trap regression test likhte waqt bhi aaya tha (12.4).
- `/api/auth/reset-password` — flagged `getAdminAuth()` burn ke baad dikha, par wo
  `performPasswordResetAsync` ko *argument* ke roop me jaata hai, jahan capability check sabse pehle
  hota hai.

## 12.6.2 — Rate limiting: live verify (ek aur false alarm)

`localAuthLimiter` = **20 requests / 60s**, keyed `ip + email` (IP-only key shared-NAT par ek actor ko
poora network lock out karne deta, aur identifier-only key har rotation par fresh bucket).

Pehle burst me 26 attempts ke baad bhi 429 nahi aaya — **brute-force unlimited laga.** Par ye
**window-boundary artifact** tha: counter already 18 par tha (pichhli alag-alag curl calls se
accumulate hua), aur burst ne 60s window ko rollover kara diya.

Clean test (fresh email, ek hi tight burst me 25 requests, ~0.5s):

```
 1-20 → 401   remaining 19 → 0     reset=60
   21 → 429   "Too many sign-in attempts. Please wait a minute and retry."
 22-25 → 429
```

✅ **Limiter sahi kaam karta hai.** Isse "fix" karna ek working security control tod deta.

## 12.6.3 — Account enumeration

| Endpoint | Existing vs non-existent | Verdict |
|---|---|---|
| `POST /api/auth/forgot-password` | **Identical** (200, `ok:true`, "Reset code generated for X") | ✅ No leak |
| `POST /api/auth/send-login-otp` | **Identical** (200, same message shape) | ✅ No leak |
| `POST /api/auth/local/signin` | `NO_ACCOUNT` vs `BAD_PASSWORD` — **distinguishable** | ⚠️ By design |
| `POST /api/auth/local/signup` | **409 `ACCOUNT_EXISTS`** "That email already has an account here. Sign in instead." | ⚠️ By design |

Signin ka distinguishable message enumeration allow karta hai — par **ise harden karna security
theatre hota**, kyunki `signup` ka 409 pehle se wahi information deta hai, aur `appSessionClient.ts`
**deliberately usi 409 par depend karta hai** (`// 409 = the account already exists → sign in instead
of failing the user`) taaki signup-or-signin UX seamless rahe. Uniform message karne se leak band nahi
hota, sirf UX tootta hai. Asli mitigation **rate limiting** hai — jo 12.6.2 me verify ho chuki hai
(20/min per ip+email, 429 fire karta hai).

## 12.6.4 — Baaki 13 endpoints live: sab imaandaar fail karte hain

| Endpoint | Status | Response quality |
|---|---|---|
| `GET /api/health` | 200 | `status: healthy` |
| `GET /api/chat/health` | 200 | `ok:false`, `storageMode:"local"`, `backendConfigured:false` — **khud honestly batata hai** |
| `GET /api/auth/diagnostics` | 200 | Dev me khula by design; production me `devDiagnosticsGate` (pehle se tested) |
| `POST /api/auth/verify-login-otp` (galat code) | 400 | *"Invalid code. (4 attempts remaining)"* — remaining count bhi |
| `POST /api/auth/resend-verification` | 503 | *"Please sign up again to receive a fresh…"* — next step |
| `POST /api/auth/google-session` | 503 | *"Please use email or mobile"* — alternate path |
| `POST /api/auth/phone-session` | 503 | *"Please sign in with your email"* — alternate path |
| `POST /api/tests/:id/submit` | 503 | `code: BACKEND_NOT_CONFIGURED` — machine-readable |
| `GET /api/uploads/signed` (bina path) | 400 | *"A valid object path is required."* |
| `POST /api/ai/smart-revision` | 200 | Real generated plan |

**Ek bhi endpoint jhootha 200 nahi deta, koi 500/crash nahi** — har failure me ya to actionable next
step hai ya alternate path.

---

## Phase 12 ka net result

| | |
|---|---|
| Live endpoints exercised | **~22 of 48 handlers** (saare state-changing auth/delete/OTP/AI/test paths) |
| Endpoint diff | 34 frontend ↔ 45 backend, **0 missing** |
| **Real bugs mile** | **1** — permit burn order (12.3), **fixed + regression-tested + mutation-proven** |
| Same-class sweep | 48 handlers, **0 aur** — reset-password already correct |
| Rate limiting | ✅ verified working (20/min, 429 fires) |
| Enumeration | ✅ forgot-password/login-OTP uniform; signin/signup by design, rate-limited |
| False alarms | 4 — sab probe/methodology bugs, product theek tha |

---

# 🔀 PHASE 13 — `main` ke saath merge: 2 asli product bugs + 3 probe bugs

PR #66 `main` ke saath **CONFLICTING** tha — PR #65 (doosri session) merge ho chuka tha. Clone
**shallow** tha (`origin/main` depth 1), isliye `git merge-base` khaali aa raha tha aur merge
"unrelated histories" bol raha tha. `git fetch --unshallow` ke baad merge-base `2dc220d` mila.

3 files me 5 conflict hunks. Har ek ko **dono side ka kaam preserve** karke resolve kiya — "ours
le lo" wala rasta yahan galat hota.

## 13.1 — 🔴 ASLI BUG: allowlist aur sidebar aapas me disagree kar rahe the

`VIEW_ROLES` (per-role allowlist, PR #65 se) aur `Sidebar` ke nav lists **do alag files me** hain aur
unhe jodne wala kuch nahi tha. Allowlist tighten hote waqt `ai-tools` aur `study-groups` teacher,
parent aur institution_admin se chhoot gaye — jabki `teacherMenuItems`, `parentMenuItems` aur
`institutionMenuItems` wo entries **ab bhi render karte hain**.

`setCurrentView` guarded hai aur denied view ko **chup-chaap** `ROLE_HOME` par bhej deta hai, isliye
natija ye tha:

> Teacher sidebar me "AI Tools" aur "Study Groups" dekhta hai → click karta hai → **kuch hi nahi
> hota** — koi message nahi, wahi Faculty Portal.

TypeScript isse nahi pakadta (dono lists type-safe hain), aur koi existing test bhi nahi — kyunki
koi test sidebar aur allowlist ko **ek saath** nahi dekhta tha. Ye bilkul wahi class hai jo is audit
ki poori jaan hai: dead button.

Audit ne ise pakda: post-merge **15 findings** aayi, jinme se 8 isi se thi (`"Sidebar entry 'AI Tools'
does nothing when clicked"`, `"Study Groups" does nothing`, aur ai-tools ke 4 downstream findings
jahan probe ko AI Tools ki jagah Faculty Portal ka text mila).

**Fix:** `SHARED_TOOLS = ['ai-tools', 'study-groups']` allowlist me add kiya — teacher aur parent
dono ke liye, aur `ai-tools` institution_admin ke liye (jo wo akela extra offer karta hai). Main ka
security intent bilkul barkaraar: koi bhi role doosre role ke **portal** tak nahi pahunch sakta.

**Naya invariant test** `sidebarNavMatchesViewRoles.test.tsx` (6 tests) — asli Sidebar render karke,
har role ke liye **har button actually click** karke, jo views maange jaate hain unhe asli
`isViewAllowedForRole` se check karta hai (`importActual` se dono real, koi copy nahi). Teesra test
ulta direction pin karta hai: cross-role portals abhi bhi fenced hain, yaani fix ne allowlist ko
zyada chouda nahi kar diya.

**Mutation-tested:** fix revert karte hi 4 tests fail, exact dead buttons naam ke saath:
```
parent            → ai-tools, study-groups denied (bounces to parent-mirror)
teacher           → study-groups, ai-tools denied (bounces to teacher-portal)
institution_admin → ai-tools denied (bounces to institution-portal)
```
Cross-role portal guard pass raha (independent invariant) — yaani test tautology nahi.

## 13.2 — 🔴 ASLI BUG: M14 ne teachers ko 4 PLACEBO toggles de diye the

Ye **mere apne earlier fix ka bug** tha, aur merge ne use expose kiya.

M14 ne Notification Preferences block ko `isParent` se `(isParent || isTeacher)` par widen kiya aur
teachers ko chaar **working** toggles diye. Par **nothing in the app reads a teacher's
`notificationPrefs`**:

| key | non-UI references |
|---|---|
| `parentMessage` | **0** |
| `testPublished` | **0** |
| `lowAttendance` | **0** |
| `doubtRaised` | 2 — par dono `notifyParentEvent` me, jo **parent** ke apne profile ko gate karta hai |

Yaani wo switches flip hote the, save hote the, aur **koi behaviour nahi badalte the** — precisely
wahi cheez jo main ke NH2 fix ne parents ke liye hatayi thi (*"the old placebo switch that silently
did nothing when flipped"*).

Aur merge ka side-effect: NH2 ka parent-oriented disabled attendance row ab teachers ko **bhi**
dikhne laga, mere working "Low attendance in my batch" toggle ke saath — duplicate aur contradictory.

**Fix:** M14 ki insight sahi thi (teachers ko silently omit nahi karna chahiye), implementation galat.
Ab teachers ko NH2 wala hi honest treatment milta hai: chaaron alerts **disabled + `(coming soon)` +
title** ke saath — *"Teacher alerts are not wired yet — nothing reads this preference, so it cannot
fire until the app notifies teachers."* Working branch parent-only (jo base aur main dono me tha).
NH2 ka attendance row `isParent` gate me wapas.

**Ek placebo switch se silence behtar nahi hota — par dono se behtar hai ek switch jo saaf keh de ki
wo abhi kaam nahi karta.**

## 13.3 — 3 probe bugs (product theek tha)

**1. `teacher-create-test` ke 5 findings (CRITICAL ×3 + MAJOR ×2) — ek hi missing field.**
Probe ne question publish karne se pehle required **Chapter** field nahi bhara. `validate.ts:194`
sahi refuse karta hai (`⚠️ Chapter is required.`), to question bana hi nahi → picker khaali → test
publish nahi → "storage me nahi likha gaya", "no Preview", "no Delete" — **saare 5 downstream
phantoms**.

Instrument karke confirm kiya: `qText.value="Test-picker question A"` ✓, `option1="opt1"` ✓,
`yearShift="2025"` ✓, par `err="⚠️ Chapter is required."`, `bankNow=0`.

Ye probe pehle **state leakage** ki wajah se pass hota tha: purana boot effect
`setQuestions(prev => …)` karta tha, to test 3.1 ka question 3.2 me leak ho jaata tha. PR #65 ka NC2
change har account ko **uske apne bucket** se reload karta hai (`questions_<id>`) — jo sahi hai — aur
usi ne gap expose kiya. Phase 7 ke paas already yahi pattern + comment tha; 3.2 me wahi lagaya.

Saath me ek **loud setup guard** add kiya: agar bank abhi bhi khaali ho to probe ek explicit
`PROBE SETUP FAILED` finding dekar `return` karta hai, taaki agली baar 5 phantoms ke bajaye 1 asli
wajah dikhe.

**2. "A notification toggle does not switch when clicked"** — probe `boxes.slice(0,6)` par click karke
har ek ke flip hone ki ummeed karta tha, **disabled** boxes ko exclude kiye bina. Ek deliberately
disabled control (jiska title wajah batata ho) "broken" nahi hota. Ab probe enabled/disabled ko
alag karta hai: enabled flip hone chahiye, disabled **khud ko explain** karna chahiye
(`/not available yet|not wired yet|cannot fire|coming soon|unavailable/i`).
Result: `prefs:disabled=4`, **`prefs:disabled-explained=4`**.

**3. "A teacher-authored question is not visible on the PYQ Explorer"** — `pyq` STUDENT_ONLY me hai
aur teacher sidebar use offer hi nahi karta, to role guard teacher ko `teacher-portal` par bounce kar
deta hai. Instrument karke confirm: `url=?view=teacher-portal`, `hasPyqExplorer=false`,
`activeTab=Faculty Overview`. **PYQ Explorer render hi nahi hua** — probe ne khaali screen padh kar
ilzaam data par laga diya. Ab probe bounce detect karta hai aur **use assert karta hai**
(`pyq:teacher-redirected-to-portal`); data wali finding sirf tab jab screen sach me khuli ho.

## 13.4 — Baaki 2 conflicts

- **`AppContext.tsx` import line:** union — main ka `purgeLinkCounterparts` + mera
  `listLocalProfilesByRole`. Dono exported hain aur dono use hote hain.
- **`TeacherDashboard.handleCreateTest`:** main ka version purana tha (`durationMinutes: testDuration`
  raw string, `totalMarks: testMarks` free text, `marksPerQuestion: 4` **hardcoded**). Mere M5/M6/M7
  parse+validate karte hain, aur main ka `setIsPublishing(true)` double-submit guard mere paas nahi
  tha. **Dono rakhe — par order critical tha:** `setIsPublishing(true)` ko saare validation
  early-returns ke **baad** rakha. Pehle rakhte to invalid form par `isPublishing` hamesha ke liye
  `true` reh jaata aur Publish button permanently disabled ho jaata — merge se naya bug paida hota.
  main ka `setTimeout` cleanup bhi rakha kyunki `setIsPublishing(false)` wahi karta hai.
- Merge se `zzprobe2.test.tsx` (scratch probe, disk par likhta tha) wapas aa gaya tha; dobara hataya.

---

# 📊 FINAL GATES — Phase 13 (merge) ke baad

| Gate | Result |
|---|---|
| Main test suite | **93 files / 1059 tests — ALL PASS** (+1 file, +6 tests) |
| Audit phases 1–11 (isolated) | **73 tests — ALL PASS, 0 findings** har severity par |
| `sidebarNavMatchesViewRoles` | **6/6**, mutation-tested |
| `deleteAccountPermitOrder` | **5/5**, mutation-tested |
| `teacherFixVerification` | **13/13** |
| `npx tsc --noEmit` | **clean** |
| `npm run build` (vite + server bundle) | **✓ built in 14.84s**, `dist/server.cjs` ✓ |
| Live server | signup → OTP → deleteToken → DELETE ×2 = **503, 503** (permit survives) |
| Post-merge findings | **15 → 0** |

**Merge ne 15 findings introduce ki thi: 8 ek asli product bug se (allowlist/sidebar drift), 1 ek
doosre asli product bug se (placebo toggles), aur 6 teen probe bugs se. Teeno product fixes lag gaye,
teeno probe gaps band hue, aur 2 naye mutation-tested invariant tests add hue.**

---

# Phase 14 — PR #67 merge reconciliation (dusra merge)

Phase 13 ke commit ke baad workspace ka git history **paanchvi baar** reset hua (HEAD wapas base
`2dc220d` par, 80 files uncommitted — working tree poori intact). History dobara banate waqt pata
chala ki **`main` bhi aage badh chuka tha**: PR #65 ke baad **PR #67** land ho gaya (ek aur session
ka kaam, `32e4cfd`). Clone phir se shallow ho gaya tha, isliye `--unshallow` karke base `2dc220d`
wapas laya, phir `c4ea9a2` (branch tip) + `32e4cfd` (main) dono ke saath merge kiya.

PR #67 ne 5 files me **1552 insertions** kiye the, isliye sirf "apna side le lo" se kaam nahi chalta
tha — **5 files, 18 hunks** ko ek-ek karke resolve kiya gaya.

## 18 conflict hunks ka resolution

| File | Hunks | Faisla |
|---|---|---|
| `src/App.tsx` | 1 | **main ka** `NotFoundView` gate liya (neeche dekhein) |
| `InstitutionDashboard.tsx` | 3 | hunk 1–2 main ka (trim-once + naya length/duplicate-name validation), hunk 3 **union**: mera `id="ib-enrol-batch"` + main ka `effectiveBatch`. Mera `aria-label` **drop** kiya — main ka apna `aria-label="Batch to enrol into"` conflict ke bahar already tha, dono rakhte to duplicate JSX attribute banta |
| `TeacherDashboard.tsx` | 4 | hunk 1–3 **mera** (M5/M6/M7 validation + `setIsPublishing` sahi order + `sayResource`); hunk 4 me M3 ka faisla badla (neeche) |
| `ProfileModal.tsx` | 3 | **mera** — main ki parent list bilkul wahi thi jo mere else-branch me thi, to mera side strict superset tha (teacher ke honest disabled rows + `isParent` gating) |
| `AppContext.tsx` | 7 | hunk 2 **union** (main ka `institutionService` import + mera `canAccessView`; `homeViewForRole` drop — AppContext me kahin use nahi hota tha), baaki **mere** (SHARED_TOOLS + allowlist) |

### App.tsx — C2 par main ka faisla behtar tha
Mera FIX(C2) cross-role `?view=` par `<RoleDeniedView />` dikhata tha. PR #67 ne **wahi guard
independently** land kiya, teen explicit Sets ke saath (`INSTITUTION_VIEWS` / `TEACHER_VIEWS` /
`PARENT_VIEWS`) aur `<NotFoundView />` return kiya. Coverage barabar hai (6+6+4 views, mere prefix
denylist ke samaan), par **404 posture zyada mazboot hai** — wo dusre role ki screen ke *existence*
ko confirm hi nahi karta, jabki mera "denied" screen use naam bata deta tha. Isliye main ka gate
liya, aur `RoleDeniedView.tsx` **delete** kar diya (0 references, 0 tests) saath me `canAccessView`
ka App.tsx import bhi hataya. `canAccessView` AppContext ke popstate guard me abhi bhi use hota hai,
isliye `viewRoute.ts` me bana hua hai. Do stale comments jo `RoleDeniedView` ka zikr karte the unhe
update kiya, aur teen layers ka relation (popstate pre-filter → allowlist effect → App.tsx 404)
likh diya.

## PR #67 ke naye test suite se 2 NAYE asli findings

PR #67 ek **poora naya** test file laya: `institutionViewCoverage.test.tsx` (704 lines) — jo pehle
kabhi mere code ke against chala hi nahi tha. Pehli baar chalane par **5 tests fail** hue. Maine
ye prove karne ke liye ki galti meri hai ya main ki, `32e4cfd` par ek alag worktree banaya: wahan
**11/11 pass** the. Yaani paanchon failures mere merge resolution se the. Phir `git apply` se
AppContext ke 26 hunks ko **binary bisect** kiya (hunks `[0:5]` clean, `[5:10]` me culprit) aur
instrumented probe se asli mechanism pakda.

### Finding A — MAJOR: mera FIX(C1) kisi aur account ki identity clobber kar deta tha
**Symptom:** 4 enrolment tests fail — `Enrolled … into <Batch>` kabhi appear nahi hua, roster `0` raha.

**Root cause (probe se pakda, guess se nahi):** `patchLocalProfileById` par instrumentation lagane par
log aaya `id=user_1789481466700 patchScId=SC-STU-2767`, aur render me `Institute Admin ID:SC-STU-2767`.
Test ka flow hai: `signupConfirmed(admin)` → **student ko sign in** → `boot()` → onboarding wizard me
role `institution_admin` chunna. `boot()` **last signed-in session** restore karta hai, yaani wizard
actually **student ke account** par chal raha tha aur use admin bana raha tha. Jab tak onboarding
registry me kuch likhta hi nahi tha (main), ye dikhta hi nahi tha — registry me wo account `student`
rehata tha aur enrolment chal jaati thi. Mera C1 finished profile **persist** karta hai, isliye
student ki registry row `institution_admin` ban gayi, aur `addStudentToInstitution` ne sahi jawab
diya: *"SC-STU-2767 belongs to a institution_admin account, not a student."*

**Fix — C1 rakha, test ka setup theek kiya (assertions ko chheda nahi):** C1 ko weaken karna galat
hota, kyunki `OnboardingPage` ka apna docstring kehta hai *"Google OAuth returns name/email but NOT
the app role"* — role wizard me chuna jaata hai, aur use persist na karna **role amnesia** hai
(re-login par user wapas student ban jaata). Isliye chaaron tests me `boot()` se pehle
`await signIn('<us test ka admin email>')` add kiya — ab wizard us admin par chalta hai jo test ne
khud banaya tha (aur jise wo banata hi hai, par kabhi use nahi karta tha), aur enrol hone wala
student sach me ek **alag** account hai. Har assertion waisa hi hai; setup ab wahi karta hai jo test
ka naam kehta hai.

### Finding B — M3 ka semantics conflict: main ne nuksaan already theek kar diya tha
**Symptom:** `Active Learners: —` expect karne wala test fail — mera M3 fix `0 Students` dikhata tha.

Mera M3 finding tha ki `institution.totalStudents` **SHARED default institution record** se aata tha,
isliye ek bilkul naye independent teacher ko bhi "learners" dikhte the. PR #67 ne **wahi nuksaan
independently theek kiya** — `isLinkedToInstitution` gating laga kar unlinked teacher ko honest `—`
dikhata hai, aur apne naye suite me use pin kar diya. To main ki semantics rakhi (uska pinned
behaviour regress nahi kiya) aur **mera m12 plural fix uske upar** rakha: template `${n} Students`
ek learner par "1 Students" padhta tha, ab `${n === 1 ? 'Student' : 'Students'}`. Mera
`myLearnerIds`/`myLearners` block ab dead tha, isliye hataya (dead code nahi chhoda), aur
`teacherFixVerification` ke M3/m12 assertions naye behaviour par update kiye — M3 ka **intent**
(koi fabricated count nahi) ab `—` par assert hota hai, aur m12 source-level par pin hai (is file me
source-level assertions ka style pehle se maujood tha).

### Ek low-severity latent observation (documented, change nahi kiya)
`readDemoAccounts()` ek **sign-in filter** lagata hai (`typeof rec.hash === 'string' && typeof
rec.salt === 'string' && rec.profile`). Password check ke liye ye sahi hai, par **5 mutators**
(`patchLocalProfileById`, `rememberLocalPhoneAccount`, `rememberLocalGoogleAccount`,
`purgeLocalAccountRecords`, `purgeLinkCounterparts`) filtered set padh kar **wahi filtered set likh
dete hain** — yaani jinke record me `hash`/`salt` keys hi na hon, wo silently delete ho jaate hain.
Aaj koi writer aisa record banata nahi (phone/Google accounts `hash: ''` likhte hain, aur `typeof ''
=== 'string'` filter pass karta hai), isliye ye latent hai, live nahi. Merge ke beech 6 functions
chedna risk/scope dono badhata, isliye ise sirf document kiya gaya hai — aage ek raw
(unfiltered) read-modify-write helper se theek hona chahiye.

---

# 📊 FINAL GATES — Phase 14 (PR #67 merge) ke baad

| Gate | Result |
|---|---|
| Main test suite | **96 files / 1088 tests — ALL PASS** (+3 files, +29 tests vs Phase 13) |
| `institutionViewCoverage` (PR #67 ka naya suite) | **11/11** (pehle 5 fail the) |
| Audit phases 1–11 (isolated) | **18 files / 81 tests — ALL PASS, 0 findings** |
| `sidebarNavMatchesViewRoles` | **6/6**, mutation-tested |
| `deleteAccountPermitOrder` | **5/5**, mutation-tested |
| `teacherFixVerification` | **13/13** |
| `npx tsc --noEmit` | **clean** (RoleDeniedView delete + import surgery ke baad bhi) |
| `npm run build` | **✓ built in 14.48s**, `dist/server.cjs` 373.4kb ✓ |
| Live server (0.0.0.0:3000) | signup → send-code → verify-code → deleteToken → **DELETE ×2 = 503, 503** (permit survives) |
| Phase 14 findings | **5 → 0** (2 asli product decisions + 1 test-setup flaw + 1 latent observation documented) |

**Net: PR #65 aur PR #67 dono ka kaam is branch me hai, 18 conflict hunks resolve hue, PR #67 ke naye
suite ne jo 2 asli problems pakdayin wo theek huin, aur koi bhi gate red nahi hai.**
