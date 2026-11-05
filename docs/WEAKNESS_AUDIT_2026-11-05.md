# School-Connect — Full Weakness Audit (2026-11-05)

> **Perspective:** ek 5-saal experienced full-stack dev jo is repo ko code review + production-readiness audit ke liye khola hai.
> **Scope:** poora repo — `server.ts` (11,595 lines), `src/server/*` (20,022 lines), `src/**` (285,309 lines), `supabase/migrations/*` (50+), CI, Docker, Vercel config, dependencies.
> **Rule:** har finding ke saath **file:line** proof hai. Jo verify nahi hua, wo "assumption" bola gaya hai — kuch bhi hawa me nahi likha.

---

## 0. TL;DR — asli baat

Ye codebase **beginner-level "exposed" nahi hai**. Isme rate limiting, RLS, HMAC session, timing-safe compare, SSRF guard, answer-column revoke, migration guards — sab kuch hai. Jo actually problem hai wo ye hai:

1. ~~**CI band hai.**~~ → **fixed** (`.github/workflows/ci.yml`). Ye tha sabse bada issue: 4,663 tests + tsc + schema-drift + migration tests kabhi chalte hi nahi the.
2. ~~**"Local/demo mode" ek doosra product hai** jismein server client ki baat maan leta hai (role, account id, answer keys).~~ → **fixed** (server ab id/role khud tay karta hai, local-seed par session zaroori, signout real).
3. **Dual source of truth** (localStorage + Supabase) — 93 storage keys, 136 `getStorageMode()` branches. Har bug ka root yahi hai. **⏳ open**
4. **God files**: `server.ts` 11,595 lines, `AppContext.tsx` 10,280 lines / 58 `useState`, 30 duplicated `*Desk.tsx` files. **⏳ open**
5. ~~**Security headers galat layer pe hain.**~~ → **fixed** (inline scripts `public/boot.js` / `landing.js` me, `vercel.json` me HSTS + enforcing frame/object/base policy + Report-Only full CSP).

---

## 0b. Status — 2026-11-05 (same day, second pass)

Ye audit likhne ke baad usi din **7 findings fix** kar diye gaye. Jo bacha hai wo neeche
"Still open" me hai — kuch bhi "fixed" mark nahi kiya gaya jab tak test/command se
verify nahi hua.

| Finding | Status | Kahan |
| --- | --- | --- |
| **N1** CI disabled | ✅ fixed | `.github/workflows/ci.yml` (npm-publish hata diya) |
| **S1** client `role`/`id` → signed token | ✅ fixed | `server.ts` `publicProfileFields` + `appSession.createAccount` |
| **S2** unauthenticated answer-key endpoint | ✅ fixed | `server.ts` `/api/question-banks/local-seed` + `requireAppAuth` |
| **S3** CSP wrong layer / dead inline scripts | ✅ fixed | `public/boot.js`, `public/landing.js`, `vercel.json` |
| **S4** no logout / revocation | ✅ fixed | `appSession.revoke*`, `/api/auth/local/signout`, password reset |
| **S6** spoofable rate limiting | ✅ fixed (config) | `TRUST_PROXY` env + boot warning |
| **S7** anonymous AI quota burn | ✅ fixed (config) | `ALLOW_ANONYMOUS_AI` (prod default: off) |
| **S8** account enumeration | ✅ fixed | `INVALID_CREDENTIALS` |
| **S10** provider error text on screen | ✅ fixed | correlation id only |
| **A7/R?** institution_admin cross-tenant grading | ✅ fixed | `src/server/grading.ts` campus-scoped |
| **N3** no coverage | ✅ fixed | `@vitest/coverage-v8`, `npm run test:coverage`, CI artifact |
| **S11** upload MIME trust | ❌ **already fixed before this audit** | `src/lib/uploadGuard.ts` (magic bytes + SVG/HTML reject). Pehla claim at `server.ts:9711` fileFilter dekhkar tha — handler real bytes check karta hai. |
| **P3** images without `alt` | ❌ **finding galat tha** | Grep se count galat aaya; har `<img>` me `alt` hai. |
| A1, A2, A3, A4, A5, A8, N2, N4, N5, N6, R1, R2, R4, R5 | ⏳ still open | neeche wahi sections |

---

## 1. Verification log (jo maine actually chalaya)

