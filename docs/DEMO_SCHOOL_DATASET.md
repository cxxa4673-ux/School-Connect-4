# Demo School — dataset spec (v2.1.9: "hero personas, poora bhara")

> **Where it is built:** `src/lib/demoLocalStore.ts` → `src/lib/demoSchool.ts` →
> `src/lib/demoStudyData.ts` (+ `src/lib/demoStoreSeed.ts` for the Book Store and
> the teacher desk). Everything is generated **in this browser** (≈15 ms,
> deterministic `mulberry32(hash(ownerId))`), stored in a module-level table map
> shaped exactly like Postgres, and read through the normal data layer. No network
> call, no Supabase row. `supabase/DELETE_DEMO_DATA.sql` cleans up rows written by
> the older server-side seeder.

Plan: `docs/DEMO_HERO_PERSONA_PLAN.md`. This document is only the **data** spec —
how much, where, and of what kind.

## The one rule that shapes everything

The demo can only ever *view* four accounts:

| Lens | Persona | Section | What it needs |
|---|---|---|---|
| Student | Student **A** | 11-A (PCM) | every learner tab, deep |
| Parent | Parent **P** | — | two children: A (11-A) and B (8-A) |
| Teacher | Teacher **T** (Arun, Physics) | class teacher of 11-A, 11-B, 12-A | roster, gradebook, register, planner, seller panel |
| Institution | Principal | — | the whole campus: 195 students / 24 staff / 13 sections |

So the generator is **deep for A, B, T and P, and roster-only for the other 193
students**. A previous version filled a study history for twenty classmates who
had no lens to open it — 15 syllabus records, 20 attempts, 40 daily-goal rows and
about 30 MB of duplicated catalogue that no screen could reach. That is gone.

Every number below was read out of `buildDemoSchool()` on 2026-11-01 and is
pinned by `demoSchool.test.ts`, `demoHeroScopes.test.ts`,
`demoCompleteness.test.ts`, `demoHeroTeacher.test.ts`, `demoLearnerLenses.test.tsx`
and `demoLocalStore.test.ts`.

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

**Arun Prakash is the Teacher persona** and the class teacher of **11-A, 11-B and
12-A** — three batches, 45 students. One batch made the gradebook, the register
and the planner look like a single lesson.

### Parents — 130

- 195 students ke liye 130 parents: har teesre student ka ek **sibling** hai.
- The **Parent persona has exactly two children**: A (11-A, the Student persona)
  and B (8-A, parent-lens only). A Class-8 child whose previous parent already
  had two children is moved here, so no other parent is left childless.
- `linked_child_ids` is consistent both ways.

---

## 2. Feature × data — "har tab poori list"

### 2.1 Student lens (Student A)

| Screen | Kya dikhega | Count |
|---|---|---|
| Dashboard | attendance, aaj ke periods, homework, goals, syllabus %, streak | computed; Student A present today, sibling B late |
| Chat | 15 channels: class group, **5 subject-teacher doubts**, family, notice board, **4 parent–teacher** (two about the younger child), peer study | 15 ch / 67 msg |
| Syllabus tracker | **5 subjects × 41 chapters / 204 micro-topics** — Physics 67% · Chemistry 53% · Maths 56% · English 73% · CS 73% | 41 ch |
| Mind Map & Flashcards | 12 decks × 5 cards, 20 due today | 60 cards |
| PYQ | **180** previous-year questions (Physics / Chemistry / Maths, 2019–2026) | 180 |
| Test series | 10 papers visible to Student A (8 series/PYQ + 2 matching campus papers); one opens tomorrow, no draft/closed papers leak to the student | 10 |
| Test history | **24 scorecards**, each with **all five subjects** in different marks | 24 |
| Bookmarks | 24 saved questions, 6 tags, a note on each | 24 |
| Daily goals | **60** — 2 per day × 30 days (streak and trend are real) | 60 |
| Study sessions | 90 blocks over 30 days (heatmap + analytics) | 90 |
| Friends | 14 (12 friends, 2 incoming requests) — the whole 11-A class | 14 |
| Study groups | 4 groups with members, join codes, announcements | 4 |
| Forum | 8 threads / 16 replies, 3 resolved, 1 pinned by faculty | 8 |
| Library | chapter mind map + notes + formula sheet per chapter (PDF papers every 5th) | 120 |
| Book store | 12 listings (free + paid), 4 of them Arun's | 12 |
| My orders | 6 orders: 3 paid, 1 pending, 1 refunded, 1 with a support ticket | 6 |
| AI tools + assistant history | 2 recent sample generations (flashcards + quiz) and 3 archived AI conversations; clearly tagged offline samples | 2 + 3 |

