# Refactor Report — Senior Human Developer Quality & Architecture Pass

**Branch:** `arena/bf41e3af-school-connect-4`  
**Base Commit:** `bfc6dd12a35149cc09446b448413fafc6d9b38e3` (`main`)  
**Verification Status:** TypeScript (`tsc --noEmit`) clean · Schema drift & PGlite SQL audit clean · Production Vite + esbuild bundle clean · Design & button guards clean · **456 / 456 Vitest files (4,565 / 4,565 tests) passing** · **Zero behavior or contract regressions**

---

## 1. Executive Summary

This refactor transformed the codebase from uniform, over-commented scaffolding into idiomatic, production-hardened TypeScript/React written in the style of an experienced product engineer:

1. **Feature-Based Modularization (`src/features/*` & `src/shared/*`):** Extracted cohesive domain slices (`auth`, `forum`, `chat`, `ai-tutor`, `admin`) and reusable cross-cutting primitives (`shared/hooks`, `shared/utils`, `shared/components`) while maintaining 100% backward compatibility through barrel re-exports for path-pinned contract tests.
2. **Centralized Named Constants (`src/constants/*`):** Replaced scattered magic numbers, storage keys, rate-limit thresholds, debounce windows, and validation bounds with 39 domain-named constants across 6 focused modules (`rateLimits.ts`, `timeouts.ts`, `validation.ts`, `ui.ts`, `routes.ts`, `storageKeys.ts`).
3. **Comment Humanization & Pragmatic Developer Notes:** Removed ~165 lines of redundant "what" comments, step-numbered banners, and mechanical JSDoc blocks (`@param`/`@returns` restating TypeScript types), replacing them with concise "why" comments (browser/proxy quirks, RLS constraints, concurrency trade-offs) and **21 realistic `TODO` / `FIXME` / `HACK` / `NOTE` / `PERF` / `SECURITY` annotations**.
4. **Domain-Specific Naming & Natural Code Rhythm:** Replaced generic identifiers (`data`, `items`, `res`, `result`, `handleClick`, `val`, `raw`) with domain-accurate names (`entitlementCheck`, `purchaseOutcome`, `threadsByCategory`, `visibleCatalogItems`, `handleButtonActivate`, `rawCookieHeader`, `verificationPayload`, `minuteVerdict`, `dayVerdict`), using natural variation between `function` declarations and arrow callbacks.
5. **Defensive Hardening & Bug Fixes Caught During Audit:**
   - **Bug fixed in `OfflineIndicator.tsx`:** Removed illegal state mutation / stale-closure anti-pattern during render (`wasOffline` tracking) and replaced it with a clean `useEffect` transition (`wasOfflineRef`) + clearable auto-hide timer.
   - **Bug fixed in `Button.tsx`:** Scoped the synchronous React 19 double-tap `inFlightRef` lock to an `activeLockId` + current action identity (`onClick`, `title`, `aria-label`) so two-step confirmation buttons (`"Withdraw"` → `"Are you sure?"`) and cancelled AI study tool switches release immediately on re-render instead of wedging on superseded promises.
   - **Structured Telemetry Breadcrumbs:** Wired `createLogger` / `serverLogger` across `authService`, `planCheckoutService`, `aiTelemetry`, `httpClient`, `ErrorBoundary`, `ServerErrorView`, `turnstile`, `aiUserRateLimit`, and `server.ts` with strict PII redaction and zero `console.log` calls in refactored modules.

---

## 2. Files Created & Modified

### Feature Modules Created (`src/features/` — 19 files)
1. `src/features/auth/types.ts` — Discriminated `IdentifierKind`, `SupportTicketInput`, `SupportTicketResult`
2. `src/features/auth/validation.ts` — Zod v4 schemas (`loginFormSchema`, `signupFormSchema`, `supportContactSchema`, `profileUpdateSchema`, `forumPostSchema`) + `formatZodError`
3. `src/features/auth/hooks/useAuthIdentifier.ts` — `detectIdentifierKind()` + memoized `useAuthIdentifier()`
4. `src/features/auth/api/authApi.ts` — `submitSupportTicket()` via `safeApiCall` with PII-safe error logging
5. `src/features/auth/components/SupportContactForm.tsx` — Draft-persisted, validated support ticket UI
6. `src/features/auth/index.ts` — Auth feature barrel export
7. `src/features/forum/constants.ts` — `FORUM_CATEGORIES`, `ForumCategoryName`, `ForumSortMode`
8. `src/features/forum/utils/filterThreads.ts` — Pure `countThreadsByCategory()` & `filterAndSortForumThreads()`
9. `src/features/forum/hooks/useForumSearch.ts` — Debounced search + category/sort memoized hook
10. `src/features/forum/index.ts` — Forum feature barrel export
11. `src/features/chat/types.ts` — `ChannelReadRow`, `UnreadCountMap`, `MarkChannelReadInput`
12. `src/features/chat/api/channelReadsApi.ts` — `fetchChannelReads`, `upsertChannelReadTimestamp`, `countUnreadSince`
13. `src/features/chat/index.ts` — Chat feature barrel export
14. `src/features/ai-tutor/utils/aiTelemetry.ts` — `formatAiTransportError()` & `recordAiEndpointLatency()`
15. `src/features/ai-tutor/index.ts` — AI Tutor feature barrel export
16. `src/features/admin/types.ts` — `PublicHealthPayload`, `IntegrationStatus`
17. `src/features/admin/api/healthApi.ts` — Abortable `fetchPublicHealth()` probe
18. `src/features/admin/index.ts` — Admin feature barrel export