| Command | Result |
| --- | --- |
| `npm ci` | 542 packages, 0 prod vulnerabilities (`npm audit --omit=dev`) |
| `npm run lint` (tsc, 6 GB heap) | ✅ **clean** — zero type errors |
| `npx tsc --noEmit` (default heap) | ❌ **OOM crash** — `--max-old-space-size` ke bina typecheck hi nahi chalta (N4) |
| `vitest run src/server/__tests__` | ✅ 67 files / **814 tests pass** (29s) |
| `vitest run src/components` | ✅ 56 files / **385 tests pass** (160s — slow) |
| `vitest run src/services src/utils` | ✅ 42 files / **406 tests pass** (38s) |
| `vitest run src/lib/__tests__` (294 files) | ⚠️ **20 min baad bhi khatam nahi hua** (2-core / 4 GB box); files alag-alag chalane par pass hote hain (N3) |
| `npm run check:buttons` | ✅ pass (39 files, 289 tags) |
| Manual: secrets in git history | ✅ clean — sirf `.env.example`, koi `.env`/`.pem`/service-account commit nahi hua |
| Manual: `eval`/`innerHTML`/`new Function` | ✅ clean — sirf KaTeX `dangerouslySetInnerHTML` with `trust:false` (`src/utils/mathRenderer.tsx:44`) |

**Matlab:** build aur core tests theek hain. Problem security config, architecture aur process me hai — code ki "quality" me nahi.

---

## 2. Security findings

### 🔴 S1 — Client-supplied `role` + `id` ko server signed token me daal deta hai (privilege escalation)

**Kahan:**
- `server.ts:3080-3091` — `publicProfileFields()` client profile se `'id'`, `'role'`, `'purchasedItems'`, `'linkedChildIds'` accept karta hai
- `server.ts:3101` — `POST /api/auth/local/signup`
- `src/server/appSession.ts:377` — `role: String(input.profile?.role ?? existing?.role ?? 'student')`
- `server.ts:9616-9627` — `refreshRole()` DB na hone par **token wala role hi fallback** rakhta hai

**Attack (local/demo deployment, jahan Supabase configured nahi hai):**
```bash
curl -X POST https://<site>/api/auth/local/signup \
  -H 'content-type: application/json' \
  -d '{"email":"x@y.com","password":"Passw0rd1","profile":{"role":"institution_admin","id":"SC-INS-0001"}}'
# → response me signed appToken + role: institution_admin
```
Us token se `requireRole('institution_admin','teacher')` wala `/api/admin/overview` khul jaata hai (`server.ts:9647`), aur `req.user.role` par bharosa karne wale saare handlers — `src/server/teacherClassroom.ts:158`, `src/server/learnerClassroom.ts:205`, `src/server/grading.ts:90` (`institution_admin` = ownership bypass).

**Saath me S1b (account takeover, same mode):** `createAccount()` client ka `id` le leta hai (`appSession.ts:367-370`) aur `writeRecord()` **`id` se bhi likhta hai** (`appSession.ts:265-268`). Koi bhi victim ka `id` guess/known karke naya account bana de → us id ka record overwrite ho jaata hai.

**Fix (30 min):**
- Signup me `role` **kabhi** body se na lo. Server tay kare: self-serve signup = `student`/`parent`; teacher/institute = invite/approval flow se.
- `id` server generate kare (`local_<random>`), client ka id ignore karo.
- `purchasedItems` / `linkedChildIds` server-side entitlement table se aayein, request se nahi.

---

### 🔴 S2 — Unauthenticated endpoint poora answer-key + explanation serve karta hai

**Kahan:** `server.ts:9130` → `/api/question-banks/local-seed` bina kisi auth ke.
`src/server/questionBanks.ts:285-295` → `bankAsClientPayload()` **poora** `BankQuestion` bhejta hai, jisme `correctOptionIndex`, `correctOptionIndices`, `numericalAnswer`, `explanation` sab hai (`questionBanks.ts:42-65`).

**Impact:** jis bhi deployment par Supabase config nahi hai (demo/preview), ek `curl` me saara JEE/NEET/WBJEE bank **answer key ke saath** scrape ho jaata hai. Gate sirf `localAuthEnabled()` = `!supabaseAuthConfigured()` hai (`server.ts:3075-3077`).

**Fix:** `requireAppAuth` lagao + `bankAsClientPayload()` me se answer fields strip karo; scoring server-only rakho. (Waise bhi `ANSWER_COLUMNS_REMOVED` pattern already `server.ts:8744` me maujood hai — wahi contract yahan bhi lagao.)

---

### 🟠 S3 — Security headers galat layer pe: Vercel pe CSP hi nahi, Docker pe CSP apne scripts block karta hai

**Do contradictions:**

1. **Docker/self-host:** `helmet` CSP `script-src: ["'self'"]` (`src/server/securityHeaders.ts:236`) — lekin `index.html` me **3 inline `<script>`** hain (line 16 theme bootstrap, 44 signed-out redirect, 274 error capture) aur **koi nonce/hash nahi** (`grep nonce` = 0 matches). Browser `'self'` ke saath inline script block karta hai → production me theme no-flash fix, `/` redirect aur error capture **dead** ho jaate hain, console me CSP violations.
2. **Vercel pe:** `dist/index.html` CDN se serve hota hai, Express sirf `/api` handle karta hai (`api/index.mjs`). `vercel.json` ke `headers` me sirf 3 headers hain — **CSP, HSTS, X-Frame-Options, frame-ancestors kuch nahi**. Matlab saara `securityHeaders.ts` + helmet kaam production ke primary target pe **apply hi nahi hota**.

