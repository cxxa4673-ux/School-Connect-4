# School-Connect

**CBT & AI academic ecosystem for JEE, NEET, Boards and more.**

School-Connect is a SaaS exam-prep platform with an NTA-pattern CBT test engine, a filterable previous-year question (PYQ) bank, Gemini/Groq-powered AI study tools, spaced revision, and **four separate portals** — Student, Parent, Teacher, and Institution.

Live site: [https://school-connect-4-bvtv.vercel.app](https://school-connect-4-bvtv.vercel.app)  
Public landing page: [`/landing.html`](https://school-connect-4-bvtv.vercel.app/landing.html)

Free to start. Sign in with **Google, email, or mobile OTP**. Independent candidates and schools/coaching institutes both work on the same product.

---

## What the site is

School-Connect is one workspace that covers the full prep loop:

1. **Practise** on an NTA-style CBT engine (timer, question palette, mark-for-review, +4/−1).
2. **Analyse** every attempt with an AI weakness report (topic-by-topic, honest empty states — no invented numbers).
3. **Revise** with spaced flashcards, mind maps, formula sheets and a syllabus tracker.
4. **Connect** students, parents, teachers and institutions through chat, doubts, groups and a campus console.

There is **no demo login**. Every visitor signs in with a real account. Data is scoped per user and per institution — a new student never sees another student’s scores, chats, or Apex Academy showcase content.

---

## Who it is for

| Role | Portal | What they get |
| --- | --- | --- |
| **Student** | Independent or enrolled in an institution | Dashboard, CBT mocks, PYQs, NCERT, syllabus, AI tools, flashcards, mind maps, analytics, chat, friends, groups, forum, marketplace |
| **Parent** | Parental Guard | Live child overview, syllabus progress, CBT scorecards, AI Progress Guard reports, consent-based child linking, family chat |
| **Teacher** | Faculty Desk | Batches, question/PYQ authoring, test composer, doubt queue, syllabus mastery matrix, content marketplace |
| **Institution admin** | Campus console | Batches, student roster, faculty roster, campus CBT exams & ranks, exam/class catalog, audit log |

Account types:

- **Independent** — a student/parent/teacher studying or teaching on their own.
- **Institution** — a school, coaching institute or tuition center. Admins enroll students and faculty by School-Connect ID (`SC-STU-…`, `SC-TCH-…`, `SC-INS-…`).

---

## Exams & subjects

Built around the papers students actually sit:

- **JEE Main** · **JEE Advanced** · **NEET UG**
- **CBSE Class 10 / 11 / 12**
- **SSC CGL** · **UPSC CSE** · **NDA / CDS**

Subjects: **Physics, Chemistry, Mathematics, Biology**. Classes 6–12 plus Dropper / Graduate. Institution admins can add extra exams and class labels from **Exams & Classes**.

---

## Features (the whole site)

### Student

| Screen | What it does |
| --- | --- |
| **Dashboard** | Streaks, daily challenges, recent accuracy, revision due, performance trends. Numbers always come from real attempts — unknown values show `—`, never a fake constant. |
| **Study** | Chapter/topic study hub with a timer. |
| **Revise & Flashcards** | Spaced-repetition queue. Cards generated from weak topics and AI tools; due counts are live. |
| **Mind Maps** | One-page chapter revision maps (image / PDF) uploaded by your teacher or institute — read-only viewer with tap-to-zoom. |
| **Previous Year Questions (PYQs)** | Filter by exam, year, subject, chapter. Practise topic-wise. AI breakdown of a question. Bookmark the ones you miss. |
| **Test Series & CBT Engine** | Full mocks, chapter tests, PYQ papers, AI booster drills, institution assessments. Timed NTA UI: palette (answered / not answered / marked / not visited), Save & next, Mark for review, Clear response, sectional nav. |
| **CBT live + result** | Server-side scoring (answer key never reaches the browser before submit). Negative marking travels with the paper and is clamped 0–10. Post-test AI weakness diagnostic; if AI fails, the scorecard still stands and says so. |
| **NCERT Hub** | NCERT material in-app, tied to the syllabus. |
| **Syllabus Tracker** | Mark topics complete. Status rolls up to chapter → subject %. Parents see the same progress. |
| **My Tests History** | Every attempt, scorecard, solutions snapshot. |
| **Bookmark Questions** | Notes + tags. Build a practice set from bookmarks. |
| **Study Repository** | Student-side marketplace of teacher-authored notes, tests and resources. |
| **Daily Goals** | Today-only checklist (older unfinished goals are not today’s debt). |
| **Study Analytics** | Accuracy trends, attempt history, study heatmap calendar. |
| **AI Tools** | Ten study tools (see below) + floating **Connect AI** mentor. |
| **Chat** | WhatsApp-style messenger: DMs with classmates/teachers/parents, class groups, doubts, attachments, voice notes, reactions, reply, edit, recall, typing, online presence, WebRTC voice/video calls. |
| **Friends** | Add by School-Connect ID. Incoming-request badge. |
| **Study Groups** | Create / join groups; opens a group channel. |
| **Discussion Forum** | Threads for the community. |

### Parent (Parental Guard)

- **Child Live Overview** — activity, accuracy and syllabus of the linked child (synced in Supabase; mirrored from the child’s device in local mode).
- **Child Syllabus Progress** — the student’s own tracker, not a second copy.
- **AI Progress Guard Reports** — plain-language reports of weak topics.
- **CBT Test Scorecards** — the child’s papers, not the parent’s. Parents cannot sit a CBT.
- **Linked Child Accounts** — parent sends a request with `SC-STU-…`; the **student must accept**. No blind link. Cancel, reject, unlink all exist. Refresh without signing out.
- Notifications (opt-in): test scores, link updates, child doubts. Quiet hours + toast/browser delivery.
- Family chat with the linked child; parent ↔ teacher chat.

### Teacher (Faculty Desk)

- **Faculty Overview** + **My Batches & Students**.
- **Student Syllabus Mastery Matrix** (by the teacher’s real subject).
- **+ Add Question / PYQ** — create, edit, withdraw. Ownership by author id.
- **+ Compose Test** — duration, marking scheme, question set. Edit in place without wiping attempt history.
- **Doubt Resolution Queue** — open `isDoubt` threads, not a fake count.
- **Content Marketplace** — publish / edit / unpublish notes and tests.
- Chat with students and parents (role-aware channel types).

### Institution admin (Campus console)

- **Campus Overview** — real roster counts, never seeded “1 student / Batch 1”.
- **Active Batches** — create, rename, delete, assign tests. Audit-logged.
- **Enrolled Students** — enroll / move / unenrol by School-Connect ID (verified against a real profile). Stamps `institution_id` so campus analytics actually light up.
- **Faculty Showcase** — add/remove teachers by `SC-TCH-…` with name, subject, qualifications.
- **Campus CBT Exams & Ranks** — institute-scoped papers and leaderboards.
- **Exams & Classes** — global catalog used by signup/onboarding dropdowns. Admin-only writes.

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

Subject and Level are **derived from the signed-in profile** (never hardcoded Physics/Class 12). Languages: Hinglish, English, हिंदी. Actions: copy, `.txt` download, **Sunen** (TTS), regenerate, recent history.

### Connect AI assistant

Floating mentor on most screens (hidden on chat views so it doesn’t cover the composer). Greeting uses the student’s real name and target exam. Quick actions: 10-min speed drill, 7-day spaced plan, booster practice from a scorecard, formula sheet. Conversation is persisted per account.

Post-test **weakness analysis**, parent **progress-guard** reports, PYQ **AI breakdown**, and **smart revision** all go through the same server chain.

Details: [`docs/AI_PROVIDER_CHAIN.md`](docs/AI_PROVIDER_CHAIN.md), [`docs/AI_STUDY_TOOLS.md`](docs/AI_STUDY_TOOLS.md), [`docs/AI_ANSWER_FORMATTING.md`](docs/AI_ANSWER_FORMATTING.md).

---

## Auth & onboarding

Sign-in channels (all real — no `?demo=1`):

| Channel | Primary | Fallback |
| --- | --- | --- |
| Email + password | Supabase Auth | local accounts (`local` mode) |
| Email OTP (6-digit code) | server → Brevo/SMTP | Supabase mailer |
| Google | Supabase OAuth | Firebase (auto-switches on probe / failed click / `?error=…`; cancel is never retried) |
| Phone OTP | server → Twilio / 2Factor (SMS or voice) | Firebase Phone Auth |

After first sign-in the **onboarding** page asks role, class, target exam (and institution details for admins). Completing it is stored per user id so a token refresh never dumps a returning user back on Welcome.

Every account gets a **School-Connect ID** (`SC-STU-4821`, `SC-PAR-…`, `SC-TCH-…`, `SC-INS-…`) used to link parents, enroll students, and start chats. IDs are validated (format + role) before any link/enrol.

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

## Design & UX

- **Dark-first** slate-950 canvas, blue-600 primary, indigo→purple→pink brand gradient. Optional light theme via an in-app toggle (never forced by OS on first visit).
- React 19 + Tailwind 4 + `motion` page transitions. Heavy views are `React.lazy`.
- Desktop: pinned sidebar + scrolling content column. Mobile: 60% drawer + bottom tab bar.
- PWA (`public/sw.js`) — installable on phone/tablet/laptop; offline queue + cache; writes replay on reconnect.
- Global `ErrorBoundary`, boot loader, sync-error banner, offline indicator, session-degraded banner. No blank white screens.
- Legal: four public pages — Privacy Policy, Terms and Conditions, Contact & Support and Refund & Cancellation — at `/?view=privacy`, `/?view=tos`, `/?view=contact` and `/?view=refund`. Each is available in English and हिंदी (toggle in the page header), is readable without an account, and ends with its own Disclaimer / Acceptable Use / AI notice. Copy lives in `src/data/legalContent*.ts`; `npm run legal:export` writes the Markdown copies to `docs/legal/`.
- Marketing landing: `public/landing.html` (standalone, no build step) — Hero with the mistakes-to-revision demo, Features, Portals, Safety, FAQ. Sign in / Start free buttons hand off to the real login and signup (`/?view=dashboard`, `/?signup=1`).

---

## Tech stack

| Layer | Choice |
| --- | --- |
| UI | React 19, TypeScript, Vite 6, Tailwind 4 |
| Routing | **No react-router.** `currentView` in `AppContext`, synced to `?view=` |
| State | `AppContext` (session + collections) + `StudyContext` + `CallContext` |
| API | Express 4 in `server.ts` (dev middleware + prod server + Vercel function) |
| Data | Supabase (Postgres + Auth + Storage + Realtime), localStorage fallback |
| AI | Groq → NVIDIA → Gemini → free.ai (server-side) |
| Charts / extras | recharts, motion, lucide-react, KaTeX, jsPDF, canvas-confetti |
| Tests | Vitest + Testing Library (jsdom) |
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

Full operator guide: [`docs/INFRASTRUCTURE.md`](docs/INFRASTRUCTURE.md) · [`docs/DEPLOY_CHECKLIST.md`](docs/DEPLOY_CHECKLIST.md).

---

## Project map

```
server.ts                  Express app: middleware + ~50 routes. Bundled to dist/server.cjs.
src/server/                AI provider chain, sessions, OTP, parent-link, queue, shutdown.
src/services/              ONLY place that talks to a backend (auth, data, AI, upload, chat…).
src/lib/                   Pure helpers: config, validation, viewRoute, errors, mind-map…
src/context/               AppContext, StudyContext, CallContext.
src/components/            Views by area: dashboard, study, pyq, test-engine, chat, ai…
src/types.ts               Shared domain types (roles, exams, tests, chat…).
supabase/migrations/       Numbered SQL — schema + RLS history.
public/                    landing.html, sw.js (PWA), setup SQL helpers.
api/index.mjs              Vercel serverless entry.
docs/                      Architecture, AI, auth, deploy, audits. Start at docs/README.md.
```

Data flow:

```
component → AppContext → dataService → Supabase | localStorage
```

Components never import the Supabase client. Scoring is `POST /api/tests/:testId/submit` against a server-held answer key (`questions_safe` view hides answers from the client).

---

## Security (do not weaken)

- RLS on every table. Staff scoped to their institution. Chat inserts require membership.
- Sensitive-path filter denies `.env`, `.git`, keys, `server.*`, `Dockerfile`, source maps, and (prod) `.ts/.tsx`.
- Helmet headers, prototype-pollution guard, per-IP rate limits (global + AI + auth), `Cache-Control: no-store` on `/api/*`.
- Passwords never stored in localStorage. `service_role` never in a `VITE_` var.
- Dev/debug strings are **gated**, not deleted (`src/lib/userFacingError.ts`).
- Parent linking is request → student-accept only. Unknown child codes 404 server-side.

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
| `/?view=privacy` · `/tos` · `/contact` · `/refund` | Legal pages (Privacy, Terms, Contact & Support, Refund) — public, English + हिंदी |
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
npm run test:store-db       # Book Store schema + RLS money/rating rules (real Postgres)
npm run test:parent-link-db # parent<->child link columns cannot be self-granted
npm run test:embargo-db     # a scheduled paper cannot be read before its time
npm run audit:teacher       # full teacher-account audit suite (~13 min, findings JSON)
npm run preview:ai-formatting
```

Before a handoff: `npx tsc --noEmit` · `npx vitest run` · `npm run build`.
CI: `.github/ci.workflow.yml` runs all of it on every push and PR — **ise
activate karne ke liye ek kadam baki hai**:
`git mv .github/ci.workflow.yml .github/workflows/ci.yml` (jis bot ne ise banaya
usko `workflows` permission nahi thi). Usi waqt purani
`.github/workflows/npm-publish.yml` hata dena — wo private package ko publish
karne ki koshish karti hai aur hamesha fail hogi.

---

## Docs

| Doc | For |
| --- | --- |
| [docs/README.md](docs/README.md) | Index of every doc |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | How the pieces fit |
| [docs/LIBRARY_AND_STORE.md](docs/LIBRARY_AND_STORE.md) | Library → Book Store → Study (ek hi base) |
| [docs/INFRASTRUCTURE.md](docs/INFRASTRUCTURE.md) | Env vars, deploy targets, what breaks when something is missing |
| [docs/DEPLOY_CHECKLIST.md](docs/DEPLOY_CHECKLIST.md) | Production go-live |
| [docs/AI_PROVIDER_CHAIN.md](docs/AI_PROVIDER_CHAIN.md) | Groq → NVIDIA → Gemini → free.ai |
| [docs/AI_STUDY_TOOLS.md](docs/AI_STUDY_TOOLS.md) | Study-tool prompts, budgets, Subject/Level |
| [docs/GO_LIVE_AUTH.md](docs/GO_LIVE_AUTH.md) | Real signup/login setup (Hinglish) |
| [SECURITY.md](SECURITY.md) | Threat model |
| [CLAUDE.md](CLAUDE.md) | Rules for AI coding agents |

Historical session logs and audits live in [`docs/reports/`](docs/reports/) — useful as rationale, not as a description of today’s build. When a report and the code disagree, **the code wins**.