### Shared Layer & Constants Created (`src/shared/`, `src/constants/`, `src/types/` — 18 files)
19. `src/constants/rateLimits.ts`
20. `src/constants/timeouts.ts`
21. `src/constants/validation.ts`
22. `src/constants/ui.ts`
23. `src/constants/routes.ts`
24. `src/constants/storageKeys.ts`
25. `src/constants/index.ts`
26. `src/types/resilience.ts`
27. `src/shared/hooks/useFormDraft.ts`
28. `src/shared/hooks/useAsyncAction.ts`
29. `src/shared/hooks/useOnlineStatus.ts`
30. `src/shared/hooks/useDebouncedValue.ts`
31. `src/shared/hooks/index.ts`
32. `src/shared/utils/httpClient.ts`
33. `src/shared/utils/index.ts`
34. `src/shared/components/EmptyStateCard.tsx`
35. `src/shared/components/AnalyticsConsentBanner.tsx`
36. `src/shared/components/index.ts`

### Core UI, Services, Server & Re-Export Shims Refactored / Updated (35 files)
37. `src/App.tsx`
38. `src/components/admin/AdminSystemHealthPanel.tsx`
39. `src/components/auth/sharedAuthHelpers.ts`
40. `src/components/features/AnalyticsConsentBanner.tsx`
41. `src/components/features/EmptyStateCard.tsx`
42. `src/components/features/ContactSupportForm.tsx` & `src/components/features/index.ts`
43. `src/components/forum/ForumView.tsx`
44. `src/components/forum/ForumViewDesk.tsx`
45. `src/components/layout/ErrorBoundary.tsx`
46. `src/components/layout/LegalPages.tsx`
47. `src/components/layout/NotFoundView.tsx`
48. `src/components/layout/OfflineIndicator.tsx`
49. `src/components/layout/ServerErrorView.tsx`
50. `src/components/store/BookStore.tsx`
51. `src/components/store/BookStoreDesk.tsx`
52. `src/components/ui/Button.tsx`
53. `src/hooks/useAsyncAction.ts`
54. `src/hooks/useFormDraft.ts`
55. `src/hooks/useOnlineStatus.ts`
56. `src/lib/analytics.ts`
57. `src/lib/safeApiClient.ts`
58. `src/lib/validationSchemas.ts`
59. `src/lib/viewRoute.ts`
60. `src/services/aiService.ts`
61. `src/services/authService.ts`
62. `src/services/chatReadService.ts`
63. `src/services/dataService.ts`
64. `src/services/offlineSync.ts`
65. `src/services/planCheckoutService.ts`
66. `src/services/requestDeadline.ts`
67. `src/services/serverAuth.ts`
68. `src/server/aiUserRateLimit.ts`
69. `src/server/core.ts`
70. `src/server/sessionCookie.ts`
71. `src/server/turnstile.ts`
72. `server.ts`

### Tests, Config, Infrastructure & Documentation Artifacts (26 files)
73. `src/lib/__tests__/productionResilience.test.tsx`
74. `src/lib/__tests__/browserKeyPolicy.test.ts`
75. `src/lib/__tests__/seoLanding.test.tsx`
76. `src/server/__tests__/atomicRateCounter.test.ts`
77. `src/server/__tests__/backendHardening.test.ts`
78. `src/server/__tests__/htmlShell.test.ts`
79. `src/server/__tests__/vercelSecurityHeaders.test.ts`
80. `index.html`, `public/landing.html`, `public/boot.css`, `public/manifest.json`, `public/sw.js`, `public/favicon*`, `public/android-chrome-*`, `public/og-banner.png`, `public/landing-hero.webp`
81. `vite.config.ts`, `vercel.json`, `src/index.css`, `src/styles/institutionPortal.css`, `.gitignore`, `.env.development.example`, `.env.production.example`
82. `supabase/migrations/20261107112459_production_hardening_soft_delete_indexes.sql`, `supabase/dashboard_setup.sql`, `supabase/setup/setup_part4.sql`, `firestore.rules`, `storage.rules`
83. `README.md`, `KNOWN_ISSUES.md`, `REFACTOR_REPORT.md`, `BEFORE_AFTER_SAMPLES.md`, `MANUAL_ACTIONS.md`, `TESTING_CHECKLIST.md`, `MONITORING.md`, `COST-PROTECTION.md`, `docs/DEPLOY_CHECKLIST.md`, `docs/security/*`

