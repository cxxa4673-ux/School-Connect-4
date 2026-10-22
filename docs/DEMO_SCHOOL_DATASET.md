# Demo School — dataset spec (v2: "poora school, asli conditions")

> **v2.1.6:** ye dataset ab **browser me** build hota hai
> (`src/lib/demoLocalStore.ts` → `src/lib/demoSchool.ts`) aur Supabase me kuch
> bhi nahi likhta. Neeche diye gaye counts wahi hain — sirf jagah badli hai.
> Purane seed ki safai: `supabase/DELETE_DEMO_DATA.sql`.

Plan: `docs/DEMO_SCHOOL_PLAN.md`. Ye document sirf **data** ka spec hai — kitna, kahan,
kis tarah ka. Target: demo kholte hi **har screen, har tab, har badge** par asli jaisa data
ho — khaali state kahin na dikhe.

Scale (jo code aaj banata hai — `src/lib/demoSchool.ts`, tests me pinned):
**195 students · 13 sections · 24 staff (22 teachers) · 130 parents · ~4,975 rows · 0 uploaded files.**

> Purana plan 200 students / 10 sections ka tha. Jab classes **6–12** kar diye
> gaye (har class ka apna section), numbers badle — ye table ab code se match
> karta hai, plan se nahi. Counts `src/lib/__tests__/demoSchool.test.ts` me
> verify hote hain, isliye doc dobara drift nahi kar sakta.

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

- Batch row: `{ id: 'demo_x_b_6a', name: '6-A', standardClass: 'Class 6', teacherName: <class teacher>, studentCount: 15, schedule: 'Mon–Sat · 8:00–2:10' }`
- `targetExam`: 10 → `CBSE`, 11/12 → `CBSE · JEE` / `CBSE · NEET` / `CBSE · CUET`
- Institution: `<aapke school ka naam> (Demo)`, type `school`, `listing_status: 'off'`,
  about/facilities/results bhari hui (public directory me kabhi nahi).

### Staff — 20

| # | Naam | Role | Designation | Subject |
|---|---|---|---|---|
| 1 | Shalini Verma | institution_admin | principal | — (non-teaching) |
| 2 | Rakesh Menon | institution_admin | vice_principal | — (non-teaching) |
| 3 | Priya Nair | institution_admin | coordinator | — (non-teaching) |
| 4 | Arun Prakash | teacher | pgt | Physics (11–12) |
| 5 | Neha Bansal | teacher | pgt | Physics (11) |
| 6 | S. Ramanathan | teacher | pgt | Chemistry (11–12) |
| 7 | Kavita Joshi | teacher | pgt | Chemistry (12) |
| 8 | Imran Qureshi | teacher | tgt | Maths (9–10) |
| 9 | Ritu Agarwal | teacher | pgt | Maths (11–12) |
| 10 | Debashish Roy | teacher | tgt | Maths (10) |
| 11 | Meenakshi Iyer | teacher | pgt | Biology (11–12) |
| 12 | Ananya Bose | teacher | tgt | English (9–10) |
| 13 | Vikram Shetty | teacher | pgt | English (11–12) |
| 14 | Sunita Yadav | teacher | tgt | Hindi (9–12) |
| 15 | Karan Malhotra | teacher | pgt | Computer Science (11–12) |
| 16 | Sanjay Gupta | teacher | pgt | Accountancy (11–12) |
| 17 | Farah Khan | teacher | pgt | Business Studies (11–12) |
| 18 | Alok Banerjee | teacher | pgt | Economics (11–12) |
| 19 | Rupa Dutta | teacher | pgt | History (11–12) |
| 20 | Joginder Singh | teacher | tgt | Physical Education (9–12) |

Har teacher ke 2–4 batches honge; 9/10 ke har section ka ek **class teacher** (attendance +
register usi ka). Teen admin me se sirf principal ke paas `institution_admin` role ka poora
campus skin hai — VP aur coordinator ke `permissions` kam (C1–C4), jaisa asli school me hota hai.