**Fix:** inline scripts ko `public/boot.js` me nikaalo (ya index.html rewrite middleware me `sha256-...` hash inject karo), aur `vercel.json` ke headers me CSP + HSTS add karo — warna dono deploy targets me se ek bhi fully protected nahi hai.

---

### 🟠 S4 — Server-side logout / token revocation nahi hai

- `appSession` stateless HMAC hai; token verify sirf signature + `exp` dekhta hai (`src/server/appSession.ts:306-327`).
- Client logout sirf local hai (`src/services/authService.ts:1728` Supabase signOut).
- Access token **12h**, refresh **30d**, aur refresh token **rotate/red-flag nahi hota** (`appSession.ts:334-336`).
- Password change hone par purane sessions **valid rehte hain**.

**Impact:** token leak (S5 ke through) = 12h guaranteed access, 30d refresh; user "logout" karne ke baad bhi attacker andar.

**Fix:** token me `jti` daalo, KV me revocation set rakho, `/api/auth/logout` route banao, password change/role change pe `jti` kill karo, refresh pe rotation + reuse-detection.

---

### 🟠 S5 — Session token + password digest + PII sab localStorage me

- **93 distinct `sc_*` keys**, 720 `localStorage` touchpoints.
- `sc_auth_session` (app token + refresh token), `sc_demo_accounts` (pbkdf2 password digest + salt — `authService.ts:390,575`), profile PII, answer keys, attempts, orders.

**Impact:** koi bhi XSS ya browser extension = full account takeover + 30 din persistence. CSP khud S3 ki wajah se weak hai.

**Fix:** session ko `HttpOnly; Secure; SameSite=Lax` cookie me shift karo (ya memory-only), localStorage me sirf non-sensitive prefs.

---

### 🟡 S6 — Rate limiting spoofable aur per-instance

1. `app.set('trust proxy', 1)` **hardcoded** hai (`server.ts:259`). Self-hosted deploy jo seedha internet pe hai (proxy ke bina) → `X-Forwarded-For: 1.2.3.<random>` bhej ke **har limiter bypass** (dev-login, OTP, AI 20/min, signup).
2. `REDIS_URL` na ho to counters per-process hain (`apiRateLimit.ts`, `MemoryKVStore` in `core.ts:270`). Serverless par AI limit = 20/min **× N instances**.

**Fix:** `TRUST_PROXY` env se configurable (default `false` self-hosted); production me Redis na ho to boot pe fail-fast ya loud banner.

---

### 🟡 S7 — AI endpoints bina login ke khulte hain (quota burn)

`requireAiAuth` (`server.ts:1100-1111`): "Supabase configured nahi + credential nahi → `next()`". Matlab demo/local deployment par koi bhi anonymous user `/api/ai/chat`, `/api/freeai/study`, `/api/ai/progress-report` se **platform ki paid Gemini key** jalata reh sakta hai — sirf IP budget (jo S6 se spoofable hai).

**Fix:** demo mode me AI ko off karo ya per-instance daily hard cap lagao; BYOK ko hi default karo.

---

### 🟡 S8 — Account enumeration (3 jagah)

| Endpoint | Leak | Line |
| --- | --- | --- |
| `/api/auth/local/signin` | `NO_ACCOUNT` vs `BAD_PASSWORD` | `server.ts:3185` |
| `/api/auth/local/signup` | `ACCOUNT_EXISTS` | `server.ts:3127` |
| password reset / OTP | "code bhej diya" vs "account nahi hai" (assumption — flow-wise verify karna hoga) | — |

**Fix:** ek generic message + constant-time response shape (dummy hash verify karo taaki timing bhi same ho).

---

### 🟡 S9 — Password policy weak, admin ke liye MFA nahi

`src/lib/validate.ts:35-46`: min 8 chars, letter + digit. No breach-list (HIBP), no max-length guard, no lockout counter per account (sirf IP limiter), no MFA — jabki platform-admin ek hi email-allowlist se poora multi-tenant data + paisa dekhta hai (`isPlatformAdminEmail`, 21 jagah hand-rolled check).

**Fix:** zxcvbn/HIBP k-anonymity check, 12+ chars for staff roles, TOTP for `PLATFORM_ADMIN_EMAILS`.

---

### 🟢 S10 — Provider error text student ki screen tak pahunchta hai

`server.ts:10721`:
```ts
reply: `${fb.reply}\n\n⚠️ ... chhat route threw: ${String(err?.message || 'unknown error').slice(0, 120)}`
```
Ye khud repo ke apne rule ke against hai (`apiResponseBody.test.ts` — "no credential name reaches a client"). Provider errors me URL, model name, kabhi key prefix aata hai.

