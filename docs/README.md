# Docs index

Everything in this folder, grouped by what you are trying to do.

**Status marks:** ✅ describes the shipped product · 📝 plan (not built, or partly) · 🗄 historical record (explains *why*, not *what is*). Files in `reports/` are session logs — when a report and the code disagree, **the code wins**.

Last swept against the code at **v2.1.11**.

---

## Start here

| Doc | What it gives you |
| --- | --- |
| [ARCHITECTURE.md](ARCHITECTURE.md) ✅ | How the app fits together: request lifecycle, data flow, auth channels, AI layer, views/roles, security model, tests |
| [INFRASTRUCTURE.md](INFRASTRUCTURE.md) ✅ | Deploy targets, every env var group, what breaks when something is missing, post-deploy checks |
| [DEPLOY_CHECKLIST.md](DEPLOY_CHECKLIST.md) ✅ | Production go-live checklist + the Vercel release gate |
| [VERSIONING.md](VERSIONING.md) ✅ | Release = git tag; rollback commands; additive-only migrations |
| [../SECURITY.md](../SECURITY.md) ✅ | Threat model and rules that must not be weakened |
| [PROJECT_ACCEPTANCE_CRITERIA.md](PROJECT_ACCEPTANCE_CRITERIA.md) ✅ | The project-level baseline every change must still satisfy |
| [../CLAUDE.md](../CLAUDE.md) ✅ | Rules for AI coding agents (routing, schema, secrets, PR notes) |

## Product — how it works today

| Doc | What it covers |
| --- | --- |
| [LIBRARY_AND_STORE.md](LIBRARY_AND_STORE.md) ✅ | Library → Book Store → Study: one shelf, three doors. NCERT Hub, School Library, free/paid books, ratings, seller panel, payouts, mobile bottom bar |
| [INSTITUTE_DISCOVERY.md](INSTITUTE_DISCOVERY.md) ✅ | Public institute directory: profile → review → approval, search/filters, Join Request → auto-enroll, verified reviews, honest failure states |
| [DEMO_SCHOOL_PLAN.md](DEMO_SCHOOL_PLAN.md) ✅ | The one-button Demo school: four lenses, who may load it, what it deletes. **v2.1.6:** built in the browser, no Supabase writes |
| [DEMO_SCHOOL_DATASET.md](DEMO_SCHOOL_DATASET.md) ✅ | Exactly what is inside the demo (195 students / 13 sections / 24 staff / 130 parents, register, timetable, coursework, marks, chat) |
| [TEACHER_PORTAL_GRADEBOOK.md](TEACHER_PORTAL_GRADEBOOK.md) ✅ | Faculty desk: design layer, tabs (Batches, CBT Studio, Gradebook, Attendance, Assignments, Lesson plans, Class performance) |
| [INSTITUTION_PORTAL_THEME_PLAN.md](INSTITUTION_PORTAL_THEME_PLAN.md) ✅ | Registrar campus console: shell, tabs, the school-tools embedding, why the console owns its window |
| [CONSOLE_PAGING.md](CONSOLE_PAGING.md) ✅ | One page size per tab: the four-row crop, the row-height arithmetic, how to page a new tab, and the tests that pin it |
| [CBT_STUDIO_PLAN.md](CBT_STUDIO_PLAN.md) ✅ (P1–P2 shipped, P3–P6 open) | One exam pipeline for teacher, student and institution: compose class/batch-wise, upload material, results, ranking |
| [INDEPENDENT_TEACHER.md](INDEPENDENT_TEACHER.md) ✅ | The tuition owner: six institute designations, capability matrix, Campus ⇄ Teaching switcher, listing levels, server routes |
| [PLAN_FINAL_TUITION_OWNER.md](PLAN_FINAL_TUITION_OWNER.md) ✅ (plan of record, implemented) | The audit, gaps and decisions behind the tuition-owner model |
| [SYLLABUS_MULTI_EXAM_ARCHITECTURE.md](SYLLABUS_MULTI_EXAM_ARCHITECTURE.md) ✅ | Multi-class / multi-exam syllabus engine: copy-on-write chapters, scoping |
| [PAYMENT_GATEWAY.md](PAYMENT_GATEWAY.md) ✅ | Book Store money layer: gateway-agnostic interface, 15 % platform fee, manual/offline today |
| [SEO_AEO_GEO.md](SEO_AEO_GEO.md) ✅ | Crawler/answer-engine surface: signed-out renders, structured data, `?view=` SEO landings |
| [MINDMAP_STYLE_ALIGNMENT.md](MINDMAP_STYLE_ALIGNMENT.md) ✅ | What the mind maps should look like (read from 108 real JEE maps) and what changed |
| [EXAM_PREPARATION_UPGRADES.md](EXAM_PREPARATION_UPGRADES.md) ✅ (one item retired) | Eight prep upgrades; the four-stage tracker has since been retired |

