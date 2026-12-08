# SCHOOL-CONNECT — STUDENT PORTAL: COMPACT DESIGN PROMPT

> **Ye file chhoti context limit wale AI ke liye hai.** Poora 2,900-line brief: `docs/design/STUDENT_ROLE_DESIGN_PROMPT.md`
> **Kaise use karein:** neeche **TIER 0** se shuru karo. Agar AI ka context chhota hai → sirf TIER 0 + TIER 1 do.
> Agar 8k+ tokens le sakta hai → TIER 0 + TIER 1 + TIER 2 do. Sab kuch ek hi message me bhejne ki zaroorat nahi —
> "Part 1/3, Part 2/3, Part 3/3" karke bhi de sakte ho.

---

# TIER 0 — ONE PARAGRAPH (≈120 words)

You are the product designer for **School-Connect**, a dark-first education platform for Indian students (Class 1–12 + droppers) that merges a school campus OS with a competitive-exam prep workspace. Design the **complete Student portal** — every screen, every state, at 375 px and 1440 px, in dark **and** light. Keep one design system: slate surfaces, blue-600 actions, a **cyan** student-role accent, exactly five corner radii (4/8/12/16/pill), Inter with a fluid 12→38 px scale, and the same app shell (256 px sidebar · sticky navbar · 5-tab mobile bar with a raised AI button). Be truthful: no invented numbers, ranks or ratings; `—` instead of a fake `0`; no dead buttons; nothing hover-only; 44 px touch targets. The student is preparing for real exams — calm, dense, exam-serious, never a marketing page.

---

# TIER 1 — ONE PAGE (≈700 words)

## Product
School-Connect = **school campus OS + exam-prep platform**. Five role-isolated portals: Student (design this), Parent, Teacher, Institution Admin, Platform Admin. One learner account holds: CBT mock engine, PYQ bank, AI revision (SRS flashcards), 10 AI study tools, NCERT library + school material, book store, institute directory, chat (voice/video), friends/groups/forum, analytics, syllabus tracker, daily goals.

## Student's job
*Where do I stand? → What should I do next? → Do it (study / revise / practise / test) → See the result → Repeat.*

## The three student shapes (this changes the UI)
1. **School-only** (`enrolledExams: []`): school syllabus language, no exam switcher, PYQ guarded ("PYQs open when you pick an exam"), Practice KPI instead of PYQs, mobile Study tab opens **Syllabus**.
2. **Exam-track** (JEE/NEET/etc.): exam switcher, PYQ bank, exam-scoped Study/Revise/Syllabus, mobile Study tab opens **PYQ**.
3. **School + exam**: both — Classroom Tests from school **and** the prep track.
Also: **Class 1–8** never sees an exam picker. **Dropper** shows "Dropper (Class 12 passed)".

## Design system (exact)
**Surfaces (dark):** canvas `#020617` · card `#0f172a` · raised `#172135` · inset `#1e293b` · borders `rgb(148 163 184 / .08 | .14 | .22)` · text `#f8fafc` / `#cbd5e1` / `#94a3b8`.
**Light mode = the same slate ramp remapped:** canvas `#dce4ee` · cards `#ffffff` · raised `#f4f7fa` · inset `#e4ebf3` · borders `rgb(71 85 105 / .07 | .13 | .22)` · text `#0f172a` / `#1e293b` / `#47566b`. `text-white` flips to dark ink except inside solid accent fills. Shadows are slate-tinted and softer.
**Colours:** action = `#3b82f6` (`#2563eb` in light) · student role accent = cyan `#22d3ee` · success `#34d399`/`#047857` · warning amber · danger rose. Subject hues: Physics sky, Chemistry emerald, Mathematics violet, Biology rose, CS cyan, English amber, Reasoning indigo, Aptitude orange, Science teal.
**Radii (only five):** 4 chips/cells · 8 controls · 12 tiles · 16 cards/modals · 9999 pills. Dashboard cards use **15** as the one exception.
**Type:** Inter 400/500/600/700; fluid `clamp()`: xs 12→13 · sm 14→15 · base 16→17 · lg 18→20 · xl 20→24 · 2xl 24→30 · 3xl 30→38. Numbers are large (42–47 px) but **weight 500**, not bold.
**Breakpoints:** 320 · 390 · 640 · 768 · 1024 (sidebar becomes permanent) · 1200 (console grid) · 1280 · 1400.
**Buttons (only five):** primary (blue-600) · secondary (slate-800 + border) · ghost (transparent) · danger (rose-600) · success (emerald-600). Sizes h-9 / h-10 / h-12, radius 8. One primary per surface.
**Motion:** page fade 200 ms · card stagger 40/220 · button spring 400/22 · modal 180 · sheet 240 · drawer 300 · chat bubble 160. All off under `prefers-reduced-motion`.

