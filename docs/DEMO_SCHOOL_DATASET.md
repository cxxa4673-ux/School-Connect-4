# Demo School — dataset spec (v2.1.8: "learner lenses bhi bhare hue")

> **Where it is built:** `src/lib/demoLocalStore.ts` → `src/lib/demoSchool.ts` →
> `src/lib/demoStudyData.ts`. Everything is generated **in this browser** (≈13 ms,
> deterministic `mulberry32(hash(ownerId))`), stored in a module-level table map
> shaped exactly like Postgres, and read through the normal data layer. No network
> call, no Supabase row. `supabase/DELETE_DEMO_DATA.sql` cleans up rows written by
> the older server-side seeder.

Plan: `docs/DEMO_SCHOOL_PLAN.md`. This document is only the **data** spec — how
much, where, and of what kind. Target: demo kholte hi **har screen, har tab, har
badge** par asli jaisa data ho; khaali state kahin na dikhe.

Every number below was read out of `buildDemoSchool()` on 2026-10-22 and is
pinned by tests (`src/lib/__tests__/demoSchool.test.ts`,
`demoLocalStore.test.ts`, `demoLearnerLenses.test.tsx`).

**349 profiles · 195 students · 13 sections (classes 6–12) · 24 staff · 130 parents**

---

## 1. School structure

| Class | Sections | Students | Stream |
|---|---|---|---|
| 6 | 6-A | 15 | general |
| 7 | 7-A | 15 | general |
| 8 | 8-A | 15 | general |
| 9 | 9-A, 9-B | 15 + 15 | general |
| 10 | 10-A, 10-B | 15 + 15 | general (board year) |
| 11 | 11-A, 11-B, 11-C | 15 × 3 | PCM · PCB · Commerce |
| 12 | 12-A, 12-B, 12-C | 15 × 3 | PCM · PCB · Commerce |

- Institution: `<school> (Demo)`, type `School`, city Kolkata, established 1998,
  about/facilities/results filled in, 13 batches with class teachers.
- **Public listing:** the demo school has a listing **inside the demo only**
  (`src/lib/demoInstitutes.ts`). Real directories never see it, because a demo
  school has no `institution_profile` row.

### Staff — 24 (22 teaching)

| # | Naam | Role | Designation | Subject |
|---|---|---|---|---|
| 1 | Shalini Verma | institution_admin | principal | — (non-teaching) |
| 2 | Rakesh Menon | institution_admin | vice_principal | — (non-teaching) |
| 3–4 | Arun Prakash, Neha Bansal | teacher | pgt / pgt | Physics |
| 5–6 | S. Ramanathan, Kavita Joshi | teacher | pgt / pgt | Chemistry |
| 7–9 | Imran Qureshi, Ritu Agarwal, Ravi Shankar | teacher | tgt / pgt / tgt | Mathematics |
| 10–11 | Debashish Roy, Pooja Nair | teacher | tgt / tgt | Science (+ Physics for 11–12) |
| 12 | Meenakshi Iyer | teacher | pgt | Biology |
| 13–15 | Ananya Bose, Vikram Shetty, Anjali Dutta | teacher | tgt / pgt / tgt | English |
| 16–17 | Sunita Yadav, Mohan Lal | teacher | tgt / tgt | Hindi (+ Social Science / Sanskrit) |
| 18 | Gita Krishnan | teacher | tgt | Sanskrit |
| 19 | Sneha Pillai | teacher | tgt | Social Science |
| 20–21 | Karan Malhotra, Tarun Bhatt | teacher | pgt / tgt | Computer Science |
| 22–23 | Sanjay Gupta, Farah Khan | teacher | pgt / pgt | Accountancy / Business Studies |
| 24 | Alok Banerjee | teacher | pgt | Economics |

Har section ka ek **class teacher** (attendance + register usi ka), teacher
subjects ke hisaab se rotate karke. Sirf principal ke paas poora campus skin hai;
VP/coordinator ke permissions kam — jaisa asli school me hota hai.

### Parents — 130

- 195 students ke liye 130 parents: har teesre student ka ek **sibling** hai, isliye
  ~65 parents ke 2 bachche hain. Demo parent persona unhi me se ek hai.
- `linked_child_ids` dono taraf se sahi; family channel dono bachchon ke liye same.

---

## 2. Feature × data — "har jagah kuch dikhe"

### 2.1 Student lens

