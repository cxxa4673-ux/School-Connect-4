# School-Connect — Bug Report

Branch: `arena/01a0623b-school-connect-4` · Commit: `bf7229e`
Check date: 2026-09-02

## Jo maine actually run kiya (verification)

| Command | Result |
|---|---|
| `npx tsc --noEmit` | **PASS** (0 errors) |
| `npx vitest run` | **PASS** — 2 files, 14 tests |
| `npm run build` | **PASS** (vite build + esbuild `dist/server.cjs`) |
| `npm run dev` + `curl` | `/api/health` OK, **`/api/auth/forgot-password` → 500**, **`/api/auth/send-login-otp` → 500** |
| `node dist/server.cjs` (prod) + `curl` | forgot-password / send-login-otp / verify-login-otp / verify-otp / reset-password — sab **200** (lekin neeche bug #2, #3) |

Matlab: **type/compile level pe kuch nahi toota** — saare bugs logic + integration level ke hain,
isliye `tsc` aur tests green rehne ke bawajood app real backend ke saath galat behave karti hai.

> Sandbox me outbound internet block hai (`curl https://google.com` → `000`), isliye Supabase
> se jude assertions sirf code-reading se confirm hue hain — unhe **[unverified-live]** mark kiya hai.

---

## 🔴 CRITICAL

### 1. Dev mode me saare Supabase-wale API endpoints 500 dete hain
`server.ts:1649` — `getSupabaseRest()` ke andar `require('@supabase/supabase-js')` hai, lekin
`package.json` me `"type": "module"` hai → ESM me `require` exist nahi karta.

```
[forgot-password] Error: ReferenceError: require is not defined
    at getSupabaseRest (/home/user/school-connect-4/server.ts:1649:28)
```

Effect: `npm run dev` pe `/api/auth/forgot-password`, `/api/auth/send-login-otp`,
`/api/auth/resend-verification`, `/api/tests/:id/start`, `/api/tests/:id/submit` — sab 500.
Prod bundle (`esbuild --format=cjs`) CJS hai isliye wahan `require` chal jaata hai → bug sirf
dev me dikhta hai, jo debug karna sabse mushkil hota hai.
**Fix:** file ke top pe `import { createClient } from '@supabase/supabase-js';`

### 2. Password reset "success" bolta hai, password change hota hi nahi
`server.ts:1171-1216` — OTP verify → delete → confirmation email → `"Your password has been
reset successfully!"`. Lekin poore `server.ts` me password update karne wala koi call nahi hai
(`grep -n "updateUserForUser\|admin\.\|updateUser" server.ts` → **0 hits**).

```
$ curl -X POST .../api/auth/reset-password -d '{"email":"victim@example.com","otp":"723417","newPassword":"NewPass123!"}'
{"ok":true,"message":"Your password has been reset successfully! You can now sign in with your new password."}
```
User ko success dikhta hai, phir purane password se hi login hota hai. Poora forgot-password
flow functionally dead hai.

### 3. OTP login: OTP response me leak + har baar naya fake account
- `send-login-otp` (`server.ts:1250`) `devOtp` JSON me wapas bhejta hai jab `EMAIL_API_KEY` set
  na ho — **koi `IS_PROD` guard nahi**. Prod build pe bhi leak hua:
  `{"ok":true,...,"devOtp":"299061"}`
- `verify-login-otp` (`server.ts:1350`) user ko DB se lookup nahi karta — har baar naya object
  banata hai:
  `{"ok":true,"user":{"id":"user_otp_1788354902903","email":"victim@example.com","schoolConnectId":"SC-STU-671517",...}}`

Do alag bugs: **(a)** bina email provider wale deployment pe koi bhi kisi ka bhi email daal ke
login kar sakta hai (account takeover); **(b)** real user OTP se login kare to uska existing
profile/data milta hi nahi — ek khaali naya account milta hai.

### 4. `tests` table me `questions` / `authorId` / `institutionId` / `isPublic` jaate hi nahi
- `dataService.ts:64-68` — `WRITABLE_COLUMNS.tests` me ye 4 fields hain hi nahi.
- `supabase/migrations/20260826112805_...sql` — `tests` table me inke columns bhi nahi hain.

Natija (Supabase mode):
1. Hydration ke baad `Test.questions === undefined`, aur `CBTTestEngine.tsx:78`
   (`activeTest.questions.forEach(...)`) + `:158` (`const questions = activeTest.questions`)
   bina guard ke use karte hain → **TypeError → ErrorBoundary**. (`TestSeriesList.tsx:121`
   `test.questions?.length || 0` use karta hai, isliye list me "0 questions" dikhta hai.)
2. `filterScopedTests` (`userScope.ts:78-124`) `t.authorId` / `t.isPublic` pe decide karta hai —
   DB rows me dono `undefined` → **real (non-demo) user ko Test Series me ek bhi test nahi dikhta.**

### 5. Server-side scoring toot-ti hai, aur client fallback galat score deta hai
`getSupabaseRest()` (`server.ts:1638-1651`) ka comment kehta hai *"MUST use service_role… without
it we return null"* — par code `line 1644` pe anon key pe fall back kar jaata hai:
```ts
const key = serviceKey || process.env.VITE_SUPABASE_ANON_KEY || 'sb_publishable_3p6V...';
```
Migration `004` anon se `correct_option_index`/`numerical_answer` ka SELECT revoke kar deta hai,
isliye `SUPABASE_SERVICE_ROLE_KEY` ke bina `/api/tests/:id/submit` → 500
"Could not load answer key." (500 yahan confirm hua; exact cause RLS-revoke vs network
**[unverified-live]**).

Uske baad `CBTTestEngine.handleSubmitTest` client-side scoring pe girta hai, jahan
`q.correctOptionIndex` jaan-boojh ke `undefined` hai (`fetchQuestionsSafe()` answer columns nahi
laata) → **har MCQ "incorrect" count hota hai, har question pe −1**. User ko error ke bajaye
ek confidently galat result dikhta hai.

---

## 🟠 HIGH

### 6. Jo IDs app khud banati hai, wohi app ke validator se fail hote hain
`authService.ts:119` `makeIdSuffix()` → **6 digits**; `validate.ts:58` `isValidIdFormat()` →
`\d{4}` (exactly 4). Maine real functions ke saath test chala ke confirm kiya:

```
generated id sample: SC-STU-573900 => isValidIdFormat = false
validateLinkedId => {"valid":false,"message":"Invalid ID format. Expected SC-XXX-1234 (e.g. SC-STU-4821)."}
```
Wahi 6-digit suffix `server.ts:951` (dev-login) aur `server.ts:1381` (verify-login-otp) me bhi hai.
Effect: Navbar/Profile me dikha hua ID app ke apne rule ke hisaab se invalid hai, aur parent
`linkChildById` / `sendChildLinkRequest` (`AppContext.tsx:848 / :870`) se **kisi real (naye
registered) bachche ko kabhi link nahi kar sakta**. `completeOnboarding` (`AppContext.tsx:777`)
4 digits use karta hai — teen jagah teen alag conventions.

### 7. Parent → child data link kabhi match nahi hota
`linkedChildIds` me School-Connect ID store hota hai (`SC-STU-4821`), jabki
`TestAttempt.userId` user id hota hai. `filterScopedAttempts` (`userScope.ts:139-152`):
```ts
user.linkedChildIds.includes(a.userId) ||
user.linkedChildIds.some((childCode) => a.userName?.includes(childCode))
```
pehla condition kabhi true nahi hoga; doosra display-**name** pe substring match hai (galat bhi,
aur naam me ID jaisa text ho to doosre bachche ka data leak bhi). → Parent ka "Child Tests" hamesha khaali.

### 8. "Delete my data" (Right to Erasure) data delete nahi karta
`AppContext.tsx:806-838` sirf global keys (`sc_currentUser`, `sc_testAttempts`, …) hatata hai.
Lekin real user ka data **user-scoped** keys me hota hai — `sc_testAttempts_${id}`,
`sc_bookmarks_${id}`, `sc_dailyGoals_${id}`, `sc_channels_${id}`, `sc_chatMessages_${id}`
(see `AppContext.tsx:478-515`) — ye sab reh jaate hain. Supabase se kuch delete nahi hota.
Aur state ko demo seed pe reset karta hai (`setTestAttempts(INITIAL_TEST_ATTEMPTS)` …), jo
write-through effects (`AppContext.tsx:523-573`) ke through **demo data ko wapas Supabase me
upsert** kar deta hai. `signout()` call nahi hota, `sc_auth_session` clear nahi hota → user
logged-in reh jaata hai.

### 9. Per-user AI daily token cap kabhi trigger nahi hota
`recordAiTokenUsage` (`server.ts:386-397`) fixed id `ai_${userId}_${date}` ke saath
`upsert(..., {onConflict:'id'})` karta hai — yaani UPDATE. Migration `012_ai_usage_log.sql`
UPDATE ko explicitly block karta hai (`USING (false) WITH CHECK (false)`), aur call
`try/catch` me hai. → din ka pehla call INSERT hota hai, baaki sab silently fail,
`aiTokenUsedToday` hamesha pehle call ka count return karta hai → 50,000 token cap
effectively unreachable. Comment me likha "incrementing" — increment hota hi nahi.

### 10. Sentry server-side error handler dead code hai
`server.ts:2219` wala pehla error middleware response bhej deta hai bina `_next()` call kiye →
`server.ts:2232` wala `Sentry.captureException` handler kabhi execute nahi hota. Server errors
Sentry me pahunch hi nahi rahe.

---

## 🟡 MEDIUM

11. **Demo/local mode kabhi active nahi hota.** `lib/config.ts` me `getSupabaseUrl()` /
    `getSupabaseAnonKey()` ke hardcoded fallbacks (+ `vite.config.ts` `define`) ki wajah se
    `isSupabaseConfigured()` hamesha `true` → `getStorageMode()` kabhi `'local'` nahi.
    Natija: `switchRole` (`AppContext.tsx:713`) permanently no-op, `uploadChatFile` hamesha
    storage try karta hai, aur `.env` khali karne pe bhi demo mode nahi milta.
12. **Local-mode login me password check hi nahi.** `authService.ts:560` sirf
    `session?.email === cleanEmail` dekhta hai → koi bhi password chalega.
    Saath hi `verifyLoginOtp` (`authService.ts:768`) session `{mode:'local', profile:user}`
    **bina `email` field** ke save karta hai → uske baad password login hamesha fail.
13. **Password policy inconsistent.** `validatePassword` (`validate.ts:36`) 8+ chars + letter +
    digit maangta hai (AuthForm:133), lekin `signup` (`:159`), `confirmPasswordReset` (`:384`)
    aur `updatePassword` (`:426`) sirf `length < 6` dekhte hain.
14. **`rowToDb` nulls ko chup-chaap drop kar deta hai.** `dataService.ts:147`
    `out[snake] = value === null ? undefined : value` → JSON se key gayab → upsert se column
    kabhi clear nahi hota (user koi field khali kare to DB me purani value reh jaati hai).
15. **AI cache key 32-bit hash.** `server.ts:259-264` — 2048 chars truncate + weak hash →
    collision pe doosre prompt ka answer serve ho sakta hai; cache user-agnostic bhi hai.
16. **`institution.teachers.includes` crash risk.** `AppContext.tsx:921` bina null-check ke
    `.includes()` call karta hai; institution row DB se aane pe (`AppContext.tsx:634 / :655`)
    bina defaults ke cast hota hai → `teachers` null hua to TypeError.
17. **OTP range off-by-one.** `crypto.randomInt(100000, 999999)` (`server.ts:1064`, `:1280`) —
    max exclusive hota hai, isliye `999999` kabhi generate nahi hota.
18. **`.env` git me commit hai.** `git ls-files` me `.env` aata hai jabki `.gitignore` me bhi
    listed hai (ignore sirf untracked files pe lagta hai). Abhi usme sirf public anon key + URL
    hai, par yeh pattern pehli real secret daalte hi leak ban jaayega → `git rm --cached .env`.
19. **Marketplace price validation garbage accept karti hai** (test se confirm):
    `validateMarketplaceItem({ title:'Notes', price:'free!!', authorName:'A' })` →
    `{"valid":true,"message":"OK"}` — `parsePrice` (`validate.ts:117-121`) non-digits strip karke
    `Number('') === 0` de deta hai.
20. **CBT timer har second localStorage write karta hai.** `CBTTestEngine.tsx:118-127` —
    "debounced-ish" comment hai, par `secondsRemaining` dependency ki wajah se har second poora
    `responses` object `JSON.stringify` hota hai.
21. **"Daily" goals daily nahi hain.** `DailyGoalsTracker.tsx:27` `date` store karta hai par
    kahin filter nahi hota (`:34` `progressPct` saare purane goals ginta hai).
22. **Render ke dauraan ref mutation.** `CBTTestEngine.tsx:447` `submitLatestRef.current =
    handleSubmitTest;` render body me hai — React 19 StrictMode/concurrent rendering me stale
    handler assign ho sakta hai (useEffect me karo).
23. **Fake IDs jo format me hi fit nahi hote.** `AppContext.tsx:447` `'SC-INDEP-0001'`
    (role token 5 letters — validator ke 3-letter rule ke against) aur `:421`
    `` `SC-INS-${currentUser.id.slice(0,4).toUpperCase()}` `` (UUID ke pehle 4 chars — unique nahi).

---

## Suggested fix order

1. #1 (dev server `require`) — 2 minute ka fix, dev environment wapas chalu.
2. #4 (`tests` schema + WRITABLE_COLUMNS) — warna real backend pe app chalti hi nahi.
3. #2 + #3 (password reset + OTP login) — auth broken hai.
4. #5 (service-role key ko mandatory karo, aur client fallback ko "unscored" error dikhao).
5. #6 + #7 (ID format + parent/child linking) — ek hi decision: 4 ya 6 digit, teeno jagah same.
6. #8, #9, #10 — compliance/observability.
7. Baaki medium items.

---

## 2026-09-08 re-audit — new findings (all fixed same day, branch `arena/01a0815d-school-connect-4`)

Earlier sections of this report stay valid (auth-layer bugs from 2026-09-02).
Today's fresh scan found, and fixed:

1. **Phantom negative marking** — teacher-composed papers printed "No negative
   marking" while both scorers applied −1. Fix: per-test marking scheme,
   honoured client- and server-side. (Audit C)
2. **Fake chat attachments** — image/video/file/formula sends without real
   content posted stock photos, a phantom NCERT PDF, a made-up duration and a
   sample equation. Fix: inline error, nothing sent. (Audit A)
3. **Fake institution phone** `+91 00000 00000` on real users' default
   institution. Fix: empty until set. (Audit A)
4. **False catalogue claim** '15,000+ PYQs' with ~8 seed questions. Fix: claim
   dropped. (Audit B)
5. **Sidebar crash on partial providers** — `questions.length` unguarded broke
   8 Sidebar tests. Fix: null-guard; suite back to 479/479.

No open criticals remain from today's audit. OTP send→verify round-trip
re-verified live on the dev server (account minted with `SC-STU-*` ID).