**Report-card rule:** every attempt carries `Physics · Chemistry · Mathematics ·
English · Computer Science`, each with its own marks. No subject is ever 0 (a
blank row) or 100% (a perfect demo teaches nothing). Subject percentages differ
inside the same paper and across papers.

### 2.2 Teacher lens (Arun)

| Screen | Kya dikhega | Count |
|---|---|---|
| Overview | 3 batches, 45 students, today's periods, open doubts, class target | computed |
| Batches / roster | 13 sections, 195 students, class-teacher badges | 195 |
| Gradebook | **18 assignments** (6 per class) inside a campus-wide set of 58 | 58 |
| Attendance | 15 school days × 195 students + a planted week for his 3 batches | 2,925 |
| Timetable | 13 sections × 34 periods/week, clash-free | 442 |
| Tests / question bank | 11 campus papers + 8 practice-series papers; includes upcoming, draft and closed lifecycle examples | 19 / 180 |
| Doubts | 6 subject threads, one resolved | 6 |
| Planner | **36 lesson plans** over four weeks (taught / ready / draft) | 36 |
| Library | every chapter of the two hero classes has notes, maps and formula sheets | 120 |
| Seller panel | 4 listings / 6 orders / 4 reviews / 1 paid payout | 15 |
| Audit | 8 actions: add_student, add_teacher, create_batch, publish_test, move_student, reject_join_request | 8 |

### 2.3 Parent lens (Parent P)

| Screen | Kya dikhega | Count |
|---|---|---|
| Overview | **2 children** with a "Switch child" control, both by NAME | 2 |
| Scorecards | child A 24 attempts · child B 8 attempts, subject-wise break-up | 32 |
| Syllabus (child) | per-subject cards from the child's OWN record (41 or 33 chapters) | 2 records |
| AI reports | report already generated on-device from that child's rows, tagged "Offline estimate" | 2 |
| Chat | child's class teacher (Physics), Maths teacher, family channel, PTM thread | 5 ch |
| Link child | 2 linked (Unlink each) + form for a third | 2 |
| AI tools / Study groups / Test series / Forum / Institutes | sab bhari | — |

### 2.4 Campus console (11 tabs)

| Tab | Kya dikhega | Count |
|---|---|---|
| Overview | 13 batches, 195 students, 24 staff, ~91% attendance | computed |
| Students | 195 enrolled, section-wise | 195 |
| Faculty | 24 staff, subject-wise, 2 non-teaching | 24 |
| Batches | 13 sections, seats, class teacher | 13 |
| Tests | 11 papers (9 published incl. one future-opening, 1 draft, 1 closed) + 3 attempts | 14 |
| Attendance | 15 school days × 195 students; today includes present + late examples in every section | 2,925 |
| Timetable | 13 × 34 periods, clash-free | 442 |
| Public profile | about, facilities, results | 1 |
| Join requests | 3 pending applicant snapshots + 1 rejected history row; no account or private study data is invented for applicants | 4 |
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
| `teacher_assignments` | 58 | 6 per Arun section, 4 elsewhere |
| `teacher_assignment_submissions` | 600 | ~66% submitted |
| `teacher_assignment_marks` | 726 | graded rows, some blank (absent) |
| `tests` | 11 | 9 published (one future-opening), 1 draft, 1 closed |
| `test_attempts` | 3 | seeded school attempts |
| `chat_channels` | 15 | class, 6 doubts, 4 parent–teacher (two about the younger child), family, notice, peer |
| `chat_messages` | 67 | scripted Hinglish-English threads |
| `audit_logs` | 8 | |
| **`syllabus_chapters`** | **74** | shared catalogue for Class 11 + Class 8 only (was 503 across 13 sections) |
| **`student_syllabus_records`** | **2** | Student A + sibling B — nobody else has a lens |
| **`bookmarks`** | 24 | 8 per science subject, with notes and tags |
| **`daily_goals`** | 60 | 2/day × 30 days |
| **`flashcards`** | 60 | 12 decks × 5 |
| **`study_sessions`** | 90 | 30 days × 3 blocks |
| **`study_friends`** | 14 | 12 friends + 2 incoming |
| **`study_groups`** | 4 | members + join codes + announcements |
| **`forum_threads`** | 8 | 16 replies, upvotes |
| **`questions`** | 180 | 3 subjects × 60 |
| **study `tests` / `test_attempts`** | 19 / 60 | 8 practice-series papers + 11 campus lifecycle papers; 24 attempts for A, 8 for B, 2 per classmate |
| **`marketplace_items`** | 132 | 12 shop listings + 120 library uploads |

Not inside the table map (planted through the app's own writers, see
`src/lib/demoStoreSeed.ts`):

