<div align="center">

# School-Connect

### AI-Powered Campus & Competitive-Exam Platform — Built for Scale, Secured Like a Bank

[![Live Production](https://img.shields.io/badge/Live_App-Vercel_Production-000000?style=for-the-badge&logo=vercel&logoColor=white)](https://school-connect-4-bvtv.vercel.app)
[![Landing Page](https://img.shields.io/badge/Public_Site-%2Flanding.html-4F46E5?style=for-the-badge)](https://school-connect-4-bvtv.vercel.app/landing.html)
[![Test Suite](https://img.shields.io/badge/Tests-4%2C586_%2F_4%2C586_Passing-10B981?style=for-the-badge&logo=vitest&logoColor=white)](#3-highlights--production-metrics)
[![RLS Coverage](https://img.shields.io/badge/PostgreSQL_17_RLS-50%2F50_Tables_%C2%B7_124_Policies-3ECF8E?style=for-the-badge&logo=supabase&logoColor=white)](#6-security--compliance-posture)
[![Security Audit](https://img.shields.io/badge/NPM_Audit-0_Vulnerabilities-059669?style=for-the-badge&logo=shield&logoColor=white)](#6-security--compliance-posture)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.8_Strict-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](#4-tech-stack)
[![React 19](https://img.shields.io/badge/React-19.0-61DAFB?style=for-the-badge&logo=react&logoColor=black)](#4-tech-stack)
[![API Contract](https://img.shields.io/badge/REST_API-v1.0_%C2%B7_OpenAPI_3.1-6BA539?style=for-the-badge&logo=openapiinitiative&logoColor=white)](./docs/api/openapi.yaml)

**School-Connect** is a multi-tenant SaaS campus operating system and competitive-exam preparation platform uniting an **NTA-pattern Computer-Based Test (CBT) engine**, a **sub-millisecond Previous-Year Question (PYQ) bank**, a **fault-tolerant 4-provider AI tutoring chain (`Groq → NVIDIA → Gemini → free.ai`)**, **spaced-repetition revision**, an **NCERT Library + creator Book Store**, a **public Institute Directory**, **real-time chat with WebRTC voice/video calling**, and **five role-isolated portals** — **Student**, **Parent**, **Teacher**, **Institution Admin**, and **Platform Admin**.

[**Launch Live App →**](https://school-connect-4-bvtv.vercel.app) · [**Explore Landing Page →**](https://school-connect-4-bvtv.vercel.app/landing.html) · [**System Architecture →**](./ARCHITECTURE.md) · [**OWASP Top 10 Audit →**](./docs/security/owasp-audit.md) · [**OpenAPI 3.1 Spec →**](./docs/api/openapi.yaml)

*Free to start. Sign in with **Google OAuth, Email + Password, Email OTP, or Mobile SMS/Voice OTP**. Independent aspirants, solo educators, and multi-batch schools/coaching institutes operate seamlessly on one unified architecture.*

</div>

---

## Table of Contents

1. [The "Why" & Engineering Philosophy](#2-the-why--engineering-philosophy)
2. [Highlights & Production Metrics](#3-highlights--production-metrics)
3. [Tech Stack](#4-tech-stack)
4. [Core Features & Five-Portal Ecosystem](#5-core-features--five-portal-ecosystem)
5. [Security & Compliance Posture](#6-security--compliance-posture)
6. [System Architecture, Folder Structure & Setup](#7-project-architecture-folder-structure--setup)
7. [Cost Engineering, Fraud Prevention & Operational Controls](#8-cost-engineering-fraud-prevention--operational-controls)
8. [Author's Note & Architectural Trade-Offs](#9-authors-note--architectural-trade-offs)

---

## 2. The "Why" & Engineering Philosophy

Most student-built EdTech repositories stop at a happy-path CRUD demo. **School-Connect** was engineered from the ground up by a **B.Tech student** to survive the messy realities of real Indian classrooms, coaching hubs, and hostels — and then put through a **9-phase FAANG-grade production hardening program (Phases A–I)** covering database internals, OWASP Top 10 defenses, distributed caching, observability, privacy law compliance, and unit-economics protection.

Every architectural decision traces back to four non-negotiable constraints:

- **Hostel & Mobile Network Resilience:** Students taking timed JEE/NEET mocks on fluctuating 4G or behind restrictive school Wi-Fi proxies cannot lose a 3-hour paper to a dropped socket. A dual-mode data layer (`supabase` + offline `local` store), PWA service worker (`public/sw.js`), automatic write replay, and WebSocket-to-HTTP chat fallback keep the product alive offline and online.
- **Shared-Device Zero-Leakage Isolation:** In Indian households and coaching computer labs, siblings or batchmates routinely share a single browser. A static AST/source policy test (`src/lib/__tests__/browserKeyPolicy.test.ts`) forces **every** `sc_*` storage key in the codebase to be classified as either device-wide (zero PII) or user-ID-scoped (`accountScopedStorage.ts`), wiping transient drafts and credentials on sign-out.
- **Zero-Trust Server Authority:** Exam answer keys never touch the browser prior to submission (`questions_safe` view + `test_paper` embargo RPC). Scores, 15% marketplace commissions (in integer **paise**), and student fee ledgers are computed exclusively server-side/DB-side with idempotency keys and `SQLSTATE 40001` optimistic concurrency locks.
- **Additive-Only, Dual-Verified Database Evolution:** Every PostgreSQL change is proven twice from scratch inside an embedded real PostgreSQL engine (`@electric-sql/pglite`) across **both** incremental migrations (`supabase/migrations/`) and the idempotent fresh-project setup script (`supabase/dashboard_setup.sql`), guaranteeing zero schema drift and instant zero-downtime Vercel code rollbacks.

---

## 3. Highlights & Production Metrics

Every metric below is backed by automated CI/local gates in this repository and verified against the live `ap-south-1` PostgreSQL `17.6` production cluster:

| Engineering Dimension | Verified Metric | Proof / Verification Gate |
| :--- | :--- | :--- |
| **Automated Test Suite** | **`4,586 / 4,586` tests passing** (`458` test files, `0` failures) | `npx vitest run` + `viewCoverageSweep.test.tsx` (all `51` views × `4` roles = `204` rendered screens) |
| **PostgreSQL Row-Level Security** | **`50 / 50` `public` tables (`100%` RLS)** · **`124` `public` policies** + **`12` Storage policies** | `supabase/tests/rls/rlsNegativeAndHardening.test.ts` + live `pg_policies` audit |
| **PYQ Query Optimization** | **`822×` speedup** (`345.59 ms` `Seq Scan + Sort` → **`0.42 ms`** PGlite / **`0.225 ms`** live PG17) | Covering expression index `idx_questions_pyq_norm_stubs` (`Index Only Scan`, `Heap Fetches: 0`) — [`docs/db/query-plans.md`](./docs/db/query-plans.md) |
| **Database Schema Convergence** | **`107` additive migrations** · `848` columns · `66` triggers · **`52` `search_path`-pinned functions** | `npm run check:schema` (`0` `auth_rls_initplan`, `0` `multiple_permissive_policies`, `0` `duplicate_index`) |
| **Real-Engine DB Guard Suites** | **`6 / 6` PostgreSQL PGlite suites green** (Store money, Parent link, Embargo, Prep, User roles, RLS negative) | `npm run test:store-db`, `test:parent-link-db`, `test:embargo-db`, `test:preparation-db`, `test:user-roles-db` |
| **Production Bundle Latency** | `/api/v1/health` **`p50 = 15.8 ms`** (`257 RPS`) · `/api/v1/health/ready` **`p50 = 9.6 ms`** (`575 RPS`) | `npm run load:test` (`scripts/load-test.mjs`) against compiled `server-build/server.cjs` (`0%` error rate) |
| **Supply-Chain & Type Safety** | **`0` production vulnerabilities** (`555` packages) · **`0` TypeScript errors** · **`29` lean runtime deps** | `npm audit --omit=dev` · `npm run typecheck` (`tsc --noEmit`) |
| **UI & Public-Surface Hygiene** | **`0` unlabelled icon buttons** · **`0` leaked dev/vendor strings** on public views | `npm run check:buttons` · `npm run check:design` · `devTextHidden.test.tsx` |

---

## 4. Tech Stack

All **29 runtime `dependencies`** in [`package.json`](./package.json) are actively audited against source imports (**0 unused runtime packages**):

### Frontend & Academic Rendering
- **Core UI:** `react` (`19.0.1`), `react-dom` (`19.0.1`), `typescript` (`~5.8.2`), `vite` (`6.2.3`), `@tailwindcss/vite` (`4.1.14`), `motion` (`12.23.24`), `lucide-react` (`0.546.0`), `recharts` (`3.10.10`), `canvas-confetti` (`1.9.4`)
- **Routing & State:** Zero `react-router` bloat — deterministic `currentView` state machine in `AppContext` synced bidirectionally with `?view=` URL params, paired with `StudyContext` and WebRTC `CallContext`
- **STEM, PDF & OCR Pipeline:** `katex` (`0.18.5`, sanitized LaTeX math rendering), `pdfjs-dist` (`4.10.38`, in-app NCERT/document reader), `jspdf` (`4.2.1`, scorecard & diagnostic PDF export), `tesseract.js` (`5.1.1`, client/image OCR question scanning)

### Backend, API & Distributed State
- **Runtime & Bundling:** Node.js `>=20`, `express` (`4.21.2`), `esbuild` (`0.25.0` → single-file `dist/server.cjs` / Vercel serverless bundle via `api/index.mjs`), `compression` (`1.8.2`), `dotenv` (`17.2.3`)
- **Validation, Rate Limiting & Caching:** `zod` (`4.5.4`), `express-rate-limit` (`8.7.0`), `ioredis` (`6.0.0`, atomic Lua sliding counters, cross-instance OTP state, and L2 distributed cache paired with in-process L1 LRU in `src/server/cacheLayer.ts`), `multer` (`2.4.0`)
- **API Contract:** Versioned `/api/v1/*` routing (`X-API-Version: 1.0.0`, backwards-compatible with `/api/*`, RFC 8594 `Deprecation`/`Sunset` support) documented in [`docs/api/openapi.yaml`](./docs/api/openapi.yaml) and served live at `GET /api/v1/openapi.json`

### Database, Auth & Multi-Cloud Storage
- **Primary Data Platform:** `@supabase/supabase-js` (`2.112.4`) on **Supabase PostgreSQL `17.6`** (Supavisor transaction pooling, GoTrue Auth, Realtime channels, and 5 MIME/size-locked Storage buckets)
- **OAuth / Phone Failover & S3 Storage:** `firebase` (`11.10.0`, automatic Google OAuth & Phone OTP fallback), `@aws-sdk/client-s3` & `@aws-sdk/s3-request-presigner` (`3.1153.0`, zero-egress Backblaze B2 / Cloudflare R2 object storage via `STORAGE_PROVIDER`)

### AI Orchestration, Security & Observability
- **Multi-Provider AI Chain:** `@google/genai` (`2.4.0`) + server-side OpenAI-compatible orchestrator chaining **Groq → NVIDIA (`build.nvidia.com`) → Google Gemini → `free.ai`** with per-request time budgets (`src/lib/aiTimeBudget.ts`)
- **Telemetry, Security & Testing:** `helmet` (`8.3.0`), `cors` (`2.8.6`), `@sentry/react` (`10.73.0`), `@sentry/node` (`10.72.0`), `@vercel/speed-insights` (`2.0.0`), native `PerformanceObserver` Core Web Vitals beacon (`src/lib/webVitalsReporter.ts`), `vitest` (`4.1.11`), `@testing-library/react` (`16.3.3`), `@electric-sql/pglite` (`0.5.8`)

---

## 5. Core Features & Five-Portal Ecosystem

School-Connect unifies the entire academic preparation and campus management loop inside one multi-role workspace:

1. **Practise** on an NTA-accurate CBT engine (countdown timer, colour-coded question palette, Mark-for-Review, sectional navigation, `+4 / −1` server-scored marking).
2. **Analyse** every attempt with an AI topic-by-topic weakness diagnostic — grounded strictly in real attempt telemetry (unknown values render `—`, never fabricated constants).
3. **Revise** with spaced-repetition flashcard queues, interactive branch mind maps, formula sheets, and a hierarchical chapter → subject syllabus tracker.
4. **Read & Publish** in the **Library** (NCERT Hub + institution-scoped material) and buy/sell study books in the **Book Store**.
5. **Connect** students, parents, faculty, and registrars via real-time messaging, doubt threads, study groups, WebRTC voice/video calls, and a full campus administration console.

### Five Role-Isolated Portals & Account Models

Data is strictly isolated per user and per institution via PostgreSQL RLS and server RBAC (`src/server/rbac.ts`) — a student never sees another learner's scorecards, private chats, or another school's material.

| Surface | Portal | Capabilities |
| :--- | :--- | :--- |
| **Student** | Learner Workspace *(Independent or School-Enrolled)* | Dashboard (with integrated **Campus Card**), CBT Test Series, PYQ Explorer, Classroom Tests, NCERT & School Library, Book Store, Syllabus Tracker, 10 AI Study Tools + Connect AI Mentor, Spaced Flashcards, Mind Maps, Analytics & Heatmap, Real-Time Chat & WebRTC Calls, Friends, Study Groups, Discussion Forum, Institute Explorer |
| **Parent** | **Parental Guard** | Linked Child Live Overview, Child Syllabus Progress (live mirror of the child's own tracker), CBT Scorecards, plain-language AI Progress Guard Reports, mutual-consent child linking (`SC-STU-…`), opt-in quiet-hours notifications, family & parent↔teacher chat |
| **Teacher** | **Faculty Desk** | Today's Classes & Doubts Dashboard, My Batches, **CBT Studio** (compose/edit papers in place without wiping attempt history), Gradebook grid, Daily Attendance Register, Assignments (rubrics + file submissions + grading), Weekly Lesson Planner, Class Performance, School Library Manager, **Meri Books / Seller Panel** |
| **Institution Admin** | **Registrar Campus Console** | Live Roster Dashboard, Student Enrollment/Batch-Move (`SC-STU-…`), Faculty Roster & Designations (`SC-TCH-…`), Batch Management, Campus Examinations, Master Attendance, Weekly Timetable Grid, Public Institute Listing Editor, Join Request Approvals, Custom Exams & Classes Catalog, Immutable Activity Audit Log, Embedded School Tools |
| **Platform Admin** | **Control Room** (`?view=admin-console`, verified via `PLATFORM_ADMIN_EMAILS`) | 6 operational domains / 14 modules: **Overview · People** *(Users & Roles, Institutes, Family & Links, Listing Approvals)* **· Learning** *(Curriculum, Question Bank, Test Studio, Study Library)* **· Communications** *(Notices)* **· Operations** *(Store & Payments, Review Moderation, Action Audit)* **· Insights** *(Platform Analytics, System Health)* |

**Account Types & Designation Routing:**
- **Independent** — Self-studying aspirants, parents, or independent educators/authors.
- **Institution** — Schools, coaching institutes, and tuition centers enrolling learners/faculty via validated **School-Connect IDs** (`SC-STU-…`, `SC-PAR-…`, `SC-TCH-…`, `SC-INS-…`) or one-click **Join Requests** from public institute profiles.
- **Staff Designations** — Principal, Vice-Principal, PGT, TGT, etc. Portal routing follows *capability & designation*, not just a flat role label: teaching designations open the **Faculty Desk**, administrative designations open the **Registrar Campus Console**, and dual-capability principals can access both (see [`docs/INDEPENDENT_TEACHER.md`](./docs/INDEPENDENT_TEACHER.md)).

---

### Supported Exams, Classes & Dual-Track Visibility

Designed around the exams Indian students actually sit — keeping the onboarding picker clean rather than overwhelming a Class 6 learner:

- **Supported Tracks:** **Boards** *(CBSE / State, Class 1–12)* · **JEE Main** · **JEE Advanced** · **WBJEE** · **NEET UG** · **CUET UG** · **NDA / CDS** · **Other** *(legacy `CBSE Class 10/11/12`, `SSC CGL`, `UPSC CSE` profiles & papers continue resolving seamlessly)*.
- **Class Spectrum:** **Class 1 → Class 12**, **Dropper Batch**, and **Graduate / Other** across **Physics, Chemistry, Mathematics, and Biology** (plus additive institution-defined exams/classes).
- **Track Scoping (`src/lib/trackRules.ts`):** School-linked learners receive their institution's Library uploads and **Classroom Tests**; independent competitive aspirants receive the exam-scoped **PYQ Bank** and mock series (PYQs are automatically hidden for school-only Classes 1–8 and teacher views).

---

### Deep-Dive Feature Breakdown

<details>
<summary><strong>🎓 Student Portal — All 21 Screens & Workflows (Click to expand)</strong></summary>

| Screen | What It Does |
| :--- | :--- |
| **Dashboard** | Streaks, daily challenges, recent accuracy, due revisions, and performance trends. Every metric is derived from real attempts — unknown values display `—`, never synthetic placeholders. |
| **Campus Card *(in Dashboard)*** | For school-linked learners: live attendance, today's timetable periods, due homework, and assignment marks surfaced directly inside the home dashboard. |
| **Study Hub** | Chapter/topic workspace with built-in Pomodoro timer across two tabs: **Explore** (catalog) and **Meri Study** (enrolled/purchased shelf). |
| **Library** | **NCERT Hub** (`Class → Book → Chapter → In-App PDF`) + **School Library** (institution-private teacher/admin uploads). |
| **Book Store** | Free & paid study books published by verified teachers and institutes. **Buy once, read forever** — purchased content remains in **My Books** even if a seller later unpublishes or deletes the listing. Buyer-verified star ratings only. |
| **Revise & Flashcards** | Spaced-repetition queue auto-populated from weak CBT topics and AI study sessions with live due counters. |
| **Mind Maps** | Interactive topic branch mapper where node labels and branch metadata stay bidirectionally synchronized. |
| **Previous Year Questions (PYQs)** | Sub-millisecond filtering across exam, year, subject, and chapter; topic-wise practice, instant AI step-by-step breakdown, and one-tap bookmarking. |
| **Classroom Tests** | Private school/batch assessments visible exclusively to enrolled institution students. |
| **CBT Test Series** | Full-length mocks, chapter tests, PYQ papers, AI booster drills, and scheduled institution exams in an authentic NTA interface (Answered / Not Answered / Marked for Review / Not Visited palette, Save & Next, Clear Response, sectional tabs). |
| **CBT Live Scoring & Diagnostics** | Server-authoritative grading (`POST /api/tests/:testId/submit`); negative marking travels with each paper (clamped `0–10`). Generates post-test AI weakness analysis while preserving the scorecard cleanly if AI providers are unreachable. |
| **Syllabus Tracker** | Topic-level completion checkmarks rolling up to chapter and subject percentages — mirrored live to linked parents. |
| **My Tests History** | Full attempt archive with itemized scorecards and solution snapshots. |
| **Bookmark Questions** | Personal notes + custom tags + custom practice-set builder from saved questions. |
| **Daily Goals** | Clean today-only checklist (yesterday's unfinished tasks never pile up as synthetic debt). |
| **Analytics & Readiness** | Subject accuracy curves, attempt velocity, GitHub-style study heatmap calendar, and exam readiness index. |
| **AI Tools + Connect AI** | 10 specialized study generators (`/?view=ai-tools`) plus the context-aware floating **Connect AI** mentor. |
| **Real-Time Chat & Calls** | WhatsApp-grade messenger: DMs, class groups, doubt threads, media/formula/question attachments, voice notes, emoji reactions, reply/edit/recall, typing & presence indicators, and global **WebRTC voice/video calls**. |
| **Friends & Study Groups** | Connect via `SC-STU-…` IDs with request badges; form collaborative study groups backed by live group channels. |
| **Discussion Forum & Explore Institutes** | Moderated community Q&A threads + public institute discovery directory (works signed-out) with verified reviews, join requests, and WhatsApp enquiry handoff. |

</details>

#### Parent Portal (Parental Guard)
- **Mutual-Consent Linking Only:** A parent sends a link request quoting `SC-STU-…`; **the student must explicitly approve** (`scripts/check-parent-link-guard.mjs` proves at the PostgreSQL trigger level that no client call can self-grant `linked_child_ids`). Full cancel, reject, unlink, and zero-logout refresh flows included.
- **Zero-Duplicate Live Telemetry:** Reads the child's actual syllabus tracker, CBT scorecards, and plain-language **AI Progress Guard** weak-topic briefings (parents are blocked from sitting CBTs on a child's behalf).

#### Teacher (Faculty Desk) & Institution Admin (Registrar Console)
- **Faculty Desk:** Real batch rosters, **CBT Studio** (in-place paper editing without resetting historical student attempts), Gradebook matrix, single-row-per-student-per-day Attendance Register, rubric-backed Assignments with real file submissions, Weekly Lesson Board, School Library publishing, and **Meri Books** seller earnings/payout ledger.
- **Registrar Campus Console — Purpose-Built Per-Tab Pagination:** Every console tab paginates to its exact row geometry (`8` papers, `8` results, `10` students, `10` faculty, `9` batches, `10` attendance rows, `14` audit events) with explicit range headers (`1–10 of 195 students`) and real Previous/Next controls — eliminating the legacy `.table-scroll { max-height: 262px }` 4-row crop (see [`docs/CONSOLE_PAGING.md`](./docs/CONSOLE_PAGING.md)).

#### Fault-Tolerant Multi-Provider AI & 10 Study Tools (`/?view=ai-tools`)
All provider keys (`GROQ_API_KEY`, `NVIDIA_API_KEY`, `GEMINI_API_KEY`, `FREEAI_API_KEY`) remain strictly **server-side**:
- **Text Chain (`AI_PROVIDER_ORDER`):** `Groq → NVIDIA (build.nvidia.com) → Gemini → free.ai`
- **Vision / Image Doubt Chain:** `Groq → Gemini → free.ai → NVIDIA` (automatically skipping text-only models)
- **10 Specialized Generators:** **Explain** *(LaTeX + Markdown)* · **Note Taker** · **Summary** · **Flashcards** *(one-click save to deck)* · **Interactive MCQ Quiz** · **Step-by-Step Solve** · **Exam Questions + Key** · **Formula Sheet** · **Mnemonics** *(Hinglish/English/हिंदी)* · **Explain Like I'm 5** — with profile-derived Subject/Class defaults, `.txt` export, and **Sunen** TTS read-aloud.
- **Honest Degradation:** If every upstream LLM is down or rate-limited, endpoints return a deterministic structured fallback with an explicit `note` — never an empty `200 OK` or infinite spinner ([`docs/AI_PROVIDER_CHAIN.md`](./docs/AI_PROVIDER_CHAIN.md)).

#### Zero-Pollution In-Browser Demo School (`v2.1.11`)
There is **no public anonymous demo login** — authorized accounts (`DEMO_ACCESS_EMAILS`, `demo_access_grants`, or platform admins) unlock **Load Demo School** inside the sidebar:
- Synthesizes a realistic **349-profile campus in ~15 ms directly in browser memory** (`src/lib/demoSchool.ts` + `src/lib/demoLocalStore.ts`): `195` students across `13` sections (Classes 6–12), `24` faculty, `130` parents, `58` assignments, `600` submissions, `726` marks, `15` chat channels, `180` PYQs, and `4` public institute listings.
- **Zero Supabase Writes:** Switch live across **Principal · Teacher · Student · Parent** lenses under a dedicated violet isolation banner while your real account stays untouched; one click on **Remove** wipes the sandbox cleanly ([`docs/DEMO_SCHOOL_DATASET.md`](./docs/DEMO_SCHOOL_DATASET.md)). Legacy DB demo rows from older releases are purged safely via [`supabase/DELETE_DEMO_DATA.sql`](./supabase/DELETE_DEMO_DATA.sql) (`npm run check:demo-purge`).

---

## 6. Security & Compliance Posture

Security is enforced in depth across **Edge/Browser**, **Express Middleware**, and **PostgreSQL 17 RLS** — audited line-by-line against the **OWASP Top 10** in [`docs/security/owasp-audit.md`](./docs/security/owasp-audit.md).

| Security Control | Implementation Details | Source / Verification |
| :--- | :--- | :--- |
| **JWT Claim & Offline Verification** | Enforces `alg === 'HS256'` (blocks `alg: "none"`), mandatory `exp`, `nbf`, `iat`, `iss`, and `aud: 'authenticated'` via `crypto.timingSafeEqual`, plus mid-session country & subnet+device hijack anomaly detection (`assessSessionAnomaly`). | `src/server/jwtValidation.ts`, `server.ts` |
| **HttpOnly Sessions & Double-Submit CSRF** | `scs1.` HMAC-signed `HttpOnly; SameSite=Lax; Secure` session cookies (`sc_session`, `/api/auth`-scoped `sc_refresh`) paired with `Origin`/`Referer` checks and constant-time `sc_csrf` ↔ `X-CSRF-Token` verification. | `src/server/sessionCookie.ts`, `src/server/csrfProtection.ts` |
| **SSRF & DNS-Rebinding Guard** | Outbound server fetches require `https:`, reject embedded credentials, block loopback (`127.0.0.0/8`, `::1`), RFC1918 (`10/8`, `172.16/12`, `192.168/16`), cloud metadata (`169.254.169.254`), CGNAT, and IPv4-mapped IPv6 (`::ffff:127.0.0.1`), and pre-resolve DNS `A`/`AAAA` records with `redirect: 'error'`. | `src/server/ssrfGuard.ts` |
| **Route-Aware Payload & XSS Guard** | Enforces `100 KB` default JSON body cap (`413 PAYLOAD_TOO_LARGE`, expanding to `10 MB` only on `/api/ai/*` & upload routes), `415` `Content-Type` checks, prototype-pollution filtering, and null-byte / `<script>` / `javascript:` stripping that preserves LaTeX `<` and `>` math inequalities. | `src/server/requestSanitizer.ts` |
| **100% Static Route Hardening** | Automated AST/regex guard fails CI if **any** `app.(get\|post\|put\|patch\|delete)` route in `server.ts` lacks an explicit rate limiter or `requireAppAuth` / `requireAdminAuth` / `requireServiceAuth` guard. | `src/server/__tests__/routeHardening.test.ts` |
| **Bot & Brute-Force Defense** | IPv6-normalized (`ipKeyGenerator`) composite IP + identifier rate limiters across login, OTP, password reset, and support endpoints, backed by **Cloudflare Turnstile** verification and DB-level `public.rpc_rate_limits`. | `src/server/turnstile.ts`, `src/server/core.ts` |
| **PostgreSQL 17 RLS & Storage Lock** | `50/50` tables RLS-enabled (`124` policies), `52/52` functions pinned with `SET search_path = public, pg_temp`, magic-byte upload screening (`src/lib/uploadGuard.ts`), and `5` Storage buckets locked with MIME allowlists + byte caps + folder-UID policies. | `supabase/migrations/20261107120000_faang_phase_a_db_hardening.sql` |
| **PII-Redacted Logs & Immutable Audit** | Recursive logger scrubber masks emails (`s***@school.edu`), phone numbers, Bearer/`scs1.`/JWT tokens, passwords, and OTPs before stdout/Sentry emission. Sensitive DB mutations auto-record to `public.audit_logs` with 90-day archival to `public.audit_logs_archive`. | `src/server/logger.ts`, `archive_expired_audit_logs()` |
| **GDPR (Art. 15/17/20) & India DPDP** | Self-service portable JSON data export (`GET /api/v1/account/data-export`), 30-day soft-erasure scheduling with immediate multi-session revocation (`POST /api/v1/account/soft-delete-request`), `sync_soft_delete_columns()` triggers, region-aware analytics opt-in banner, and bilingual legal pages (`English` + `हिंदी`). | `src/server/gdprRoutes.ts`, `src/lib/analytics.ts` |

### Operational & Security Runbooks

| Guide | Purpose |
| :--- | :--- |
| [`MANUAL_ACTIONS.md`](./MANUAL_ACTIONS.md) | **Read first before release:** credential rotation/restrictions, Supabase Auth dashboard settings, backups, Vercel env vars, CI workflow activation |
| [`docs/security/owasp-audit.md`](./docs/security/owasp-audit.md) | Full OWASP Top 10 (A01–A10) control matrix mapped to source files, SQL migrations, and Vitest suites |
| [`docs/ops/runbook.md`](./docs/ops/runbook.md) & [`disaster-recovery.md`](./docs/ops/disaster-recovery.md) | SEV-1–SEV-4 incident playbooks, kill switches, Supavisor recovery, PITR restore, and [`postmortem-template.md`](./docs/ops/postmortem-template.md) |
| [`TESTING_CHECKLIST.md`](./TESTING_CHECKLIST.md) | Step-by-step pre-merge & post-deploy verification checklist |
| [`MONITORING.md`](./MONITORING.md) & [`COST-PROTECTION.md`](./COST-PROTECTION.md) | Sentry DSN/source-map setup, Better Stack / UptimeRobot probes, and hard cloud/AI spend caps |

---

## 7. Project Architecture, Folder Structure & Setup

### High-Level System Topology

```text
┌──────────────────────────────────────────────────────────────────────────────────────┐
│                        CLIENT — React 19 + Vite 6 + Tailwind 4                       │
│  AppContext (?view=) · KaTeX · PDF.js · PWA Service Worker (sw.js) · Web Vitals      │
│         │                                                        │                   │
│  component ─► AppContext ─► dataService ─► [ demoLocalStore | Supabase | localCache ]│
└─────────┼────────────────────────────────────────────────────────┼───────────────────┘
          │ HTTPS + HttpOnly Cookie (sc_session)                   │ Anon JWT (PostgREST
          │ + Double-Submit X-CSRF-Token                           │ + Realtime + WebRTC)
          ▼                                                        ▼
┌─────────────────────────────────────────────┐    ┌───────────────────────────────────┐
│   EDGE & API — Express 4 (`server.ts`)      │    │  SUPABASE (`ap-south-1`, PG 17.6) │
│  • /api/v1/* Versioning & OpenAPI 3.1       │    │  • 50 Tables (100% RLS, 124 Pol.) │
│  • Helmet CSP, CORS, CSRF & 100KB Sanitizer │───►│  • 52 search_path-Pinned RPCs     │
│  • Offline/Online JWT + Session Anomaly     │    │  • Optimistic Locking (version)   │
│  • RBAC, SSRF Guard, Turnstile & Fraud Caps │    │  • 5 MIME/Size-Capped Buckets     │
│  • Webhook HMAC + 5m Replay + Retry / DLQ   │    │  • audit_logs + 90d Cold Archive  │
└─────────┬───────────────────────┬───────────┘    └───────────────────────────────────┘
          │                       │
          ▼                       ▼
┌─────────────────────────┐    ┌───────────────────────────────────────────────────────┐
│  UPSTASH REDIS (`L2`)   │    │  EXTERNAL PROVIDERS (Server-Side Only, Circuit-Broken)│
│  • Atomic Lua Rate Lim. │    │  • AI Chain: Groq ─► NVIDIA ─► Gemini ─► free.ai      │
│  • Cross-Instance OTPs  │    │  • Object Storage: Supabase Storage / Backblaze B2    │
│  • 72h Webhook Idemp.   │    │  • Comms & Auth: Brevo SMTP, Twilio/2Factor, Firebase │
│  • L1 LRU + L2 KV Cache │    │  • Telemetry: Sentry (Node + Browser), PostHog/GA4    │
└─────────────────────────┘    └───────────────────────────────────────────────────────┘
```

### Repository Folder Structure

```text
School-Connect-4/
├── server.ts                  # Express entrypoint & middleware pipeline (bundled to dist/server.cjs)
├── api/index.mjs              # Vercel Serverless Function adapter
├── src/
│   ├── server/                # Enterprise backend modules:
│   │   ├── csrfProtection.ts  #   Double-submit CSRF cookie + X-CSRF-Token + Origin guard
│   │   ├── ssrfGuard.ts       #   Private-IP, cloud-metadata & DNS-rebinding outbound blocker
│   │   ├── jwtValidation.ts   #   HS256 claim validator + device/country session anomaly detector
│   │   ├── rbac.ts            #   5-role granular permission matrix & Express guards
│   │   ├── requestSanitizer.ts#   100KB/10MB route-aware cap + LaTeX-safe XSS sanitizer
│   │   ├── webhookSecurity.ts #   Raw-body HMAC-SHA256, 5m replay window & 72h KV idempotency
│   │   ├── cacheLayer.ts      #   Two-tier L1 LRU + L2 Redis cache with namespace invalidation
│   │   ├── pagination.ts      #   Base64url cursor pagination (strict <=100/page cap)
│   │   ├── queue.ts           #   Retry-backoff background queue + bounded Dead-Letter Queue (DLQ)
│   │   ├── observability.ts   #   p50/p95/p99 APM ring buffer + /api/v1/telemetry/vitals receiver
│   │   ├── operationalControls.ts # MAINTENANCE_MODE (503) & deterministic % feature flags (FF_*)
│   │   ├── fraudPrevention.ts #   Disposable email blocklist, payment/refund velocity & AI cap
│   │   ├── gdprRoutes.ts      #   GDPR Art. 15/17/20 & DPDP data export + 30d soft-erasure
│   │   └── __tests__/         #   Backend security, route-hardening, atomic-counter & FAANG suites
│   ├── features/              # Domain-sliced modules (auth, forum, chat, ai-tutor, admin)
│   ├── shared/                # Reusable hooks, resilient HTTP client & UI primitives
│   ├── services/              # ONLY client layer allowed to talk to Supabase/API/storage
│   ├── context/               # AppContext (session + ?view=), StudyContext, CallContext (WebRTC)
│   ├── components/            # Role & domain views (dashboard, pyq, test-engine, chat, store, admin…)
│   ├── constants/ & hooks/    # Centralized rate-limit/route/storage constants & async/draft hooks
│   └── lib/                   # Pure utilities: config, trackRules, demoSchool, mathSanitize, webVitals
├── supabase/
│   ├── migrations/            # 107 strictly additive SQL migrations (schema + RLS + indexes + RPCs)
│   ├── rollbacks/             # Paired reversible *.rollback.sql scripts
│   ├── dashboard_setup.sql    # Idempotent single-paste fresh-project setup (synced with setup_part1..4)
│   ├── DELETE_DEMO_DATA.sql   # Verified zero-residue purge for legacy demo rows
│   └── tests/rls/             # Real-PostgreSQL (PGlite) negative RLS & optimistic-lock test suite
├── books/ & scripts/bookgen/  # Print-ready A4 PDF curriculum typesetter (Classes 1–12)
├── scripts/                   # Schema drift/convergence auditors, load-test.mjs, button/design guards
├── public/                    # Standalone landing.html, PWA sw.js, manifest, OG banners
└── docs/                      # 90+ architecture, OpenAPI 3.1, ERD, OWASP, DR & runbook docs
```

---

### Quick Start & Local Development

```bash
# 1. Install locked dependencies (requires Node.js >= 20; see .nvmrc)
npm ci

# 2. Configure local environment (runs 100% zero-config in local mode if left blank!)
cp .env.development.example .env.local

# 3. Start full-stack dev server on http://0.0.0.0:3000
npm run preview    # Resilient supervisor wrapper (auto-heals crashes, safe for cloud sandboxes)
npm run dev        # Direct tsx server.ts (Vite HMR middleware + Express API)

# 4. Type-check, test, and build for production
npm run typecheck  # tsc --noEmit
npm test           # Full Vitest suite
npm run build      # Vite SPA + esbuild server -> dist/
npm start          # NODE_ENV=production node dist/server.cjs
```

#### `npm run preview` vs `npm run dev`
`npm run preview` (`scripts/preview.sh`) wraps the dev server for cloud sandboxes and containers where `node_modules` may not persist across snapshots: it installs packages only when missing/stale, restarts on transient crashes, halts after 5 rapid failures to avoid crash loops, and refuses duplicate port bindings. Use `npm run dev` when managing the process directly. Neither is a production server — always ship `npm run build` + `npm start` (or Vercel).

#### Two Storage Modes (`src/lib/config.ts`)

| Mode | Trigger Condition | Authentication | Persistence |
| :--- | :--- | :--- | :--- |
| **`supabase`** | `VITE_SUPABASE_URL` + `VITE_SUPABASE_ANON_KEY` set at build time *(or served via `GET /api/public-config`)* | Supabase Auth + Google OAuth (with automatic Firebase fallback) + Email/Phone OTP | Supabase PostgreSQL + Realtime (`localStorage` acts as offline cache) |
| **`local`** | Either variable omitted | On-device accounts | `localStorage` + `IndexedDB` + cross-tab `BroadcastChannel` |

#### Production Deployment Rules (Do Not Skip)
- **Strict Dev vs Prod Separation:** Never point local development or tests at your live Production Supabase project. Keep `.env.production.example` secrets exclusively in **Vercel → Settings → Environment Variables (Production)**.
- **Client Bundle Boundary (`VITE_*`):** Variables prefixed `VITE_` are compiled into public browser JS. **Never** prefix `SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`, `GROQ_API_KEY`, `NVIDIA_API_KEY`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, `TURNSTILE_SECRET_KEY`, `APP_SESSION_SECRET`, or `REDIS_URL` with `VITE_`.
- **Mandatory on Vercel (`APP_SESSION_SECRET` + `REDIS_URL`):** Set a 48-byte `APP_SESSION_SECRET` (`openssl rand -hex 48`) so serverless cold starts never invalidate `scs1.` cookies, and configure a server-only TCP `REDIS_URL` (`rediss://...`, e.g., Upstash Redis) so OTPs, rate limits, and webhook idempotency keys are shared atomically across Vercel function instances (see [`docs/DEPLOY_CHECKLIST.md`](./docs/DEPLOY_CHECKLIST.md)).
- **Dev-Only Endpoints Locked in Prod:** `/download`, `/download/file` (`ENABLE_SOURCE_DOWNLOAD=true`), and `/api/dev-login` (`DEV_TEST_EMAIL` / `DEV_TEST_PASSWORD` in git-ignored `.env.local`) are hard-gated off when `NODE_ENV=production`.
- **Zero-Card Large Book Storage:** When PDFs outgrow Supabase's 1 GB free tier, set `STORAGE_PROVIDER=b2` + `B2_*` to route new uploads seamlessly to Backblaze B2 without touching UI code ([`docs/B2_SETUP.md`](./docs/B2_SETUP.md), [`docs/STORAGE_NO_CARD.md`](./docs/STORAGE_NO_CARD.md)).

<details>
<summary><strong>🔗 Useful Application & Operational URLs (Click to expand)</strong></summary>

| Path / Endpoint | Description |
| :--- | :--- |
| `/` · `/landing.html` | Main SPA (login if signed out) · Standalone zero-build marketing landing page |
| `/?view=dashboard` | Role-routed home workspace (students cannot open `teacher-portal` or `institution-portal`) |
| `/?view=ncert` · `/?view=book-store` · `/?view=seller-panel` | NCERT & School Library · Global Book Store · Teacher/Institute Seller Panel |
| `/?view=institutes` · `/?view=institute-profile&ins=…` | Public Institute Directory & verified campus profile (accessible signed-out) |
| `/?view=admin-console` | Platform Admin Control Room (server-verified against `PLATFORM_ADMIN_EMAILS`) |
| `/?view=privacy` · `tos` · `contact` · `refund` | Public bilingual legal pages (`English` + `हिंदी` toggle in header) |
| `GET /api/v1/health` · `GET /api/v1/health/ready` | Liveness + build SHA + APM percentiles + DLQ stats · Cached 15s deep readiness probe (KV + DB) |
| `GET /api/v1/openapi.json` · `GET /api/v1/csrf-token` | Machine-readable OpenAPI 3.1 specification · Double-submit CSRF cookie & token issuer |
| `GET /api/v1/account/data-export` · `POST .../soft-delete-request` | Self-service GDPR / India DPDP data portability export & 30-day soft-erasure |
| `GET /api/public-config` · `GET /api/ai/status` | Safe public runtime config · AI provider chain health & redacted last errors |
| `GET /api/auth/diagnostics` · `GET /api/auth/google-check` | Non-sending auth channel readiness audit · Live Google OAuth route verdict |

</details>

<details>
<summary><strong>🛠️ Complete Verification, Database & Release Commands (Click to expand)</strong></summary>

```bash
npm run dev                  # tsx server.ts (Vite middleware + Express API)
npm run preview              # Supervised dev server for cloud workspaces
npm run build                # Vite client + esbuild server -> dist/
npm run build:vercel         # Client -> dist/, server -> server-build/server.cjs
npm run typecheck            # Strict tsc --noEmit (alias: npm run lint)
npm test                     # Full Vitest unit/integration/component suite
npm run load:test            # Native fetch p50/p95/p99 & error-rate SLO benchmark
npm run check:schema         # Drift audit + setup coverage + dual-path PGlite SQL convergence + linter
npm run check:sql-applies    # Proves dashboard_setup.sql & all 107 migrations apply twice & match
npm run sync:setup-sql       # Syncs supabase/setup/setup_part1..4.sql from dashboard_setup.sql
npm run check:chat           # Verifies chat schema & Realtime publication
npm run check:design         # Audits design tokens against compiled CSS
npm run check:buttons        # Enforces raw <button> ratchet & zero unlabelled icon controls
npm run check:demo-purge     # Proves DELETE_DEMO_DATA.sql deletes all demo rows & keeps all real rows
npm run check:commit-identity# Ensures commits match Vercel Hobby owner author gate
npm run test:store-db        # Real-Postgres Book Store money, 15% fee, rating & payout invariants
npm run test:parent-link-db  # Real-Postgres parent<->child mutual-consent trigger invariants
npm run test:designation-db  # Real-Postgres staff designation capability lock
npm run test:embargo-db      # Real-Postgres scheduled exam paper embargo & answer-key isolation
npm run test:preparation-db  # Real-Postgres preparation records sync & tombstone invariants
npm run test:user-roles-db   # Real-Postgres security_invoker user_roles view & privilege checks
npm run audit:teacher        # Exhaustive teacher-account end-to-end audit (~13 min)
npm run legal:export         # Exports src/data/legalContent*.ts -> docs/legal/*.md
```

**Release & Rollback Versioning ([`docs/VERSIONING.md`](./docs/VERSIONING.md)):** Every milestone is an annotated Git tag on `main` (`v1.0.0` → `v2.0.0` → `v2.1.6` browser demo + purge → `v2.1.9` hero personas → `v2.1.10` account isolation → **`v2.1.11`** per-tab console paging + **Phases A–I FAANG Production Hardening**). Because all SQL migrations obey `scripts/check-additive-sql.mjs`, rolling back application code on Vercel is instant and non-destructive.

</details>

<details>
<summary><strong>📚 Full Documentation Index (90+ Engineering Docs — Click to expand)</strong></summary>

| Document | Scope |
| :--- | :--- |
| [`ARCHITECTURE.md`](./ARCHITECTURE.md) · [`CONTRIBUTING.md`](./CONTRIBUTING.md) | End-to-end topology, layered server modules, dual-path SQL workflow, and PR guardrails |
| [`docs/api/openapi.yaml`](./docs/api/openapi.yaml) · [`docs/db/erd.md`](./docs/db/erd.md) | OpenAPI 3.1 REST contract · Mermaid ERD & 50-table PostgreSQL domain inventory |
| [`docs/db/query-plans.md`](./docs/db/query-plans.md) · [`docs/db/functions.md`](./docs/db/functions.md) | `EXPLAIN (ANALYZE, BUFFERS)` before/after benchmarks · All 52 `search_path`-pinned SQL RPCs |
| [`docs/security/rls-policies.md`](./docs/security/rls-policies.md) · [`owasp-audit.md`](./docs/security/owasp-audit.md) | Table-by-table RLS policy catalog · Complete OWASP Top 10 security audit |
| [`docs/ops/runbook.md`](./docs/ops/runbook.md) · [`disaster-recovery.md`](./docs/ops/disaster-recovery.md) | Incident triage, kill switches, DLQ recovery, RPO/RTO targets, and PITR restore runbook |
| [`docs/README.md`](./docs/README.md) · [`docs/INFRASTRUCTURE.md`](./docs/INFRASTRUCTURE.md) | Master index of 90+ docs · Environment variables, deploy targets, and failure modes |
| [`docs/LIBRARY_AND_STORE.md`](./docs/LIBRARY_AND_STORE.md) · [`INSTITUTE_DISCOVERY.md`](./docs/INSTITUTE_DISCOVERY.md) | Unified Library/Store/Study model · Public directory, join requests & verified reviews |
| [`docs/CBT_STUDIO_PLAN.md`](./docs/CBT_STUDIO_PLAN.md) · [`TEACHER_PORTAL_GRADEBOOK.md`](./docs/TEACHER_PORTAL_GRADEBOOK.md) | Exam authoring/scoring pipeline · Faculty Desk architecture |
| [`docs/AI_PROVIDER_CHAIN.md`](./docs/AI_PROVIDER_CHAIN.md) · [`AI_STUDY_TOOLS.md`](./docs/AI_STUDY_TOOLS.md) | Multi-LLM failover orchestration, token/latency budgets & math formatting |
| [`SECURITY.md`](./SECURITY.md) · [`CLAUDE.md`](./CLAUDE.md) · [`KNOWN_ISSUES.md`](./KNOWN_ISSUES.md) | Threat model · Invariants for coding agents · Tracked follow-ups |

</details>

---

## 8. Cost Engineering, Fraud Prevention & Operational Controls

Running AI tutoring, SMS/email OTPs, and marketplace checkouts on a student/startup budget requires hard unit-economics guardrails in code — not wishful thinking after an invoice arrives:

- **Three-Tier AI Spend Circuit Breakers:**
  1. **Per-User Sliding Quotas (`src/server/aiUserRateLimit.ts`):** Caps every authenticated user at **`10 AI calls / minute`** and **`100 AI calls / day`** by default (configurable via `AI_USER_CALLS_PER_MIN` / `AI_USER_CALLS_PER_DAY`).
  2. **Global Daily Fleet Ceiling (`src/server/fraudPrevention.ts`):** Trips an automatic platform-wide circuit breaker (`AI_GLOBAL_DAILY_REQUEST_LIMIT`, default `50,000/day`) before runaway traffic can exhaust paid API credits.
  3. **Vendor Billing Caps ([`COST-PROTECTION.md`](./COST-PROTECTION.md)):** Hard `$10–$20` monthly spend limits across LLM providers, Vercel Spend Management, and Supabase spend controls, plus shared PYQ solution caching (`ai_pyq_cache`).
- **Payment Integrity, Velocity & Abuse Guards:**
  - Integer **paise** accounting with a frozen **15% platform commission** (`PLATFORM_FEE_PCT`) verified by PostgreSQL triggers (`npm run test:store-db`).
  - Per-user checkout velocity cap (**`5 attempts / 10 minutes`**) and automated refund-abuse review flagging (`checkRefundAbuseEligibility` in `src/server/fraudPrevention.ts`).
  - **Bank-Grade Webhook Pipeline (`src/server/webhookSecurity.ts`):** Raw-body `HMAC-SHA256` signature verification, **5-minute replay-window enforcement**, **72-hour KV idempotency deduplication**, exponential-backoff retries, and a bounded **Dead-Letter Queue (`DLQ`)** (`src/server/queue.ts`) so transient DB blips never drop or double-credit a settlement.
- **Signup Hygiene & Zero-Deploy Kill Switches (`src/server/operationalControls.ts`):**
  - Blocks disposable/throwaway email domains at signup (`isDisposableEmailAddress`) and enforces OTP resend cooldowns.
  - Deterministic percentage **Feature Flags** (`FF_AI_TUTOR_ENABLED`, `FF_PAYMENTS_CHECKOUT_ENABLED`, `FF_FORUM_WRITES_ENABLED`, `FF_NEW_SIGNUPS_ENABLED`, `FF_GDPR_SELF_SERVICE_ENABLED`) and a one-variable **`MAINTENANCE_MODE=true`** switch returning `503 Service Unavailable` + `Retry-After: 300` while keeping `/api/v1/health` and `/api/v1/health/ready` live for uptime probes.

---

## 9. Author's Note & Architectural Trade-Offs

`School-Connect` was built solo by a **B.Tech student** who refused to treat "student project" as an excuse for fragile auth, leaky multi-tenancy, unindexed sequential scans, or happy-path-only demos. Several deliberate trade-offs shape the codebase:

- **Dual `supabase` / `local` Runtime (`src/services/dataService.ts`):** Every workflow runs against Supabase PostgreSQL 17 + RLS in production *and* against an in-browser store when unconfigured or offline — keeping contributor onboarding at zero-setup while letting hostel students keep studying through network blackouts.
- **Feature-First Slices Alongside Battle-Tested Services (`src/features/*`, `src/shared/*`, `src/services/*`):** Newer domain slices (auth validation, forum search, channel read cursors, AI latency telemetry, admin health probes) live cleanly under `src/features/` and `src/shared/`, while `src/services/` preserves stable contracts across all `4,586` tests.
- **Real PostgreSQL in Unit Tests (`@electric-sql/pglite`):** Instead of mocking SQL strings and hoping RLS works in production, `npm run check:schema` and the six `test:*-db` suites boot an embedded PostgreSQL engine and prove policies, triggers, embargoes, and money rules against real SQL execution.

Known rough edges and planned enhancements are tracked transparently in [`KNOWN_ISSUES.md`](./KNOWN_ISSUES.md).

<div align="center">

---

> **"Built with unreasonable standards on purpose. Because 'it works on my machine' was never the goal."**

**[Live Platform](https://school-connect-4-bvtv.vercel.app)** · **[Public Landing Page](https://school-connect-4-bvtv.vercel.app/landing.html)** · **[Report an Issue](https://github.com/cxxa4673-ux/School-Connect-4/issues)**

</div>