**Fix:** sirf `correlationId` dikhao, detail log me.

---

### 🟢 S11 — ~~Upload validation client ke `mimetype` par~~ → **galat finding, pehle se fixed**

`server.ts:9711-9727` ka multer `fileFilter` client MIME dekhta hai — **lekin** uske turant baad
handler asli bytes check karta hai: `screenUpload()` in `src/lib/uploadGuard.ts` (magic-byte
sniffing + SVG/HTML/XML/JS active-content reject + declared-vs-real mismatch). SVG yahan
categorical reject hai.

**Sabak:** fileFilter dekhkar conclusion mat nikaalo — poora handler padho. (Isi wajah se maine
apna naya duplicate sniffer likh ke **delete** kar diya, code duplicate na ho.)

---

### 🟢 S12 — Chhote hygiene issues

- `X-XSS-Protection: 1; mode=block` — obsolete, modern browsers ignore karte hain, kuch legacy me ulta issue (`server.ts:688`).
- `style-src 'unsafe-inline'` CSP me hai (KaTeX inline styles ki wajah se) — acceptable trade-off, but note karo.
- CORS `!origin → allow` (`server.ts:398`) — browser ke liye theek, curl ke liye irrelevant; token-in-header hai isliye CSRF risk nahi.

---

## 3. Architecture / maintainability

### 🟠 A1 — `server.ts` ek 11,595-line monolith hai

| Metric | Value |
| --- | --- |
| `server.ts` lines | **11,595** |
| Routes (`app.get/post/...`) total | **141** (87 `server.ts` ke andar) |
| `src/server/*.ts` | 20,022 lines / 53 modules |
| `try {` blocks in `server.ts` | **116** |
| `console.*` in `server.ts` | **144** |

Ek hi file me auth, payments, AI provider chain, admin console, uploads, static serving, source-download page (HTML template string ke andar), test engine — sab.

**Why it hurts:** merge conflicts, koi naya dev 11k lines padhe bina change nahi kar sakta, koi route handler 300+ lines ka hai, aur aap already code me comment likh rahe ho "this used to bite us" — matlab regression history file me hi chhupi hai.

**Fix:** routes ko domain routers me todo (`routes/auth.ts`, `routes/tests.ts`, `routes/store.ts`), shared `AppDeps` object (typed) pass karo. Target: koi file > 600 lines na ho.

---

### 🟠 A2 — `requireRole` poore codebase me **ek baar** use hua hai

`src/server/core.ts:235` par ek proper RBAC middleware hai — lekin use sirf `server.ts:9647` (ek route) par hota hai. Baaki 21 routes me platform-admin check **haath se copy-paste** hai:
```
grep -c "isPlatformAdminEmail(" → 21 occurrences (server.ts + src/server/*)
```
Aur role DB se re-read bhi sirf 4 jagah hota hai.

**Fix:** `requirePlatformAdmin()` aur `requireInstitutionScope()` middleware banao, har route pe lagao, aur ek test likho jo assert kare "har `/api/platform-admin/*` route pe admin middleware lagi hui hai" (route-table introspection se).

---

### 🟠 A3 — `AppContext.tsx`: 10,280 lines, 58 `useState`, 190 consumers

- Koi selector nahi, koi `react-query`/`swr` nahi — poora server-state manually `useState` + `localStorage` + `useEffect` se sync hota hai.
- 367 `useEffect` poore app me.
- Ek counter update = poori app tree re-render (jab tak har consumer `memo` na ho).

**Fix:** state ko 5–6 contexts me todo (auth, ui/theme, content, chat, commerce, demo), server state ke liye TanStack Query lao, `useSyncExternalStore`/zustand se selector-based subscriptions.

---

### 🟠 A4 — Har screen do baar likhi hai (`*Desk` duplication)

**30 `*Desk.tsx` files.** Do example:

| Mobile | Desktop | Lines |
| --- | --- | --- |
| `DoubtChatSystem.tsx` 2,860 | `DoubtChatSystemDesk.tsx` 2,853 | ~5,700 |
| `ProfileModal.tsx` 2,853 | `ProfileModalDesk.tsx` 2,868 | ~5,720 |
| `AIStudyTools.tsx` 2,071 | `AIStudyToolsDesk.tsx` 1,541 | ~3,600 |

Har bug fix do jagah, har feature do jagah, aur ab already drift ho raha hai (aiStudyTools me 500-line ka farq).

**Fix:** ek component + responsive layout (CSS/tailwind breakpoints), ya ek `useIsDesktop()` hook se sirf layout switch karo — logic shared rakho.

---

### 🟠 A5 — Dual source of truth: localStorage **aur** Supabase, dono