## Shell
Navbar 56/64 px: hamburger · logo+wordmark ("School" white + "Connect" cyan, cap in a cyan→blue→indigo tile with a **cyan role dot**) · exam switcher (pulsing green dot, "JEE Main · 132d left", menu "Your exams / Add another exam") · streak pill · right: SC-ID pill (mono, copy) · "Connect AI" · theme toggle · notifications bell · avatar menu.
Sidebar 256 px, 3 collapsible groups: **Core Navigation** (Dashboard, Explore Institutes, Chat, Syllabus Tracker, Mind Map & Flashcards, Revise, Study, Previous Year Questions (PYQs), Classroom Tests*, Library, Book Store, My Tests History, Bookmark Questions) · **Tools & Performance** (Daily Goals & Targets, Analytics & Readiness, AI Tools) · **Community** (Friends, Study Groups, Discussion Forum). `*` only for institution-linked students. Active row = tinted + 3 px cyan rail + `aria-current`. Mobile: drawer 60 vw (max 280, min 220), closes on backdrop/Escape/nav tap.
Mobile bottom bar (5): **Home · Study · AI (raised 48 px circle) · Chat · Library**. Hidden on the CBT player.
Chat is pinned to the viewport (only the message list scrolls). The CBT player hides all app chrome.

## Rules you must not break
1. No fabricated number, rank, percentile, rating, count or "Live" claim. Unknown → `—`.
2. No dead buttons: hide, or disable **with a `title` reason**.
3. Nothing hover-only — action sheets/long-press on touch.
4. Status = colour **+** word **+** icon.
5. Two themes, both readable; nothing turns invisible.
6. 44 px touch targets; visible focus ring; every icon-only control has an `aria-label`.
7. One `<h1>` per screen; `role="status"` / `role="alert"` for async feedback; Escape closes overlays; focus returns to the trigger.
8. Never show another role's screen, not even disabled.
9. No page-level horizontal scroll; tables/cards reflow at 320 px.
10. Empty state = illustration + what's missing + why + one next action.

## Deliver
24 screens (dark + light, 375 + 1440), a token page, a component sheet, and every empty / loading / error state. Use the mock student **Asha Verma · SC-STU-4821 · Class 12 · JEE Main + WBJEE · 68 % syllabus · 76 % accuracy · 12-day streak · 1,284 PYQs**.

---

# TIER 2 — SCREEN-BY-SCREEN COMPACT SPEC

> Format: **screen** → purpose · layout · key components · states. Copy strings in quotes are verbatim.

## 1. Landing (signed out)
Own marketing shell (no sidebar). Sticky header: logo, anchors, theme, "Sign in", "Start free". Hero H1 = "One CBT, PYQ and AI Revision Workspace for JEE, NEET and CBSE", sub-copy, two CTAs, a **dashboard screenshot** in a 16-radius frame with a soft blue glow. Honest proof strip (CBT engine, PYQ papers, 10 AI tools, 5 portals — no user counts). 6 feature blocks. Exam chip grid (Boards, JEE Main/Advanced, WBJEE, NEET UG, CUET UG, SSC CGL, UPSC CSE, CBSE 10/11/12, NDA/CDS, BITSAT, MHT CET, KCET, AP/TG EAPCET, GUJCET, COMEDK, VITEEE, Other). 4 role cards. Footer with legal links.

