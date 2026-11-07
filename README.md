# School-Connect

**CBT & AI academic ecosystem for school, Boards, JEE, NEET and more.**

School-Connect is a SaaS school + exam-prep platform with an NTA-pattern CBT test engine, a filterable previous-year question (PYQ) bank, AI study tools on a Groq → NVIDIA → Gemini → free.ai chain, spaced revision, a library + book store, an institute directory, and **four separate portals** — Student, Parent, Teacher, and Institution — plus a platform-admin control room behind them.

Live site: [https://school-connect-4-bvtv.vercel.app](https://school-connect-4-bvtv.vercel.app) \
Public landing page: [`/landing.html`](https://school-connect-4-bvtv.vercel.app/landing.html)

Free to start. Sign in with **Google, email, or mobile OTP**. Independent candidates, solo teachers and schools/coaching institutes all work on the same product.

---

## Production Hardening & Operational Guides

| Guide | Purpose |
| --- | --- |
| [`MANUAL_ACTIONS.md`](./MANUAL_ACTIONS.md) | **Read first before release:** keys to rotate/restrict, RLS verification, backups, Vercel env vars |
| [`TESTING_CHECKLIST.md`](./TESTING_CHECKLIST.md) | Step-by-step pre-merge & post-deploy verification checklist |
| [`MONITORING.md`](./MONITORING.md) | Sentry DSN + source-map setup & Better Stack / UptimeRobot (`/api/health`) guide |
| [`COST-PROTECTION.md`](./COST-PROTECTION.md) | AI ($10–$20 hard cap), Vercel, Supabase/Firebase, and payment fraud limits |
| [`docs/security/production-review.md`](./docs/security/production-review.md) | Architectural security review & `docs/security/rls-inventory.sql` read-only audit |

### Quick Setup & Environment Separation

1. **Install & Run Locally** (Node >= 20):
   ```bash
   npm ci
   cp .env.development.example .env.local   # Use a dedicated DEV Supabase project (or leave empty for local mode)
   npm run dev                              # http://0.0.0.0:3000 (Vite + Express)
   ```
2. **Separate Dev vs Production Databases**:
   - **Never** connect local development or tests to your live Production database. Use `.env.development.example` for Dev and configure `.env.production.example` variables **only** in **Vercel → Settings → Environment Variables (Production)**.
   - Variables prefixed `VITE_` are compiled into the public browser bundle (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_SENTRY_DSN`, `VITE_ANALYTICS_KEY`). **Never** prefix `SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`, `GROQ_API_KEY`, `NVIDIA_API_KEY`, `RAZORPAY_KEY_SECRET`, `TURNSTILE_SECRET_KEY`, `APP_SESSION_SECRET`, or `REDIS_URL` with `VITE_`.
3. **Important Dashboard Reminders**:
   - **Key Rotation**: Rotate any credential that was ever pasted into historical commits or screenshots (specifically Brevo `EMAIL_API_KEY` / `SMTP_PASS` noted in `docs/DEPLOY_CHECKLIST.md`, and restrict HTTP referrers on your Firebase Web API key in Google Cloud Console — see [`MANUAL_ACTIONS.md`](./MANUAL_ACTIONS.md)).
   - **Daily Automated Backups**: Enable **Daily Automated Backups** (and PITR where available) in **Supabase Dashboard → Database → Backups** and Firebase/Google Cloud Console.
   - **Sentry Error Monitoring**: Set `VITE_SENTRY_DSN` (browser) and `SENTRY_DSN` (server) in Vercel; see [`MONITORING.md`](./MONITORING.md).
   - **Social Preview Banner**: `1200×630` Open Graph images live at `/public/og/og-default.png` and `/public/og-banner.png`. Replace either file when updating brand artwork.
   - **Security Headers & Live Validation**: `vercel.json` and `src/server/securityHeaders.ts` preserve same-origin `camera=(self), microphone=(self)` for WebRTC calls and preview framing where required. After deploying, verify the live URL on Mozilla HTTP Observatory, W3C Nu HTML Checker, and PageSpeed Insights.

### Production Dependencies Overview

All 29 runtime `dependencies` in `package.json` were audited against source imports (0 unused runtime packages):
- **Core UI & Styling**: `react`, `react-dom`, `@vitejs/plugin-react`, `@tailwindcss/vite`, `lucide-react`, `motion`, `recharts`, `canvas-confetti`
- **Academic & Document Rendering**: `katex` (LaTeX math), `pdfjs-dist` (NCERT/PDF reader), `jspdf` (scorecard/report export), `tesseract.js` (OCR question scan)
- **Backend, Auth, Storage & Security**: `express`, `helmet`, `cors`, `compression`, `express-rate-limit`, `ioredis` (shared atomic rate limits & OTPs), `zod` (input validation), `multer`, `@supabase/supabase-js`, `firebase`, `@aws-sdk/client-s3` & `@aws-sdk/s3-request-presigner` (B2/R2 storage), `dotenv`, `esbuild`
- **AI & Observability**: `@google/genai`, `@sentry/react`, `@sentry/node`, `@vercel/speed-insights`

---

## What the site is

School-Connect is one workspace that covers the full prep loop:

1. **Practise** on an NTA-style CBT engine (timer, question palette, mark-for-review, +4/−1).
2. **Analyse** every attempt with an AI weakness report (topic-by-topic, honest empty states — no invented numbers).
3. **Revise** with spaced flashcards, mind maps, formula sheets and a syllabus tracker.
4. **Read** in the Library (NCERT + school material) and buy/sell books in the Book Store.
5. **Connect** students, parents, teachers and institutions through chat, doubts, groups and a campus console.

Data is scoped per user and per institution — a new student never sees another student’s scores, chats, or another school’s material.

---

## Who it is for

| Surface | Portal | What they get |
| --- | --- | --- |
| **Student** | Independent or enrolled in an institution | Dashboard (with campus box), CBT mocks, PYQs, Library, Book Store, syllabus, AI tools, flashcards, mind maps, analytics, chat, friends, groups, forum |
| **Parent** | Parental Guard | Live child overview, syllabus progress, CBT scorecards, AI Progress Guard reports, consent-based child linking, family chat |
| **Teacher** | Faculty Desk | Dashboard, My Batches, CBT Studio, Gradebook, Attendance, Assignments, Lesson plans, Class performance — plus Library uploads and Book Store selling from the rail |
| **Institution admin** | Registrar campus console | Dashboard, Students, Faculty, Batches, Examinations, Attendance, Timetable, Public profile, Join requests, Settings (incl. Exams & Classes), Activity log |
| **Platform admin** | Control room (`?view=admin-console`) | People, institutes & approvals, curriculum, question bank, test studio, study library, notices, store & payments, review moderation, audit, analytics, system health |

Account types:

- **Independent** — a student/parent/teacher studying or teaching on their own.
- **Institution** — a school, coaching institute or tuition center. Admins enroll students and faculty by School-Connect ID (`SC-STU-…`, `SC-TCH-…`, `SC-INS-…`), or students can send a **Join Request** from the public institute profile.
- **Staff designations** — principal, vice-principal, PGT/TGT etc. The UI follows the designation: a teaching designation gets the Faculty Desk, a non-teaching one gets the campus console (see `docs/INDEPENDENT_TEACHER.md`).

---

## Exams & classes

Built around the papers students actually sit. The picker is deliberately short (a Class 6 kid and a JEE dropper must not stare at a wall of entrance exams):

- **Boards** (CBSE / state, Class 1–12)
- **JEE Main** · **JEE Advanced** · **WBJEE** · **NEET UG** · **CUET UG** · **NDA / CDS** · **Other**

Legacy values (`CBSE Class 10/11/12`, `SSC CGL`, `UPSC CSE`) still resolve for older profiles and papers, so nothing breaks — they are simply no longer pushed at new users.

Classes: **Class 1 → Class 12**, plus **Dropper Batch** and **Graduate / Other**. Subjects for the competitive tracks: **Physics, Chemistry, Mathematics, Biology**.

Institution admins and platform admins can add exams and class labels from **Exams & Classes**; the catalog is merged additively, so nobody’s custom entry ever disappears.

Two tracks decide what a learner sees:

- a **school-linked** student gets their school’s material and **Classroom Tests**;
- an **independent aspirant** gets the exam-scoped **PYQ bank** and mock series (PYQ is hidden for school-only classes 1–8 and for teachers — see `src/lib/trackRules.ts`).

---

## Features (the whole site)

### Student

| Screen | What it does |
| --- | --- |
| **Dashboard** | Streaks, daily challenges, recent accuracy, revision due, performance trends. Numbers always come from real attempts — unknown values show `—`, never a fake constant. |
| **Campus card (in dashboard)** | For a school-linked learner: attendance, today’s periods, homework due and marks — **inside the dashboard**, not a separate tab. |
| **Study** | Chapter/topic study hub with a timer. Two tabs: **Explore** (all material) and **Meri Study** (what you took/bought). |
| **Library** | **NCERT Hub** (class → book → chapter → PDF) + **School Library** (teacher/admin uploads for their school). Staff also get *Upload / manage*. |
| **Book Store** | Free and paid books from teachers and institutes. Buy once, read forever — the file stays in **My books** even if the seller later deletes it. Ratings come from buyers only. |
| **Revise & Flashcards** | Spaced-repetition queue. Cards generated from weak topics and AI tools; due counts are live. |
| **Mind Maps** | Branch maps of a chapter/topic. Rename a branch and the label + name stay in sync. |
| **Previous Year Questions (PYQs)** | Filter by exam, year, subject, chapter. Practise topic-wise. AI breakdown of a question. Bookmark the ones you miss. |
| **Classroom Tests** | The school’s own papers (school-linked accounts only). |
| **CBT Test Series** | Full mocks, chapter tests, PYQ papers, AI booster drills, institution assessments. Timed NTA UI: palette (answered / not answered / marked / not visited), Save & next, Mark for review, Clear response, sectional nav. |
| **CBT live + result** | Server-side scoring (answer key never reaches the browser before submit). Negative marking travels with the paper and is clamped 0–10. Post-test AI weakness diagnostic; if AI fails, the scorecard still stands and says so. |
| **Syllabus Tracker** | Mark topics complete. Status rolls up to chapter → subject %. Parents see the same progress. |
| **My Tests History** | Every attempt, scorecard, solutions snapshot. |
| **Bookmark Questions** | Notes + tags. Build a practice set from bookmarks. |
| **Daily Goals** | Today-only checklist (older unfinished goals are not today’s debt). |
| **Analytics & Readiness** | Accuracy trends, attempt history, study heatmap calendar, exam readiness. |
| **AI Tools** | Ten study tools (see below) + floating **Connect AI** mentor. |
| **Chat** | WhatsApp-style messenger: DMs with classmates/teachers/parents, class groups, doubts, attachments, voice notes, reactions, reply, edit, recall, typing, online presence, WebRTC voice/video calls. |
| **Friends** | Add by School-Connect ID. Incoming-request badge. |
| **Study Groups** | Create / join groups; opens a group channel. |
| **Discussion Forum** | Threads for the community. |
| **Explore Institutes** | Public directory of schools/coaching: search, filters, profile, reviews, join request, WhatsApp enquiry. |

### Parent (Parental Guard)

- **Child Live Overview** — activity, accuracy and syllabus of the linked child (synced in Supabase; mirrored from the child’s device in local mode).
- **Child Syllabus Progress** — the student’s own tracker, not a second copy.
- **AI Progress Guard Reports** — plain-language reports of weak topics.
- **CBT Test Scorecards** — the child’s papers, not the parent’s. Parents cannot sit a CBT.
- **Linked Child Accounts** — parent sends a request with `SC-STU-…`; the **student must accept**. No blind link. Cancel, reject, unlink all exist. Refresh without signing out.
- Notifications (opt-in): test scores, link updates, child doubts. Quiet hours + toast/browser delivery.
- Family chat with the linked child; parent ↔ teacher chat.

### Teacher (Faculty Desk)

- **Dashboard** — today’s classes, doubts waiting, work to grade, honest counts.
- **My Batches** — the batches this teacher really teaches, with their students.
- **CBT Studio** — compose a paper (class-wise / batch-wise), upload material, read results in one place. Duration, marking scheme, question set; edit in place without wiping attempt history.
- **Gradebook** — marks grid per assignment/paper.
- **Attendance** — the daily register (present / absent / late), one row per student per day.
- **Assignments** — set coursework with due date and rubric; collect **real submissions** (note + file) and grade them.
- **Lesson plans** — the week board.
- **Class performance** — class-level report.
- **Library** — upload / manage material for the school’s students.
- **Meri Books / Bikri** — seller panel: sales, rating, earning after the platform fee, payout records, payment confirmation.
- Chat with students and parents (role-aware channel types; doubts are answered in Chat, not a separate queue).

### Institution admin (Registrar campus console)

- **Dashboard** — real roster counts, never seeded “1 student / Batch 1”.
- **Students** — enroll / move / unenroll by School-Connect ID (verified against a real profile); approve join requests.
- **Faculty** — add/remove teachers by `SC-TCH-…` with designation, subject, qualifications.
- **Batches** — create, rename, delete, assign teachers and tests. Audit-logged.
- **Examinations** — institute-scoped papers, ranks and coverage.
- **Attendance** — the campus register (all batches).
- **Timetable** — the weekly period grid that feeds the learner’s “today’s periods”.
- **Public profile** — the listing that appears in Explore Institutes (about, facilities, results, address, batch fees/seats), submitted for approval.
- **Join requests** — approve a request → the student is enrolled automatically (typing an ID still works).
- **Settings → Exams & Classes** — the catalog used by signup/onboarding dropdowns.
- **Activity log** — every admin write, with before/after.
- **School tools** — Library, Book store, AI tools and Explore institutes open *inside* the console, not in the student shell.
- **Every tab pages its own list** — papers 8, results 8, roster 10, staff 10, batches 9, register 10, activity log 14. Each tab picks the size that fits its own row height, states the range (`1–10 of 195 students`) and puts the rest behind real previous/next buttons. Nothing is clipped to a fixed-height box any more: the old `.table-scroll { max-height: 262px }` showed four rows and looked like missing data.

### Platform admin (control room)

`?view=admin-console`, server-verified by `PLATFORM_ADMIN_EMAILS`. Six areas / 14 modules: **Overview · People (Users & roles, Institutes, Family & links, Listing approvals) · Learning (Curriculum, Question bank, Test studio, Study library) · Communications (Notices) · Operations (Store & payments, Review moderation, Action audit) · Insights (Platform analytics, System health)**. Demo access is not a console tile: platform admins are always allowed, and extra emails come from `DEMO_ACCESS_EMAILS` or `POST /api/platform-admin/demo-access`.

---

## Demo school (v2.1.11)

There is **no public demo login** — every visitor signs in with a real account. But an account that the operator allowed (see below) gets one extra card in the sidebar: **Demo school → Load demo school**.

- The school is **built in the browser** by `src/lib/demoSchool.ts` + `src/lib/demoLocalStore.ts` — ~15 ms, 349 profiles (195 students, 13 sections across classes 6–12, 24 staff, 130 parents), register, timetable, 58 assignments, 600 submissions, 726 marks, 15 chat channels, a 180-question bank and an audit trail.
- It **never writes to Supabase**. Reads answer from the in-browser table map, writes (attendance, submissions, chat, audit) stay in the sandbox, and **Remove** clears it instantly.
- Four lenses — **Principal (office) · Teacher · Student · Parent** — so every screen can be demonstrated without touching real data. Exact counts live in [`docs/DEMO_SCHOOL_DATASET.md`](docs/DEMO_SCHOOL_DATASET.md).
- **The demo keeps itself separate from your account.** The violet strip at the top names the generated persona (`Demo · Sunrise Public School (Demo) · Kiara Das (Student) — your own account is untouched`) and carries all four lenses plus **Exit demo**; the sidebar shrinks to one line inside a lens so the full navigation stays visible, and the developer "Switch Role" control is hidden there (it swapped in a mock profile, not the demo persona).
- **Depth is spent on the personas a lens can open**, not on the other 193 students: the Student persona has 24 scorecards (each with all five subjects, in different marks — never a perfect 100% row), 41 chapters with ticks, 60 goals, 60 flashcards, 90 study sessions, 24 bookmarks, 180 PYQs, 8 forum threads with 16 replies, 4 study groups, 120 library files and 6 store orders. The Parent has **two children** (11-A and 8-A) with a switch control and both report cards. The Teacher owns **three batches** (11-A, 11-B, 12-A), 18 assignments, a four-week planner, a week of register, 6 doubt threads and a seller panel with 6 orders, 4 reviews and a payout. Classmates beyond the two hero children keep roster rows and two scorecards each — enough for class averages, with no study history nobody can open.
- The **Institute Directory** also works offline in the demo: 4 demo listings (the demo school plus three coachings) with both verified and self-listed badges, so search, filters, the profile page and a Join Request can all be tried.
- Access is still the server’s decision: `DEMO_ACCESS_EMAILS`, a row in `demo_access_grants` (added through `/api/platform-admin/demo-access`), or a platform admin (always allowed). The last “yes” is remembered per account, so a dead backend cannot hide a demo that works offline.
- Rows written by **older** versions are removed with [`supabase/DELETE_DEMO_DATA.sql`](supabase/DELETE_DEMO_DATA.sql) (Supabase → SQL Editor → paste → Run). It is guarded, re-runnable, and prints a proof table. `npm run check:demo-purge` proves it on a real PostgreSQL engine.

---

## AI on the site

All AI keys stay **server-side**. The browser never sees `GEMINI_API_KEY` / `GROQ_API_KEY` / `NVIDIA_API_KEY` / `FREEAI_API_KEY`.

**Text chain** (configurable via `AI_PROVIDER_ORDER`, default):

`Groq → NVIDIA (build.nvidia.com) → Gemini → free.ai`

**Image questions:** Groq → Gemini → free.ai → NVIDIA (providers that cannot read images are skipped).

If a provider is down or out of quota, the next one answers. If all fail, the route returns an **honest local fallback** plus a `note` — never a 200 with empty fields, never a silent spinner.

### AI Study Tools (`/?view=ai-tools`)

| Tool | Output |
| --- | --- |
| Explain | Rich text (LaTeX + markdown) |
| Note Taker | Structured exam notes |
| Summary | Last-minute wrap-up |
| Flashcards | Flip cards → save into the student’s deck |
| Quiz | Interactive MCQs, score + explanation |
| Step-by-Step Solve | Given → steps → answer → shortcut |
| Exam Questions | Practice set + answer key |
| Formula Sheet | Formula + symbols + units |
| Mnemonics | Hinglish tricks / stories |
| Explain Like I’m 5 | Simple analogy + real version |

Subject and Level are **derived from the signed-in profile** (never hardcoded Physics/Class 12). Languages: Hinglish, English, हिंदी. Actions: copy, `.txt` download, **Sunen** (TTS), regenerate, recent history. Parents can run the same tools *for their child*.

### Connect AI assistant

Floating mentor on most screens (hidden on chat views so it doesn’t cover the composer). Greeting uses the student’s real name and target exam. Quick actions: 10-min speed drill, 7-day spaced plan, booster practice from a scorecard, formula sheet. Conversation is persisted per account.

Post-test **weakness analysis**, parent **progress-guard** reports, PYQ **AI breakdown**, and **smart revision** all go through the same server chain.

Details: [`docs/AI_PROVIDER_CHAIN.md`](docs/AI_PROVIDER_CHAIN.md), [`docs/AI_STUDY_TOOLS.md`](docs/AI_STUDY_TOOLS.md), [`docs/AI_ANSWER_FORMATTING.md`](docs/AI_ANSWER_FORMATTING.md).

---

## Auth & onboarding

Sign-in channels (all real — there is no `?demo=1` login):

| Channel | Primary | Fallback |
| --- | --- | --- |
| Email + password | Supabase Auth | local accounts (`local` mode) |
| Email OTP (6-digit code) | server → Brevo/SMTP | Supabase mailer |
| Google | Supabase OAuth | Firebase (auto-switches on probe / failed click / `?error=…`; cancel is never retried) |
| Phone OTP | server → Twilio / 2Factor (SMS or voice) | Firebase Phone Auth |

After first sign-in the **onboarding** page asks role, class, target exam (and institution details for admins). Completing it is stored per user id so a token refresh never dumps a returning user back on Welcome.

Every account gets a **School-Connect ID** (`SC-STU-4821`, `SC-PAR-…`, `SC-TCH-…`, `SC-INS-…`) used to link parents, enroll students, start chats and send join requests. IDs are validated (format + role) before any link/enroll.

Password change requires the current password. Account deletion requires password or OTP proof, then wipes local + server data and lands on login.

---

## Chat, calls & community

Messenger look (own bubbles indigo, incoming slate, pinned to the viewport like WhatsApp):

- Day dividers + message bursts, long-press action sheet (edit / delete / react / reply / copy — nothing is hover-only).
- Attachments: image, video, file, formula, question reference. Voice notes.
- Soft-delete keeps the bubble, drops the text. Failed sends show ⚠️ + Retry and auto-retry on reconnect.
- Realtime over Supabase; a poll covers school proxies that block websockets. Local mode mirrors across tabs (`BroadcastChannel`) and into the peer’s on-device buckets.
- **Voice / video calls** (WebRTC) via `CallProvider` — an incoming call rings on every screen.
- Role-aware channel types: `student_teacher`, `student_parent`, `parent_teacher`, `peer_student`, `class_group`. A teacher adding a student lands in the Students tab, not a ghost peer chat.
- Family chats require an **accepted** parent↔child link — no ghost conversations.

---

## Library, Book Store & money

Three doors onto one shelf (full model: [`docs/LIBRARY_AND_STORE.md`](docs/LIBRARY_AND_STORE.md)):

| | What it is | Who can write |
| --- | --- | --- |
| **Library** (`?view=ncert`) | NCERT books + the school’s own uploads | Teacher / institution admin (their school only) |
| **Book Store** (`?view=book-store`) | Global free & paid books from teachers and institutes | Teacher / institution admin (publish) |
| **Meri Study / My books** | What this account took or bought — the same list everywhere | — |
| **Seller panel** (`?view=seller-panel`) | Sales, rating, earnings, payouts, payment confirmation | Teacher / institution admin |

- School material (`audience: 'school'`) is **never** shown to another school’s students.
- Prices are stored in **paise**. Platform commission is **15 %** (`PLATFORM_FEE_PCT`), frozen per order — changing it later never rewrites an old order.
- Payments are **gateway-agnostic** today (manual/offline confirmation); Razorpay/Stripe/Cashfree plug into one interface without touching the store UI. No credit card is needed to run the site.
- A buyer keeps access even if the seller later deletes or unpublishes the book.

---

## Institute Discovery

- The admin fills a **public profile** (auto-filled from the campus data; about, facilities, results, address, batch fees/seats), then sends it for review.
- A **platform admin** approves or rejects it in the console.
- `?view=institutes` is readable **without signing in**: search + filters, profile, verified reviews (only enrolled students/parents), WhatsApp enquiry.
- **Join Request** → the institute’s *Join requests* tab → approve → the student is enrolled automatically. The old “type the `SC-INS-…` code” flow still works.
- Honest failure states: backend unconfigured → “available nahi”, migration missing → `503 MIGRATION_MISSING`, nothing approved → an empty-state sentence, never fake institutes.

Details: [`docs/INSTITUTE_DISCOVERY.md`](docs/INSTITUTE_DISCOVERY.md).

---

## Design & UX

- **Role-driven themes.** Student/parent stay on the dark slate canvas; the teacher gets the faculty design layer; an institution admin gets the Registrar campus console (cream, Bootstrap-grid shell); both follow the **designation**, not just the role — a principal with a teaching capability can open both.
- React 19 + Tailwind 4 + `motion` page transitions. Heavy views are `React.lazy`.
- Desktop: pinned sidebar + scrolling content column. Mobile: 60% drawer + bottom tab bar (Home · Study & PYQ · AI Mentor · Chat · Library).
- PWA (`public/sw.js`) — installable on phone/tablet/laptop; offline queue + cache; writes replay on reconnect.
- Global `ErrorBoundary`, boot loader, sync-error banner, offline indicator, session-degraded banner. No blank white screens.
- Legal: four public pages — Privacy Policy, Terms and Conditions, Contact & Support and Refund & Cancellation — at `/?view=privacy`, `/?view=tos`, `/?view=contact` and `/?view=refund`. Each is available in English and हिंदी (toggle in the page header), is readable without an account, and ends with its own Disclaimer / Acceptable Use / AI notice. Copy lives in `src/data/legalContent*.ts`; `npm run legal:export` writes the Markdown copies to `docs/legal/`.
- Marketing landing: `public/landing.html` (standalone, no build step) — Hero with the mistakes-to-revision demo, Features, Portals, Safety, FAQ. Sign in / Start free buttons hand off to the real login and signup (`/?view=dashboard`, `/?signup=1`).

---

## Tech stack

| Layer | Choice |
| --- | --- |
| UI | React 19, TypeScript 5.8, Vite 6, Tailwind 4 |
| Routing | **No react-router.** `currentView` in `AppContext`, synced to `?view=` |
| State | `AppContext` (session + collections) + `StudyContext` + `CallContext` |
| API | Express 4 in `server.ts` (dev middleware + prod server + Vercel function), 78 routes |
| Data | Supabase (Postgres + Auth + Storage + Realtime), localStorage fallback |
| Files | Supabase Storage, or an S3-compatible bucket (Backblaze B2) via `STORAGE_PROVIDER` |
| AI | Groq → NVIDIA → Gemini → free.ai (server-side) |
| Charts / extras | recharts, motion, lucide-react, KaTeX, jsPDF, canvas-confetti |
| Tests | Vitest + Testing Library (jsdom) — 346 files, 3,681 tests |
| Hosting | Vercel (`api/index.mjs`) · Docker (`node:22-alpine`) · any Node 20+ host |

---

## Quick start

```bash
npm install
npm run preview    # http://localhost:3000  (binds 0.0.0.0) — resilient wrapper
npm run dev        # http://localhost:3000  — plain server, no supervision
npm run lint       # tsc --noEmit
npm test           # vitest unit tests
npm run build      # production build → dist/
npm start          # NODE_ENV=production, reads PORT
```

Copy `.env.example` → `.env` / `.env.local`. Annotated, grouped. The app **runs with zero backend configured** (localStorage-only). Set Supabase vars to get real accounts and cross-device sync.

### `npm run preview` vs `npm run dev`

`npm run preview` wraps the same dev server and is the one to use on a hosted
workspace, a container, or any sandbox where `node_modules` may not survive
between sessions:

- installs dependencies only when they are genuinely missing or stale
  (`node_modules/.bin/tsx` absent, or `package-lock.json` newer than the tree);
- restarts the server if it dies, so the preview link does not go dark;
- stops after 5 fast failures instead of spinning in a crash loop;
- refuses to start a second copy when the port is already serving the app.

Plain `npm run dev` remains the right command when you manage the process
yourself. Neither is a production server — see the deployment section.

### Two storage modes

Decided in `src/lib/config.ts` — never hardcode env reads in a component.

| Mode | When | Auth | Data |
| --- | --- | --- | --- |
| `supabase` | `VITE_SUPABASE_URL` + `VITE_SUPABASE_ANON_KEY` set at **build** time | Real accounts, Google OAuth | Supabase tables (localStorage = cache) |
| `local` | either variable empty | Accounts stay in that browser | localStorage only |

`VITE_*` vars are baked into the bundle. Setting them after a deploy does nothing until you **rebuild**. The server also exposes `GET /api/public-config` so a bundle built without the vars can still pick up the backend at runtime.

Google sign-in does **not** depend on one of them: `signInWithGoogle()` routes to Supabase OAuth when Google is enabled there, otherwise Firebase.

### Going live

- Always deploy the **production** build (`npm run build` then `npm start`, or Vercel). Never point a public host at `npm run dev`.
- `/download` and `/download/file` are **dev-only** and return 404 unless `NODE_ENV !== production` **and** `ENABLE_SOURCE_DOWNLOAD=true`.
- Use **separate** Supabase projects, AI keys and Sentry DSNs for dev and prod.
- On Vercel **require** `APP_SESSION_SECRET` (`openssl rand -hex 48`) and a working server-only `REDIS_URL` before release: the first prevents intermittent 401s; the second shares OTP/rate-limit state across serverless instances. Follow the release gate in `docs/DEPLOY_CHECKLIST.md`.
- `SUPABASE_SERVICE_ROLE_KEY` is **server-only**. Missing it → honest `503` on test submit / password reset / OTP lookup, never a fake success.
- Books can outgrow the Supabase free bucket (1 GB). `STORAGE_PROVIDER=b2` + `B2_*` moves new uploads to Backblaze B2 without touching the store — see `docs/B2_SETUP.md` and `docs/STORAGE_NO_CARD.md`. Existing files stay where they are.

Full operator guide: [`docs/INFRASTRUCTURE.md`](docs/INFRASTRUCTURE.md) · [`docs/DEPLOY_CHECKLIST.md`](docs/DEPLOY_CHECKLIST.md).

---

## Project map

```
server.ts                  Express app: middleware + 78 routes. Bundled to dist/server.cjs.
src/server/                AI provider chain, sessions, OTP, parent-link, storage provider, demo.
src/services/              ONLY place that talks to a backend (auth, data, AI, upload, chat, store…).
src/lib/                   Pure helpers: config, validation, viewRoute, trackRules, demoLocalStore, mind-map…
src/context/               AppContext, StudyContext, CallContext.
src/components/            Views by area: dashboard, study, pyq, test-engine, chat, store, institution, admin…
src/types.ts               Shared domain types (roles, exams, tests, chat…).
supabase/migrations/       96 SQL migrations — schema + RLS history.
supabase/DELETE_DEMO_DATA.sql  Purge script for demo rows written by old versions.
public/                    landing.html, sw.js (PWA), manifest, setup SQL helpers.
books/                     Book Studio: print-ready A4 PDFs + chapter JSON (classes 1–12).
scripts/bookgen/           The PDF typesetter (`python3 scripts/bookgen/bookgen.py`).
api/index.mjs              Vercel serverless entry.
docs/                      Architecture, AI, auth, deploy, audits. Start at docs/README.md.
```

Data flow:

```
component → AppContext → dataService → demoLocalStore | Supabase | localStorage
```

Components never import the Supabase client. Scoring is `POST /api/tests/:testId/submit` against a server-held answer key (`questions_safe` view hides answers from the client). A loaded demo answers every read/write in `demoLocalStore` before the data layer asks anyone.

---

## Security (do not weaken)

- RLS on every table. Staff scoped to their institution. Chat inserts require membership.
- Sensitive-path filter denies `.env`, `.git`, keys, `server.*`, `Dockerfile`, source maps, and (prod) `.ts/.tsx`.
- Helmet headers, prototype-pollution guard, per-IP rate limits (global + AI + auth), `Cache-Control: no-store` on `/api/*`.
- Passwords never stored in localStorage. `service_role` never in a `VITE_` var.
- Dev/debug strings are **gated**, not deleted (`src/lib/userFacingError.ts`).
- Parent linking is request → student-accept only. Unknown child codes 404 server-side.
- A demo session is pinned to the account that loaded it; a demo left on a shared device cannot build a school for the next login.

See [`SECURITY.md`](SECURITY.md).

### Dev-only test login

Set `DEV_TEST_EMAIL` / `DEV_TEST_PASSWORD` in `.env.local` (git-ignored). Server-side only (no `VITE_` prefix). The client calls `/api/dev-login` only in a development build, and the route is gated by `!IS_PROD`. **Leave unset in production.**

---

## Useful URLs

| Path | What |
| --- | --- |
| `/` | App (login if signed out) |
| `/landing.html` | Public marketing page |
| `/?view=dashboard` | Student home (role-gated — a student cannot open `teacher-portal`) |
| `/?view=ncert` | Library (NCERT Hub + School Library) |
| `/?view=book-store` · `?view=seller-panel` | Book Store · teacher/institution seller panel |
| `/?view=institutes` · `?view=institute-profile&ins=…` | Public institute directory + profile (works signed out) |
| `/?view=admin-console` | Platform admin control room (server-verified) |
| `/?view=privacy` · `?view=tos` · `?view=contact` · `?view=refund` | Legal pages (Privacy, Terms, Contact & Support, Refund) — public, English + हिंदी |
| `GET /api/health` | Liveness + AI chain state |
| `GET /api/public-config` | Runtime subset the browser will use (no secrets) |
| `GET /api/auth/diagnostics` | Channel-by-channel auth setup (sends no mail/SMS) |
| `GET /api/auth/google-check` | Google OAuth route verdict |
| `GET /api/ai/status` | Provider chain, active provider, redacted last errors |

---

## Scripts

```bash
npm run dev                 # tsx server.ts (Vite middleware + API)
npm run build               # vite + esbuild → dist/
npm run build:vercel        # client → dist/, server → server-build/
npm start                   # node dist/server.cjs
npm run lint                # tsc --noEmit
npm test                    # vitest run
npm run check:schema        # frontend ↔ DB drift + coverage + BOTH SQL paths applied
npm run check:sql-applies   # setup script & migrations really run (twice) + converge
npm run check:chat          # chat schema + Realtime
npm run check:design        # design-token / control inventory
npm run check:buttons       # raw <button> budget (no file may grow)
npm run check:demo-purge    # DELETE_DEMO_DATA.sql on real Postgres: demo gone, real kept
npm run test:store-db       # Book Store schema + RLS money/rating rules (real Postgres)
npm run test:parent-link-db # parent<->child link columns cannot be self-granted
npm run test:designation-db # designation capability guard
npm run test:embargo-db     # a scheduled paper cannot be read before its time
npm run audit:teacher       # full teacher-account audit suite (~13 min, findings JSON)
npm run legal:export        # src/data/legalContent*.ts → docs/legal/*.md
npm run preview:ai-formatting
```

Before a handoff: `npx tsc --noEmit` · `npx vitest run` · `npm run build`.
GitHub Actions is **not the gate** here: the CI workflow sits at
`.github/ci.workflow.yml`, outside `.github/workflows/`, so GitHub never loads
it, and the only loaded workflow (`npm-publish.yml`) fires on a release to
publish an npm package this project does not publish. The three commands above,
plus `npm run check:schema`, are the real gate — every PR records their result.

---

## Versioning

Every release is an annotated git tag on `main`; rollback = deploy that tag.

| Tag | What |
| --- | --- |
| `v1.0.0` | Last `main` before the v2 line — QA sweep, classroom records, timetable, uploads |
| `v2.0.0` | Demo school + versioning setup |
| `v2.1.5` | Demo seeding fixes |
| `v2.1.6` | Demo moved into the browser; `DELETE_DEMO_DATA.sql`; demo codes in the real SC format |
| `v2.1.7` | Demo completeness sweep |
| `v2.1.8` | Demo dataset corrections |
| `v2.1.9` | Demo hero personas — every feature filled for the viewed persona |
| `v2.1.10` | Demo separated from the real account |
| **`v2.1.11`** | **Per-tab paging: no console table is cropped to four rows; teacher desk assignments paged** |

Details and the rollback commands: [`docs/VERSIONING.md`](docs/VERSIONING.md).

---

## Docs

| Doc | For |
| --- | --- |
| [docs/README.md](docs/README.md) | Index of every doc (86 files) |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | How the pieces fit |
| [docs/LIBRARY_AND_STORE.md](docs/LIBRARY_AND_STORE.md) | Library → Book Store → Study (ek hi base) |
| [docs/INSTITUTE_DISCOVERY.md](docs/INSTITUTE_DISCOVERY.md) | Public directory, join requests, reviews |
| [docs/DEMO_HERO_PERSONA_PLAN.md](docs/DEMO_HERO_PERSONA_PLAN.md) · [docs/DEMO_SCHOOL_PLAN.md](docs/DEMO_SCHOOL_PLAN.md) · [docs/DEMO_SCHOOL_DATASET.md](docs/DEMO_SCHOOL_DATASET.md) | The demo school — the hero-persona plan, the build plan, and exactly what is inside it |
| [docs/TEACHER_PORTAL_GRADEBOOK.md](docs/TEACHER_PORTAL_GRADEBOOK.md) | Faculty desk design + tabs |
| [docs/CONSOLE_PAGING.md](docs/CONSOLE_PAGING.md) | One page size per tab — why the four-row crop happened and the rule that keeps it gone |
| [docs/CBT_STUDIO_PLAN.md](docs/CBT_STUDIO_PLAN.md) | One exam pipeline for teacher/student/institution |
| [docs/INFRASTRUCTURE.md](docs/INFRASTRUCTURE.md) | Env vars, deploy targets, what breaks when something is missing |
| [docs/DEPLOY_CHECKLIST.md](docs/DEPLOY_CHECKLIST.md) | Production go-live |
| [docs/VERSIONING.md](docs/VERSIONING.md) | Tags, rollback, additive-only migrations |
| [docs/AI_PROVIDER_CHAIN.md](docs/AI_PROVIDER_CHAIN.md) | Groq → NVIDIA → Gemini → free.ai |
| [docs/AI_STUDY_TOOLS.md](docs/AI_STUDY_TOOLS.md) | Study-tool prompts, budgets, Subject/Level |
| [docs/GO_LIVE_AUTH.md](docs/GO_LIVE_AUTH.md) | Real signup/login setup (Hinglish) |
| [SECURITY.md](SECURITY.md) | Threat model |
| [CLAUDE.md](CLAUDE.md) | Rules for AI coding agents |

Historical session logs and audits live in [`docs/reports/`](docs/reports/) — useful as rationale, not as a description of today’s build. When a report and the code disagree, **the code wins**.

---

## Author's Note & Architectural Trade-Offs

`School-Connect` grew around two real constraints from Indian schools and coaching institutes: **spotty hostel/mobile connectivity** and **shared devices** (two siblings on one phone, or a computer-lab browser shared across a batch). A few choices in the codebase look unusual until you have that context:

- **Dual `supabase` / `local` runtime (`src/services/dataService.ts`):** Every feature works against Supabase Postgres + RLS in production *and* against an in-browser local store when offline or unconfigured. That keeps local development zero-setup and lets students keep studying when a hostel network drops mid-session.
- **Strict browser-storage hygiene (`src/lib/__tests__/browserKeyPolicy.test.ts`):** Every `sc_*` storage key must be explicitly classified as device-wide or per-account (`accountScopedStorage.ts`), and transient `sc_draft_*` form drafts scrub credential fields and wipe on sign-out.
- **Feature-first slices alongside legacy service paths (`src/features/*`, `src/shared/*`):** Newer domain logic (auth identifier detection & validation, forum thread filtering, channel read cursors, AI latency telemetry, admin health probes) lives under `src/features/` and `src/shared/`, while battle-tested entrypoints (`src/services/*`) re-export or delegate so existing imports and contract tests stay stable.
- **Additive-only SQL (`npm run check:schema`):** Every migration is verified twice against a real embedded Postgres engine (PGlite) alongside `supabase/dashboard_setup.sql` so live deployments never suffer destructive schema drift.

Known rough edges and planned follow-ups are tracked in [`KNOWN_ISSUES.md`](KNOWN_ISSUES.md).

