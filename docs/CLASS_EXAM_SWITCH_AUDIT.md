# Class / Exam switch — kahan content update nahi hota (audit)

> **Status: FIXED** (branch `arena/f7a81a65-school-connect-4`). Neeche har item ke saath fix ka summary:
> - A1–A3 → `trackRules.effectiveExamFor` + `AppContext.updateStudentTrack`; ProfileModal/AuthCard/Onboarding class-gate; Class 1–8 = Boards.
> - A4 → `subjectScope` class-aware (Class ≤10 → Science + Mathematics).
> - B1–B7 → Library/NCERTHub/MindMap/StudyHub profile-change par resync; PYQExplorer exam change par home; ShortNotes/Formula class chips data se; AI greeting exam change par refresh.
> - C1–C7 → `examMatches` me Boards/CBSE family; saare strict `===` → `examMatches`; `examsCompatible` bhi usi normaliser par.
> - D1–D7 → SyllabusTracker + Dashboard exam filter; dropdown `availableExams` se; ShortNotes/Formula/RevisionHub `k.exams` filter (`lib/knowledgeScope.ts`); RevisionHub seed per-exam; Analytics exam-wise attempts; weak pack exam-scoped.
> - E (data gap) → code se nahi bharta; ab un screens par honest notice dikhta hai, content hide nahi hota.
> Tests: `src/lib/__tests__/classExamSwitch.test.ts`.
>
> **Follow-up fix (2026-10-11, branch `arena/538140d2-school-connect-4`)** — user report:
> *"exam change karne par Revision section ka koi content change nahi hota"* (admin-added exam,
> jaise IIT JAM). Us waqt E ka "honest notice" **dekhta tha par chhupata nahi tha**: bundle me
> exam tag na hone par `knowledgeExamFilter` `covered: false, matches: () => true` deta hai, i.e.
> JEE Main / JEE Advanced / WBJEE / IIT JAM sab ek hi 29 chapter decks dikhate the.
> Ab revision content ka scope `src/lib/examChapterScope.ts` (hook `useExamChapterScope`) se aata hai:
> `bundle` (exam ke tags) → `bank` (exam ke question bank ke chapters) → `syllabus` (published
> syllabus) → warna `none` = **zero chapters + honest notice + explicit "general JEE/NEET material"
> opt-in** (`src/components/study/ExamScopeNotice.tsx`). Mistake Notebook ka trap list bhi pehle
> exam-agnostic tha — ab wahi scope lagta hai. Seed/import sirf exam ke apne chapters ke liye hota hai.
> Tests: `src/lib/__tests__/revisionExamScope.test.tsx` (component), `src/lib/__tests__/revisionExamSwitch.test.tsx`
> (real app + navbar exam switch), plus `classExamSwitch.test.ts` me `examChapterScope` cases.
>
> **Round 2 (2026-10-11, wahi branch)** — user: *"puri website me bhi ho sakta hai"*. Revision ke baad
> baaki chapter-wale surfaces bhi exam-scoped kiye: `StudyHub` (Explore), `Library` (School Library),
> `MapsWithCards` chapter decks, `MindMapView` subject chips, aur `ncertSubjectsForClass` (ab
> `subjectsForExam` se admin-added exams ke liye bhi sahi subject set). Naya `chapterInScope(row)`
> content rows (guide/notes/sheet/upload) ko scope karta hai; `Meri Study` purchases aur teacher
> uploads scope se bahar (kabhi gum nahi hote). Tests: `src/lib/__tests__/examScopeSurfaces.test.tsx`.
> Detail + per-view probe table neeche section E ke baad.


Source of truth: `currentUser.standardClass` (profile) + `currentExam` (AppContext, student ke liye `targetExam` se sync).
Change hone ke 4 raaste: Navbar exam dropdown, ProfileModal (class + exam), SyllabusTracker ka exam `<select>`, AI Assistant ka "Change Target Exam".

Views `key={currentView}` par mount hote hain (`src/App.tsx:576`), ProfileModal overlay hai — isliye jo component class/exam ko
**sirf `useState` initializer** me padhta hai, wo profile save ke baad bhi purana hi dikhata rehta hai jab tak page change na ho.