### Parents — 150

- 200 students, 150 parents: 50 parents ke **2 bachche** (siblings, different sections),
  baaki 1-1.
- `linked_child_ids` dono taraf se sahi; 3 "parent lenses" ke bachche specifically strong /
  average / weak profile wale.
- Har parent ka `notificationPrefs` on, ek parent ka off (edge case dikhe).

---

## 2. Feature × data — "har jagah kuch dikhe"

### 2.1 Student (14 screens)

| Screen | Kya dikhega | Rows |
|---|---|---|
| Dashboard | streak 12 din, 5 goals (3 done), 2 upcoming papers, 3 recent attempts, aaj ka timetable (6 periods), 2 assignments due, attendance 18/20, library quick card | computed |
| Chat | 4 channels: class group, 2 doubt threads (1 resolved, 1 open), 1 teacher DM | 4 ch / 46 msg |
| Syllabus Tracker | 6 subjects × 10 chapters, progress 35–90% | 60 records |
| Mind Map & Flashcards | 1 deck per subject, 10 cards each, 12 due today | 60 cards + 6 maps |
| Revise | weak topics from attempts (3 subjects) | computed |
| Study | 12 study sessions (last 3 weeks), chapter notes | 12 |
| Classrooms Tests | 14 papers (class-targeted) | 14 |
| Test history | 3 attempts: 78%, 64%, 41% with per-question review | 3 |
| Bookmarks | 12 saved questions | 12 |
| Daily goals | 5 goals: 3 done, 2 pending | 5 |
| Friends | 12 friends, 3 incoming requests | 15 |
| Study groups | 3 groups (Physics Doubt Circle, Board 2027, NEET Bio) | 3 |
| Forum | 5 threads, 24 replies | 5 |
| Book store | 16 items, 2 orders, 2 reviews | 18 |
| Library | NCERT catalog (real) + 10 teacher notes | 10 |
| Analytics | computed from attempts + sessions | computed |

### 2.2 Teacher (8 tabs + 5 screens)

| Screen | Kya dikhega | Rows |
|---|---|---|
| Overview | 3 batches, 60 students, aaj 4 periods, 12 open doubts, 6 assignments, avg attendance 91% | computed |
| Batches | 3 batches, roster 60, class teacher badge | 60 |
| Create test | institution bank: 30 questions (Phy/Chem/Maths), 6 papers | 30 + 6 |
| Gradebook | 60 students × 6 assessments | 360 marks |
| Attendance | 20 school days × 60 students, aaj ka register bhara hua | 1,200 |
| Assignments | 6 per batch: 18 assignments, 360 marks, 260 submissions | 638 |
| Plans | planner (local — koi seed nahi) | — |
| Performance | class averages, topper, weak 10, subject-wise | computed |
| Chat / doubts | 12 doubt threads (8 open), replies with teacher resolution | 12 ch / 140 msg |
| Syllabus matrix | 60 students × 6 subjects progress | 360 |
| Seller panel | 4 books (2 paid, 2 free), 6 orders, 4 reviews | 14 |
| Library | 10 notes authored by staff | 10 |

### 2.3 Parent (4 tabs + 6 screens)

| Screen | Kya dikhega | Rows |
|---|---|---|
| Overview | 2 bachche, attendance 90% / 86%, next PTM date, last test 78%, teacher remark | computed |
| AI reports | child ki attempts + sessions se 3 reports | computed |
| Scorecards | child ke 3 attempts, subject-wise break-up | 3 |
| Link child | 2 linked, 1 pending link request | 2 + 1 |
| Chat | 12 parent-teacher threads + 3 principal threads, 6–10 msg each | 15 ch |
| Syllabus (child) | child ka progress mirror | 60 |
| AI tools / Study groups / Forum / Institutes | sab bhari | — |

### 2.4 Campus console (11 tabs)