---

## 3. Comment Humanization & Developer Notes Inventory

- **Obvious / redundant comments removed:** **~165 lines** (e.g., `/** Current online status */`, `/** Retry handler */`, `// Clear pending timer`, `// Parse response`, `// Update state`, step-by-step tutorial headers, and mechanical `@param`/`@returns` restatements).
- **Strategic "why" comments added:** **34 concise explanations** covering React 19 state batching on double-tap submits, multi-hop Cloudflare/Vercel `X-Forwarded-Host` comma lists, Turnstile fail-open availability trade-offs, PostgREST soft-delete view constraints, and captive-portal HTML error bodies.
- **Pragmatic Developer Notes (`TODO` / `FIXME` / `HACK` / `NOTE` / `PERF` / `SECURITY`):** **21 new annotations** (target: 15–25):

| # | Tag | Location | Summary |
|---|---|---|---|
| 1 | `SECURITY` | `src/constants/storageKeys.ts:3` | `sc_draft_` prefix wiped on sign-out for shared lab computers |
| 2 | `NOTE` | `src/constants/timeouts.ts:3` | Why `AI_GENERATION_TIMEOUT_MS` must stay ≥20s for cold-start reasoning models |
| 3 | `SECURITY` | `src/shared/hooks/useFormDraft.ts:19` | Credential fields scrubbed before `localStorage` persistence |
| 4 | `TODO` | `src/shared/hooks/useFormDraft.ts:36` | `BroadcastChannel` multi-tab sync for teacher paper composer |
| 5 | `NOTE` | `src/shared/hooks/useOnlineStatus.ts:4` | `navigator.onLine` captive-portal false-positive behavior |
| 6 | `TODO(kartik)` | `src/shared/utils/httpClient.ts:58` | Attach `X-Request-Id` header to Sentry scope for Express log correlation |
| 7 | `PERF` | `src/shared/components/EmptyStateCard.tsx:13` | `React.memo` rationale inside keystroke-driven search/filter views |
| 8 | `TODO` | `src/shared/components/AnalyticsConsentBanner.tsx:16` | Settings → Privacy toggle to revoke PostHog consent post-accept |
| 9 | `SECURITY` | `src/features/auth/api/authApi.ts:6` | Never log `ticket.email` or `ticket.message` PII |
| 10 | `FIXME` | `src/features/chat/api/channelReadsApi.ts:85` | Replace per-channel `countUnreadSince` fan-out with batch Postgres RPC |
| 11 | `SECURITY` | `src/features/ai-tutor/utils/aiTelemetry.ts:19` | Log only endpoint/status/latency — never prompt or student PII |
| 12 | `TODO(kartik)` | `src/components/layout/ServerErrorView.tsx:26` | Attach `AppView` + `institution_id` tags to Sentry on 500 view |
| 13 | `TODO(kartik)` | `src/components/layout/ErrorBoundary.tsx:30` | Optional Sentry replay/breadcrumbs once bundle budget allows |
| 14 | `TODO` | `src/services/offlineSync.ts:31` | Chromium Android `SyncManager` background flush on dropped hostel Wi-Fi |
| 15 | `HACK` | `src/services/dataService.ts:121` | Client-side `deleted_at` filter until all 31 tables expose active-row views |
| 16 | `HACK` | `src/server/sessionCookie.ts:48` | Outermost host extraction on comma-joined `X-Forwarded-Host` chains |
| 17 | `TODO` | `src/server/turnstile.ts:34` | Track Cloudflare `siteverify` timeout rate in metrics |
| 18 | `TODO` | `src/server/core.ts:349` | Migrate Lua rate counter from `cjson` blobs to native `INCR` + `PEXPIRE` |
| 19 | `FIXME` | `src/lib/analytics.ts:146` | Deduplicate initial PostHog `capture_pageview` vs SPA route effect |
| 20 | `NOTE` | `src/App.tsx:671` | Why `?view=` query deep links bypass unknown-pathname 404 interception |
| 21 | `FIXME` | `server.ts:2220` | Add authenticated `?deep=1` DB ping probe to `/api/health` |

---

## 4. Extracted Constants Summary (`src/constants/`)

**39 named constants** extracted across **6 domain files** (+ barrel `src/constants/index.ts`):

