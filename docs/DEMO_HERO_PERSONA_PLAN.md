# Demo 2.0 — "Sirf jo dikhta hai, usi me 100%" (v2 plan)

> Status: **SHIPPED in v2.1.9**. Code: `src/lib/demoStudyData.ts` (hero scopes),
> `src/lib/demoSchool.ts` (three Arun batches, 5 subject DMs, 18 assignments),
> `src/lib/demoStoreSeed.ts` (store orders/reviews/payouts + planner/register).
> Tests: `demoHeroScopes` · `demoCompleteness` · `demoHeroTeacher`.
> Version rollback target: tag **v2.1.8**.

---

## 1. Aapka plan (jaisa maine samjha)

| Aapne kaha | Plan me kaise utra |
|---|---|
| "har feature 100% use kro" | Har tab ke liye ek **completeness contract** — neeche §3. Tab khulta hai to uski **poori** list bhari milti hai, aadhi nahi. |
| "result aaya hai to sare subject ka result bnana hai, ye nahi ki sare subject me 100%" | Result me **saare 5 subject** ke marks honge, par marks **asli jaisa varied** (Phy 82%, Chem 74%, Maths 68%, Eng 88%, CS 91%) — koi bhi 100% nahi. Ye rule **har** tab par lagega. |
| "parents me zaroori nahi ki ek hi bachcha ho" | Parent ke **2 bachche** (child A = student lens persona, child B = sirf parent lens me dikhta hai). |
| "school me bhot se teacher/student hote hain, school role me sab dikhe" | Institute lens **195 students / 24 staff / 13 sections** — jaisa hai waisa hi. |
| "par hum switch karke sabko dekh nahi sakte — ek hi student, ek hi teacher, ek hi parent" | **Sirf 4 viewable personas** ko gehra data. Baaki sirf **roster**. |
| "to kyu na usi role me data bhare jo dekhenge — storage bhi kam" | Deep data **3.5 logon** ka (student A, student B, teacher, parent). Baaki 193 students + 23 staff ka **sirf record**, study data nahi. |

**Ek line me:** *jitna screen par dikhta hai utna hi data banega — aur jo banta hai wo 100% hoga.*

---

## 2. Depth matrix — kis ko kitna data

| Persona | Kaun | Deep data? | Kya milta hai |
|---|---|---|---|
| **Student A** (hero) | 11-A PCM JEE — student lens | **Poora (100%)** | Saare 18 learner features (§3.1) |
| **Student B** (sibling) | 8-A — sirf parent lens se dikhta hai | **Aadha (parent-visible)** | scorecards, syllabus, attendance, assignments+marks, teacher remark, chat |
| **Teacher T** (hero) | Arun Prakash — Physics, class teacher 11-A, 3 batches | **Poora (100%)** | Saare 12 teacher features (§3.2) |
| **Parent P** | A + B ka parent | **Poora (100%)** | 2 children, report, 4 chats, link tab |
| **Baaki 193 students** | school roster | **Sirf record** | naam, SC-ID, roll, class/section, guardian, marks, attendance — jo gradebook/register/console ko chahiye |
| **Baaki 23 staff** | school roster | **Sirf record** | naam, designation, subject, timetable periods, class-teacher |
| **Admin** | Principal (institute lens) | **Poora school** | 195 / 24 / 13 sections / audit / fees — jaisa hai |

> **Rule:** "sab students/teachers ka data" = institute lens me **sab ka record**.
> "Deep data" = sirf un logon ka jinka **role hum kholte hain**.

---

## 3. Feature completeness contract — "100%" ka matlab

### 3.1 Student lens (Student A) — 18 screens

| # | Screen | "100% bhara" ka matlab |
|---|---|---|
| 1 | Dashboard | attendance 13/15 · aaj ke 4 periods · 4 homework (2 pending + marks) · **5 subject ka syllabus %** · 2/2 goals · streak · next test · faculty card |
| 2 | Chat | 11 channels / ~90 msg — class group, **5 subject teacher DM**, 3 doubts (2 open, 1 resolved), family, notice board, peer |
| 3 | Syllabus | 11-A ke **41 chapters**, har chapter ke 5 topic ticked, **per-subject %** (Phy 62, Chem 58, Maths 55, Eng 70, CS 74) → overall ~60% |
| 4 | Mind Maps | 11-A ke **har** chapter ka map (41) — picker me koi chapter khaali nahi |
| 5 | Flashcards | **60 cards, 12 decks** (ek per chapter group), 18 due, 22 mastered, review history |
| 6 | Revise | weak topics attempts se, **41 formula sheet**, mistake notebook 12 entries, 29 chapter decks |
| 7 | PYQ | **180 questions** (3 × 60), 11-A ke chapters, 2019–2026, 40 solved, filters sab kaam |
| 8 | Test series | **14 papers** — 6 classroom (11-A), 4 JEE mock, 2 PYQ set, 2 custom; published/scheduled/draft |
| 9 | Test history | **24 scorecards**, 6 mahine, **har scorecard me 5 subject ka split** + percentile + per-question sheet |
| 10 | Analytics | 24 attempts, 90 sessions, 60-din heatmap, PYQ coverage 45% of 180, accuracy trend |
| 11 | Bookmarks | **24** — 6 per subject, 5 tags, notes |
| 12 | Daily goals | **60 (30 din × 2)** — pichhle 29 din complete, aaj 1 done + 1 adhoora |
| 13 | Friends | **15** — 12 friends, 2 incoming, 1 outgoing |
| 14 | Study groups | **4 groups** — members, join code, announcement, group chat |
| 15 | Forum | **8 threads / 26 replies** — upvotes, accepted answer, apna doubt |
| 16 | Book store | 12 listing + **2 order + 2 review + 1 refund case**; kharida book library me khulta |
| 17 | Library | **~220** — NCERT 11-A + 41 maps + 41 notes + 30 formula sheets + 12 revision papers |
| 18 | AI tools | 2 saved AI study set + 3 AI chat history |