| Bucket | Rows | Note |
|---|---|---|
| `sc_store_orders_v1_all` | 6 | 3 paid, 1 pending, 1 refunded, 1 with a support ticket — all sold by Arun |
| `sc_store_reviews_v1_all` | 4 | one per paid order, 4–5★ with written text |
| `sc_store_payouts_v1_<teacher>` | 1 | paid, net of platform fee |
| `sc_teacher_records_<teacher>` | 1 | 36 plans + 3 batches × 5 days of register + class target |
| `aiChatHistory_<persona>` | 3 per viewable persona | Archived, role-relevant offline examples; no live model claims |
| `sc_ai_study_history_<student>` | 2 | Reopenable flashcard and quiz samples in AI Study Tools' Recent shelf |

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
5. **Chat** — scripted threads: class-group homework/PTM reminder, six doubts
   (Physics virtual image, Maths by parts, Chemistry Nernst, CS SQL, English
   notice, Maths matrices), parent–teacher attendance baat, principal
   announcement, family good-night. Membership is by **account id**; the
   School-Connect codes live in `participant_school_connect_ids` for display only.
6. **Papers** — published, scheduled and draft states, real windows.
7. **Assignments** — subject-wise titles, due dates across the last three weeks,
   rubric, late and ungraded submissions.
8. **Money** — 12 store listings, 4 free; six orders, four reviews, one payout,
   written through `storeService`'s own local writers. No payment gateway call.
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
| Real payment gateway calls | orders are local records; no UPI/card intent is created |
| Stored AI report text | report child ke asli rows se compute hoti hai; AI service off hone par "Offline estimate" |
| Study history for classmates | unka koi lens nahi khulta — roster + 2 scorecards is all they get, by design |
| Syllabus for classes 6/7/9/10/12 | wahi reason: nobody can open those classes' learner screens |
| Applicant account data | Join-request rows are privacy-safe snapshots only; no applicant account, phone, scores or private study data is included |

---

## 6. Acceptance (kaise pata chalega ki "bhara hua" hai)

Pinned by tests:

1. **`demoHeroScopes.test.ts`** — exactly two syllabus records; the parent has two
   children; no other student has a goal, card or session; the catalogue covers
   Class 8 + Class 11 only and stays under 200 rows.
2. **`demoCompleteness.test.ts`** — every scorecard carries all five subjects, no
   subject at 0 or 100%, marks differ between subjects and between papers, every
   chapter is partially ticked, and each learner collection is at plan depth.
3. **`demoHeroTeacher.test.ts`** — three batches, 18 assignments, six doubt
   threads, 36 plans, a planted register, and a store seed with paid / pending /
   refunded orders, an open support ticket and a payout.
4. **`demoLearnerLenses.test.tsx`** — student lens: non-zero syllabus, stock in
   the store, threads in chat, chapters with mind maps, PYQ coverage > 0. Parent
   lens: child by name, scorecards, report already on screen.
5. **`demoLensChrome.test.tsx`** — the frame, not the data: the Student and
   Parent rails keep their full navigation inside a demo lens, the strip names
   the persona and promises the real account is untouched, and the learner's
   syllabus badge reads their own record (never the 0% shared catalogue).

Manual check: open each lens, then each tab — no screen may show a zero where a
number is meant to be, and no screen may say "nothing yet" for a feature the
demo school obviously has.

---

## 7. Code map

| File | Kya |
|---|---|
| `src/lib/demoSchool.ts` | pure builder: school, staff, students, parents, timetable, register, assignments, marks, tests, chat, audit, personas |
| `src/lib/demoStudyData.ts` | learner half: syllabus catalogue + hero records, bookmarks, goals, flashcards, sessions, friends, groups, forum, questions, tests, attempts, library/store uploads |
| `src/lib/demoStoreSeed.ts` | orders / reviews / payouts + the teacher's planner and register, written through the app's own writers |
| `src/lib/demoLocalStore.ts` | in-memory Postgres-shaped table map + `demoAppData()` + the plant/clear hooks |
| `src/lib/syllabusProgress.ts` | catalogue + learner's own ticks → the only correct way to read syllabus % |
| `src/lib/demoParentReport.ts` | on-device Progress Guard report for the parent lens |
| `src/lib/demoInstitutes.ts` | 4 demo directory listings + reviews |
| `src/lib/__tests__/demoHeroScopes.test.ts` | who gets depth and who gets a roster |
| `src/lib/__tests__/demoCompleteness.test.ts` | every tab filled, no subject perfect |
| `src/lib/__tests__/demoHeroTeacher.test.ts` | the teacher desk and the store seed |
| `src/lib/__tests__/demoLensRegression.test.tsx` | all four lenses boot and render every screen without the error boundary |
| `src/lib/__tests__/demoLearnerLenses.test.tsx` | student + parent screens have real rows |
| `src/lib/__tests__/demoLensChrome.test.tsx` | the demo strip + the learner sidebar inside a lens |