## 2. Login / Signup
Split screen: left 55 % peach/apricot illustration panel with 3 checklist points; right 45 % **white** sign-in surface (the only white-first surface, even in dark mode). Logo, H1 "Welcome back" / "Create your account", "Continue with Google" (48 px), hairline "or", email + password (48 px, visible labels, show/hide), "Forgot password?", submit, switch link. Signup adds 4 role cards (Student default) → student fields: full name, class (1–12/Dropper), target exam (optional; **"School only" is a first-class option**, hidden for Class 1–8). OAuth states: processing / switching / error + Retry. Mobile: single column, panel becomes a 96 px band. Footer: Terms, Privacy, Contact, Refund.

## 3. Onboarding (3 steps)
Centred card, progress dots, "Step 2 of 3", Back/Continue. 1 = name + role. 2 = class + **prep track** (School only vs Exam) + exam multi-select chips + attempt year + status; Class 1–8 hides the exam block with "Entrance exams unlock from Class 9." 3 = review (each row editable) + SC-ID preview ("Your School-Connect ID: SC-STU-4821") + "Start learning". Never overwrite an earlier choice; tapping through changes nothing.

## 4. Dashboard (`dashboard`) — the console
Navy console skin: card gradient `126.87deg,#081426→#020F20 71.43%`, border `#253349`, radius 15, heading `#f6f5fa`, body `#cbd5e1`, cyan `#38BDF8`, action `#2563EB`, success `#34D399`/`#064E3B`, violet `#a855f7`, trend `#7C3AED`, streak `#b45309`/`#fb923c`, empty cell `#1E293B`.
**Greeting:** 40 px avatar + "Welcome back, Asha" (25→30 px, weight 500) + "Keep learning. Keep growing. Keep winning. 🚀" + class/exam chips.
**Row 1 — four KPIs (min-h 198):** ① Syllabus Completion — 84→108 px conic ring (`#38BDF8` on `#1e293b`) with % inside, "Completed", "102 / 150 topics", "View syllabus →". ② Recent Test Accuracy — 43→49 px %, "`+8%` vs last test", 120×65 SVG sparkline bottom-right, corner `BarChart3` `#7C3AED`. ③ Daily Streak — 42 px flame, big number, "days", "Completed goals streak", 7 week dots (`#2563EB` filled / `#475569` empty). ④ Solved PYQs — big number, `FileText` `#a855f7`, "Questions practised", "View PYQs →" (`#c084fc`); school-only → "Practice" + "Open Study".
**Row 2:** ① Upcoming Test (min-h 297): title, "Upcoming" chip, `CalendarDays` date, `Clock3` "9:30 am · 180 min", bordered CTA "View Details →" (`#38BDF8` on `#081426`, border `#2563EB`), test-sheet illustration bleeding right; empty → "No test scheduled yet." ② Daily Goals (4 rows): emerald tick circle, title, "2/3", 1.5 px bar, tap toggles, "Manage goals →". ③ Chat with Parent (`#064e3b`/`#34D399`) + Chat with Teacher (`#2e1065`/`#a855f7`), arrow right, feedback line below.
**Row 3:** ① PYQ Practice / Study — 3 subject tiles (min-h 42, subject tint) + "More Subjects" chips. ② Syllabus Progress — per subject icon + % + bar (`—` when empty). ③ Revision Schedule — 3 tiles, date block + front text + "Due for review". ④ Study Heatmap — 60 cells (12×5) in 4 levels by that day's minutes (0 / 1–44 / 45–119 / 120+), month nav, legend "No Activity · Low · Medium · High".
**Optional below:** Daily Challenges (3/day + XP/coins), Pomodoro timer, performance trends, library quick card, campus card, plan banner.
**States:** new student → all `—` + a 3-item onboarding checklist; loading → grid-shaped skeletons; one source down → that card shows an inline error + Retry.

## 5. Study (`study`)
H1 "Study" + scope chips + search. Two tabs: **Explore** / **Meri Study**. Shelf chips: All · Books · Guides · Notes · Concept Maps · Formula Sheets · Practice · Revision Papers (most-used float left). Subject + class filters. Card grid 1/2/3/4: cover (shelf-tinted) + title (2 lines) + subject/class chips + read-time + chevron. Item opens as a sheet with Read / Practise / Revise / Save / Ask AI. Reader = sticky top bar + 2 px progress + zoom. Empty Explore: "No material published for this scope yet."; Empty shelf: "Nothing on your shelf yet" + "Browse the Book Store". Exam notice: "Showing JEE Main material only." + "Include general material" toggle (off).

