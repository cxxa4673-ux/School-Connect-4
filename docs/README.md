# Docs index

Everything in this folder, grouped by what you are trying to do. Files in
`reports/` are **historical session logs** — kept because they explain *why* the
current code looks the way it does, not because they describe today's state.
When a report and the code disagree, the code wins.

---

## Start here

| Doc | What it gives you |
| --- | --- |
| [DEMO_DATA_SUPABASE.md](DEMO_DATA_SUPABASE.md) | Demo data Supabase me dalna — 2-min SQL Editor copy-paste tareeka (+ alag "demo version" chalana) |
| [ARCHITECTURE.md](ARCHITECTURE.md) | How the app fits together: request lifecycle, data flow, auth channels, AI layer, security model, tests |
| [INFRASTRUCTURE.md](INFRASTRUCTURE.md) | Deploy targets, every env var group, what breaks when something is missing, post-deploy checks |
| [VERIFICATION_2026-09-17.md](VERIFICATION_2026-09-17.md) | The last *executed* health record: tsc / vitest / build / dev+prod boot / security probes |
| [DEPLOY_CHECKLIST.md](DEPLOY_CHECKLIST.md) | Production go-live checklist |
| [../SECURITY.md](../SECURITY.md) | Threat model and rules that must not be weakened |

## Legal, privacy & support pages

| Doc | What it covers |
| --- | --- |
| [legal/README.md](legal/README.md) | The four public pages (Privacy, Terms, Contact & Support, Refund), how the bilingual content is structured, and the rules the copy must follow |
| [legal/privacy-policy.md](legal/privacy-policy.md) · [legal/terms-and-conditions.md](legal/terms-and-conditions.md) · [legal/contact-and-support.md](legal/contact-and-support.md) · [legal/refund-and-cancellation.md](legal/refund-and-cancellation.md) | Generated Markdown copies (English + हिंदी) of `src/data/legalContent*.ts` — regenerate with `npm run legal:export` |

## Auth & login

| Doc | What it covers |
| --- | --- |
| [GO_LIVE_AUTH.md](GO_LIVE_AUTH.md) | Full real signup/login setup, Hinglish |
| [LOGIN_AUTH_CHECK_2026-09-17.md](LOGIN_AUTH_CHECK_2026-09-17.md) | Live production check of all three login channels — **open blockers recorded here** |
| [AUTH_CHANNEL_AUDIT.md](AUTH_CHANNEL_AUDIT.md) | "Is the OTP actually arriving?" channel-by-channel audit |
| [GOOGLE_LOGIN_FIX.md](GOOGLE_LOGIN_FIX.md) | `Error 400: redirect_uri_mismatch` verified fix |
| [PHONE_OTP_SMS_VS_CALL.md](PHONE_OTP_SMS_VS_CALL.md) | Why the mobile OTP arrives as a voice call in India, and how to pin SMS |
| [BREVO_FREE_DOMAIN_SETUP.md](BREVO_FREE_DOMAIN_SETUP.md) | Sending email from a free subdomain (Brevo) |
| [DELETED_USER_LOGOUT_FIX.md](DELETED_USER_LOGOUT_FIX.md) | Logout behaviour after deleting a Supabase user |

## Data, schema & chat

| Doc | What it covers |
| --- | --- |
| [DB_SCHEMA_AUDIT_2026-09-11.md](DB_SCHEMA_AUDIT_2026-09-11.md) | Frontend ↔ database schema audit |
| [FIX_QUESTIONS_SAFE_DELETED_AT.md](FIX_QUESTIONS_SAFE_DELETED_AT.md) | `questions_safe.deleted_at does not exist` sync error |
| [FIX_PROFILES_PERMISSION_DENIED.md](FIX_PROFILES_PERMISSION_DENIED.md) | `permission denied for table profiles` (RLS/grants) |
| [STAFF_SCOPING_FIX.md](STAFF_SCOPING_FIX.md) | Staff scoped to their own institution |
| [PLAN_FINAL_TUITION_OWNER.md](PLAN_FINAL_TUITION_OWNER.md) | The plan of record for the tuition-owner model: the audit (A1–A9), the gaps (E1–E3, G7–G12), the six decisions (D1–D6), the phases (P1–P8) and the test plan |
| [INDEPENDENT_TEACHER.md](INDEPENDENT_TEACHER.md) | **The tuition owner** — the six institute designations and the capability matrix, the two sign-up paths, the Campus ⇄ Teaching switcher, the owner-as-faculty rule, the three listing levels, the server routes (`become-founder`, `designation`, `faculty`, `my-batches`) and the deploy order |
| [CHAT_SCHEMA_CHECK_HOWTO.md](CHAT_SCHEMA_CHECK_HOWTO.md) | Step-by-step chat schema + Realtime check (`npm run check:chat`) |
| [CHAT_FIX_2026-09-10.md](CHAT_FIX_2026-09-10.md) / [CHAT_DELIVERY_2026-09-11.md](CHAT_DELIVERY_2026-09-11.md) | Why chat silently failed, and the delivery fixes |