### 3.2 Teacher lens (Teacher T) — 12 screens

| # | Tab | "100% bhara" ka matlab |
|---|---|---|
| 1 | Overview | 3 batches · 45 students · aaj 3 periods · 5 open doubts · 2 assignments due · avg attendance 91% |
| 2 | My Batches | 3 sections × 15 = **45**, class-teacher badge (11-A), topper + weak list |
| 3 | CBT Studio | **180 Physics questions** chapter-wise + **8 papers** (3 published, 2 scheduled, 1 draft, 2 PYQ) |
| 4 | Gradebook | **45 students × 8 assessments**, 2 absent, 1 late, **har student ka 8/8** |
| 5 | Attendance | **3 sections × 15 din**, aaj ka register bhara, 2 absent + 1 late |
| 6 | Assignments | **18 (6 per class)**, 45 submissions, 8 ungraded, 4 rubric criteria |
| 7 | Plans | **4 hafte ka planner** — har period ka topic + homework |
| 8 | Performance | class avg, topper, weak-10, subject-wise, attempt trend |
| 9 | Doubts / chat | **8 doubt threads** (5 open, 3 resolved) + 3 parent threads + 3 class groups |
| 10 | Seller panel | **4 apni books** (2 paid, 2 free) + 6 orders + 4 reviews + 1 payout |
| 11 | Library uploads | **18 apne** Physics uploads (notes + maps + papers) |
| 12 | Syllabus matrix | 3 sections × Physics — chapter-wise, har cell bhara |

### 3.3 Parent lens (Parent P) — 4 tabs

| Tab | "100% bhara" ka matlab |
|---|---|
| Overview | 2 bachche (A 11-A, B 8-A), dono ka attendance + last test + next PTM + teacher remark, **switch child** chalta hai |
| AI reports | dono bachchon ke liye report; A ka report 5-subject split se, "Offline estimate" tag, PDF + Share |
| Scorecards | A ke 24 + B ke 8 attempts, **har ek me saare subject** |
| Link child | 2 linked (Unlink), 1 pending request (edge case) + honest demo note |
| Chat | A: class teacher + 3 subject teacher; B: class teacher; + family channel = **5 threads** |
| Syllabus | A 60%, B 8-A ke 6 subject — per-subject cards |

### 3.4 Institute lens — jaisa hai waisa (record, deep data nahi)

Overview · Students 195 · Faculty 24 · Batches 13 · Tests 8 · Attendance 2,925 · Timetable 442 · Public profile · Join requests · Settings · Audit 8.

---

## 4. Cross-role link map — "ek record, chaar jagah"

Yahi dikhata hai ki features aapas me **kaise jude** hain. Har row **ek hi jagah** banti hai, baaki screens use **padhti** hain (duplicate nahi):

| Ek record | Student lens | Teacher lens | Parent lens | Admin lens |
|---|---|---|---|---|
| **CBT attempt** (student A, Physics UT-2) | Test history scorecard + analytics + PYQ coverage | Gradebook cell + performance graph + doubt context | Scorecard + report ka "latest paper" | Tests tab → 1 attempt count |
| **Assignment + marks** | Dashboard homework card + marks | Assignments tab + submission | Overview "last homework" | — |
| **Attendance row** | Dashboard present/absent | Attendance register | Overview attendance % | Console attendance 91% |
| **Syllabus tick** | Syllabus % + dashboard card | Syllabus matrix (student A ka cell) | Child syllabus tab | — |
| **Doubt message** | Chat thread | Doubts queue + reply | — | — |
| **Store order** | Meri Study me book | Seller panel (order list) | — | — |
| **Test paper** | Test series list | CBT Studio | Child's scorecard me naam | Tests tab |

**Implement:** ek hi generator se rows banao aur har screen ko wahi row padhne do (jo abhi ho raha hai) — bas **naye records sirf hero ke liye** banenge, isliye link tootega nahi aur storage bachega.

---

## 5. Storage — kitna bachega