## A. Root cause 1 — class badalne par exam-scope kabhi nahi badalta
| # | Jagah | Problem |
|---|-------|---------|
| A1 | `src/components/modals/ProfileModal.tsx:1583-1625` | Class 1–8 chunne par Target Exam field hide ho jaata hai par `targetExam` clear nahi hota → `currentExam` 'JEE Main' hi rehta hai, poora app JEE content dikhata hai. |
| A2 | `src/context/AppContext.tsx:1037,1626` + `src/lib/trackRules.ts:12-16` | Bina exam wale (junior/Boards) student ka default `currentExam = 'JEE Main'`. Class change se ye kabhi re-evaluate nahi hota. |
| A3 | `src/components/auth/AuthCard.tsx:379` | Signup par har class ke liye `targetExam` (default JEE Main) bhej diya jaata hai — class gate (`canSelectExam`) sirf OnboardingPage me hai (`OnboardingPage.tsx:178`). |
| A4 | `src/lib/subjectScope.ts:77-102` | `subjectScope()` class dekhta hi nahi → Class 6 'Boards' student ko bhi Physics/Chemistry/Maths/Biology chips milte hain (Science/Maths nahi). Isse affected: ShortNotesGrid, FormulaBrowser, RevisionHub, RapidDrill, MistakeNotebook, usePyqIndex, StudentDashboard pyqSubjects, useWeakTopicPack. |

## B. Root cause 2 — class/exam sirf mount par padha gaya (stale state)
| # | File:line | Kya stale rehta hai |
|---|-----------|---------------------|
| B1 | `src/components/study/Library.tsx:183-191` (SchoolLibrary) | `classLevel` useState init se; class/exam badle to purani class ki shelf. `classOptions` badal jaate hain par selected class nahi. |
| B2 | `src/components/study/NCERTHub.tsx:134-141` | `selectedClass`/`selectedSubject` init se; `classes` recompute hota hai par selection nahi. Exam JEE→NEET par Mathematics selected reh sakta hai. |
| B3 | `src/components/mindmap/MindMapView.tsx:52-53` | `classLevel = classOptions[0]` sirf init par. |
| B4 | `src/components/pyq/PYQExplorer.tsx:174-183` | `level` (subject/chapter drill-down) exam change par reset nahi hota → NEET par switch karke bhi "Mathematics › chapter" page khula rehta hai (khali/galat data). |
| B5 | `src/components/study/ShortNotesGrid.tsx:41-56`, `FormulaBrowser.tsx:34-46` | `defaultClass` sirf Class 11/12 handle karta hai; baaki sab 'All' → junior/Class 9-10 student ko 11/12 ka content. |
| B6 | `src/components/study/StudyHub.tsx:100,184-196` | `classFilter` 'All' default, student ki class par auto nahi; class badalne par chuna hua filter options se bahar ja sakta hai. |
| B7 | `src/context/AppContext.tsx:1468,1495` | AI greeting "preparing you for {targetExam}" sirf boot/new-chat par banta hai — exam switch ke baad purana exam. |
| B8 | `src/components/admin/BulkContentUpload.tsx:75,90` | `exam`/`sylExam` init se (admin side, minor). |

## C. Root cause 3 — exam matching teen alag tarike se (same exam, alag screens par alag result)
`examsCompatible()` (`src/lib/examCatalog.ts:159`, Boards family handle karta hai) **kahin use nahi hota**.
| # | File:line | Matching |
|---|-----------|----------|
| C1 | `src/components/test-engine/TestSeriesList.tsx:39,87-90` | strict `===` → 'Boards' student ko 'CBSE Class 12' tests nahi dikhte; 'NEET' vs 'NEET UG' bhi miss. |
| C2 | `src/components/preparation/StructuredSeries.tsx:20` | strict `===` |
| C3 | `src/components/dashboard/StudentDashboard.tsx:266` | strict `===` (PYQ cards/year range) |
| C4 | `src/components/study/RapidDrill.tsx:73,197` | strict `===` |
| C5 | `src/components/study/usePyqIndex.ts:43` | strict `===` |
| C6 | `src/components/pyq/PYQExplorer.tsx:196-207`, `CustomTestBuilder.tsx:47` | tolerant `examMatches` (par Boards family nahi) |
| C7 | `src/lib/pyqExamMatch.ts:16-26` | ALIASES me Boards/CBSE family nahi. |