## Auth & login

| Doc | What it covers |
| --- | --- |
| [GO_LIVE_AUTH.md](GO_LIVE_AUTH.md) | Full real signup/login setup, Hinglish |
| [AUTH_PERMANENT_FIX_2026-09-25.md](AUTH_PERMANENT_FIX_2026-09-25.md) | The OTP fix: Gmail / number / Google, permanent |
| [AUTH_CHANNEL_AUDIT.md](AUTH_CHANNEL_AUDIT.md) | "Is the OTP actually arriving?" channel-by-channel audit |
| [LOGIN_AUTH_CHECK_2026-09-17.md](LOGIN_AUTH_CHECK_2026-09-17.md) 🗄 | Live production check of all three channels (open blockers recorded there) |
| [GOOGLE_LOGIN_FIX.md](GOOGLE_LOGIN_FIX.md) | `Error 400: redirect_uri_mismatch` verified fix |
| [PHONE_OTP_SMS_VS_CALL.md](PHONE_OTP_SMS_VS_CALL.md) | Why the mobile OTP arrives as a voice call in India, and how to pin SMS |
| [BREVO_FREE_DOMAIN_SETUP.md](BREVO_FREE_DOMAIN_SETUP.md) | Sending email from a free subdomain (Brevo) |
| [DELETED_USER_LOGOUT_FIX.md](DELETED_USER_LOGOUT_FIX.md) | Logout behaviour after deleting a Supabase user |

## Data, schema & chat

| Doc | What it covers |
| --- | --- |
| [DB_SCHEMA_AUDIT_2026-09-11.md](DB_SCHEMA_AUDIT_2026-09-11.md) | Frontend ↔ database schema audit |
| [DB_SECURITY_CLEANUP_2026-10-13.md](DB_SECURITY_CLEANUP_2026-10-13.md) | Supabase linter cleanup migration (RLS initplan, permissive policies, duplicate indexes) |
| [MIGRATIONS_TO_RUN.md](MIGRATIONS_TO_RUN.md) ✅ | The ten classroom/CBT/storage/demo migrations **and their order** — applied on the live project; keep as the order record |
| [FIX_QUESTIONS_SAFE_DELETED_AT.md](FIX_QUESTIONS_SAFE_DELETED_AT.md) | `questions_safe.deleted_at does not exist` sync error |
| [FIX_PROFILES_PERMISSION_DENIED.md](FIX_PROFILES_PERMISSION_DENIED.md) | `permission denied for table profiles` (RLS/grants) |
| [FIX_SUPABASE_PREVIEW_AUTH_USERS_ROLE.md](FIX_SUPABASE_PREVIEW_AUTH_USERS_ROLE.md) | `must be owner of table users` — never DDL the `auth` schema |
| [STAFF_SCOPING_FIX.md](STAFF_SCOPING_FIX.md) | Staff scoped to their own institution |
| [CHAT_SCHEMA_CHECK_HOWTO.md](CHAT_SCHEMA_CHECK_HOWTO.md) | Step-by-step chat schema + Realtime check (`npm run check:chat`) |
| [CHAT_FIX_2026-09-10.md](CHAT_FIX_2026-09-10.md) · [CHAT_DELIVERY_2026-09-11.md](CHAT_DELIVERY_2026-09-11.md) · [CHAT_SYNC_FULL_JOIN_FIX_2026-09-17.md](CHAT_SYNC_FULL_JOIN_FIX_2026-09-17.md) | Why chat silently failed, and the delivery/join fixes |
| [institution-approvals.md](institution-approvals.md) | Institute listing + join-request approval rollout |

## AI