## 6. Revise (`revise`)
H1 "Revise" + exam chip + tools (Weak-Topic AI Pack ✦, Flashcards, Mind Map, Notes). Stat strip: Due today · Cards · Weak topics · Formulas. Tabs (rail on desktop, pills on mobile): **Weak Topics** (ranked chapters: accuracy bar, attempts, "Start here" on the top one) · **Flashcards** (flip card, Again/Hard/Good/Easy with computed next intervals, "12 of 40", summary at the end) · **Short Notes** (subject-grouped cards) · **Formula Sheet** (formula/symbol/unit table + export) · **Rapid Drill** (10 timed MCQs, countdown ring, instant feedback) · **Mistake Notebook** (wrong answers, your option vs correct, "Redo"). Everything exam-scoped; exam switch changes decks; no chapters → "Include general material".

## 7. PYQ (`pyq`)
Three levels: **Home** → subject cards (icon, "620 Q · 18 papers", accuracy bar) + paper rows ("JEE Main 2026 · Shift 1", "90 questions · 300 marks", P/C/M legend, "42/90 solved · 61 %", [Attempt] [Practise]) + full-length mocks. Filters: year, shift, difficulty, "Only unsolved". **Subject page** → chapter rows with counts, accuracy, chevron; sort weightage/A–Z/least practised. **Chapter page** → question list, expand-in-place: option tiles A–D with letter circles, verdict, solution panel, Bookmark / Ask AI / Add to revision. School-only → "PYQs open when you pick an entrance exam." + "Set your exam".

## 8. Test Series (`test-series`)
H1 "Classroom Tests" (linked) / "Test Series"; subtitle names the source. Feed switch School / My exam / All. Tabs: Upcoming · Live now · Completed · Practice. Card: title, type chip (Full Mock · PYQ Paper · Chapter Test · Topic Test · Part Test · AI Booster · Institution Assessment), targeting ("Class 12 · Section B"), date/time, duration, marks, "−1" negative marking, [Start]/countdown or [Details]. Pre-start sheet: counts, duration, marks, "Leaving this window during the test will be recorded." Only own institution + own class/batch papers; drafts invisible; closed papers stay in history.

## 9. CBT Player (`cbt-engine` / `cbt-live`)
`fixed inset-0`, no sidebar/nav/bottom bar/AI. Header 56: "CBT Exam Engine" badge, title, "Exam: JEE Main • Total Marks: 300", centre `HH:MM:SS` timer (emerald → **rose + pulse under 5 min**), right Q-Grid · Question Paper · Submit (success). Section bar 40: "Section Physics" chips. Left column: "Question 7 of 90", subject/hard/marks, stem (LaTeX), option tiles (12 radius, 32 px letter circle, 56 min-h), numeric input (`aria-label="Numerical answer"`), action bar [Mark for Review & Next] [Clear] [Prev] [Save & Next]. Right palette 280: counts legend (Answered emerald · Not Answered rose · Marked purple · Answered & Marked purple+emerald ring · Not Visited slate), 5-col grid (32 px, 44 hit), current = white ring, sticky Submit. Mobile: palette = Q-Grid bottom sheet. Submit modal: summary table + "You have 12 unanswered questions." + "Yes, Submit Test Now" → "Saving results…", both disabled. Failure keeps the modal with "Couldn't save your test — your answers are safe. Retry." Keyboard 1–4/A–D, ←/→, M, S.

## 10. Scorecard (`test-result`)
Ring % + "184 / 300 · Accuracy 72% · 2h 41m"; **rank/percentile tiles only if really computed** (else omit). Actions: Re-attempt · PDF · WhatsApp · Revise weak topics. Insight cards: subject breakdown, time analysis, peer option stats (**hidden below 3 attempts**), AI insight. Review list with filters All/Correct/Incorrect/Unattempted + subject + bookmarked-only; each row = question card in review mode (your answer, correct answer, solution accordion, Ask the teacher). No attempt + >1 attempts → "Which scorecard do you want to open?" chooser. No attempts → "No Test Results Found" + "Take a CBT Mock Test".