## D. Exam filter laga hi nahi (exam badlo, content same)
| # | File:line | Problem |
|---|-----------|---------|
| D1 | `src/components/syllabus/SyllabusTracker.tsx:1616-1632` | `filteredChapters` sirf subject+class se; `ch.targetExam`/`ch.exams` ignore → exam badlo, chapters wahi. |
| D2 | `src/components/syllabus/SyllabusTracker.tsx:1654-1662` | Exam `<select>` hardcoded `['JEE Main','NEET UG','CBSE Class 12','CBSE Class 10','CUET UG']` — catalog ('Boards','JEE Advanced','WBJEE','NDA / CDS','Other') se mismatch. 'Boards' student ko select "JEE Main" dikhata hai; yahan se chunne par legacy label profile me chala jaata hai. |
| D3 | `src/components/study/ShortNotesGrid.tsx:61-66`, `FormulaBrowser.tsx:52-57` | `k.exams` field hai par filter nahi → heading "every {currentExam} chapter" galat; JEE↔NEET par sirf subject chips badalte hain. |
| D4 | `src/components/study/RevisionHub.tsx:38-41,52-60` | `scopedChapters` sirf subject se; flashcard decks ek baar seed hote hain (per-account flag), exam badalne par purane exam ke decks hi rehte hain. Decks `examTag` se filter nahi hote (`StudyContext.tsx:1384`). |
| D5 | `src/components/analytics/StudyAnalyticsView.tsx:175` | "{currentExam} • N attempts" — attempts saare exams ke gine jaate hain. |
| D6 | `src/components/study/useWeakTopicPack.ts:193` + `src/lib/weakTopics.ts:422` | Weak pack ek hi key per account, exam-wise nahi; exam switch par purana pack dikhta hai (sirf 'stale' flag). |
| D7 | `src/components/dashboard/StudentDashboard.tsx:240-253` | syllabus sirf class se scoped, exam se nahi. |

## E. Data gap (code nahi, content)
`data/study-content/*.json` me sirf Class 11/12 + JEE Main/NEET UG chapters hain → Class 1–10 / Boards / WBJEE / NDA students ko Short Notes, Formula Sheets, Revision Hub, Mind Maps, Rapid Drill me 11/12 JEE content ya khali screen milti hai.

**2026-10-11 update — data gap ab sach me dikhta hai (aur ghalat content nahi dikhta):**

| Exam | Revision Studio (Formula Sheets / Short Notes / Traps) |
|------|--------------------------------------------------------|
| JEE Main, NEET UG | `bundle` — pehle jaisa (29 chapters, exam ke tags par) |
| CBSE family ('Boards') | `bundle` — CBSE Class 12 tag wale records |
| WBJEE / apna bank install kiya hua exam | `bank` — exam ke question bank ke chapters → unhi ke bundled sheets/notes |
| Admin-added exam (IIT JAM, SSC, CUET UG, NDA / CDS, Other) jiska na tag hai na bank | `none` — **0 chapters** + notice: *"No IIT JAM revision content yet"* + `Build a IIT JAM revision sheet with AI` + `Show general (JEE/NEET) material` (opt-in, clearly labelled) |

Isse exam switch ab screen par **dikh hai**. Exam apna content aane par (bank import ya syllabus publish)
automatically `bank` / `syllabus` scope me chala jaata hai — bundle edit karne ki zarurat nahi.
Rapid Drill aur Weak-Topic AI Pack pehle se bank + weak-pack exam-keyed the, unhe chhua nahi gaya.
**Round 2 (2026-10-11, doosri report: "puri website me bhi ho sakta hai") — Library surfaces bhi fix:**
`StudyHub` / `Library` (School Library) / `MapsWithCards` / `MindMapView` exam-scoped nahi the, aur
`ncertSubjectsForClass()` exam sirf tab maanta tha jab caller user object pass kare. Ab rule ek hi hai:

| Surface | Pehle | Ab |
|---------|-------|----|
| `StudyHub` (Explore) — chapter guides/notes/sheets/maps | Har exam ko poore 39 chapters (JEE + NEET + Boards mix) | Sirf current exam ke chapters + uske subjects (JEE → PCM, NEET → PCB); uncovered exam par notice + AI CTA + general opt-in |
| `StudyHub` subject chips | Content me jo mila (chips exam se nahi) | Exam ke subjects pehle (`ncertSubjectsForClass(class, {targetExam})`) + visible material ke extra subjects |
| `StudyHub` — "Meri Study" | — | Exam-scope ke **bahar**: kharida hua material exam switch ke baad bhi milta hai |
| `Library` (School Library) subject chips / bundled rows | Class-only chips, saara editorial material har exam ko | Exam ke subjects + `chapterInScope()`; teacher/admin upload untouchable |
| `MapsWithCards` chapter-deck picker | Har chapter har exam me | Sirf current exam ke chapters (uncovered exam → koi chapter deck nahi) |
| `MindMapView` subject chips | `ncertSubjectsForClass(class)` (exam bhool gaya) | `ncertSubjectsForClass(class, { targetExam: currentExam })` |
| `ncertScope.ncertSubjectsForClass` | Curated map me na ho to chaaron subjects | Curated map → warna `subjectsForExam()` (wahi stream rules jo baaki app use karta hai) — admin-added exam (WBJEE/BITSAT/AIIMS…) bhi sahi set deta hai |

Naya API: `ExamChapterScope.chapterInScope(row)` (`src/lib/examChapterScope.ts`) — chapter **record** ki jagah
content **row** (guide / notes / formula sheet / upload) ko scope karta hai; generated rows apna knowledge id
apne hi id (`sc_<knowledgeId>_<kind>`) me rakhte hain, hand-written repository rows subject+chapter,
aur uploads kuch bhi nahi (isliye wo hamesha pass hote hain). Hook: `useExamBundledFilter()`.

Per-view exam-reactivity probe (jsdom, real `App`, JEE Main → NEET UG / IIT JAM / Boards, chapter titles on screen):

| View | JEE Main | NEET UG | IIT JAM (admin-added) | Reacts? |
|------|----------|---------|-----------------------|---------|
| Study | Units and Measurements, Laws of Motion… (29) | Principles of Inheritance… (28) | sirf notice + AI CTA (0) | ✅ |
| Revise (Revision Studio) | 11 | 11 (doosre chapters) | 0 + notice | ✅ |
| Mind Map & Flashcards | 29 | 28 (doosre chapters) | 0 | ✅ |
| NCERT Hub | 8 | 8 (NCERT books dono ke liye same, jaan-boojh kar) | 4 | ➖ (books shared) |

`PYQ Explorer`, `Syllabus Tracker` aur `Dashboard` jsdom probe me chapter text render nahi karte, isliye unka
proof unke apne tests se hai (`pyqWiring.test.ts`, `pyqExamMatch.test.ts`, `syllabusHydration.test.ts`,
`examAvailability.test.tsx`) + audit ke section D entries (ab band, upar wali table dekh).

Remaining (jaan-boojh kar chhoda gaya): `Meri Study` purchases aur teacher uploads exam-scope se bahar hain
(by design — kharida/school ka material gum nahi hona chahiye); `RapidDrill` + weak-topic pack pehle se
exam-keyed hain (bank filter + `readWeakPack(rows, currentExam)`).

## Theek hai (reference)
PYQ bank reload on exam (`AppContext.tsx:2794-2845`), CustomTestBuilder `key={currentExam}`, SyllabusTracker `selectedClass` effect (`:77-84`), Navbar label/days-left, TestSeriesList class match, ReadinessOverview/AutomaticGoals/DailyGoals exam-keyed, Sidebar `seesPYQ`.