## Content authoring & assets

| Doc | What it covers |
| --- | --- |
| [QUESTION_IMAGES.md](QUESTION_IMAGES.md) | Add and reference repo-hosted question images, where they render, and the future upload/storage pattern if teachers need in-app uploads |

## AI

| Doc | What it covers |
| --- | --- |
| [AI_PROVIDER_CHAIN.md](AI_PROVIDER_CHAIN.md) | Text: Groq → NVIDIA → Gemini → free.ai; image routing and NVIDIA live-model tracking |
| [AI_STUDY_TOOLS.md](AI_STUDY_TOOLS.md) | Study-tool prompts, how Subject/Level follow the student, and the big-question budgets (tokens / topic length / time) |
| [AI_ANSWER_FORMATTING.md](AI_ANSWER_FORMATTING.md) | How an AI answer is rendered (headings, tables, highlighted answer, no raw `\[`/`\boxed`) + `npm run preview:ai-formatting` before/after page |

## Site-wide scans & sweeps

| Doc | What it covers |
| --- | --- |
| [SWEEP_2026-09-09_FULL.md](SWEEP_2026-09-09_FULL.md) | Full-site sweep, second pass |
| [SCAN_2026-09-09_CONSOLE.md](SCAN_2026-09-09_CONSOLE.md) | Console + line-by-line scan |
| [SECURITY_SCAN_2026-09-09.md](SECURITY_SCAN_2026-09-09.md) | Full-stack security scan |
| [VERIFY_2026-09-09.md](VERIFY_2026-09-09.md) | Status report for that round |
| [reports/OFFLINE_AND_CACHING_GUIDE.md](reports/OFFLINE_AND_CACHING_GUIDE.md) | Offline queue, caching layer, write-status UI |

---

## Historical reports (`reports/`)

Session logs, audits and QA runs. Useful as evidence and rationale; **not** a
description of the current build.