| Screen | Kya dikhega | Count |
|---|---|---|
| Dashboard | attendance 13/15, aaj ke 4 periods, 3 homework (2 pending), 1/2 goals done, syllabus **57% · 279/490**, streak 4 din | computed |
| Chat | 9 channels: class group, 3 teacher doubts (1 resolved), family, notice board, 2 parent-teacher, peer study | 9 ch / 39 msg |
| Syllabus tracker | 6 subjects × NCERT chapters, own ticks overlaid (57%) | 5 records / 490 topics |
| Mind Map & Flashcards | every chapter has a concept map + notes; 11 due cards | 16 cards / 155 maps |
| Revise | 29 chapter decks, formulas, short notes, mistake notebook | computed |
| PYQ | 90 questions (Physics/Chemistry/Maths, 2019–2026), filters, bookmarks | 90 |
| Book store | 12 listings (free + paid) by this school's teachers | 12 |
| Classrooms Tests | 8 published school papers + 18 study tests | 26 |
| Test history | 15 scorecards with per-question review | 15 |
| Bookmarks | 10 saved questions with notes + 6 tags | 10 |
| Daily goals | 14 (2 per day × 7 days); streak and today's progress are real | 14 |
| Friends | 9 entries (8 friends, 1 outgoing request) | 9 |
| Study groups | 3 groups with members, join code, announcements | 3 |
| Forum | 4 threads with replies and upvotes | 4 |
| Analytics | readiness, heatmap (83h58m over 182 days), 19 blocks, **PYQ coverage 33% of 90** | computed |
| Library | 499 resources: NCERT + 155 concept maps + 185 notes + 90 formula sheets | 499 |
| Institute directory | 4 demo listings (this school + 3 coachings), verified + self-listed | 4 |

### 2.2 Teacher lens

| Screen | Kya dikhega | Count |
|---|---|---|
| Overview | 2 batches (11-A, 12-A), 30 students, aaj ke periods, open doubts, avg attendance | computed |
| Batches / roster | 13 sections, 195 students, class-teacher badges | 195 |
| Gradebook | 52 assignments, 629 marks, 502 submissions | 1,183 |
| Attendance | 15 school days × 195 students (Sundays excluded) | 2,925 |
| Timetable | 13 sections × 34 periods/week, clash-free | 442 |
| Tests / question bank | 8 papers + 90 chapter questions | 98 |
| Doubts | 3 student↔teacher channels, one resolved | 3 ch |
| Library | every chapter of every class has notes + maps + formula sheets | 378 uploads |
| Seller panel | 12 listings (2 free), ratings, downloads | 12 |
| Audit | 8 actions: add_student, add_teacher, create_batch, publish_test, move_student, reject_join_request | 8 |

### 2.3 Parent lens

| Screen | Kya dikhega | Count |
|---|---|---|
| Overview | 2 linked children (names from the roster), attendance, last test, next PTM, teacher remark | computed |
| AI reports | report **already generated** on-device from the child's rows, tagged "Offline estimate" + Regenerate + PDF + Share | computed |
| Scorecards | the child's 15 attempts, subject-wise break-up | 15 |
| Link child | 2 linked (Unlink each), form for a third, honest demo message on refresh | 2 |
| Chat | child's class teacher + Maths teacher + family channel with a real transcript | 3 ch |
| Syllabus (child) | per-subject cards, **56% · 275/490** | 5 records |
| AI tools / Study groups / Test series / Forum / Institutes | sab bhari | — |

### 2.4 Campus console (11 tabs)

| Tab | Kya dikhega | Count |
|---|---|---|
| Overview | 13 batches, 195 students, 24 staff, ~91% attendance | computed |
| Students | 195 enrolled, section-wise | 195 |
| Faculty | 24 staff, subject-wise, 2 non-teaching | 24 |
| Batches | 13 sections, seats, class teacher | 13 |
| Tests | 8 published papers, 3 seeded attempts | 11 |
| Attendance | 15 school days × 195 students | 2,925 |
| Timetable | 13 × 34 periods, clash-free | 442 |
| Public profile | about, facilities, results | 1 |
| Join requests | khaali — demo visitor koi request nahi bhejta, isliye fake request nahi | 0 |
| Settings | exams/classes, 13 sections | — |
| Audit | 8 actions | 8 |

---

## 3. Volume (what `buildDemoSchool()` returns today)

| Table / collection | Rows | Note |
|---|---|---|
| `profiles` | 349 | 195 students + 130 parents + 24 staff |
| `institution_profile` | 1 | batches / enrolled_students / enrolled_teachers inside |
| `institution_timetable_slots` | 442 | 13 sections × 34 periods/week |
| `teacher_attendance` | 2,925 | 15 school days × 195 students |
| `teacher_assignments` | 52 | 4 per section |
| `teacher_assignment_submissions` | 502 | ~66% submitted |
| `teacher_assignment_marks` | 629 | graded rows, some blank (absent) |
| `tests` | 8 | published + scheduled |
| `test_attempts` | 3 | seeded school attempts |
| `chat_channels` | 9 | 1 class, 3 student-teacher, 2 parent-teacher, 1 announcement, 1 peer, 1 family |
| `chat_messages` | 39 | scripted Hinglish-English threads |
| `audit_logs` | 8 | |
| **`syllabus_chapters`** | 503 | shared NCERT catalogue (never carries ticks) |
| **`student_syllabus_records`** | 15 | one per learner with own progress |
| **`bookmarks`** | 10 | |
| **`daily_goals`** | 14 | 2/day × 7 days |
| **`flashcards`** | 16 | |
| **`study_sessions`** | 45 | 30 days of study blocks |
| **`study_friends`** | 9 | 8 friends + 1 outgoing |
| **`study_groups`** | 3 | members + join codes |
| **`forum_threads`** | 4 | replies + upvotes |
| **`questions`** | 90 | 3 subjects × 30 |
| **study `tests` / `test_attempts`** | 18 / 29 | 15 for the demo student |
| **`marketplace_items`** | 378 | 12 shop listings + 366 library uploads |