## 11. History (`history`)
Summary: Tests attempted · Average accuracy · Best score · Total time. Category chips (All · Mock Tests · Classroom Tests · Practice Tests), sort (Latest / Highest / Lowest), date range. Trend panel "Average Accuracy Trend" (last 10, delta vs previous 10, SVG line). Rows → scorecard. Pagination 10. Empty: "No tests yet" + "Take your first mock".

## 12. Bookmarks (`bookmarks`)
Topic tiles (icon, name, count) filter the grid. Subject chips + search. Cards: subject chip, saved-at, filled bookmark, stem (3 lines), chapter, difficulty, [View Question] [Remove Bookmark] (inline confirm). Modal shows the question card. Tools view: notes, collections, practise-from-bookmarks. Pagination 8. Empty: "No bookmarks yet" + "Save questions from your practice or test solutions to see them here." + [Find questions].

## 13. Daily Goals (`daily-goals`)
Header: "Daily Goals & Targets" + "Auto-tracked targets and personal daily study goals in one unified view" + date chip + exam chip + **New Goal**. Overview 4 cards: Today's Overview (ring, `aria-label="{pct}% of today's targets completed"`), Auto Targets (25/25), My Goals (3/5), Study Streak (12 days · best 21). My goals rows: checkbox, title, "2/3 questions", category chip (PYQs · Revision · Mock Test · NCERT Reading · Formula Practice), delete. New Goal dialog: description (140), category, quantity (1–10000), unit (24). Automatic targets card: Questions/day, Tests/day, inline edit + "Save targets", "Unique checked questions and submitted tests are counted automatically." Consistency heatmap: 24 weeks × 7, legend Less→More, cell labels "{date}: {n} goals, {m} tests". Past day = read-only.

## 14. Analytics (`analytics`)
H1 + "Your performance insights and exam readiness" + Export to PDF. **Readiness:** coverage (answered ÷ bank, `—` if bank empty), latest-answer accuracy (`—`, never 0), tests submitted, seconds/question (`—`), band label optional + tooltip of inputs. **Next action** line + button ("Revise Thermodynamics — accuracy 41 % across 18 attempts"). Charts: accuracy over time, subject strength bars, weakest chapters (top 8), time management, consistency, test-type breakdown. Range 7/30/90. "View Detailed Report" nested. No invented class-average or percentile.

## 15. Syllabus (`syllabus`)
H1 + "Track your chapter-wise progress across all subjects". Controls: Class scope + Exam (or a "School syllabus" chip). Left: 120 px conic ring + "Overall Progress" + "You've completed 102 of 150 topics" + "Keep going! You're doing great." Right: subject summary cards (tap filters). Filters: All · Completed · In Progress · Not Started · Needs Revision + "Subject: Physics ×" + [View Full Syllabus]. Table: Chapter/Topic · Subject · Progress · Status · Last Studied · chevron. Expanded row: chapter status segmented buttons, chapter links (Study · PYQs · Flashcards · Mind Map · Notes · Ask AI), micro-topic checklist (`role="checkbox"`, "Out of syllabus"/"Reduced" badges). Footnote: "Showing chapters and topics published for this scope; unpublished syllabus content is not included…" Mobile → stacked cards.

## 16. Mind Map & Flashcards
H1 "Mind Map & Flashcards" + "Visual learning and spaced repetition" + search (`⌘K`) + [Browse Mind Maps]. Mind maps grid (10/page): `Network` tile, title, "Subject · Chapter", class, [Open Map]. Viewer: pan/zoom canvas, root centred, node cards, side panel + "Ask AI about this node", export. Decks (10/page): name, "42 cards · Physics, Chemistry", **Due** / **Mastery %**, mastery bar (`role="progressbar"`), [Study Deck]. Study view: flip card, Again/Hard/Good/Easy with next-interval hints, progress, session summary, undo last review. Manager: search, per-deck filter, row menu (Edit/Suspend/Delete), "＋ Add card". Empty: "No mind maps are available for your class yet." / "No flashcard decks yet. Open Cards to add or import a deck."

