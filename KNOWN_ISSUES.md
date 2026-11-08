# Known Issues & Trade-Offs

A running list of technical debt, browser quirks, and deliberate architectural compromises in `School-Connect`. Nothing listed here is a launch blocker, and none of it weakens auth, RLS, or payment integrity — these are the rough edges a maintainer should know about before touching the surrounding code.

---

## 1. Per-Channel Unread Count Fan-Out (`src/features/chat/api/channelReadsApi.ts`)

- **What happens:** When `channel_reads` has unread rows after a user's `last_read_at`, `countUnreadSince()` issues one `HEAD` count query per channel (`select('id', { count: 'exact', head: true })`).
- **Why we left it for now:** Typical student/teacher accounts belong to 5–12 active channels, where parallel `HEAD` requests finish in <80 ms.
- **Planned fix:** Replace with a single `count_unread_by_channels(uuid[])` Postgres RPC once institution cohorts exceed ~25 channels per teacher.

## 2. Main Client Entry Chunk Size (`dist/assets/index-*.js` ~1.52 MB raw / ~449 kB gzip)

- **What happens:** Heavy role shells (`TeacherDashboard`, `InstitutionPortal`, `AdminConsoleView`, `CBTTestEngine`, `BookStore`, `ForumView`, PDF worker) are lazy-loaded via `React.lazy`, and vendor chunks (`supabase`, `motion`, `lucide`, `mathRenderer`, `pdf`) are split out in `vite.config.ts`. The core authenticated shell (`App.tsx` + `AppContext.tsx` + `dataService.ts`) still lands in a ~449 kB gzipped entry chunk.
- **Why we left it for now:** Splitting `dataService.ts` aggressively risks breaking offline local-mode parity and the synchronous cache-hydration path on cold mobile boots.
- **Planned fix:** Extract local-mode seed fixtures and admin-only `dataService` mutations behind dynamic imports after v2.2 telemetry confirms cold-load p95 on budget Android devices.

## 3. `navigator.onLine` False Positives on Captive Wi-Fi (`src/shared/hooks/useOnlineStatus.ts`)

- **What happens:** Campus and hostel Wi-Fi networks with unauthenticated captive portals report `navigator.onLine === true` even though upstream HTTPS requests fail or return HTML login pages.
- **Why we left it for now:** Periodic background `/api/health` polling on every tab burned mobile data for students tethering over 4G.
- **Mitigation already in place:** `aiService.ts` and `httpClient.ts` detect HTML error/captive responses (`looksLikeHtml`) and surface clean network errors, while `offlineSync.ts` keeps failed writes queued in `localStorage` until a real 2xx write succeeds.

## 4. Redis Counter Serialization Format (`src/server/core.ts`)

- **What happens:** The atomic Lua rate-limit script (`INCR_SCRIPT`) decodes/encodes `{ count, resetAt }` JSON payloads via `cjson` inside Redis so existing rolling-window keys stay compatible across deploys.
- **Why we left it for now:** Switching mid-release to bare integer keys (`INCR` + `PEXPIRE`) would misread live JSON keys until TTL expiry.
- **Planned fix:** Cut over to a `v2:` key prefix using native `INCR` + `PTTL` when we next bump rate-limit key namespaces.

## 5. Multi-Tab Form Draft Last-Write-Wins (`src/shared/hooks/useFormDraft.ts`)

- **What happens:** `useFormDraft` persists debounced form state to `localStorage` (`sc_draft_*`) without `BroadcastChannel` coordination. Opening the same form in two browser tabs means whichever tab types last wins.
- **Security note:** Credential keys (`password`, `otp`, `token`, `cvv`, `secret`, etc.) are stripped before serialization, and every `sc_draft_*` key is purged on sign-out (`authService.ts`).

## 6. PostHog Double Initial Pageview When Consent Already Granted (`src/lib/analytics.ts`)

- **What happens:** When a returning user already opted into analytics, `posthog.init(..., { capture_pageview: true })` records the initial document load and the `App.tsx` route effect also records the initial `AppView`.
- **Why we left it for now:** Keeping `capture_pageview: true` preserves UTM attribution on static `/privacy` and `/terms` landings before React hydrates. Disable `capture_pageview` once SPA `$pageview` carries full referrer props.