`student_syllabus_records` is the ONLY place a learner's ticks live
(`src/lib/syllabusProgress.ts` merges them over the catalogue). Deriving a
percentage straight from `syllabus_chapters` is always 0% — that was the bug.

---

## 4. "Real condition" rules (yahi data ko asli banata hai)

1. **Naam** — Indian first names × surnames, gender-balanced, deterministic per
   owner. Har load par same school; sirf dates "aaj" ke hisaab se shift hoti hain.
2. **Attendance** — har student ka fixed ability pattern; isliye register me
   variety dikhti hai, sab 100% nahi.
3. **Marks** — student ke ability percentile ke aas-paas; kuch papers me absent
   (blank marks), kuch late submissions.
4. **Timetable** — 8 periods × 6 days, teacher clash **zero**, Saturday half-day.
5. **Chat** — scripted threads: class group homework/PTM reminder, doubt
   "Q14 me image virtual kyun hai?" → teacher reply → "samajh gaya, thanks sir",
   parent-teacher attendance baat, principal announcement, family good-night.
   Membership is by **account id**; the School-Connect codes live in
   `participant_school_connect_ids` for display only.
6. **Papers** — published, scheduled and draft states, real windows.
7. **Assignments** — subject-wise titles, due dates across the last three weeks,
   rubric, late and ungraded submissions.
8. **Money** — 12 store listings, 2 free; orders/reviews live in the store
   service. No payment gateway call in the demo.
9. **Mind maps** — a real image per chapter, drawn as an inline SVG data URL
   (renders in the same viewer and zooms like an uploaded file, needs no storage).
10. **Parent report** — computed on-device from the child's own attempts and
    syllabus ticks (`src/lib/demoParentReport.ts`), always tagged
    `source: 'local'` with a note saying the AI service is off in the demo.

---

## 5. Kya demo me NAHI hota (jaan-boojh kar)

| Cheez | Kyun |
|---|---|
| Uploaded PDF/photo files | demo has no storage bucket; library notes are text (`sections`), maps are SVG data URLs |
| Real public directory rows | demo school kabhi platform directory me nahi jaata; 4 listings demo ke andar hi rehti hain |
| Payment / payout rows | demo me paisa move nahi hota |
| Stored AI report text | report child ke asli rows se compute hoti hai; AI service off hone par "Offline estimate" |
| Duplicate PYQ / NCERT catalog | pehle se real data hai; demo sirf 90 sample questions add karta hai |
| Fake join requests | koi visitor request nahi bhejta, isliye list khaali rehti hai |

---

## 6. Acceptance (kaise pata chalega ki "bhara hua" hai)

Pinned by `src/lib/__tests__/demoLearnerLenses.test.tsx`:

1. student lens — dashboard has non-zero syllabus, book store has stock, chat
   lists threads, mind maps have chapters, analytics PYQ coverage > 0;
2. parent lens — child is linked **by name** (not `SC-STU-…`), scorecards exist,
   report is already on screen and tagged "Offline estimate";
3. institute directory — 4 listings, both badge states;
4. `buildDemoProgressReport` — counts the ticks, names the weakest subject, and
   says "no attempts" honestly when there are none.

Manual check: open each lens, then each tab — no screen may show a zero where a
number is meant to be, and no screen may say "nothing yet" for a feature the
demo school obviously has.

---

## 7. Code map

| File | Kya |
|---|---|
| `src/lib/demoSchool.ts` | pure builder: school, staff, students, parents, timetable, register, assignments, marks, tests, chat, audit, personas |
| `src/lib/demoStudyData.ts` | learner half: syllabus catalogue + own records, bookmarks, goals, flashcards, sessions, friends, groups, forum, questions, tests, attempts, library/marketplace uploads |
| `src/lib/demoLocalStore.ts` | in-memory Postgres-shaped table map + `demoAppData()` |
| `src/lib/syllabusProgress.ts` | catalogue + learner's own ticks → the only correct way to read syllabus % |
| `src/lib/demoParentReport.ts` | on-device Progress Guard report for the parent lens |
| `src/lib/demoInstitutes.ts` | 4 demo directory listings + reviews |
| `src/lib/__tests__/demoLensRegression.test.tsx` | all four lenses boot and render every screen without the error boundary |
| `src/lib/__tests__/demoLearnerLenses.test.tsx` | student + parent screens have real rows (the file above) |