- `getStorageMode()` **136** branches, `'local'` mode ke liye **34** special cases services me.
- Do auth systems (Supabase Auth + app-session + local accounts), do scoring paths, do money paths (plan ledger vs local copy), do chat transports.

Ye architecture ki sabse mehngi weakness hai: har naya feature **2× likhna** padta hai, aur "mera device pe dikh raha hai, doosre pe nahi" class ke bugs yahin se aate hain (aapke apne docs isi ka zikr karte hain).

**Fix (strategic):** local mode ko **explicit read-only demo** banao (ek flag, ek adapter, mock data), production code path ek hi rakho. Ya `StorageAdapter` interface banao jisme local implementation sirf demo ke liye ho — branches spread na hon.

---

### 🟡 A6 — Type safety nominal hai

| Metric | Count |
| --- | --- |
| `any` / `as any` / `<any>` | **727** |
| `@ts-ignore` / `@ts-expect-error` / `eslint-disable` | 14 |
| `tsconfig` `strict` | `true` (good) |

`strict` on hai lekin `any` se bypass ho jaata hai — API boundaries (`req.body as any`, `(test as any).is_public`) par hi safety tooti hai.

**Fix:** `zod` already dependency hai (`^4.5.4`) — **request bodies ko zod se parse karo**, `any` par `@typescript-eslint/no-explicit-any` warn lagao, dheere-dheere count kam karo (target: <100).

---

### 🟡 A7 — Schema 3 jagah duplicate hai

| File | Lines |
| --- | --- |
| `supabase/migrations/*.sql` | 50+ files |
| `supabase/dashboard_setup.sql` | **12,512** |
| `supabase/setup/setup_part1-4.sql` | (split copy) |
| `supabase/RUN_PENDING_MIGRATIONS.sql` | 1,277 |

Inhe sync rakhne ke liye 6 custom scripts hain (`sync-setup-sql.mjs`, `audit-schema-drift.mjs`, `check-sql-applies.mjs`, …). Ye kaam karta hai — lekin ye ek **home-grown migration framework** hai jo Supabase CLI ke saath compete kar raha hai.

**Fix:** `supabase db push` + CLI migrations ko single source banao; `dashboard_setup.sql` ko generate-only artifact declare karo (CI me `--check`).

---

### 🟡 A8 — Repo ko data warehouse bana diya gaya hai

| Path | Size | Files |
| --- | --- | --- |
| `books/` (PDFs) | **88 MB** | 71 tracked PDFs |
| `data/` (question banks JSON) | **49 MB** | 36 |
| `public/question-assets/` | 20 MB | 1,386 PNGs |
| `.git` pack | **66.5 MB** | 4,540 tracked files |

`.gitignore` me `books/**/*.pdf` already hai — matlab PDFs **pehle commit ho chuke hain** aur ignore sirf naye pe lagta hai. Clone time badhta jaayega, GitHub me hard limit 1 GB hai.

**Fix:** Git LFS (ya R2/S3 + manifest JSON), images ko build pe AVIF/WebP me convert, question banks ko versioned release artifact banao.

---

### 🟢 A9 — Duplicate skill docs

`.agents/skills/**` (133 files) aur `agent/skills/**` (133 files) — already **differ** kar rahe hain (`diff` ne difference dikhaya). Dono ko ek rakho, ya ek ko generated artifact declare karo.

---

## 4. Quality / process (yahi sabse zyada damage kar raha hai)

### 🔴 N1 — CI **completely disabled** hai

```
.github/
├── ci.workflow.yml          ← yahan pada hai, chalta NAHI
└── workflows/
    └── npm-publish.yml      ← sirf release pe, aur wo bhi always-fail
```

File ke apne header me likha hai:
> `git mv .github/ci.workflow.yml .github/workflows/ci.yml`

Matlab: `tsc`, 4,663 tests, schema-drift audit, Postgres migration tests, SQL-apply checks — **kabhi run nahi hote**. PRs bina kisi check ke merge ho rahe hain (229 PRs already merge hue hain).

Aur `npm-publish.yml` har release pe `npm publish` chalata hai jabki `package.json` me `"private": true` hai → **100% fail rate**.

**Fix (15 minute, sabse bada ROI):** file move karo, `npm-publish.yml` delete karo, branch protection me CI required karo.

---

### 🔴 N2 — Lint/format tooling hai hi nahi

| Tool | Status |
| --- | --- |
| ESLint | ❌ not installed (`grep -c eslint package.json` = 0) |
| Prettier | ❌ |
| `.editorconfig` | ❌ |
| Husky / lint-staged | ❌ |
| commit hook | sirf `commit-msg` (identity check) |

4,540 files, 285k lines — style/inconsistency ab convention pe chalti hai. Isi wajah se 727 `any`, 5 empty catch, mixed patterns bache hue hain.