| Report | Subject |
| --- | --- |
| [HANDOFF.md](reports/HANDOFF.md) | Auth-fix handoff + how the `.patch` files were used |
| [FIXES.md](reports/FIXES.md) | The long-running fix log |
| [BUG_REPORT.md](reports/BUG_REPORT.md) | The early critical bug report (dev/prod `require` crash, dead password reset, OTP leak) |
| [CODE_REVIEW.md](reports/CODE_REVIEW.md) | Code review & improvements |
| [DESIGN_MAP.md](reports/DESIGN_MAP.md) | Complete UI design map |
| [AUDIT_2026-09-07.md](AUDIT_2026-09-07.md) · [DEEP_AUDIT_2026-09-08.md](DEEP_AUDIT_2026-09-08.md) · [PROBLEMS_2026-09-08.md](PROBLEMS_2026-09-08.md) | Audit rounds and categorised problem lists |
| [AUDIT_2026-09-12.md](reports/AUDIT_2026-09-12.md) · [FULL_APP_AUDIT_REPORT_ROUND3.md](reports/FULL_APP_AUDIT_REPORT_ROUND3.md) | Later full-stack audits |
| [QA_STUDENT_REPORT.md](reports/QA_STUDENT_REPORT.md) | Student-role QA |
| [TEACHER-ACCOUNT-AUDIT-REPORT.md](reports/TEACHER-ACCOUNT-AUDIT-REPORT.md) | Teacher-role bug audit (asserted by `vitest.audit.config.ts`) |
| [PARENT_ACCOUNT_TEST_REPORT.md](reports/PARENT_ACCOUNT_TEST_REPORT.md) · [PARENT_ACCOUNT_RETEST_REPORT.md](reports/PARENT_ACCOUNT_RETEST_REPORT.md) | Parent-role QA + retest |
| [INSTITUTION_ROLE_QA_REPORT.md](reports/INSTITUTION_ROLE_QA_REPORT.md) | Institution-role QA |
| [DEV_TEXT_CLEANUP_REPORT.md](reports/DEV_TEXT_CLEANUP_REPORT.md) | The 127 dev/demo strings that were gated behind a dev flag |
| [CHECKLIST_DESIGN_AUDIT.md](CHECKLIST_DESIGN_AUDIT.md) · [CHECKLIST_FIXES.md](CHECKLIST_FIXES.md) | Design-system checklist audit + fixes |
| [USABILITY_AUDIT_FIXES_2026-09-28.md](USABILITY_AUDIT_FIXES_2026-09-28.md) | The 12 findings on the student dashboard (`?view=dashboard`): root cause + minimal fix per issue, the design-token layer and `npm run check:design`; §6–7 extend that scope to every role that `?view=dashboard` renders (parent, teacher, institution), §8 the sign-in surface (`--view=auth`, 47 controls, 20 → 4 button styles), §9 the PYQ flow (`--view=pyq`, 54 controls, 20 → 5) §10 the flashcards studio (`--view=flashcards`, 23 controls, 13 → 5) §11 the CBT exam engine (`--view=test-engine`, 20 controls, 14 → 4) §12 the bookmarks shelf (`--view=bookmarks`, 20 controls, 13 → 5) §13 the community forum (`--view=forum`, 19 controls, 12 → 5) §14 the mistake notebook (`--view=mistakes`, 19 controls, 10 → 5), §15 closes that queue with the post-signup flow (`--view=auth`, 5 controls, 7 → 4) and §16 answers the `?view=study` audit (14 findings: shell items already fixed in §2–5, the hub itself 31 → 5 button styles, equal-height cards, search grouped with the filters, a calmer rail, one Library) — the dashboard scope itself stays 9 / 5 / 5 |
| [USABILITY_AUDIT_FIXES_DOUBT_CHAT_2026-09-28.md](USABILITY_AUDIT_FIXES_DOUBT_CHAT_2026-09-28.md) | The 14 findings on the messenger (`?view=doubt-chat`): same shape — root cause + minimal fix per issue, the `Button`/`Chip` migration (seven chat files + the profile modal + the phone tab bar: 111 raw buttons → 12 marked controls), the collapsible sidebar groups and `npm run check:design -- --view=doubt-chat`; the raw-button budget (`npm run check:buttons`) that keeps the rest of the app from regressing, plus §6 — the dashboard's AI overlay (`--view=ai-assistant`, 28 raw buttons → 12 shared controls + 16 marked glyph cells, budget 674 → 662) |
| [FIXES_APPLIED.md](reports/FIXES_APPLIED.md) · [COMPLETE_FIX_SUMMARY.md](reports/COMPLETE_FIX_SUMMARY.md) · [IMPLEMENTATION_COMPLETE.md](reports/IMPLEMENTATION_COMPLETE.md) · [INTEGRATION_COMPLETE.md](reports/INTEGRATION_COMPLETE.md) · [INTEGRATION_GUIDE.md](reports/INTEGRATION_GUIDE.md) | Cumulative summaries from earlier rounds |
| [README_FIXES_HINDI.md](reports/README_FIXES_HINDI.md) | The same fixes written in Hinglish |
| [OFFLINE_AND_CACHING_GUIDE.md](reports/OFFLINE_AND_CACHING_GUIDE.md) | Offline/caching implementation guide |

## Patches (`patches/`)

Archival diff drops from the sessions where GitHub was unreachable. **Do not
re-apply them** on top of the current tree — their content is already merged.

| File | Note |
| --- | --- |
| [all-fixes.patch](patches/all-fixes.patch) | The auth + demo-isolation fixes described in `reports/HANDOFF.md` |
| [fix.patch](patches/fix.patch) | Older Vercel-build / Gemini / KaTeX drop |
| [README_INSTRUCTIONS.txt](patches/README_INSTRUCTIONS.txt) | How those zips/patches were meant to be applied (archival) |

- [LIBRARY_AND_STORE.md](LIBRARY_AND_STORE.md) — Library → Book Store → Study (material, scoping, paisa).
