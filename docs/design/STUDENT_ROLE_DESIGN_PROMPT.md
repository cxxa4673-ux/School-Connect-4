# SCHOOL-CONNECT — STUDENT ROLE: MASTER DESIGN PROMPT

**Document version:** v1.1 — Student portal only
**Intended reader:** an AI design agent (or human designer) that has never seen this product.
**Goal of this document:** after reading it, you must be able to design and build the **complete Student portal** of School-Connect — every screen, every state, every control, every colour, every breakpoint — without asking the product owner a single clarifying question.

**Document map**
- **Part A (§0–§31)** — what the product is, what the student may see, the design system, the shell, and a screen-by-screen contract for all 24 student screens.
- **§32** — a one-page cheat sheet (print it; it is the whole brief in 40 lines).
- **Part B (§33–§44)** — the build sheet: component sheets with state matrices, ASCII wireframes, data contracts and formulas, 12 click-by-click journeys, the validation/message catalogue, motion micro-specs, a full sample persona with mock data, the responsive matrix, keyboard/ARIA maps, a per-screen QA checklist, machine-readable tokens, and the Figma hand-off structure.
- **§45** — how to reuse this brief for the Parent, Teacher, Institution Admin and Platform Admin portals.

**Reading order for a design AI:** §32 → §1–§6 → §4 → §7–§26 (skim the screens you are about to draw) → Part B for those screens → §27–§30 before you deliver.

---

## MASTER INSTRUCTION (paste this line at the top when you brief the design AI)

> You are the product designer for **School-Connect**, a dark-first education platform for Indian students (Class 1–12 + droppers) that combines a school campus OS with a competitive-exam preparation workspace. Design the **complete Student portal**: every screen, every state, every breakpoint, in **dark and light**. Use only the design system in this document — five corner radii, five button variants, one fluid type scale, slate surfaces plus blue actions and a cyan student-role accent. Every screen must be truthful (no invented numbers, no fake ranks, no dead buttons), accessible (44 px targets, visible focus, labels on every icon control, colour never alone), and consistent with the app shell (256 px sidebar, sticky navbar, 5-tab mobile bottom bar with a raised AI FAB). The student is a learner preparing for real exams: calm, dense, exam-serious — never a marketing page. Read the whole brief before you draw, apply the state matrix in §28, and deliver against the checklist in §30.

---

## TABLE OF CONTENTS

- MASTER INSTRUCTION (paste this line at the top when you brief the design AI)
- 0. HOW TO USE THIS DOCUMENT (read this first)
- 1. WHAT SCHOOL-CONNECT IS (the product in one page)
- 2. THE FIVE ROLES — WHAT THE STUDENT MUST NEVER SEE
- 3. HARD RULES (violate none of these)
- 4. THEME & VISUAL LANGUAGE
- 5. THE STUDENT — IDENTITY, DATA AND THE RULES THAT CHANGE THE UI
- 6. INFORMATION ARCHITECTURE — THE STUDENT'S COMPLETE SITE MAP
- 7. SCREENS: ENTRY, AUTH AND SHELL
- 8. SCREEN 1 — STUDENT DASHBOARD (dashboard)
- 9. SCREEN 2 — STUDY (study)
- 10. SCREEN 3 — REVISE (revise)
- 11. SCREEN 4 — PREVIOUS YEAR QUESTIONS (pyq)
- 12. SCREEN 5 — CLASSROOM TESTS / TEST SERIES (test-series)
- 13. SCREEN 6 — CBT TEST PLAYER (cbt-engine / cbt-live)
- 14. SCREEN 7 — TEST RESULT / SCORECARD (test-result)
- 15. SCREENS 8–9 — TEST HISTORY (history) & BOOKMARKS (bookmarks)
- 16. SCREEN 10 — DAILY GOALS & TARGETS (daily-goals)
- 17. SCREEN 11 — ANALYTICS & READINESS (analytics)
- 18. SCREEN 12 — SYLLABUS TRACKER (syllabus)
- 19. SCREEN 13 — MIND MAP & FLASHCARDS (mind-map-flashcards, workspace alias mind-maps)
- 20. SCREEN 14 — LIBRARY (ncert)
- 21. SCREEN 15 — BOOK STORE (book-store)
- 22. SCREEN 16 — AI TOOLS (ai-tools)
- 23. SCREEN 17 — CHAT (doubt-chat, alias chat)
- 24. SCREENS 18–20 — FRIENDS, STUDY GROUPS, DISCUSSION FORUM
- 25. SCREENS 21–22 — EXPLORE INSTITUTES (institutes) & INSTITUTE PROFILE (institute-profile)
- 26. SCREENS 23–24 — LEGAL PAGES & NOTIFICATIONS
- 27. CROSS-CUTTING BEHAVIOUR
- 28. STATE MATRIX — WHAT CHANGES FOR WHICH STUDENT
- 29. COPY RULES (and a starter library)
- 30. DELIVERABLES CHECKLIST (your output is complete only when all are true)
- 31. APPENDIX
- 32. ONE-PAGE CHEAT SHEET (print this; it is the whole brief in 40 lines)

**PART B — DEEP SPECIFICATION (component sheets, wireframes, data contracts, journeys)**

- 33. COMPONENT SPEC SHEETS
- 34. WIREFRAMES
- 35. DATA CONTRACTS (what feeds every number)
- 36. JOURNEY SCRIPTS (click-by-click, with the feedback the student must see)
- 37. VALIDATION & MESSAGE CATALOGUE
- 38. MOTION & INTERACTION MICRO-SPEC
- 39. SAMPLE PERSONA & MOCK DATA (fill your frames with this)
- 40. RESPONSIVE MATRIX (what changes at each breakpoint)
- 41. KEYBOARD, FOCUS & ARIA MAP
- 42. PER-SCREEN QA CHECKLIST
- 43. DESIGN TOKENS (machine-readable)
- 44. FIGMA / HAND-OFF STRUCTURE
- 45. REUSING THIS BRIEF FOR THE OTHER FOUR ROLES (later)

---

## 0. HOW TO USE THIS DOCUMENT (read this first)

1. Read §1–§5 fully before you draw anything. They define the product, the role model, the visual language and the hard rules.
2. §6 is the **information architecture**: the exact list of screens and where they open from.
3. §7 onward is a **screen-by-screen specification**. Treat each numbered screen as a contract:
   - What the screen is for
   - Where the user arrives from
   - Exact layout and grid
   - Every component, its size, its states and its behaviour
   - Exact copy strings (keep them; the wording is deliberate)
   - Empty / loading / error / permission-denied states
   - Responsive behaviour at each breakpoint
   - Accessibility requirements