**Fix:** ESLint 9 flat config + `typescript-eslint` recommended + Prettier + lint-staged pre-commit.

---

### 🟠 N3 — Test suite slow hai, aur coverage pata hi nahi

| Metric | Value |
| --- | --- |
| Test files | 460 |
| Test cases | **4,663** |
| Server suite | ✅ 29s |
| Components suite | ⚠️ 160s (jsdom) |
| `src/lib/__tests__` (294 files) | ⚠️ 20 min baad bhi khatam nahi hua (`--maxWorkers=2` ke saath bhi), 2-core box |
| Coverage config | ❌ **nahi hai** — koi `coverage` block, koi threshold nahi |

4,663 tests hone ka matlab coverage nahi. Kaunsa `server.ts` route untested hai — pata nahi.

**Fix:** `@vitest/coverage-v8`, threshold (line 60% / critical modules 85%), suite ko `projects` me split karo (unit / component / integration), slow files ko `testTimeout` do.

---

### 🟠 N4 — Typecheck ke liye 6 GB heap chahiye

`npm run lint` = `node --max-old-space-size=6144 ... tsc`.
Plain `npx tsc --noEmit` **OOM crash** hua (verified, 2 GB limit). Matlab:
- 4 GB CI runner / student laptop pe typecheck fail,
- editor ka TS server bhi struggle karega,
- aur CI me hamesha custom invocation yaad rakhni padegi.

**Cause:** ek hi program me `server.ts` + 285k lines + `allowJs: true` + `paths` alias. **Fix:** project references (`tsconfig.server.json` / `tsconfig.client.json`), `incremental: true`, `skipLibCheck` already on hai.

---

### 🟠 N5 — "Audit-by-test" anti-pattern

`teacherAudit1..11.test.tsx` — ye tests **app ko boot karte hain aur findings `/tmp/teacher-audit.json` me likhte hain, assert nahi karte** (`src/lib/__tests__/auditRecorder.ts:1-10`). 15 minute ka suite, default run se excluded (`vitest.config.ts` exclude list).

Aap ek smarter cheez bana rahe ho — self-documenting audits. Lekin `assert` na hone se **koi regression nahi rokta**: audit critical finding likh de, test green ho jaaye.

**Fix:** har audit finding ko `expect().toEqual('pass')` me convert karo (ya `test.fails` se known-issue pin karo), taaki fix hone ke baad test lock ho.

---

### 🟡 N6 — No E2E / browser tests

Playwright/Cypress nahi hai. Real user flow (signup → OTP → test start → submit → result → PDF) sirf jsdom + mocked services se cover hai. Isi liye "production pe hi dikhta hai" bugs aate hain — jaise CSP/inline script (S3) e2e test me 1 second me pakda jaata.

---

### 🟡 N7 — Dual lockfiles

`bun.lock` (110 KB) + `package-lock.json` (312 KB) dono commit hain, CI `npm ci` chalata hai, Docker `npm ci` chalata hai. Bun use nahi hota → `bun.lock` drift karta rahega.

---

### 🟡 N8 — Config surface bahut bada hai

`.env.example` = **428 lines, ~100 variables** (Supabase, Firebase, Groq, Gemini, NVIDIA, free.ai, Razorpay, UPI, Redis, Tally, Brevo, TURN, Sentry, …). Ek galat var = feature silently off (`VITE_` vs non-`VITE_`, `SUPABASE_URL` vs `VITE_SUPABASE_URL` dono support).

**Fix:** ek boot-time config validator (zod) jo dev/prod ke liye required set check kare aur **ek clear error** de — comments already is problem ko describe karte hain, code me enforce karo.

---

## 5. Reliability / data

### 🟠 R1 — In-memory state default hai (serverless par silent break)

OTP store, rate-limit counters, job queue, local accounts — sab `MemoryKVStore` (`src/server/core.ts:270`) pe chalte hain jab `REDIS_URL` nahi hota. Serverless par:
- OTP ek instance pe banta hai, doosre pe verify nahi hota
- rate limit per-instance
- accounts restart pe gayab

Code warn karta hai, lekin **fail nahi karta** → production me "intermittent 401/OTP galat hai" class ke bugs.

**Fix:** `NODE_ENV=production && VERCEL && !REDIS_URL` → boot pe throw (ya `/api/health` red + alert).

---

### 🟠 R2 — Migration state ka koi single source nahi

Migrations by-hand apply hote hain (`RUN_PENDING_MIGRATIONS.sql`, `CHECK_PENDING_MIGRATIONS.sql`). "Production me kaunsi migration lagi hai?" ka jawab kisi file me nahi hai. 50+ files, koi `down`/rollback script nahi.

**Fix:** `supabase_migrations.schema_migrations` ko truth banao, `supabase db push` se apply karo, rollback ke liye kam se kam destructive-change ke liye reverse SQL.

---