| Cheez | Abhi | Plan ke baad |
|---|---|---|
| Test attempts | 29 | **34** (A 24 + B 8 + school 2) |
| Syllabus records | 15 | **2** (A + B) |
| Daily goals | 14 | **60** (sirf A) |
| Flashcards | 16 | **60** (sirf A) |
| Study sessions | 45 | **90** (sirf A) |
| Friends / groups / forum | 9 / 3 / 4 | **15 / 4 / 8** (sirf A) |
| Bookmarks | 10 | **24** (sirf A) |
| Mind maps + notes + sheets | 378 (sab classes) | **~220** (11-A + 12-A ke liye) |
| Questions | 90 | **180** |
| Roster (profiles) | 349 | **349** (wahi) |
| Attendance / marks | 2,925 / 629 | **wahi** — teacher + console ko chahiye |

**Net:** learner rows ~2× gehre **par** 194 students ka duplicate data zero — total JSON ~35% halka, build time 13 ms → ~9 ms. Screen par **zyada** dikhega, memory me **kam**.

---

## 6. Code me kahan lagega

| File | Kya |
|---|---|
| `src/lib/demoStudyData.ts` | **Rewrite** — `buildHeroStudent(A)` + `buildSibling(B, parent-only depth)`; sab counts §3 ke hisaab se |
| `src/lib/demoSchool.ts` | Teacher T ke 3 batches, **5 subject teacher** (11-A), parent ↔ 2 children, 11-A + 12-A syllabus, 6 assignments/class, B ka 8-A record |
| `src/lib/demoLocalStore.ts` | Naye tables: `store_orders`, `store_reviews`, `store_payouts`, `teacher_plans` |
| `src/lib/demoInstitutes.ts` | Counts hero model se sync |
| `src/components/dashboard/ParentDashboard.tsx` | 2 children + per-child report (abhi switch-child UI hai, sirf data chahiye) |
| `src/lib/syllabusProgress.ts` | 2 records — lookup simple |
| `src/lib/__tests__/demoLearnerLenses.test.tsx` | Naye volumes pin |
| `src/lib/__tests__/demoSchool.test.ts` | Channel/assignment counts update (195/24/13 wahi) |
| `docs/DEMO_SCHOOL_DATASET.md`, `README.md` | Naye numbers |

**Design rule:** generator 4 functions me tootega — `buildRoster()`, `buildHeroStudent()`, `buildSibling()`, `buildHeroTeacher()`. Isse "kaun kya dekhta hai" code me hi saaf rahega.

---

## 7. Naye tests (contract pin karenge)

1. `demoHeroScopes.test.ts` — **A ke saare learner rows ka owner A hi hai**; koi doosra student id leak na ho. B ke rows sirf parent-visible.
2. `demoCompleteness.test.ts` — **har attempt me saare 5 subject** ka `subjectScores`; koi subject 100% na ho (score < max); evidence ke liye comment.
3. `demoHeroTeacher.test.ts` — T ke 3 batches, 45 roster, 4 listings, 18 uploads, 8 doubts, 8 papers.
4. `demoLearnerLenses.test.tsx` (update) — A: 24 scorecards, 60%, 11 channels; P: 2 children, 5 threads.
5. `demoSchool.test.ts` (update) — naye counts.
6. Full suite + build + `check:demo-purge` + `check:schema`.

---

## 8. Confirm karne wali cheezein (defaults)

| # | Sawaal | Default |
|---|---|---|
| 1 | Hero student | **11-A, PCM, JEE Main** |
| 2 | Hero teacher | **Arun Prakash (Physics)**, 11-A class teacher, 11-A + 11-B + 12-A |
| 3 | Parent ke bachche | **2** — A (11-A, student lens) + B (8-A, sirf parent lens) |
| 4 | Institute roster | **195 students / 24 staff** — poora, jaisa hai |
| 5 | Baaki 193 students | **sirf roster + marks + attendance**, koi attempt/syllabus/goal nahi |

Bas "kro" bol dein to ye plan ek hi phase me lagega. Kuch badalna hai to number bata dein.

---

## 9. Kaam ka breakdown (~4.5 ghante, ek PR)

| Step | Kaam | Time |
|---|---|---|
| 1 | Generator 4 layers me todna | 40 min |
| 2 | Student A ke 18 features (5-subject results, 60 goals, 60 cards…) | 75 min |
| 3 | Student B (parent-only depth) + parent 2-child | 30 min |
| 4 | Teacher T (batches, gradebook, seller, planner, 8 doubts) | 60 min |
| 5 | Tests (5 naye) + docs + full suite + build | 60 min |
| 6 | PR + merge + tag **v2.1.9** | 10 min |

---

## 10. Risk / dhyan

1. **Roster vs deep data ka farak** code me saaf rakhna — teacher ka gradebook roster par chalta hai, isliye roster kabhi nahi hatega.
2. **Chat membership account-id par** — SC-ID kabhi `participantIds` me nahi (v2.1.8 ka bug wapas na aaye).
3. **Syllabus %** sirf `student_syllabus_records` se — shared catalogue se kabhi nahi.
4. **Pinned counts** tests me update — warna suite red.
5. **"Har result me saare subject"** ka rule generator me enforced hoga, test se pinned — taaki aage koi aadha result na bana de.