## 17. Library (`ncert`)
Tabs: **NCERT** · **My School Library** · **My Shelf**. NCERT: class chips → subject cards → book rows (cover 48×64, title, chips, chapters, [Read]) → chapter list → **PDF reader** (full-screen, back, title, page x/y, zoom, "Open in new tab", 2 px progress, backup-source fallback + "Loaded from backup source", failure "This chapter isn't loading right now."). School library: shelves by class/subject, teacher name, type chip, "New" < 7 days, read-only. My shelf: Owned / Purchased with acquisition line; pending payment → amber chip + "Complete purchase". Never another school's material.

## 18. Book Store (`book-store`)
H1 + "Buy and browse study books and materials" + search ("Book Store me dhoondo"). Featured strip (4 + arrows). Filters: subject, class, type, price, sort. Free resources grid. Book grid: cover 3:4, title, author, stars + count, price ₹, [View details]; owned → emerald "Owned" + [Read]. **Meri Books / Bikri** card = honest "Student resale is not available yet." + **disabled** "Sell My Books" with a title. Details dialog: cover | title, author, rating distribution, price, description, seller, [Buy now] [Wishlist] [Preview] [Report]. Reviews "Students ne kya likha" + 5-star form ("Rating bhejo", disabled until a star is chosen) — only owners may review. Checkout sheet: summary (paise→₹), method, confirm, [Pay ₹249], states processing/success ("Your book is on your shelf")/failed/pending ("Order placed — the seller will confirm your payment"). Orders list: created · pending · paid · failed · refund_review · refunded · cancelled, each with a label + action.

## 19. AI Tools (`ai-tools`)
H1 + "Study tools that do the boring part — sab ek jagah." + key badge (Server key / Your key). **10 tiles:** Explain · Note Taker · Summary · Flashcards · Quiz · Step-by-Step Solve · Exam Questions · Formula Sheet · Mnemonics · Explain Like I'm 5 — each icon + label + Hinglish hint, selected = blue tint + sliding ring. Inputs: Topic (200 chars + counter), Subject (from profile + "+ Add subject"), Level (from class + "+ Add level"), Language, Count stepper (countable tools). [Generate X] → skeleton + "Generating… 4s" + Cancel after 8 s. Results: text (markdown + LaTeX) with Copy / Download / Listen / Save / "Make flashcards"; quiz (options, instant feedback, "7/10 correct", retry wrong); flashcards (flip + "Save deck"). History drawer (last 20, clear with confirm). Quota line "AI tools left today: 2 of 3"; exhausted → disabled "Daily limit reached" + "Add your own AI key" + "Upgrade plan" + "Aaj ke AI Study Tools ka quota poora ho gaya…". BYOK drawer: key field → Verify & save → status / invalid / remove. Errors: "AI tools are temporarily unavailable, so Generate will not return an answer right now."

## 20. Chat (`doubt-chat`, alias `chat`)
Two panes (list 320 + thread), pinned to viewport, dot-grid wallpaper. List: search, tabs All · Teachers · Groups · Classmates · Family, rows 64 (avatar/type glyph, name, "1-on-1 faculty · Physics", preview, time, unread badge, presence dot). Thread: header (back, avatar, type badge, "Online"/"Last seen 2h ago", call + video + ⋯). Bubbles: own `bg-indigo-600` right, incoming `bg-slate-800` left, 16 radius with 4 px tail, burst grouping ≤ 2 min, day dividers ("Today"). Types: text (LaTeX), image (lightbox), video, file tile, voice note (24-bar waveform, 0:14, 1×/1.5×/2×), formula, question card. Meta: time, ticks (sending/sent/delivered/read blue); failed = rose border + "Not sent · Retry". Actions: long-press or ⋯ → sheet (React, Reply, Copy, Forward, Edit, Delete, Report). Typing dots. "New messages — jump to latest". Composer: [+] attach sheet (Photo/Video/File/**Formula**/**Question**), auto-grow textarea "Message", [Mic "Record voice note"], [Send "Send message"]. `aria-label`s exact. Calls: incoming (Accept/Decline), in progress (Mute/Camera/Speaker/End), group calling → "Class group me abhi group calling enabled nahi hai…". Add Classmate dialog (`SC-STU-XXXX`, search). Add Parent = **link request**, never a chat.