| Doc | What it covers |
| --- | --- |
| [AI_PROVIDER_CHAIN.md](AI_PROVIDER_CHAIN.md) | Text: Groq → NVIDIA → Gemini → free.ai; image routing and NVIDIA live-model tracking |
| [AI_STUDY_TOOLS.md](AI_STUDY_TOOLS.md) | Study-tool prompts, how Subject/Level follow the student, token/topic/time budgets |
| [AI_ANSWER_FORMATTING.md](AI_ANSWER_FORMATTING.md) | How an AI answer is rendered (headings, tables, highlighted answer, no raw `\[`/`\boxed`) + `npm run preview:ai-formatting` |
| [ai-chatbot-answer-bug.md](ai-chatbot-answer-bug.md) 🗄 | Diagnosis + fix list for truncated/wrong AI answers |

## Storage & money

| Doc | What it covers |
| --- | --- |
| [STORAGE_NO_CARD.md](STORAGE_NO_CARD.md) ✅ | What is free without a credit card, the 1 GB Supabase ceiling, the B2 route |
| [B2_SETUP.md](B2_SETUP.md) ✅ | Backblaze B2 line by line: bucket, keys, Vercel, `STORAGE_PROVIDER=b2` |
| [R2_SETUP_GUIDE.md](R2_SETUP_GUIDE.md) 📝 | Cloudflare R2 as the S3-compatible alternative (same interface, not the default) |
| [PAYMENT_GATEWAY.md](PAYMENT_GATEWAY.md) ✅ | Store money layer + how to plug a real gateway in |

## Content authoring & books

| Doc | What it covers |
| --- | --- |
| [QUESTION_IMAGES.md](QUESTION_IMAGES.md) | Add and reference repo-hosted question images; where they render |
| [BOOKS_PLAN.md](BOOKS_PLAN.md) ✅ | Book Studio: the PDF engine, chapter JSON and the class 1–12 plan |
| [BOOK_INVENTORY.md](BOOK_INVENTORY.md) ✅ | Complete generated inventory of the books |
| [BOOK_DEPTH_PROGRESS.md](BOOK_DEPTH_PROGRESS.md) ✅ | Depth report per chapter (hand-written depth pack / 1500+ words) |
| [BOOKS_REVIEW.md](BOOKS_REVIEW.md) | Review report of the first edition |
| [BOARD_PATTERN.md](BOARD_PATTERN.md) · [BOARD_SQP_READING.md](BOARD_SQP_READING.md) | Board-exam book pattern + the sample papers read for it |
| [CBSE_CHAPTER_MAP.md](CBSE_CHAPTER_MAP.md) · [COVERAGE_9_12.md](COVERAGE_9_12.md) | Chapter maps (1–12) and syllabus coverage (9–12) |
| [NCERT_OWN_BOOK_PLAN.md](NCERT_OWN_BOOK_PLAN.md) 📝 | Turning NCERT base material into our own book |
| [DEVANAGARI_AND_ILLUSTRATIONS.md](DEVANAGARI_AND_ILLUSTRATIONS.md) | Devanagari edition + chapter illustrations |
| [NEET_PYQ_ADMIN_FORMAT.md](NEET_PYQ_ADMIN_FORMAT.md) · [JEE_MAIN_PYQ_AUDIT_2026-10-07.md](JEE_MAIN_PYQ_AUDIT_2026-10-07.md) | PYQ bank formats + per-question verification |
| [JEE_MINDMAP_CHAPTER_READING.md](JEE_MINDMAP_CHAPTER_READING.md) · [CLASS12_MINDMAP_SOURCE_READING.md](CLASS12_MINDMAP_SOURCE_READING.md) · [CLASS12_MIND_MAP_LIBRARY.md](CLASS12_MIND_MAP_LIBRARY.md) | Reading logs and catalogues behind the mind maps |
| [pyq-examgoal-map.md](pyq-examgoal-map.md) 📝 | "Explore chapters" PYQ flow — understanding only |

## Plans (not built yet — do not read as documentation of the product)

| Doc | What it proposes |
| --- | --- |
| [PLAN_INDEPENDENT_TEACHER_V2.md](PLAN_INDEPENDENT_TEACHER_V2.md) · [PLAN_INDEPENDENT_TEACHER_V3.md](PLAN_INDEPENDENT_TEACHER_V3.md) 🗄 | Earlier iterations of the tuition-owner model (superseded by `PLAN_FINAL_TUITION_OWNER.md`) |
| [PLAN_PART_G_ATTENDANCE_FEES.md](PLAN_PART_G_ATTENDANCE_FEES.md) 📝 | A real attendance + fees ledger on top of the tuition owner |
| [QUESTION_BANK_AND_LIBRARY_PLAN.md](QUESTION_BANK_AND_LIBRARY_PLAN.md) 📝 | Question-bank scoping, library storage and content licensing |