### 🟡 R3 — Payments: UPI webhook ek shared secret pe

`src/server/paymentRoutes.ts:600`:
```ts
const given = String(req.header('x-upi-webhook-secret') || (req.body || {}).secret || '');
```
- Compare timing-safe hai (good, `:86-97`) ✅
- Lekin **body me bhi secret accept** hota hai → proxies/logs me leak, aur replay window documented nahi
- No HMAC over body → koi bhi secret jaan-ne wala arbitrary order `paid` kar sakta hai
- Razorpay signature verification present hai (`:235`) ✅

**Fix:** body-fallback hatao, `X-Timestamp` + HMAC-SHA256(body) verify karo, 5-min replay window, aur ek `payment_events` table me idempotency key.

---

### 🟡 R4 — Service-role blast radius

`getSupabaseRest()` (service role, RLS bypass) **bahut** jagah use hota hai (payments, content, admin, chat, classroom). Ek scoping bug = cross-tenant data leak — aur repo me pehle aisa hua bhi hai (`server.ts:9637-9660` ka comment: `/api/data/:collection` C1 incident).

**Fix:** thin repository layer jisme har query pe `institution_id` mandatory ho (type-level), aur `getSupabaseRest()` ko sirf usi layer me import karne do (ESLint `no-restricted-imports`).

---

### 🟡 R5 — Data retention / deletion policy adhoori

- Soft delete hai (migration 009) lekin **kuch bhi purge nahi karta** → tables hamesha badhti rahengi.
- `docs/AI_CHAT_SESSION_RETENTION.md` hai — code me enforce hota hai ya nahi, verify karna baaki.
- Legal docs (`docs/legal/privacy-policy.md`) me retention period likha hai — usse code match karta hai ya nahi, ye ek test hona chahiye.

---

## 6. Performance / UX / accessibility

### 🟡 P1 — 20 MB PNG + koi image pipeline nahi

1,386 PNGs, 20 MB `public/question-assets`. AVIF/WebP variant, `srcset`, `loading="lazy"` — koi build step nahi. Mobile data pe LCP suffer karega (India-first product ke liye ye important hai).

### 🟡 P2 — Bundle strategy adhoori

`vite.config.ts` me 4 `manualChunks` (react/lucide/motion/supabase) — bas. 285k LOC, aur `AppContext` almost sab kuch import karta hai, to route-level splitting ka faayda limited. 46 `lazy()` calls hain lekin god-context unhe bhi pehle paint me kheench leta hai.

**Fix:** route-level `lazy` + `manualChunks` ko function banao + bundle analyzer CI me (`vite-bundle-visualizer`).

### 🟡 P3 — Accessibility coverage adhoori

| Check | Status |
| --- | --- |
| `<button>` inventory guard | ✅ `check:buttons` (289 tags) |
| `<img>` alt | ✅ verified — sabhi tags me `alt` hai (pehla count grep artefact tha) |
| axe / automated a11y | ❌ nahi |
| Reduced motion | ❌ inventory nahi (motion library heavy use) |
| Keyboard trap / focus management | ⚠️ manual, test nahi |

### 🟡 P4 — Error UX inconsistent

1,188 catch blocks (5 bilkul khaali), server pe ek `errorHandler`, client pe koi central error taxonomy nahi. Isliye kabhi raw `err.message`, kabhi "Invalid or expired session token" — jo aapke apne docs me #1 confusing failure tha.

### 🟢 P5 — Copy language mixed hai

Hinglish + English comments aur UI strings mix hain (`server.ts` ke comments Hinglish me, UI strings English/Hinglish mix). Team ke liye theek, lekin i18n ke liye koi extraction nahi — future me translate karna 4,000 strings chhaant-ne wala kaam hoga.

---

## 7. Still open — ab kya baaki hai

Fix hone ke baad bacha hua kaam, imaandaari se:

| # | Kya | Kyun chhoda | Effort |
| --- | --- | --- | --- |
| A1 | `server.ts` ko routers me todo | Refactor hai, ek sitting ka kaam nahi; behaviour risk ke bina karna hai | 3–5 din |
| A2 | `requirePlatformAdmin` middleware + route-table test | 21 hand-rolled check hain; ek-ek route migrate karke test ke saath | 1 din |
| A3 | `AppContext` todna | 190 consumers — mechanical but wide blast radius | 2–3 din |
| A4 | 30 `*Desk.tsx` duplicates merge | Har screen manually verify karni padegi | 4–6 din |
| A5 | localStorage ↔ Supabase dual source | Architectural decision chahiye (dono modes kis liye hain) | discussion |
| A8 | 88 MB PDFs / 20 MB PNGs git me | LFS/R2 migration + `.gitignore` fix | 1 din |
| N2 | ESLint + Prettier | 4,540 files ka reformat = alag PR, warna review impossible | 1 din + review |
| N4 | tsc 6 GB heap | Project references me todna | 0.5 din |
| N5 | audit-tests ko assertions me badalna | Har finding ke liye expectation likhni hai | 2 din |
| N6 | E2E smoke (Playwright, 5 flows) | Naya tooling + CI job | 2 din |
| R1 | prod me Redis mandatory (fail-fast) | Ops decision — chhote deploy todenge | 0.5 din |
| R2 | `supabase db push` par move karna | Migration history ka cutover | 1 din |
| R4 | service-role imports ko layer me lock karna | Repository layer banani hai | 3 din |
| R5 | retention/purge job | Legal text ke saath align karna hai | 1 din |