## 21. Friends / Study Groups / Forum
**Friends:** tabs All · Requests (N new) · Suggested · Blocked; cards with class/exam chips, presence, [Chat] [Study pact] ⋯; Add by SC-ID; "Study pacts & more friend tools" nested view (back link); failure "Could not open this chat. Try again."
**Study Groups:** my group cards (avatars, members, next session, unread, [Open chat] [Manage]), Discover list, Create dialog (name 3–40, subject, exam, class, visibility, max 2–30, description 200, add members), detail tabs Members · Sessions · Shared material · Chat.
**Forum:** composer "Ask a question or start a discussion…", post cards (author, time, title, 3-line preview, chips, ▲/💬/👁, Answer/Save/⋯), detail with threaded answers + "Most helpful" chip, sorts Latest · Top · Unanswered · My posts, right rail (trending tags, contributors, rules). Empty: "No discussions yet — be the first to ask".

## 22. Institutes
H1 "Explore Institutes" + "Find and connect with coaching institutes and schools" + Refresh · **Map View (disabled, title "Map view is not available")** · Help. Type chips All · Coaching · School · Online; Location/Exam selects + search. Card: 56 px logo + verified `BadgeCheck`, "Featured", name, **honest** status line ("Platform verified" / "Self-listed" — no fake stars), location, "Courses Offered", "2,400 Students", [Connect]. Pagination 8. States: "Loading institutes…", "Directory is currently unavailable" + Retry, "No institutes listed yet", "No institutes match your filters". **Profile:** cover band + 72 px logo, name, verified, type, location, [Send join request] → "Request sent · Pending" → "You're a member"; stat strip; About · Courses (fees or "Fees not provided") · Faculty · Facilities · Contact · Gallery; request dialog with SC-ID + optional note.

## 23. Profile, Notifications, Legal
**Profile modal:** hero (64 px avatar, "STUDENT PROFILE" eyebrow, name, class · school, exam chips, [Edit]) → SC-ID + copy ("Share this ID with a parent or your institution to link accounts.") → stats (Tests taken · Accuracy · Best percentile → `—`) → study setup → today's goals → contact → security (sign out everywhere, download data, delete with two-step confirm). **Preferences:** theme segmented; notification toggles "Daily study reminder — 8 PM, while the app is open", "Streak warning — from 9:30 PM; bypasses quiet hours", "Daily challenge — 9 AM, while the app is open", "Achievements & badges", "Focus timer complete". **Legal & support:** Terms · Privacy · Contact · Refund · version.
**Notifications popover 360:** header + "Mark all read", Today / Earlier, icon tile, title, one line, relative time, unread blue rail. Empty "You're all caught up".
**Legal pages:** max-w-3xl, TOC on desktop, H1 + "Last updated", readable at 320 px, reachable signed-out.

---

## STATE MATRIX (must design these variants)
school-only · exam-track · multi-exam · Class 1–8 · dropper · school+exam · parent linked / not · teacher channel / none · AI quota left / exhausted · offline · demo · brand-new (no data) · partial failure.

## CORE FORMULAS (so numbers stay truthful)
Syllabus % = completed micro-topics ÷ published. Accuracy = mean of recorded test accuracies (readiness uses the **latest verdict per question**). Streak = consecutive **local** days with ≥1 completed goal. Solved PYQs = distinct questions answered. Coverage = answered ÷ bank. Seconds/question = test seconds ÷ attempted. SRS: ease 2.5 (clamp 1.3–3.0); Again −0.2/ease, interval 0, lapses +1; Hard −0.15, `max(1, round(interval×1.2))`; Good first 1 d → 3 d → `interval×ease`; Easy +0.15, first 3 d → `interval×ease×1.3`; mastered at ≥ 30 d.

## DELIVERABLE CHECKLIST
☐ 24 screens × dark/light × 375/1440 ☐ token page (colour, radius, type, spacing, elevation) ☐ component sheet (5 buttons × 3 sizes × 6 states, chips, cards, tiles, tables, modals, sheets, toasts, skeletons, empty states, composer, bubbles, question card, heatmap) ☐ every empty/loading/error state ☐ motion spec ☐ a11y annotations ☐ dashboard grid redlines ☐ the 6 key student-state variants.

**If a detail is missing:** ask *"which existing screen does this resemble?"* and reuse that screen's component, spacing and copy. Consistency beats novelty.