| Tab | Kya dikhega | Rows |
|---|---|---|
| Overview | 13 batches, 195 students, 24 staff, 91% attendance | computed |
| Students | 195 enrolled, section-wise | 195 |
| Faculty | 24 staff, subject-wise, 2 non-teaching (principal + VP) | 24 |
| Batches | 13 sections, seats, class teacher | 13 |
| Tests | 8 published papers, 3 attempts for the demo student | 11 |
| Attendance | 15 school days × 195 students (Sundays excluded) | 2,925 |
| Timetable | 13 sections × 34 periods/week (Mon–Fri 6, Sat 4), clash-free | 442 |
| Public profile | about, facilities, results, 3 gallery captions (koi photo upload nahi) | 1 |
| Join requests | khaali list — demo visitor koi request nahi bhejta, isliye fake requests nahi | 0 |
| Settings | exams/classes, 13 sections | — |
| Audit | 8 actions: add_student, add_teacher, create_batch, publish_test, move_student, reject_join_request | 8 |

---

## 3. Volume (seed ke waqt)

| Table | Rows | Note |
|---|---|---|
| `profiles` | 370 | 200 students + 150 parents + 20 staff |
| `institution_profile` | 1 | batches/enrolled_students/enrolled_teachers jsonb ke andar |
| `teacher_attendance` | 4,000 | 20 din × 200 |
| `teacher_assignments` | 60 | 6 per section |
| `teacher_assignment_marks` | 1,200 | 60 × 20 |
| `teacher_assignment_submissions` | 820 | ~68% submitted |
| `institution_timetable_slots` | 480 | 10 × 6 × 8 |
| `tests` | 14 | 10 published, 2 scheduled, 2 draft |
| `questions` | 120 | institution-scope |
| `test_attempts` | 600 | 3 per student avg |
| `student_syllabus_records` | 1,200 | 200 × 6 subjects |
| `chat_channels` | 45 | 10 class + 12 doubt + 15 parent + 6 staff/announce + 2 group |
| `chat_messages` | 900 | 20 msg avg, timestamps 3 hafte me phaile |
| `daily_goals` | 600 | 3 per student |
| `bookmarks` | 1,000 | 5 per student |
| `flashcards` | 2,000 | 10 per student |
| `mind_maps` | 200 | 1 per student |
| `study_sessions` | 1,200 | 6 per student |
| `study_friends` | 400 | 2 per student |
| `study_groups` | 20 | 10 groups × 2? (roster jsonb) |
| `forum_threads` | 30 | replies jsonb |
| `marketplace_items` | 16 | 10 notes + 6 books |
| `store_orders` / `store_reviews` | 12 / 14 | |
| `audit_logs` | 40 | `demo_owner` ke saath |
| `join_requests` | 6 | server table |
| **Total** | **≈ 15,600** | ~8–12 MB (jsonb ke saath) |

**Performance target:** seed < 30 s (500-row chunks, 3 parallel streams), delete < 10 s,
status < 200 ms. Deterministic: `mulberry32(hash(ownerId))` — har load par same school,
sirf dates "aaj" ke hisaab se shift hoti hain.

---

## 4. "Real condition" rules (yahi data ko asli banata hai)

1. **Naam** — 140 Indian first names × 60 surnames, gender-balanced, koi duplicate nahi;
   teachers ke saath title (Mr./Ms./Dr.), students ke bina.
2. **Attendance persona** — har student ka fixed pattern: 95% (topper), 88% (normal),
   74% (irregular). Somvaar thoda kharab, last 3 din sab present. Isse register me variety
   dikhti hai, sab 100% nahi.
3. **Marks** — student ka ability percentile (deterministic) → marks usi ke aas-paas ±8.
   Har paper me 2–3 students absent (blank marks), 5 late submissions.
4. **Timetable** — 8 periods × 6 days, teacher clash **zero** (constraint check seed ke baad),
   lab periods double, Saturday half-day (4 periods).