## Process / agent rules

| Doc | What it covers |
| --- | --- |
| [AI_DEVELOPMENT_WORKFLOW.md](AI_DEVELOPMENT_WORKFLOW.md) | The conservative, review-friendly workflow (understand → smallest safe change) |
| [AI_CHANGE_TEMPLATE.md](AI_CHANGE_TEMPLATE.md) | Fill this before implementing a feature or bug fix |
| [PROJECT_ACCEPTANCE_CRITERIA.md](PROJECT_ACCEPTANCE_CRITERIA.md) | The baseline every change must satisfy |

## Legal, privacy & support pages

| Doc | What it covers |
| --- | --- |
| [legal/README.md](legal/README.md) | The four public pages (Privacy, Terms, Contact & Support, Refund), how the bilingual content is structured, and the copy rules |
| [legal/privacy-policy.md](legal/privacy-policy.md) · [legal/terms-and-conditions.md](legal/terms-and-conditions.md) · [legal/contact-and-support.md](legal/contact-and-support.md) · [legal/refund-and-cancellation.md](legal/refund-and-cancellation.md) | Generated Markdown copies (English + हिंदी) of `src/data/legalContent*.ts` — regenerate with `npm run legal:export` |

## Audits, sweeps & historical reports

| Doc | Subject |
| --- | --- |
| [AUDIT_2026-09-07.md](AUDIT_2026-09-07.md) · [DEEP_AUDIT_2026-09-08.md](DEEP_AUDIT_2026-09-08.md) · [PROBLEMS_2026-09-08.md](PROBLEMS_2026-09-08.md) | Audit rounds and categorised problem lists |
| [SWEEP_2026-09-09_FULL.md](SWEEP_2026-09-09_FULL.md) · [SCAN_2026-09-09_CONSOLE.md](SCAN_2026-09-09_CONSOLE.md) · [SECURITY_SCAN_2026-09-09.md](SECURITY_SCAN_2026-09-09.md) · [VERIFY_2026-09-09.md](VERIFY_2026-09-09.md) | Full-site sweeps and security scan |
| [VERIFICATION_2026-09-17.md](VERIFICATION_2026-09-17.md) 🗄 | The last *executed* health record (tsc / vitest / build / boot / security probes) |
| [CHECKLIST_DESIGN_AUDIT.md](CHECKLIST_DESIGN_AUDIT.md) · [CHECKLIST_FIXES.md](CHECKLIST_FIXES.md) | Design-system checklist audit + fixes |
| [USABILITY_AUDIT_FIXES_2026-09-28.md](USABILITY_AUDIT_FIXES_2026-09-28.md) · [USABILITY_AUDIT_FIXES_DOUBT_CHAT_2026-09-28.md](USABILITY_AUDIT_FIXES_DOUBT_CHAT_2026-09-28.md) | Control-inventory audits (dashboard, chat, PYQ, CBT, bookmarks, forum, study) |
| [CLASS_EXAM_SWITCH_AUDIT.md](CLASS_EXAM_SWITCH_AUDIT.md) | Where class/exam switches stopped updating content (fixed) |
| [PRODUCTION_PREPARATION_CHECKLIST.md](PRODUCTION_PREPARATION_CHECKLIST.md) 🗄 | Real-user preparation checklist snapshot |
| [reports/](reports/) | Session logs, QA per role, cumulative fix summaries — rationale, not status |

## Patches (`patches/`)

Archival diff drops from the sessions where GitHub was unreachable. **Do not re-apply them** on top of the current tree — their content is already merged.

| File | Note |
| --- | --- |
| [patches/all-fixes.patch](patches/all-fixes.patch) | The auth + demo-isolation fixes described in `reports/HANDOFF.md` |
| [patches/fix.patch](patches/fix.patch) | Older Vercel-build / Gemini / KaTeX drop |
| [patches/README_INSTRUCTIONS.txt](patches/README_INSTRUCTIONS.txt) | How those zips/patches were meant to be applied (archival) |