4. §27 is **cross-cutting behaviour** (navigation, URL, loading/error philosophy, honesty, accessibility) and **§28 is the behaviour matrix** — the rules that decide what a screen shows for different student states (school-only, exam-track, class 1–8 vs 9–12, linked/unlinked parent, etc.). Apply the matrix before finalising any screen.
5. §29 is the **copy rulebook** and the list of fixed strings that must not be reworded.
6. **§30 is the deliverables checklist** — your output is only complete when every box is ticked. **§31 is the appendix** (raw token tables, full label lists, exam and subject lists) and **§45** shows how the same brief extends to the other four roles.
7. **Part B (§33–§44) is the build sheet.** Use it while you draw, not after:
   - §33 component sheets (anatomy, props, state matrices, do/don't)
   - §34 ASCII wireframes for the major screens at desktop and mobile
   - §35 data contracts — the exact source, formula and fallback for every number you print
   - §36 click-by-click journey scripts with the feedback the student must see
   - §37 validation rules and the verbatim message catalogue
   - §38 motion micro-specs (durations, curves, reduced-motion fallbacks)
   - §39 a complete sample persona with realistic data — **use this data in your comps**
   - §40 responsive matrix per screen
   - §41 keyboard, focus order and the exact ARIA label table
   - §42 the ten-point per-screen QA checklist
   - §43 machine-readable design tokens (JSON)
   - §44 Figma / hand-off structure, frame naming and redlines

**Non-negotiable stance:** you are designing a **study workspace**, not a marketing site. Every screen must look like it belongs to one product: same shell, same spacing rhythm, same five corner radii, same five button variants, same motion vocabulary. Do not invent a new visual language per screen. Do not invent features. Do not invent numbers.

---

## 1. WHAT SCHOOL-CONNECT IS (the product in one page)

**School-Connect** is a multi-tenant education platform — part **school campus OS**, part **competitive-exam preparation platform** — that serves Indian students from **Class 1 to Class 12** plus droppers preparing for entrance exams.

It combines, inside one account for one learner:

| Capability | What it actually is |
|---|---|
| **CBT Test Engine** | An NTA-pattern computer-based-test player: question palette, timer, section navigation, mark-for-review, multi-correct support, auto-submit, scorecard with per-question solutions. |
| **PYQ Bank** | Previous-year-question explorer per exam → subject → chapter → paper, with attempt history, accuracy, total marks, and per-subject verdicts. |
| **AI Revision** | Spaced-repetition flashcard decks (SRS), weak-topic packs, short notes, formula sheets, rapid drill, mistake notebook. |
| **AI Tutoring** | A proactive "Connect AI" assistant plus ten one-shot study tools (Explain, Note Taker, Summary, Flashcards, Quiz, Step-by-Step Solve, Exam Questions, Formula Sheet, Mnemonics, Explain-Like-I'm-5). |
| **Library** | NCERT books (PDF reader) + school/teacher-uploaded material + the student's own shelf. |
| **Book Store** | A marketplace where teachers/publishers list free or paid books; purchases land on the student's shelf. |
| **Institute Directory** | A public directory of coaching institutes and schools; students browse, read a public profile, and send join requests. |
| **Social layer** | 1:1 and group chat (with voice notes, images, files, formula messages, WebRTC audio/video calls), friends, study groups, discussion forum. |
| **Analytics** | Readiness score, accuracy trends, subject strength/weakness, study heatmap, and exportable reports. |
| **Syllabus Tracker** | Chapter → micro-topic checklist per class and exam, with status, last-studied date and links to notes/PYQs/AI. |

The same platform exposes **five role-isolated portals**, each with its own home screen and its own navigation allow-list:

1. **Student** ← *the only portal this document covers*
2. Parent
3. Teacher
4. Institution Admin
5. Platform Admin (a capability carried by an ordinary account, not a fifth role string)

A student can be **school-linked** (belongs to an institution, sees Classroom Tests) or an **independent candidate** (self-study for JEE/NEET/etc.), or both. This single fact reshapes the dashboard, sidebar and several screens — see §16.

**Tech context you must design inside** (for hand-off realism):
- React + TypeScript + Vite SPA, Tailwind CSS v4, `motion` (Framer Motion successor), `lucide-react` icons.
- Dark-first UI with a full light theme, toggled by a `.dark` / `.light` class on `<html>`.
- Navigation is a `?view=` query parameter, so **every screen is deep-linkable** and the Back button works.
- Mobile PWA (installable), 320 px minimum supported viewport, `overflow-x: hidden` globally.
- Local storage / Supabase dual mode; demo personas exist, so any "empty" state must look intentional, never broken.

---

## 2. THE FIVE ROLES — WHAT THE STUDENT MUST NEVER SEE

Design the student portal as a **closed world**. These screens belong to other roles and must not appear anywhere (not in navigation, not in search, not as a teaser card, not as a disabled button):

- Teacher: Teaching Desk, Faculty batches, Create Question, Create Test, Doubts desk, Marketplace seller tools.
- Institution Admin: Campus Overview, Batches, Enrolled Students, Faculty Showcase, Campus CBT, Attendance, Timetable, Fees/Payments, Settings, Public Profile, Join Requests.
- Parent: Child Live Overview, AI Progress Guard Reports, CBT Scorecards for a child, Linked Child Accounts.
- Platform Admin: the owner's console.

**The student's own allow-list** (exactly these; anything else is unreachable):
`dashboard`, `study`, `revise`, `pyq`, `test-series`, `cbt-engine`, `cbt-live`, `test-result`, `ncert`, `syllabus`, `doubt-chat`, `chat`, `history`, `bookmarks`, `daily-goals`, `ai-tools`, `mind-maps`, `mind-map-flashcards`, `analytics`, `friends`, `study-groups`, `forum`, `book-store`, `institutes`, `institute-profile`, plus legal pages (`tos`, `privacy`, `contact`, `refund`).

**Role accent:** student = **cyan**. Parent = emerald, Teacher = purple, Institution Admin = amber. The student's own surfaces, badges and the logo status dot use cyan; the *primary action* colour stays the shared brand blue (see §3). Do not turn the whole student portal pure cyan — cyan is a **role marker**, blue is the **action colour**.

---

## 3. HARD RULES (violate none of these)

### R1 — Truthfulness is a visual requirement
No fabricated metrics. If a value is unknown, render `—` (em dash), not `0%`, not a fake bar. If a list is empty, show a **specific empty state** that explains why and offers the next action. Numbers shown must be countable from the student's real data (topics completed, tests attempted, questions practised, study minutes).

### R2 — Never a dead control
If a feature is not available for this student's state (e.g. Map view, Follow institute, Chat with parent when no parent is linked), you either **hide** it or **show it disabled with a `title` that says why**. A button that looks live and does nothing is a defect.

### R3 — Nothing is hover-only
Every action must be reachable by tap and by keyboard. Message actions open an action sheet; row actions are real buttons inside the row. Hover may *enhance*, never *be the only path*.

### R4 — Five radii, five button variants, one type scale
Do not introduce a sixth corner radius, a sixth button colour or a new font size. Use the token set in §4.

### R5 — Touch targets ≥ 44 × 44 px
Minimum `min-h-11` for interactive rows on mobile; 40 px (`h-10`) allowed only for icon-only desktop controls with a 44 px hit area.

### R6 — Colour is never the only carrier
Status is always colour **plus** word **plus** icon (e.g. "Completed ✓", "Needs Revision ↻"). Charts carry labels and a legend. Active nav has `aria-current="page"` plus a filled background plus a left rail.

### R7 — Two themes, one component set
Every screen must be designed twice: dark (default) and light. Do not design light mode as "dark mode with inverted hexes" — use the remap in §4.2. Nothing may become invisible in either theme (that includes `text-white` on a surface that turns white).

### R8 — The chat is pinned, the page is not
Chat screens fill the viewport exactly: no page scroll, only the message list scrolls, composer pinned to the bottom, above the mobile bottom bar and above the safe-area inset.

### R9 — Exam-switch must be visible
When the student changes Target Exam, the content on Study / Revise / PYQ / Syllabus changes. The UI must make the current scope obvious at the top of those screens (an exam chip) and must never silently keep NEET-only chapters after switching to JEE.

### R10 — Motion respects the user
All animation is ≤ 300 ms, uses the shared springs, and completely disables under `prefers-reduced-motion: reduce`. No parallax, no autoplay carousels, no looping distractions in a timed test.

### R11 — Hindi/Hinglish microcopy is part of the brand
A handful of strings are intentionally Hinglish (e.g. *"Meri Study"*, *"Meri Books / Bikri"*, *"Sab kuch ek jagah"*). Keep them. Everywhere else: **sentence case**, second person ("you"), short verbs, no exclamation-mark spam, no "Oops!".

### R12 — The exam must be sacrosanct
Inside `cbt-engine` / `cbt-live`: the sidebar, the navbar cluster, the mobile bottom bar and the AI assistant are **all hidden**. The only chrome is the test's own header (timer, section, palette toggle, submit). Nothing may steal focus or navigate away without a confirm dialog.

---

## 4. THEME & VISUAL LANGUAGE

### 4.1 Brand
- **Name:** School-Connect (wordmark: "School" in white/near-black + "Connect" in cyan).
- **Logo glyph:** graduation cap inside a rounded-square (12 px radius) with a **cyan-500 → blue-600 → indigo-600** diagonal gradient, white glyph, soft blue glow (`shadow-blue-500/25`), 1 px white/20 inner border. On hover: scale 1.05 and the cap rotates −6°. A **2.5 px role dot** sits at the bottom-right of the logo tile, ringed with the surface colour: **student = cyan-400**.
- **Personality:** focused, calm, exam-serious. Not playful, not neon, not "edtech cartoon". Illustration is used sparingly (one hero illustration per empty state at most).

### 4.2 Colour system

**Dark theme (default).** The entire app is built on Tailwind's `slate` ramp plus six accent families.

| Token | Value | Used for |
|---|---|---|
| `--bg-canvas` | `#020617` (slate-950) | App background |
| `--bg-surface` | `#0f172a` (slate-900) | Cards, sidebar, navbar |
| `--bg-elevated` | `#172135` (slate-850, custom) | Raised fills, nested tiles, hovers |
| `--bg-muted` | `#1e293b` (slate-800) | Inputs, inset fills, skeleton |
| `--border-subtle` | `rgb(148 163 184 / .08)` | Card + nested-tile hairlines |
| `--border-divider` | `rgb(148 163 184 / .14)` | Section rules, table dividers |
| `--border-control` | `rgb(148 163 184 / .22)` | Inputs, secondary buttons |
| `--text-primary` | `#f8fafc` | Headings, key numbers |
| `--text-secondary` | `#cbd5e1` | Body copy |
| `--text-muted` | `#94a3b8` | Meta, captions, placeholders |
| `--accent-primary` | `#3b82f6` | Primary buttons, focus rings, links |

There is also a `--color-slate-850: #172135` and `--color-slate-750: #293850` step so that `bg-slate-850` / `hover:bg-slate-750` exist as real utilities. Use them instead of arbitrary hexes.

**Light theme.** Light mode is produced by **remapping the slate ramp**, not by rewriting components:

| Token | Dark | Light |
|---|---|---|
| canvas (slate-950) | `#020617` | `#dce4ee` (clearly grey, so white cards pop) |
| surface (slate-900) | `#0f172a` | `#ffffff` |
| raised (slate-850) | `#172135` | `#f4f7fa` |
| inset (slate-800) | `#1e293b` | `#e4ebf3` |
| stronger hairline (slate-750) | `#293850` | `#d2dce8` |
| border (slate-700) | `#334155` | `#b4c3d5` |
| text strong | `#f8fafc` | `#0f172a` |
| text body | `#cbd5e1` | `#1e293b` |
| text muted | `#94a3b8` | `#47566b` |
| accent | `#3b82f6` | `#2563eb` |

Rules for the light remap you must respect while designing:
1. **Only the surface scale (950→700) flips.** Slate 100→500 keep their real light values, because components are authored both dark-first (`text-slate-100`) and light-first (`bg-slate-100 dark:bg-slate-800`). Never design a card whose only fill is `bg-slate-100`.
2. **`text-white` flips to the dark ink** in light mode, *except* inside solid accent fills (a blue button's white label stays white). Design accordingly: white is a *fill-relative* colour, not an absolute.
3. **Accent "dark tint" boxes invert deliberately.** A `bg-emerald-950/40 text-emerald-300` status box becomes a light `emerald-50` fill with `emerald-700` text. So a tinted status chip is safe; a hardcoded `#0b3b2e` is not.
4. **Shadows are slate-tinted and softer in light mode** (1 px/2 px/8 px/20 px/28 px/36 px blur ladder, `rgb(15 23 42 / …)`). Never a pure-black shadow on light.
5. **Native controls follow the theme** (`color-scheme: dark|light`), so date pickers and scrollbars match.

**Accent families** (each has a `-300` text/dark-tint version and a `-600/-700` solid version; both themes must work):
blue · cyan · emerald · teal · sky · indigo · violet · purple · fuchsia · pink · rose · red · orange · amber · yellow · lime.

**Subject colour coding** — used consistently on chips, bars, icons across every screen:

| Subject | Dark tint | Icon/text | Light equivalent |
|---|---|---|---|
| Physics | `bg-sky-950/60` `border-sky-500/30` | sky-300, `#38BDF8` | sky-50 / sky-700 |
| Chemistry | `bg-emerald-950/60` `border-emerald-500/30` | emerald-300, `#34D399` | emerald-50 / emerald-700 |
| Mathematics | `bg-violet-950/60` `border-violet-500/30` | violet-300, `#A78BFA` | violet-50 / violet-700 |
| Biology | `bg-rose-950/60` `border-rose-500/30` | rose-300, `#FB7185` | rose-50 / rose-700 |
| Computer Science | `bg-cyan-950/60` | cyan-300 | cyan-50 / cyan-700 |
| English / English Proficiency | `bg-amber-950/60` | amber-300 | amber-50 / amber-700 |
| Logical Reasoning | `bg-indigo-950/60` | indigo-300 | indigo-50 / indigo-700 |
| Aptitude | `bg-orange-950/60` | orange-300 | orange-50 / orange-700 |
| Science (Class 6–10) | `bg-teal-950/60` | teal-300 | teal-50 / teal-700 |

**Status colours** (fixed, used everywhere):
- Success / completed → emerald (`#34D399` on dark, `#047857` on light), chip fill `bg-emerald-500/20`.
- Warning / due / pending → amber (`#FBBF24` / `#B45309`), chip `bg-amber-500/20`.
- Danger / overdue / incorrect → rose (`#FB7185` / `#BE123C`), chip `bg-rose-500/20`.
- Info / neutral meta → blue or slate.
- Brand CTA → blue-600 (`#2563EB`), hover blue-500, active blue-700.

### 4.3 The "exam console" dashboard skin (one deliberate exception)

The student **dashboard** (only) wears a deeper navy "exam console" skin that reads like a cockpit rather than a generic card grid. It is still built from the same tokens, but with its own local palette — reproduce it exactly:

| Role | Value |
|---|---|
| Card fill | `linear-gradient(126.87deg, #081426 0%, #020F20 71.43%)` |
| Card border | `#253349` (1 px) |
| Card radius | **15 px** (the dashboard's one bespoke radius; use 16 px elsewhere) |
| Heading colour | `#f6f5fa` |
| Body / meta | `#cbd5e1`, secondary `#d6d8e8`, muted `#bbc1d7` |
| Primary data accent (cyan) | `#38BDF8` |
| Action / bar blue | `#2563EB`, deep fill `#00326B` |
| Inset well | `#030C1B`, chip fill `#081426` |
| Success | `#34D399` on `#064E3B` |
| Violet | `#a855f7` on `#2e1065`; highlight `#c084fc` |
| Trend violet | `#7C3AED` |
| Streak | flame fill `#b45309`, stroke `#fb923c` |
| Empty cell | `#1E293B` on `#253349` |

**Light-mode rule for this skin:** the navy card gradient becomes a white card with a light navy hairline; the "no activity" heat cell becomes `#dfe7f2`; the cyan/violet accents darken one step for contrast. The console *rhythm* (dense KPI strip, thin 1.5 px progress bars, small caps-ish labels) stays identical.

### 4.4 Typography

- **Families:** `Inter` (400/500/600/700) for UI; `Roboto` (400/500/700) available for long-form/reading surfaces. Monospace (`font-mono`) **only** for the School-Connect ID and numeric badges inside chips.
- **Fluid scale** (320 px → 1280 px viewport), all in `rem`:

| Token | Range | Typical use |
|---|---|---|
| `text-xs` | 0.75 → 0.8125 rem (12 → 13 px) | meta, captions, badges, chip labels |
| `text-sm` | 0.875 → 0.9375 rem (14 → 15 px) | body, list rows, form labels |
| `text-base` | 1 → 1.0625 rem (16 → 17 px) | primary body, composer, inputs (never < 16 px on mobile — Safari zooms) |
| `text-lg` | 1.125 → 1.25 rem (18 → 20 px) | card titles |
| `text-xl` | 1.25 → 1.5 rem (20 → 24 px) | section headers |
| `text-2xl` | 1.5 → 1.875 rem (24 → 30 px) | page title (tablet) |
| `text-3xl` | 1.875 → 2.375 rem (30 → 38 px) | page title (desktop), hero numbers |

- **Weights:** 400 body, 500 titles on the dashboard ("medium", not bold), 600 labels/buttons, 700 emphasis and the wordmark (black 900).
- **Dashboard hero:** 25 px → 30 px, weight 500, letter-spacing −0.35 px. **KPI numbers:** 42 px → 47 px, weight 500, line-height 1.25. Follow that: numbers are *large but not bold*; boldness is reserved for labels and CTAs.
- **Line-height:** 1.2 for numbers, 1.25–1.35 headings, 1.5–1.6 body, 1.25 in dense tables.
- **Letter-spacing:** −0.35 px on the hero only; `tracking-wide` (0.025em) on small section labels; `tracking-tight` on the wordmark and mobile tab labels.

### 4.5 Radius scale (exactly five)

| Token | px | Used for |
|---|---|---|
| `xs` | 4 | chips, legend dots, heat-map cells, progress pips |
| `control` | 8 | buttons, inputs, selects, badges, small buttons |
| `tile` | 12 | nested tiles, list rows, icon tiles, quiz options |
| `card` | 16 | cards, panels, modals, sheets, video/PDF frames |
| `pill` | 9999 | pills, avatars, progress tracks, filter chips, FAB |

Dashboard cards use 15 px (see §4.3). Nothing else may use 15 px. `rounded-xl sm:rounded-2xl` responsive pairs are allowed because both sides map to tokens (12 / 16).

### 4.6 Spacing, grid and density

- **Base unit:** 4 px. Steps used: 2, 4, 6, 8, 10, 12, 14, 15, 16, 18, 19, 20, 24, 28, 32, 40, 48, 64.
- **Page padding:** 16 px mobile (`p-4`), 20–24 px tablet, 24–32 px desktop. Dashboard uses **19 px** vertical rhythm between blocks and **15 px** gutters inside the KPI strip — match that if you redesign the dashboard; elsewhere use 16/24.
- **Card padding:** 16 px dense, 20 px standard, 24 px airy hero.
- **Grid:** mobile 1 column; ≥ 640 px 2 columns; ≥ 1024 px 2–3; ≥ 1200 px (`min-[75rem]`) full console grid; ≥ 1400 px (`min-[87.5625rem]`) type and paddings step up once more.
- **Custom breakpoints to support:** `min-[390px]` (wordmark appears), `sm 640`, `md 768`, `lg 1024` (sidebar becomes permanent), `xl 1280`, `min-[75rem] 1200`, `min-[87.5625rem] 1400`.
- **Max content width:** 1440 px including the 256 px rail; the content column never exceeds ~1180 px and never centres a 700 px column on a wide screen (this is a workspace, not an article).
- **Density target:** a 1366 × 768 laptop must show the dashboard KPI strip **and** the second row's top edge without scrolling.

### 4.7 Elevation, borders and glass

- Borders do the work; shadows are supporting. Cards: 1 px hairline + **no** shadow in dark mode (or `shadow-xs`); hover raises to `shadow-md` and border brightens one step.
- Sticky chrome (navbar, mobile bottom bar, chat header/composer) uses `bg-slate-950/95` + `backdrop-blur-xl` + bottom/top hairline.
- Modals: `bg-slate-900`, 1 px `slate-800`, `shadow-2xl`, backdrop `bg-slate-950/70` + `backdrop-blur-sm`.
- Focus: 2 px `ring-blue-500` + `ring-offset-2 ring-offset-slate-950` (offset flips in light mode). Never remove the focus ring.

### 4.8 Motion vocabulary

| Primitive | Spec | Use |
|---|---|---|
| `PageLoadFade` | opacity 0→1, 200 ms, translate-y 6 px→0 | every view mount |
| `StaggerList` / `StaggerItem` | children enter 40 ms apart, 220 ms each | card grids, chat list, tool picker |
| `AnimatedCard` | spring `stiffness 300, damping 26` on hover lift 2 px | clickable cards |
| `buttonSpring` | `stiffness 400, damping 22`, scale 0.97 on press | every primary button |
| `cardSpring` | `stiffness 260, damping 24` | sheets, drawers |
| `animate-fadeIn` | 150 ms opacity | overlays, tooltips |
| `animate-scaleUp` | scale 0.96→1 + opacity, 180 ms | modals, popovers |
| `animate-slideLeft` | translate-x 12 px→0, 200 ms | toast/inline notices |
| `.chat-pop` | scale 0.9→1 with a small overshoot, 160 ms | new chat bubble |
| `StreakCounter` | count-up 600 ms | streak and KPI numbers on mount |
| `fireGoalConfetti` | 600 ms, ≤ 24 particles, once per goal | goal completion — **not** inside tests |
| Timer ring | linear sweep, 1 s tick, no easing | CBT timer |

Sun/moon theme toggle: the two glyphs cross-fade + rotate with a spring (rotate ±90°, scale 0.4→1). Nothing else animates on the navbar.

`prefers-reduced-motion`: all of the above collapse to a 0 ms opacity swap; confetti and count-up are skipped entirely.

### 4.9 Iconography

- **Library:** `lucide-react`, stroke width **1.7–2**, sizes 14 / 16 / 17 / 18 / 20 / 21 / 22 / 23 / 24 / 28 / 30 / 36 / 42.
- Nav icons 20–22 px; card corner icons 30–42 px; inline meta icons 14–18 px.
- **Canonical icon → meaning map** (use these, do not substitute):

| Meaning | Icon |
|---|---|
| Dashboard / home | `LayoutDashboard` |
| Explore institutes | `Compass` |
| Chat | `HelpCircle` (nav) / `MessageCircle` (inline) / `MessagesSquare` (forum) |
| Syllabus tracker | `MapPin` |
| Mind map & flashcards | `Network` |
| Revise | `RotateCcw` |
| Study | `BookOpen` |
| PYQ | `FileQuestion` / `FileText` |
| Classroom tests | `Timer` / `ListChecks` |
| Library | `Library` |
| Book store | `Store` |
| Test history | `History` |
| Bookmarks | `Bookmark` |
| Friends | `UserPlus` (nav) / `Users` |
| Study groups | `Users` |
| Daily goals | `CheckSquare` |
| Analytics | `BarChart3` |
| AI | `Sparkles` |
| Streak | `Flame` |
| Target / goal | `Target` |
| Accuracy | `TrendingUp` |
| Trophy / rank | `Trophy` / `Award` |
| Clock / duration | `Clock` / `Clock3` |
| Calendar | `Calendar` / `CalendarDays` |
| Download / export | `Download` |
| Back | `ArrowLeft` |
| Breadcrumb / forward | `ChevronRight`, `ArrowRight` |
| Close | `X` |
| Menu (mobile) | `Menu` |
| Send | `Send` (paper plane) |
| Mic (voice note) | `Mic` |
| Attach | `Paperclip` / `Plus` |
| Formula in chat | `Sigma` |
| Verified | `BadgeCheck` |

### 4.10 Illustrations

Only three illustration roles exist; each is a **flat, two-tone line illustration in the role accent + one neutral**, drawn on the card's own background (no boxes, no photos, no 3D):
1. **Empty state** — e.g. an open book with a spark, a calendar with a tick, a chat pair. 96–140 px, centred, 60 % opacity, above the empty-state text.
2. **Card corner accent** — e.g. the upcoming-test card's test-sheet + pencil, the chat cards' speech-pair. Bleeds off the card's right edge at 40–60 % opacity, never overlapping text.
3. **Hero/marketing** — only on the public landing and auth screens (a student at a laptop, muted navy + cyan).

No stock photos of people anywhere inside the workspace. Avatars are initials-on-tinted-circle or an uploaded image (36 px in sidebar, 32 px in navbar, 64 px in profile).

### 4.11 Component vocabulary (the only components that exist)

**Button** — five variants, one geometry:
| Variant | Dark | Light | Use |
|---|---|---|---|
| `primary` | `bg-blue-600 text-white` hover `blue-500` | `bg-blue-600` | the ONE main action per surface |
| `secondary` | `bg-slate-800 text-slate-200 border-slate-700` | `bg-white border-slate-300` | toolbars, filters, nav chips |
| `ghost` | transparent, hover `bg-slate-800` | hover `bg-slate-100` | tertiary, icon buttons |
| `danger` | `bg-rose-600 text-white` | same | delete, leave group, end call |
| `success` | `bg-emerald-600 text-white` | same | submit payment, mark paid |

Sizes: `sm` h-9 / `md` h-10 / `lg` h-12; radius 8 px; padding 12–16 px; icon gap 8 px; `fullWidth` option; `align="left"` for menu rows. Icon-only buttons are square with an `aria-label`.

**Chip / filter chip** — pill, 1 px border, 12–13 px text, 28–32 px tall; three states: default (slate-800/700 text-slate-300), active (`bg-blue-600/15 border-blue-500/50 text-blue-300`), disabled (40 % opacity). Subject chips are tinted per §4.2.

**Badge (count)** — in sidebar and on cards: `rounded border px-1.5 py-0.5 font-mono text-xs font-semibold`, colours per meaning (rose = unread, emerald = new requests, amber = due/left, blue = info). Never more than one badge per nav row.

**Card** — `rounded-2xl border bg-slate-900 p-5`; header row = title (text-lg 500) + optional action/meta on the right; body; optional footer with a ghost text link + arrow.

**Stat tile** — label (13 px muted, uppercase optional) + big number (42–47 px) + delta line (emerald/rose + "% vs last test") + optional sparkline (SVG polyline, 3 px, accent colour) + optional corner glyph.

**Progress bar** — track `h-1.5 rounded-full bg-slate-800` (dashboard `#1E293B`), fill subject colour, `width: %`, no animation on mount beyond a 400 ms width transition.

**Ring (donut)** — conic gradient `accent 0→deg, track 0` on a `rounded-full`, with an inner punched circle of the surface colour carrying the % (dashboard: 84→108 px outer, 68→90 px inner).

**Table** — sticky header, 12–13 px uppercase-less labels, row height 52–60 px, hairline dividers, no zebra. On < 768 px a table becomes **stacked cards** (label above value), never a horizontally scrolled table with hidden columns — except the syllabus table, which may scroll horizontally with `overflow-x-auto` and a visible edge fade.

**Modal / sheet** — centre dialog (max-w-lg / max-w-2xl), radius 16, `animate-scaleUp`, focus trap, Escape closes, backdrop tap closes (destructive confirms require an explicit button). On mobile a bottom sheet: full width, top corners 16 px, drag handle 36 × 4 px, max-h 90 vh, internal scroll.

**Toast / inline notice** — never a floating toast for errors that need a decision; use an inline strip at the top of the affected card: icon + message + optional action, `role="alert"` for errors, `role="status"` for success. Auto-dismiss 2.5 s for copy confirmations only.

**Skeleton** — `bg-slate-800` blocks with a 1.4 s shimmer, same shape as the real content. Never a spinner for a full page; spinner only inside a button (`Loader2` spinning) or a small inline region.

**Empty state** — illustration + bold line (what's missing) + one muted line (why / how to fix) + one primary action. Always specific:
- "No bookmarks yet" / "Save questions from your practice or test solutions to see them here." / [Find questions]
- "No chapters match the selected class, exam or filters." / (no action, change the filter above)
- "No parent linked" / [Copy your ID to share]

**Avatar** — initials on `bg-slate-700`, 1 px `ring-cyan-400/40` for the student, image option, sizes 24/28/32/36/40/64.

**Tabs** — underline style: active = 2 px blue bottom border + `text-white`; inactive = `text-slate-400`; horizontally scrollable on mobile with edge fade; 44 px tall.

**Composer (chat)** — auto-growing textarea (1 → 6 rows), 8 px radius, `bg-slate-800`, placeholder "Message", left `+` (attach sheet), right `Mic` (voice), `Send` turns blue when non-empty; Enter sends, Shift+Enter newline.

### 4.12 Layout shell (identical on every student screen)

```
┌──────────────────────────────────────────────────────────────────────┐
│ NAVBAR  sticky top, h-14 mobile / h-16 desktop, bg-slate-950/95      │
├───────────────┬──────────────────────────────────────────────────────┤
│ SIDEBAR       │  CONTENT                                             │
│ 256 px (lg+)  │  page padding 16/24/32, max ~1180 px                 │
│ scrolls       │  scrolls independently                               │
│ independently │                                                      │
├───────────────┴──────────────────────────────────────────────────────┤
│ MOBILE BOTTOM NAV (md:hidden)                                        │
└──────────────────────────────────────────────────────────────────────┘
```

- **Sidebar:** 256 px on `lg+`, `fixed inset-y-0 left-0` on mobile as a drawer at **60 vw, max 280 px, min 220 px**, translated off-canvas when closed with a `bg-slate-950/60` backdrop. Collapsible to 0 on desktop via the navbar hamburger (the collapse must override `min-width`, otherwise it floors at 220 px and leaves an invisible rail). Contents: header row ("Navigation Menu" + role chip `student` + close), profile card (avatar 36 px, name, role + SC-ID mono, whole card opens the profile modal), three collapsible groups with uppercase 11 px headings and chevrons, each nav row 40 px tall with icon 20–22 px, label 14 px, optional badge, active state = `bg-blue-600/15 text-white` + 3 px left rail in blue/cyan, hover = `bg-slate-800`. Footer: nothing but a small version/help line — the profile lives at the top.
- **Navbar (left → right):** hamburger → logo + wordmark + role chip + role tagline → exam switcher (student only, see §7.3) → streak pill (`Flame` + "12-Day Streak" / "Start Streak") → *spacer* … right cluster: SC-ID pill (`ID: SC-STU-4821` + copy icon) → "Connect AI" button (`Sparkles`, pulses) → theme toggle → role preview (demo only) → notifications bell with dot → avatar menu.
- **Mobile navbar:** hamburger · centred current-view title (13 px, `aria-live="polite"`) · notifications · avatar. Everything else moves into the drawer or the bottom bar.
- **Mobile bottom bar (5 tabs, `md:hidden`, `fixed bottom-0 inset-x-0 z-40`):** **Home** · **Study** · **AI** (raised 48 px circular FAB, centre, gradient `--ai-brand` family, −16 px top margin) · **Chat** · **Library**. Each tab = icon 20 px over a 12 px label, `flex-1`, active = filled primary-style pill behind icon+label, `aria-current="page"`. Safe-area bottom padding is baked in. **The bar is hidden entirely on `cbt-engine` and `cbt-live`, and the AI tab is hidden on views that do not mount the assistant.**
- **Page header pattern (every screen):** left = H1 (24–30 px, 600) + one line of muted subtitle; right = screen-level actions (export, filters, primary CTA). On mobile the actions wrap under the title and icon-only controls collapse into a `⋯` menu.
- **Nested screens:** a nested view (e.g. "More bookmark tools", "Analytics details", "Full syllabus") opens **in place**, not as a new page: it replaces the content area, gains a back link row ("← Back to overview") at the top, and the URL does not change. Breadcrumb style: `ArrowLeft` 16 px + label, ghost button, 44 px tall.

---

## 5. THE STUDENT — IDENTITY, DATA AND THE RULES THAT CHANGE THE UI

### 5.1 Profile fields a student has

| Field | Example | Where it shows |
|---|---|---|
| `name` | "Asha Verma" | navbar, sidebar, dashboard greeting, profile |
| `role` | `student` | role chip, accent colour |
| `schoolConnectId` | `SC-STU-4821` | navbar ID pill (mono), sidebar, profile, share sheet |
| `email`, `phone` | — | profile → Contact |
| `standardClass` | `Class 12` / `Class 8` | class scope everywhere, syllabus, signup |
| `enrolledExams` | `['JEE Main', 'WBJEE']` | exam switcher, dashboard PYQ card, study scope |
| `targetExam` | `JEE Main` | legacy single-exam fallback |
| `attemptYear` | `2027` | exam switcher countdown, analytics |
| `attemptStatus` | `1st attempt` / `Dropper` | onboarding, analytics copy |
| `avatar` | initials or image | avatar everywhere |
| `institutionId`, `institutionName` | school link | Classroom Tests availability, profile |
| `subjects` (school) | `['Physics','Chemistry']` | subject scope for school-only students |
| parent link state | linked / request pending | "Chat with Parent" card, profile |
| `theme` | dark / light | persisted preference |

### 5.2 The three student shapes (this drives half the design)

**A. School-only student** — `enrolledExams: []`. No entrance exam. Sees *school syllabus* language, no exam switcher (a disabled chip says "School syllabus · Class 8"), no PYQ nav item on mobile (Study tab opens Syllabus instead), no "Solved PYQs" KPI (the card becomes "Practice" / "Open Study").

**B. Exam-track student** (most common) — one or more `enrolledExams`. Sees the exam switcher with "Your exams" and "Add another exam", PYQs, exam-scoped Study/Revise/Syllabus, and the PYQ KPI.

**C. School + exam (dual)** — institution-linked *and* prepping. Sees BOTH: Classroom Tests (from the school) **and** the PYQ/mock track. The sidebar shows *Classroom Tests* only for this student; a pure independent candidate sees the test series but never a school-only paper.

**Class rule:** the exam track is only offered for **Class 9–12 and droppers**. Class 1–8 students never see a target-exam picker, never see exam chips, and their syllabus scope is "School syllabus" with subjects Science + Mathematics (+ others published for their class).

**Dropper:** `standardClass` may be `Dropper` and the class scope selector then reads "Dropper (Class 12 passed)". Copy must never call a dropper "Class 12" in a way that implies they are still in school.

### 5.3 Parent link states

- **Linked** → dashboard shows "Chat with Parent" as an actionable card; profile shows "Parent linked · <name>".
- **Not linked** → the card becomes an *invite*: tapping copies the student's SC-ID and shows `role="status"`: "Your School-Connect ID was copied — send it to your parent so they can link you." If the clipboard is blocked: "Copy this ID and send it to your parent: SC-STU-4821". Never show a live-looking chat button when no channel exists.
- **Incoming request pending** → a subtle banner in the dashboard "Your parent has requested to link · Review" that opens the profile → Requests section with Accept / Decline (both 44 px).

### 5.4 Teacher link / class group

If the student belongs to a class group, the dashboard's second quick-action card opens that class chat ("Chat with Teacher"). If no teacher channel exists, hide rather than disable-with-no-reason; the copy for the card is "Clear doubts and stay ahead."

### 5.5 Content scope rules the designer must honour

1. **One exam at a time is "current".** The switcher changes `currentExam`; choosing from "Add another exam" **enrols** it (a second exam joins, never replaces).
2. Every scoped screen shows the scope: `Class 12 · JEE Main` chips at the top; changing either updates the content *immediately* and resets subject filters to "All".
3. Scope fallbacks: if an exam has no chapters tagged, do **not** dump every chapter — show "No chapters published for this exam yet" + an "Include general material" toggle (off by default).
4. Subject scope follows the exam: JEE → PCM, NEET → PCB, Boards → all published, Class 6–10 → Science + Mathematics.
5. Content the student has not published/has no record for shows `—`, never 0.

---

## 6. INFORMATION ARCHITECTURE — THE STUDENT'S COMPLETE SITE MAP

| # | Screen | View key | Opened from | Sidebar label |
|---|---|---|---|---|
| 1 | Landing / public home | (root, signed out) | direct visit | — |
| 2 | Login / Create account | (auth) | logo when signed out, CTAs | — |
| 3 | Onboarding wizard | (post-OAuth / signup) | after first sign-in | — |
| 4 | **Dashboard** | `dashboard` | logo click, Home tab, sign-in | Dashboard |
| 5 | **Study** | `study` | sidebar, dashboard cards | Study |
| 6 | **Revise** | `revise` | sidebar, dashboard revision card | Revise |
| 7 | **Previous Year Questions** | `pyq` | sidebar, dashboard PYQ card | Previous Year Questions (PYQs) |
| 8 | **Classroom / Test Series** | `test-series` | sidebar (school-linked only), dashboard upcoming test | Classroom Tests |
| 9 | **CBT Test Player** | `cbt-engine` / `cbt-live` | "Start test" anywhere | (no nav) |
| 10 | **Test Result / Scorecard** | `test-result` | after submit, history row | (no nav) |
| 11 | **My Tests History** | `history` | sidebar | My Tests History |
| 12 | **Bookmark Questions** | `bookmarks` | sidebar | Bookmark Questions |
| 13 | **Daily Goals & Targets** | `daily-goals` | sidebar, navbar streak pill, dashboard | Daily Goals & Targets |
| 14 | **Analytics & Readiness** | `analytics` | sidebar | Analytics & Readiness |
| 15 | **Syllabus Tracker** | `syllabus` | sidebar, dashboard ring, mobile Study tab (school-only) | Syllabus Tracker |
| 16 | **Mind Map & Flashcards** | `mind-map-flashcards` (workspace: `mind-maps`) | sidebar | Mind Map & Flashcards |
| 17 | **Library** (NCERT + school material + my shelf) | `ncert` | sidebar, mobile Library tab | Library |
| 18 | **Book Store** | `book-store` | sidebar, Library | Book Store |
| 19 | **AI Tools** | `ai-tools` | sidebar, dashboard AI card, mobile AI FAB | AI Tools |
| 20 | **Chat** (doubts, parent, teacher, class, friends) | `doubt-chat` (alias `chat`) | sidebar, mobile Chat tab, dashboard chat cards | Chat |
| 21 | **Friends** | `friends` | sidebar → Community | Friends |
| 22 | **Study Groups** | `study-groups` | sidebar → Community | Study Groups |
| 23 | **Discussion Forum** | `forum` | sidebar → Community | Discussion Forum |
| 24 | **Explore Institutes** | `institutes` | sidebar | Explore Institutes |
| 25 | **Institute Public Profile** | `institute-profile` | a directory card's "Connect" | (no nav) |
| 26 | **Profile modal** (overview + settings) | modal | navbar avatar, sidebar profile card | — |
| 27 | **Notifications** panel | popover | navbar bell | — |
| 28 | Legal: Terms, Privacy, Contact, Refund | `tos` / `privacy` / `contact` / `refund` | login footer, profile → Legal | — |

**Sidebar grouping (exact, in this order):**
1. **Core Navigation** — Dashboard · Explore Institutes · Chat (unread badge) · Syllabus Tracker · Mind Map & Flashcards ("N due") · Revise · Study · Previous Year Questions (PYQs) · Classroom Tests *(conditional)* · Library · Book Store · My Tests History · Bookmark Questions
2. **Tools & Performance** — Daily Goals & Targets ("N Left") · Analytics & Readiness · AI Tools
3. **Community** — Friends ("N new") · Study Groups · Discussion Forum

**Back behaviour:** every nav action pushes a history entry (`?view=…`); the browser Back button must step through screens; a refused deep link redirects to the dashboard **once**, with no history entry left behind.

---

## 7. SCREENS: ENTRY, AUTH AND SHELL

### 7.1 Public landing (signed out)

**Purpose:** explain the product in 10 seconds and get the visitor to Create account / Sign in. Public institute browsing is allowed without an account.

- **Shell:** its own marketing shell (no sidebar). Sticky slim header: logo, anchors ("Features", "Exams", "Institutes", "Pricing"), theme toggle, "Sign in" (ghost), "Start free" (primary).
- **Hero:** H1 naming the workspace — e.g. *"One CBT, PYQ and AI Revision Workspace for JEE, NEET and CBSE"* — sub-copy naming classes 1–12 + the exam list, two CTAs (`Start free`, `Explore institutes`), and a **product screenshot frame** (the dashboard console) tilted 0°, 16 px radius, hairline border, soft blue glow. No carousel.
- **Proof strip:** four honest counters (CBT engine, PYQ papers, AI tools = 10, portals = 4/5). No invented user counts.
- **Feature blocks (6):** CBT mocks · PYQ bank · AI revision & flashcards · Syllabus tracker · Library + Book Store · Parent mirror + institute directory. Each = icon tile (40 px, tinted), title, 2 lines, ghost "Learn more".
- **Exam grid:** chips for every supported exam (Boards, JEE Main, JEE Advanced, WBJEE, NEET UG, CUET UG, SSC CGL, UPSC CSE, CBSE 10/11/12, NDA/CDS, BITSAT, MHT CET, KCET, AP/TG EAPCET, GUJCET, COMEDK, VITEEE, Other).
- **Roles strip:** four cards (Student / Parent / Teacher / Institute) with the role colour dot; student card leads.
- **Footer:** legal links, contact, "Made for Indian students".
- **Live preview:** clicking any role card scrolls to a demo CTA — it must **not** sign anyone in.

### 7.2 Login / Create account (split-screen auth)

**Layout:** two columns on `lg+` (left 55 %: illustration panel in a warm **peach/apricot** tone with a student-at-laptop flat illustration, the product promise line, and three checklist points; right 45 %: a **white** sign-in surface — the only white-first surface in the product, even in dark mode). Mobile: single column, illustration panel becomes a 96 px band or is dropped.

- **Right column contents (top → bottom):** logo + wordmark (dark ink on white), H1 "Welcome back" / "Create your account", "Continue with Google" (the primary path, Google glyph + label, 48 px), a hairline "or" divider, email + password fields (`text-base`, 48 px, 8 px radius, visible labels above, show/hide password), inline field errors in rose **below** the field, "Forgot password?" link, submit (48 px, blue), and a switching link "New here? Create an account" / "Already have an account? Sign in".
- **Role selection** on signup: four segmented cards in a 2 × 2 grid (Student default selected) — each with icon + label + one-line description. Selecting **Student** reveals: Full name, Class (select 1–12 / Dropper), Target exam (optional, only for Class 9–12/Dropper, with a "Not preparing for any exam / school only" option presented first-class, not as an afterthought).
- **Google OAuth states:** `processing` (button becomes a spinner + "Signing you in…"), `switching` (secondary route fallback, copy: "Trying another sign-in route…"), `error` (inline rose strip with the reason + Retry). Never leave a spinner running with no timeout.
- **Footer of the card:** "By continuing you agree to our Terms and Privacy Policy" with links, and Contact / Refund links.
- **A11y:** labels are real `<label>`s, errors are `aria-describedby` + `role="alert"`, autofill and password-manager attributes present, no placeholder-only labels.

### 7.3 Onboarding wizard (3 steps, after first sign-in)

- **Shell:** centred card (max-w-xl), logo on top, **progress dots** (3, the active one elongated), step counter "Step 2 of 3" (13 px muted), Back (ghost) / Continue (primary, full width on mobile).
- **Step 1 — You:** name (prefilled from Google), role picker (Student default). Continue is blocked with inline error "Please enter your name."
- **Step 2 — Your study setup (student):**
  - Class: select (Class 1 … Class 12, Dropper).
  - **Prep track (optional):** a clear two-option picker — "School only" vs "Preparing for an entrance exam". If exam: an exam multi-select grid (chips, can pick more than one), attempt year (select, next 3 years), attempt status (1st attempt / 2nd attempt / Dropper / Not decided). For Class 1–8 this whole block is **hidden** and replaced with a quiet line: "You'll follow your school syllabus. Entrance exams unlock from Class 9."
  - Copy tone: never imply an exam is mandatory.
- **Step 3 — Review:** a summary list of what was chosen (class, exam(s), year), each with an "Edit" ghost link that jumps back to that step, plus a "Start learning" primary CTA. Show the generated SC-ID preview: "Your School-Connect ID: SC-STU-4821 — share it with a parent or your school."
- **Behaviour:** finishing routes to `dashboard`; the wizard must never overwrite an exam chosen earlier in the same session; tapping through without changing anything changes nothing.
- **A11y:** step changes move focus to the step heading; the progress dots have text alternatives; no auto-advance on select.

### 7.4 Navbar (student, detailed)

Left cluster:
1. **Hamburger** (`Menu`, 40 × 40, secondary, `aria-expanded`, `aria-controls="core-navigation-sidebar"`, title "Show/Hide Side Navigation Bar"). On `lg+` it *collapses* the rail; below `lg` it opens the drawer.
2. **Logo + wordmark.** Clicking goes to the student home (`dashboard`). The wordmark collapses below 390 px and the tagline hides below 640 px. Secondary line under the wordmark: "CBT Mock & AI Prep Workspace". A role chip (uppercase, 11 px, cyan tint) sits after the wordmark on `xl+`.
3. **Exam switcher** (student only):
   - If the student has an active prep track and can select an exam (Class 9–12/dropper): a secondary button with a **pulsing emerald dot**, the exam name, "· 132d left" (hidden below 1280 px), chevron. Menu (w-48, 8 px radius, `bg-slate-800`, 1 px slate-700, shadow-xl): header "Your exams", then each enrolled exam as a row with a check on the current one; then a divider "Add another exam" and the remaining exams. Choosing an enrolled exam **switches view**; choosing from "Add" **enrols** (and switches).
   - If school-only or Class 1–8: a **disabled** secondary chip: white/green dot + "School syllabus" (title: "Study track: School syllabus · Class 8"). No dropdown, no chevron.
4. **Streak pill** (`lg+`): `Flame` amber + "12-Day Streak" (or "Start Streak" at 0), opens Daily Goals. Title: "12-day study streak".

Right cluster (all controls share h-9, 8 px radius, 12 px gaps; 6 px on mobile):
5. **SC-ID pill** (`md+`): `ID:` in muted mono + `SC-STU-4821` in blue-300 bold mono + copy icon → on copy, the copy icon becomes a check for 2 s and a `role="status"` line appears "Your School-Connect ID was copied". Title: "Click to copy your unique School-Connect ID for Parents or Institutions".
6. **Connect AI** (`md+`): secondary, `Sparkles` blue and pulsing, label "Connect AI", `aria-pressed` when the panel is open. Hidden on views that don't mount the assistant.
7. **Theme toggle**: icon-only 40 px, sun/moon cross-fade; `aria-label` "Switch to light mode" / "Switch to dark mode".
8. **Role preview** (demo mode only): a dropdown listing Student / Parent / Teacher / Admin with role dots. Selecting a role shows a confirm strip first: "Previewing the parent lens. Your account is **not** changed — sign back in with your email to return to it." Cancel / Switch. In production (real accounts) this control is **absent**.
9. **Notifications bell**: 40 px icon button, unread dot (8 px, rose, `ring-2` surface). Opens a 360 px popover: header "Notifications" + "Mark all read", grouped "Today / Earlier", rows with icon tile, title, one-line body, relative time, unread = blue left rail + bolder title; footer "Notification settings" → profile → preferences. Empty: bell illustration + "You're all caught up".
10. **Avatar menu**: 32 px avatar + chevron. Menu: name + role + SC-ID header, then Profile, My Tests History, Bookmarks, Daily Goals, Settings & preferences, Theme (Dark/Light segmented), "Help & support", divider, "Sign out" (danger text). Every row is 44 px.

**Mobile navbar** (below `md`): hamburger · centred view title (Dashboard / Study / Revision / Library / PYQ Explorer / Tests / Live Test / Test Result / Syllabus / Chat / History / Bookmarks / Daily Goals / AI Tools / Mind Maps / Analytics / Friends / Study Groups / Forum) · bell · avatar. Nothing else.

### 7.5 Sidebar (student, detailed)

- **Role card at top:** avatar (36 px, cyan ring), name (13 px bold white), second line: `student` in **cyan-400** + `•` + SC-ID in mono slate-300. Whole card is a button → profile modal (`aria-label="Edit profile for Asha (sidebar)"`). On mobile, tapping it also closes the drawer.
- **Groups:** three, each with an 11 px uppercase `tracking-wide` slate-400 heading and a chevron toggle (collapse state persists per browser). Group headings are buttons with `aria-expanded` and `aria-labelledby` on the list.
- **Nav row:** 40 px tall, 12 px horizontal padding, 8 px radius, icon 20–22 px `strokeWidth 1.7`, label 14 px, optional badge pushed right. Active: `bg-blue-600/15`, `text-white`, 3 px **cyan** left rail (role accent) and `aria-current="page"`. Hover: `bg-slate-800`. Focus-visible ring inside.
- **Count badges:** Chat = unread messages (rose) · Mind Map & Flashcards = "N due" (amber) · Daily Goals = "N Left" (amber) · Friends = "N new" (emerald). Zero → no badge at all (never "0").
- **Responsive:** drawer mode (60 vw / max 280 / min 220) with backdrop; closes on backdrop tap, on Escape, on close button, and on any nav selection below 1024 px. On `lg+` it is a flex column that can animate to width 0 (must neutralise `min-width`).
- **Scroll:** the nav list scrolls independently (`overscroll-contain`, custom thin scrollbar); the header and profile card stay put.

### 7.6 Connect AI assistant (panel, every student screen except the test player)

- **Entry points:** navbar "Connect AI" (desktop), centre FAB (mobile), plus inline AI actions on cards (e.g. the dashboard AI strip).
- **Shape:** right-side panel 400 px on desktop (drawer from the right, `animate-slideLeft`), full-screen sheet on mobile with a grab handle. Header: `Sparkles` + "Connect AI" + a context chip showing what it knows ("Class 12 · JEE Main · Physics") + close.
- **Body:** conversation feed (own bubbles right, assistant left), quick-prompt chips row ("Explain this chapter", "Make 5 MCQs", "Revise in 2 minutes", "Solve step by step"), and a composer with a "Send" button.
- **States:** thinking (three-dot), streaming text with a blinking caret, error (`AI_UNAVAILABLE` copy: friendly, no stack traces), quota reached (upgrade prompt with a "Add your own AI key" secondary path), and a source badge when the answer came from a fallback provider.
- **Rules:** the panel never covers the composer of the chat screen; it closes on Escape; it is **not mounted** on `cbt-engine` / `cbt-live`.

### 7.7 Profile modal (student)

Opened from the navbar avatar or the sidebar profile card. Two modes: **Overview** and **Edit**.

**Overview** — 3-column-free, single scrollable column with a sticky section nav on `lg+` ("Profile & study setup", "Contact", "Account security"):
1. **Hero:** 64 px avatar, eyebrow "STUDENT PROFILE" (GraduationCap + 11 px uppercase tracking), H3 name, meta row (class · school), exam-track chips (first 3 + "+2 more"), "Edit" primary button top-right.
2. **SC-ID block:** mono ID + "Copy" ghost button; helper: "Share this ID with a parent or your institution to link accounts."
3. **Stats strip (3):** Tests taken · Accuracy (`—` if none) · Best percentile (`—` if none) — each 42 px number.
4. **Study setup:** class, prep track (School only / exam chips), attempt year/status, subjects; "Edit" jumps to edit mode.
5. **Today's goals:** progress bar + "3 of 5 completed" + a compact list of up to 3 goals with check circles.
6. **Contact:** email, phone, parent link state.
7. **Security:** password / sign-in method, "Sign out everywhere", "Download my data", "Delete account" (danger, with a two-step confirm dialog that states exactly what is deleted).

**Edit** — form groups mirroring the overview, each with its own Save (primary) / Cancel (ghost). Validation inline under fields; Save disabled until dirty; a successful save shows `role="status"` "Profile updated". Class/exam edits warn when they will change content scope: "Changing your exam changes Syllabus, Revise and PYQ content."
**Preferences section:** theme (Dark/Light segmented with live preview), notification toggles: "Daily study reminder — 8 PM, while the app is open", "Streak warning — from 9:30 PM; bypasses quiet hours", "Daily challenge — 9 AM, while the app is open", "Achievements & badges", "Focus timer complete". Each toggle is a 44 px row with a real switch and a one-line description; a master "Pause all notifications" sits above.
**Legal & support section:** Terms, Privacy, Contact, Refund policy, app version.

---

## 8. SCREEN 1 — STUDENT DASHBOARD (`dashboard`)

**Purpose:** in one screen, answer four questions — *Am I on track? What should I do now? What's coming? Who can help?* It is a **console**, not a feed.

**Entry:** sign-in, logo click, mobile Home tab, refused deep-link fallback.
**Shell:** sidebar + navbar; content uses the exam-console skin (§4.3); page padding 19 px vertical rhythm, 15 px gutters.

### 8.1 Layout map (desktop ≥ 1200 px)

```
┌───────────────────────────────────────────────────────────────────────────────┐
│ [avatar]  Welcome back, Asha            [Class 12] [JEE Main ▾]   [SC-STU-4821]│  ← greeting row
│           Keep learning. Keep growing. Keep winning. 🚀                        │
├───────────────┬───────────────┬───────────────┬───────────────────────────────┤
│ Syllabus      │ Recent Test   │ Daily Streak  │ Solved PYQs                   │  4 KPI cards
│ Completion    │ Accuracy      │               │                               │  (min-h 198)
│  ◯ 68%        │ 76%  +8%      │ 🔥 12 days    │ 1,284                         │
├───────────────────────┬───────────────────────┬───────────────────────────────┤
│ Upcoming Test         │ Daily Goals           │ Chat with Parent              │  row 2
│ (with illustration)   │ 4 checkable rows      │ Chat with Teacher             │  (min-h 297 / 136)
├───────────┬───────────┬───────────┬────────────┬────────────────────────────┤
│ Study /   │ Syllabus  │ Revision  │ Study      │                            │  row 3
│ PYQ       │ Progress  │ Schedule  │ Heatmap    │                            │  (min-h 306)
│ subjects  │ per subject│ next 3   │ 60 days    │                            │
└───────────┴───────────┴───────────┴────────────┴────────────────────────────┘
```

Grid columns: row 1 `289fr 312fr 288fr 303fr`; row 2 `443fr 403fr 368fr`; row 3 `312fr 258fr 267fr 364fr`. Mobile: single column, in this order — greeting, KPIs, upcoming test, daily goals, chat pair, PYQ practice, syllabus progress, revision schedule, heatmap. Tablet (640–1199): 2 columns for KPIs and row 2/3 cards, full width for the upcoming test.

### 8.2 Greeting row

- Left: 40 px avatar (cyan ring), then H1 **"Welcome back, Asha"** (25 → 30 px, weight 500, −0.35 px tracking) using only the first word of the name; if no name, "Welcome back". Subtitle (15 → 18 px, `#d6d8e8`): "Keep learning. Keep growing. Keep winning. 🚀" (the emoji is intentional and stays).
- Right: scope chips — class chip and exam chip (16 px radius pills on `#081426` fill, `#253349` border, `#38BDF8` text). The exam chip is a **select** when the student has an active track ("JEE Main ▾"), and a static pill ("School syllabus") when school-only. Changing it updates the whole dashboard's PYQ/syllabus/revision scope. Below 768 px the chips wrap under the greeting.
- The SC-ID is **not** repeated here (it lives in the navbar); if you need it on mobile, use the profile row, not the hero.

### 8.3 The four KPI cards (min-h 198 px, radius 15 px, console gradient)

**Card 1 — Syllabus Completion**
- Title (17 → 19 px, weight 500, `#f6f5fa`): "Syllabus Completion".
- A **conic ring**: 84 px (108 px ≥ 1400) outer, `conic-gradient(#38BDF8 <percent×3.6>deg, <track> 0deg)`; track is `#1e293b` in dark, `#dfe7f2` in light. Inner punched circle 68 px (90 px) filled with the card's dark `#020F20`, carrying the percentage at 27 px (35 px) weight 500. If there is no published syllabus, show `—` in the ring and an empty ring.
- Right of the ring: "Completed" in `#38BDF8` (17 → 21 px), then "`{done} / {total}` topics" (14 px, `#cbd5e1`) only when `total > 0`, then a ghost text action "View syllabus →" (`#38BDF8`, 8 px radius, 28 px tall).
- Tap target: the whole card navigates to `syllabus` (the inner action is the visible affordance, but the card is the hit area).

**Card 2 — Recent Test Accuracy**
- Title "Recent Test Accuracy" with right padding so the corner glyph never collides.
- Corner glyph: `BarChart3` 30 px, `#7C3AED`, top-right, 40 % opacity.
- Big number 43 → 49 px weight 500: latest attempt's percentage, or `—`.
- Delta line: "`+8%` vs last test" — emerald `#34D399` for ≥ 0, rose-400 for negative, with a real sign; only render when a previous scored attempt exists.
- Sparkline: inline SVG 120 × 65 viewBox, positioned bottom-right (~36 % width), a 3 px `#7C3AED` polyline across the last up-to-6 scored attempts; only when ≥ 2 scored attempts. `role="img"` + `aria-label="Recent test accuracy trend"`.
- Empty: `—` + "No tests yet" muted + "Take a mock" ghost action.

**Card 3 — Daily Streak**
- Title "Daily Streak". Row: `Flame` 42 px (`fill #b45309`, `stroke #fb923c`), number 42 → 47 px weight 500, "days" 16 px baseline-aligned bottom.
- Sub-line "Completed goals streak" (14 px `#cbd5e1`).
- Week dots: 7 columns (`M T W T F S S` 12 px labels over an 11 px circle), filled `#2563EB` when a goal was completed that day, else `#475569`; each dot has a `title` "{date}: goal completed / no completed goal" and an accessible label. Today's column is emphasised (bolder label).
- Streak logic: consecutive days with ≥ 1 completed goal, using **local** day keys; a missed today but completed yesterday still keeps the run until midnight.

**Card 4 — Solved PYQs / Practice**
- For exam-track students: title "Solved PYQs", big number = distinct questions practised (42 → 47 px), `FileText` 42 px `#a855f7`, caption "Questions practised", ghost action "View PYQs →" (`#c084fc`).
- For school-only students: title "Practice", big `—`, caption "Open your study material", action "Open Study →" (never show a PYQ number).
- Tapping either the action or the card goes to `pyq` (or `study`).

### 8.4 Row 2 — Upcoming Test / Daily Goals / Chat pair

**A. Upcoming Test** (card, min-h 297 px, `overflow-hidden`)
- Header: title "Upcoming Test" + right chip "Upcoming" (`#38BDF8` text on `#081426`, `#253349` border, 11 px).
- Body (max-width 62 % so the illustration breathes): test title (18 px weight 500, wraps), then two meta rows with 18 px icons: `CalendarDays` + "Wed, 18 Mar 2027"; `Clock3` + "9:30 am · 180 min".
- CTA pinned bottom-left: min-h 42 px, 8 px radius, `1px #2563EB` border, `#081426` fill, `#38BDF8` text — "View Details →" when a test exists, "View Tests →" otherwise (always enabled).
- Illustration: a test-sheet + pencil line drawing bleeding off the right edge, 40 % opacity, never overlapping the meta text.
- Empty state: no upcoming test → the card still shows the title and the "View Tests →" CTA, with a quiet line "No test scheduled yet."
- **Truthfulness:** only tests this student may see (own institution or public class-matched papers). Never show another school's private paper.

**B. Daily Goals** (card, min-h 297 px)
- Header: "Daily Goals" + right meta "`3/5` Completed" (number in `#38BDF8`).
- Up to **4** rows, each a full-width button, 40 px tall: 40 px circle (`#064e3b` fill, `#34D399` tick icon) + title (14 px, truncates to one line) + right "`2/3`" in `#34D399` + a 1.5 px progress track (`#1E293B`) under the title with an emerald fill.
- Tapping a row toggles that goal immediately (optimistic), `aria-label` = "Mark complete: {title}" / "Mark incomplete: {title}".
- Footer: "Manage goals →" text action → `daily-goals` (always visible, even when the list is full).
- Empty: "No goals for today" + "Set a target" action.
- Completion: fires the confetti micro-burst (once) and a `role="status"` "Goal complete".

**C. Chat pair** (two stacked cards, 136–143 px each, `sm` side-by-side)
- **Chat with Parent:** 40 px icon tile `#064e3b`/`#34D399` with `MessageCircle`, title "Chat with Parent", subtitle "Stay connected with your parent.", right arrow. Corner illustration of a speech pair.
  - Linked → opens the parent channel.
  - Not linked → same visual, but tapping copies the SC-ID and shows the invite message (see §5.3). Consider a small "Invite" badge so the state is legible.
- **Chat with Teacher:** icon tile `#2e1065`/`#a855f7`, title "Chat with Teacher", subtitle "Clear doubts and stay ahead."
  - Available when a teacher channel/class group exists; otherwise hidden (not dead).
- While an action is in flight: card `disabled` at 50 % opacity + a spinner in place of the arrow; feedback appears as a full-width `role="status"` line under the pair, e.g. "Opening your chat…" / "No parent linked yet — your ID is copied."

### 8.5 Row 3 — Study scope, progress, revision, heatmap

**A. PYQ Practice / Study** (card, min-h 306 px)
- Title flips with student type: "PYQ Practice" (exam track) or "Study" (school-only).
- Subject buttons grid, 3 across for the first three subjects: min-h 42 px, 8 px radius, 1 px subject-tinted border, tinted fill, `16 px` subject icon + label (12 px), centred, wrap-safe at 320 px. Each is a real button → PYQ for that subject (exam track) or Study (school-only).
- If more than 3 subjects: a "More Subjects" caption (14 px `#bbc1d7`) then a wrapped chip row of the rest with 19 px icons.
- Subject list follows exam scope (PCM / PCB / all). Never show a subject the student does not have.

**B. Syllabus Progress** (card, min-h 306 px)
- Title "Syllabus Progress". Per-subject rows (up to 4): 23 px subject icon + subject name (12 px) + right percentage (`—` when no topics) + 1.5 px track with a subject-coloured fill.
- Each row navigates to `syllabus`. Percentages are **topic-based**, never chapter-count guesses.

**C. Revision Schedule** (card, min-h 306 px)
- Title "Revision Schedule". Up to 3 upcoming/overdue cards: a left date block (day number 18 px, month 12 px, `#38BDF8`, separated by a vertical hairline), middle = card front text (12 px, truncated) + "Due for review" / "Next review", right = `CalendarDays` 17 px `#38BDF8`.
- Row is a 63 px tile with 12 px radius, `#030C1B` fill, `#253349` border. Tapping → `revise`.
- Empty: "Nothing scheduled" + "Start revising" action.

**D. Study Heatmap** (card, min-h 306 px)
- Header: title "Study Heatmap" + month navigator: `ChevronLeft` (aria-label "Previous month"), "Mar 2027" (12 px), `ChevronRight` (aria-label "Next month", disabled for future months at 40 % opacity).
- Grid: **60 day cells** in 12 columns × 5 rows, 1 px gap, each cell `aspect-square max-h-6 rounded-[4px] border` with a 1 px subject-neutral border. Colour ladder by **that day's study minutes** (real session data):
  - 0 → `#1E293B` on `#253349` (light: `#dfe7f2` on `#dbe4ef`)
  - 1–44 → `#38BDF8` on `#2563EB`
  - 45–119 → `#00326B` on `#2563EB`
  - 120+ → `#2563EB` on `#2563EB`
  Every cell carries `aria-label` + `title` "{YYYY-MM-DD}: {n} study minutes". A visually hidden summary line states "Last 60 days through {date}".
- Legend below: four swatches in a row — "No Activity · Low · Medium · High" with the exact hexes used (the "no activity" swatch flips with the theme).
- Data comes only from this account's sessions; another user's minutes must never leak in.

### 8.6 Optional dashboard widgets (present in the codebase; include them if your layout has room, in this priority)

Place them **below** the four rows above, never above:
1. **Daily Challenges** — 3 rotating challenges/day with live progress from real activity, an XP/coins balance chip (`Trophy`, `Coins`), completed = emerald tick + struck-through or dimmed text. Completing fires one achievement notification.
2. **Study Timer (Pomodoro)** — circular SVG progress ring, 25/5/15 defaults, 4-pomodoro long break, start/pause/reset + a settings gear popover; when running, the tab title shows remaining time; completion = chime + notification; below it, "Today: 3 pomodoros · 75 min" and a 7-day mini bar chart.
3. **PerformanceTrendsAnalytics** — accuracy-over-time chart with a subject legend and a range selector (7/30/90 days).
4. **LibraryQuickCard** — "Continue reading" with a book cover thumb (64 × 88), title, progress, "Resume".
5. **LearnerCampusCard** — only for institution-linked students: school name, class, classmates count, "Open Classroom Tests".
6. **PlanEntitlementBanner** — plan name, AI quota remaining ("3 of 3 AI tools left today"), "Manage plan". Honest numbers only.
7. **RevisionSchedule** full list (when the card's 3-item limit is lifted).
8. **AI strip** — one wide card: "Ask Connect AI anything about today's chapters" + 3 quick prompts + "Open AI Tools".

### 8.7 Dashboard states

| State | Behaviour |
|---|---|
| Brand-new student (no data) | KPIs show `—` with honest captions, cards show their empty CTAs, no fabricated zeros; a single onboarding checklist card ("Set your class", "Pick your exam", "Take your first mock") appears above the KPIs and disappears when all three are done. |
| Loading | Skeleton mirroring the exact grid (4 KPI blocks, 3 row-2 blocks, 4 row-3 blocks) — no layout shift when data lands. |
| Partial failure (one data source down) | That card shows a compact error: `AlertTriangle` + "Couldn't load your tests" + "Retry" ghost. The rest of the dashboard still renders. |
| Refresh | `PageLoadFade` only; no full-page spinner. |
| Mobile | Single column; greeting wraps; KPI cards stack 1-up (2-up at ≥ 640); the heatmap keeps 12 columns with smaller cells; the chat pair stacks. |

### 8.8 Accessibility

- Landmarks: `<main>` with `aria-label="Student dashboard"`, `<nav>` for sidebar, one `<h1>` (greeting).
- KPI cards are **not** buttons unless they navigate; the inner text action is the button, with a clear label ("View syllabus").
- Heatmap is a list of labelled cells, not a colour-only chart; a `sr-only` sentence summarises the range.
- Every icon-only control has `aria-label`; decorative glyphs are `aria-hidden`.
- Focus order follows visual order; no focus traps outside modals.

---

## 9. SCREEN 2 — STUDY (`study`)

**Purpose:** the single place with **all** study material, filtered to the student's scope, plus "my shelf" (what they took/bought).

**Entry:** sidebar "Study", dashboard "Study" card, mobile Study tab (school-only students), handoffs from Syllabus chapter links, Library, Book Store purchase, AI tool "save to deck".

### 9.1 Layout
- Page header: H1 "Study", subtitle "Everything for your class and exam — guides, notes, books and practice." Right: scope chips (Class · Exam) + a search field.
- **Two tabs (underline):** `Explore` (everything visible to you) and **`Meri Study`** (only what you took/bought). Tab state persists for the session; default Explore.
- **Shelf filter row** (horizontal, scrollable on mobile): All · Books · Guides · Notes · Concept Maps · Formula Sheets · Practice · Revision Papers. Each chip = icon + label; the **most-used shelves for this account float left** (usage remembered per account, not per device).
- **Second filter row:** Subject (All + scoped subjects), Class (All + available), and a search input (magnifier, "Search chapters, books, notes…", clear ×).
- **Count line:** "42 items · 6 shelves" (13 px muted), right-aligned sort ("Recently added" default; "A–Z", "Most used").

### 9.2 Cards
- Grid: 1 / 2 / 3 / 4 columns (640 / 900 / 1200). Card: cover area 16:9 with the shelf's tinted gradient + shelf icon watermark, then title (16 px, 2 lines max, clamp), subject + class chips, description (2 lines), footer: read-time ("9 min read") + shelf label + a right chevron.
- Hover/focus: lift 2 px, border brightens, title underlines. Whole card is a button.
- **Material cards** (the 8 shelf tiles) appear first as small tiles with icon + name + one-line description — e.g. Books → "Books aur courses", Guides → "Step-by-step study guides", Notes → "Quick revision notes", Concept Maps → "Visual concept connections", Formula Sheets → "Formulae and unit checks", Practice → "Practice sets and tests", Revision Papers → "Final revision papers". These are the fast lane into a shelf.

### 9.3 Item detail (opens as a sheet, not a page)
- Header: title + subject/class chips + close (44 px). Body: cover, description, sections with bullet points, per-section "done" state, actions: **Read** (opens the reader), **Practise** (jumps to PYQ chapter/AI quiz), **Revise** (jumps to Revise with the chapter focused), **Save to shelf** (toggles), **Ask AI about this** (opens Connect AI prefilled).
- If the item is paid and not owned: show price + "Buy" (Book Store flow) instead of Read.
- Reader: single-page PDF or long-form article; sticky top bar (back, title, page x/y, zoom −/+ for PDFs, "Add bookmark", "Ask AI"); reading progress bar 2 px at the very top; Escape closes; swipe back on mobile.

### 9.4 States
- Empty Explore: "No material published for this scope yet." + "Change subject" secondary.
- Empty Meri Study: illustration + "Nothing on your shelf yet" + "Browse the Book Store" + "Explore material".
- Exam-scope notice: when the exam changed and general material is hidden, an inline strip: "Showing JEE Main material only." + "Include general material" toggle (off by default).
- Search no-results: "No results for “{query}”" + "Clear search".
- Loading: 8 skeleton cards in the same grid.

---

## 10. SCREEN 3 — REVISE (`revise`)

**Purpose:** decide *what to revise today*, then do it.

**Entry:** sidebar, dashboard revision card, chapter links, scorecard "Revise this chapter", AI tool "make flashcards".

### 10.1 Layout
- Header: H1 "Revise", subtitle "Spaced repetition and smart revision planner". Right: exam chip (opens the "Your exams / Add another exam" menu — the same component as the navbar) and a tool row: **Weak-Topic AI Pack** (`Sparkles`, primary-tinted), **Flashcards** (`Layers`, → Mind Map & Flashcards), **Mind Map** (`Network`, → `mind-maps`), **Notes** (`BookOpen`, opens the Notes tab).
- **Stat strip (4 tiles):** Due today · Cards in deck · Weak topics · Formulas in scope. Numbers 30 px, labels 12 px, `—` when unknown.
- **Segmented tab row** (scrollable): **Weak Topics** · **Flashcards** · **Short Notes** · **Formula Sheet** · **Rapid Drill** · **Mistake Notebook**. On `lg+` these are left-rail tabs (a 220 px vertical list with counts); below `lg` they're horizontal pills.
- **Filter row:** Subject (All + scoped), Chapter (All + chapters in scope), and a "Due only" toggle.

### 10.2 Tabs in detail
1. **Weak Topics** — a ranked list of chapters weighted by the student's real wrong answers and accuracy (never invented): row = chapter name + subject chip + accuracy bar (rose→amber→emerald) + attempts count + "Revise" button. Top item gets a "Start here" label. Empty: "Attempt a few questions and your weak topics will appear here."
2. **Flashcards** — the deck view: a stack of flip cards (min-h 220 px, radius 16, front text 18 px centred, "Tap to flip" hint 12 px). Bottom bar: **Again / Hard / Good / Easy** (SM-2 style buttons) + "12 of 40" counter; after the last card a summary ("32 cards reviewed · 8 due tomorrow"). Keyboard: Space flips, 1–4 grade. Swipe left/right on mobile. If the due count is 0: "All caught up for today" + "Review ahead (optional)".
3. **Short Notes** — grid of chapter note cards (title, 3 bullets visible, "Read more"), grouped by subject with sticky subject headers; each card can be sent to AI ("Explain this") or to the reader.
4. **Formula Sheet** — a dense two-column list of formulas with symbol + unit columns, grouped by chapter; search box; "Print / Export PDF" ghost.
5. **Rapid Drill** — 10 timed MCQs (30 s each) drawn from due cards' chapters; a single-card layout with a 28 px countdown ring, 4 option tiles (12 px radius), instant feedback (emerald/rose) + explanation, and a result line at the end ("7/10 · 42 s avg").
6. **Mistake Notebook** — every wrong answer, grouped by chapter, with the student's chosen option vs the correct one, "Why it's wrong" (1–2 lines), and "Redo this question". Empty: "No mistakes logged yet — your wrong answers land here automatically."

### 10.3 Rules
- Everything is **exam-scoped**. After an exam switch the decks change and, if the new exam has no tagged chapters, the screen says so and offers "Include general material".
- Flashcards now live in Mind Map & Flashcards; Revise links there rather than duplicating a full deck manager.
- Never seed a deck the student did not ask for without telling them: when cards are auto-created, show "We prepared 12 cards from your chapters" with a "Review" CTA.

---

## 11. SCREEN 4 — PREVIOUS YEAR QUESTIONS (`pyq`)

**Purpose:** the learner's PYQ home. Three drill-down levels, like a library: **Home → Subject → Chapter → Question/Paper**, plus mock papers.

**Entry:** sidebar, dashboard PYQ card (optionally with a subject preselected), Study handoffs, Bookmarks "Find questions".

### 11.1 Level 1 — Home
- Header: H1 "Previous Year Questions", subtitle "Real papers, by exam, subject and chapter." Right: exam chip + "My attempts" ghost button → `analytics`.
- **Scope banner** (when school-only or Class 1–8): the screen explains instead of showing a bank: "PYQs open when you pick an entrance exam." + "Set your exam" primary → profile edit. Never an empty bank.
- **Progress summary strip (3 tiles):** Papers attempted · Questions solved · Overall accuracy (with `—` fallbacks).
- **Subject cards (grid 2/3/4):** each = subject icon 28–32 px + subject name + "N questions · M papers" + a mini accuracy bar + chevron. Subject tint per §4.2. Only subjects in the current exam's scope.
- **Paper list** (below subjects): rows grouped by year, newest first. Row = paper title ("JEE Main 2026 · Shift 1"), shift badge, counts ("90 questions · 300 marks"), a per-subject mini legend (P/C/M with counts), and status: **Not started** / "42/90 solved · 61 % accuracy". Actions per row: **Attempt** (primary, starts a timed paper) and **Practise** (secondary, untimed, per-question).
- **Mock test section:** "Full-length mocks" cards with duration, marks, negative marking, attempts count; "Start mock".
- **Filters:** Year (select), Shift (select), Difficulty (Easy/Moderate/Hard/All), "Only unsolved" toggle. Filter chips show an active count and a "Clear all".
- Empty (no papers for this exam): "No papers published for {exam} yet." + "Switch exam" + "Practise by chapter" (which uses the syllabus bank).

### 11.2 Level 2 — Subject page
- Sticky subject header: back link "← All subjects", subject name + icon + tint, and three stat pills (questions · attempted · accuracy).
- Chapter list: rows with chapter name, question count, attempted count, an accuracy bar, and a right chevron. Sort: "Weightage" (default) / "A–Z" / "Least practised". A "Start practice" primary button at the top starts a mixed set from that subject.
- Filters: difficulty, year, "Only unsolved".

### 11.3 Level 3 — Chapter page
- Header: chapter name, subject chip, "N questions across M years".
- **Question list** (virtualised feel; 10 per page): each row = index, question stem (2 lines, LaTeX rendered), year + shift badges, difficulty, marks, and a status icon (solved-correct emerald / solved-wrong rose / unattempted slate). Clicking expands **in place**: full stem, four option rows (A–D) as tiles, "Reveal solution" (or auto-reveal if already attempted), the solution panel, and actions: Bookmark (toggles, filled icon), "Ask AI to explain", "Add to revision".
- **Practice mode bar** (sticky bottom on mobile, top-right on desktop): "Practise 10" / "Practise 20" / "Full paper", with a timer toggle.
- **Question card anatomy (shared with scorecard and bookmarks):** index chip · subject + chapter chips · difficulty chip · year · stem (rich text, `RichText` for math) · options A/B/C/D in 12 px-radius tiles with a 32 px letter circle · on answer: correct = emerald border + tick, chosen-wrong = rose border + cross, correct answer always highlighted · solution panel (collapsible, "Solution" heading, step bullets, "Concept used" line) · footer actions row (Bookmark · Ask AI · Report an issue).
- **Attempt verdicts** show per question: correct / wrong / skipped, with time spent (`mm:ss`) when known.

### 11.4 States
- Not signed in → redirect to auth (this screen is student-only).
- No attempts: the summary strip shows `—` and the copy "Your first paper is waiting."
- Loading: subject card skeletons, then paper rows.
- Offline/error: inline "We couldn't load more papers." + "Retry" (never silently truncate a list without saying so).

---

## 12. SCREEN 5 — CLASSROOM TESTS / TEST SERIES (`test-series`)

**Purpose:** find the right test and start it.

**Entry:** sidebar (school-linked students only), dashboard "Upcoming Test", scorecard "Take another".

### 12.1 Layout
- Header: H1 "Classroom Tests" (institution-linked) or "Test Series" (independent), subtitle that names the source: "Tests published by {school}" vs "Full-length and chapter mocks for {exam}". Right: a **feed switch** — "School" / "My exam" / "All" — plus a search field.
- **Tabs:** Upcoming · Live now · Completed · Practice.
- **Upcoming cards** (grid 1/2/3): title, test-type chip (Full Mock · PYQ Paper · Chapter Test · Topic Test · Part Test · AI Booster · Institution Assessment), subject/class/batch targeting line (for school tests: "Class 12 · Section B"), scheduled date/time, duration, marks, negative marking, question count, and a primary **Start** (disabled with a countdown "Starts in 2d 4h" before the window) or **Details**.
- **Live now:** a rose "LIVE" chip, a pulsing dot, remaining window, and Start.
- **Completed:** compact rows → scorecard (score, accuracy, rank if available, date, "View result").
- **Practice:** on-demand sets (chapter/topic, custom builder entry "Build your own test"), each with "Start".
- **Rules surfaced before start:** a confirmation sheet: question count, duration, marks, negative marking, instructions summary, "Ranked" / "Practice" badge, and a warning for full-screen/tab-switch policy: "Leaving this window during the test will be recorded."
- **Targeting rule:** a student only sees papers for their own institution + class + batch. A paper for 12B must never appear for 12A. Drafts are invisible.
- **Empty per tab:** Upcoming → "No tests scheduled" + "Browse practice sets"; Completed → "You haven't finished a test yet" + "Start a mock".

---

## 13. SCREEN 6 — CBT TEST PLAYER (`cbt-engine` / `cbt-live`)

**Purpose:** simulate the real NTA computer-based test. Zero distraction. This screen replaces the entire app shell.

**Entry:** "Start" on a test card (with a pre-start confirmation), resume of an interrupted attempt (same URL, restored state), or a deep link.
**Shell:** `fixed inset-0 z-50 bg-slate-950 text-slate-100 flex flex-col select-none`. **No sidebar, no navbar cluster, no bottom bar, no AI assistant, no theme toggle.** The user cannot scroll the page; only the question column and the palette scroll.

### 13.1 Header (h-14, `bg-slate-900`, bottom hairline)
- Left: a **"CBT Exam Engine"** badge (`bg-blue-600`, white, 11 px bold uppercase, 4 px radius) followed by the test title (13–14 px bold, truncates at ~28 rem) and a mono meta line: "Exam: JEE Main • Total Marks: 300".
- Centre: **countdown timer** — `Clock` + `HH:MM:SS` monospace 14 px bold in a 8 px-radius box. Normal: emerald text on `bg-slate-800 border-slate-700`. **Under 5 minutes:** rose text on `bg-rose-500/20 border-rose-500` plus a subtle pulse; the pulse stops under reduced motion but the colour stays. A "Remaining" label (12 px) sits beside it on ≥ 640 px.
- Right: **Q-Grid** toggle (mobile palette) · **Question Paper** (opens a read-only full-paper preview modal) · **Submit Test** (success variant; label "Submit" below 640 px). All 40 px tall, 8 px radius.
- The timer is timestamp-based: it survives a tab switch and backgrounding; it never resets on re-render; on expiry it auto-submits once (double-fire guarded) and the student lands on the scorecard, not on a spinner.

### 13.2 Section bar (h-10)
"Sections:" label (11 px uppercase) + one chip per subject in the paper ("Section Physics", "Section Chemistry", …). Active section chip = filled blue; the others are secondary. Tapping jumps to that section's first question. If the paper has one subject, hide the bar.

### 13.3 Workspace (two columns ≥ 1024 px)
**Left — question column** (`flex-1`, padding 16/24, max-w ~4xl, own scroll):
1. **Question info bar** (bottom hairline): "Question 7 of 90" (13 px; number bold), a right cluster: subject chip, difficulty chip, marks ("+4 / −1") — marks shown for every question, multi-correct papers say "one or more correct".
2. **Question stem** — rich text with LaTeX rendered; 16–17 px, line-height 1.6; images inside a 16 px-radius frame, max-h 320 px, zoomable.
3. **Options** — vertical list, 12 px radius, 1 px border, min-h 56 px, 12 px padding: a **32 px letter circle** (A/B/C/D, 600) + option text (rich text) + optional "multi-select" checkbox instead of a radio for multi-correct questions. States: default (`bg-slate-800/60 border-slate-700`), hover (`bg-slate-800`), selected (`border-blue-500 bg-blue-500/10` + filled letter circle), and — **only after submit** — correct (emerald) / wrong (rose).
4. **Special inputs:** numerical-answer question → a labelled numeric input (`aria-label="Numerical answer"`, placeholder "e.g. 12.5", numeric keyboard on mobile, unit suffix if the question has one); written-answer question → a labelled textarea (`aria-label="Written answer"`, 4 rows, character counter).
5. **Action bar** (sticky at the bottom of the column on mobile, inline at the end on desktop): **Mark for Review & Next** (secondary, `Bookmark`-style icon) · **Clear** (secondary; clears the response and returns the question to "not answered" — ask for nothing, act instantly with an undo toast "Response cleared · Undo") · **Previous Question** (secondary, icon-only with `aria-label`, disabled on the first) · **Save & Next** (primary; on the last question the label becomes "Save & Review" and it opens the palette).

**Right — question palette** (280 px on `lg+`, `bg-slate-900`, left hairline, own scroll):
1. **Counts legend** (2 × 4 grid of dot + number + label): Answered (emerald-600) · Not Answered (rose-600) · Marked for Review (purple-600) · Answered & Marked (purple-600 with an emerald ring) · Not Visited (slate-800).
2. **"Choose a Question:"** then a 5-column grid of 44 px (32 px on desktop with a 44 px hit area) square buttons, mono bold numbers, colours = status, **current question** gets a white 2 px ring + 105 % scale. Every button has `aria-label` "Question 12 — answered" and `aria-current` when active.
3. Sticky footer: **Submit CBT Test** (success, full width, 48 px).
Below `lg`, the palette becomes a **bottom sheet** toggled by "Q-Grid", with the same content and a sticky submit.

### 13.4 Submit confirmation (modal, non-dismissible while saving)
- Title "Submit Test?" (18 px); body = a 5-row summary table (Answered / Not answered / Marked / Answered & marked / Total); a warning line for unanswered questions ("You have 12 unanswered questions."); the timer's remaining time; then Cancel (secondary) and **"Yes, Submit Test Now"** (success, becomes "Saving results…" with a spinner and disables both buttons).
- Escape closes while not saving; backdrop tap does not.
- After success: route to `test-result` with the submitted attempt as current. On failure: keep the modal open with an inline rose strip ("Couldn't save your test — your answers are safe. Retry.") and a Retry button; never dump the student back to the dashboard with lost answers.

### 13.5 Rules
- Paper preview modal: 85 vh, scrollable, read-only, `max-w-2xl`, closes with Escape.
- Anti-cheat signals (tab blur, full-screen exit) are shown as a quiet inline banner, never a blocking modal mid-question.
- Autosave of responses to local storage on every change; a resumed attempt restores answers **and** the timer from the original end timestamp.
- Accessibility: the whole player is keyboard-operable (1–4 / A–D selects an option, ←/→ navigates, M marks, S saves & next), the timer announces remaining time at 10, 5 and 1 minute via `aria-live="polite"`, and the palette is a real list of buttons.

---

## 14. SCREEN 7 — TEST RESULT / SCORECARD (`test-result`)

**Purpose:** tell the student exactly what happened and what to do next.

### 14.1 Header card
- Score ring (donut, 120 px) with percentage in the middle + "Your score" label; right side: score "184 / 300", accuracy "72 %", time taken "2h 41m", rank/percentile **only if the platform really computes it** (otherwise omit the tile entirely — never invent a rank).
- Test meta line: test title, type chip, date/time (`formatAppDateTime`), attempt number ("Attempt 2").
- Actions: **Re-attempt** (secondary), **Download PDF** (ghost, `Download`), **Share on WhatsApp** (ghost), **Revise weak topics** (primary → Revise).

### 14.2 Insight cards (3–4)
- **Subject breakdown:** per subject — marks, correct/wrong/skipped, accuracy bar, and a "Practise" link.
- **Time analysis:** average time per question, slowest section, questions where time > 2× the average.
- **Peer option stats** (only when ≥ 3 attempts exist platform-wide): for each question, a distribution bar of which option peers chose, with "Your choice" marked. Below the minimum, this whole block is hidden — never show a misleading distribution.
- **AI insight:** 2–3 sentences derived from real data ("Chemistry accuracy dropped 14 % in the last three papers"), with "Ask Connect AI for a plan".

### 14.3 Question review
- Filter row: All / Correct / Incorrect / Unattempted + subject select + a "Bookmarked only" toggle.
- Each row = the shared **question card** (§11.3) in *review* mode: the chosen answer marked, the correct answer highlighted, the solution expandable (collapsed by default), plus per-question actions: **Add to revision**, **Ask AI**, **Ask the teacher** (opens a chat draft with the question attached — only when a teacher channel exists), **Report an issue**.
- Accordion behaviour: "Expand all / Collapse all" in the header; each expansion is independent; deep-linking a question (`?view=test-result&q=12`) scrolls to and expands it.

### 14.4 Empty and edge states
- No attempt selected **and** more than one attempt in the account: an explicit chooser — "Which scorecard do you want to open?" with a list (title · date · score · "Open"). Never silently pick `[0]`.
- No attempts at all: centred empty state "No Test Results Found" + "Take a CBT Mock Test" (parent viewers get "Back to Dashboard" instead — but that branch is not part of the student design).
- A sample/demo scorecard may be shown **only** in demo mode and must carry a visible "Demo data" chip.

---

## 15. SCREENS 8–9 — TEST HISTORY (`history`) & BOOKMARKS (`bookmarks`)

### 15.1 My Tests History
**Purpose:** the student's own record, with trends.

- Header: H1 "My Tests History", subtitle "Every paper you've attempted, with score, accuracy and trend." Right: **Export** (PDF) and a filter button.
- **Summary strip (4):** Tests attempted · Average accuracy · Best score · Total time. Big numbers, `—` fallbacks.
- **Filters:** Category chips (All · Mock Tests · Classroom Tests · Practice Tests) — the categorisation is by paper type, so a school paper never appears under "Practice". Sort select (Latest · Highest Score · Lowest Score). Date range (last 7/30/90/all).
- **Trend panel:** "Average Accuracy Trend" with an info tooltip ("Average accuracy for your last 10 completed tests"), a big average % with a delta vs the previous 10 ("↑ 4.2%" emerald / "↓ 3.1%" rose) and "vs previous 10 tests", plus an SVG line (accuracy over time, 0–100 axis, labelled end-point). Under it: a subject-wise bar set.
- **Attempt rows / cards:** title + type chip + date + score "184/300" + accuracy + a right chevron. Row actions: "View result" (primary ghost), "Re-attempt", "Delete attempt" (danger, confirm). On mobile these collapse to cards with the score as the dominant element.
- **Pagination:** 8 per page, numbered with ellipsis, "Showing 1–8 of 34".
- Empty: "No tests yet" + "Take your first mock" primary, plus a secondary "Browse practice sets".

### 15.2 Bookmark Questions
**Purpose:** a personal question bank.

- Header: H1 "Bookmark Questions", subtitle "Questions you saved, with their solutions." Right: search + "More bookmark tools" ghost.
- **Topic summary:** a row of tappable topic tiles (icon, topic name, count, "Questions"); selecting one filters the grid; a "Clear topic filter ×" chip appears when active. Topic icons are subject-tinted.
- **Subject chips** (All + subjects present) and a **search** field (stem text).
- **Grid of bookmark cards** (1/2/3), each: header (subject chip + saved-at relative time + a filled bookmark glyph `aria-label="Saved"`), question stem (3 lines, rich text), chapter line ("Chapter: Rotational Motion"), difficulty chip, footer: **View Question** (opens the shared question card in a modal) and **Remove Bookmark** (danger-text ghost, confirm inline "Remove? Yes / No").
- **Modal:** 85 vh max, header "Saved Question" + close, body = the question card with solution.
- **Pagination:** 8 per page + "Showing x to y of z questions".
- **More tools (nested view):** notes on bookmarks, collections/folders (create, rename, delete, move), and "Practise from bookmarks" (builds a test). Nested view has a back link "← Bookmarks overview".
- Empty: "No bookmarks yet" + "Save questions from your practice or test solutions to see them here." + **Find questions** (→ PYQ if the student has PYQs, else test-series).
- Filtered-empty: "No questions match these filters." + "Clear filters".

---

## 16. SCREEN 10 — DAILY GOALS & TARGETS (`daily-goals`)

**Purpose:** make today concrete. Two kinds of targets live here and must be visually distinct: **my goals** (student-created) and **automatic targets** (auto-counted from real activity).

### 16.1 Header
- H1 "Daily Goals & Targets"; subtitle "Auto-tracked targets and personal daily study goals in one unified view".
- Right controls: date chip (`CalendarDays` + "Today · 8 Dec 2026", opens a small date picker to review a previous day read-only), exam chip (`Target` + current exam, hidden for school-only), and **New Goal** (primary, `Plus`).

### 16.2 Today's overview strip (4 cards)
1. **Today's Overview** — conic ring (`#0EA5E9` fill on `#172842` track) with the percentage inside, `role="img"` + `aria-label="{pct}% of today's targets completed"`; right: "`3 of 5` completed", "2 items left today" (or "No targets set today").
2. **Auto Targets** — `Zap` icon tile (blue), "`2 / 4`" big, "Questions & Tests", sub-line "Auto-tracked" / "Not configured".
3. **My Goals** — `Target` icon tile (amber), "`3 / 5`", "60 % done".
4. **Study Streak** — `Flame` tile (emerald), "12 Days", "Best: 21 days", "Completed-goal streak".

### 16.3 My Daily Goals (main card)
- Heading `Target` + "My Daily Goals"; right meta "3 of 5 completed (60 %)" plus a 4 px mini progress bar.
- Each goal row: a 20 px square checkbox (8 px radius; checked = filled blue with a white tick, `aria-pressed`) · title (15 px, `strong`) · second line "`2/3` questions" (12 px muted) · a **category** chip on the right (PYQs · Revision · Mock Test · NCERT Reading · Formula Practice) · a delete icon button (`aria-label="Delete goal {title}"`, asks `Delete "…"?`).
- Row is a 56 px tile with a hairline; completed rows dim to 60 % and the title gets a strike-through. Toggling is instant with a `role="status"` "Goal complete · +10 XP" line and the confetti burst.
- Footer: "＋ Add Goal" ghost full-width.
- **New Goal dialog:** fields — Goal description (140 chars, placeholder "e.g. Solve 25 practice questions"), Category (select, the five above), Target quantity (number 1–10000), Unit (text, ≤ 24 chars, e.g. "questions", "chapters", "minutes"); primary "Save Goal", close X; `role="dialog"` + `aria-modal`, autofocus on the first field, Escape cancels, validation messages under the field.

### 16.4 Automatic Targets card
- Heading "Automatic Targets" + an "Auto-tracked" chip; right: "✎ Edit" / "Cancel".
- Rows (each with icon, label, "`value` / `max`", percentage on the right, 4 px bar underneath): Questions per day · Tests per day · (plus any other configured auto-target such as revision cards).
- If not configured: values show `—` and the bar is empty; the edit form is the CTA.
- Edit mode (inline form): "Questions per day" (number 1–1000, required) · "Tests per day" (number 1–20, required) · "Save targets" (primary). Footnote: "Unique checked questions and submitted tests are counted automatically."
- Sync notice slot: when cloud sync is unavailable, a quiet line explains that this device's data is being shown (never a fake "synced" claim).

### 16.5 Consistency heatmap (full-width)
- Heading `Flame` + "Consistency Heatmap"; sub-line "Last 24 weeks · completed goals & submitted tests"; right legend "Less [4 swatches] More".
- A GitHub-style grid: 24 week columns × 7 rows, cells 11–13 px with 3 px gaps, weekday labels M/W/F on the left, month labels along the top. Levels: 0 (empty well), 1–3 (increasing emerald/blue tint). Future days are rendered as faint placeholders (not level 0).
- Every cell has `title` and `aria-label`: "{date}: {n} completed goals, {m} submitted tests".
- Horizontally scrollable on mobile with the same visual rhythm; never squash cells below 9 px.

### 16.6 States
- No goals: "No personal goals for today. Add one to get started." + Add Goal.
- All goals done: the ring shows 100 %, a `role="status"` "All targets done — nice work" line, and Add Goal stays available.
- Past day (date picker): read-only — toggles disabled with a title "You can only edit today's goals."
- Streak break: no shaming copy. "Start a new streak today" with the flame in slate, not rose.

---

## 17. SCREEN 11 — ANALYTICS & READINESS (`analytics`)

**Purpose:** the honest, data-backed answer to "am I ready?".

### 17.1 Header
- H1 "Analytics & Readiness"; subtitle "Your performance insights and exam readiness".
- Right: **Export to PDF** (secondary, `Download`) and a profile avatar button (`ChevronDown`) opening the profile modal. Export failures show an inline `role="alert"` "Could not export the report. Please try again." — never a silent no-op.

### 17.2 Readiness hero
- A large **readiness score** (0–100) as a ring or a big number with band label: Not started · Building · On track · Exam-ready. The band must be derived from real signals (coverage, latest-answer accuracy, submitted tests, consistency), and an info tooltip explains the inputs in one sentence.
- Under it, four mini stats: Question-bank coverage (last 30 days) · Latest-answer accuracy (last 30 days) · Submitted tests · Test time per attempted question (`—` if unknown).
- **Next action** line with a `Sparkles` icon: one concrete suggestion ("Revise Thermodynamics — accuracy 41 % across 18 attempts") + a button that performs it (→ Revise / PYQ / AI).
- **"View Detailed Report"** → nested view with the full breakdown (same back-link pattern).

### 17.3 Charts (each card: title, range selector, chart, one-line takeaway)
1. **Accuracy over time** — line/area, x = attempt date, y = 0–100 %, with a dashed class-average reference only if it is a real aggregate (label it "Your average" otherwise).
2. **Subject strength** — horizontal bars per subject (accuracy %), sorted descending; each bar carries the subject colour and a "Practise" ghost link.
3. **Chapter heat list** — top 8 weakest chapters (name, attempts, accuracy, trend arrow) + "Open weak-topic pack".
4. **Time management** — average seconds per question by subject (bar), plus "slowest 5 questions" list with links to the solutions.
5. **Consistency** — study minutes per day for the last 30 days (bar), and the 24-week heatmap (reuse the Daily Goals component).
6. **Test-type breakdown** — accuracy by paper type (Full Mock / Chapter / PYQ Paper / Practice).

### 17.4 Rules
- Every number is traceable: the page's PDF export prints the same figures with a timestamp, and includes "Unavailable" where data is missing.
- No comparison to other students unless a real aggregate exists server-side; if it exists, label it explicitly ("All JEE Main aspirants on School-Connect, last 30 days, n = 412").
- Ranges: 7 / 30 / 90 days / All; the range choice persists per session.
- Empty: "Not enough data yet" + "Take a test" + "Practise 10 questions" (a chart with no data must not render as a flat 0 % line).

---

## 18. SCREEN 12 — SYLLABUS TRACKER (`syllabus`)

**Purpose:** chapter → micro-topic progress, per class and exam, with one-tap jumps into study material.

### 18.1 Header
- H1 "Syllabus Tracker"; subtitle "Track your chapter-wise progress across all subjects".
- Right: **Class** select (`aria-label="Class scope"`, options: All classes + every published class + the student's own) and, for exam-eligible students, **Exam** select (`aria-label="Target Exam"`). School-only or Class ≤ 8 students see a **"School syllabus"** chip instead of the exam select. Changing either resets the subject filter to "All" and collapses any open row.

### 18.2 Summary block
- Left: **Overall progress** — 120 px conic ring (`#1CCCF3` fill on `#102E46` track) with the % inside (`—` if no topics), H2 "Overall Progress", "You've completed `{done}` of `{total}` topics", and an encouraging line with `TrendingUp`: "Keep going! You're doing great."
- Right: **subject summary cards** (one per subject in scope) — subject icon, name, chapter count, topic progress %, a thin bar; tapping filters the table to that subject (and the card becomes visibly selected).

### 18.3 Filters row
- Status filters: **All · Completed · In Progress · Not Started · Needs Revision** — each with an icon (Check / Clock3 / Circle / ↻) and `aria-pressed`.
- Active-subject chip: "Subject: Physics ×" (click clears).
- Right: **View Full Syllabus** (secondary, `BookOpen`) → nested full view (every chapter, every topic, expanded, with a print/export action).

### 18.4 Chapters table (the core)
Columns: **Chapter / Topic** · **Subject** · **Progress** · **Status** · **Last Studied** · (chevron).
- **Row (52–60 px):** chapter button = subject icon (20 px) + chapter name (15 px, strong) + second line "Class 12 · 4/9 topics"; subject badge (12 px, subject-coloured text + border, transparent fill); progress cell = "67 %" + a 60 px bar in the subject colour (`—` when no topics); status pill (Completed ✓ emerald · In Progress ◷ blue · Not Started ○ slate · Needs Revision ↻ amber); last studied = `CalendarDays` + date (`—` when never); expand chevron with `aria-expanded` + `aria-label="Open/Close {chapter} details"`.
- **Expanded panel** (full-width row, nested-tile background):
  - "Chapter status" + four segmented buttons (Not Started / In Progress / Completed / Needs Revision) with `aria-pressed`; selecting one updates instantly and shows "Status updated".
  - **Chapter links** row: chips to the chapter's Study material, PYQs, Flashcards, Mind Map, Notes, Ask AI (only those that exist for this chapter).
  - **Micro-topics checklist:** each topic = a checkbox row (44 px) with `role="checkbox"` + `aria-checked`, a 20 px box, topic name; badges for syllabus status: "Out of syllabus" (rose) / "Reduced" (amber). If none: "No micro-topics published for this chapter."
- **Footnote** under the table (12 px muted): "Showing chapters and topics published for this scope; unpublished syllabus content is not included. Progress is based on completed micro-topics. Last studied reflects recorded revision dates." Keep this line — it prevents the student from thinking content is missing.
- **Mobile:** the table becomes a **stacked card list** — chapter + status pill on line 1, subject + progress bar on line 2, last-studied + chevron on line 3; the expanded panel stacks vertically.

### 18.5 States
- No syllabus at all: "No syllabus has been published yet."
- Filtered-empty: "No chapters match the selected class, exam or filters."
- Scope with no chapters for the chosen exam: explain and offer an "Include general material" toggle (off).
- Long lists: paginate/infinite-load with a "Load more chapters" button; never render 400 rows at once.

---

## 19. SCREEN 13 — MIND MAP & FLASHCARDS (`mind-map-flashcards`, workspace alias `mind-maps`)

**Purpose:** visual + spaced-repetition learning in one hub.

### 19.1 Header
- Left: a 56 px rounded icon tile (`BrainCircuit`) + H1 "Mind Map & Flashcards" + subtitle "Visual learning and spaced repetition".
- Right: search (`Search` icon + "Search mind maps, decks…" + a `⌘K` keyboard hint, `aria-label="Search mind maps and decks"`) and **Browse Mind Maps** (primary, `Network`).

### 19.2 Section A — Mind Maps
- Heading "Mind Maps" + "View All →".
- Card grid (1/2/3/4, 10 per page): `Network` icon tile, title (2 lines), "Subject · Chapter" meta, class label, and a full-width **Open Map** outline button (`ArrowUpRight`) with `aria-label="Open map {title}"`.
- **Map viewer (nested view):** a canvas that pans/zooms (buttons + pinch), root node centred, children on curved connectors, node cards 12 px radius with a title + 2 lines; clicking a node expands its children (progressive disclosure, max 3 levels visible by default) and opens a side panel with the node's notes and "Ask AI about this node". A "Focus mode" hides the sidebar. A legend for node types (Concept / Formula / Example / Exam tip). Export as PNG/PDF via the header menu.

### 19.3 Section B — Flashcard Decks
- Deck card: `Layers3` tile, deck name, "`42 cards` · Physics, Chemistry", two stats (**Due** / **Mastery %**), a 6 px mastery progress bar (`role="progressbar"` with `aria-valuenow/­min/max` + `aria-label="{deck} mastery"`), and a **Study Deck** outline button.
- **Deck study view:** full-width card (min-h 260 px), card count "7 / 42", flip on tap/Space, grade buttons (Again / Hard / Good / Easy) with next-interval hints ("Again · 10 min", "Good · 3 d"), a session progress bar, and a session summary at the end. Keyboard shortcuts and swipe gestures. A "Keyboard shortcuts" link in the footer opens a small dialog listing them.
- **Cards manager:** list of all cards with search, per-deck filter, and a row menu (Edit, Suspend, Delete) — a real action sheet on mobile, not hover-only icons. "＋ Add card" opens a form (Front / Back / Deck / Subject / Tags), with LaTeX support and a "Preview" toggle.

### 19.4 States
- No maps: "No mind maps are available for your class yet."
- Search miss: "No mind maps match your search." / "No decks match your search."
- No decks: "No flashcard decks yet. Open Cards to add or import a deck." (while loading: "Loading your flashcards…" — never the empty copy during hydration).
- Import: "Import from a chapter" (builds a deck from the syllabus chapter), "Import from bookmarks", "Import from an AI deck" — each states how many cards will be created before it happens.

---

## 20. SCREEN 14 — LIBRARY (`ncert`)

**Purpose:** the base of all reference material: **NCERT books** (readable PDFs), **school/teacher-uploaded material**, and **my shelf** (owned/purchased items). The Book Store opens from here too.

### 20.1 Layout
- H1 "Library"; subtitle "NCERT books, your school's material and books you own".
- **Three tabs:** `NCERT` · `My School Library` · `My Shelf`. (A pure independent candidate sees `NCERT` + `My Shelf`; the school tab is hidden, not disabled, when there is no institution.)
- **NCERT tab:** class selector (chips for the classes available, default = the student's class), then subject cards, then book rows: cover thumb (48 × 64, gradient + `BookOpen` watermark), title ("NCERT Physics Class 12 Part 1"), subject + class chips, chapter count, and a **Read** primary button. Opening a book shows the chapter list; opening a chapter launches the **PDF reader**.
- **PDF reader:** full-screen overlay; top bar = back, book title (truncate), chapter title, "Page 12 / 240", zoom −/+, "Open in new tab" (external link icon), close; a 2 px top progress bar; the PDF in an iframe with a hairline frame; a **source fallback chain** (if the primary host fails, try the archive mirror automatically and say so with a tiny label "Loaded from backup source"); a 6 s probe timeout so it never hangs forever; failure UI = "This chapter isn't loading right now." + "Try another source" + "Open in a new tab". Remember the source that worked per book+chapter for 12 h.
- **School Library tab:** shelves by class/subject with uploaded items (teacher name, type chip: Notes / Worksheet / Paper / Book), a "New" badge for items added in the last 7 days, and a search. Items are read-only for students (no upload, no delete).
- **My Shelf tab:** grouped by "Owned" and "Purchased"; each row shows how it was acquired (Free / Purchased on 12 Mar / School) and a **Read** action; a purchased item that is still pending payment shows an amber "Payment pending" chip and a "Complete purchase" link instead of Read.

### 20.2 Rules
- Only NCERT classes/subjects that actually exist for this student are offered; never a class list of 1–12 with 10 disabled entries.
- School material is scoped to the student's own institution and class; never another school's uploads.
- Empty per tab: NCERT → "No NCERT books for this class yet."; School → "Your school hasn't shared material yet."; Shelf → "Nothing on your shelf yet" + "Browse the Book Store".

---

## 21. SCREEN 15 — BOOK STORE (`book-store`)

**Purpose:** browse free and paid study material; buy; get it onto the shelf.

### 21.1 Layout
- H1 "Book Store"; subtitle "Buy and browse study books and materials". Right: search (`Book Store me dhoondo` — keep this Hinglish label, `aria-label` identical) and a profile avatar button.
- **Featured strip:** horizontal cards (4 visible, prev/next arrow buttons with `aria-label`s, disabled at the ends): cover tile, title, author ("School Connect" fallback), price (`formatPrice`, "Price unavailable" when unreadable), "View details" CTA. Empty: "No featured books available right now."
- **Filters:** subject select, class select, type (Book / Notes / Paper / Guide), price (Free / Paid / All), sort (Newest / Price ↑ / Price ↓ / Rating), and a "Free resources" toggle.
- **Free resources grid:** compact cards with a `FileText` tile, title, "Free · {contentType}", "View resource →".
- **Book grid:** cover (3:4 aspect, gradient + glyph if no image), title (2 lines), author, rating stars + count, price, and a "View details" button. Owned items show an emerald "Owned" badge instead of a price and the CTA becomes "Read".
- **Resale card ("Meri Books / Bikri"):** for students this is an honest **not-yet-available** card — title, "Give your books a second life.", small "Student resale is not available yet.", and a **disabled** "Sell My Books" button with `title="Student resale is not available"`. Keep it disabled, do not hide it (the feature is announced) and do not fake it.

### 21.2 Book details (dialog)
- Two-column on desktop (cover | details), single column on mobile. Contains: title, author + "verified" chip if applicable, rating summary (average + count + distribution bars), price, description, what's included (chapters/pages/format), seller name, and the action stack:
  - **Buy now** (primary) → checkout
  - **Add to wishlist** (ghost)
  - **Preview** (ghost, opens the first N pages)
  - **Report an issue** (ghost, small)
- **Reviews:** "Students ne kya likha" — up to 3 written reviews (avatar initial, name, stars, date, text); a rating form (5 star buttons with `aria-pressed`, a textarea "Kaisi lagi? (optional)", a "Rating bhejo" primary disabled until ≥ 1 star). Only students who own the item may rate; otherwise show "Buy this book to review it."

### 21.3 Checkout (sheet)
- Order summary (item, price, platform fee if any, total in ₹ with `formatPrice`), payment method (UPI / card / offline), a mandatory confirmation checkbox, and a "Pay ₹249" primary. States: processing (button spinner + "Do not close this window"), success (emerald panel, "Your book is on your shelf" + "Open in Library"), failure (rose panel with the reason and "Try again"), **pending/offline** (amber panel: "Order placed — the seller will confirm your payment. You'll get access once it's confirmed." — and the shelf shows "Payment pending").
- The order also appears in the details/orders list with status chips (Pending / Paid / Access granted / Cancelled / Refunded) and a "Raise an issue" inline form for problems.

### 21.4 Rules
- Prices are always formatted from the stored amount; never invent a price or show "$".
- An incomplete/unreadable price is shown as "Price unavailable" and the buy button is disabled with a reason.
- After a successful purchase, the item is immediately in **My Shelf** and in Study → `Meri Study`.

---

## 22. SCREEN 16 — AI TOOLS (`ai-tools`)

**Purpose:** ten one-shot study tools that turn a topic into usable material.

### 22.1 Header
- Icon tile + H1 "AI Tools"; subtitle: "Study tools that do the boring part — sab ek jagah." (keep the Hinglish).
- Right: a small **key/source badge**: "Server key" (default) or "Your key" (BYOK) with a `KeyRound` icon; clicking opens the BYOK drawer.

### 22.2 Tool picker (the centrepiece)
- A grid of **10 tiles** (2 cols mobile / 3 / 5 desktop), each 112–128 px min-height, 12 px radius, icon + label + one-line hint:
  1. **Explain** — "Concept, examples aur common mistake ke saath" — placeholder "e.g. Kirchhoff's laws, or "why does a body float?""
  2. **Note Taker** — "Exam-ready structured notes" — "e.g. Aldehydes and Ketones — full chapter notes"
  3. **Summary** — "Last-minute revision wrap-up" — "e.g. Photosynthesis — 2 minute revision"
  4. **Flashcards** — "Front/back cards — deck me save bhi kar sakte ho" — countable
  5. **Quiz** — "MCQs with answers aur explanations" — countable
  6. **Step-by-Step Solve** — "Numerical ya derivation, har step ke saath" — "e.g. A block of mass 2 kg on a 30° incline, μ = 0.2. Find acceleration."
  7. **Exam Questions** — "Exam-pattern practice set with answer key" — countable
  8. **Formula Sheet** — "Saare formulae, symbols aur units ek jagah"
  9. **Mnemonics** — "Yaad rakhne ke tricks aur stories"
  10. **Explain Like I'm 5** — "Bilkul simple bhasha mein"
- Selection state: active tile = blue-tinted fill + a sliding 2 px ring (shared-layout animation) + icon in blue. Only one active.
- Tiles are real buttons with `aria-pressed`.

### 22.3 Input area
- **Topic** textarea (auto-grow, 2–6 rows, max 200 chars with a live counter, placeholder from the selected tool).
- **Subject** select — built from the student's own profile + subjects their syllabus has + "+ Add subject" (remembers the added subject per account).
- **Level** select — derived from their class (e.g. Class 11, Class 12, Dropper, NEET level) + "+ Add level".
- **Language** select (English / Hindi / Hinglish … as offered).
- **Count** stepper (only for countable tools): label "Cards" or "Questions", 5–20, `−`/`+` buttons 44 px, an input in the middle.
- **Generate [Tool]** primary, full width on mobile: disabled when the topic is empty; while running, it shows a spinner + elapsed seconds ("Generating… 4s") and a **Cancel** after 8 s. A skeleton result frame appears immediately so the page never looks stuck.
- **Suggestions:** when the topic is empty, a row of example chips derived from the selected tool + subject.

### 22.4 Output area (same surface, below the form)
- **Text tools:** rendered markdown with LaTeX, headings, bullet lists, tables; a toolbar: Copy, Download (.txt), Listen (TTS, `Volume2`, plays/stops), Save to notes, "Make flashcards from this", "Create a quiz from this".
- **Quiz tool:** MCQ cards — question, options A–D as tiles, selection + instant feedback (emerald/rose) + an explanation accordion; a score line "7/10 correct" at the end; "Retry wrong ones".
- **Flashcards tool:** a flip-card stack with next/prev and "Save deck" (names the deck, then says "Saved to Mind Map & Flashcards").
- **Source/footer:** "Generated by Connect AI · {tool} · {subject} · {level}" plus the key-source badge used for this answer.
- **History drawer:** the last ~20 generations (title, tool, date), searchable, each reopening its result; a "Clear history" danger-text action with confirm. Retention copy: history older than the retention window is pruned automatically.

### 22.5 Quota, BYOK and errors
- **Quota:** a small line above Generate — "AI tools left today: 2 of 3". When exhausted: the Generate button becomes "Daily limit reached" (disabled) with two paths: "Add your own AI key" (primary-tinted) and "Upgrade plan" — and the copy stays friendly: "Aaj ke AI Study Tools ka quota poora ho gaya. Apni free AI key add karein, ya kal dobara try karein."
- **BYOK drawer:** input for the key (password field, never echoed), "Verify & save", status line ("Saved · verified 2 min ago", "Invalid key — check and try again"), "Remove key", and an explanation that the key is stored encrypted for this account only. Never display the key after saving.
- **Errors:** rate-limited / provider down → a single friendly strip: "AI tools are temporarily unavailable, so Generate will not return an answer right now." + Retry in 30 s. Timeout → "That took too long. Try a shorter topic, or retry." Never show raw provider errors or stack traces to a student.
- **Accessibility:** the picker is a radiogroup-like set of toggle buttons; results are announced with `aria-live="polite"` ("Result ready"); the quiz feedback is announced; the flip card is operable by keyboard.

---

## 23. SCREEN 17 — CHAT (`doubt-chat`, alias `chat`)

**Purpose:** one inbox for every human conversation a student has: **1-on-1 faculty (doubts)**, **class group**, **classmate DM**, **family link (parent)**, and **study-group chats**.

**Entry:** sidebar "Chat" (unread badge), mobile Chat tab, dashboard "Chat with Parent / Teacher", scorecard "Ask the teacher", Friends "Chat", Study Groups "Open chat".

### 23.1 Shell (pinned to the viewport — R8)
- Two panes on `lg+`: **channel list 320 px** + **thread** (`flex-1`). Below `lg`: the list is the screen; opening a channel slides the thread in as a full-screen view with a back chevron.
- The whole screen is `height: 100dvh` minus the navbar (and minus the mobile bottom bar): **no page scroll**; the channel list and the message list scroll independently; the composer is sticky at the bottom of the thread, above the safe-area inset.
- Background: `.chat-wallpaper` — a subtle dot grid drawn from the `--chat-dot` and `--chat-wash` tokens (faint 1 px dots on the canvas). It must be visible but never compete with text (dot opacity ≤ 0.10 dark / ≤ 0.06 light).

### 23.2 Channel list (left)
- **Header:** "Chat" (xl) + a compose/plus button and a `⋯` menu (Add Teacher, Add Classmate, Add Parent — whichever apply to a student).
- **Search:** "Search conversations…" (magnifier + clear ×), filters by name and last message.
- **Tabs (chips):** **All · Teachers · Groups · Classmates · Family** — the counts are real; an empty tab shows inline "No teacher chats yet."
- **Channel row (64 px):** 40 px avatar (image, initials, or a type glyph tile: `GraduationCap` blue for faculty, `Users` indigo for class group, `User` purple for classmate, `Heart` rose for family), name (15 px, strong, truncate), a **type caption** in 11 px (e.g. "1-on-1 faculty · Physics", "Class group · 12A"), last message preview (13 px, 1 line, "You: …" prefix when own), right column: relative time ("2m", "Yesterday", "12 Mar") + **unread count badge** (rose pill, 18 px) + a **presence dot** (8 px emerald) when any peer is online.
- **Selected row:** `bg-slate-800/70` + a 3 px indigo left rail; unread rows get a bolder name and a subtly lighter background.
- **Sorting:** unread first within pinned, then most recent activity. Pinned channels (class group, teacher) may be pinned to the top with a small pin glyph.
- **Sync states:** a quiet top strip when realtime is degraded: "Messages are refreshing slowly — pull to refresh." + a retry button. Never pretend to be live.

### 23.3 Thread (right)
**Header (h-14, sticky):** back chevron (mobile) · avatar · name + type badge ("Parent-Faculty Link · Physics" style, 11 px) · presence ("Online" emerald / "Last seen 2h ago" muted). Right: **voice call** (`Phone`), **video call** (`Video`), and a `⋯` menu (Mute, Clear chat, Report, Block, View profile). Call buttons are disabled with a `title` when calling isn't available ("Calling needs two devices — not available in this demo"), never a fake ring.

**Message feed** (the heart):
- Own messages: right-aligned, `bg-indigo-600`, white text, 16 px radius with a 4 px corner on the tail side. Incoming: left-aligned, `bg-slate-800`, `text-slate-100`, mirrored radius.
- **Burst grouping:** consecutive messages from the same sender within ~2 minutes form a **burst** — only the first shows the avatar + sender name, the rest sit tighter (2 px gap vs 12 px between bursts) and share one timestamp. Own bursts never show your own avatar.
- **Day dividers:** a centred pill "Today" / "Yesterday" / "Mon, 12 Mar" (11 px, `bg-slate-900/80`, hairline).
- **Bubble content types:** text (rich text, LaTeX, links auto-detected); **image** (max-w 260 px, 12 px radius, tap → lightbox with zoom/close); **video** (inline player with a poster); **file** (a tile: file-type icon, name, size, download); **voice note** (a player row: play/pause, a 24-bar waveform, duration `0:14`, speed 1×/1.5×/2×); **formula** (a sigma glyph + LaTeX rendered); **question card** (a compact question preview with subject/chapter + "Open", which deep-links to the question); **system** (centred, muted, e.g. "You joined the class group").
- **Message meta:** time (10–11 px, muted, only on the last bubble of a burst), ticks for own messages (sending ◷ / sent ✓ / delivered ✓✓ / read ✓✓ blue), and a **failed** state: rose border + "Not sent" + a retry arrow (failed messages must never look delivered).
- **Actions (no hover-only):** long-press (mobile) or a `⋯` button that appears on the bubble's edge (desktop) opens an **action sheet**: React (emoji row), Reply, Copy, Forward, Edit (own, within 15 min), Delete (own; "Delete for me" / "Delete for everyone"), Report (incoming). The sheet is a bottom sheet on mobile, a small popover on desktop, with `role="menu"` / `role="menuitem"`.
- **Replies:** a quoted strip above the bubble (sender + 2-line preview, tap scrolls to the original).
- **Reactions:** a small pill row under the bubble (emoji + count); tapping toggles and the bubble nudges 2 px.
- **Typing indicator:** three animated dots inside an incoming-style bubble + "Asha is typing…" in the header subtitle; never a fake typing state.
- **New-messages jumper:** when scrolled up and new messages arrive, a floating pill at the bottom centre: `aria-label="New messages — jump to latest"`, text "New messages ↓", with a count.
- **Scroll behaviour:** opens at the latest message; loading older messages on scroll-up shows a small spinner at the top; the "jump to latest" chevron appears whenever you are > 200 px from the bottom.
- **Empty thread:** "No messages yet — say hello 👋" + 3 starter chips ("Doubts in Physics", "Share the test result", "Ask about tomorrow's class").

**Composer (sticky bottom):**
- Left: **`+` attach** (`aria-label="Attach image, video, file, formula or question"`) → sheet with five options: Photo, Video, File, **Formula** (a LaTeX input with a live preview + insert), **Question** (pick one of your bookmarked/recent questions to attach).
- Middle: auto-growing textarea, `placeholder="Message"`, 1 → 6 rows, 16 px text, Enter sends / Shift+Enter newline (mobile: the keyboard's send key).
- Right: **Mic** (`aria-label="Record voice note"`) — hold-to-record with a 0:00 timer, slide-to-cancel, then a preview (play / duration / send / delete) before sending; and **Send** (`aria-label="Send message"`, paper plane) which turns blue and enabled only when there is text/attachment, with a 200 ms press spring.
- Above the composer: the reply/edit context bar when active ("Replying to Asha · Cancel ×"), and a character counter only past 800 chars.
- Disabled state: when the connection is offline the composer stays visible with a strip "You're offline — messages will send when you reconnect", and Send queues locally.

### 23.4 Add chat dialogs
- **Add Classmate** (`aria-label="Start chat with classmate"`): a unique-ID input (`placeholder="SC-STU-XXXX"`, mono, uppercase, auto-format with the SC-STU prefix), a "Start chat" primary, plus a **classmate search** (`placeholder="Search classmates by name or ID..."`). Errors inline: "We couldn't find a student with that ID." Success closes the dialog and opens the new thread.
- **Add Teacher** (`aria-label="Add a teacher by ID"`): same pattern with a subject select for the doubt; if the student is institution-linked, the list of their school's teachers is offered first.
- **Add Parent**: sends a **link request** (never creates a chat directly) and shows "Request sent to {ID}" with a pending chip on the family tab.

### 23.5 Calls (WebRTC)
- Incoming: full-screen overlay, `aria-label="Incoming call"`, caller avatar 96 px with a soft pulse, name + "Incoming voice/video call", **Decline** (rose, `aria-label="Decline call"`) and **Accept** (emerald, `aria-label="Accept call"`).
- In progress: `aria-label="Call in progress"`, a video grid (or an audio-only avatar stage), a top bar with the peer name + a live duration timer, and a bottom control row of 56 px circular discs: **Mute/Unmute**, **Camera on/off**, **Speaker**, **End call** (rose, `aria-label="End call"`). Each control has `aria-label` that states its **action** ("Mute" when on, "Unmute" when muted) and `aria-pressed`.
- Group chats: calling is **not** available — show the honest message: "Class group me abhi group calling enabled nahi hai. Voice/video call ke liye 1-on-1 teacher, parent ya peer chat kholien."
- Call history: a panel listing past calls (direction, type, duration, outcome, time) with "Call again".

### 23.6 Chat states & rules
- Unread counts are per channel and clear when the thread is opened and visible.
- Nothing hover-only: every message action is reachable by long-press (touch) or the always-present `⋯` (desktop), and every control has an `aria-label`.
- No fabricated presence, no fabricated delivery, no fabricated "live" badges. If sync is local-only (single device), say "Mirror" instead of "Live".

---

## 24. SCREENS 18–20 — FRIENDS, STUDY GROUPS, DISCUSSION FORUM

### 24.1 Friends (`friends`)
- H1 "Friends"; subtitle "Study together, keep each other honest."
- **Tabs:** All Friends · Requests (`N new`) · Suggested · Blocked.
- **Friend card/row:** avatar, name, class + exam chips, a presence dot, current streak or "12 tests this month" (only real data), actions: **Chat** (primary ghost), **Study pact** (secondary), and a `⋯` (Remove friend, Block, Report).
- **Requests:** incoming (Accept / Decline, both 44 px) and sent (Cancel). Empty: "No pending requests."
- **Add a friend:** "Add by School-Connect ID" (input `SC-STU-XXXX`) + "Search classmates" — the same component as the chat's Add Classmate.
- **"Study pacts & more friend tools"** opens the nested view (leaders among your friends, shared targets, group study timer) with a back link.
- **Chat failure:** must surface a real message — `role="status"` "Could not open this chat. Try again." — never a silent nothing.
- Empty: "No friends yet" + "Add your first classmate by ID".

### 24.2 Study Groups (`study-groups`)
- H1 "Study Groups"; subtitle "Join or create study groups with peers"; right: **Create Group** (primary, `Plus`).
- **My groups** (cards): group name, subject/exam chips, member avatars (stack of 3 + "+4"), member count, next session ("Tomorrow · 7 PM"), unread chat count, and actions **Open chat** / **Manage** (owner only).
- **Discover groups:** searchable list of public groups with subject/exam filters, member count, "Join" (pending-approval groups show "Request to join").
- **Create group dialog:** name (3–40 chars), subject, exam (optional), class (optional), visibility (Public / Invite only), max members (2–30), description (≤ 200), and an "Add members" step from friends. Validation inline; "Create group" is disabled until the name and subject are set.
- **Group detail:** header with name, member avatars, actions (Chat, Leave / Delete); tabs Members · Sessions · Shared material · Chat. Member rows show role (Owner / Member) and a kick action for the owner.
- **Manage** is a **nested view** with a back link "← Groups overview".
- Empty: "You're not in a group yet" + "Create a group" + "Browse public groups".

### 24.3 Discussion Forum (`forum`)
- H1 "Discussion Forum"; subtitle "Ask, answer, and learn with everyone preparing for your exam."
- **Layout:** main column (posts) + right rail on `xl+` (trending tags, top contributors, forum rules).
- **Composer box** at the top: "Ask a question or start a discussion…" (opens a full composer: title ≤ 120 chars, body with rich text/LaTeX, subject + exam tags, optional anonymous toggle, "Post"). Drafts are saved locally.
- **Post card:** author (avatar, name, class/exam), relative time, title (17 px, 600), 3-line body preview, subject/exam chips, a small image thumbnail if attached, footer stats: ▲ upvotes, 💬 replies, 👁 views, and actions **Answer** / **Save** / `⋯` (Report, Copy link).
- **Post detail (nested view):** full body, attachments, vote column, and a threaded answer list (top-level answers with nested replies one level deep), sorted "Top" / "Newest"; an answer composer at the bottom with a "Your answer" label and a "Post answer" primary. Accepted/top answer gets an emerald "Most helpful" chip (the author can mark it).
- **Sort/filter bar:** Latest · Top · Unanswered · My posts; subject and exam filters.
- **States:** no posts → "No discussions yet — be the first to ask"; loading → 3 skeleton post cards; error → "Couldn't load discussions" + Retry.
- **Rules:** moderation affordances exist on every post (report → a reason sheet). No infinite-scroll without a visible "Load more".

---

## 25. SCREENS 21–22 — EXPLORE INSTITUTES (`institutes`) & INSTITUTE PROFILE (`institute-profile`)

### 25.1 Explore Institutes
**Purpose:** a public directory of coaching institutes and schools. Available to every role **and to logged-out visitors**.

- H1 "Explore Institutes"; subtitle "Find and connect with coaching institutes and schools".
- **Header actions:** Refresh (secondary, with `RefreshCw`, disabled while loading, `aria-label="Refresh institutes"`), **Map View** (a disabled button with `title="Map view is not available"` — keep it visible-but-disabled or omit it; never fake a map), a Help icon (`aria-label="Select an institute to view its profile"`), and a notifications bell on desktop.
- **Type filters (chips):** All · Coaching · School · Online (each with an icon).
- **Filter row:** Location select ("All Locations" + cities derived from real listings), Search input (`aria-label="Search institutes"`, placeholder "Search institutes...") and, when exams exist, an **Exam** select (`aria-label="Filter by exam"`), all resetting pagination to page 1.
- **Institute card (grid 1/2/3):** logo tile (56 px: image or 2-letter monogram) with a **verified** `BadgeCheck` (blue, `aria-label="Platform verified"`); top-right a **Featured** chip; H2 name; a ratings line that is honest about status ("Platform verified" / "Self-listed") — never a fake star rating; a location line (`MapPin` + "Salt Lake, Kolkata, West Bengal"); "Courses Offered" + a comma list of exam names (or "Courses not provided"); a footer with `Users` + "2,400 Students" (or "Student count not provided") and a **Connect** primary button (`Users` icon) opening the profile.
- **Pagination:** 8 per page, numbered with ellipsis, "Showing 1 to 8 of 34 institutes".
- **States:** loading → "Loading institutes…" (`role="status"`); error → a card with "Directory is currently unavailable" + the reason + "Try again"; empty directory → "No institutes listed yet" / "Approved and self-listed institutes will appear here."; no filter matches → "No institutes match your filters" + "Try changing your search or filters."
- **Note:** Follow is announced but **not available** — render it disabled with `title="Following institutes is not available yet"`.

### 25.2 Institute public profile
- **Hero:** cover band (gradient in the institute's accent), 72 px logo overlapping the band, name, verified badge, type chip (School / Coaching / Online), location, and a primary **Send join request** (students) — which becomes "Request sent · Pending" after sending, and "You're a member" when already linked.
- **Stat strip:** established year, total students, faculty count, courses — each `—` when unknown.
- **Sections (anchor nav on `lg+`):** About · Courses & batches (name, exam, class, schedule, fees — "Fees not provided" when absent) · Faculty (avatar, name, subject, qualification) · Facilities · Contact (address, phone, email, website — real values only) · Gallery (a 3-up image grid with lightbox).
- **Join request flow:** a dialog with the student's SC-ID shown (read-only), an optional message ("Why do you want to join?"), and a submit; states: sending / sent ("Your request is with the institute.") / already requested / rejected (with a date) / approved.
- **Rules:** if the listing is unapproved or unlisted, the profile shows a 404-style honest page ("This institute isn't listed publicly.") with a back link. Never render private data (internal phone, admin email, counts the institute didn't publish).

---

## 26. SCREENS 23–24 — LEGAL PAGES & NOTIFICATIONS

### 26.1 Legal (`tos`, `privacy`, `contact`, `refund`)
- A shared reading shell: centred column max-w-3xl, H1 = document title, "Last updated" date, a table of contents (sticky on `lg+`), section headings (xl), body (base, 1.7 line-height), and a persistent footer with "Questions? Contact us" + the other three legal links.
- These pages are reachable signed-out and are the **only** screens every role may open.
- Typography-first, no cards, no colour except links; readable at 320 px.

### 26.2 Notifications panel
- Popover 360 px (bottom sheet on mobile): header "Notifications" + "Mark all read"; sections "Today" / "Earlier"; row = 32 px icon tile (by type: study reminder = `Clock`, streak = `Flame`, challenge = `Trophy`, test published = `FileText`, chat = `MessageCircle`), title (14 px 600), one-line body, relative time; unread = blue left rail + white title; clicking routes to the relevant screen and marks it read.
- Empty: "You're all caught up" + "We'll tell you about reminders, streaks and new tests here."
- Footer: "Notification settings" → profile preferences.
- Browser-permission state: if notifications are blocked, show a small line "Browser notifications are off — enable them in your browser settings." with no dead button.

---

## 27. CROSS-CUTTING BEHAVIOUR

### 27.1 Navigation & URL
- Views are driven by `?view=<key>`; every screen is deep-linkable and Back/Forward must work. The first load uses `replaceState` so merely opening the app doesn't pollute history.
- A refused/unknown view redirects to `dashboard` for a student **without** leaving an extra history entry, and shows one quiet notice: "That screen isn't available for your account."
- Handoffs (dashboard → PYQ with a subject, syllabus → Revise with a chapter, bookmarks → question) pass a one-shot request that is consumed once; a second navigation must not re-apply it.

### 27.2 Loading, error and empty philosophy
| Situation | Pattern |
|---|---|
| First paint of a view | Skeleton matching the real layout (never a centred spinner) |
| Action in flight | Button-level spinner + disabled, label changes ("Saving…") |
| Recoverable fetch error | Inline card/strip with the reason + Retry, rest of the page intact |
| Unrecoverable / not found | A full-panel state with a back action |
| Empty | Illustration + specific reason + one primary next step |
| No permission | Explains *why* in one line + the action that would unlock it (e.g. "Pick an exam to open PYQs") |
| Nothing measurable yet | `—`, never `0` or a fake bar |

### 27.3 Text & numbers
- Dates: `formatAppDate` style — "12 Mar 2027" in tables, "Today · 8 Dec" in headers, relative time ("2m", "Yesterday") in chat.
- Numbers ≥ 1000 use Indian grouping ("1,284"; "2,400 students").
- Currency: `₹` with `formatPrice` ("₹249"), never a bare number.
- Durations: "2h 41m", "45 min", `mm:ss` in the test player.
- Percentages: integers, `—` when unknown, always with a `%` sign and the basis stated where ambiguous ("topic-based", "last 10 tests").

### 27.4 Storage, devices, honesty
- The product runs in a cloud mode and a local/demo mode. In local mode, never claim "Live" or "Synced" — the badge says "Mirror" / "Session only". A demo account shows a visible "Demo" chip next to its role.
- Account data is per account, not per device: a second student signing in on the same browser must never see the first one's goals, decks, bookmarks or heatmap.

### 27.5 Performance expectations the design must respect
- Every view is code-split; a skeleton appears within 100 ms of navigation.
- Hover prefetch on nav is invisible to the user but must not cause layout jitter.
- Images: lazy-loaded, `width`/`height` set, blurred placeholder, no layout shift.
- Long lists paginate at 8–10 items (bookmarks, institute directory, mind maps, decks) or infinite-load with an explicit "Load more".

### 27.6 Accessibility baseline (apply to every screen)
- One `<h1>` per screen; headings never skip a level.
- Landmarks: `<nav aria-label="Student navigation">`, `<main>`, `<aside>`, dialog `role="dialog" aria-modal="true"` + label.
- All interactive elements are `<button>`/`<a>`; no clickable `<div>`.
- Every icon-only control has an `aria-label` that names the action; toggles use `aria-pressed`; active nav uses `aria-current="page"`; tabs use `role="tablist"`.
- Focus is trapped in modals and returns to the trigger on close; Escape closes every overlay; the drawer is `inert` when closed.
- Async results announce via `role="status"` (polite) / `role="alert"` (assertive).
- Contrast: text ≥ 4.5:1, large text ≥ 3:1, in **both** themes. Never rely on colour alone.
- Keyboard: full tab order, visible focus, no keyboard traps, Enter/Space activate, arrows move within tab sets and palettes.
- Zoom to 200 % must not clip content; the layout reflows at 320 px width.
- Respect `prefers-reduced-motion` and `prefers-contrast` where possible.

---

## 28. STATE MATRIX — WHAT CHANGES FOR WHICH STUDENT

| Student state | Dashboard | Sidebar / nav | Study & Revise | PYQ | Tests | Mobile Study tab |
|---|---|---|---|---|---|---|
| **School-only** (`enrolledExams: []`) | "Practice" KPI instead of "Solved PYQs"; exam chip is static "School syllabus"; no exam countdown | No Classroom Tests unless institution-linked; PYQ item still visible but guarded | School syllabus scope; no exam switcher; subject list from school subjects | Screen explains "PYQs open when you pick an entrance exam" + "Set your exam" | School tests only (if linked); practice sets from the syllabus | Opens **Syllabus** |
| **Exam track** (1 exam) | Full console with PYQ KPI + countdown | All items | Exam-scoped | Full bank | Mock + practice | Opens **PYQ** |
| **Multi-exam** | Same; chip shows current exam, switcher lists all | All items | Scope follows the current exam | Bank follows the current exam | Mock per exam | Opens **PYQ** |
| **Class 1–8** | No exam picker, no countdown, no PYQ KPI | PYQ visible but guarded; Classroom Tests per institution | School syllabus only; subjects Science/Maths | Guarded explanation | School tests only | Opens **Syllabus** |
| **Dropper** | Class scope "Dropper (Class 12 passed)"; full exam console | All items | Full scope | Full bank | Mock + practice | Opens **PYQ** |
| **School-linked + exam** | LearnerCampusCard appears; Classroom Tests in nav | All items incl. Classroom Tests | Both scopes, exam switcher active | Full bank | School + prep feeds (feed switch) | Opens **PYQ** |
| **Parent not linked** | "Chat with Parent" becomes an invite (copy ID) | Chat still lists other channels | — | — | — | — |
| **No teacher channel** | Teacher chat card hidden | Chat shows other tabs | — | — | — | — |
| **AI quota exhausted** | Plan banner shows "0 of 3 left" | AI Tools still opens | AI buttons open the quota state, not an error | — | — | — |
| **Offline** | Data from cache + a "You're offline" strip | Nav still works | Read-only actions with queued writes | — | Test start **blocked** with a reason | — |
| **Demo persona** | Visible "Demo" chip; no fake ranks/percentiles | Role preview control present | Sample data labelled | Sample marked | Sample marked | — |

---

## 29. COPY RULES (and a starter library)

**Voice:** calm, direct, second person. One idea per line. Verbs first in buttons ("Save goal", "Start test", "View syllabus").
**Never:** "Oops", "Uh oh", "Something went wrong" alone, "Loading…" with no shape, exclamation stacks, emoji in errors, blame ("You failed"), fake urgency, fake social proof.

**Reusable patterns:**
- Empty: *"{What is missing}."* + *"{Why / how to fix}."* + *[One action]*
- Error: *"{What failed}. {What to do}."* + [Retry]
- Permission: *"{Feature} opens when {condition}."* + [Action that unlocks it]
- Success (inline): *"{Thing} saved."* / *"Goal complete."* / *"Your School-Connect ID was copied."*
- Destructive confirm: title *"Delete “{name}”?"* + body *"This can't be undone."* + [Cancel] [Delete] (delete = danger).

**Fixed strings that must not be rewritten** (they are tested):
- "Welcome back{, name}" · "Keep learning. Keep growing. Keep winning. 🚀"
- "Syllabus Completion" · "Recent Test Accuracy" · "Daily Streak" · "Solved PYQs" · "Questions practised" · "Upcoming Test" · "Daily Goals" · "Manage goals" · "Chat with Parent" · "Stay connected with your parent." · "Chat with Teacher" · "Clear doubts and stay ahead." · "Syllabus Progress" · "Revision Schedule" · "Study Heatmap" · "No Activity · Low · Medium · High"
- "Start Streak" / "{n}-Day Streak"
- "Bookmark Questions" · "More bookmark tools: notes, collections & practice" · "No bookmarks yet"
- "Daily Goals & Targets" · "Auto-tracked targets and personal daily study goals in one unified view" · "New Goal" · "Consistency Heatmap" · "Save targets"
- "Analytics & Readiness" · "Export to PDF" · "View Detailed Report"
- "Syllabus Tracker" · "Track your chapter-wise progress across all subjects" · "Overall Progress" · "View Full Syllabus" · "Needs Revision"
- "Mind Map & Flashcards" · "Visual learning and spaced repetition" · "Study Deck" · "Open Map"
- "Library" · "Book Store" · "Buy and browse study books and materials" · "Meri Books / Bikri" · "Student resale is not available yet."
- "AI Tools" · "Study tools that do the boring part — sab ek jagah." · "Generate {tool}"
- "Explore Institutes" · "Find and connect with coaching institutes and schools" · "Connect"
- "Send message" · "Record voice note" · "Attach image, video, file, formula or question" · "New messages — jump to latest" · "Add Classmate"
- "Tests attempted" · "Take a CBT Mock Test" · "Which scorecard do you want to open?"

---

## 30. DELIVERABLES CHECKLIST (your output is complete only when all are true)

**Screens**
- [ ] Landing, Login, Signup, Onboarding (3 steps) designed in dark **and** light.
- [ ] Dashboard with all four KPI cards, row 2 (3 cards) and row 3 (4 cards) at 1440, 1024, 768 and 375 px.
- [ ] Study (Explore + Meri Study), Revise (6 tabs), PYQ (3 levels), Test Series, CBT player (desktop + mobile palette), Scorecard, History, Bookmarks.
- [ ] Daily Goals, Analytics, Syllabus Tracker, Mind Map & Flashcards, Library (3 tabs + PDF reader), Book Store (grid + details + checkout), AI Tools (picker + 3 result types).
- [ ] Chat (list + thread + composer + action sheet + call overlay), Friends, Study Groups, Forum.
- [ ] Explore Institutes + Institute Profile, Profile modal (overview + edit + preferences), Notifications panel, 4 legal pages.
- [ ] Mobile bottom bar with the raised AI FAB, and the drawer sidebar.

**States**
- [ ] For every screen: loading skeleton, empty, error, partial-failure, and permission-denied where applicable.
- [ ] Every destructive action has a confirm; every async action has a busy state; every copy action has a confirmation.
- [ ] The 6-state matrix (§28) is visually demonstrated for at least: school-only, exam-track, class 1–8, unlinked parent, quota-exhausted, offline.

**System**
- [ ] A token page showing the colour ramp (dark + light), the five radii, the fluid type scale, spacing steps, elevation, and the status/subject palettes.
- [ ] A component sheet: 5 button variants × 3 sizes × 4 states, chips, badges, cards, stat tiles, progress/ring, table, modal, bottom sheet, toast, skeleton, empty state, tabs, avatar, composer, palette button.
- [ ] Motion spec with durations/easings and the reduced-motion fallback.
- [ ] Accessibility annotations: focus order, labels, live regions, touch targets, contrast notes.
- [ ] A one-page hand-off sheet: component → token mapping, and a red-line of the dashboard grid.

**Rules audit (self-check before you deliver)**
- [ ] No screen from another role appears anywhere.
- [ ] No fabricated metric, rank, percentile, rating, count or "live" claim.
- [ ] No dead button: everything is either live, hidden, or disabled-with-a-reason.
- [ ] No hover-only action.
- [ ] Nothing invisible or unreadable in either theme.
- [ ] Chat is viewport-pinned; the test player has no app chrome.
- [ ] Every screen works at 320 px and at 1440 px.

---

## 31. APPENDIX

### A. Exam types (exact strings)
Boards · JEE Main · JEE Advanced · WBJEE · NEET UG · CUET UG · SSC CGL · UPSC CSE · CBSE Class 12 · CBSE Class 11 · CBSE Class 10 · NDA/CDS · BITSAT · MHT CET · KCET · AP/TG EAPCET · GUJCET · COMEDK · VITEEE · Other

### B. Subjects (exact strings)
Physics · Chemistry · Mathematics · Biology · Science (Class 6–10) · English · English Proficiency · Logical Reasoning · Aptitude · Computer Science

### C. Classes
Class 1 · Class 2 · Class 3 · Class 4 · Class 5 · Class 6 · Class 7 · Class 8 · Class 9 · Class 10 · Class 11 · Class 12 · Dropper

### D. Test types
Full Mock · PYQ Paper · Chapter Test · Topic Test · Part Test · AI Booster · Institution Assessment · Practice Test

### E. Sidebar labels (verbatim)
Dashboard · Explore Institutes · Chat · Syllabus Tracker · Mind Map & Flashcards · Revise · Study · Previous Year Questions (PYQs) · Classroom Tests · Library · Book Store · My Tests History · Bookmark Questions · Daily Goals & Targets · Analytics & Readiness · AI Tools · Friends · Study Groups · Discussion Forum

### F. Mobile bottom-bar labels
Home · Study · AI · Chat · Library

### G. Mobile view titles (navbar centre)
Dashboard · Study · Revision · Library · PYQ Explorer · Tests · Live Test · Test Result · Syllabus · Chat · History · Bookmarks · Daily Goals · AI Tools · Mind Maps · Analytics · Friends · Study Groups · Forum

### H. Goal categories
PYQs · Revision · Mock Test · NCERT Reading · Formula Practice

### I. Chat channel types and their glyphs
1-on-1 faculty (`GraduationCap`, blue) · Class group (`Users`, indigo) · Classmate (`User`, purple) · Family link (`Heart`, rose) · Parent-faculty link (`Users`, emerald) · Study group (`Users`, teal) · Direct (`MessageSquare`, slate)

### J. Dashboard colour quick-reference
Card gradient `126.87deg, #081426 → #020F20 71.43%` · border `#253349` · heading `#f6f5fa` · body `#cbd5e1` / `#d6d8e8` · muted `#bbc1d7` · cyan `#38BDF8` · action blue `#2563EB` · deep blue `#00326B` · well `#030C1B` · chip `#081426` · success `#34D399` / `#064E3B` · violet `#a855f7` / `#2e1065` / `#c084fc` · trend `#7C3AED` · streak `#b45309` / `#fb923c` · empty cell `#1E293B`

### K. Radius quick-reference
4 (chips, cells) · 8 (controls) · 12 (tiles) · 16 (cards, modals) · 9999 (pills, avatars, tracks) · **15 only on dashboard cards**

### L. Breakpoints
`320` min · `390` wordmark · `640` sm · `768` md · `1024` lg (permanent sidebar) · `1200` console grid · `1280` xl · `1400` max density step

---

## 32. ONE-PAGE CHEAT SHEET (print this; it is the whole brief in 40 lines)

**Product.** School-Connect = school campus OS + competitive-exam workspace for Class 1–12 + droppers. Five role-isolated portals; you are designing **Student** only.
**Student's job.** Know where they stand → know what to do next → do it (study, revise, practise, test) → see the result → repeat.
**Shell.** Navbar (56/64) + 256 px sidebar + content + 5-tab mobile bar (Home · Study · AI ⬆︎ · Chat · Library). Chat pinned to viewport. CBT replaces the shell entirely.
**Surfaces.** slate-950 canvas → slate-900 cards → slate-850 raised → slate-800 inset. Light mode = the same ramp remapped (canvas #dce4ee, cards #fff).
**Colours.** Action = blue-600. Student role = cyan. Success = emerald, warning = amber, danger = rose. Subjects own fixed hues (Physics sky, Chemistry emerald, Maths violet, Biology rose).
**Dashboard skin.** Navy console: gradient `#081426 → #020F20`, border `#253349`, radius 15, cyan `#38BDF8`, KPI numbers 42→47 px weight 500.
**Type.** Inter; fluid clamp 12→13 (xs) · 14→15 (sm) · 16→17 (base) · 18→20 (lg) · 20→24 (xl) · 24→30 (2xl) · 30→38 (3xl). Weights 400/500/600/700/900.
**Geometry.** Radii 4 / 8 / 12 / 16 / 9999 (+15 dashboard only). Spacing 4-based; cards 20 padding; page 16/24/32.
**Breakpoints.** 320 · 390 · 640 · 768 · 1024 (permanent rail) · 1200 (console grid) · 1280 · 1400.
**Components.** 1 primary button per surface · chips for filters · `—` instead of 0 · skeletons that mirror layout · specific empty states · inline errors with Retry · action sheets, never hover-only.
**Motion.** ≤ 300 ms; page fade 200, stagger 40/220, button spring 400/22, sheet 240, drawer 300, bubble 160. All off under reduced motion.
**Screens (24+).** Landing · Login · Signup · Onboarding(3) · Dashboard · Study · Revise · PYQ(3 levels) · Test Series · CBT · Scorecard · History · Bookmarks · Daily Goals · Analytics · Syllabus · Mind Map & Flashcards · Library(+PDF reader) · Book Store(+checkout) · AI Tools(10) · Chat(+friends/groups/forum) · Institutes(+profile) · Profile · Notifications · Legal(4).
**Student states that change the UI.** school-only / exam-track / multi-exam / Class 1–8 / dropper / school+exam / parent linked or not / teacher channel or not / AI quota left or not / offline / demo.
**Five numbers and their truth.** Syllabus % = completed micro-topics ÷ published. Accuracy = mean of recorded test accuracies (or latest-verdict for readiness). Streak = consecutive local days with ≥1 completed goal. PYQs = distinct questions answered. Readiness coverage = answered ÷ bank.
**Never.** Fake rank/percentile/rating/count, dead buttons, hidden-only actions, colour-only status, page-level horizontal scroll, chrome inside a test, another role's screen, "Live" when it's local.
**Always.** One H1, 44 px targets, `aria-label` on icon controls, `role="status"/"alert"`, focus trap + Escape, both themes readable, 320 px works, demo data labelled.
**Definition of done.** Every screen passes §42's ten checks, both themes, three breakpoints, with the §39 persona data.

---

# PART B — DEEP SPECIFICATION (component sheets, wireframes, data contracts, journeys)

> Part A told you *what* every screen is. Part B tells you *exactly how to build it*: component anatomy with measurements and state matrices, ASCII wireframes at two breakpoints, the data contract behind every number, click-by-click journeys, the validation/message catalogue, motion micro-specs, a mock persona with realistic data to fill your frames, responsive matrices, keyboard maps, a per-screen QA list, machine-readable tokens and a Figma hand-off structure.
>
> Use Part B as the **build sheet**. If Part A and Part B ever conflict, Part A's rules win (they are the invariants) and you should adapt Part B accordingly.

---

## 33. COMPONENT SPEC SHEETS

Every sheet follows the same shape: **purpose → anatomy → size/props → states → behaviour → do / don't.** All measurements are CSS pixels at 1440 px viewport unless stated; the fluid type scale from §4.4 applies to text.

### 33.1 Button

```
┌──────────────────────────────┐
│ [icon 16]  Label  [icon 16]  │   ← h-9 / h-10 / h-12, radius 8, px 12–16
└──────────────────────────────┘
```

| Prop | Values |
|---|---|
| `variant` | primary · secondary · ghost · danger · success |
| `size` | sm (h-9, text-sm, px-3) · md (h-10, text-sm, px-4) · lg (h-12, text-base, px-5) |
| `fullWidth` | true → `w-full` |
| `align` | `center` (default) · `left` (menu rows, full-width actions) |
| `stateful` | true → also renders `aria-pressed` styling when `aria-pressed` is set |
| `iconOnly` | square, width = height, mandatory `aria-label` |

**States (all five variants):**

| State | Visual |
|---|---|
| Default | as the variant table in §4.11 |
| Hover | primary → blue-500; secondary → `bg-slate-750` + border `slate-600`; ghost → `bg-slate-800`; danger → rose-500; success → emerald-500 |
| Active/pressed | scale 0.97 (spring 400/22), one shade darker |
| Focus-visible | 2 px `ring-blue-500` + 2 px offset in the surface colour |
| Disabled | 50 % opacity, `cursor-not-allowed`, **no hover change**, `title` explains why when the reason is not obvious |
| Loading | label swaps to a verb-ing ("Saving…", "Generating…"), spinner replaces the leading icon, button disabled, width fixed to avoid layout shift |

**Do:** one primary button per surface. **Don't:** put two primaries side by side; use colour alone to signal state; shrink a button below 44 px on touch (use `sm` only on desktop toolbars).

---

### 33.2 Icon button

40 × 40, radius 8, ghost; icon 17–20 px; `aria-label` required; tooltip via `title`; 44 px hit area on touch via padding if the visual is 40. Used for: hamburger, theme toggle, notifications, close, chevrons, copy, delete, call controls (those are 56 px discs instead).

---

### 33.3 Chip (filter / subject / status)

```
( icon )  Label        ( × )      ← h-8, pill, 12–13px, px-3
```

| Kind | Fill / border | Text |
|---|---|---|
| Filter default | `bg-slate-800/60` / `border-slate-700` | slate-300 |
| Filter selected | `bg-blue-600/15` / `border-blue-500/50` | blue-300 |
| Subject | `bg-<hue>-950/60` / `border-<hue>-500/30` | `<hue>-300` |
| Status success | `bg-emerald-500/20` / emerald-500/40 | emerald-300 |
| Status warning | `bg-amber-500/20` | amber-300 |
| Status danger | `bg-rose-500/20` | rose-300 |
| Status neutral | `bg-slate-800` | slate-300 |

Selected chips get `aria-pressed="true"`. Removable chip has a 16 px `×` with its own `aria-label="Remove {label} filter"`. Chips wrap; never shrink below 28 px height.

---

### 33.4 Badge (count)

`rounded border px-1.5 py-0.5 font-mono text-xs font-semibold`; min-width 18 px; centred. Colours: rose (unread), emerald (new requests), amber (due / left), blue (info), indigo (live). One per nav row. Hidden entirely at 0.

---

### 33.5 Card

```
┌────────────────────────────────────────────┐  radius 16 (dashboard 15)
│ Title                        [meta/action] │  padding 20
│                                            │
│ body                                       │
│                                            │
│ [ghost text action →]                      │
└────────────────────────────────────────────┘  1px border slate-800
```

- Interactive card: the whole surface is a button (`role` implicit), hover lifts 2 px + border brightens, focus ring inset 2 px.
- Non-interactive card may contain buttons; never nest an interactive card inside another.
- Card header may hold a `Select` (dashboard exam chip) — then the card is not itself a button.

---

### 33.6 Stat tile (KPI)

```
Label text                                   [corner glyph]
48px             ← number, weight 500, lh 1.2
[↑ +8%] vs last test          ← delta row (emerald/rose)
[ sparkline ]                                  ← optional, bottom-right
```

Variants: **ring variant** (donut + text stack), **number variant**, **streak variant** (icon + number + week dots). Min-height 198 px on the dashboard, 120 px elsewhere. `—` at 48 px when the value is unavailable, with a 13 px caption explaining why ("No tests yet").

---

### 33.7 Progress bar / ring

`Bar`: track h-1.5 (dense) or h-2 (standard) `rounded-full bg-slate-800`; fill radius matches; width transitions 400 ms ease-out on data change only (not on mount inside a test).
`Ring`: conic-gradient from 12 o'clock, accent fill, track = surface contrast colour; inner punched circle = card surface; percentage inside at 24–35 px; `role="img"` + `aria-label="{n}% complete"`.
**Never** animate a bar from 0 on mount if the value is a record — it reads as live activity.

---

### 33.8 Table

- Header: 12–13 px, slate-400, `border-b` slate-800, height 44 px, sticky within its scroll container.
- Row: 52–60 px, `border-b` subtle, hover `bg-slate-800/40`, selected `bg-blue-600/10` + 3 px left rail.
- Cells: first column is the row's identity (icon + primary text + secondary line), numeric columns are right-aligned with tabular numerals (`font-variant-numeric: tabular-nums`).
- Row actions: inline text buttons or a `⋯` menu; never hover-only.
- Sorting: column header button with a chevron; only one active sort; `aria-sort`.
- Empty: a single full-width cell with the empty-state block.
- Below 768 px: convert to cards (label/value stacks) — except the syllabus table which may scroll horizontally within its own container with a right-edge fade and a sticky first column.

---

### 33.9 Tabs

Two flavours:
1. **Underline tabs** (Study, Library, Tests, History categories): 44 px tall, text-sm 600, inactive slate-400, active white + 2 px blue bottom border; `role="tablist"`, arrows move selection, `aria-selected`.
2. **Segmented pills** (Revise rail on desktop becomes a vertical list of buttons with counts): pill background `bg-slate-800`, active `bg-slate-700` + white text.

Scrollable horizontally on mobile with a 24 px edge fade; the active tab auto-scrolls into view.

---

### 33.10 Modal / dialog

```
backdrop slate-950/70 + blur
        ┌───────────────────────────────┐  radius 16, bg-slate-900
        │ H2 title              [× 40]  │  padding 20
        │ body (scrolls if needed)      │
        │ ─────────────────────────────  │
        │        [Cancel] [Primary]     │  right-aligned, gap 8
        └───────────────────────────────┘
```

- Sizes: sm 420, md 520, lg 680, xl 840 px; max-height 85–90 vh; body scrolls.
- `role="dialog" aria-modal="true"` + `aria-labelledby`; focus moves to the first input or the dialog; trapped; Escape closes unless `dismissible={false}` (busy/destructive); focus returns to the trigger.
- Backdrop tap closes only non-destructive dialogs; destructive dialogs require a button.
- Enter submits the primary only inside forms; it must never submit a destructive action by accident (focus starts on Cancel for delete confirms).

---

### 33.11 Bottom sheet (mobile)

Full width, top corners 16, drag handle 36 × 4 `rounded-full bg-slate-700`, max-h 90 vh, internal scroll, sticky footer action bar with a safe-area inset. Slides up 240 ms `cardSpring`; swipe-down or backdrop closes. Used for: message actions, attach menu, filters, goal creation on phones, palette on tablets.

---

### 33.12 Toast / inline notice

**Inline notice** (default): a full-width strip inside the affected card — 40 px, 12 px radius, icon 16 + message 14 px + optional action link. Success = emerald tint, error = rose tint (`role="alert"`), info = blue tint, warning = amber tint. Auto-dismiss only for confirmations (2.5 s).
**Floating toast** (only for global, non-blocking confirmations): bottom-centre above the mobile bar, 320 px, `bg-slate-800`, 12 px radius, `animate-slideLeft`, single line, optional "Undo".
**Undo pattern:** "Response cleared · Undo" and "Bookmark removed · Undo" — 5 s window, then commit.

---

### 33.13 Skeleton

Blocks of `bg-slate-800` with a 1.4 s shimmer (translate −100 % → 100 %, gradient white/5), radius matching the real element, same grid as the final layout. Page-level skeletons mirror the real card count (4 KPI + 3 + 4 on the dashboard). Never a centred spinner for a whole view; a spinner is only inside a button or a 24 px inline region.

---

### 33.14 Empty state

```
        [illustration 96–140, 60% opacity]
        Bold line — what is missing            (15–16px, white)
        Muted line — why / how to fix          (13–14px, slate-400, max 2 lines)
        [Primary action]   [Secondary ghost]
```

Vertically centred in the container with 40–56 px padding; never inside a table cell without the full block.

---

### 33.15 Avatar

Circle, initials 600 on `bg-slate-700`, 1 px ring `cyan-400/40` for the student's own avatar; image with `object-cover` + `onError` fallback to initials; sizes 24 / 28 / 32 / 36 / 40 / 64; presence dot 8 px at the bottom-right with a 2 px surface ring. AvatarStack: 3 overlapping (−8 px each, white 2 px ring) + "+N" circle in `bg-slate-800`.

---

### 33.16 Form controls

| Control | Spec |
|---|---|
| Text input | h-10 (h-12 on auth), radius 8, `bg-slate-950/60 border-slate-700`, px-3, text-base on mobile (never < 16 px), placeholder slate-500, focus `border-blue-500` + ring, error `border-rose-500` + message below 12 px rose, success no colour change |
| Textarea | min 3 rows, auto-grow in chat, resize-y elsewhere, counter bottom-right when a limit exists |
| Select | native element styled to the input spec, chevron 16 right, 44 px min height on touch; never a custom listbox without keyboard support |
| Number stepper | `−` / input / `+`, each 44 × 44, input centred, min/max enforced, clamps on blur with a message |
| Search field | magnifier 17 left, clear `×` right when non-empty, `placeholder` "Search …", debounce 250 ms, `role="searchbox"` |
| Switch | 44 × 24 track, 20 px thumb, emerald when on, label at the left, description under, `role="switch" aria-checked` |
| Checkbox | 20 px, radius 4, blue fill + white tick, `aria-checked` |
| Radio card (role picker) | 2 × 2 grid, 96 px min height, icon + label + one line, selected = blue border + tint |
| Star rating | 5 × 28 px stars; hover preview; `aria-label="{n} star"` per button + `aria-pressed` |

All labels are visible and above the field (never placeholder-only). Errors are `aria-describedby`-linked and rendered *below* the field, never as a toast.

---

### 33.17 Pagination

```
[‹] 1 2 3 … 7 [›]        Showing 1 to 8 of 34 institutes
```

Buttons 40 × 40, radius 8; current = `bg-blue-600 text-white` + `aria-current="page"`; ellipsis non-interactive; prev/next disabled at the ends. Page sizes: bookmarks 8 · institutes 8 · mind maps 10 · decks 10 · history 10 · forum 10. Changing any filter resets to page 1.

---

### 33.18 Chat composer

Three-zone row: attach (40) · textarea (auto 1–6 rows) · mic/send (40 each). Radius 8 on the field, 12 on the container. The send button is disabled until content exists, then turns blue with a 200 ms spring. Quoted-reply bar sits above the field, full width, with an `×`. Offline: field stays editable, a strip above says messages are queued.

---

### 33.19 Message bubble

Own: right, `bg-indigo-600`, white, radius 16 with 4 px tail bottom-right. Incoming: left, `bg-slate-800`, slate-100, mirror radius. Max-width 72 % (desktop) / 84 % (mobile). Padding 10 × 14. Text 15 px, lh 1.45. Meta line under the last bubble of a burst: 10.5 px, slate-400, with ticks for own messages. Failed: 1 px rose border + "Not sent · Retry". Attachments sit inside the bubble with their own 12 px radius and 4 px padding.

---

### 33.20 Question card

```
┌──────────────────────────────────────────────┐
│ Q7  [Physics] [Rotational Motion] [Hard] 2024│ ← chips 11px
│ A disc of mass m and radius r rotates …      │ ← stem, rich text
│ ┌───┐                                        │
│ │ A │  4 rad/s²                              │ ← option tile 12px radius
│ └───┘                                        │
│ ┌───┐  …                                     │
│ [Solution ▾]                                  │
│ Bookmark · Ask AI · Report                   │ ← footer actions
└──────────────────────────────────────────────┘
```

Option states: default, hover, selected (blue), correct-after-submit (emerald + tick), wrong-chosen (rose + ×), disabled. Letter circle 32 px. Solution panel is a disclosure with a smooth 200 ms height transition and the label "Solution" + step bullets.

---

### 33.21 Scorecard header

```
┌──────────────┬────────────────────────────────────────────┐
│   ◯ 61%      │  JEE Main 2026 Shift 1      [Full Mock]     │
│  Your score  │  184 / 300 · Accuracy 72% · 2h 41m          │
│              │  [Re-attempt] [PDF] [Share] [Revise weak]   │
└──────────────┴────────────────────────────────────────────┘
```
Rank/percentile tiles appear **only** when the value is computed server-side; otherwise the tile is omitted (not shown as "—" — omission is cleaner next to a real score).

---

### 33.22 Heatmap (60-day / 24-week)

Cell 12–20 px (dashboard 60-day: 12 columns × 5 rows; Daily Goals 24-week: 24 × 7), gap 3–4 px, radius 4. Four levels + empty. Legend always present. Every cell has `title` + `aria-label`. Month labels above, weekday labels left. Container scrolls horizontally on mobile; never squashes cells under 9 px.

---

### 33.23 Sparkline

Inline SVG, `viewBox="0 0 120 65"`, polyline 3 px, no axes, no dots (or one dot on the last point), `role="img"` + label. Colour = the metric family (violet for accuracy, emerald for goals). Decorative sparklines without a label are `aria-hidden`.

---

### 33.24 Timer (CBT + Pomodoro)

CBT: `HH:MM:SS`, monospace 14 px, boxed, emerald → rose under 5 min with pulse (pulse removed under reduced motion). Pomodoro: 120 px SVG ring, 3 px stroke, remaining time 24 px mono, mode label above, controls below.

---

### 33.25 Sidebar row / navbar cluster

Sidebar row: 40 px, radius 8, icon 20–22, label 14, badge right, active = tint + 3 px accent rail + `aria-current`. Navbar cluster: every control h-9, radius 8, gap 12 (6 on mobile), identical vertical centring; the row must read as one strip.

---

### 33.26 Voice note player

```
[▶]  ▁▃▅▂▆▃▁▂▅▃▁  0:14   [1×]
```
40 px play disc, 24-bar waveform (played bars accent, rest slate-600), duration mono, speed cycling 1× → 1.5× → 2×. Keyboard: Space toggles.

---

### 33.27 File tile

Icon by extension (PDF/IMG/DOC/ZIP) 32 px, name truncated to 1 line + size below, download icon right. Inside a message: full width of the bubble, max 260 px.

---

### 33.28 Rating stars

Read-only: 5 × 14 px, filled amber, `aria-label="{n} out of 5 stars"` on the wrapper. Interactive: 5 × 28 px buttons with hover preview and `aria-pressed`.

---

## 34. WIREFRAMES

Wireframes are **layout contracts**, not visual comps: keep the regions, proportions and order. `▓` = interactive, `·` = text, `[ ]` = control, `◯` = ring/avatar.

### 34.1 Dashboard — desktop (1440)

```
┌────────────┬───────────────────────────────────────────────────────────────────────────────┐
│ SIDEBAR    │ NAVBAR:  ☰  ⌂ School-Connect   [JEE Main ▾ ·132d] [🔥12-Day]   [ID pill] [AI] [◐] [◯]│
│ 256px      ├───────────────────────────────────────────────────────────────────────────────┤
│            │ ◯ Welcome back, Asha                          [Class 12] [JEE Main ▾]           │
│ Nav Menu   │   Keep learning. Keep growing. Keep winning. 🚀                                │
│ student    │                                                                                │
│ ◯ Asha     │ ┌────────────┬────────────┬────────────┬────────────┐  ← 4 KPI (h≈198)      │
│ SC-STU-…   │ │Syllabus    │Recent Test │Daily Streak│Solved PYQs │                        │
│            │ │ ◯68%  Done │ 76% +8%    │ 🔥12 days  │ 1,284      │                        │
│ CORE NAV   │ └────────────┴────────────┴────────────┴────────────┘                        │
│ ▓Dashboard │ ┌──────────────────────┬───────────────────────┬──────────────────────────┐ │
│ ▓Instit…   │ │ Upcoming Test        │ Daily Goals     3/5   │ Chat with Parent    →    │ │
│ ▓Chat ③    │ │  JEE Main Mock 4     │ ▓ ✅ Revise Thermo 2/3│ ────────────────────────  │ │
│ ▓Syllabus  │ │  Wed 18 Mar · 9:30   │ ▓ ✅ 25 PYQs      25/25│ Chat with Teacher   →    │ │
│ ▓MindMap 5 │ │  [View Details →]    │ ▓ ○ Formula sheet  0/1│                          │ │
│ ▓Revise    │ │        (illustration)│ [Manage goals →]      │                          │ │
│ ▓Study     │ └──────────────────────┴───────────────────────┴──────────────────────────┘ │
│ ▓PYQs      │ ┌──────────┬──────────┬──────────┬───────────────┐                        │
│ ▓Tests     │ │ PYQ      │ Syllabus │ Revision │ Study Heatmap │                        │
│ ▓Library   │ │ Practice │ Progress │ Schedule │ ◀ Mar 2027 ▶  │                        │
│ ▓Store     │ │ [P][C][M]│ ███░░ 68%│ 18 Mar   │ ▪▪▪▫▪▪▫▪ …    │                        │
│ ▓History   │ │ More Subj│ ██░░░ 41%│ 20 Mar   │ No·Low·Med·Hi │                        │
│ ▓Bookmarks │ └──────────┴──────────┴──────────┴───────────────┘                        │
│ TOOLS      │                                                                             │
│ ▓Goals 3   │                                                                             │
│ ▓Analytics │                                                                             │
│ ▓AI Tools  │                                                                             │
│ COMMUNITY  │                                                                             │
│ ▓Friends 2 │                                                                             │
│ ▓Groups    │                                                                             │
│ ▓Forum     │                                                                             │
└────────────┴───────────────────────────────────────────────────────────────────────────────┘
```

### 34.2 Dashboard — mobile (375)

```
┌ 375 ────────────────────────────┐
│ ☰      Dashboard        🔔 ◯    │ navbar h-14
├─────────────────────────────────┤
│ ◯ Welcome back, Asha            │
│   Keep learning… 🚀             │
│ [Class 12] [JEE Main ▾]         │
│ ┌───────────────┬─────────────┐ │
│ │ Syllabus  ◯68%│ Recent Test │ │ KPI 2-up
│ └───────────────┴─────────────┘ │
│ ┌───────────────┬─────────────┐ │
│ │ Streak 🔥12   │ Solved PYQs │ │
│ └───────────────┴─────────────┘ │
│ ┌─────────────────────────────┐ │
│ │ Upcoming Test               │ │
│ │ JEE Main Mock 4             │ │
│ │ Wed 18 Mar · 9:30 · 180 min │ │
│ │ [View Details →]            │ │
│ └─────────────────────────────┘ │
│ ┌─────────────────────────────┐ │
│ │ Daily Goals          3/5    │ │
│ │ ✅ Revise Thermodynamics    │ │
│ │ ✅ 25 PYQs                  │ │
│ │ [Manage goals →]            │ │
│ └─────────────────────────────┘ │
│ ┌── Chat with Parent ────────┐  │
│ └────────────────────────────┘  │
│ ┌── Chat with Teacher ───────┐  │
│ └────────────────────────────┘  │
│ ┌─────────────────────────────┐ │
│ │ PYQ Practice                │ │
│ │ [Physics][Chemistry][Maths] │ │
│ └─────────────────────────────┘ │
│ … syllabus / revision / heatmap │
├─────────────────────────────────┤
│  ⌂      📖      ✦      💬     ▤ │ 5-tab bar, AI raised
│ Home   Study   AI    Chat  Library│
└─────────────────────────────────┘
```

### 34.3 Study — desktop

```
┌ NAVBAR ─────────────────────────────────────────────────────────────┐
├────────┬────────────────────────────────────────────────────────────┤
│SIDEBAR │ Study                       [Class 12] [JEE Main] [Search…]│
│        │ Everything for your class and exam — guides, notes, books…  │
│        │ ┌ Explore ┐   Meri Study       42 items · 6 shelves  [Sort▾]│
│        │ ───────────────────────────────────────────────────────────│
│        │ [All][Books][Guides][Notes][Concept Maps][Formula][Practice]│
│        │ [Subject ▾] [Class ▾]                                      │
│        │ ┌──────┬──────┬──────┬──────┐   ← material shelf tiles      │
│        │ │Books │Guides│Notes │Maps  │                              │
│        │ └──────┴──────┴──────┴──────┘                              │
│        │ ┌────────┬────────┬────────┬────────┐  ← item grid 4-up    │
│        │ │ cover  │ cover  │ cover  │ cover  │                      │
│        │ │ Title  │ Title  │ Title  │ Title  │                      │
│        │ │ P·C12  │ P·C12  │ C·C12  │ M·C12  │                      │
│        │ │9min ▸  │12min ▸ │7min ▸  │15min ▸ │                      │
│        │ └────────┴────────┴────────┴────────┘                      │
│        │ Showing 1–12 of 42                       [‹ 1 2 3 4 ›]     │
└────────┴────────────────────────────────────────────────────────────┘
```

### 34.4 Revise — desktop (rail + content)

```
┌ Revise                     [JEE Main ▾]  [✦ Weak-Topic AI Pack] [Layers][Network][Notes]┐
│ Due today 12 · Cards 340 · Weak topics 5 · Formulas 96                                    │
├──────────────┬───────────────────────────────────────────────────────────────────────────┤
│ Weak Topics 5│  Weak Topics                                       [Subject ▾][Chapter ▾][Due]│
│ Flashcards   │  ┌──────────────────────────────────────────────────────────────────────┐ │
│ Short Notes  │  │ 1  Thermodynamics      Physics   ███░░ 41%  · 18 attempts  [Revise]  │ │
│ Formula Sheet│  ├──────────────────────────────────────────────────────────────────────┤ │
│ Rapid Drill  │  │ 2  Aldehydes & Ketones Chemistry ████░ 52%  · 12 attempts  [Revise]  │ │
│ Mistakes 7   │  └──────────────────────────────────────────────────────────────────────┘ │
└──────────────┴───────────────────────────────────────────────────────────────────────────┘
```

### 34.5 PYQ — home (desktop)

```
│ Previous Year Questions                      [JEE Main ▾]   [My attempts →]        │
│ Real papers, by exam, subject and chapter.                                          │
│ Papers attempted 12 · Questions solved 1,284 · Overall accuracy 61%                 │
│ ┌──────────┬──────────┬──────────┐   ← subject cards                               │
│ │ Physics  │ Chemistry│ Maths    │                                                  │
│ │ 620 Q·18P│ 540 Q·18P│ 610 Q·18P│                                                  │
│ │ ████░ 64%│ ███░░ 58%│ ████░ 62%│                                                  │
│ └──────────┴──────────┴──────────┘                                                  │
│ Papers                                            [Year ▾] [Shift ▾] [Difficulty ▾] │
│ ┌──────────────────────────────────────────────────────────────────────────────┐   │
│ │ JEE Main 2026 · Shift 1   [90 Q · 300 marks]  P 30 C 30 M 30  42/90 · 61%     │   │
│ │                                                   [Attempt]  [Practise]       │   │
│ └──────────────────────────────────────────────────────────────────────────────┘   │
│ Full-length mocks                                                                   │
│ ┌─────────────────────────────┬─────────────────────────────┐                      │
│ │ Mock 1 · 180 min · +4/−1    │ Mock 2 · 180 min · +4/−1    │                      │
│ └─────────────────────────────┴─────────────────────────────┘                      │
```

### 34.6 CBT player — desktop

```
┌ CBT Exam Engine │ JEE Main 2026 Shift 1                       [⏱ 02:41:07]  [Q-Grid][Paper][Submit]┐
│                 │ Exam: JEE Main · Total Marks: 300              Remaining                              │
├────────────────────────────────────────────────────────────────────────────────────────────────────────┤
│ Sections: [Section Physics] [Section Chemistry] [Section Mathematics]                                   │
├───────────────────────────────────────────────────────┬────────────────────────────────────────────────┤
│ Question 7 of 90        [Physics][Hard][+4 / −1]      │ ◉ Answered 12  ◉ Not Answered 3                │
│                                                        │ ◉ Marked 2     ◉ Ans & Marked 1                │
│ A disc of mass m and radius r rotates about …          │ ◉ Not Visited 72                               │
│                                                        │ ─────────────────────────────────────────────  │
│ ┌───┐                                                  │ Choose a Question:                             │
│ │ A │  4 rad/s²                                        │ [1][2][3][4][5]                                │
│ └───┘                                                  │ [6][7][8][9][10]                               │
│ ┌───┐                                                  │ …                                              │
│ │ B │  2 rad/s²                                        │                                                │
│ └───┘                                                  │                                                │
│                                                        │ [        Submit CBT Test        ]               │
│ [Mark for Review & Next] [Clear]  [Prev] [Save & Next] │                                                │
└───────────────────────────────────────────────────────┴────────────────────────────────────────────────┘
```

### 34.7 Chat — desktop

```
┌──────────── Chat ────────────┬───────────────────────────────────────────────────────┐
│ [Search conversations…]      │ ◯ Dr. Meera Rao  · 1-on-1 faculty · Physics           │
│ [All][Teachers][Groups][Clas]│ Online                              [📞] [📹] [⋯]      │
│ ┌──────────────────────────┐ ├───────────────────────────────────────────────────────┤
│ │◯ Dr. Meera  ·2m ③        │ │            ─────── Today ───────                      │
│ │  1-on-1 · Physics        │ │  ◯ Dr. Meera Rao                                      │
│ │  "Try the energy method" │ │  ┌─────────────────────────────────────┐              │
│ ├──────────────────────────┤ │  │ Try the energy method first.        │              │
│ │◯ 12-A Group  ·1h         │ │  └─────────────────────────────────────┘  10:12       │
│ │  Class group · 12A       │ │                          ┌──────────────────────────┐│
│ │  "Asha: sir doubt in Q7" │ │                          │ Energy method? Let me try ││
│ └──────────────────────────┘ │                          └──────────────────────────┘│
│                              │                                           10:13 ✓✓   │
│                              ├───────────────────────────────────────────────────────┤
│                              │ [+] ┌─────────────────────────────────┐ [🎤] [➤]     │
│                              │     │ Message                          │              │
│                              │     └─────────────────────────────────┘              │
└──────────────────────────────┴───────────────────────────────────────────────────────┘
```

### 34.8 Scorecard — desktop

```
│ ◯ 61%      JEE Main 2026 · Shift 1   [Full Mock]  12 Mar 2027 · Attempt 1            │
│ Your score 184 / 300 · Accuracy 72% · 2h 41m                                         │
│            [Re-attempt] [Download PDF] [Share] [Revise weak topics]                   │
├──────────────┬──────────────┬──────────────┬──────────────┐                          │
│ Subjects     │ Time analysis│ Peer options │ AI insight   │                          │
│ P 64 C 58 M 62│ 58s/Q · slow │ hidden (<3)  │ "Chemistry…" │                          │
├──────────────┴──────────────┴──────────────┴──────────────┤                          │
│ [All][Correct][Incorrect][Unattempted]  [Subject ▾] [Bookmarked]                      │
│ ┌───────────────────────────────────────────────────────────────────────────────┐    │
│ │ Q1 [Physics][Kinematics][Easy]   Your answer B ✗   Correct C ✓   [Solution ▾] │    │
│ └───────────────────────────────────────────────────────────────────────────────┘    │
```

### 34.9 Syllabus tracker — desktop

```
│ Syllabus Tracker                    [Class ▾ Class 12] [Exam ▾ JEE Main]              │
│ Track your chapter-wise progress across all subjects                                   │
│ ┌──────────────────────────────┬────────────┬────────────┬────────────┐               │
│ │ ◯ 68%  Overall Progress      │ Physics 72%│ Chemistry  │ Maths 61%  │               │
│ │ 102 of 150 topics            │ ████░      │ ███░░      │ ███░░      │               │
│ │ ↗ Keep going! You're doing…  │            │            │            │               │
│ └──────────────────────────────┴────────────┴────────────┴────────────┘               │
│ [All][Completed][In Progress][Not Started][Needs Revision]  [Subject: Physics ×]      │
│                                                    [View Full Syllabus]                │
│ ┌────────────────────────┬────────┬──────────┬───────────────┬─────────────┬─────┐    │
│ │Chapter / Topic         │Subject │Progress  │Status         │Last Studied │  ▾  │    │
│ ├────────────────────────┼────────┼──────────┼───────────────┼─────────────┼─────┤    │
│ │⚛ Rotational Motion     │Physics │67% ███░  │◷ In Progress  │12 Mar       │  ▾  │    │
│ │  Class 12 · 4/9 topics │        │          │               │             │     │    │
│ └────────────────────────┴────────┴──────────┴───────────────┴─────────────┴─────┘    │
│  ▾ expanded: Chapter status [Not Started][In Progress][Completed][Needs Revision]      │
│     Chapter links: [Study][PYQs][Flashcards][Mind Map][Notes][Ask AI]                 │
│     Micro-topics: ☑ Moment of inertia  ☐ Parallel axis theorem  ☐ …                   │
```

### 34.10 AI Tools — desktop

```
│ ✦ AI Tools                                   [Key: server]  [Quota: 2 of 3 left]      │
│ Study tools that do the boring part — sab ek jagah.                                    │
│ ┌──────┬──────┬──────┬──────┬──────┐   ← 10 tiles, 5-up                                │
│ │Explain│Note  │Summary│Cards │Quiz │                                                  │
│ ├──────┼──────┼──────┼──────┼──────┤                                                  │
│ │Solve │Exam Q│Formula│Mnem. │ELI5 │                                                  │
│ └──────┴──────┴──────┴──────┴──────┘                                                  │
│ ┌────────────────────────────────────────────────────────────────────────────────┐     │
│ │ Topic  [e.g. Kirchhoff's laws…]                                                │     │
│ │ Subject [Physics ▾]  Level [Class 12 ▾]  Language [English ▾]  Count [− 10 +]   │     │
│ │ [                Generate Explain                ]                              │     │
│ └────────────────────────────────────────────────────────────────────────────────┘     │
│ ┌ Result ───────────────────────────────────────── [Copy][Download][Listen][Save]┐     │
│ │ …rich markdown with LaTeX, headings, bullets…                                   │     │
│ └────────────────────────────────────────────────────────────────────────────────┘     │
```

### 34.11 Library / Book Store — desktop

```
LIBRARY                                      BOOK STORE
│ Library                 [NCERT][School][My Shelf]  │  Book Store        [Search books…] ◯
│ Class: [6][7][8][9][10][11][12]                    │  [Subject ▾][Class ▾][Type ▾][Free ▾]
│ ┌────────┬────────┬────────┐                       │  Featured  ◀ [card][card][card][card] ▶
│ │Physics │Chemistry│Biology│                       │  ┌──────┬──────┬──────┬──────┐
│ └────────┴────────┴────────┘                       │  │cover │cover │cover │cover │
│ ┌──────────────────────────────────────────┐       │  │Title │Title │Title │Title │
│ │▤ NCERT Physics 12 Part 1  [Read]         │       │  │₹249  │Free  │Owned │₹399  │
│ └──────────────────────────────────────────┘       │  └──────┴──────┴──────┴──────┘
```

### 34.12 Institutes, Groups, Forum, Notifications (compact)

```
EXPLORE INSTITUTES                    STUDY GROUPS                 FORUM
[All][Coaching][School][Online]       My groups                    [Ask a question…]
[Location ▾] [Search…] [Exam ▾]       ┌───────────────────┐        [Latest][Top][Unanswered]
┌──────────────────────────┐          │ Physics Warriors  │        ┌───────────────────────┐
│ [logo] Name ✓   Featured │          │ ◯◯◯ +4 · 12 members│        │ ◯ Aarav · 2h          │
│ Platform verified        │          │ [Open chat][Manage]│        │ How to solve…         │
│ 📍 Kolkata, WB           │          └───────────────────┘        │ [Physics][JEE Main]   │
│ Courses: JEE, NEET       │          Discover                    │ ▲12 💬4 👁120         │
│ 👥 2,400 Students [Connect]│         [Search…] [Join]            └───────────────────────┘
└──────────────────────────┘
NOTIFICATIONS (popover 360)
┌────────────────────────────────┐
│ Notifications      Mark all read│
│ Today                           │
│ ⏰ Daily study reminder  2h     │
│ 🔥 Streak warning        8h     │
└────────────────────────────────┘
```

### 34.13 Auth & onboarding

```
LOGIN (desktop)                                    ONBOARDING (step 2 of 3)
┌──────────────────────┬───────────────────┐       ┌────────────────────────────────┐
│  illustration panel  │ ◯ School-Connect  │       │  ◯ School-Connect              │
│  peach / apricot     │ Welcome back      │       │  ● ○ ○        Step 2 of 3      │
│  "One workspace…"    │ [G Continue with  │       │  Your study setup              │
│  ✓ CBT mocks         │    Google]        │       │  Class [Class 12 ▾]            │
│  ✓ PYQ bank          │ ──── or ────      │       │  Track: (School only)(Exam)    │
│  ✓ AI revision       │ Email [        ]  │       │  Exams: [JEE Main ✓][NEET][…]  │
│                      │ Pass  [      👁 ] │       │  Attempt year [2027 ▾]         │
│                      │ [   Sign in    ]  │       │  Status [1st attempt ▾]        │
│                      │ New? Create acct  │       │  [Back]        [Continue]      │
└──────────────────────┴───────────────────┘       └────────────────────────────────┘
```

---

## 35. DATA CONTRACTS (what feeds every number)

Design must never invent a value. Each element below names its source and its fallback.

### 35.1 Dashboard

| Element | Source | Formula / rule | Empty |
|---|---|---|---|
| Syllabus % | student's syllabus record | completed micro-topics ÷ published micro-topics × 100, integer | ring shows `—`, caption "No syllabus published yet" |
| `done / total` topics | same | counts of micro-topics | hidden when total = 0 |
| Latest accuracy | own test attempts, this exam | score ÷ maxScore × 100 of the newest **completed** scored attempt | `—` |
| Delta vs last test | two newest scored attempts | latest − previous, one decimal, signed | hidden with < 2 attempts |
| Streak | daily goals (own account) | consecutive local days with ≥ 1 completed goal; today may be pending | `0` → "Start Streak" |
| Week dots | daily goals | done / not done per day for the current Mon–Sun | all empty |
| Solved PYQs | practice events, this exam | distinct question ids answered | `—` + "No practice yet" |
| Upcoming test | tests | status published, visible to this student, `scheduledAt ≥ now`, earliest first | "No test scheduled yet." |
| Daily goals rows | own goals for `localDayKey(today)` | up to 4, `completedCount/targetCount` | "No goals for today" |
| Subject list | exam scope (PCM/PCB/all) or school subjects | — | hidden |
| Syllabus progress rows | per subject | same topic formula per subject | `—` |
| Revision schedule | flashcards | next 3 due, `dueAt` ascending (overdue first) | "Nothing scheduled" |
| Heatmap minutes | study sessions for this account | sum of minutes per local day, last 60 days | level 0 |

### 35.2 Readiness (analytics) — the exact model

- **Coverage %** = distinct questions of this exam answered in the period ÷ total questions in this exam's bank × 100. If the bank is empty: show `—` and "no question bank yet".
- **Accuracy %** = latest verdict per question (a question answered twice counts once, with the newest result) ÷ questions attempted × 100. `null` (→ `—`) until at least one answer exists. **Never** render 0 % for "no data".
- **Submitted tests** = own attempts in the period with a completion timestamp.
- **Seconds / question** = total `timeSpentSeconds` of those attempts ÷ total attempted questions; `—` when the denominator is 0.
- **Weak chapters** = chapters with ≥ 1 attempt sorted by accuracy ascending, max 5, each with `accuracy`, `attempted`, `total`.
- **Next action** = one of three, in this priority: (a) weakest chapter with ≥ 3 attempts → "Revise {chapter} — accuracy {x}% across {n} attempts" → `revise` (or `syllabus` for a school-only student); (b) no recent test → "Take a full-length mock" → `test-series`; (c) nothing attempted → "Practise 10 questions from {subject}" → `pyq`.
- **Period selector:** 7 / 30 / 90 days, labels "Last 7 days" / "Last 30 days" / "Last 90 days". Default 30.
- **No predicted rank, no predicted percentile, no composite "readiness score"** unless a real model exists. If you design a band label (Building / On track / Exam-ready), derive it from the four visible numbers and state the band threshold in a tooltip.

### 35.3 Flashcards & SRS

| Field | Meaning | Default |
|---|---|---|
| `dueAt` | when the card is next due | `null` = never studied |
| `intervalDays` | current scheduling interval | `0` |
| `repetitions` | successful reviews in a row | `0` |
| `ease` | SM-2 ease factor | `2.5`, clamped `1.3 … 3.0` |
| `lapses` | times graded "Again" after being learned | `0` |
| `mastered` | interval ≥ 30 days | `false` |

**Grade → next state (show these as the button hints):**

| Grade | Ease | Interval | Reps | Lapses |
|---|---|---|---|---|
| **Again** | −0.20 | 0 (same day) | 0 | +1 |
| **Hard** | −0.15 | `max(1, round((interval||0.5) × 1.2))` | +1 | — |
| **Good** | unchanged | first: 1 → second: 3 → then `round(interval × ease)` | +1 | — |
| **Easy** | +0.15 | first: 3 → then `round(interval × ease × 1.3)` | +1 | — |

UI hints must show the *computed* next interval ("Again · 10 min", "Good · 3 d"), not a hardcoded string. Grading also logs a 5-minute study block (one per 5-minute window, only when the grade ≠ Again) so the heatmap stays truthful.

**Deck mastery** = mastered cards ÷ total cards × 100. **Due** = cards with `dueAt ≤ now` or `dueAt === null`.

### 35.4 Daily challenges

Three challenges rotate per day from this pool; XP/coins are per account and **only** awarded from measured activity (goals completed, tests submitted, timer minutes, streak days, first study hour, best accuracy), never from self-reported ticks.

| Challenge | Requirement | XP | Coins |
|---|---|---|---|
| Goal Getter ✅ | complete 2 daily goals | 60 | 15 |
| Test Taker 📝 | finish 1 CBT mock | 100 | 25 |
| Deep Focus ⏰ | 50 focus minutes on the Pomodoro timer | 70 | 18 |
| Streak Keeper 🔥 | 2-day streak | 80 | 20 |
| Early Bird 🌅 | study before 9 AM (first session hour) | 50 | 12 |
| Sharpshooter 🎯 | score ≥ 80 % on any test | 120 | 30 |

Widget: title, 3 rows (icon emoji in a 32 px tile, title, "2/2" progress, an XP chip), and a header balance "1,240 XP · 320 coins". Completing a challenge fires exactly one achievement notification.

### 35.5 Test visibility (do not improvise)

A paper is visible to a student when **all** are true:
1. **School:** the paper has no institution (public platform paper) **or** its institution is the student's own.
2. **Status:** `published` (drafts are invisible to students — no greyed-out drafts).
3. **Class:** no class tag, or the class equals the student's class.
4. **Batch:** no batch list (whole class) or the student's batch is listed.
5. **Window:** `closesAt` in the future or absent. `scheduledAt` in the future does **not** hide the paper — it shows with a countdown and a locked Start.

Reasons you may need to explain: draft / other school / other class / other batch / closed. In a student UI, prefer hiding; if a deep link lands on one, show a one-line explanation, not a stack trace.

### 35.6 Store orders

| Status | Student-facing label | Chip | What the student can do |
|---|---|---|---|
| `created` | "Order created" | slate | "Continue payment" |
| `pending` | "Payment pending" | amber | "Complete purchase" / "Cancel" |
| `paid` | "Paid — access granted" | emerald | Read / download |
| `failed` | "Payment failed" | rose | "Try again" + the provider reason |
| `refund_review` | "Payment under review" | amber | Wait; access paused; "Raise an issue" |
| `refunded` | "Refunded" | slate | Access removed; receipt |
| `cancelled` | "Cancelled" | slate | Buy again |

Support: `supportStatus` (`none` / `open` / `resolved`) with the buyer's note and the seller's resolution shown verbatim. Price is stored in **paise** (₹249 = 24900) and formatted for display; never float money in the UI copy.

### 35.7 Chat

| Element | Rule |
|---|---|
| Unread badge | unread messages in that channel; cleared when the thread is open and visible |
| Presence dot | peer's auth id is on the live presence channel — never from seed data |
| Delivery ticks | sending ◷ / sent ✓ / delivered ✓✓ / read ✓✓ (blue) — mirror exactly what the server knows |
| Failed message | exists locally only; rose border + "Not sent · Retry" |
| Burst grouping | same sender, gap ≤ 2 min, no day divider between |
| Typing | real typing events only; disappears after 3 s of silence |
| Call availability | requires a second device + WebRTC; in local/demo mode the buttons are disabled with a reason |

### 35.8 Study sessions / heatmap

A session = `{ userId, day (local), startHour, weekday, minutes, subject, topic, source }`, sources: `timer` (Pomodoro), `revision` (flashcards), `test`, `manual`. Only this account's sessions count. Heatmap level thresholds: 0 / 1–44 / 45–119 / 120+ minutes (dashboard), and a 0–3 level for the 24-week consistency grid (goals + tests).

---

## 36. JOURNEY SCRIPTS (click-by-click, with the feedback the student must see)

Each script names the exact screen, the exact control and the **observable result**. If you build a prototype, these are your flows.

### J1 — First sign-in → first value (target: under 90 s)
1. Landing → **Start free** → Login page (signup mode).
2. Choose **Student** role card (selected by default) → fields appear: name, class, target exam.
3. Pick Class 12 → exam grid appears → tap **JEE Main** (chip turns selected, blue) → **Create account**.
4. Google/Email auth completes → **Onboarding step 1** (name prefilled) → **Continue** (no validation error).
5. **Step 2** shows class (12) + track (**Exam**) + JEE Main selected → **Continue**.
6. **Step 3** review: "Class 12 · JEE Main · 2027 · 1st attempt" + SC-ID preview → **Start learning**.
7. Dashboard: greeting with first name; KPIs show `—` (no fabricated zeros); a 3-item onboarding checklist card sits above the KPIs.
8. Tap **"Pick your exam"** (already done → it disappears from the checklist); tap **"Take your first mock"** → Test Series.

### J2 — Daily study loop
1. Dashboard → **Daily Goals** card → tick "Revise Thermodynamics" → row strikes through, `role="status"` "Goal complete · +10 XP", confetti once, streak dot fills.
2. KPI **Daily Streak** increments if it was the first goal today (optimistic, then confirmed).
3. Tap **Manage goals** → Daily Goals page → **New Goal** → fill description/category/quantity/unit → **Save Goal** → dialog closes, the new row appears at the top, toast "Goal added".
4. Delete a goal → confirm "Delete “Solve 25 practice questions”?" → Cancel keeps it; Delete removes with an **Undo** toast for 5 s.

### J3 — PYQ practice
1. Dashboard → **PYQ Practice** → tap **Physics** → PYQ subject page (handoff passed `subject: 'Physics'`).
2. Chapter list → tap **Rotational Motion** → chapter page with questions.
3. Tap a question → expands in place → choose option B → immediate verdict (rose "Incorrect" + correct option highlighted) → **Reveal solution** → solution panel opens.
4. Footer **Bookmark** → icon fills → toast "Saved to bookmarks · Undo".
5. Back → the chapter row now shows "1 attempted · 0 % accuracy" (real).
6. Dashboard's **Solved PYQs** KPI increased by one (distinct question).

### J4 — Full mock test
1. Test Series → upcoming card → **Start** → confirmation sheet (90 Q · 180 min · +4/−1 · "Leaving this window will be recorded") → **Begin test**.
2. CBT player opens full-screen; the sidebar/nav/bottom bar/AI disappear; the timer starts at 03:00:00.
3. Answer Q1 → **Save & Next** → palette Q1 turns emerald, Q2 becomes current.
4. **Mark for Review & Next** on Q3 → palette Q3 purple.
5. **Clear** on Q4 → toast "Response cleared · Undo".
6. **Q-Grid** on mobile → bottom sheet palette → jump to Q40.
7. Submit → summary modal (Answered 62 / Not answered 28 / …) with "You have 28 unanswered questions." → **Yes, Submit Test Now** → button becomes "Saving results…", both disabled.
8. Success → Scorecard: ring %, score, accuracy, time; solution review; **Revise weak topics** → Revise with the weakest chapter preselected.
9. Failure path: modal stays, rose strip "Couldn't save your test — your answers are safe. Retry." → Retry succeeds.

### J5 — Exam switch (the most important correctness journey)
1. Navbar exam chip → menu lists "Your exams: JEE Main ✓" + "Add another exam: WBJEE".
2. Tap **WBJEE** under Add → it **enrols** (both now listed) and becomes current.
3. Study / Revise / PYQ / Syllabus now show WBJEE scope; each shows a scope chip "Class 12 · WBJEE".
4. If WBJEE has no tagged chapters → "No chapters published for this exam yet" + "Include general material" toggle (off).
5. Toggle **Include general material** → generic chapters appear with a "General" tag; switching exams again resets the toggle to off.

### J6 — Revision with spaced repetition
1. Sidebar **Mind Map & Flashcards** → deck card shows "Due 12 · Mastery 34 %".
2. **Study Deck** → card 1 front → tap/Space to flip → **Good** → hint shows the next interval, progress "2 / 12", a 5-minute study block is logged.
3. Grade **Again** → card returns later in the session; lapse count increases; heatmap unaffected for that grade.
4. Finish → summary "12 cards reviewed · 4 due tomorrow" → **Back to decks** (mastery % updated).
5. **Undo last review** is available for 1 step (undo stack of 20) via the deck menu.

### J7 — Ask AI for a topic
1. Sidebar **AI Tools** → quota line "2 of 3 left" → tile **Explain**.
2. Type "Kirchhoff's laws" → Subject Physics, Level Class 12 → **Generate Explain** → skeleton frame + "Generating… 3s" + Cancel after 8 s.
3. Result renders markdown + LaTeX; toolbar Copy / Download / Listen / Save to notes / "Make flashcards".
4. **Make flashcards** → "Creating 10 cards…" → "Saved to Mind Map & Flashcards" + a link.
5. Quota line becomes "1 of 3 left".
6. Next day's exhausted state: Generate disabled as "Daily limit reached", with "Add your own AI key" and "Upgrade plan"; the copy stays friendly and explains when it resets.

### J8 — Doubt chat with a teacher
1. Chat → tab **Teachers** → "Dr. Meera Rao · 1-on-1 faculty · Physics".
2. Type a doubt → **Send** → own bubble appears instantly with a sending tick → ✓ → ✓✓ when delivered.
3. Reply arrives → new-messages pill only if scrolled up; otherwise it appends with `.chat-pop`.
4. Long-press a message → action sheet → **React 🔥** → reaction pill appears under the bubble.
5. Attach → **Question** → pick a bookmarked question → it renders as a question card in the bubble; tap **Open** → the question modal.
6. Teacher offline → composer still works; the header shows "Last seen 2h ago" (never "Online").

### J9 — Parent link
1. Dashboard → **Chat with Parent** (unlinked) → SC-ID copied → `role="status"` "Your School-Connect ID was copied — send it to your parent so they can link you."
2. Profile → **Requests** shows the incoming request when the parent sends it → **Accept** → the dashboard card becomes a live chat entry; the profile shows "Parent linked · Sunita Verma".
3. Reject path → the card returns to the invite state with "Request declined" as a status line.

### J10 — Buy a book
1. Library → **Book Store** → search → book card → **View details**.
2. Dialog: cover, author, rating, price ₹249, description, seller → **Buy now** → checkout sheet.
3. Pay → processing ("Do not close this window") → success "Your book is on your shelf" → **Open in Library** → My Shelf shows the item with "Purchased 8 Mar".
4. Offline/manual path → order `pending` → shelf chip "Payment pending" + "Complete purchase".
5. Review allowed only after purchase: star rating + optional text → "Rating bhejo".

### J11 — Institute discovery
1. Sidebar **Explore Institutes** → type filter **Coaching** → location **Kolkata** → search "phys".
2. Card → **Connect** → public profile → **Send join request** → dialog with the SC-ID + optional note → submit.
3. Button becomes "Request sent · Pending" and stays that way after a reload.
4. Empty search → "No institutes match your filters" + "Try changing your search or filters."

### J12 — Recovery journeys (must all be designed)
1. **Offline during a test start** → Start is blocked with "You're offline — a test can't be started until you reconnect." (never a half-started timer).
2. **Session expired during submit** → the modal explains, keeps the answers locally, and offers Retry after re-auth.
3. **Deep link to another role's screen** → redirect to Dashboard with one quiet notice "That screen isn't available for your account."
4. **Quota exhausted mid-AI** → the result stays, the Generate button switches to the limit state, and the copy says when it resets.
5. **Deleted/blocked content** (a book removed from the store, a test withdrawn) → the item shows "No longer available" in history rather than a broken card.

---

## 37. VALIDATION & MESSAGE CATALOGUE

### 37.1 Field rules

| Field | Rule | Message |
|---|---|---|
| Name (auth) | non-empty, ≤ 60 chars | "Please enter your name." |
| Email | `x@y.z`, 2+ char TLD | "Please enter a valid email address." |
| Password | ≥ 8 chars | "Password must be at least 8 characters." |
| Class | required, one of the class list | "Choose your class." |
| Target exam | optional; if the track is "Exam", at least one | "Pick at least one exam, or choose School only." |
| Attempt year | integer, current … current+3 | "Choose a valid attempt year." |
| Goal description | 1–140 chars | "Write your goal (up to 140 characters)." |
| Goal quantity | integer 1–10000 | "Target must be between 1 and 10,000." |
| Goal unit | 1–24 chars | "Add a unit (e.g. questions)." |
| Auto target (questions) | integer 1–1000 | "Enter 1–1000 questions." |
| Auto target (tests) | integer 1–20 | "Enter 1–20 tests." |
| Classmate/friend ID | `SC-STU-XXXX`, uppercase, exists | "We couldn't find a student with that ID." |
| Group name | 3–40 chars | "Group name must be 3–40 characters." |
| Group max members | 2–30 | "Groups hold 2–30 members." |
| Group description | ≤ 200 chars | "Keep the description under 200 characters." |
| Forum title | 5–120 chars | "Give your post a title (5–120 characters)." |
| Forum body | ≥ 20 chars | "Add a little more detail (at least 20 characters)." |
| Review text | ≤ 500 chars, optional | — |
| Star rating | 1–5 required to submit | "Choose a star rating first." |
| Institution contact email (profile) | valid email | "Please enter a valid contact email (e.g. office@institution.in)." |
| Institution phone | `+` optional, 10–15 digits | "Please enter a valid contact phone number (10-15 digits), or leave it empty." |
| Established year | 1800 … current year | "Established year must be between 1800 and {year}." |
| AI topic | 1–200 chars | "Type a topic first." |
| Chat message | 1–2000 chars | counter appears past 800 |
| Search | any, trimmed, ≥ 2 chars to filter | — |
| BYOK key | provider-shaped, non-empty | "That key doesn't look valid. Check and try again." |

### 37.2 System messages (verbatim tone)

| Situation | Copy | Role |
|---|---|---|
| Saved | "{Thing} saved." | status |
| Copied | "Your School-Connect ID was copied." | status |
| Copy blocked | "Copy this ID and send it to your parent: {ID}" | status |
| Goal complete | "Goal complete · +{n} XP" | status |
| All goals done | "All targets done — nice work." | status |
| Test saved | "Test submitted — opening your scorecard…" | status |
| Test save failed | "Couldn't save your test — your answers are safe. Retry." | alert |
| AI unavailable | "AI tools are temporarily unavailable, so Generate will not return an answer right now." | alert |
| AI timeout | "That took too long. Try a shorter topic, or retry." | alert |
| AI quota | "Aaj ke AI Study Tools ka quota poora ho gaya. Apni free AI key add karein, ya kal dobara try karein." | alert (friendly) |
| Export failed | "Could not export the report. Please try again." | alert |
| Chat open failed | "Could not open that chat. Try again." | status |
| No parent linked | "No parent linked yet — your ID is copied." | status |
| Offline | "You're offline. Changes will sync when you reconnect." | alert |
| Realtime degraded | "Messages are refreshing slowly — tap to retry." | status |
| Call unavailable | "Calls need two devices and aren't available in this preview." | title/status |
| Group calling | "Class group me abhi group calling enabled nahi hai. Voice/video call ke liye 1-on-1 teacher, parent ya peer chat kholien." | alert |
| No permission | "That screen isn't available for your account." | status |
| Directory down | "Directory is currently unavailable" + reason | alert |
| Rate limited | "Too many attempts. Try again in {n} seconds." | alert |
| Validation | field-level, under the field, never a toast | inline |
| Destructive confirm | "Delete “{name}”? This can't be undone." | dialog |

**Rules:** one sentence for the cause, one for the fix. No exclamation marks. No emoji in errors (emoji allowed only in celebration copy like "Keep winning. 🚀"). No raw HTTP codes, no provider names, no stack traces.

---

## 38. MOTION & INTERACTION MICRO-SPEC

| Interaction | Element | Animation | Duration / curve |
|---|---|---|---|
| View mount | whole content | opacity 0→1, y 6→0 | 200 ms ease-out |
| Card grid mount | children | stagger 40 ms, each 220 ms | spring 300/26 |
| Card hover | card | y −2 px, border +1 step, shadow md | 120 ms ease-out |
| Button press | button | scale 1→0.97→1 | spring 400/22 |
| Modal open | dialog | opacity + scale 0.96→1 | 180 ms spring 260/24 |
| Modal close | dialog | reverse | 140 ms ease-in |
| Bottom sheet | sheet | translateY 24 px→0 | 240 ms spring 260/24 |
| Drawer (sidebar) | rail | translateX −100%→0 | 300 ms ease-in-out |
| AI panel | panel | from right 12 px + opacity | 200 ms |
| Toast | strip | slideLeft 12 px + fade | 200 ms |
| Chat bubble new | bubble | scale 0.9→1 overshoot | 160 ms |
| New messages pill | pill | fade + y 8→0 | 180 ms |
| Tab underline | indicator | slide to the new tab (shared layout) | 220 ms spring |
| Progress bar | fill | width transition on data change | 400 ms ease-out |
| Ring | conic sweep | one-time 600 ms on first mount only | ease-out |
| Number | stat | count-up 600 ms (skipped if reduced motion) | ease-out |
| Heatmap cell | cell | background 120 ms on data change | linear |
| Theme toggle | sun/moon | rotate ±90°, scale 0.4→1, cross-fade | spring 400/22 |
| Accordion | panel | height auto + opacity | 200 ms ease-out |
| Confetti | 24 particles | 600 ms, once | ease-out |
| CBT timer | digits | 1 s tick, no easing | linear |
| Timer warning | timer box | pulse 1.2 s infinite under 5 min | ease-in-out |

**Scroll behaviours:** sticky navbar (always), sticky table header inside its container, sticky composer, "jump to latest" appears past 200 px from the bottom, infinite lists load 200 px before the end, and the page never scrolls horizontally (only designated containers do).

**Reduced motion:** all of the above become 0 ms opacity swaps; confetti, count-up, pulsing and the ring sweep are removed entirely. Never gate information behind an animation.

---

## 39. SAMPLE PERSONA & MOCK DATA (fill your frames with this)

Use **exactly** this data so every reviewer sees the same screens. Names, numbers and content are realistic and internally consistent.

### 39.1 The student

| Field | Value |
|---|---|
| Name | Asha Verma |
| SC-ID | `SC-STU-4821` |
| Class | Class 12 |
| Attempt | 2027 · 1st attempt |
| Exams | JEE Main (current), WBJEE |
| School | South Point High School, Kolkata (Class 12 · Section A) |
| Avatar | initials "AV" on a cyan-tinted circle |
| Parent | Sunita Verma (linked) |
| Teacher | Dr. Meera Rao (Physics) |
| Theme | dark (default) |

### 39.2 Dashboard numbers
Syllabus 68 % (102 / 150 topics) · Latest accuracy 76 % (+8 % vs last test) · Streak 12 days · Solved PYQs 1,284 · Upcoming test "JEE Main Full Mock 04" Wed 18 Mar 2027, 9:30 am, 180 min · Daily goals 3/5:
1. Revise Thermodynamics — 2/3 chapters (Revision)
2. Solve 25 PYQs — 25/25 (PYQs) ✅
3. Formula sheet · Ray Optics — 0/1 (Formula Practice)
4. Read NCERT Ch. 6 — 1/1 ✅ (NCERT Reading)
5. Attempt one mock — 0/1 (Mock Test)
Subjects: Physics 74 % · Chemistry 61 % · Mathematics 68 % · (Biology absent for JEE)
Revision schedule: 18 Mar "Second law of thermodynamics" (due) · 20 Mar "Aldehydes & Ketones" · 22 Mar "Rotational motion"
Heatmap: 60 days, mostly level 2–3 with two gaps.

### 39.3 PYQ numbers
Papers attempted 12 · Questions solved 1,284 · Overall accuracy 61 % · Physics 620 Q / 18 papers / 64 % · Chemistry 540 / 18 / 58 % · Mathematics 610 / 18 / 62 %.
Papers: "JEE Main 2026 · Shift 1" 90 Q · 300 marks · 42/90 · 61 %; "JEE Main 2025 · Shift 2" 90 Q · 300 · 90/90 · 68 %; "WBJEE 2025" 155 Q · 200 · 0/155.

### 39.4 Tests
Completed: "JEE Main Full Mock 03" 184/300 · 72 % · 12 Mar; "Chapter Test · Rotational Motion" 32/40 · 80 % · 8 Mar; "Practice · Thermodynamics" 14/30 · 47 % · 5 Mar.
Upcoming: "JEE Main Full Mock 04" (as above); "Chemistry Part Test 2" Tue 24 Mar, 90 min.
Sample scorecard to design with: 184/300, 61 %, 2h 41m, subject breakdown Physics 64/100, Chemistry 58/100, Mathematics 62/100, 28 unattempted.

### 39.5 Flashcard decks
"Thermodynamics — core" 42 cards, Due 7, Mastery 38 % · "Organic reactions" 65 cards, Due 12, Mastery 22 % · "Rotational motion" 28 cards, Due 0, Mastery 71 % · "Formula recall" 90 cards, Due 5, Mastery 54 %.
Card sample: front "State the second law of thermodynamics." · back "Entropy of an isolated system never decreases; ΔS_total ≥ 0." · tags Physics, Thermodynamics · reviews 3 · ease 2.35 · interval 6 d.

### 39.6 Daily goals page numbers
Today 3 of 5 (60 %) · Auto targets: Questions 25/25, Tests 1/2 · Streak 12 days, best 21 · Consistency heatmap: 24 weeks, 5 gaps.

### 39.7 Analytics numbers
Coverage 34 % (of 1,770 questions in the JEE Main bank) · Latest-answer accuracy 61 % · Submitted tests 12 · 58 s per attempted question · Weak chapters: Thermodynamics 41 % (18), Aldehydes & Ketones 52 % (12), Rotational Motion 57 % (9), Ray Optics 59 % (7), Electrostatics 61 % (11).
Next action: "Revise Thermodynamics — accuracy 41 % across 18 attempts" → **[Open weak-topic pack]**.

### 39.8 Syllabus rows
| Chapter | Subject | Topics | Progress | Status | Last studied |
|---|---|---|---|---|---|
| Rotational Motion | Physics | 4/9 | 44 % | In Progress | 12 Mar |
| Thermodynamics | Physics | 6/8 | 75 % | Needs Revision | 10 Mar |
| Ray Optics | Physics | 9/9 | 100 % | Completed | 6 Mar |
| Aldehydes & Ketones | Chemistry | 3/7 | 43 % | In Progress | 11 Mar |
| Electrostatics | Physics | 2/10 | 20 % | Not Started | — |

### 39.9 Library / Store
NCERT: Physics 12 Part 1 (14 chapters), Physics 12 Part 2 (9), Chemistry 12 Part 1 (9), Mathematics 12 Part 1 (7). School shelf: "Rotational Motion worksheet" (Notes, Ms. Rao, 3 days ago), "Unit test 2 paper" (Paper).
Store featured: "Concepts of Physics Vol 1" ₹249 (owned: no), "Organic Chemistry Notes" Free, "JEE Main 10-Year PYQ Book" ₹399, "Formula Handbook" ₹99.
My shelf: "Concepts of Physics Vol 1" — Purchased 8 Mar · "Organic Chemistry Notes" — Free.

### 39.10 AI tools
Quota "2 of 3 left" · last used "Explain · Kirchhoff's laws · Physics · Class 12" 2 h ago · history: 6 entries.

### 39.11 Chat
Channels:
1. Dr. Meera Rao · 1-on-1 faculty · Physics · "Try the energy method first." · 2 m · unread 3 · online
2. 12-A Group · Class group · 12A · "Asha: sir doubt in Q7" · 1 h · unread 12
3. Aarav Mehta · Classmate · "Sending the notes now" · Yesterday
4. Sunita Verma · Family link · "Did you eat? 🙂" · Yesterday
5. Physics Warriors · Study group · 12 members · "Session at 7?" · 2 d
Thread sample (Meera Rao): her 10:12 "Try the energy method first."; own 10:13 "Energy method? Let me try" ✓✓; her 10:15 voice note 0:22; own 10:16 image of a notebook.

### 39.12 Friends / groups / forum
Friends: Aarav Mehta (Class 12 · JEE Main, online), Ishita Roy (Class 12 · NEET UG), Kabir Das (Class 11 · JEE Main) · 2 incoming requests.
Groups: "Physics Warriors" 12 members (owner Aarav), "Night Owls — Maths" 8 members · next sessions "Tomorrow 7 PM" / "Tonight 10 PM".
Forum: "How do you decide when to use energy vs torque?" — Aarav, 2 h, Physics/JEE Main, ▲12 💬4 👁120 · "Best source for Organic reactions?" — Ishita, 6 h, Chemistry/NEET, ▲8 💬11.

### 39.13 Institutes
1. "Aakash Institute — Salt Lake" · Coaching · Kolkata, West Bengal · verified · featured · Courses: JEE Main, NEET UG · 2,400 students · ★ (no rating shown; "Platform verified")
2. "Pathfinder Academy" · Coaching · Kolkata · self-listed · Courses: WBJEE · 640 students
3. "Delhi Public School — Ruby Park" · School · Kolkata · verified · 1,800 students
4. "Vidyarthi Online" · Online · Bengaluru · Courses: CUET UG, Boards · 5,200 students

### 39.14 Notifications
Today: "Daily study reminder — 8 PM, while the app is open" (2 h) · "Streak warning — complete a goal before midnight" (8 h) · "JEE Main Full Mock 04 is scheduled for Wed 18 Mar" (1 d).
Earlier: "Achievement unlocked: Test Taker (+100 XP)" · "Dr. Meera Rao replied to your doubt".

---

---

## 40. RESPONSIVE MATRIX (what changes at each breakpoint)

Breakpoints: **320** (min phone) · **375** (reference phone) · **768** (tablet portrait) · **1024** (laptop, sidebar becomes permanent) · **1440** (reference desktop).

| Screen | 320–430 | 768 | 1024 | 1440 |
|---|---|---|---|---|
| Shell | Drawer sidebar, 5-tab bottom bar, centred title in navbar | Same, bar still visible | Permanent 256 px rail, no bottom bar | Rail + full navbar cluster (ID pill, streak, theme, role) |
| Dashboard | 1 col; KPIs 1-up (2-up ≥ 640); heatmap 12 cols smaller cells; chat pair stacked | 2 cols for KPIs and rows 2/3 | Console grid 4-up KPIs | Full 4/4/4 grid with `min-[87.5625rem]` type step |
| Study | 1 col, shelf chips scroll horizontally, search full width | 2 cols | 3 cols + sticky filter bar | 4 cols |
| Revise | Horizontal tab pills; deck card full width; grade buttons 2 × 2 | Tabs scroll; 2-col stat strip | Left rail tabs 220 px + content | Rail + wider cards |
| PYQ | Subject cards 2-up; paper rows stack (title, then meta, then buttons) | 3-up subjects | 4-up + filters row | Full table-like rows |
| Test Series | Cards 1-up; feed switch becomes a segmented control | 2-up | 3-up | 3-up + search |
| CBT player | Question column only; palette = bottom sheet via Q-Grid; submit in header | Same | Two columns (question + 280 px palette) | Same, wider question column |
| Scorecard | Ring centred above meta; action chips wrap; review rows stack | Ring + meta side by side | Insight cards 4-up | 4-up + wider review |
| History | Cards; trend chart full width with 200 px height | 2-up summary | Table rows + side trend | Same |
| Bookmarks | 1 col; topic tiles 2-up; pagination compact | 2 cols | 3 cols | 3 cols |
| Daily Goals | Overview 1-up; goals list; heatmap scrolls horizontally | Overview 2 × 2 | Overview 4-up + 2-col middle | 4-up + heatmap full width |
| Analytics | Charts stacked, range selector sticky | 2 charts per row | 2 per row | 2 per row, wider |
| Syllabus | Stacked cards; status/date lines wrap; expanded panel stacks | Table with horizontal scroll | Full table + summary cards | Full table |
| Mind Map & Flashcards | 1 col; map viewer full-screen with floating controls | 2 cols | 3 cols | 4 cols |
| Library | 3 tabs scroll; book rows stack (cover left, meta right, Read full width) | 2 rows per row | Grid 3-up | Grid 4-up + PDF reader frame |
| Book Store | Grid 2-up; filters in a sheet | 3-up | 4-up | 4-up + featured strip 4 visible |
| AI Tools | Tiles 2-up; form stacked; result full width | 3-up tiles | 5-up tiles + 2-col form | 5-up + result beside form (optional) |
| Chat | List full screen → thread full screen; composer sticky above the bar; action sheet | Two panes could fit but keep the list→thread pattern below 1024 | List 320 + thread | Same, thread wider |
| Friends/Groups/Forum | 1 col; forum rail hidden; composer full-screen sheet | 2 cols for groups | Forum main + right rail | Same |
| Institutes | 1 col; filters wrap; map button disabled | 2 cols | 3 cols | 3 cols + wider cards |
| Profile modal | Full-screen sheet; sections stacked | Centred 520 px dialog | 680 px 2-pane (nav + content) | 680 px |
| Legal | Single column, 16 px padding, TOC hidden | Single column | Column + sticky TOC | Column + TOC |

**Rules:** never hide a *function* on mobile — relocate it (filter sheet, `⋯` menu, bottom sheet). Never horizontally scroll the page; only lists, chip rows, tables and heatmaps scroll inside their own containers. Type never drops below 12 px; inputs never below 16 px on touch.

---

## 41. KEYBOARD, FOCUS & ARIA MAP

### 41.1 Global
| Key | Action |
|---|---|
| `Tab` / `Shift+Tab` | move focus (visible ring always) |
| `Enter` / `Space` | activate the focused control |
| `Esc` | close the topmost overlay (dialog → sheet → drawer → popover), never navigate |
| `⌘K` / `Ctrl+K` | focus the current screen's search field (where one exists) |
| `?` | open the shortcuts dialog (chat, flashcards, CBT) |

### 41.2 Screen-specific
| Screen | Keys |
|---|---|
| Sidebar | `↑`/`↓` move between rows, `Enter` opens, `Esc` closes on mobile |
| Exam switcher | `Enter` opens, `↑`/`↓` moves, `Enter` selects, `Esc` closes |
| CBT player | `1–4` or `A–D` select an option, `←`/`→` previous/next question, `M` mark for review, `S` save & next, `C` clear, `G` toggle palette |
| Flashcard deck | `Space` flip, `1` Again · `2` Hard · `3` Good · `4` Easy, `←`/`→` skip |
| Chat | `Enter` send, `Shift+Enter` newline, `↑` edit last own message (when the composer is empty), `Esc` closes the action sheet |
| AI Tools | `⌘Enter` generate, `Esc` cancels a running generation |
| Tables | header buttons toggle sort; rows are reachable by Tab; expansion via `Enter` on the chevron |

### 41.3 ARIA label table (exact strings that must exist)

| Control | `aria-label` |
|---|---|
| Sidebar toggle | "Toggle Side Navigation Bar" (`aria-expanded`, `aria-controls="core-navigation-sidebar"`) |
| Sidebar close | "Close sidebar" |
| Mobile drawer backdrop | "Close navigation" |
| Profile (sidebar) | "Edit profile for {name} (sidebar)" |
| Notifications | "Notifications" + unread count in the accessible name |
| Theme toggle | "Switch to light mode" / "Switch to dark mode" |
| Connect AI | "Connect AI tutor" (`aria-pressed`) |
| AI FAB (mobile) | "Open Connect AI Mentor" |
| Chat send | "Send message" |
| Voice note | "Record voice note" |
| Attach | "Attach image, video, file, formula or question" |
| New messages pill | "New messages — jump to latest" |
| Add classmate | "Add Classmate" (dialog title "Start chat with classmate") |
| Goal toggle | "Mark complete: {title}" / "Mark incomplete: {title}" |
| Delete goal | "Delete goal {title}" |
| Heatmap cell | "{YYYY-MM-DD}: {n} study minutes" |
| Month nav | "Previous month" / "Next month" |
| Palette button | "Question {n} — {status}" |
| Call controls | "Mute" / "Unmute", "Turn camera on/off", "End call", "Accept call", "Decline call" |
| Bookmark card | "View question: {stem}", "Remove bookmark: {stem}" |
| Pagination | "Previous page", "Next page", "Page {n}" |
| Filter chips | "{Label} filter" (`aria-pressed`) |
| Ring/graph | "{n}% complete" / "Recent test accuracy trend" / "{deck} mastery" |

### 41.4 Focus order rules
1. Skip link ("Skip to content") is the first tabbable element on every screen.
2. Order: navbar → sidebar → page header actions → main content (top-to-bottom, left-to-right) → footer.
3. Opening an overlay moves focus inside; closing returns it to the trigger.
4. A route change moves focus to the `<h1>` (tabindex −1) and announces the view name.
5. Nothing focusable may be visually hidden (except skip links / `sr-only` labels).

### 41.5 Screen-reader summary sentences
- Dashboard: "{percent}% syllabus complete; latest test accuracy {x}%; {n}-day streak; {n} questions practised. {n} daily goals, {n} completed."
- Heatmap container: "Daily study activity for the last 60 days, through {date}."
- CBT: when the timer passes 10, 5 and 1 minute, announce "10 minutes remaining" via `aria-live="polite"`.

---

## 42. PER-SCREEN QA CHECKLIST

For every screen, tick all ten. This is the acceptance test for your design.

| # | Check | Pass condition |
|---|---|---|
| 1 | **One H1** | exactly one `<h1>`, matching the nav label |
| 2 | **Entry & exit** | every entry point in §6 reaches it; a back path exists (browser Back or an in-screen back link) |
| 3 | **Empty** | a specific empty state exists and offers the next action |
| 4 | **Loading** | a skeleton mirrors the real layout; no spinner-only page |
| 5 | **Error** | a recoverable inline error with Retry; the rest of the screen still renders |
| 6 | **Truth** | no fabricated number, rank, percentile, rating or "live" claim; `—` wherever data is missing |
| 7 | **Touch** | all controls ≥ 44 px on mobile; nothing hover-only |
| 8 | **Themes** | dark and light both pass contrast; nothing turns invisible; images/tints remap |
| 9 | **Responsive** | 320 px and 1440 px both work; no page-level horizontal scroll |
| 10 | **Role** | nothing from another role appears, not even a disabled teaser |

**Screen-specific extras**
- **Dashboard:** heatmap legend present; every KPI has a `—` path; the greeting handles a missing name.
- **Study/Revise/PYQ/Syllabus:** the exam scope is visible at the top; an exam switch visibly resets filters.
- **CBT:** no app chrome; timer survives a tab switch; submit is double-fire safe; Escape never exits the test.
- **Scorecard:** no rank tile without a real rank; the multi-attempt chooser appears instead of guessing.
- **Chat:** delivery states are truthful; failed messages are labelled; the composer respects the safe area.
- **AI Tools:** the quota state and the BYOK path are both designed; the tool list is exactly ten.
- **Store:** every order status has a student-facing label and an action.
- **Institutes:** verified vs self-listed is stated honestly; Follow is disabled with a reason.
- **Profile:** destructive account actions use a two-step confirm that names exactly what is deleted.

---

## 43. DESIGN TOKENS (machine-readable)

Use this JSON as the single source of truth for colours, radii, type, spacing, breakpoints and motion. Do not add tokens the brief does not define.

```json
{
  "color": {
    "brand": { "logoFrom": "#06b6d4", "logoVia": "#2563eb", "logoTo": "#4f46e5" },
    "accent": { "primary": "#3b82f6", "primaryLight": "#2563eb", "hover": "#3b82f6", "pressed": "#1d4ed8" },
    "role": { "student": "#22d3ee", "parent": "#34d399", "teacher": "#c084fc", "institutionAdmin": "#fbbf24" },
    "surface": {
      "dark": { "canvas": "#020617", "surface": "#0f172a", "elevated": "#172135", "muted": "#1e293b", "stronger": "#293850", "border": "#334155" },
      "light": { "canvas": "#dce4ee", "surface": "#ffffff", "elevated": "#f4f7fa", "muted": "#e4ebf3", "stronger": "#d2dce8", "border": "#b4c3d5" }
    },
    "text": {
      "dark": { "primary": "#f8fafc", "secondary": "#cbd5e1", "muted": "#94a3b8", "inverse": "#020617" },
      "light": { "primary": "#0f172a", "secondary": "#1e293b", "muted": "#47566b", "inverse": "#020617" }
    },
    "border": {
      "dark": { "subtle": "rgb(148 163 184 / 0.08)", "divider": "rgb(148 163 184 / 0.14)", "control": "rgb(148 163 184 / 0.22)" },
      "light": { "subtle": "rgb(71 85 105 / 0.07)", "divider": "rgb(71 85 105 / 0.13)", "control": "rgb(71 85 105 / 0.22)" }
    },
    "status": {
      "success": { "dark": "#34d399", "light": "#047857", "tint": "rgba(16,185,129,0.20)" },
      "warning": { "dark": "#fbbf24", "light": "#b45309", "tint": "rgba(245,158,11,0.20)" },
      "danger":  { "dark": "#fb7185", "light": "#be123c", "tint": "rgba(244,63,94,0.20)" },
      "info":    { "dark": "#60a5fa", "light": "#1d4ed8", "tint": "rgba(59,130,246,0.15)" }
    },
    "subject": {
      "physics":    { "darkText": "#7dd3fc", "lightText": "#0369a1", "tint": "rgba(14,165,233,0.18)" },
      "chemistry":  { "darkText": "#6ee7b7", "lightText": "#047857", "tint": "rgba(16,185,129,0.18)" },
      "mathematics":{ "darkText": "#c4b5fd", "lightText": "#6d28d9", "tint": "rgba(139,92,246,0.18)" },
      "biology":    { "darkText": "#fda4af", "lightText": "#be123c", "tint": "rgba(244,63,94,0.18)" },
      "cs":         { "darkText": "#67e8f9", "lightText": "#0e7490", "tint": "rgba(6,182,212,0.18)" },
      "english":    { "darkText": "#fcd34d", "lightText": "#b45309", "tint": "rgba(245,158,11,0.18)" },
      "reasoning":  { "darkText": "#a5b4fc", "lightText": "#4338ca", "tint": "rgba(99,102,241,0.18)" },
      "aptitude":   { "darkText": "#fdba74", "lightText": "#c2410c", "tint": "rgba(249,115,22,0.18)" },
      "science":    { "darkText": "#5eead4", "lightText": "#0f766e", "tint": "rgba(20,184,166,0.18)" }
    },
    "dashboardConsole": {
      "cardGradient": "linear-gradient(126.87deg, #081426 0%, #020F20 71.43%)",
      "cardBorder": "#253349", "heading": "#f6f5fa", "body": "#cbd5e1", "bodyAlt": "#d6d8e8",
      "muted": "#bbc1d7", "cyan": "#38BDF8", "actionBlue": "#2563EB", "deepBlue": "#00326B",
      "well": "#030C1B", "chipFill": "#081426", "success": "#34D399", "successFill": "#064E3B",
      "violet": "#a855f7", "violetFill": "#2e1065", "violetHighlight": "#c084fc", "trend": "#7C3AED",
      "streakFill": "#b45309", "streakStroke": "#fb923c", "emptyCell": "#1E293B",
      "emptyCellLight": "#dfe7f2"
    },
    "chat": { "ownBubble": "#4f46e5", "incomingBubble": "#1e293b", "wallpaperDot": "rgba(148,163,184,0.10)", "wallpaperWash": "rgba(15,23,42,0.6)" }
  },
  "radius": { "xs": 4, "control": 8, "tile": 12, "card": 16, "pill": 9999, "dashboardCard": 15 },
  "space": [0, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 24, 28, 32, 40, 48, 64],
  "type": {
    "family": { "ui": "Inter, system-ui, sans-serif", "reading": "Roboto, Inter, sans-serif", "mono": "ui-monospace, SFMono-Regular, Menlo, monospace" },
    "scaleRem": { "xs": [0.75, 0.8125], "sm": [0.875, 0.9375], "base": [1, 1.0625], "lg": [1.125, 1.25], "xl": [1.25, 1.5], "2xl": [1.5, 1.875], "3xl": [1.875, 2.375] },
    "weight": { "body": 400, "title": 500, "label": 600, "emphasis": 700, "wordmark": 900 },
    "lineHeight": { "number": 1.2, "heading": 1.3, "body": 1.55, "dense": 1.25 }
  },
  "breakpoint": { "min": 320, "wordmark": 390, "sm": 640, "md": 768, "lg": 1024, "console": 1200, "xl": 1280, "dense": 1400 },
  "size": { "sidebar": 256, "drawerVw": 60, "drawerMax": 280, "drawerMin": 220, "navbar": [56, 64], "bottomBar": 60, "fab": 48, "touch": 44, "chatList": 320, "aiPanel": 400 },
  "motion": {
    "pageFade": { "duration": 200, "easing": "ease-out" },
    "stagger": { "step": 40, "duration": 220 },
    "buttonSpring": { "stiffness": 400, "damping": 22 },
    "cardSpring": { "stiffness": 260, "damping": 24 },
    "modal": { "duration": 180 },
    "sheet": { "duration": 240 },
    "drawer": { "duration": 300 },
    "toast": { "duration": 200 },
    "bubble": { "duration": 160 },
    "progress": { "duration": 400 },
    "countUp": { "duration": 600 }
  },
  "zIndex": { "content": 0, "sticky": 20, "drawerBackdrop": 30, "sidebar": 40, "navbar": 40, "bottomBar": 40, "modal": 50, "toast": 60, "cbt": 50 }
}
```

---

## 44. FIGMA / HAND-OFF STRUCTURE

If you deliver in Figma (or any file-based tool), use this structure so the build team can map it 1:1 to code.

### 44.1 Pages
1. **00 · Cover** — product name, version, date, scope ("Student portal v1"), links to the token page and the prototype.
2. **01 · Foundations** — colour ramps (dark + light), the five radii, type scale (with the two ends of each clamp), spacing ruler, elevation, icon set, illustration samples.
3. **02 · Components** — every component from §33 as a variant set: Button (5 × 3 × 6 states), Chip (7 kinds), Badge, Card, StatTile, Progress/Ring, Table, Tabs, Modal, Sheet, Toast, Skeleton, EmptyState, Avatar, Form controls, Pagination, Composer, Bubble, QuestionCard, ScorecardHeader, Heatmap, Sparkline, Timer, SidebarRow, NavbarCluster, VoiceNote, FileTile, Rating.
4. **03 · Shell** — navbar (desktop/tablet/mobile), sidebar (expanded/drawer/collapsed), bottom bar (with/without AI), profile modal, notifications, AI panel.
5. **04 · Onboarding & auth** — landing, login, signup, 3 wizard steps, each in dark + light.
6. **05 · Student screens** — one frame per screen per breakpoint (1440 / 1024 / 768 / 375).
7. **06 · States** — for each major screen: loading, empty, error, permission-denied, and the state-matrix variants (§28).
8. **07 · Flows** — the 12 journey scripts (§36) as prototype connections.
9. **08 · Motion** — Lottie/After Effects or annotated frames for the 6 key motions.
10. **09 · Hand-off** — redlines (dashboard grid, chat layout, CBT layout), and a token → CSS-variable mapping table.

### 44.2 Frame naming
`{screen} / {breakpoint} / {theme} / {state}`
Examples: `Dashboard / 1440 / dark / default` · `Dashboard / 375 / light / empty` · `CBT Player / 1440 / dark / palette-open` · `Chat / 375 / light / action-sheet`.

### 44.3 Component naming
`SC/{Category}/{Name}/{Variant}/{Size}/{State}` → `SC/Button/Primary/MD/Default`, `SC/Chip/Subject/Physics/Selected`, `SC/StatTile/KPI/Streak/Empty`.

### 44.4 Redlines to include
1. Dashboard grid columns (4 / 3 / 4) with gutters 15 and rhythm 19.
2. Sidebar width 256, drawer 60 vw / max 280 / min 220, row height 40.
3. Navbar cluster heights (all 36) and gaps (12 / 6).
4. Chat: list 320, bubble max-width 72 %, composer 56, safe-area inset.
5. CBT: header 56, section bar 40, palette 280, palette cell 32 (44 hit).
6. Card paddings (16 / 20 / 24) and the radius per element.
7. Every touch target ≥ 44.

### 44.5 What "done" looks like
A reviewer can open `05 · Student screens` and, for **any** screen, answer: *what is this, where did I come from, what can I do, what happens when data is missing, what happens on a phone, and what happens in light mode* — without asking a question. If they can't, the frame is not done.

### 44.6 If you deliver code instead of frames
- Match the token JSON in §43 exactly (CSS custom properties + Tailwind theme keys).
- One component file per component sheet in §33, with a `states` story/demo route.
- Every screen must render at `?view=<key>` (the app's routing contract) and survive a hard refresh.
- Ship the a11y attributes from §41.3 verbatim.

## 45. REUSING THIS BRIEF FOR THE OTHER FOUR ROLES (later)

When this brief is extended, keep §1–§4.12 (product, hard rules, theme, components, shell) **unchanged and shared**, then swap only:

| Role | Home view | Accent | Navigation groups | Screens to specify |
|---|---|---|---|---|
| Parent | `parent-mirror` | emerald | Parental Guard Portal (single group) | Child Live Overview · Child Syllabus Progress · Chat · AI Progress Guard Reports · CBT Scorecards · Linked Child Accounts |
| Teacher | `teacher-portal` | purple | Faculty Desk · Content Studio · Community | Dashboard/Teaching Desk (tabbed) · Chat · Syllabus Mastery Matrix · Classroom Tests · Library · Meri Books/Bikri · Book Store · Study Groups · Forum · AI Tools · Explore Institutes |
| Institution Admin | `institution-portal` | amber | Campus (designation-gated) · Library/Store · Community | Campus Overview · Batches · Enrolled Students · Campus CBT & Ranks · Faculty Showcase · Public Profile · Join Requests · Exams & Classes · Attendance · Timetable · Payments (+ teaching desk when the owner also teaches) |
| Platform Admin | `admin-console` | blue/slate | single console | Directory approvals, institute verification, content moderation, platform metrics |

Everything else — the honesty rules, the states, the accessibility baseline, the copy rules, the deliverables checklist — applies identically to all five portals.

---

**End of brief.** If something is not specified here, resolve it by asking: *"which existing screen does this most resemble?"* and reuse that screen's component, spacing and copy pattern. Consistency beats novelty.