5. **Chat** — scripts topic-wise likhe hue, Hinglish-English mix jaisa asli school group:
   - class group: homework reminder, PTM notice, exam datesheet, "kal sports day hai"
   - doubt: "Sir Q14 me image virtual kyun hai?" → teacher reply → "samajh gaya, thanks sir"
   - parent-teacher: "Aarav ki attendance December me kam thi" → "ji, thoda viral fever tha"
   - principal announcement: half-yearly datesheet, fee deadline, winter break
   - timestamps: 3 hafte me phaile, reply latency 4 min – 6 ghante, unread 2–3
6. **Doubts** — 8 open (aaj/kal ke), 4 resolved (1 hafta purane), subjects teacher ke
   subject se match.
7. **Papers** — Unit Test 2 (done), Half-Yearly (done, results out), Pre-Board 1 (scheduled),
   JEE Main Mock 3 / NEET Mock 2 (11–12), 2 drafts. Windows real: closed ones past me,
   scheduled ones next week.
8. **Assignments** — subject-wise titles ("Ray diagrams worksheet", "Integration practice set
   3", "Hindi essay — विज्ञान और समाज"), due dates last 3 weeks, rubric 4 criteria, 3 late
   submissions, 2 ungraded.
9. **Parents** — 2 siblings wale parents dono bachchon ka data dekhte hain; 1 parent ka
   notificationPrefs off; 1 pending link request (edge case).
10. **Money** — store me 2 paid books (₹149, ₹299) + 2 free notes; 6 orders (2 demo
    students ke), refunds nahi. Koi payment gateway call nahi — demo orders `paid` state me
    seed hote hain.

---

## 5. Kya seed NAHI hoga (jaan-boojh kar)

| Cheez | Kyun |
|---|---|
| Uploaded files (PDF/photo) | 0 files — storage quota, cost aur "demo delete" ko saaf rakhne ke liye. Library notes text (`sections` jsonb) hain, `url: null` |
| Public listing | `listing_status: 'off'` — demo school kisi ko directory me nahi dikhega |
| Payment / payout rows | demo me paisa move nahi hota; orders `paid` seed hote hain |
| AI-generated reports ka stored text | reports screen child ke asli attempts se compute hoti hai (fake AI text nahi) |
| Platform PYQ / NCERT catalog | pehle se real data hai, duplicate nahi |
| Notifications | server apne aap banata hai jab demo chalaya jaye (fake inbox nahi) |

---

## 6. Acceptance (kaise pata chalega ki "bhara hua" hai)

Ek script (`scripts/verify-demo-dataset.mjs`) seed ke baad ye count nikaale aur plan ke
numbers se compare kare:

```
students 200 · sections 10 · staff 20 · parents 150
attendance 4000 · assignments 60 · marks 1200 · submissions 820
timetable 480 · tests 14 · questions 120 · attempts 600
syllabus 1200 · chat 45/900 · goals 600 · bookmarks 1000
flashcards 2000 · sessions 1200 · store 16/12/14 · audit 40
```

Aur teen **visual** checks (browser par, jab Playwright available ho):
1. har role ke har tab par koi na koi number/text ho (empty state 0);
2. register me ek din kholo → 20 me se 2 absent, 1 late dikhe;
3. student lens se chat kholo → doubt thread me teacher ka reply dikhe.

---

## 7. Implementation ke 4 tukde

| Tukde | Kya |
|---|---|
| `src/data/demoSchool/names.ts` | naam pools + deterministic PRNG |
| `src/data/demoSchool/curriculum.ts` | sections, subjects, chapter names (app ke catalog se), paper/assignment titles |
| `src/data/demoSchool/build.ts` | pure functions: `buildSchool(ownerId, now)` → har table ke rows (koi network nahi — 100% testable) |
| `src/server/demoSeed.ts` | rows ko chunked insert + verify + delete (service role) |

Isi wajah se seed ka poora content **unit test** ho sakta hai — bina Supabase ke.