---

## 7b. Priority matrix — kya pehle (original, context ke liye)

| # | Fix | Effort | Risk agar na karo |
| --- | --- | --- | --- |
| 1 | **CI on karo** (`.github/ci.workflow.yml` → `workflows/ci.yml`, npm-publish delete) | 15 min | High — sab guards dead |
| 2 | **S1**: signup me client `role`/`id` reject karo | 30 min | Critical (demo deploy pwn) |
| 3 | **S2**: `local-seed` pe auth + answer strip | 30 min | Critical (content leak) |
| 4 | **S3**: CSP inline-script fix + vercel.json CSP/HSTS | 2 hrs | High (headers dono targets pe missing) |
| 5 | **S4**: logout/revocation + refresh rotation | 1 din | High (token theft = 30 din) |
| 6 | **S6/S7**: trust-proxy configurable + AI demo off | 2 hrs | Medium (abuse/cost) |
| 7 | **N2**: ESLint + Prettier + lint-staged | 3 hrs | Medium (quality drift) |
| 8 | **A2**: `requirePlatformAdmin` middleware + route-table test | 1 din | Medium |
| 9 | **A8**: Git LFS / assets out of git | 1 din | Slow clones, 1 GB limit |
| 10 | **A1/A3/A4**: monolith + god-context + Desk duplication | **ongoing refactor** | Long-term velocity |

**30-din plan:**
- Week 1: 1–3 (CI + 2 critical security)
- Week 2: 4–6 (headers, sessions, abuse)
- Week 3: 7–9 (tooling, RBAC, repo bloat)
- Week 4: coverage threshold + E2E smoke (5 flows) + split `server.ts` ke pehle 3 routers

---

## 8. Jo cheezein **achhi** hain (inhe mat todo)

Audit ka matlab sirf burai nahi — ye genuinely solid hai:

- ✅ `appSession` HMAC design: constant-time compare, access/refresh type separation, key source diagnostics (`appSession.ts:231-330`)
- ✅ OTP: 5-attempt budget, TTL, per-entry counters (`authCore.ts:103-170`)
- ✅ Payments: timing-safe compares, ordering checks, idempotent webhooks, amount from DB (not request) (`paymentRoutes.ts:86-97`, `server.ts:8785`)
- ✅ SSRF: NCERT proxy ka strict host allowlist + manual redirect + 3-hop cap (`ncertProxy.ts:8-12`)
- ✅ XSS: KaTeX `trust:false` pinned, `script-src-attr 'none'`, koi raw `innerHTML` nahi
- ✅ Secrets: git history clean, `.env` kabhi commit nahi hua, service-role key server-only
- ✅ Deps: `npm audit` → **0 vulnerabilities** (prod)
- ✅ Migration comments document *why*, nahi sirf *what* — rare and valuable
- ✅ 814 server + 385 component + 406 service tests passing; tsc clean
- ✅ Answer columns DB-level revoked (`ANSWER_COLUMNS_REMOVED`), paper embargo migrations

Ye baseline strong hai. Problem **discipline aur deployment surface** me hai, coding skill me nahi.

---

## Appendix — numbers ek jagah

```
server.ts                    11,595 lines  |  87 routes  |  116 try  |  144 console
src/server/*                  20,022 lines  |  53 modules |  141 routes (total)
src/** (incl. tests)         285,309 lines
Files > 1,000 lines                   44
Files > 2,000 lines                   15
AppContext.tsx                10,280 lines  |  58 useState  | 190 consumers
*Desk.tsx duplicates                  30
localStorage touchpoints             720  |  93 distinct sc_* keys
getStorageMode() branches            136
`any` / `as any`                     727
Tests                          460 files  | 4,663 cases  |  coverage: none
Tracked files                      4,540  |  .git pack 66.5 MB
Tracked PDFs                          71  |  PNGs 1,386
.env.example vars                   ~100 (428 lines)
Prod dependency vulnerabilities        0
```

---

*Generated: 2026-11-05 · Method: static analysis + real command runs (tsc, vitest subsets, npm audit, git history scan). Har "verified" claim reproducible hai; jo command output pe nahi tha, wo assumption mark kiya gaya hai.*