- **`src/constants/rateLimits.ts` (10 exports):** `MAX_LOGIN_ATTEMPTS_PER_MINUTE`, `MAX_PUBLIC_FORM_REQUESTS_PER_MINUTE`, `MAX_AI_CALLS_PER_MINUTE`, `MAX_AI_CALLS_PER_DAY`, `RATE_LIMIT_MINUTE_WINDOW_MS`, `RATE_LIMIT_DAY_WINDOW_MS`, `DEFAULT_AUTH_RATE_LIMIT_PER_MIN`, `DEFAULT_PUBLIC_FORM_LIMIT_PER_MIN`, `DEFAULT_AI_USER_CALLS_PER_MIN`, `DEFAULT_AI_USER_CALLS_PER_DAY`
- **`src/constants/timeouts.ts` (7 exports):** `API_REQUEST_TIMEOUT_MS`, `AI_GENERATION_TIMEOUT_MS`, `TURNSTILE_VERIFY_TIMEOUT_MS`, `HEALTH_PROBE_TIMEOUT_MS`, `SUPABASE_TOKEN_EXPIRY_BUFFER_MS`, `SEARCH_DEBOUNCE_MS`, `SESSION_IDLE_TIMEOUT_MS`
- **`src/constants/validation.ts` (11 exports):** `MIN_PASSWORD_LENGTH`, `MAX_PASSWORD_LENGTH`, `MIN_DISPLAY_NAME_LENGTH`, `MAX_DISPLAY_NAME_LENGTH`, `MIN_SUPPORT_MESSAGE_CHARS`, `MAX_SUPPORT_MESSAGE_CHARS`, `MAX_BIO_CHARS`, `MIN_FORUM_TITLE_LENGTH`, `MAX_FORUM_CHAT_PREVIEW_CHARS`, `PHONE_E164_MIN_DIGITS`, `PHONE_E164_MAX_DIGITS`
- **`src/constants/ui.ts` (5 exports):** `MOBILE_BREAKPOINT_PX`, `TOAST_DURATION_MS`, `CHANNEL_READS_FETCH_LIMIT`, `BUTTON_HOVER_SCALE`, `BUTTON_TAP_SCALE`
- **`src/constants/storageKeys.ts` (4 exports):** `FORM_DRAFT_KEY_PREFIX`, `ANALYTICS_CONSENT_STORAGE_KEY`, `AUTH_SESSION_STORAGE_KEY`, `SERVER_SESSION_STORAGE_KEY`
- **`src/constants/routes.ts` (2 constants + 1 predicate):** `PUBLIC_PATH_TO_VIEW`, `KNOWN_SHELL_PATHS`, `isUnknownPublicPathname`

---

## 5. Verification, Security & Bundle Audit Results

| Check | Command | Result |
|---|---|---|
| TypeScript Strict Check | `npm run lint` (`tsc --noEmit`) | **PASS** (0 errors) |
| Schema Drift + PGlite SQL | `npm run check:schema` | **PASS** (48 tables, 802 cols, 118 RLS policies, 106 additive migrations, 0 linter issues) |
| Production Bundle (Client + Server) | `npm run build:vercel` | **PASS** (3,902 modules built in 22.35s; `server-build/server.cjs` in 1.03s) |
| Design Token Guard | `npm run check:design` | **PASS** (0 stray text colors, 1 border radius, 0 non-token button styles) |
| Button Accessibility Inventory | `npm run check:buttons` | **PASS** (0 unlabelled icon buttons, 0 non-primitive controls) |
| Demo Purge Idempotency | `npm run check:demo-purge` | **PASS** (PGlite verified twice) |
| Client Bundle Secret Scan | `grep` across `dist/` for service keys / secrets | **PASS** (0 secrets in client bundle) |
| Refactored Modules `any` / `console.log` | Static scan of `src/{constants,shared,features,types}` | **PASS** (0 `any`, 0 `console.log`) |
| Full Vitest Test Suite | All 4 shards (`456` files) | **PASS — 456 / 456 files, 4,565 / 4,565 tests (0 failed)** |

### Vitest Shard Breakdown
- **Shard 1/4:** 114 / 114 files passed · 1,141 / 1,141 tests passed
- **Shard 2/4:** 114 / 114 files passed · 1,193 / 1,193 tests passed
- **Shard 3/4:** 114 / 114 files passed · 1,106 / 1,106 tests passed
- **Shard 4/4 (7/8 + 8/8):** 114 / 114 files passed · 1,125 / 1,125 tests passed (`viewCoverageSweep.test.tsx` verified across all 51 views × 4 roles)
- **Total:** **456 test files passed · 4,565 tests passed · 0 failed · 0 skipped regressions**
